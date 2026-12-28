import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { Notification } from '../../models/Notification.js';
import { ApiError } from '../../utils/ApiError.js';
import { ApiResponse } from '../../utils/ApiResponse.js';

const router = Router();

router.use(
  authenticate,
  verifyCsrf,
  authorize('receptionist', 'doctor', 'cashier', 'lab_technician', 'pharmacist', 'admin')
);

function getScopeFilter(user) {
  if (user.role === 'doctor') {
    return { recipientRole: 'doctor', recipientUser: user._id };
  }
  if (user.role === 'cashier') {
    return { recipientRole: 'cashier' };
  }
  if (user.role === 'lab_technician') {
    return { recipientRole: 'lab_technician' };
  }
  if (user.role === 'pharmacist') {
    return { recipientRole: 'pharmacist' };
  }
  if (user.role === 'admin') {
    return { recipientRole: 'admin' };
  }
  return { recipientRole: 'receptionist' };
}

function serializeNotification(doc, userId) {
  const obj = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const plan = obj.followUpPlan && typeof obj.followUpPlan === 'object' ? obj.followUpPlan : null;
  const patient = plan?.patient && typeof plan.patient === 'object' ? plan.patient : null;
  const doctor = plan?.doctor && typeof plan.doctor === 'object' ? plan.doctor : null;

  const patientName =
    obj.patientName || (patient ? `${patient.firstName} ${patient.lastName}`.trim() : '');
  const patientMrn = obj.patientMrn || patient?.patientNumber || '';
  const doctorName = obj.doctorName || doctor?.user?.fullName || doctor?.fullName || '';
  const recommendedDate = obj.recommendedDate || plan?.recommendedDate || null;
  const followUpPlanId = plan ? plan._id : obj.followUpPlan;

  return {
    _id: obj._id,
    recipientRole: obj.recipientRole,
    recipientUser: obj.recipientUser || null,
    type: obj.type,
    title: obj.title,
    message: obj.message,
    action: obj.action || '',
    reason: obj.reason || '',
    patientName,
    patientMrn,
    doctorName,
    recommendedDate,
    followUpPlan: followUpPlanId,
    invoice: obj.invoice || null,
    invoiceNumber: obj.invoiceNumber || '',
    sourceType: obj.sourceType || '',
    totalAmount: typeof obj.totalAmount === 'number' ? obj.totalAmount : 0,
    labRequest: obj.labRequest || null,
    labRequestNumber: obj.labRequestNumber || '',
    testNames: Array.isArray(obj.testNames) ? obj.testNames : [],
    paymentStatus: obj.paymentStatus || '',
    paidAt: obj.paidAt || null,
    prescription: obj.prescription || null,
    unavailableReport: obj.unavailableReport || null,
    unavailableItems: Array.isArray(obj.unavailableItems) ? obj.unavailableItems : [],
    createdAt: obj.createdAt,
    isRead: Array.isArray(obj.readBy)
      ? obj.readBy.some((id) => id.toString() === userId)
      : false,
  };
}

router.get('/', async (req, res, next) => {
  try {
    const userId = req.user._id.toString();
    const scopeFilter = getScopeFilter(req.user);
    const [docs, unreadCount] = await Promise.all([
      Notification.find(scopeFilter)
        .populate({
          path: 'followUpPlan',
          select: 'recommendedDate patient doctor status',
          populate: [
            { path: 'patient', select: 'firstName lastName patientNumber' },
            { path: 'doctor', populate: { path: 'user', select: 'fullName' } },
          ],
        })
        .sort({ createdAt: -1 })
        .limit(50),
      Notification.countDocuments({
        ...scopeFilter,
        readBy: { $ne: req.user._id },
      }),
    ]);

    const notifications = docs.map((d) => serializeNotification(d, userId));
    res.status(200).json(new ApiResponse(200, { notifications, unreadCount }));
  } catch (err) {
    next(err);
  }
});

router.get('/unread-count', async (req, res, next) => {
  try {
    const scopeFilter = getScopeFilter(req.user);
    const unreadCount = await Notification.countDocuments({
      ...scopeFilter,
      readBy: { $ne: req.user._id },
    });
    res.status(200).json(new ApiResponse(200, { unreadCount }));
  } catch (err) {
    next(err);
  }
});

router.patch('/read-all', async (req, res, next) => {
  try {
    const scopeFilter = getScopeFilter(req.user);
    await Notification.updateMany(
      { ...scopeFilter, readBy: { $ne: req.user._id } },
      { $addToSet: { readBy: req.user._id } }
    );
    res
      .status(200)
      .json(new ApiResponse(200, { unreadCount: 0 }, 'All notifications marked as read'));
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/read', async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      throw new ApiError(400, 'Invalid notification ID');
    }

    const scopeFilter = getScopeFilter(req.user);
    const updated = await Notification.findOneAndUpdate(
      { _id: req.params.id, ...scopeFilter },
      { $addToSet: { readBy: req.user._id } },
      { new: true }
    ).populate({
      path: 'followUpPlan',
      select: 'recommendedDate patient doctor status',
      populate: [
        { path: 'patient', select: 'firstName lastName patientNumber' },
        { path: 'doctor', populate: { path: 'user', select: 'fullName' } },
      ],
    });

    if (!updated) {
      throw new ApiError(404, 'Notification not found');
    }

    const unreadCount = await Notification.countDocuments({
      ...scopeFilter,
      readBy: { $ne: req.user._id },
    });

    res.status(200).json(
      new ApiResponse(
        200,
        {
          notification: serializeNotification(updated, req.user._id.toString()),
          unreadCount,
        },
        'Notification marked as read'
      )
    );
  } catch (err) {
    next(err);
  }
});

export default router;
