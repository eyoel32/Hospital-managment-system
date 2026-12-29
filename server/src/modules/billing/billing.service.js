import mongoose from 'mongoose';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { Appointment } from '../../models/Appointment.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Prescription } from '../../models/Prescription.js';
import { Notification } from '../../models/Notification.js';
import { ApiError } from '../../utils/ApiError.js';
import { generatePrefixedId } from '../../utils/generateId.js';
import { recordAudit } from '../../utils/audit.js';
import {
  emitToAdmin,
  emitToCashier,
  emitToLabTechnicians,
  emitToPharmacists,
  emitToReception,
} from '../../socket/index.js';

const SOURCE_TYPE_LABELS = {
  appointment: 'Registration',
  lab_request: 'Laboratory',
  pharmacy: 'Pharmacy',
};

export async function notifyCashierOfUnpaidInvoice(invoiceId) {
  const invoice = await Invoice.findById(invoiceId).populate(
    'patient',
    'firstName lastName patientNumber'
  );
  if (!invoice || invoice.status !== 'unpaid') return;

  const patientName = invoice.patient
    ? `${invoice.patient.firstName} ${invoice.patient.lastName}`.trim()
    : 'Patient';
  const patientMrn = invoice.patient?.patientNumber || '';
  const typeLabel = SOURCE_TYPE_LABELS[invoice.sourceType] || invoice.sourceType;
  const amountMajor = (invoice.totalAmount / 100).toFixed(2);
  const title = `New Unpaid ${typeLabel} Invoice`;
  const message = `${patientName}${patientMrn ? ` (${patientMrn})` : ''} — ${invoice.invoiceNumber} (${amountMajor} ETB)`;

  const upsertResult = await Notification.updateOne(
    { invoice: invoice._id, type: 'INVOICE_UNPAID' },
    {
      $setOnInsert: {
        recipientRole: 'cashier',
        type: 'INVOICE_UNPAID',
        title,
        message,
        patientName,
        patientMrn,
        invoice: invoice._id,
        invoiceNumber: invoice.invoiceNumber,
        sourceType: invoice.sourceType,
        totalAmount: invoice.totalAmount,
        readBy: [],
      },
    },
    { upsert: true }
  );

  if (upsertResult.upsertedCount > 0) {
    const createdNotification = await Notification.findOne({
      invoice: invoice._id,
      type: 'INVOICE_UNPAID',
    }).lean();

    if (createdNotification) {
      emitToCashier('notification:new', {
        _id: createdNotification._id,
        recipientRole: createdNotification.recipientRole,
        type: createdNotification.type,
        title: createdNotification.title,
        message: createdNotification.message,
        patientName: createdNotification.patientName,
        patientMrn: createdNotification.patientMrn,
        invoice: createdNotification.invoice,
        invoiceNumber: createdNotification.invoiceNumber,
        sourceType: createdNotification.sourceType,
        totalAmount: createdNotification.totalAmount,
        createdAt: createdNotification.createdAt,
        isRead: false,
      });
    }
  }
}

export async function notifyLabTechniciansOfPaidRequest(labRequestId) {
  const labRequest = await LabRequest.findById(labRequestId).populate(
    'patient',
    'firstName lastName patientNumber'
  );
  if (!labRequest || labRequest.paymentStatus !== 'paid') return;

  const patientName = labRequest.patient
    ? `${labRequest.patient.firstName} ${labRequest.patient.lastName}`.trim()
    : 'Patient';
  const patientMrn = labRequest.patient?.patientNumber || '';
  const labRequestNumber = labRequest._id.toString().slice(-6).toUpperCase();
  const testNames = (labRequest.tests || []).map((t) => t.testName).filter(Boolean);
  const paidAt = labRequest.paidAt || new Date();
  const title = 'New Paid Laboratory Request';
  const message = `${patientName}${patientMrn ? ` (${patientMrn})` : ''} — #${labRequestNumber}: ${testNames.join(', ')}`;

  const upsertResult = await Notification.updateOne(
    { labRequest: labRequest._id, type: 'LAB_REQUEST_PAID' },
    {
      $setOnInsert: {
        recipientRole: 'lab_technician',
        type: 'LAB_REQUEST_PAID',
        title,
        message,
        patientName,
        patientMrn,
        labRequest: labRequest._id,
        labRequestNumber,
        testNames,
        paymentStatus: 'paid',
        paidAt,
        readBy: [],
      },
    },
    { upsert: true }
  );

  if (upsertResult.upsertedCount > 0) {
    const createdNotification = await Notification.findOne({
      labRequest: labRequest._id,
      type: 'LAB_REQUEST_PAID',
    }).lean();

    if (createdNotification) {
      emitToLabTechnicians('notification:new', {
        _id: createdNotification._id,
        recipientRole: createdNotification.recipientRole,
        type: createdNotification.type,
        title: createdNotification.title,
        message: createdNotification.message,
        patientName: createdNotification.patientName,
        patientMrn: createdNotification.patientMrn,
        labRequest: createdNotification.labRequest,
        labRequestNumber: createdNotification.labRequestNumber,
        testNames: createdNotification.testNames,
        paymentStatus: createdNotification.paymentStatus,
        paidAt: createdNotification.paidAt,
        createdAt: createdNotification.createdAt,
        isRead: false,
      });
    }
  }
}

