import bcrypt from 'bcrypt';
import { User } from '../../models/User.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';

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
  if (data.fullName !== undefined) updates.fullName = data.fullName;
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
    changes: { fullName: user.fullName, role: user.role, isActive: user.isActive },
  });

  return user.toJSON();
}
