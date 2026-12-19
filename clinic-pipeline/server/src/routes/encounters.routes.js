import { Router } from 'express';
import { Encounter } from '../models/Encounter.js';
import { Invoice } from '../models/Invoice.js';
import { ServiceCatalog } from '../models/ServiceCatalog.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();
router.use(authenticate);

router.get('/', async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;
    if (req.user.role === 'DOCTOR') filter.doctorId = req.user._id;

    const encounters = await Encounter.find(filter)
      .sort({ createdAt: -1 })
      .populate('doctorId', 'fullName department')
      .populate('patientId', 'mrn firstName lastName phone gender');

    const data = encounters.map((enc) => {
      const obj = enc.toObject();
      if (req.user.role === 'RECEPTION' && obj.doctorOrders) {
        delete obj.doctorOrders.checkupNotes;
      }
      return obj;
    });

    res.json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/consult', authorize('DOCTOR', 'ADMIN'), async (req, res, next) => {
  try {
    const { checkupNotes, followUpDate, labTests = [] } = req.body;
    const encounter = await Encounter.findById(req.params.id);
    if (!encounter) return res.status(404).json({ success: false, message: 'Encounter not found' });

    encounter.doctorOrders = {
      checkupNotes: checkupNotes || '',
      followUpDate: followUpDate ? new Date(followUpDate) : null,
      labTests,
      labCompleted: false,
    };
    encounter.status =
      followUpDate || labTests.length > 0 ? 'FOLLOWUP_SCHEDULED' : 'AT_PHARMACY';
    await encounter.save();

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'CONSULTATION_UPDATED',
      encounterId: encounter._id,
      status: encounter.status,
    });

    res.json({ success: true, data: encounter });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/dispatch-lab', authorize('RECEPTION', 'ADMIN'), async (req, res, next) => {
  try {
    const encounter = await Encounter.findById(req.params.id);
    if (!encounter) return res.status(404).json({ success: false, message: 'Encounter not found' });

    const testCodes = encounter.doctorOrders?.labTests || [];
    if (testCodes.length === 0) {
      encounter.status = 'IN_LAB';
      await encounter.save();
      req.app.get('io')?.emit('pipeline:updated', { type: 'LAB_DISPATCHED', encounterId: encounter._id });
      return res.json({ success: true, data: { encounter, invoice: null } });
    }

    const services = await ServiceCatalog.find({ code: { $in: testCodes }, isActive: true });
    const items = services.map((s) => ({ code: s.code, name: s.name, priceETB: s.basePriceETB }));
    const total = items.reduce((sum, i) => sum + i.priceETB, 0);

    const invoice = await Invoice.create({
      receiptNumber: `LAB-${Date.now().toString().slice(-6)}`,
      encounterId: encounter._id,
      patientId: encounter.patientId,
      invoiceType: 'LAB',
      items,
      totalOriginalETB: total,
      totalDiscountETB: 0,
      totalPayableETB: total,
      paymentStatus: total === 0 ? 'PAID' : 'UNPAID',
    });

    encounter.status = total === 0 ? 'IN_LAB' : 'PENDING_LAB_PAYMENT';
    await encounter.save();

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'LAB_DISPATCHED',
      encounterId: encounter._id,
      status: encounter.status,
    });

    res.json({ success: true, data: { encounter, invoice } });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/lab-complete', authorize('LAB_TECH', 'ADMIN'), async (req, res, next) => {
  try {
    const encounter = await Encounter.findByIdAndUpdate(
      req.params.id,
      { status: 'AT_PHARMACY', 'doctorOrders.labCompleted': true },
      { new: true }
    );
    if (!encounter) return res.status(404).json({ success: false, message: 'Encounter not found' });

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'LAB_COMPLETED',
      encounterId: encounter._id,
    });
    res.json({ success: true, data: encounter });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/pharmacy-complete', authorize('PHARMACIST', 'ADMIN'), async (req, res, next) => {
  try {
    const encounter = await Encounter.findByIdAndUpdate(
      req.params.id,
      {
        status: 'COMPLETED',
        pharmacySummary: {
          dispensedNotes: req.body.dispensedNotes || 'Medications dispensed',
          dispensedAt: new Date(),
          dispensedBy: req.user._id,
        },
      },
      { new: true }
    );
    if (!encounter) return res.status(404).json({ success: false, message: 'Encounter not found' });

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'PHARMACY_COMPLETED',
      encounterId: encounter._id,
    });
    res.json({ success: true, data: encounter });
  } catch (err) {
    next(err);
  }
});

export default router;
