import mongoose from 'mongoose';
import { Doctor } from '../../models/Doctor.js';
import { User } from '../../models/User.js';
import { Appointment } from '../../models/Appointment.js';
import { Consultation } from '../../models/Consultation.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Prescription } from '../../models/Prescription.js';
import { FollowUpPlan } from '../../models/FollowUpPlan.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { emitToAdmin } from '../../socket/index.js';

export async function createDoctor(data, actorId) {
  const user = await User.findById(data.userId);
  if (!user) {
    throw new ApiError(404, 'Referenced user not found');
  }
  if (user.role !== 'doctor') {
    throw new ApiError(400, 'User must have role "doctor" to create a doctor profile');
  }

  const existing = await Doctor.findOne({ user: data.userId });
  if (existing) {
    throw new ApiError(409, 'Doctor profile already exists for this user');
  }

  const doctor = await Doctor.create({
    user: data.userId,
    specialization: data.specialization,
    department: data.department,
    consultationFee: data.consultationFee,
    isActive: true,
  });

  await recordAudit({
    userId: actorId,
    action: 'CREATE_DOCTOR',
    resourceType: 'Doctor',
    resourceId: doctor._id,
    changes: { specialization: doctor.specialization, department: doctor.department },
  });

  emitToAdmin('dashboard:update', { type: 'doctor_created', doctorId: doctor._id });

  return doctor.populate('user', 'fullName email role isActive');
}

export async function listDoctors({ isActive, department, page = 1, limit = 50 }) {
  const filter = {};
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (department) filter.department = { $regex: department, $options: 'i' };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Doctor.find(filter)
      .populate('user', 'fullName email role isActive')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Doctor.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getDoctorById(id) {
  const doctor = await Doctor.findById(id).populate('user', 'fullName email role isActive');
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found');
  }
  return doctor;
}

export async function updateDoctor(id, data, actorId) {
  const doctor = await Doctor.findById(id);
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found');
  }

  Object.assign(doctor, data);
  await doctor.save();

  await recordAudit({
    userId: actorId,
    action: 'UPDATE_DOCTOR',
    resourceType: 'Doctor',
    resourceId: doctor._id,
    changes: data,
  });

  emitToAdmin('dashboard:update', { type: 'doctor_updated', doctorId: doctor._id });

  return doctor.populate('user', 'fullName email role isActive');
}

export async function deleteDoctor(id, actorId) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid doctor ID');
  }

  const doctor = await Doctor.findById(id).populate('user', 'fullName email role isActive');
  if (!doctor) {
    throw new ApiError(404, 'Doctor profile not found');
  }

  const doctorName = doctor.user?.fullName || 'Doctor';

  const [hasAppointments, hasConsultations, hasLabRequests, hasPrescriptions, hasFollowUps] =
    await Promise.all([
      Appointment.exists({ doctor: doctor._id }),
      Consultation.exists({ doctor: doctor._id }),
      LabRequest.exists({ doctor: doctor._id }),
      Prescription.exists({ doctor: doctor._id }),
      FollowUpPlan.exists({ doctor: doctor._id }),
    ]);

  const hasLinkedRecords = Boolean(
    hasAppointments || hasConsultations || hasLabRequests || hasPrescriptions || hasFollowUps
  );

  if (hasLinkedRecords) {
    doctor.isActive = false;
    await doctor.save();

    await recordAudit({
      userId: actorId,
      action: 'DEACTIVATE_DOCTOR',
      resourceType: 'Doctor',
      resourceId: doctor._id,
      changes: { isActive: false, reason: 'has_linked_records' },
    });

    try {
      emitToAdmin('dashboard:update', { type: 'doctor_updated', doctorId: doctor._id });
    } catch (err) {
      console.error('Failed to emit doctor_updated socket event:', err?.message || err);
    }

    return {
      action: 'deactivated',
      doctor,
      message: `${doctorName} has existing appointments, consultations, or clinical records and was deactivated instead of permanently deleted.`,
    };
  }

  await Doctor.deleteOne({ _id: doctor._id });

  await recordAudit({
    userId: actorId,
    action: 'DELETE_DOCTOR',
    resourceType: 'Doctor',
    resourceId: doctor._id,
    changes: { specialization: doctor.specialization, department: doctor.department },
  });

  try {
    emitToAdmin('dashboard:update', { type: 'doctor_updated', doctorId: doctor._id });
  } catch (err) {
    console.error('Failed to emit doctor_updated socket event:', err?.message || err);
  }

  return {
    action: 'deleted',
    doctorId: doctor._id,
    message: `${doctorName}'s doctor profile has been permanently deleted.`,
  };
}
