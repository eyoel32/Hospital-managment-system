import mongoose from 'mongoose';
import { Medicine } from '../../models/Medicine.js';
import { MedicineBatch } from '../../models/MedicineBatch.js';
import { Prescription } from '../../models/Prescription.js';
import { Dispensing } from '../../models/Dispensing.js';
import { Consultation } from '../../models/Consultation.js';
import { Doctor } from '../../models/Doctor.js';
import { Invoice } from '../../models/Invoice.js';
import { Notification } from '../../models/Notification.js';
import { UnavailableMedicineReport } from '../../models/UnavailableMedicineReport.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { generatePrefixedId } from '../../utils/generateId.js';
import { createInvoice, notifyCashierOfUnpaidInvoice } from '../billing/billing.service.js';
import { emitToAdmin } from '../../socket/index.js';

export function normalizeMedicineKey(name = '') {
  return String(name).trim().replace(/\s+/g, ' ').toLowerCase();
}

export async function ensureUnavailableReportsForPrescription(prescription, notificationId = null) {
  if (!prescription) return [];

  const unavailableItems = (prescription.items || [])
    .filter(
      (i) =>
        ['unavailable', 'not_available', 'partially_available'].includes(i.availability) ||
        (i.availability === 'available' && i.confirmedQuantity < i.quantity)
    )
    .map((i) => {
      const availableQty = i.confirmedQuantity ?? 0;
      const unavailableQty = Math.max(0, i.quantity - availableQty);
      return {
        medicineName: String(i.medicineName || '').trim(),
        medicineKey: normalizeMedicineKey(i.medicineName),
        prescribedQuantity: i.quantity,
        availableQuantity: availableQty,
        unavailableQuantity: unavailableQty,
        reason: (i.unavailabilityReason || '').trim() || 'Marked unavailable by pharmacist',
      };
    })
    .filter((i) => i.medicineName && i.unavailableQuantity > 0);

  if (unavailableItems.length === 0) return [];

  const pharmacistId = prescription.reviewedBy?._id || prescription.reviewedBy || prescription.acceptedBy;
  const doctorId = prescription.doctor?._id || prescription.doctor;
  const patientId = prescription.patient?._id || prescription.patient;
  const reportCreatedAt = prescription.reviewedAt || prescription.updatedAt || new Date();

  const savedReports = [];
  for (const item of unavailableItems) {
    try {
      const doc = await UnavailableMedicineReport.findOneAndUpdate(
        { prescription: prescription._id, medicineKey: item.medicineKey },
        {
          $setOnInsert: {
            reportNumber: generatePrefixedId('UMR'),
            prescription: prescription._id,
            patient: patientId,
            doctor: doctorId,
            pharmacist: pharmacistId,
            medicineName: item.medicineName,
            medicineKey: item.medicineKey,
            prescribedQuantity: item.prescribedQuantity,
            availableQuantity: item.availableQuantity,
            unavailableQuantity: item.unavailableQuantity,
            reason: item.reason,
            reviewNotes: (prescription.reviewNotes || '').trim(),
            status: 'pending_review',
            notification: notificationId || null,
            createdAt: reportCreatedAt,
            updatedAt: reportCreatedAt,
          },
        },
        { upsert: true, new: true, timestamps: false }
      );
      if (doc) savedReports.push(doc);
    } catch (err) {
      // Handle concurrent duplicate-key race cleanly
      if (err?.code === 11000) {
        const existing = await UnavailableMedicineReport.findOne({
          prescription: prescription._id,
          medicineKey: item.medicineKey,
        });
        if (existing) savedReports.push(existing);
      } else {
        throw err;
      }
    }
  }

  return savedReports;
}

