import mongoose from 'mongoose';

export const FOLLOW_UP_STATUSES = [
  'pending_reception',
  'scheduled',
  'completed',
  'rejected',
  'cancelled',
];

const followUpPlanSchema = new mongoose.Schema(
  {
    patient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: true,
      index: true,
    },
    consultation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Consultation',
      required: true,
    },
    doctor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true,
      index: true,
    },
    recommendedDate: {
      type: Date,
      default: null,
    },
    timeframe: {
      type: String,
      trim: true,
      default: '',
    },
    priority: {
      type: String,
      enum: ['normal', 'urgent'],
      default: 'normal',
    },
    reason: {
      type: String,
      required: true,
      trim: true,
    },
    instructions: {
      type: String,
      trim: true,
      default: '',
    },
    requiredLabTests: {
      type: [String],
      default: [],
    },
    additionalInvestigations: {
      type: String,
      trim: true,
      default: '',
    },
    preparationInstructions: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: FOLLOW_UP_STATUSES,
      default: 'pending_reception',
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: '',
    },
    actionedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    actionedAt: {
      type: Date,
      default: null,
    },
    appointment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
  },
  { timestamps: true }
);

export const FollowUpPlan = mongoose.model('FollowUpPlan', followUpPlanSchema);
