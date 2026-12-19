import mongoose from 'mongoose';

export const ENCOUNTER_STATUSES = [
  'PENDING_REG_PAYMENT',
  'WAITING_FOR_DOCTOR',
  'FOLLOWUP_SCHEDULED',
  'PENDING_LAB_PAYMENT',
  'IN_LAB',
  'AT_PHARMACY',
  'COMPLETED',
];

const encounterSchema = new mongoose.Schema(
  {
    visitNumber: { type: String, required: true, unique: true },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true, index: true },
    patientSnapshot: {
      mrn: String,
      fullName: String,
      phone: String,
      gender: String,
    },
    doctorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedScheduleSlot: {
      startTime: String,
      endTime: String,
      room: String,
    },
    status: {
      type: String,
      enum: ENCOUNTER_STATUSES,
      default: 'PENDING_REG_PAYMENT',
      index: true,
    },
    doctorOrders: {
      checkupNotes: { type: String, default: '' },
      followUpDate: { type: Date, default: null },
      labTests: [{ type: String }],
      labCompleted: { type: Boolean, default: false },
    },
    pharmacySummary: {
      dispensedNotes: { type: String, default: '' },
      dispensedAt: { type: Date, default: null },
      dispensedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
  },
  { timestamps: true }
);

export const Encounter = mongoose.model('Encounter', encounterSchema);