export async function notifyPharmacistsOfPaidOrder(prescriptionId) {
  const prescription = await Prescription.findById(prescriptionId)
    .populate('patient', 'firstName lastName patientNumber')
    .populate('invoice', 'invoiceNumber totalAmount status');
  if (!prescription || prescription.status !== 'paid') return;

  const patientName = prescription.patient
    ? `${prescription.patient.firstName} ${prescription.patient.lastName}`.trim()
    : 'Patient';
  const patientMrn = prescription.patient?.patientNumber || '';
  const invoiceNumber = prescription.invoice?.invoiceNumber || '';
  const totalAmount = prescription.invoice?.totalAmount || 0;
  const amountMajor = (totalAmount / 100).toFixed(2);
  const title = 'Paid Pharmacy Order Ready';
  const message = `${patientName}${patientMrn ? ` (${patientMrn})` : ''} — ${invoiceNumber} (${amountMajor} ETB) paid and ready to dispense.`;

  const upsertResult = await Notification.updateOne(
    { prescription: prescription._id, type: 'PHARMACY_ORDER_PAID' },
    {
      $setOnInsert: {
        recipientRole: 'pharmacist',
        type: 'PHARMACY_ORDER_PAID',
        title,
        message,
        patientName,
        patientMrn,
        prescription: prescription._id,
        invoice: prescription.invoice?._id || null,
        invoiceNumber,
        totalAmount,
        paymentStatus: 'paid',
        paidAt: new Date(),
        readBy: [],
      },
    },
    { upsert: true }
  );

  if (upsertResult.upsertedCount > 0) {
    const createdNotification = await Notification.findOne({
      prescription: prescription._id,
      type: 'PHARMACY_ORDER_PAID',
    }).lean();

    if (createdNotification) {
      emitToPharmacists('notification:new', {
        _id: createdNotification._id,
        recipientRole: createdNotification.recipientRole,
        type: createdNotification.type,
        title: createdNotification.title,
        message: createdNotification.message,
        patientName: createdNotification.patientName,
        patientMrn: createdNotification.patientMrn,
        prescription: createdNotification.prescription,
        invoice: createdNotification.invoice,
        invoiceNumber: createdNotification.invoiceNumber,
        totalAmount: createdNotification.totalAmount,
        paymentStatus: createdNotification.paymentStatus,
        paidAt: createdNotification.paidAt,
        createdAt: createdNotification.createdAt,
        isRead: false,
      });
    }
  }
}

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
  const created = await Invoice.create(doc);
  if (created.status === 'unpaid') {
    await notifyCashierOfUnpaidInvoice(created._id);
  }
  emitToAdmin('dashboard:update', { type: 'invoice_created', invoiceId: created._id });
  return created;
}

export async function listInvoices({ status, sourceType, patientId, page = 1, limit = 20 }) {
  const filter = {};
  if (status) filter.status = status;
  if (sourceType) filter.sourceType = sourceType;
  if (patientId) filter.patient = patientId;

  const skip = (page - 1) * limit;
  const [rawItems, total] = await Promise.all([
    Invoice.find(filter)
      .populate('patient', 'patientNumber firstName lastName phone')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Invoice.countDocuments(filter),
  ]);

  const appointmentIds = rawItems
    .filter((inv) => inv.sourceType === 'appointment' && inv.sourceId)
    .map((inv) => inv.sourceId);

  const apptMap = new Map();
  if (appointmentIds.length > 0) {
    const appts = await Appointment.find({ _id: { $in: appointmentIds } }).select(
      '_id status checkedInAt'
    );
    appts.forEach((a) => apptMap.set(a._id.toString(), a));
  }

  const items = rawItems.map((inv) => {
    const obj = inv.toObject();
    if (obj.sourceType === 'appointment' && obj.sourceId) {
      const appt = apptMap.get(obj.sourceId.toString());
      obj.appointmentStatus = appt?.status || null;
      obj.sentToDoctor = Boolean(
        appt && ['waiting', 'in_consultation', 'completed'].includes(appt.status)
      );
    }
    return obj;
  });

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
  let paidLabRequestId = null;
  let paidPrescriptionId = null;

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


      if (amount > remaining) {
        throw new ApiError(400, `Payment amount exceeds remaining balance (${remaining} minor units)`);
      }

      const receiptNumber = `RCP-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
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
            receiptNumber,
          },
        ],
        { session }
      );

      const newPaidTotal = paidSoFar + amount;
      invoice.status = newPaidTotal >= invoice.totalAmount ? 'paid' : 'partially_paid';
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
            paidLabRequestId = labRequest._id;
          }
        } else if (invoice.sourceType === 'pharmacy') {
          const prescription = await Prescription.findById(invoice.sourceId).session(session);
          if (
            prescription &&
            ['awaiting_payment', 'ready_for_payment'].includes(prescription.status)
          ) {
            prescription.status = 'paid';
            await prescription.save({ session });
            paidPrescriptionId = prescription._id;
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

  if (paidLabRequestId) {
    try {
      await notifyLabTechniciansOfPaidRequest(paidLabRequestId);
    } catch (err) {
      console.error(`Failed to notify lab technicians for request ${paidLabRequestId}:`, err?.message || err);
    }
  }
  if (paidPrescriptionId) {
    try {
      await notifyPharmacistsOfPaidOrder(paidPrescriptionId);
    } catch (err) {
      console.error(`Failed to notify pharmacists for prescription ${paidPrescriptionId}:`, err?.message || err);
    }
  }

  try {
    const paymentPayload = {
      type: 'payment_recorded',
      paymentId: result.payment._id,
      invoiceId: result.invoice._id,
    };
    emitToAdmin('dashboard:update', paymentPayload);
    emitToCashier('dashboard:update', paymentPayload);
    emitToReception('dashboard:update', paymentPayload);
  } catch (err) {
    console.error('Failed to emit payment_recorded socket updates:', err?.message || err);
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
