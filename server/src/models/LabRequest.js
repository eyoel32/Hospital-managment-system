import mongoose from 'mongoose';

export const LAB_REQUEST_STATUSES = [
  'awaiting_payment',
  'paid',
  'processing',
  'result_entered',
  'verified',
  'released',
  'cancelled',
];

export const LAB_PAYMENT_STATUSES = ['unpaid', 'paid', 'partially_paid', 'refunded'];

const labRequestTestSchema = new mongoose.Schema(
  {
    labTest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabTest',
      required: true,
    },
    testName: { type: String, required: true },
    price: { type: Number, required: true, min: 0 }, // minor units snapshot
    result: { type: String, default: '' },
    unit: { type: String, default: '' },
    referenceRange: { type: String, default: '' },
    resultStatus: { type: String, default: 'pending' },
  },
  { _id: false }
);

const labRequestSchema = new mongoose.Schema(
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
    tests: {
      type: [labRequestTestSchema],
      required: true,
      validate: [(v) => v.length > 0, 'At least one lab test is required'],
    },
    status: {
      type: String,
      enum: LAB_REQUEST_STATUSES,
      default: 'awaiting_payment',
    },
    paymentStatus: {
      type: String,
      enum: LAB_PAYMENT_STATUSES,
      default: 'unpaid',
    },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
    paidAt: {
      type: Date,
    },
    pricedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    pricedAt: {
      type: Date,
    },
    processedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    verifiedAt: {
      type: Date,
    },
    releasedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

labRequestSchema.index({ consultation: 1, createdAt: -1 });
labRequestSchema.index({ status: 1, paymentStatus: 1, createdAt: -1 });

export const LabRequest = mongoose.model('LabRequest', labRequestSchema);
