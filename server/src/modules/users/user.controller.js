import { z } from 'zod';
import { USER_ROLES } from '../../models/User.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as userService from './user.service.js';

export const createUserSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(USER_ROLES),
});

export const updateUserSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required').optional(),
  email: z.string().trim().email('Valid email is required').toLowerCase().optional(),
  role: z.enum(USER_ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).optional(),
});

export async function createUser(req, res, next) {
  try {
    const user = await userService.createUser(req.body, req.user._id);
    res.status(201).json(new ApiResponse(201, { user }, 'Staff account created'));
  } catch (error) {
    next(error);
  }
}

export async function listUsers(req, res, next) {
  try {
    const { role, isActive, search, page, limit } = req.query;
    const result = await userService.listUsers({
      role,
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.status(200).json(new ApiResponse(200, result, 'Users fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getUserById(req, res, next) {
  try {
    const user = await userService.getUserById(req.params.id);
    res.status(200).json(new ApiResponse(200, { user }, 'User fetched'));
  } catch (error) {
    next(error);
  }
}

export async function updateUser(req, res, next) {
  try {
    const user = await userService.updateUser(req.params.id, req.body, req.user._id);
    res.status(200).json(new ApiResponse(200, { user }, 'User updated'));
  } catch (error) {
    next(error);
  }
}

export async function resetStaffPassword(req, res, next) {
  try {
    const result = await userService.resetStaffPassword(req.params.id, req.user._id);
    res
      .status(200)
      .json(new ApiResponse(200, result, 'Staff password reset successfully'));
  } catch (error) {
    next(error);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const result = await userService.deleteUser(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, result, result.message));
  } catch (error) {
    next(error);
  }
}
