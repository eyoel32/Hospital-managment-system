import mongoose from 'mongoose';
import { Consultation } from '../../models/Consultation.js';
import { Appointment } from '../../models/Appointment.js';
import { Doctor } from '../../models/Doctor.js';
import { LabRequest } from '../../models/LabRequest.js';
import { FollowUpPlan } from '../../models/FollowUpPlan.js';
import { Notification } from '../../models/Notification.js';
import { bookAppointment } from '../appointments/appointment.service.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { emitToReception, emitToDoctor } from '../../socket/index.js';

const ALLOWED_TRANSITIONS = {
  in_progress: ['in_progress', 'awaiting_results', 'completed'],
  awaiting_results: ['awaiting_results', 'in_progress', 'completed'],
  completed: ['completed'],
};

async function verifyDoctorOwnership(doctorId, user) {
  if (user.role === 'admin') return;
  const doctorProfile = await Doctor.findOne({ user: user._id });
  if (!doctorProfile || doctorProfile._id.toString() !== doctorId.toString()) {
    throw new ApiError(403, 'Only the assigned doctor can manage this consultation');
  }
}

export async function startConsultation({ appointmentId, user }) {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) {
    throw new ApiError(404, 'Appointment not found');
  }

  await verifyDoctorOwnership(appointment.doctor, user);

  if (appointment.status !== 'waiting') {
    throw new ApiError(
      400,
      `Patient must be checked in (waiting) to start consultation (current: ${appointment.status})`
    );
  }

  const existing = await Consultation.findOne({ appointment: appointment._id });
  if (existing) {
    return existing;
  }

  const session = await mongoose.startSession();
  let consultation;

  try {
    await session.withTransaction(async () => {
      const [created] = await Consultation.create(
        [
          {
            appointment: appointment._id,
            patient: appointment.patient,
            doctor: appointment.doctor,
            status: 'in_progress',
            startedAt: new Date(),
          },
        ],
        { session }
      );

      appointment.status = 'in_consultation';
      await appointment.save({ session });

      await recordAudit(
        {
          userId: user._id,
          action: 'START_CONSULTATION',
          resourceType: 'Consultation',
          resourceId: created._id,
          changes: { appointmentId: appointment._id },
        },
        session
      );

      consultation = created;
    });
  } finally {
    await session.endSession();
  }

  return Consultation.findById(consultation._id)
    .populate('patient', 'patientNumber firstName lastName gender dateOfBirth phone')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('appointment', 'appointmentDate startTime endTime reason status');
}

export async function getConsultationById(id, user) {
  const consultation = await Consultation.findById(id)
    .populate('patient', 'patientNumber firstName lastName gender dateOfBirth phone')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('appointment', 'appointmentDate startTime endTime reason status');

  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }

  await verifyDoctorOwnership(consultation.doctor._id || consultation.doctor, user);
  return consultation;
}

