import mongoose from 'mongoose';

const invoiceSchema = new mongoose.Schema(
  {
    receiptNumber: { type: String, required: true, unique: true },
    encounterId: { type: mongoose.Schema.Types.ObjectId, ref: 'Encounter', required: true, index: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    invoiceType: { type: String, enum: ['REGISTRATION', 'LAB'], required: true },
    items: [
      {
        code: String,
        name: String,
        priceETB: Number,
      },
    ],
    totalOriginalETB: { type: Number, required: true, min: 0 },
    totalDiscountETB: { type: Number, default: 0, min: 0 },
    totalPayableETB: { type: Number, required: true, min: 0 },
    adjustmentAudit: [
      {
        reason: String,
        discountETB: Number,
        approvedByAdminId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        adjustedAt: { type: Date, default: Date.now },
      },
    ],
    paymentStatus: { type: String, enum: ['UNPAID', 'PAID'], default: 'UNPAID', index: true },
    payments: [
      {
        method: {
          type: String,
          enum: ['CASH', 'TELEBIRR', 'CBE_BIRR', 'POS_CARD', 'INSURANCE'],
          required: true,
        },
        amountETB: { type: Number, required: true, min: 0 },
        transactionRef: { type: String, default: '' },
        collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
        paidAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

export const Invoice = mongoose.model('Invoice', invoiceSchema);
