import mongoose from 'mongoose';

const unavailableItemSchema = new mongoose.Schema(
  {
    medicineName: { type: String, required: true, trim: true },
    prescribedQuantity: { type: Number, required: true, min: 0 },
    availableQuantity: { type: Number, required: true, min: 0 },
    unavailableQuantity: { type: Number, required: true, min: 0 },
    reason: { type: String, trim: true, default: '' },
  },
  { _id: false }
);

const notificationSchema = new mongoose.Schema(
  {
    recipientRole: {
      type: String,
      enum: ['receptionist', 'doctor', 'cashier', 'lab_technician', 'pharmacist', 'admin'],
      default: 'receptionist',
      index: true,
    },
    recipientUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'FOLLOW_UP_REQUEST',
        'FOLLOW_UP_REJECTED',
        'FOLLOW_UP_CANCELLED',
        'INVOICE_UNPAID',
        'LAB_REQUEST_PAID',
        'PHARMACY_ORDER_PAID',
        'PHARMACY_UNAVAILABLE_REPORT',
      ],
      default: 'FOLLOW_UP_REQUEST',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    action: { type: String, trim: true, default: '' },
    reason: { type: String, trim: true, default: '' },
    patientName: { type: String, trim: true, default: '' },
    patientMrn: { type: String, trim: true, default: '' },
    doctorName: { type: String, trim: true, default: '' },
    recommendedDate: { type: Date, default: null },
    followUpPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'FollowUpPlan',
      default: null,
    },
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      default: null,
    },
    invoiceNumber: { type: String, trim: true, default: '' },
    sourceType: { type: String, trim: true, default: '' },
    totalAmount: { type: Number, default: 0 },
    labRequest: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LabRequest',
      default: null,
    },
    labRequestNumber: { type: String, trim: true, default: '' },
    testNames: { type: [String], default: [] },
    paymentStatus: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: null },
    prescription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Prescription',
      default: null,
    },
    unavailableReport: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'UnavailableMedicineReport',
      default: null,
    },
    unavailableItems: { type: [unavailableItemSchema], default: [] },
    readBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

notificationSchema.index(
  { followUpPlan: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { followUpPlan: { $type: 'objectId' } },
  }
);

notificationSchema.index(
  { invoice: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { invoice: { $type: 'objectId' } },
  }
);

notificationSchema.index(
  { labRequest: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { labRequest: { $type: 'objectId' } },
  }
);

notificationSchema.index(
  { prescription: 1, type: 1 },
  {
    unique: true,
    partialFilterExpression: { prescription: { $type: 'objectId' } },
  }
);

export const Notification = mongoose.model('Notification', notificationSchema);
