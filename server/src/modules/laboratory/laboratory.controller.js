import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as labService from './laboratory.service.js';

export const createLabTestSchema = z.object({
  name: z.string().min(2, 'Test name is required'),
  description: z.string().optional(),
  sampleType: z.string().min(2, 'Sample type is required'),
  price: z.number().int().min(0, 'Price must be non-negative integer (minor units)'),
});

export const createLabRequestSchema = z.object({
  consultationId: z.string().min(1, 'Consultation ID is required'),
  testIds: z.array(z.string().min(1)).min(1, 'Select at least one test'),
});

export const enterResultsSchema = z.object({
  results: z
    .array(
      z.object({
        labTestId: z.string().min(1),
        result: z.string().min(1, 'Result value is required'),
        unit: z.string().optional(),
        referenceRange: z.string().optional(),
      })
    )
    .min(1),
});

export const priceLabRequestSchema = z.object({
  prices: z
    .array(
      z.object({
        labTestId: z.string().min(1),
        unitPrice: z.number().int().min(0, 'Price must be a non-negative integer (minor units)'),
      })
    )
    .min(1),
});

export async function listLabTests(req, res, next) {
  try {
    const isActive = req.query.isActive !== undefined ? req.query.isActive === 'true' : true;
    const tests = await labService.listLabTests({ isActive });
    res.status(200).json(new ApiResponse(200, { tests }, 'Lab tests fetched'));
  } catch (error) {
    next(error);
  }
}

export async function createLabTest(req, res, next) {
  try {
    const test = await labService.createLabTest(req.body, req.user._id);
    res.status(201).json(new ApiResponse(201, { test }, 'Lab test created'));
  } catch (error) {
    next(error);
  }
}

export async function createLabRequest(req, res, next) {
  try {
    const labRequest = await labService.createLabRequest({
      ...req.body,
      user: req.user,
    });
    res.status(201).json(new ApiResponse(201, { labRequest }, 'Lab request created'));
  } catch (error) {
    next(error);
  }
}

export async function listLabRequests(req, res, next) {
  try {
    const requests = await labService.listLabRequests({
      user: req.user,
      consultationId: req.query.consultationId,
      status: req.query.status,
    });
    res.status(200).json(new ApiResponse(200, { requests }, 'Lab requests fetched'));
  } catch (error) {
    next(error);
  }
}

export async function enterLabResults(req, res, next) {
  try {
    const labRequest = await labService.enterLabResults({
      id: req.params.id,
      results: req.body.results,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, { labRequest }, 'Lab results entered'));
  } catch (error) {
    next(error);
  }
}

export async function verifyLabResults(req, res, next) {
  try {
    const labRequest = await labService.verifyLabResults({
      id: req.params.id,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, { labRequest }, 'Lab results verified'));
  } catch (error) {
    next(error);
  }
}

export async function releaseLabResults(req, res, next) {
  try {
    const labRequest = await labService.releaseLabResults({
      id: req.params.id,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, { labRequest }, 'Lab results released'));
  } catch (error) {
    next(error);
  }
}

export async function priceLabRequest(req, res, next) {
  try {
    const result = await labService.priceLabRequest({
      id: req.params.id,
      prices: req.body.prices,
      user: req.user,
    });
    res.status(200).json(new ApiResponse(200, result, 'Lab request priced and invoice generated'));
  } catch (error) {
    next(error);
  }
}
