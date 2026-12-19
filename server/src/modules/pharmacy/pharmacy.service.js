import mongoose from 'mongoose';
import { Medicine } from '../../models/Medicine.js';
import { MedicineBatch } from '../../models/MedicineBatch.js';
import { Prescription } from '../../models/Prescription.js';
import { Dispensing } from '../../models/Dispensing.js';
import { Consultation } from '../../models/Consultation.js';
import { Doctor } from '../../models/Doctor.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { createInvoice } from '../billing/billing.service.js';

export async function listMedicines() {
  const medicines = await Medicine.find({ isActive: true }).sort({ name: 1 });
  const now = new Date();
  const batches = await MedicineBatch.find({
    quantity: { $gt: 0 },
    expiryDate: { $gt: now },
  }).sort({ expiryDate: 1 });

  const stockMap = new Map();
  for (const b of batches) {
    const key = b.medicine.toString();
    stockMap.set(key, (stockMap.get(key) || 0) + b.quantity);
  }

  return medicines.map((m) => ({
    ...m.toObject(),
    availableStock: stockMap.get(m._id.toString()) || 0,
  }));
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
  if (status) filter.status = status;
  if (consultationId) filter.consultation = consultationId;

  if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (doctorProfile) filter.doctor = doctorProfile._id;
  }

  return Prescription.find(filter)
    .populate('patient', 'patientNumber firstName lastName')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('invoice', 'invoiceNumber totalAmount status')
    .sort({ createdAt: -1 });
}

export async function acceptPrescription(id, actorId) {
  const prescription = await Prescription.findById(id);
  if (!prescription) throw new ApiError(404, 'Prescription not found');

  if (prescription.status !== 'sent_to_pharmacy') {
    throw new ApiError(400, `Cannot accept prescription with status "${prescription.status}"`);
  }

  const now = new Date();
  const medIds = prescription.items.map((i) => i.medicine);
  const medicines = await Medicine.find({ _id: { $in: medIds } });
  const medMap = new Map(medicines.map((m) => [m._id.toString(), m]));

  for (const item of prescription.items) {
    const batches = await MedicineBatch.find({
      medicine: item.medicine,
      quantity: { $gt: 0 },
      expiryDate: { $gt: now },
    });
    const available = batches.reduce((sum, b) => sum + b.quantity, 0);
    if (available < item.quantity) {
      throw new ApiError(
        400,
        `Insufficient non-expired stock for ${item.medicineName} (available: ${available}, required: ${item.quantity})`
      );
    }
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const invoice = await createInvoice(
        {
          patientId: prescription.patient,
          sourceType: 'pharmacy',
          sourceId: prescription._id,
          items: prescription.items.map((item) => {
            const med = medMap.get(item.medicine.toString());
            return {
              description: item.medicineName,
              quantity: item.quantity,
              unitPrice: med ? med.unitPrice : 0,
            };
          }),
          actorId,
        },
        session
      );

      prescription.status = 'ready_for_payment';
      prescription.invoice = invoice._id;
      prescription.acceptedBy = actorId;
      prescription.acceptedAt = new Date();
      await prescription.save({ session });

      await recordAudit(
        {
          userId: actorId,
          action: 'ACCEPT_PRESCRIPTION',
          resourceType: 'Prescription',
          resourceId: prescription._id,
          changes: { status: 'ready_for_payment', invoiceId: invoice._id },
        },
        session
      );
    });
  } finally {
    await session.endSession();
  }

  return Prescription.findById(prescription._id).populate(
    'invoice',
    'invoiceNumber totalAmount status'
  );
}

export async function dispensePrescription({ prescriptionId, actorId }) {
  const session = await mongoose.startSession();
  let dispensing;

  try {
    await session.withTransaction(async () => {
      const prescription = await Prescription.findById(prescriptionId).session(session);
      if (!prescription) throw new ApiError(404, 'Prescription not found');

      if (prescription.status !== 'paid') {
        throw new ApiError(400, 'Prescription must be fully paid before dispensing');
      }

      const now = new Date();
      const dispensedItems = [];

      for (const item of prescription.items) {
        let remainingToDeduct = item.quantity;
        const batches = await MedicineBatch.find({
          medicine: item.medicine,
          quantity: { $gt: 0 },
          expiryDate: { $gt: now },
        })
          .sort({ expiryDate: 1 }) // FEFO: First Expiry, First Out
          .session(session);

        for (const batch of batches) {
          if (remainingToDeduct <= 0) break;
          const take = Math.min(batch.quantity, remainingToDeduct);
          batch.quantity -= take;
          await batch.save({ session });

          dispensedItems.push({
            medicine: item.medicine,
            batch: batch._id,
            quantity: take,
            unitPrice: batch.sellingPrice,
          });
          remainingToDeduct -= take;
        }

        if (remainingToDeduct > 0) {
          throw new ApiError(400, `Insufficient stock during dispensing for ${item.medicineName}`);
        }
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

      prescription.status = 'dispensed';
      await prescription.save({ session });

      await recordAudit(
        {
          userId: actorId,
          action: 'DISPENSE_MEDICINE',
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
