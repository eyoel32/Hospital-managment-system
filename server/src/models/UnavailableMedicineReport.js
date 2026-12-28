import mongoose from 'mongoose';

export const UNAVAILABLE_REPORT_STATUSES = ['pending_review', 'reviewed', 'resolved'];

const unavailableMedicineReportSchema = new mongoose.Schema(
  {
    reportNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      required: true,
      index: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    pharmacist: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    medicineName: {
      type: String,
      required: true,
      trim: true,
    },
    medicineKey: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    prescribedQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    availableQuantity: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    unavailableQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    reason: {
      type: String,
      trim: true,
      default: '',
    },
    reviewNotes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: UNAVAILABLE_REPORT_STATUSES,
      default: 'pending_review',
      index: true,
    },
    reviewedByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    resolvedByAdmin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    notification: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Notification',
      default: null,
    },
  },
  { timestamps: true }
);

// Prevent duplicate reports for the same medicine within the same prescription
unavailableMedicineReportSchema.index({ prescription: 1, medicineKey: 1 }, { unique: true });
unavailableMedicineReportSchema.index({ status: 1, createdAt: -1 });
unavailableMedicineReportSchema.index({ patient: 1, createdAt: -1 });
unavailableMedicineReportSchema.index({ createdAt: -1 });

export const UnavailableMedicineReport = mongoose.model(
  'UnavailableMedicineReport',
  unavailableMedicineReportSchema
);