export async function updateConsultation(id, data, user) {
  const consultation = await Consultation.findById(id);
  if (!consultation) {
    throw new ApiError(404, 'Consultation not found');
  }

  await verifyDoctorOwnership(consultation.doctor, user);

  if (consultation.status === 'completed' && data.status && data.status !== 'completed') {
    throw new ApiError(400, 'Completed consultation cannot be reopened');
  }

  if (data.status && !ALLOWED_TRANSITIONS[consultation.status].includes(data.status)) {
    throw new ApiError(
      400,
      `Invalid consultation status transition from ${consultation.status} to ${data.status}`
    );
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      Object.assign(consultation, data);

      if (data.status === 'completed' && !consultation.completedAt) {
        consultation.completedAt = new Date();
        await Appointment.findByIdAndUpdate(
          consultation.appointment,
          { status: 'completed' },
          { session }
        );
      }

      await consultation.save({ session });

      await recordAudit(
        {
          userId: user._id,
          action: 'UPDATE_CONSULTATION',
          resourceType: 'Consultation',
          resourceId: consultation._id,
          changes: { status: consultation.status },
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  return getConsultationById(consultation._id, user);
}

export async function listAwaitingReview(user) {
  const filter = { status: 'awaiting_results' };
  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (!doctorProfile) {
      throw new ApiError(404, 'Doctor profile not found for current user');
    }
    filter.doctor = doctorProfile._id;
  }

  const consultations = await Consultation.find(filter)
    .populate('patient', 'patientNumber firstName lastName')
    .populate('appointment', 'appointmentDate startTime endTime reason')
    .sort({ updatedAt: -1 });

  if (!consultations.length) return [];

  const consultationIds = consultations.map((c) => c._id);
  const releasedLabs = await LabRequest.find({
    consultation: { $in: consultationIds },
    status: 'released',
  }).select('consultation status releasedAt');

  const releasedSet = new Set(releasedLabs.map((l) => l.consultation.toString()));

  return consultations
    .filter((c) => releasedSet.has(c._id.toString()))
    .map((c) => ({
      ...c.toObject(),
      labResultStatus: 'released',
    }));
}

export async function createFollowUpPlan({
  consultationId,
  recommendedDate,
  timeframe,
  priority,
  reason,
  instructions,
  requiredLabTests,
  additionalInvestigations,
  preparationInstructions,
  user,
}) {
  const consultation = await Consultation.findById(consultationId);
  if (!consultation) throw new ApiError(404, 'Consultation not found');

  await verifyDoctorOwnership(consultation.doctor, user);

  const plan = await FollowUpPlan.create({
    patient: consultation.patient,
    consultation: consultation._id,
    doctor: consultation.doctor,
    recommendedDate: recommendedDate ? new Date(recommendedDate) : null,
    timeframe: timeframe || '',
    priority: priority || 'normal',
    reason,
    instructions: instructions || '',
    requiredLabTests: requiredLabTests || [],
    additionalInvestigations: additionalInvestigations || '',
    preparationInstructions: preparationInstructions || '',
  });

  await recordAudit({
    userId: user._id,
    action: 'CREATE_FOLLOW_UP_PLAN',
    resourceType: 'FollowUpPlan',
    resourceId: plan._id,
    changes: { recommendedDate, reason },
  });

  try {
    const populated = await FollowUpPlan.findById(plan._id)
      .populate('patient', 'firstName lastName patientNumber')
      .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } });

    const patientName = populated?.patient
      ? `${populated.patient.firstName} ${populated.patient.lastName}`.trim()
      : 'Patient';
    const patientMrn = populated?.patient?.patientNumber || '';
    const pDisplay = patientMrn ? `${patientName} (${patientMrn})` : patientName;
    const dName = populated?.doctor?.user?.fullName || 'Doctor';
    const dateStr = recommendedDate
      ? new Date(recommendedDate).toLocaleDateString()
      : timeframe || 'TBD';

    const upsertResult = await Notification.updateOne(
      { followUpPlan: plan._id },
      {
        $setOnInsert: {
          recipientRole: 'receptionist',
          type: 'FOLLOW_UP_REQUEST',
          title: 'New Follow-Up Check-Up Request',
          message: `${dName} requested follow-up for ${pDisplay} (${dateStr})`,
          patientName,
          patientMrn,
          doctorName: dName,
          recommendedDate: recommendedDate ? new Date(recommendedDate) : null,
          followUpPlan: plan._id,
          readBy: [],
        },
      },
      { upsert: true }
    );

    if (upsertResult.upsertedCount > 0) {
      const createdNotification = await Notification.findOne({ followUpPlan: plan._id }).lean();
      if (createdNotification) {
        emitToReception('notification:new', {
          _id: createdNotification._id,
          recipientRole: createdNotification.recipientRole,
          type: createdNotification.type,
          title: createdNotification.title,
          message: createdNotification.message,
          patientName: createdNotification.patientName,
          patientMrn: createdNotification.patientMrn,
          doctorName: createdNotification.doctorName,
          recommendedDate: createdNotification.recommendedDate,
          followUpPlan: createdNotification.followUpPlan,
          createdAt: createdNotification.createdAt,
          isRead: false,
        });
      }
    }
  } catch (err) {
    console.error(`Failed to notify reception for follow-up ${plan._id}:`, err?.message || err);
  }

  return plan;
}

