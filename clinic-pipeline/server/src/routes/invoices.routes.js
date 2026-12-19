import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { Invoice } from '../models/Invoice.js';
import { Encounter } from '../models/Encounter.js';
import { User } from '../models/User.js';
import { authenticate, authorize } from '../middleware/auth.middleware.js';

const router = Router();
router.use(authenticate);

router.get('/', authorize('ADMIN', 'CASHIER', 'RECEPTION'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
    const invoices = await Invoice.find(filter)
      .sort({ createdAt: -1 })
      .populate('patientId', 'mrn firstName lastName phone')
      .populate('encounterId', 'visitNumber status');
    res.json({ success: true, data: invoices });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/override', authorize('CASHIER', 'ADMIN'), async (req, res, next) => {
  try {
    const { adminPin, discountETB, reason } = req.body;
    const admins = await User.find({ role: 'ADMIN', isActive: true, adminOverridePinHash: { $ne: null } });
    let matchedAdmin = null;
    for (const adm of admins) {
      if (await bcrypt.compare(String(adminPin || ''), adm.adminOverridePinHash)) {
        matchedAdmin = adm;
        break;
      }
    }
    if (!matchedAdmin) {
      return res.status(403).json({ success: false, message: 'Invalid Admin 4-digit PIN' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (invoice.paymentStatus === 'PAID') {
      return res.status(400).json({ success: false, message: 'Cannot adjust a paid invoice' });
    }

    const discount = Math.max(0, Math.min(Number(discountETB) || 0, invoice.totalOriginalETB));
    invoice.totalDiscountETB = discount;
    invoice.totalPayableETB = invoice.totalOriginalETB - discount;
    invoice.adjustmentAudit.push({
      reason: reason || 'Admin PIN override',
      discountETB: discount,
      approvedByAdminId: matchedAdmin._id,
    });
    await invoice.save();

    req.app.get('io')?.emit('pipeline:updated', { type: 'INVOICE_ADJUSTED', invoiceId: invoice._id });
    res.json({ success: true, data: invoice });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/pay', authorize('CASHIER', 'ADMIN'), async (req, res, next) => {
  try {
    const { method, transactionRef } = req.body;
    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
    if (invoice.paymentStatus === 'PAID') {
      return res.status(400).json({ success: false, message: 'Invoice already paid' });
    }

    invoice.payments.push({
      method: method || 'CASH',
      amountETB: invoice.totalPayableETB,
      transactionRef: transactionRef || '',
      collectedBy: req.user._id,
    });
    invoice.paymentStatus = 'PAID';
    await invoice.save();

    const nextStatus =
      invoice.invoiceType === 'REGISTRATION' ? 'WAITING_FOR_DOCTOR' : 'IN_LAB';
    await Encounter.findByIdAndUpdate(invoice.encounterId, { status: nextStatus });

    req.app.get('io')?.emit('pipeline:updated', {
      type: 'INVOICE_PAID',
      encounterId: invoice.encounterId,
      status: nextStatus,
    });

    res.json({ success: true, data: invoice });
  } catch (err) {
    next(err);
  }
});

export default router;
