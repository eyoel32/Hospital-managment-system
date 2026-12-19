import mongoose from 'mongoose';

export const PRESCRIPTION_STATUSES = [
  'sent_to_pharmacy',
  'accepted',
  'preparing',
  'ready_for_payment',
  'paid',
  'dispensed',
  'rejected',
  'cancelled',
];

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
  },
  { _id: false }
);

const prescriptionSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
    },
    items: {
      type: [prescriptionItemSchema],
      required: true,
      validate: [(v) => v.length > 0, 'Prescription must have at least one medicine'],
    },
    status: {
      type: String,
      enum: PRESCRIPTION_STATUSES,
      default: 'sent_to_pharmacy',
    },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    acceptedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    acceptedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

prescriptionSchema.index({ consultation: 1, createdAt: -1 });
prescriptionSchema.index({ status: 1, createdAt: -1 });

export const Prescription = mongoose.model('Prescription', prescriptionSchema);
