import mongoose from 'mongoose';

export const PRESCRIPTION_STATUSES = [
  'sent_to_pharmacy',
  'under_review',
  'awaiting_payment',
  'accepted',
  'preparing',
  'ready_for_payment',
  'paid',
  'dispensed',
  'unavailable',
  'rejected',
  'cancelled',
];

const allocatedBatchSchema = new mongoose.Schema(
  {
    batch: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MedicineBatch',
      required: true,
    },
    batchNumber: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 }, // minor units
    expiryDate: { type: Date },
  },
  { _id: false }
);

const prescriptionItemSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: false,
    },
    medicineName: { type: String, required: true, trim: true },
    dosage: { type: String, trim: true, default: '' },
    frequency: { type: String, trim: true, default: '' },
    duration: { type: String, trim: true, default: '' },
    quantity: { type: Number, required: true, min: 1 },
    instructions: { type: String, trim: true, default: '' },
    availability: {
      type: String,
      enum: ['pending', 'available', 'partially_available', 'unavailable', 'not_available'],
      default: 'pending',
    },
    confirmedQuantity: { type: Number, min: 0, default: 0 },
    unavailableQuantity: { type: Number, min: 0, default: 0 },
    unavailabilityReason: { type: String, trim: true, default: '' },
    unitPrice: { type: Number, min: 0, default: 0 }, // minor units
    allocatedBatches: { type: [allocatedBatchSchema], default: [] },
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },
    consultation: { type: mongoose.Schema.Types.ObjectId, ref: 'Consultation', required: true },
    items: {
      type: [prescriptionItemSchema],
      required: true,
      validate: [(v) => v.length > 0, 'Prescription must have at least one medicine'],
    },
    status: { type: String, enum: PRESCRIPTION_STATUSES, default: 'sent_to_pharmacy' },
    invoice: { type: mongoose.Schema.Types.ObjectId, ref: 'Invoice' },
    acceptedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    acceptedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    reviewNotes: { type: String, trim: true, default: '' },
    dispensedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    dispensedAt: { type: Date },
    hasUnavailableItems: { type: Boolean, default: false },
  },
  { timestamps: true }
);

prescriptionSchema.index({ consultation: 1, createdAt: -1 });
prescriptionSchema.index({ status: 1, createdAt: -1 });
prescriptionSchema.index({ hasUnavailableItems: 1, reviewedAt: -1 });

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
