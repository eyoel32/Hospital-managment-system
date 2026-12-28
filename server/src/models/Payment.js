import mongoose from 'mongoose';

export const PAYMENT_METHODS = ['cash', 'bank_transfer', 'mobile_money'];
export const PAYMENT_STATUSES = ['successful', 'failed', 'refunded'];

const paymentSchema = new mongoose.Schema(
  {
    invoice: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Invoice',
      required: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    amount: {
      type: Number, // minor units
      required: true,
      min: 1,
    },
    method: {
      type: String,
      enum: PAYMENT_METHODS,
      required: true,
    },
    transactionReference: {
      type: String,
      trim: true,
    },
    receivedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    paidAt: {
      type: Date,
      default: Date.now,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: 'successful',
    },
    receiptNumber: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

paymentSchema.index({ invoice: 1, createdAt: -1 });
paymentSchema.index({ invoice: 1, status: 1 });
paymentSchema.index({ status: 1, paidAt: -1 });
paymentSchema.index({ patient: 1, paidAt: -1 });

export const Payment = mongoose.model('Payment', paymentSchema);
