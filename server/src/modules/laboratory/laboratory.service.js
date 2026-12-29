import mongoose from 'mongoose';
import { LabTest } from '../../models/LabTest.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Consultation } from '../../models/Consultation.js';
import { Doctor } from '../../models/Doctor.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import { createInvoice, notifyCashierOfUnpaidInvoice } from '../billing/billing.service.js';
import { emitToAdmin, emitToCashier } from '../../socket/index.js';

// Roles allowed to see results before they are released.
const RESULT_VIEW_ROLES = ['lab_technician', 'admin'];

export async function listLabTests({ isActive = true } = {}) {
  const filter = {};
  if (isActive === true) filter.isActive = { $ne: false };
  else if (isActive === false) filter.isActive = false;
  return LabTest.find(filter).sort({ name: 1 });
}

export async function createLabTest(data, actorId) {
  const test = await LabTest.create(data);
  await recordAudit({
    userId: actorId,
    action: 'CREATE_LAB_TEST',
    resourceType: 'LabTest',
    resourceId: test._id,
    changes: { name: test.name, price: test.price },
  });
  return test;
}

export async function createLabRequest({ consultationId, testIds, user }) {
  if (!Array.isArray(testIds) || testIds.length === 0) {
    throw new ApiError(400, 'At least one lab test must be selected');
  }
  const uniqueTestIds = [...new Set(testIds.map(String))];

  let doctorProfile = null;
  if (user.role === 'doctor') {
    doctorProfile = await Doctor.findOne({ user: user._id });
    if (!doctorProfile) {
      throw new ApiError(403, 'Doctor profile not found');
    }
  }

  const session = await mongoose.startSession();
  let createdRequest;

  try {
    await session.withTransaction(async () => {
      const consultation = await Consultation.findById(consultationId).session(session);
      if (!consultation) throw new ApiError(404, 'Consultation not found');

      if (doctorProfile && doctorProfile._id.toString() !== consultation.doctor.toString()) {
        throw new ApiError(403, 'Only the assigned doctor can request lab tests');
      }

      if (['completed', 'cancelled'].includes(consultation.status)) {
        throw new ApiError(
          400,
          `Cannot request lab tests for a consultation with status "${consultation.status}"`
        );
      }

      const tests = await LabTest.find({
        _id: { $in: uniqueTestIds },
        isActive: true,
      }).session(session);
      if (tests.length !== uniqueTestIds.length) {
        throw new ApiError(400, 'One or more selected lab tests are invalid or inactive');
      }

      const testSnapshots = tests.map((t) => ({
        labTest: t._id,
        testName: t.name,
        price: 0,
      }));

      const [labRequest] = await LabRequest.create(
        [
          {
            patient: consultation.patient,
            doctor: consultation.doctor,
            consultation: consultation._id,
            tests: testSnapshots,
            status: 'awaiting_payment',
            paymentStatus: 'unpaid',
          },
        ],
        { session }
      );

      if (consultation.status === 'in_progress') {
        consultation.status = 'awaiting_results';
        await consultation.save({ session });
      }

      await recordAudit(
        {
          userId: user._id,
          action: 'CREATE_LAB_REQUEST',
          resourceType: 'LabRequest',
          resourceId: labRequest._id,
          changes: { consultationId: consultation._id, testCount: tests.length },
        },
        session
      );

      createdRequest = labRequest;
    });
  } finally {
    await session.endSession();
  }

  return LabRequest.findById(createdRequest._id)
    .populate('patient', 'patientNumber firstName lastName')
    .populate('invoice', 'invoiceNumber totalAmount status');
}

export async function listLabRequests({ user, consultationId, status }) {
  const filter = {};
  if (consultationId) filter.consultation = consultationId;
  if (status) filter.status = status;

  if (user.role === 'lab_technician') {
    filter.paymentStatus = 'paid';
  } else if (user.role === 'doctor') {
    const doctorProfile = await Doctor.findOne({ user: user._id });
    if (!doctorProfile) {
      throw new ApiError(403, 'Doctor profile not found');
    }
    filter.doctor = doctorProfile._id;
  }

  const requests = await LabRequest.find(filter)
    .populate('patient', 'patientNumber firstName lastName')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('invoice', 'invoiceNumber totalAmount status')
    .sort({ createdAt: -1 });

  if (RESULT_VIEW_ROLES.includes(user.role)) {
    return requests;
  }

  // Everyone else only sees results once they have been released.
  return requests.map((reqDoc) => {
    const obj = reqDoc.toObject();
    if (obj.status !== 'released') {
      obj.tests = obj.tests.map((t) => ({
        ...t,
        result: undefined,
        unit: undefined,
        referenceRange: undefined,
      }));
    }
    return obj;
  });
}

