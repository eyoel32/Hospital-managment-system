import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as pharmacyService from './pharmacy.service.js';

export const createMedicineSchema = z.object({
  name: z.string().min(2),
  genericName: z.string().min(2),
  strength: z.string().min(1),
  dosageForm: z.string().min(2),
  unitPrice: z.number().int().min(0),
  reorderLevel: z.number().int().min(0).optional(),
});

export const addBatchSchema = z.object({
  batchNumber: z.string().min(1),
  quantity: z.number().int().min(1),
  purchasePrice: z.number().int().min(0),
  sellingPrice: z.number().int().min(0),
  expiryDate: z.string().min(1),
});

export const createPrescriptionSchema = z.object({
  consultationId: z.string().min(1),
  items: z
    .array(
      z.object({
        medicineName: z.string().trim().min(1, 'Medicine name is required'),
        quantity: z.number().int().min(1, 'Quantity must be at least 1'),
        medicineId: z.string().optional(),
        dosage: z.string().optional(),
        frequency: z.string().optional(),
        duration: z.string().optional(),
        instructions: z.string().optional(),
      })
    )
    .min(1, 'Add at least one medicine'),
});

export const dispenseSchema = z.object({
  prescriptionId: z.string().min(1),
});

export const reviewPrescriptionSchema = z.object({
  reviewNotes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        index: z.number().int().min(0),
        availability: z.enum(['available', 'unavailable']),
        confirmedQuantity: z.number().int().min(0).optional().default(0),
        unitPrice: z.number().int().min(0).optional().default(0), // minor units entered by pharmacist
        unavailabilityReason: z.string().trim().max(300).optional().default(''),
      })
    )
    .min(1, 'At least one medicine review is required'),
});

export async function listMedicines(_req, res, next) {
  try {
    const medicines = await pharmacyService.listMedicines();
    res.status(200).json(new ApiResponse(200, { medicines }, 'Medicines fetched'));
  } catch (error) {
    next(error);
  }
}

export async function createMedicine(req, res, next) {
  try {
    const medicine = await pharmacyService.createMedicine(req.body, req.user._id);
    res.status(201).json(new ApiResponse(201, { medicine }, 'Medicine created'));
  } catch (error) {
    next(error);
  }
}

export async function addMedicineBatch(req, res, next) {
  try {
    const batch = await pharmacyService.addMedicineBatch(
      { medicineId: req.params.id, ...req.body },
      req.user._id
    );
    res.status(201).json(new ApiResponse(201, { batch }, 'Batch added'));
  } catch (error) {
    next(error);
  }
}

export async function createPrescription(req, res, next) {
  try {
    const prescription = await pharmacyService.createPrescription({
      ...req.body,
      user: req.user,
    });
    res.status(201).json(new ApiResponse(201, { prescription }, 'Prescription created'));
  } catch (error) {
    next(error);
  }
}

export async function listPrescriptions(req, res, next) {
  try {
    const prescriptions = await pharmacyService.listPrescriptions({
      user: req.user,
      status: req.query.status,
      consultationId: req.query.consultationId,
    });
    res.status(200).json(new ApiResponse(200, { prescriptions }, 'Prescriptions fetched'));
  } catch (error) {
    next(error);
  }
}

export async function acceptPrescription(req, res, next) {
  try {
    const prescription = await pharmacyService.acceptPrescription(req.params.id, req.user._id);
    res.status(200).json(new ApiResponse(200, { prescription }, 'Prescription accepted & billed'));
  } catch (error) {
    next(error);
  }
}

export async function getPrescriptionReviewDetails(req, res, next) {
  try {
    const prescription = await pharmacyService.getPrescriptionReviewDetails(req.params.id);
    res.status(200).json(new ApiResponse(200, { prescription }, 'Review details fetched'));
  } catch (error) {
    next(error);
  }
}

export async function startPrescriptionReview(req, res, next) {
  try {
    const prescription = await pharmacyService.startPrescriptionReview(
      req.params.id,
      req.user._id
    );
    res.status(200).json(new ApiResponse(200, { prescription }, 'Prescription under review'));
  } catch (error) {
    next(error);
  }
}

export async function submitPrescriptionReview(req, res, next) {
  try {
    const prescription = await pharmacyService.submitPrescriptionReview({
      prescriptionId: req.params.id,
      items: req.body.items,
      reviewNotes: req.body.reviewNotes,
      actorId: req.user._id,
    });
    res.status(200).json(new ApiResponse(200, { prescription }, 'Prescription review saved'));
  } catch (error) {
    next(error);
  }
}

export async function listUnavailableReports(req, res, next) {
  try {
    const reports = await pharmacyService.listUnavailableReports(req.user);
    res.status(200).json(new ApiResponse(200, { reports }, 'Unavailable reports fetched'));
  } catch (error) {
    next(error);
  }
}

export async function dispensePrescription(req, res, next) {
  try {
    const dispensing = await pharmacyService.dispensePrescription({
      prescriptionId: req.body.prescriptionId,
      actorId: req.user._id,
    });
    res.status(201).json(new ApiResponse(201, { dispensing }, 'Medicine dispensed'));
  } catch (error) {
    next(error);
  }
}

export async function listDispensings(_req, res, next) {
  try {
    const dispensings = await pharmacyService.listDispensings();
    res.status(200).json(new ApiResponse(200, { dispensings }, 'Dispensings fetched'));
  } catch (error) {
    next(error);
  }
}
