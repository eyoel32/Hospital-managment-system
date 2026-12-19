import mongoose from 'mongoose';

const ethiopianPhoneRegex = /^\+251[79]\d{8}$/;

const patientSchema = new mongoose.Schema(
  {
    mrn: { type: String, required: true, unique: true, index: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    dateOfBirth: { type: Date, required: true },
    isEstimatedDob: { type: Boolean, default: false },
    gender: { type: String, enum: ['MALE', 'FEMALE'], required: true },
    phone: {
      type: String,
      required: true,
      index: true,
      validate: {
        validator: (v) => ethiopianPhoneRegex.test(v),
        message: 'Phone must be in format +2519XXXXXXXX or +2517XXXXXXXX',
      },
    },
    address: {
      subCity: { type: String, trim: true, default: '' },
      woreda: { type: String, trim: true, default: '' },
      houseNumber: { type: String, trim: true, default: '' },
    },
    emergencyContact: {
      name: { type: String, trim: true, default: '' },
      phone: {
        type: String,
        default: '',
        validate: {
          validator: (v) => !v || ethiopianPhoneRegex.test(v),
          message: 'Emergency phone must be +2519XXXXXXXX or +2517XXXXXXXX',
        },
      },
    },
    registeredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Patient = mongoose.model('Patient', patientSchema);