export async function notifyAdminOfUnavailableMedicines(prescriptionId) {
  const prescription = await Prescription.findById(prescriptionId)
    .populate('patient', 'firstName lastName patientNumber')
    .populate({ path: 'doctor', populate: { path: 'user', select: '_id fullName' } })
    .populate('reviewedBy', 'fullName');

  if (!prescription) return;

  const unavailableItems = (prescription.items || [])
    .filter((i) =>
      ['unavailable', 'not_available', 'partially_available'].includes(i.availability) ||
      (i.availability === 'available' && i.confirmedQuantity < i.quantity)
    )
    .map((i) => {
      const availableQty = i.confirmedQuantity ?? 0;
      const unavailableQty = Math.max(0, i.quantity - availableQty);
      return {
        medicineName: i.medicineName,
        prescribedQuantity: i.quantity,
        availableQuantity: availableQty,
        unavailableQuantity: unavailableQty,
        reason: i.unavailabilityReason || 'Marked unavailable by pharmacist',
      };
    });

  if (unavailableItems.length === 0) return;

  const savedReports = await ensureUnavailableReportsForPrescription(prescription);
  const primaryReportId = savedReports[0]?._id || null;

  const patientName = prescription.patient
    ? `${prescription.patient.firstName} ${prescription.patient.lastName}`.trim()
    : 'Patient';
  const patientMrn = prescription.patient?.patientNumber || '';
  const doctorName = prescription.doctor?.user?.fullName || 'Doctor';
  const pharmacistName = prescription.reviewedBy?.fullName || 'Pharmacist';
  const names = unavailableItems.map((u) => u.medicineName).join(', ');
  const title = 'Unavailable Medicine Report';
  const message = `${patientName}${patientMrn ? ` (${patientMrn})` : ''} — ${unavailableItems.length} medicine(s) unavailable (${names}). Prescribed by Dr. ${doctorName}. Reviewed by ${pharmacistName}.`;

  const upsertResult = await Notification.updateOne(
    { prescription: prescription._id, type: 'PHARMACY_UNAVAILABLE_REPORT' },
    {
      $setOnInsert: {
        recipientRole: 'admin',
        type: 'PHARMACY_UNAVAILABLE_REPORT',
        title,
        message,
        patientName,
        patientMrn,
        doctorName,
        prescription: prescription._id,
        unavailableReport: primaryReportId,
        unavailableItems,
        reason: unavailableItems.map((u) => `${u.medicineName}: ${u.reason}`).join('; '),
        readBy: [],
      },
    },
    { upsert: true }
  );

  const notificationDoc = await Notification.findOne({
    prescription: prescription._id,
    type: 'PHARMACY_UNAVAILABLE_REPORT',
  }).lean();

  if (notificationDoc && savedReports.length > 0) {
    await UnavailableMedicineReport.updateMany(
      { _id: { $in: savedReports.map((r) => r._id) }, notification: null },
      { $set: { notification: notificationDoc._id } }
    );
  }

  if (upsertResult.upsertedCount > 0 && notificationDoc) {
    emitToAdmin('notification:new', {
      _id: notificationDoc._id,
      recipientRole: notificationDoc.recipientRole,
      type: notificationDoc.type,
      title: notificationDoc.title,
      message: notificationDoc.message,
      patientName: notificationDoc.patientName,
      patientMrn: notificationDoc.patientMrn,
      doctorName: notificationDoc.doctorName,
      prescription: notificationDoc.prescription,
      unavailableReport: notificationDoc.unavailableReport || primaryReportId,
      unavailableItems: notificationDoc.unavailableItems,
      reason: notificationDoc.reason,
      createdAt: notificationDoc.createdAt,
      isRead: false,
    });
  }
}

export async function listMedicines() {
  const medicines = await Medicine.find({ isActive: true }).sort({ name: 1 });
  return medicines.map((m) => m.toObject());
}

export async function createMedicine(data, actorId) {
  const medicine = await Medicine.create(data);
  await recordAudit({
    userId: actorId,
    action: 'CREATE_MEDICINE',
    resourceType: 'Medicine',
    resourceId: medicine._id,
    changes: { name: medicine.name },
  });
  return medicine;
}

export async function addMedicineBatch({ medicineId, ...batchData }, actorId) {
  const medicine = await Medicine.findById(medicineId);
  if (!medicine) throw new ApiError(404, 'Medicine not found');

  const batch = await MedicineBatch.create({
    medicine: medicineId,
    ...batchData,
    expiryDate: new Date(batchData.expiryDate),
  });

  await recordAudit({
    userId: actorId,
    action: 'ADD_MEDICINE_BATCH',
    resourceType: 'MedicineBatch',
    resourceId: batch._id,
    changes: { medicineId, batchNumber: batch.batchNumber, quantity: batch.quantity },
  });

  return batch;
}

