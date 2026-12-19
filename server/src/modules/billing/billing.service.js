import mongoose from 'mongoose';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { Appointment } from '../../models/Appointment.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Prescription } from '../../models/Prescription.js';
import { ApiError } from '../../utils/ApiError.js';
import { generatePrefixedId } from '../../utils/generateId.js';
import { recordAudit } from '../../utils/audit.js';

export async function createInvoice(
  { patientId, sourceType, sourceId, items, discount = 0, actorId },
  session = null
) {
  const computedItems = items.map((item) => {
    const quantity = Number(item.quantity);
    const unitPrice = Math.round(Number(item.unitPrice));
    return {
      description: item.description,
      quantity,
      unitPrice,
      total: quantity * unitPrice,
    };
  });

  const subtotal = computedItems.reduce((sum, item) => sum + item.total, 0);
  const safeDiscount = Math.min(Math.max(0, Math.round(discount)), subtotal);
  const totalAmount = subtotal - safeDiscount;

  const doc = {
    invoiceNumber: generatePrefixedId('INV'),
    patient: patientId,
    sourceType,
    sourceId,
    items: computedItems,
    subtotal,
    discount: safeDiscount,
    totalAmount,
    status: totalAmount === 0 ? 'paid' : 'unpaid',
    createdBy: actorId,
  };

  if (session) {
    const [created] = await Invoice.create([doc], { session });
    return created;
  }
  return Invoice.create(doc);
}

export async function listInvoices({ status, sourceType, patientId, page = 1, limit = 20 }) {
  const filter = {};
  if (status) filter.status = status;
  if (sourceType) filter.sourceType = sourceType;
  if (patientId) filter.patient = patientId;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Invoice.find(filter)
      .populate('patient', 'patientNumber firstName lastName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getInvoiceById(id) {
  const invoice = await Invoice.findById(id).populate(
    'patient',
    'patientNumber firstName lastName phone'
  );
  if (!invoice) {
    throw new ApiError(404, 'Invoice not found');
  }
  const payments = await Payment.find({ invoice: invoice._id })
    .populate('receivedBy', 'fullName role')
    .sort({ paidAt: -1 });

  return { invoice, payments };
}

export async function recordPayment({ invoiceId, amount, method, transactionReference, actorId }) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const invoice = await Invoice.findById(invoiceId).session(session);
      if (!invoice) {
        throw new ApiError(404, 'Invoice not found');
      }

      if (['paid', 'void', 'refunded'].includes(invoice.status)) {
        throw new ApiError(400, `Cannot record payment for invoice with status "${invoice.status}"`);
      }

      const existingPayments = await Payment.find({
        invoice: invoice._id,
        status: 'successful',
      }).session(session);

      const paidSoFar = existingPayments.reduce((sum, p) => sum + p.amount, 0);
      const remaining = invoice.totalAmount - paidSoFar;


      if (invoice.sourceType !== 'lab_request' && amount > remaining) {
        throw new ApiError(400, `Payment amount exceeds remaining balance (${remaining} minor units)`);
      }

      const [payment] = await Payment.create(
        [
          {
            invoice: invoice._id,
            patient: invoice.patient,
            amount,
            method,
            transactionReference,
            receivedBy: actorId,
            paidAt: new Date(),
            status: 'successful',
          },
        ],
        { session }
      );

      const newPaidTotal = paidSoFar + amount;
      invoice.status = newPaidTotal === invoice.totalAmount ? 'paid' : 'partially_paid';
      await invoice.save({ session });

      if (invoice.status === 'paid') {
        if (invoice.sourceType === 'appointment') {
          const appointment = await Appointment.findById(invoice.sourceId).session(session);
          if (appointment && appointment.status === 'pending_payment') {
            appointment.status = 'confirmed';
            appointment.confirmedAt = new Date();
            await appointment.save({ session });
          }
        } else if (invoice.sourceType === 'lab_request') {
          const labRequest = await LabRequest.findById(invoice.sourceId).session(session);
          if (labRequest && labRequest.status === 'awaiting_payment') {
            labRequest.status = 'paid';
            labRequest.paymentStatus = 'paid';
            labRequest.paidAt = new Date();
            await labRequest.save({ session });
          }
        } else if (invoice.sourceType === 'pharmacy') {
          const prescription = await Prescription.findById(invoice.sourceId).session(session);
          if (prescription && prescription.status === 'ready_for_payment') {
            prescription.status = 'paid';
            await prescription.save({ session });
          }
        }
      }

      await recordAudit(
        {
          userId: actorId,
          action: 'RECORD_PAYMENT',
          resourceType: 'Payment',
          resourceId: payment._id,
          changes: {
            invoiceId: invoice._id,
            amount,
            method,
            invoiceStatus: invoice.status,
          },
        },
        session
      );

      result = { payment, invoice };
    });
  } finally {
    await session.endSession();
  }

  return result;
}

export async function listPayments({ invoiceId, patientId, page = 1, limit = 20 }) {
  const filter = {};
  if (invoiceId) filter.invoice = invoiceId;
  if (patientId) filter.patient = patientId;

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('invoice', 'invoiceNumber sourceType totalAmount status')
      .populate('patient', 'patientNumber firstName lastName')
      .populate('receivedBy', 'fullName')
      .sort({ paidAt: -1 })
      .skip(skip)
      .limit(limit),
    Payment.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}
