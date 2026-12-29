import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as doctorService from './doctor.service.js';

export const createDoctorSchema = z.object({
  userId: z.string().min(1, 'User ID is required'),
  specialization: z.string().min(2, 'Specialization is required'),
  department: z.string().min(2, 'Department is required'),
  consultationFee: z.number().int().min(0, 'Consultation fee must be a non-negative integer (minor units)'),
});

export const updateDoctorSchema = z.object({
  specialization: z.string().min(2).optional(),
  department: z.string().min(2).optional(),
  consultationFee: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

export async function createDoctor(req, res, next) {
  try {
    const doctor = await doctorService.createDoctor(req.body, req.user._id);
    res.status(201).json(new ApiResponse(201, { doctor }, 'Doctor profile created'));
  } catch (error) {
    next(error);
  }
}

export async function listDoctors(req, res, next) {
  try {
    const { isActive, department, page, limit } = req.query;
    const result = await doctorService.listDoctors({
      isActive: isActive !== undefined ? isActive === 'true' : undefined,
      department,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 50,
    });
    res.status(200).json(new ApiResponse(200, result, 'Doctors fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getDoctorById(req, res, next) {
  try {
    const doctor = await doctorService.getDoctorById(req.params.id);
    res.status(200).json(new ApiResponse(200, { doctor }, 'Doctor fetched'));
  } catch (error) {
    next(error);
  }
}

export async function updateDoctor(req, res, next) {
  try {
    const doctor = await doctorService.updateDoctor(req.params.id, req.body, req.user._id);
    res.status(200).json(new ApiResponse(200, { doctor }, 'Doctor profile updated'));
  } catch (error) {
    next(error);
  }
}

export async function deleteDoctor(req, res, next) {
  try {
    const result = await doctorService.deleteDoctor(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, result, result.message));
  } catch (error) {
    next(error);
  }
}
