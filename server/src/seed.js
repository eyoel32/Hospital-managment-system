import bcrypt from 'bcrypt';
import mongoose from 'mongoose';
import { connectDatabase } from './config/database.js';
import { User } from './models/User.js';
import { LabTest } from './models/LabTest.js';

async function seed() {
  await connectDatabase();

  const adminEmail = 'admin@clinic.local';
  const existingAdmin = await User.findOne({ email: adminEmail });
  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin123!', 10);
    await User.create({
      fullName: 'System Administrator',
      email: adminEmail,
      passwordHash,
      role: 'admin',
      isActive: true,
    });
    console.log('Seeded admin user: admin@clinic.local / Admin123!');
  } else {
    console.log('Admin user already exists.');
  }

  const defaultTests = [
    { name: 'CBC', description: 'Complete Blood Count', sampleType: 'Blood', price: 25000 },
    { name: 'Blood Glucose', description: 'Fasting Blood Glucose', sampleType: 'Blood', price: 15000 },
    { name: 'Urinalysis', description: 'Routine Urine Analysis', sampleType: 'Urine', price: 12000 },
  ];

  for (const t of defaultTests) {
    await LabTest.updateOne({ name: t.name }, { $setOnInsert: t }, { upsert: true });
  }
  console.log('Seeded default lab tests.');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
