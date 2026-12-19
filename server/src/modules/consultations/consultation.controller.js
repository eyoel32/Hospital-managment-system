import { z } from 'zod';
import { CONSULTATION_STATUSES } from '../../models/Consultation.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as consultationService from './consultation.service.js';

export const startConsultationSchema = z.object({
  appointmentId: z.string().min(1, 'Appointment ID is required'),
});

export const updateConsultationSchema = z.object({
  symptoms: z.string().optional(),
  examination: z.string().optional(),
  clinicalNotes: z.string().optional(),
  initialDiagnosis: z.string().optional(),
  finalDiagnosis: z.string().optional(),
  treatmentPlan: z.string().optional(),
  status: z.enum(CONSULTATION_STATUSES).optional(),
});

export async function startConsultation(req, res, next) {
  try {
    const consultation = await consultationService.startConsultation({
      appointmentId: req.body.appointmentId,
      user: req.user,
    });
    res.status(201).json(new ApiResponse(201, { consultation }, 'Consultation started'));
  } catch (error) {
    next(error);
  }
}

export async function getConsultationById(req, res, next) {
  try {
    const consultation = await consultationService.getConsultationById(req.params.id, req.user);
    res.status(200).json(new ApiResponse(200, { consultation }, 'Consultation fetched'));
  } catch (error) {
    next(error);
  }
}

export async function updateConsultation(req, res, next) {
  try {
    const consultation = await consultationService.updateConsultation(
      req.params.id,
      req.body,
      req.user
    );
    res.status(200).json(new ApiResponse(200, { consultation }, 'Consultation updated'));
  } catch (error) {
    next(error);
  }
}

export async function listAwaitingReview(req, res, next) {
  try {
    const consultations = await consultationService.listAwaitingReview(req.user);
    res.status(200).json(new ApiResponse(200, { consultations }, 'Awaiting review fetched'));
  } catch (error) {
    next(error);
  }
}
