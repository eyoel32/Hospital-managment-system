import mongoose from 'mongoose';

export const CONSULTATION_STATUSES = ['in_progress', 'awaiting_results', 'completed'];

const consultationSchema = new mongoose.Schema(
  {
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      required: true,
      unique: true,
    },
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
    },
    symptoms: {
      type: String,
      trim: true,
      default: '',
    },
    examination: {
      type: String,
      trim: true,
      default: '',
    },
    clinicalNotes: {
      type: String,
      trim: true,
      default: '',
    },
    initialDiagnosis: {
      type: String,
      trim: true,
      default: '',
    },
    finalDiagnosis: {
      type: String,
      trim: true,
      default: '',
    },
    treatmentPlan: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: CONSULTATION_STATUSES,
      default: 'in_progress',
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    completedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

consultationSchema.index({ doctor: 1, status: 1, createdAt: -1 });
consultationSchema.index({ patient: 1, createdAt: -1 });

export const Consultation = mongoose.model('Consultation', consultationSchema);
