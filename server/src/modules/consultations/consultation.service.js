import mongoose from 'mongoose';
import { Consultation } from '../../models/Consultation.js';
import { Appointment } from '../../models/Appointment.js';
import { Doctor } from '../../models/Doctor.js';
import { LabRequest } from '../../models/LabRequest.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';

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
