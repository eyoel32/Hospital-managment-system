import { Router } from 'express';
import mongoose from 'mongoose';
import { Patient } from '../models/Patient.js';
import { Encounter } from '../models/Encounter.js';
import { Invoice } from '../models/Invoice.js';
import { User } from '../models/User.js';
import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';
import { normalizeEthiopianPhone } from '../utils/ethiopianPhone.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize('ADMIN', 'RECEPTION', 'DOCTOR', 'CASHIER'), async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const filter = q
      ? {
          $or: [
            { mrn: new RegExp(q, 'i') },
            { firstName: new RegExp(q, 'i') },
            { lastName: new RegExp(q, 'i') },
            { phone: new RegExp(q.replace('+', '\\+'), 'i') },
          ],
        }
      : {};
    const patients = await Patient.find(filter).sort({ createdAt: -1 }).limit(100);
    res.json({ success: true, data: patients });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/history', authorize('ADMIN', 'RECEPTION', 'DOCTOR'), async (req, res, next) => {
  try {
    const encounters = await Encounter.find({ patientId: req.params.id })
      .sort({ createdAt: -1 })
      .populate('doctorId', 'fullName department');

    const sanitized = encounters.map((enc) => {
      const obj = enc.toObject();
      if (req.user.role === 'RECEPTION') {
        if (obj.doctorOrders) {
          delete obj.doctorOrders.checkupNotes;
        }
      }
      return obj;
    });

    res.json({ success: true, data: sanitized });
  } catch (err) {
    next(err);
  }
});

router.post('/register', authorize('RECEPTION', 'ADMIN'), async (req, res, next) => {
  const session = await mongoose.startSession();
  try {
    const {
      existingPatientId,
      firstName,
      lastName,
      dateOfBirth,
      isEstimatedDob,
      gender,
      phone,
      address,
      emergencyContact,
      doctorId,
      serviceCode,
    } = req.body;

    const normalizedPhone = normalizeEthiopianPhone(phone);
    const normalizedEmergencyPhone = emergencyContact?.phone
      ? normalizeEthiopianPhone(emergencyContact.phone)
      : '';

    const doctor = await User.findOne({ _id: doctorId, role: 'DOCTOR', isActive: true });
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'Active doctor not found' });
    }

    const todayDay = new Date().getDay();
    const todaySlot =
      doctor.schedule.find((s) => s.dayOfWeek === todayDay) ||
      doctor.schedule[0] || { startTime: '08:00', endTime: '17:00', room: 'Room 101' };

    const regService =
      (await ServiceCatalog.findOne({ code: serviceCode || 'REG_GENERAL', isActive: true })) ||
      (await ServiceCatalog.findOne({ category: 'REGISTRATION', isActive: true }));

    if (!regService) {
      return res.status(400).json({ success: false, message: 'Registration service not configured' });
    }

    let result = {};
    await session.withTransaction(async () => {
      let patient;
      if (existingPatientId) {
        patient = await Patient.findById(existingPatientId).session(session);
        if (!patient) throw new Error('Existing patient not found');
      } else {
        const mrn = `MRN-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
        const [created] = await Patient.create(
          [
            {
              mrn,
              firstName,
              lastName,
              dateOfBirth: new Date(dateOfBirth),
              isEstimatedDob: Boolean(isEstimatedDob),
              gender,
              phone: normalizedPhone,
              address: address || {},
              emergencyContact: {
                name: emergencyContact?.name || '',
                phone: normalizedEmergencyPhone,
              },
              registeredBy: req.user._id,
            },
          ],
          { session }
        );
        patient = created;
      }

      // Check free follow-up window
      let feeETB = regService.basePriceETB;
      if (regService.freeFollowUpWindowDays > 0) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - regService.freeFollowUpWindowDays);
        const recentVisit = await Encounter.findOne({
          patientId: patient._id,
          createdAt: { $gte: cutoff },
          status: 'COMPLETED',
        }).session(session);
        if (recentVisit) {
          feeETB = 0;
        }
      }

      const visitNumber = `VIS-${Date.now().toString().slice(-6)}`;
      const initialStatus = feeETB === 0 ? 'WAITING_FOR_DOCTOR' : 'PENDING_REG_PAYMENT';

      const [encounter] = await Encounter.create(
        [
          {
            visitNumber,
            patientId: patient._id,
            patientSnapshot: {
              mrn: patient.mrn,
              fullName: `${patient.firstName} ${patient.lastName}`,
              phone: patient.phone,
              gender: patient.gender,
            },
            doctorId: doctor._id,
            assignedScheduleSlot: {
              startTime: todaySlot.startTime,
              endTime: todaySlot.endTime,
              room: todaySlot.room,
            },
            status: initialStatus,
          },
        ],
        { session }
      );

      const receiptNumber = `RCP-${Date.now().toString().slice(-6)}`;
      const [invoice] = await Invoice.create(
        [
          {
            receiptNumber,
            encounterId: encounter._id,
            patientId: patient._id,
            invoiceType: 'REGISTRATION',
            items: [{ code: regService.code, name: regService.name, priceETB: feeETB }],
            totalOriginalETB: feeETB,
            totalDiscountETB: 0,
            totalPayableETB: feeETB,
            paymentStatus: feeETB === 0 ? 'PAID' : 'UNPAID',
          },
        ],
        { session }
      );

      result = { patient, encounter, invoice };
    });

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'REGISTRATION_CREATED',
      encounterId: result.encounter._id,
    });

    res.status(201).json({ success: true, data: result });
  } catch (err) {
    next(err);
  } finally {
    await session.endSession();
  }
});

export default router;