export async function listFollowUpPlans(user) {
  const filter = {};
  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (!doctorProfile) throw new ApiError(404, 'Doctor profile not found');
    filter.doctor = doctorProfile._id;
  }
  return FollowUpPlan.find(filter)
    .populate('patient', 'patientNumber firstName lastName dateOfBirth gender phone address')
    .populate('doctor', 'fullName department specialization')
    .populate('consultation', 'finalDiagnosis initialDiagnosis createdAt')
    .populate('appointment', 'appointmentDate startTime endTime status')
    .sort({ createdAt: -1 });
}

export async function scheduleFollowUpPlan({
  followUpPlanId,
  doctorId,
  appointmentDate,
  startTime,
  endTime,
  consultationPrice,
  user,
}) {
  const plan = await FollowUpPlan.findById(followUpPlanId);
  if (!plan) throw new ApiError(404, 'Follow-up care plan not found');
  if (plan.status === 'scheduled' || plan.appointment) {
    throw new ApiError(409, 'Follow-up care plan already has a scheduled appointment');
  }
  if (plan.status === 'completed' || plan.status === 'cancelled') {
    throw new ApiError(400, `Cannot schedule a ${plan.status} follow-up care plan`);
  }

  const appointment = await bookAppointment({
    patientId: plan.patient.toString(),
    doctorId: doctorId || plan.doctor.toString(),
    appointmentDate,
    startTime,
    endTime,
    reason: `Follow-Up: ${plan.reason}`,
    actorId: user._id,
    skipPayment: true,
  });

  plan.status = 'scheduled';
  plan.appointment = appointment._id;
  await plan.save();

  await recordAudit({
    userId: user._id,
    action: 'SCHEDULE_FOLLOW_UP_PLAN',
    resourceType: 'FollowUpPlan',
    resourceId: plan._id,
    changes: { appointmentId: appointment._id, appointmentDate, startTime },
  });

  return { plan, appointment };
}

async function notifyDoctorOfFollowUpDecision({ planId, type, actionLabel, reason }) {
  const populated = await FollowUpPlan.findById(planId)
    .populate('patient', 'firstName lastName patientNumber')
    .populate({ path: 'doctor', populate: { path: 'user', select: '_id fullName' } });

  const doctorUserId = populated?.doctor?.user?._id;
  if (!doctorUserId) return;

  const patientName = populated?.patient
    ? `${populated.patient.firstName} ${populated.patient.lastName}`.trim()
    : 'Patient';
  const patientMrn = populated?.patient?.patientNumber || '';
  const pDisplay = patientMrn ? `${patientName} (${patientMrn})` : patientName;
  const doctorName = populated?.doctor?.user?.fullName || 'Doctor';
  const trimmedReason = (reason || '').trim();
  const title = `Follow-Up Request ${actionLabel}`;
  const message = trimmedReason
    ? `Reception ${actionLabel.toLowerCase()} the follow-up request for ${pDisplay}. Reason: ${trimmedReason}`
    : `Reception ${actionLabel.toLowerCase()} the follow-up request for ${pDisplay}.`;

  const upsertResult = await Notification.updateOne(
    { followUpPlan: populated._id, type },
    {
      $setOnInsert: {
        recipientRole: 'doctor',
        recipientUser: doctorUserId,
        type,
        title,
        message,
        action: actionLabel,
        reason: trimmedReason,
        patientName,
        patientMrn,
        doctorName,
        recommendedDate: populated.recommendedDate || null,
        followUpPlan: populated._id,
        readBy: [],
      },
    },
    { upsert: true }
  );

  if (upsertResult.upsertedCount > 0) {
    const createdNotification = await Notification.findOne({
      followUpPlan: populated._id,
      type,
    }).lean();

    if (createdNotification) {
      emitToDoctor(doctorUserId.toString(), 'notification:new', {
        _id: createdNotification._id,
        recipientRole: createdNotification.recipientRole,
        recipientUser: createdNotification.recipientUser,
        type: createdNotification.type,
        title: createdNotification.title,
        message: createdNotification.message,
        action: createdNotification.action,
        reason: createdNotification.reason,
        patientName: createdNotification.patientName,
        patientMrn: createdNotification.patientMrn,
        doctorName: createdNotification.doctorName,
        recommendedDate: createdNotification.recommendedDate,
        followUpPlan: createdNotification.followUpPlan,
        createdAt: createdNotification.createdAt,
        isRead: false,
      });
    }
  }
}

