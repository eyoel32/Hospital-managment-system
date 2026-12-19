import mongoose from 'mongoose';

const medicineSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    genericName: { type: String, required: true, trim: true },
    strength: { type: String, required: true, trim: true },
    dosageForm: { type: String, required: true, trim: true },
    unitPrice: { type: Number, required: true, min: 0 }, // minor units
    reorderLevel: { type: Number, default: 10, min: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

medicineSchema.index({ name: 1, strength: 1, dosageForm: 1 }, { unique: true });

export const Medicine = mongoose.model('Medicine', medicineSchema);