export async function createPrescription({ consultationId, items, user }) {
  const consultation = await Consultation.findById(consultationId);
  if (!consultation) throw new ApiError(404, 'Consultation not found');

  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (!doctorProfile || doctorProfile._id.toString() !== consultation.doctor.toString()) {
      throw new ApiError(403, 'Only the assigned doctor can create prescriptions');
    }
  }

  const snapshotItems = items.map((item) => ({
    medicine: item.medicineId || undefined,
    medicineName: item.medicineName.trim(),
    dosage: item.dosage || '',
    frequency: item.frequency || '',
    duration: item.duration || '',
    quantity: item.quantity,
    instructions: item.instructions || '',
  }));

  const prescription = await Prescription.create({
    patient: consultation.patient,
    doctor: consultation.doctor,
    consultation: consultation._id,
    items: snapshotItems,
    status: 'sent_to_pharmacy',
  });

  await recordAudit({
    userId: user._id,
    action: 'CREATE_PRESCRIPTION',
    resourceType: 'Prescription',
    resourceId: prescription._id,
    changes: { consultationId: consultation._id, itemCount: snapshotItems.length },
  });

  return prescription;
}

export async function listPrescriptions({ user, status, consultationId }) {
  const filter = {};
  if (status) {
    if (status.includes(',')) {
      filter.status = { $in: status.split(',').map((s) => s.trim()) };
    } else {
      filter.status = status;
    }
  }
  if (consultationId) filter.consultation = consultationId;

  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (doctorProfile) filter.doctor = doctorProfile._id;
  }

  return Prescription.find(filter)
    .populate('patient', 'patientNumber firstName lastName phone gender')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('invoice', 'invoiceNumber totalAmount status')
    .populate('reviewedBy', 'fullName')
    .populate('dispensedBy', 'fullName')
    .sort({ createdAt: -1 });
}

/**
 * Manual review details: returns prescribed items directly without any
 * MedicineBatch, stock, or expiry-date lookups.
 */
export async function getPrescriptionReviewDetails(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid prescription ID');
  }

  const prescription = await Prescription.findById(id)
    .populate('patient', 'patientNumber firstName lastName phone gender')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('invoice', 'invoiceNumber totalAmount status')
    .populate('reviewedBy', 'fullName')
    .populate('dispensedBy', 'fullName');

  if (!prescription) throw new ApiError(404, 'Prescription not found');

  const reviewItems = prescription.items.map((item, idx) => ({
    index: idx,
    ...item.toObject(),
  }));

  return {
    ...prescription.toObject(),
    reviewItems,
  };
}

export async function startPrescriptionReview(id, actorId) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid prescription ID');
  }

  const updated = await Prescription.findOneAndUpdate(
    { _id: id, status: 'sent_to_pharmacy' },
    { $set: { status: 'under_review', reviewedBy: actorId, reviewedAt: new Date() } },
    { new: true }
  );

  if (!updated) {
    const existing = await Prescription.findById(id);
    if (!existing) throw new ApiError(404, 'Prescription not found');
    if (existing.status === 'under_review') return existing;
    throw new ApiError(
      409,
      `Cannot start review for prescription with status "${existing.status}"`
    );
  }

  await recordAudit({
    userId: actorId,
    action: 'START_PRESCRIPTION_REVIEW',
    resourceType: 'Prescription',
    resourceId: updated._id,
    changes: { status: 'under_review' },
  });

  return updated;
}

/**
 * Saves pharmacist's manual availability decisions (Available / Unavailable).
 * Never inspects MedicineBatch, stored stock, or expiry dates.
 */
