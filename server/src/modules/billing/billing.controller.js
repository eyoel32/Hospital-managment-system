import { z } from 'zod';
import { PAYMENT_METHODS } from '../../models/Payment.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as billingService from './billing.service.js';

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, 'Invoice ID is required'),
  amount: z.number().int().min(1, 'Amount must be a positive integer (minor units)'),
  method: z.enum(PAYMENT_METHODS),
  transactionReference: z.string().optional(),
});

export async function listInvoices(req, res, next) {
  try {
    const { status, sourceType, patientId, page, limit } = req.query;
    const result = await billingService.listInvoices({
      status,
      sourceType,
      patientId,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.status(200).json(new ApiResponse(200, result, 'Invoices fetched'));
  } catch (error) {
    next(error);
  }
}

export async function getInvoiceById(req, res, next) {
  try {
    const result = await billingService.getInvoiceById(req.params.id);
    res.status(200).json(new ApiResponse(200, result, 'Invoice fetched'));
  } catch (error) {
    next(error);
  }
}

export async function recordPayment(req, res, next) {
  try {
    const result = await billingService.recordPayment({
      ...req.body,
      actorId: req.user._id,
    });
    res.status(201).json(new ApiResponse(201, result, 'Payment recorded'));
  } catch (error) {
    next(error);
  }
}

export async function listPayments(req, res, next) {
  try {
    const { invoiceId, patientId, page, limit } = req.query;
    const result = await billingService.listPayments({
      invoiceId,
      patientId,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
    res.status(200).json(new ApiResponse(200, result, 'Payments fetched'));
  } catch (error) {
    next(error);
  }
}
