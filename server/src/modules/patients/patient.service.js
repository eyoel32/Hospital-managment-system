import { Patient } from '../../models/Patient.js';
import { ApiError } from '../../utils/ApiError.js';
import { generatePrefixedId } from '../../utils/generateId.js';
import { recordAudit } from '../../utils/audit.js';
import { emitToAdmin } from '../../socket/index.js';

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function createPatient(data, actorId) {
  const dob = new Date(data.dateOfBirth);

  const existing = await Patient.findOne({
    firstName: { $regex: `^${escapeRegex(data.firstName.trim())}$`, $options: 'i' },
    lastName: { $regex: `^${escapeRegex(data.lastName.trim())}$`, $options: 'i' },
    dateOfBirth: dob,
    phone: data.phone.trim(),
  });

  if (existing) {
    throw new ApiError(409, `Patient already registered (${existing.patientNumber})`);
  }

  const patientNumber = generatePrefixedId('PAT');

  const patient = await Patient.create({
    ...data,
    dateOfBirth: dob,
    patientNumber,
    createdBy: actorId,
  });

  await recordAudit({
    userId: actorId,
    action: 'CREATE_PATIENT',
    resourceType: 'Patient',
    resourceId: patient._id,
    changes: { patientNumber: patient.patientNumber },
  });

  emitToAdmin('dashboard:update', { type: 'patient_created', patientId: patient._id });

  return patient;
}

export async function listPatients({ search, page = 1, limit = 20 }) {
  const filter = {};
  if (search) {
    const safeSearch = escapeRegex(search.trim());
    filter.$or = [
      { patientNumber: { $regex: safeSearch, $options: 'i' } },
      { firstName: { $regex: safeSearch, $options: 'i' } },
      { lastName: { $regex: safeSearch, $options: 'i' } },
      { phone: { $regex: safeSearch, $options: 'i' } },
    ];
  }

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    Patient.find(filter)
      .select('patientNumber firstName lastName dateOfBirth gender phone address createdAt')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Patient.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

export async function getPatientById(id) {
  const patient = await Patient.findById(id);
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }
  return patient;
}

export async function updatePatient(id, data, actorId) {
  const patient = await Patient.findById(id);
  if (!patient) {
    throw new ApiError(404, 'Patient not found');
  }

  if (data.dateOfBirth) {
    data.dateOfBirth = new Date(data.dateOfBirth);
  }

  Object.assign(patient, data);
  await patient.save();

  await recordAudit({
    userId: actorId,
    action: 'UPDATE_PATIENT',
    resourceType: 'Patient',
    resourceId: patient._id,
    changes: data,
  });

  return patient;
}
