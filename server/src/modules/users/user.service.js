import crypto from 'crypto';
import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { User } from '../../models/User.js';
import { Doctor } from '../../models/Doctor.js';
import { Patient } from '../../models/Patient.js';
import { Appointment } from '../../models/Appointment.js';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Prescription } from '../../models/Prescription.js';
import { AuditLog } from '../../models/AuditLog.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';

const TEMP_PW_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const TEMP_PW_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const TEMP_PW_DIGITS = '23456789';
const TEMP_PW_SYMBOLS = '@#$%&*!';
const TEMP_PW_ALL = TEMP_PW_UPPER + TEMP_PW_LOWER + TEMP_PW_DIGITS + TEMP_PW_SYMBOLS;

function randomChar(charset) {
  return charset[crypto.randomInt(0, charset.length)];
}

function generateTemporaryPassword(length = 12) {
  // Guarantee at least one character from each class, then fill and Fisher-Yates shuffle
  const chars = [
    randomChar(TEMP_PW_UPPER),
    randomChar(TEMP_PW_LOWER),
    randomChar(TEMP_PW_DIGITS),
    randomChar(TEMP_PW_SYMBOLS),
  ];
  while (chars.length < length) {
    chars.push(randomChar(TEMP_PW_ALL));
  }
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

export async function createUser(data, actorId) {
  const existing = await User.findOne({ email: data.email.toLowerCase() });
  if (existing) {
    throw new ApiError(409, 'Email is already registered');
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const user = await User.create({
    fullName: data.fullName,
    email: data.email.toLowerCase(),
    passwordHash,
    role: data.role,
    isActive: true,
  });

  await recordAudit({
    userId: actorId,
    action: 'CREATE_USER',
    resourceType: 'User',
    resourceId: user._id,
    changes: { role: user.role, email: user.email },
  });

  return user.toJSON();
}

export async function listUsers({ role, isActive, search, page = 1, limit = 20 }) {
  const filter = {};
  if (role) filter.role = role;
  if (typeof isActive === 'boolean') filter.isActive = isActive;
  if (search) {
    filter.$or = [
      { fullName: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getUserById(id) {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }
  return user;
}

export async function updateUser(id, data, actorId) {
  const user = await User.findById(id);
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const updates = {};
  if (data.fullName !== undefined) updates.fullName = data.fullName.trim();
  if (data.email !== undefined) {
    const normalizedEmail = data.email.trim().toLowerCase();
    const existing = await User.findOne({
      email: normalizedEmail,
      _id: { $ne: user._id },
    });
    if (existing) {
      throw new ApiError(409, 'Email is already registered');
    }
    updates.email = normalizedEmail;
  }
  if (data.role !== undefined) updates.role = data.role;
  if (data.isActive !== undefined) updates.isActive = data.isActive;
  if (data.password) {
    updates.passwordHash = await bcrypt.hash(data.password, 10);
  }

  Object.assign(user, updates);
  await user.save();

  await recordAudit({
    userId: actorId,
    action: 'UPDATE_USER',
    resourceType: 'User',
    resourceId: user._id,
    changes: {
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      isActive: user.isActive,
    },
  });

  return user.toJSON();
}

export async function resetStaffPassword(targetUserId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(400, 'Invalid user ID');
  }

  if (String(targetUserId) === String(actorId)) {
    throw new ApiError(400, 'You cannot reset your own password through staff reset.');
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new ApiError(404, 'Staff account not found');
  }

  if (!user.isActive) {
    throw new ApiError(400, 'Cannot reset password for a deactivated account.');
  }

  const temporaryPassword = generateTemporaryPassword(12);
  user.passwordHash = await bcrypt.hash(temporaryPassword, 10);
  user.mustChangePassword = true;
  user.passwordResetAt = new Date();
  user.passwordResetBy = actorId;
  user.tokenVersion = (user.tokenVersion ?? 0) + 1;
  await user.save();

  await recordAudit({
    userId: actorId,
    action: 'RESET_STAFF_PASSWORD',
    resourceType: 'User',
    resourceId: user._id,
    changes: {
      email: user.email,
      role: user.role,
      mustChangePassword: true,
    },
  });

  return {
    user: user.toJSON(),
    temporaryPassword,
  };
}

export async function deleteUser(targetUserId, actorId) {
  if (!mongoose.Types.ObjectId.isValid(targetUserId)) {
    throw new ApiError(400, 'Invalid user ID');
  }

  if (String(targetUserId) === String(actorId)) {
    throw new ApiError(400, 'You cannot delete your own account.');
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new ApiError(404, 'Staff account not found');
  }

  const [
    hasAudit,
    hasDoctorProfile,
    hasPatients,
    hasAppointments,
    hasInvoices,
    hasPayments,
    hasLabRequests,
    hasPrescriptions,
  ] = await Promise.all([
    AuditLog.exists({ user: user._id }),
    Doctor.exists({ user: user._id }),
    Patient.exists({ createdBy: user._id }),
    Appointment.exists({ createdBy: user._id }),
    Invoice.exists({ createdBy: user._id }),
    Payment.exists({ receivedBy: user._id }),
    LabRequest.exists({
      $or: [{ pricedBy: user._id }, { processedBy: user._id }, { verifiedBy: user._id }],
    }),
    Prescription.exists({
      $or: [{ acceptedBy: user._id }, { reviewedBy: user._id }, { dispensedBy: user._id }],
    }),
  ]);

  const hasRecords = Boolean(
    hasAudit ||
      hasDoctorProfile ||
      hasPatients ||
      hasAppointments ||
      hasInvoices ||
      hasPayments ||
      hasLabRequests ||
      hasPrescriptions
  );

  if (hasRecords) {
    user.isActive = false;
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await user.save();

    await recordAudit({
      userId: actorId,
      action: 'DEACTIVATE_USER',
      resourceType: 'User',
      resourceId: user._id,
      changes: { email: user.email, role: user.role, isActive: false, reason: 'has_linked_records' },
    });

    return {
      action: 'deactivated',
      user: user.toJSON(),
      message: `${user.fullName} has existing records or activity history, so the account was deactivated instead of permanently deleted.`,
    };
  }

  await User.deleteOne({ _id: user._id });

  await recordAudit({
    userId: actorId,
    action: 'DELETE_USER',
    resourceType: 'User',
    resourceId: user._id,
    changes: { email: user.email, role: user.role },
  });

  return {
    action: 'deleted',
    userId: user._id,
    message: `${user.fullName} has been permanently deleted.`,
  };
}
