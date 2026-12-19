import mongoose from 'mongoose';

const clinicSettingsSchema = new mongoose.Schema(
  {
    clinicName: { type: String, required: true, trim: true, default: 'HMS Clinic' },
    phone: { type: String, trim: true, default: '+251 11 000 0000' },
    email: { type: String, trim: true, default: 'info@hmsclinic.com' },
    address: { type: String, trim: true, default: 'Addis Ababa, Ethiopia' },
    workingHours: { type: String, trim: true, default: 'Mon - Sat: 08:00 AM - 06:00 PM' },
    departments: {
      type: [String],
      default: ['General Medicine', 'Pediatrics', 'Gynecology', 'Laboratory', 'Pharmacy'],
    },
    defaultConsultationFee: { type: Number, min: 0, default: 300 },
    services: {
      type: [String],
      default: ['Outpatient Consultation', 'Laboratory Diagnostics', 'Pharmacy Dispensing'],
    },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const ClinicSettings = mongoose.model('ClinicSettings', clinicSettingsSchema);
