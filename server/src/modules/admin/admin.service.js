import { Patient } from '../../models/Patient.js';
import { Doctor } from '../../models/Doctor.js';
import { Appointment } from '../../models/Appointment.js';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { LabRequest } from '../../models/LabRequest.js';
import { AuditLog } from '../../models/AuditLog.js';
import { ClinicSettings } from '../../models/ClinicSettings.js';
import { recordAudit } from '../../utils/audit.js';

function startOfDay(date = new Date()) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export async function getAdminReports() {
  const now = new Date();
  const todayStart = startOfDay(now);
  const weekStart = new Date(todayStart);
  weekStart.setUTCDate(weekStart.getUTCDate() - 7);
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

  const [
    totalPatients,
    newPatientsThisMonth,
    dailyVisits,
    monthlyVisits,
    appointmentStats,
    totalDoctors,
    activeDoctors,
    doctorWorkload,
    dailyRevenueAgg,
    weeklyRevenueAgg,
    monthlyRevenueAgg,
    invoiceStats,
    labStats,
  ] = await Promise.all([
    Patient.countDocuments(),
    Patient.countDocuments({ createdAt: { $gte: monthStart } }),
    Appointment.countDocuments({ appointmentDate: { $gte: todayStart } }),
    Appointment.countDocuments({ appointmentDate: { $gte: monthStart } }),
    Appointment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Doctor.countDocuments(),
    Doctor.countDocuments({ isActive: true }),
    Appointment.aggregate([
      { $group: { _id: '$doctor', appointments: { $sum: 1 } } },
      { $sort: { appointments: -1 } },
      { $limit: 10 },
      {
        $lookup: {
          from: 'doctors',
          localField: '_id',
          foreignField: '_id',
          as: 'doctor',
        },
      },
      { $unwind: { path: '$doctor', preserveNullAndEmptyArrays: true } },
      {
        $project: {
          doctorId: '$_id',
          name: { $ifNull: ['$doctor.fullName', 'Unassigned'] },
          department: { $ifNull: ['$doctor.department', 'General'] },
          appointments: 1,
        },
      },
    ]),
    Payment.aggregate([
      { $match: { paidAt: { $gte: todayStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { paidAt: { $gte: weekStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.aggregate([
      { $match: { paidAt: { $gte: monthStart } } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Invoice.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalAmount: { $sum: '$totalAmount' },
          paidAmount: { $sum: '$paidAmount' },
        },
      },
    ]),
    LabRequest.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const apptMap = Object.fromEntries(appointmentStats.map((s) => [s._id, s.count]));
  const totalAppointments = appointmentStats.reduce((sum, s) => sum + s.count, 0);

  const labMap = Object.fromEntries(labStats.map((s) => [s._id, s.count]));
  const totalLabRequests = labStats.reduce((sum, s) => sum + s.count, 0);

  const paidInvoices = invoiceStats.find((i) => i._id === 'paid')?.count || 0;
  const outstandingBalance = invoiceStats.reduce(
    (sum, i) => sum + Math.max(0, (i.totalAmount || 0) - (i.paidAmount || 0)),
    0
  );

  return {
    patients: {
      total: totalPatients,
      newThisMonth: newPatientsThisMonth,
      dailyVisits,
      monthlyVisits,
    },
    appointments: {
      total: totalAppointments,
      completed: apptMap.completed || 0,
      cancelled: apptMap.cancelled || 0,
      waiting: apptMap.waiting || 0,
    },
    doctors: {
      total: totalDoctors,
      active: activeDoctors,
      workload: doctorWorkload,
    },
    financial: {
      dailyRevenue: dailyRevenueAgg[0]?.total || 0,
      weeklyRevenue: weeklyRevenueAgg[0]?.total || 0,
      monthlyRevenue: monthlyRevenueAgg[0]?.total || 0,
      paidInvoices,
      outstandingBalance,
    },
    laboratory: {
      total: totalLabRequests,
      pending: (labMap.pending_payment || 0) + (labMap.paid || 0) + (labMap.processing || 0),
      completed: (labMap.result_entered || 0) + (labMap.verified || 0) + (labMap.released || 0),
    },
  };
}

export async function listAuditLogs({ action, resource, limit = 50 }) {
  const filter = {};
  if (action) filter.action = new RegExp(action, 'i');
  if (resource) filter.resourceType = new RegExp(resource, 'i');

  return AuditLog.find(filter)
    .sort({ createdAt: -1 })
    .limit(Math.min(Number(limit) || 50, 200))
    .populate('user', 'fullName email role');
}

export async function getClinicSettings() {
  let settings = await ClinicSettings.findOne();
  if (!settings) {
    settings = await ClinicSettings.create({});
  }
  return settings;
}

export async function updateClinicSettings(payload, actorId) {
  let settings = await ClinicSettings.findOne();
  if (!settings) {
    settings = await ClinicSettings.create({ ...payload, updatedBy: actorId });
  } else {
    Object.assign(settings, payload, { updatedBy: actorId });
    await settings.save();
  }

  await recordAudit({
    userId: actorId,
    action: 'UPDATE_CLINIC_SETTINGS',
    resourceType: 'ClinicSettings',
    resourceId: settings._id,
    changes: payload,
  });

  return settings;
}