import mongoose from 'mongoose';

const labTestSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    sampleType: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number, // minor units
      required: true,
      min: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

export const LabTest = mongoose.model('LabTest', labTestSchema);
