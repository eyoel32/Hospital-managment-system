import mongoose from 'mongoose';

const medicineBatchSchema = new mongoose.Schema(
  {
    medicine: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Medicine',
      required: true,
    },
    batchNumber: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0 },
    purchasePrice: { type: Number, required: true, min: 0 }, // minor units
    sellingPrice: { type: Number, required: true, min: 0 }, // minor units
    expiryDate: { type: Date, required: true },
  },
  { timestamps: true }
);

medicineBatchSchema.index({ medicine: 1, expiryDate: 1 });
medicineBatchSchema.index({ medicine: 1, batchNumber: 1 }, { unique: true });

export const MedicineBatch = mongoose.model('MedicineBatch', medicineBatchSchema);
