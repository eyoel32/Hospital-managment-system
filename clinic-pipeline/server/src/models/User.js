import mongoose from 'mongoose';

const scheduleSlotSchema = new mongoose.Schema(
  {
    dayOfWeek: { type: Number, min: 0, max: 6, required: true }, // 0=Sun .. 6=Sat
    startTime: { type: String, required: true }, // "08:30"
    endTime: { type: String, required: true },   // "16:30"
    room: { type: String, required: true },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['ADMIN', 'RECEPTION', 'CASHIER', 'DOCTOR', 'LAB_TECH', 'PHARMACIST'],
      required: true,
    },
    department: { type: String, trim: true, default: '' },
    adminOverridePinHash: { type: String, default: null },
    schedule: { type: [scheduleSlotSchema], default: [] },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const User = mongoose.model('User', userSchema);
