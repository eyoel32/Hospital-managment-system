import mongoose from 'mongoose';

export const INVOICE_SOURCE_TYPES = ['appointment', 'lab_request', 'pharmacy'];
export const INVOICE_STATUSES = ['unpaid', 'partially_paid', 'paid', 'void', 'refunded'];

const invoiceItemSchema = new mongoose.Schema(
  {
    description: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 }, // minor units
    total: { type: Number, required: true, min: 0 }, // minor units
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    sourceType: {
      type: String,
      enum: INVOICE_SOURCE_TYPES,
      required: true,
    },
    sourceId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    items: {
      type: [invoiceItemSchema],
      required: true,
      validate: [(v) => v.length > 0, 'Invoice must have at least one item'],
    },
    subtotal: {
      type: Number,
      required: true,
      min: 0,
    },
    discount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: INVOICE_STATUSES,
      default: 'unpaid',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

invoiceSchema.index({ patient: 1, createdAt: -1 });
invoiceSchema.index({ sourceType: 1, sourceId: 1 });
invoiceSchema.index({ status: 1, sourceType: 1 });

export const Invoice = mongoose.model('Invoice', invoiceSchema);