export async function enterLabResults({ id, results, user }) {
  if (!Array.isArray(results) || results.length === 0) {
    throw new ApiError(400, 'At least one result must be provided');
  }

  const labRequest = await LabRequest.findById(id);
  if (!labRequest) throw new ApiError(404, 'Lab request not found');

  if (labRequest.paymentStatus !== 'paid') {
    throw new ApiError(400, 'Laboratory payment must be completed before processing');
  }

  if (!['paid', 'processing', 'result_entered'].includes(labRequest.status)) {
    throw new ApiError(400, `Cannot enter results when status is "${labRequest.status}"`);
  }

  const resultMap = new Map(results.map((r) => [String(r.labTestId), r]));

  const requestedIds = new Set(labRequest.tests.map((t) => t.labTest.toString()));
  for (const key of resultMap.keys()) {
    if (!requestedIds.has(key)) {
      throw new ApiError(400, `Test ${key} is not part of this lab request`);
    }
  }

  labRequest.tests.forEach((t) => {
    const entry = resultMap.get(t.labTest.toString());
    if (!entry) return;
    t.result = entry.result;
    t.unit = entry.unit || '';
    t.referenceRange = entry.referenceRange || '';
    t.resultStatus = 'entered';
  });

  labRequest.status = 'result_entered';
  labRequest.processedBy = user._id;
  await labRequest.save();

  await recordAudit({
    userId: user._id,
    action: 'ENTER_LAB_RESULTS',
    resourceType: 'LabRequest',
    resourceId: labRequest._id,
    changes: { status: 'result_entered' },
  });

  return labRequest;
}

export async function priceLabRequest({ id, prices, user }) {
  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const labRequest = await LabRequest.findById(id).session(session);
      if (!labRequest) throw new ApiError(404, 'Lab request not found');

      if (labRequest.invoice) {
        throw new ApiError(409, 'Invoice has already been generated for this lab request');
      }
      if (labRequest.status !== 'awaiting_payment') {
        throw new ApiError(400, `Cannot price lab request with status "${labRequest.status}"`);
      }

      const priceMap = new Map(prices.map((p) => [String(p.labTestId), p.unitPrice]));
      if (priceMap.size !== labRequest.tests.length) {
        throw new ApiError(400, 'Every requested test must be priced exactly once');
      }

      const updatedTests = labRequest.tests.map((t) => {
        const unitPrice = priceMap.get(t.labTest.toString());
        if (unitPrice === undefined) {
          throw new ApiError(400, `Missing price for test ${t.testName}`);
        }
        return {
          ...t.toObject(),
          price: unitPrice,
        };
      });

      const invoice = await createInvoice(
        {
          patientId: labRequest.patient,
          sourceType: 'lab_request',
          sourceId: labRequest._id,
          items: updatedTests.map((t) => ({
            description: `Lab Test: ${t.testName}`,
            quantity: 1,
            unitPrice: t.price,
          })),
          actorId: user._id,
        },
        session
      );

      labRequest.tests = updatedTests;
      labRequest.invoice = invoice._id;
      labRequest.pricedBy = user._id;
      labRequest.pricedAt = new Date();
      await labRequest.save({ session });

      await recordAudit(
        {
          userId: user._id,
          action: 'PRICE_LAB_REQUEST',
          resourceType: 'LabRequest',
          resourceId: labRequest._id,
          changes: { invoiceId: invoice._id, totalAmount: invoice.totalAmount },
        },
        session
      );

      result = { labRequest, invoice };
    });
  } finally {
    await session.endSession();
  }

  if (result?.invoice?._id) {
    try {
      await notifyCashierOfUnpaidInvoice(result.invoice._id);
    } catch (err) {
      console.error(`Failed to notify cashier for lab invoice ${result.invoice._id}:`, err?.message || err);
    }
    try {
      const invPayload = { type: 'invoice_created', invoiceId: result.invoice._id };
      emitToAdmin('dashboard:update', invPayload);
      emitToCashier('dashboard:update', invPayload);
    } catch (err) {
      console.error('Failed to emit lab invoice socket updates:', err?.message || err);
    }
  }

  return result;
}

export async function verifyLabResults({ id, user }) {
  const labRequest = await LabRequest.findById(id);
  if (!labRequest) throw new ApiError(404, 'Lab request not found');

  if (labRequest.status !== 'result_entered') {
    throw new ApiError(400, 'Results must be entered before verification');
  }

  labRequest.status = 'verified';
  labRequest.verifiedBy = user._id;
  labRequest.verifiedAt = new Date();
  await labRequest.save();

  await recordAudit({
    userId: user._id,
    action: 'VERIFY_LAB_RESULTS',
    resourceType: 'LabRequest',
    resourceId: labRequest._id,
    changes: { status: 'verified' },
  });

  return labRequest;
}

export async function releaseLabResults({ id, user }) {
  const labRequest = await LabRequest.findById(id);
  if (!labRequest) throw new ApiError(404, 'Lab request not found');

  if (labRequest.status !== 'verified') {
    throw new ApiError(400, 'Only verified results can be released');
  }

  labRequest.status = 'released';
  labRequest.releasedBy = user._id;
  labRequest.releasedAt = new Date();
  await labRequest.save();

  if (labRequest.consultation) {
    await Consultation.updateOne(
      { _id: labRequest.consultation, status: { $ne: 'completed' } },
      { $set: { status: 'awaiting_results' } }
    );
  }

  await recordAudit({
    userId: user._id,
    action: 'RELEASE_LAB_RESULTS',
    resourceType: 'LabRequest',
    resourceId: labRequest._id,
    changes: { status: 'released' },
  });

  return labRequest;
}