export async function rejectFollowUpPlan({ followUpPlanId, reason, user }) {
  if (!mongoose.Types.ObjectId.isValid(followUpPlanId)) {
    throw new ApiError(400, 'Invalid follow-up request ID');
  }

  const trimmedReason = (reason || '').trim();
  const updated = await FollowUpPlan.findOneAndUpdate(
    { _id: followUpPlanId, status: 'pending_reception' },
    {
      $set: {
        status: 'rejected',
        rejectionReason: trimmedReason,
        actionedBy: user._id,
        actionedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    const existing = await FollowUpPlan.findById(followUpPlanId);
    if (!existing) throw new ApiError(404, 'Follow-up care plan not found');
    throw new ApiError(
      409,
      `Only pending follow-up requests can be rejected (current status: ${existing.status})`
    );
  }

  await recordAudit({
    userId: user._id,
    action: 'REJECT_FOLLOW_UP_PLAN',
    resourceType: 'FollowUpPlan',
    resourceId: updated._id,
    changes: { status: 'rejected', rejectionReason: trimmedReason },
  });

  try {
    await notifyDoctorOfFollowUpDecision({
      planId: updated._id,
      type: 'FOLLOW_UP_REJECTED',
      actionLabel: 'Rejected',
      reason: trimmedReason,
    });
  } catch (err) {
    console.error(`Failed to notify doctor of rejected follow-up ${updated._id}:`, err?.message || err);
  }

  return FollowUpPlan.findById(updated._id)
    .populate('patient', 'patientNumber firstName lastName dateOfBirth gender phone address')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('consultation', 'finalDiagnosis initialDiagnosis createdAt')
    .populate('appointment', 'appointmentDate startTime endTime status');
}

export async function cancelFollowUpPlan({ followUpPlanId, reason, user }) {
  if (!mongoose.Types.ObjectId.isValid(followUpPlanId)) {
    throw new ApiError(400, 'Invalid follow-up request ID');
  }

  const trimmedReason = (reason || '').trim();
  const updated = await FollowUpPlan.findOneAndUpdate(
    { _id: followUpPlanId, status: { $in: ['pending_reception', 'scheduled'] } },
    {
      $set: {
        status: 'cancelled',
        cancellationReason: trimmedReason,
        actionedBy: user._id,
        actionedAt: new Date(),
      },
    },
    { new: true }
  );

  if (!updated) {
    const existing = await FollowUpPlan.findById(followUpPlanId);
    if (!existing) throw new ApiError(404, 'Follow-up care plan not found');
    throw new ApiError(
      409,
      `Cannot cancel a ${existing.status} follow-up request`
    );
  }

  if (updated.appointment) {
    await Appointment.findByIdAndUpdate(updated.appointment, { status: 'cancelled' });
  }

  await recordAudit({
    userId: user._id,
    action: 'CANCEL_FOLLOW_UP_PLAN',
    resourceType: 'FollowUpPlan',
    resourceId: updated._id,
    changes: { status: 'cancelled', cancellationReason: trimmedReason },
  });

  try {
    await notifyDoctorOfFollowUpDecision({
      planId: updated._id,
      type: 'FOLLOW_UP_CANCELLED',
      actionLabel: 'Cancelled',
      reason: trimmedReason,
    });
  } catch (err) {
    console.error(`Failed to notify doctor of cancelled follow-up ${updated._id}:`, err?.message || err);
  }

  return FollowUpPlan.findById(updated._id)
    .populate('patient', 'patientNumber firstName lastName dateOfBirth gender phone address')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('consultation', 'finalDiagnosis initialDiagnosis createdAt')
    .populate('appointment', 'appointmentDate startTime endTime status');
}
