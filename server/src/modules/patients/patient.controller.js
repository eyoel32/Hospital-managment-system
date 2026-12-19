import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as patientService from './patient.service.js';

const emergencyContactSchema = z.object({
  name: z.string().min(2, 'Emergency contact name is required'),
  phone: z.string().min(5, 'Emergency contact phone is required'),
  relationship: z.string().min(2, 'Relationship is required'),
});

export const createPatientSchema = z.object({
  firstName: z.string().min(2, 'First name is required'),
  lastName: z.string().min(2, 'Last name is required'),
  dateOfBirth: z.string().min(1, 'Date of birth is required'),
  gender: z.enum(['male', 'female', 'other']),
  phone: z.string().min(5, 'Phone is required'),
  address: z.string().min(2, 'Address is required'),
  emergencyContact: emergencyContactSchema,
});

export const updatePatientSchema = createPatientSchema.partial();

export async function createPatient(req, res, next) {
  try {
    const patient = await patientService.createPatient(req.body, req.user._id);
    res.status(201).json(new ApiResponse(201, { patient }, 'Patient registered'));
  } catch (error) {
    next(error);
  }
}

export async function listPatients(req, res, next) {
  try {
    const { search, page, limit } = req.query;
    const result = await patientService.listPatients({
      search,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.status(200).json(new ApiResponse(200, result, 'Patients fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getPatientById(req, res, next) {
  try {
    const patient = await patientService.getPatientById(req.params.id);
    res.status(200).json(new ApiResponse(200, { patient }, 'Patient fetched'));
  } catch (error) {
    next(error);
  }
}

export async function updatePatient(req, res, next) {
  try {
    const patient = await patientService.updatePatient(req.params.id, req.body, req.user._id);
    res.status(200).json(new ApiResponse(200, { patient }, 'Patient updated'));
  } catch (error) {
    next(error);
  }
}
