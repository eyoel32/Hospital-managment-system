import bcrypt from 'bcryptjs';
import { connectDB } from './config/database.js';
import { User } from './models/User.js';
import { ServiceCatalog } from './models/ServiceCatalog.js';

const ALL_DAYS_SCHEDULE = (room) =>
  [0, 1, 2, 3, 4, 5, 6].map((dayOfWeek) => ({
    dayOfWeek,
    startTime: '08:00',
    endTime: '17:00',
    room,
  }));

async function seed() {
  await connectDB();
  await User.deleteMany({});
  await ServiceCatalog.deleteMany({});

  const passwordHash = await bcrypt.hash('Password123!', 10);
  const adminOverridePinHash = await bcrypt.hash('1234', 10);

  const users = await User.insertMany([
    {
      fullName: 'Abebe Bikila (Admin)',
      email: 'admin@clinic.et',
      passwordHash,
      role: 'ADMIN',
      department: 'Administration',
      adminOverridePinHash,
    },
    {
      fullName: 'Tigist Haile (Reception)',
      email: 'reception@clinic.et',
      passwordHash,
      role: 'RECEPTION',
      department: 'Front Desk',
    },
    {
      fullName: 'Dawit Mekonnen (Cashier)',
      email: 'cashier@clinic.et',
      passwordHash,
      role: 'CASHIER',
      department: 'Finance',
    },
    {
      fullName: 'Dr. Selamawit Tadesse',
      email: 'doctor1@clinic.et',
      passwordHash,
      role: 'DOCTOR',
      department: 'General Medicine',
      schedule: ALL_DAYS_SCHEDULE('Room 101'),
    },
    {
      fullName: 'Dr. Yonas Kebede',
      email: 'doctor2@clinic.et',
      passwordHash,
      role: 'DOCTOR',
      department: 'Pediatrics',
      schedule: ALL_DAYS_SCHEDULE('Room 102'),
    },
    {
      fullName: 'Biniyam Tesfaye (Lab Tech)',
      email: 'lab@clinic.et',
      passwordHash,
      role: 'LAB_TECH',
      department: 'Laboratory',
    },
    {
      fullName: 'Meron Alemu (Pharmacist)',
      email: 'pharmacy@clinic.et',
      passwordHash,
      role: 'PHARMACIST',
      department: 'Pharmacy',
    },
  ]);

  const admin = users[0];

  await ServiceCatalog.insertMany([
    {
      code: 'REG_GENERAL',
      name: 'General Outpatient Registration',
      category: 'REGISTRATION',
      basePriceETB: 300,
      freeFollowUpWindowDays: 7,
      updatedBy: admin._id,
    },
    {
      code: 'REG_PEDIATRICS',
      name: 'Pediatrics Registration',
      category: 'REGISTRATION',
      basePriceETB: 350,
      freeFollowUpWindowDays: 7,
      updatedBy: admin._id,
    },
    {
      code: 'LAB_CBC',
      name: 'Complete Blood Count (CBC)',
      category: 'LAB',
      basePriceETB: 250,
      updatedBy: admin._id,
    },
    {
      code: 'LAB_URINALYSIS',
      name: 'Urinalysis',
      category: 'LAB',
      basePriceETB: 150,
      updatedBy: admin._id,
    },
    {
      code: 'LAB_GLUCOSE',
      name: 'Fasting Blood Glucose',
      category: 'LAB',
      basePriceETB: 120,
      updatedBy: admin._id,
    },
  ]);

  console.log('Seeded 7 users (Admin PIN: 1234, Password: Password123!) and 5 ETB services.');
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