export async function submitPrescriptionReview({
  prescriptionId,
  items: submittedItems,
  reviewNotes = '',
  actorId,
}) {
  if (!mongoose.Types.ObjectId.isValid(prescriptionId)) {
    throw new ApiError(400, 'Invalid prescription ID');
  }

  const session = await mongoose.startSession();
  let updatedPrescriptionId = null;
  let createdInvoiceId = null;
  let hasUnavailableItems = false;

  try {
    await session.withTransaction(async () => {
      const prescription = await Prescription.findById(prescriptionId).session(session);
      if (!prescription) throw new ApiError(404, 'Prescription not found');

      if (!['sent_to_pharmacy', 'under_review'].includes(prescription.status)) {
        throw new ApiError(
          409,
          `Prescription has already been reviewed (current status: "${prescription.status}")`
        );
      }

      const existingInvoice = await Invoice.findOne({
        sourceType: 'pharmacy',
        sourceId: prescription._id,
      }).session(session);
      if (existingInvoice) {
        throw new ApiError(409, 'An invoice already exists for this prescription');
      }

      if (!Array.isArray(submittedItems) || submittedItems.length !== prescription.items.length) {
        throw new ApiError(400, 'Every prescribed medicine must be reviewed before submitting');
      }

      const invoiceLines = [];
      let anyAvailable = false;
      let anyUnavailable = false;

      for (let i = 0; i < prescription.items.length; i++) {
        const rxItem = prescription.items[i];
        const review = submittedItems.find((s) => s.index === i) || submittedItems[i];
        if (!review) {
          throw new ApiError(400, `Missing availability decision for ${rxItem.medicineName}`);
        }

        const decision = review.availability;
        const reason = (review.unavailabilityReason || '').trim();

        if (decision === 'unavailable') {
          rxItem.availability = 'unavailable';
          rxItem.confirmedQuantity = 0;
          rxItem.unavailableQuantity = rxItem.quantity;
          rxItem.unavailabilityReason = reason || 'Unavailable in pharmacy shop';
          rxItem.unitPrice = 0;
          rxItem.allocatedBatches = [];
          anyUnavailable = true;
          continue;
        }

        if (decision !== 'available') {
          throw new ApiError(400, `Invalid availability decision "${decision}"`);
        }

        const confirmedQty = Number(review.confirmedQuantity);
        if (!Number.isInteger(confirmedQty) || confirmedQty < 1) {
          throw new ApiError(
            400,
            `Confirmed quantity for ${rxItem.medicineName} must be at least 1`
          );
        }
        if (confirmedQty > rxItem.quantity) {
          throw new ApiError(
            400,
            `Confirmed quantity for ${rxItem.medicineName} cannot exceed prescribed quantity (${rxItem.quantity})`
          );
        }

        const unitPrice = Math.round(Number(review.unitPrice));
        if (!Number.isFinite(unitPrice) || unitPrice < 0) {
          throw new ApiError(
            400,
            `Selling price for ${rxItem.medicineName} must be a valid non-negative amount`
          );
        }

        const unavailableQty = rxItem.quantity - confirmedQty;

        rxItem.availability = 'available';
        rxItem.confirmedQuantity = confirmedQty;
        rxItem.unavailableQuantity = unavailableQty;
        rxItem.unavailabilityReason =
          unavailableQty > 0
            ? reason || `Only ${confirmedQty} of ${rxItem.quantity} available`
            : '';
        rxItem.unitPrice = unitPrice;
        rxItem.allocatedBatches = [];

        invoiceLines.push({
          description: rxItem.medicineName,
          quantity: confirmedQty,
          unitPrice,
        });

        anyAvailable = true;
        if (unavailableQty > 0) {
          anyUnavailable = true;
        }
      }

      prescription.reviewedBy = actorId;
      prescription.reviewedAt = new Date();
      prescription.reviewNotes = (reviewNotes || '').trim();
      prescription.hasUnavailableItems = anyUnavailable;
      hasUnavailableItems = anyUnavailable;

      if (anyAvailable && invoiceLines.length > 0) {
        const invoice = await createInvoice(
          {
            patientId: prescription.patient,
            sourceType: 'pharmacy',
            sourceId: prescription._id,
            items: invoiceLines,
            actorId,
          },
          session
        );
        prescription.invoice = invoice._id;
        prescription.status = 'awaiting_payment';
        prescription.acceptedBy = actorId;
        prescription.acceptedAt = new Date();
        createdInvoiceId = invoice._id;
      } else {
        // Zero items available — do NOT create a zero-value invoice
        prescription.status = 'unavailable';
      }

      await prescription.save({ session });
      updatedPrescriptionId = prescription._id;

      await recordAudit(
        {
          userId: actorId,
          action: 'REVIEW_PRESCRIPTION',
          resourceType: 'Prescription',
          resourceId: prescription._id,
          changes: {
            status: prescription.status,
            invoiceId: createdInvoiceId,
            hasUnavailableItems: anyUnavailable,
          },
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  if (createdInvoiceId) {
    try {
      await notifyCashierOfUnpaidInvoice(createdInvoiceId);
    } catch (err) {
      console.error(`Failed to notify cashier for pharmacy invoice ${createdInvoiceId}:`, err?.message || err);
    }
  }
  if (hasUnavailableItems && updatedPrescriptionId) {
    try {
      await notifyAdminOfUnavailableMedicines(updatedPrescriptionId);
    } catch (err) {
      console.error(`Failed to notify admin for unavailable medicines (${updatedPrescriptionId}):`, err?.message || err);
    }
  }

  return Prescription.findById(updatedPrescriptionId)
    .populate('patient', 'patientNumber firstName lastName phone')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('invoice', 'invoiceNumber totalAmount status')
    .populate('reviewedBy', 'fullName');
}

export async function acceptPrescription(id, actorId) {
  throw new ApiError(
    400,
    'Please use the manual prescription review form to confirm availability and selling prices.'
  );
}

export async function listUnavailableReports(user) {
  const filter = {
    $or: [
      { hasUnavailableItems: true },
      { 'items.availability': { $in: ['unavailable', 'not_available', 'partially_available'] } },
    ],
  };

  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (doctorProfile) filter.doctor = doctorProfile._id;
  }

  return Prescription.find(filter)
    .populate('patient', 'patientNumber firstName lastName phone')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('reviewedBy', 'fullName')
    .populate('invoice', 'invoiceNumber totalAmount status')
    .sort({ reviewedAt: -1, updatedAt: -1 });
}

/**
 * Completes a paid pharmacy sale without deducting stock or requiring MedicineBatch records.
 */
export async function dispensePrescription({ prescriptionId, actorId }) {
  if (!mongoose.Types.ObjectId.isValid(prescriptionId)) {
    throw new ApiError(400, 'Invalid prescription ID');
  }

  const session = await mongoose.startSession();
  let dispensing;

  try {
    await session.withTransaction(async () => {
      const prescription = await Prescription.findOneAndUpdate(
        { _id: prescriptionId, status: 'paid' },
        {
          $set: {
            status: 'dispensed',
            dispensedBy: actorId,
            dispensedAt: new Date(),
          },
        },
        { new: true, session }
      );

      if (!prescription) {
        const existing = await Prescription.findById(prescriptionId).session(session);
        if (!existing) throw new ApiError(404, 'Prescription not found');
        if (existing.status === 'dispensed') {
          throw new ApiError(409, 'This pharmacy sale has already been completed');
        }
        throw new ApiError(400, 'Prescription must be fully paid before completing the sale');
      }

      const existingDispensing = await Dispensing.findOne({
        prescription: prescription._id,
      }).session(session);
      if (existingDispensing) {
        throw new ApiError(409, 'A dispensing record already exists for this prescription');
      }

      if (!prescription.invoice) {
        throw new ApiError(400, 'Prescription has no linked invoice');
      }
      const invoice = await Invoice.findById(prescription.invoice).session(session);
      if (!invoice || invoice.status !== 'paid') {
        throw new ApiError(400, 'Linked pharmacy invoice must be fully paid before completing');
      }

      const dispensedItems = [];
      for (const item of prescription.items) {
        if (['unavailable', 'not_available'].includes(item.availability)) {
          continue;
        }
        const qtyToSupply =
          item.confirmedQuantity > 0
            ? item.confirmedQuantity
            : item.availability === 'pending'
              ? item.quantity
              : 0;
        if (qtyToSupply <= 0) continue;

        dispensedItems.push({
          medicine: item.medicine || undefined,
          medicineName: item.medicineName,
          quantity: qtyToSupply,
          unitPrice: item.unitPrice || 0,
        });
      }

      if (dispensedItems.length === 0) {
        throw new ApiError(400, 'No available medicines to complete for this prescription');
      }

      const [created] = await Dispensing.create(
        [
          {
            prescription: prescription._id,
            patient: prescription.patient,
            pharmacist: actorId,
            items: dispensedItems,
            invoice: prescription.invoice,
            dispensedAt: new Date(),
          },
        ],
        { session }
      );

      await recordAudit(
        {
          userId: actorId,
          action: 'COMPLETE_PHARMACY_SALE',
          resourceType: 'Dispensing',
          resourceId: created._id,
          changes: { prescriptionId: prescription._id, itemCount: dispensedItems.length },
        },
        session
      );

      dispensing = created;
    });
  } finally {
    await session.endSession();
  }

  return dispensing;
}

export async function listDispensings() {
  return Dispensing.find()
    .populate('patient', 'patientNumber firstName lastName')
    .populate('pharmacist', 'fullName')
    .populate('invoice', 'invoiceNumber totalAmount status')
    .sort({ dispensedAt: -1 });
}
