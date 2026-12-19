import mongoose from 'mongoose';

const serviceCatalogSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    name: { type: String, required: true, trim: true },
    category: {
      type: String,
      enum: ['REGISTRATION', 'LAB', 'PROCEDURE'],
      required: true,
    },
    basePriceETB: { type: Number, required: true, min: 0 },
    freeFollowUpWindowDays: { type: Number, default: 7, min: 0 },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const ServiceCatalog = mongoose.model('ServiceCatalog', serviceCatalogSchema);
