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

export const createFollowUpSchema = z.object({
  recommendedDate: z.string().optional(),
  timeframe: z.string().optional(),
  priority: z.enum(['normal', 'urgent']).optional(),
  reason: z.string().min(2, 'Reason is required'),
  instructions: z.string().optional(),
  requiredLabTests: z.array(z.string()).optional(),
  additionalInvestigations: z.string().optional(),
  preparationInstructions: z.string().optional(),
});

export async function createFollowUpPlan(req, res, next) {
  try {
    const followUpPlan = await consultationService.createFollowUpPlan({
      consultationId: req.params.id,
      ...req.body,
      user: req.user,
    });
    res.status(201).json(new ApiResponse(201, { followUpPlan }, 'Follow-up care plan created'));
  } catch (error) {
    next(error);
  }
}

export async function listFollowUpPlans(req, res, next) {
  try {
    const followUpPlans = await consultationService.listFollowUpPlans(req.user);
    res.status(200).json(new ApiResponse(200, { followUpPlans }, 'Follow-up care plans fetched'));
  } catch (error) {
    next(error);
  }
}

export const followUpActionSchema = z.object({
  reason: z.string().trim().max(500, 'Reason must be 500 characters or fewer').optional().default(''),
});

export async function scheduleFollowUpPlan(req, res, next) {
  try {
    const result = await consultationService.scheduleFollowUpPlan({
      followUpPlanId: req.params.id,
      ...req.body,
      user: req.user,
    });
    res.status(201).json(new ApiResponse(201, result, 'Follow-up appointment scheduled'));
  } catch (error) {
    next(error);
  }
}

export async function rejectFollowUpPlan(req, res, next) {
  try {
    const followUpPlan = await consultationService.rejectFollowUpPlan({
      followUpPlanId: req.params.id,
      reason: req.body.reason,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, { followUpPlan }, 'Follow-up request rejected'));
  } catch (error) {
    next(error);
  }
}

export async function cancelFollowUpPlan(req, res, next) {
  try {
    const followUpPlan = await consultationService.cancelFollowUpPlan({
      followUpPlanId: req.params.id,
      reason: req.body.reason,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, { followUpPlan }, 'Follow-up request cancelled'));
  } catch (error) {
    next(error);
  }
}
