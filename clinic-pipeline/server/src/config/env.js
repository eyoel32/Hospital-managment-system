import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: Number(process.env.PORT) || 5050,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/clinic_pipeline',
  JWT_SECRET: process.env.JWT_SECRET || 'clinic-pipeline-dev-secret',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5174',
};
