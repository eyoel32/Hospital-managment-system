import mongoose from 'mongoose';
import { Patient } from '../../models/Patient.js';
import { Doctor } from '../../models/Doctor.js';
import { Appointment } from '../../models/Appointment.js';
import { Invoice } from '../../models/Invoice.js';
import { Payment } from '../../models/Payment.js';
import { LabRequest } from '../../models/LabRequest.js';
import { FollowUpPlan } from '../../models/FollowUpPlan.js';
import { Consultation } from '../../models/Consultation.js';
import { Prescription } from '../../models/Prescription.js';
import { Dispensing } from '../../models/Dispensing.js';
import { Notification } from '../../models/Notification.js';
import {
  UnavailableMedicineReport,
  UNAVAILABLE_REPORT_STATUSES,
} from '../../models/UnavailableMedicineReport.js';
import { AuditLog } from '../../models/AuditLog.js';
import { User } from '../../models/User.js';
import { ClinicSettings } from '../../models/ClinicSettings.js';
import { ApiError } from '../../utils/ApiError.js';
import { recordAudit } from '../../utils/audit.js';
import {
  ADDIS_TZ,
  DAY_MS,
  getAddisBoundaries,
  getAddisDateString,
  parseAddisDateBoundary,
} from '../../utils/timezone.js';
import { ensureUnavailableReportsForPrescription } from '../pharmacy/pharmacy.service.js';
import {
  VALID_ACTION_CODES,
  VALID_DEPARTMENT_KEYS,
  formatAuditActivity,
  getActionsForDepartment,
  getSupportedActivityFilters,
} from './auditActivityMap.js';

function mapSourceToDept(sourceType) {
  if (sourceType === 'lab_request') return 'laboratory';
  if (sourceType === 'pharmacy') return 'pharmacy';
  return 'registration';
}

function emptyDeptTotals() {
  return { registration: 0, laboratory: 0, pharmacy: 0 };
}

function buildTrendBuckets(activeRange, boundaries) {
  const { todayStart, weekStart, year, month, daysInMonth } = boundaries;
  const buckets = [];

  if (activeRange === 'daily') {
    for (let i = 13; i >= 0; i -= 1) {
      const label = getAddisDateString(new Date(todayStart.getTime() - i * DAY_MS));
      buckets.push(label);
    }
  } else if (activeRange === 'weekly') {
    for (let i = 0; i < 7; i += 1) {
      const label = getAddisDateString(new Date(weekStart.getTime() + i * DAY_MS));
      buckets.push(label);
    }
  } else if (activeRange === 'yearly') {
    for (let m = 0; m < 12; m += 1) {
      buckets.push(`${year}-${String(m + 1).padStart(2, '0')}`);
    }
  } else {
    for (let d = 1; d <= daysInMonth; d += 1) {
      buckets.push(`${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
  }

  return buckets;
}

export async function getFinancialPerformance(range = 'monthly', date) {
  const validRanges = ['daily', 'weekly', 'monthly', 'yearly'];
  const activeRange = validRanges.includes(range) ? range : 'monthly';
  const boundaries = getAddisBoundaries(date);
  const {
    dateStr,
    todayStart,
    tomorrowStart,
    weekStart,
    weekEnd,
    monthStart,
    monthEnd,
    yearStart,
    yearEnd,
  } = boundaries;

  // Overall window covering year & week (handles weeks spanning Dec 31 -> Jan 1)
  const periodMin = new Date(Math.min(yearStart.getTime(), weekStart.getTime()));
  const periodMax = new Date(Math.max(yearEnd.getTime(), weekEnd.getTime()));

  // Trend window & format in Africa/Addis_Ababa
  let trendStart;
  let trendEnd;
  let trendFormat;
  if (activeRange === 'daily') {
    trendStart = new Date(todayStart.getTime() - 13 * DAY_MS);
    trendEnd = tomorrowStart;
    trendFormat = '%Y-%m-%d';
  } else if (activeRange === 'weekly') {
    trendStart = weekStart;
    trendEnd = weekEnd;
    trendFormat = '%Y-%m-%d';
  } else if (activeRange === 'yearly') {
    trendStart = yearStart;
    trendEnd = yearEnd;
    trendFormat = '%Y-%m';
  } else {
    trendStart = monthStart;
    trendEnd = monthEnd;
    trendFormat = '%Y-%m-%d';
  }

  // Reusable lookup stages: join Invoice and filter out void/refunded
  const basePaymentMatchAndJoin = [
    {
      $lookup: {
        from: 'invoices',
        localField: 'invoice',
        foreignField: '_id',
        as: 'invoiceDoc',
      },
    },
    { $unwind: '$invoiceDoc' },
    {
      $match: {
        'invoiceDoc.status': { $nin: ['void', 'refunded'] },
        'invoiceDoc.sourceType': { $in: ['appointment', 'lab_request', 'pharmacy'] },
      },
    },
  ];

  const [periodDeptAgg, trendAgg, invoiceBalanceAgg] = await Promise.all([
    // 1. Collected revenue for selected day / week / month / year grouped by sourceType
    Payment.aggregate([
      {
        $match: {
          status: 'successful',
          paidAt: { $gte: periodMin, $lt: periodMax },
        },
      },
      ...basePaymentMatchAndJoin,
      {
        $group: {
          _id: '$invoiceDoc.sourceType',
          today: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$paidAt', todayStart] }, { $lt: ['$paidAt', tomorrowStart] }] },
                '$amount',
                0,
              ],
            },
          },
          weekly: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$paidAt', weekStart] }, { $lt: ['$paidAt', weekEnd] }] },
                '$amount',
                0,
              ],
            },
          },
          monthly: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$paidAt', monthStart] }, { $lt: ['$paidAt', monthEnd] }] },
                '$amount',
                0,
              ],
            },
          },
          yearly: {
            $sum: {
              $cond: [
                { $and: [{ $gte: ['$paidAt', yearStart] }, { $lt: ['$paidAt', yearEnd] }] },
                '$amount',
                0,
              ],
            },
          },
        },
      },
    ]),

    // 2. Revenue trend buckets for selected range (strictly successful payments by paidAt)
    Payment.aggregate([
      {
        $match: {
          status: 'successful',
          paidAt: { $gte: trendStart, $lt: trendEnd },
        },
      },
      ...basePaymentMatchAndJoin,
      {
        $group: {
          _id: {
            bucket: {
              $dateToString: { format: trendFormat, date: '$paidAt', timezone: ADDIS_TZ },
            },
            sourceType: '$invoiceDoc.sourceType',
          },
          total: { $sum: '$amount' },
        },
      },
      { $sort: { '_id.bucket': 1 } },
    ]),

    // 3. Outstanding balances computed strictly from real successful Payments per Invoice
    Invoice.aggregate([
      {
        $match: {
          status: { $nin: ['void', 'refunded'] },
        },
      },
      {
        $lookup: {
          from: 'payments',
          let: { invId: '$_id' },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [{ $eq: ['$invoice', '$$invId'] }, { $eq: ['$status', 'successful'] }],
                },
              },
            },
            { $group: { _id: null, paid: { $sum: '$amount' } } },
          ],
          as: 'paySummary',
        },
      },
      {
        $addFields: {
          paidAmount: { $ifNull: [{ $arrayElemAt: ['$paySummary.paid', 0] }, 0] },
        },
      },
      {
        $addFields: {
          remainingBalance: {
            $max: [0, { $subtract: ['$totalAmount', '$paidAmount'] }],
          },
        },
      },
      {
        $group: {
          _id: '$sourceType',
          paidInvoices: {
            $sum: { $cond: [{ $eq: ['$status', 'paid'] }, 1, 0] },
          },
          unpaidCount: {
            $sum: { $cond: [{ $gt: ['$remainingBalance', 0] }, 1, 0] },
          },
          outstandingBalance: { $sum: '$remainingBalance' },
        },
      },
    ]),
  ]);

  const byDepartment = {
    registration: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
    laboratory: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
    pharmacy: { today: 0, weekly: 0, monthly: 0, yearly: 0 },
  };

  for (const row of periodDeptAgg) {
    const dept = mapSourceToDept(row._id);
    byDepartment[dept].today += row.today || 0;
    byDepartment[dept].weekly += row.weekly || 0;
    byDepartment[dept].monthly += row.monthly || 0;
    byDepartment[dept].yearly += row.yearly || 0;
  }

  const summary = {
    todayRevenue:
      byDepartment.registration.today +
      byDepartment.laboratory.today +
      byDepartment.pharmacy.today,
    weeklyRevenue:
      byDepartment.registration.weekly +
      byDepartment.laboratory.weekly +
      byDepartment.pharmacy.weekly,
    monthlyRevenue:
      byDepartment.registration.monthly +
      byDepartment.laboratory.monthly +
      byDepartment.pharmacy.monthly,
    yearlyRevenue:
      byDepartment.registration.yearly +
      byDepartment.laboratory.yearly +
      byDepartment.pharmacy.yearly,
    totalPaidInvoices: 0,
    unpaidInvoicesCount: 0,
    totalOutstandingBalance: 0,
  };

  const outstanding = {
    totalBalance: 0,
    unpaidCount: 0,
    byDepartment: {
      registration: { count: 0, balance: 0 },
      laboratory: { count: 0, balance: 0 },
      pharmacy: { count: 0, balance: 0 },
    },
  };

  for (const row of invoiceBalanceAgg) {
    const dept = mapSourceToDept(row._id);
    summary.totalPaidInvoices += row.paidInvoices || 0;
    summary.unpaidInvoicesCount += row.unpaidCount || 0;
    summary.totalOutstandingBalance += row.outstandingBalance || 0;
    outstanding.totalBalance += row.outstandingBalance || 0;
    outstanding.unpaidCount += row.unpaidCount || 0;
    outstanding.byDepartment[dept].count += row.unpaidCount || 0;
    outstanding.byDepartment[dept].balance += row.outstandingBalance || 0;
  }

  // Zero-fill every expected bucket so empty periods explicitly display 0
  const bucketMap = new Map();
  for (const label of buildTrendBuckets(activeRange, boundaries)) {
    bucketMap.set(label, { label, total: 0, ...emptyDeptTotals() });
  }

  for (const row of trendAgg) {
    const bucket = row._id.bucket;
    const dept = mapSourceToDept(row._id.sourceType);
    if (!bucketMap.has(bucket)) {
      bucketMap.set(bucket, { label: bucket, total: 0, ...emptyDeptTotals() });
    }
    const entry = bucketMap.get(bucket);
    entry[dept] += row.total || 0;
    entry.total += row.total || 0;
  }

  const trend = Array.from(bucketMap.values()).sort((a, b) => a.label.localeCompare(b.label));

  return {
    currency: 'ETB',
    date: dateStr,
    timezone: ADDIS_TZ,
    range: activeRange,
    summary,
    byDepartment,
    outstanding,
    trend,
  };
}

export async function getDepartmentOverview(date) {
  const { dateStr, todayStart, tomorrowStart } = getAddisBoundaries(date);

  const [
    registeredToday,
    followUpsScheduledToday,
    pendingFollowUpRequests,
    waitingPatients,
    inConsultationPatients,
    completedConsultationsToday,
    pendingLabReviewConsultations,
    labStatusAgg,
    pendingLabPricing,
    rxStatusAgg,
    completedDispensings,
    unavailableReports,
    unpaidInvoices,
    awaitingPaymentInvoices,
    paymentsToday,
  ] = await Promise.all([
    Patient.countDocuments({ createdAt: { $gte: todayStart, $lt: tomorrowStart } }),
    Appointment.countDocuments({
      appointmentDate: { $gte: todayStart, $lt: tomorrowStart },
      reason: { $regex: '^Follow-Up:', $options: 'i' },
      status: { $ne: 'cancelled' },
    }),
    FollowUpPlan.countDocuments({ status: 'pending_reception' }),

    Appointment.countDocuments({ status: 'waiting' }),
    Appointment.countDocuments({ status: 'in_consultation' }),
    Consultation.countDocuments({
      status: 'completed',
      completedAt: { $gte: todayStart, $lt: tomorrowStart },
    }),
    Consultation.countDocuments({ status: 'awaiting_results' }),

    LabRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    LabRequest.countDocuments({
      status: 'awaiting_payment',
      $or: [{ invoice: { $exists: false } }, { invoice: null }],
    }),

    Prescription.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Dispensing.countDocuments(),
    Prescription.countDocuments({
      $or: [
        { hasUnavailableItems: true },
        { 'items.availability': { $in: ['unavailable', 'not_available', 'partially_available'] } },
      ],
    }),

    Invoice.countDocuments({ status: { $in: ['unpaid', 'partially_paid'] } }),
    Invoice.countDocuments({ status: 'unpaid' }),
    Payment.countDocuments({
      status: 'successful',
      paidAt: { $gte: todayStart, $lt: tomorrowStart },
    }),
  ]);

  const labMap = Object.fromEntries(labStatusAgg.map((r) => [r._id, r.count]));
  const rxMap = Object.fromEntries(rxStatusAgg.map((r) => [r._id, r.count]));

  return {
    date: dateStr,
    timezone: ADDIS_TZ,
    reception: {
      registeredToday,
      followUpsScheduledToday,
      pendingFollowUpRequests,
    },
    doctor: {
      waiting: waitingPatients,
      inConsultation: inConsultationPatients,
      completedToday: completedConsultationsToday,
      pendingLabReview: pendingLabReviewConsultations,
    },
    laboratory: {
      awaitingPayment: labMap.awaiting_payment || 0,
      paidAwaitingProcessing: labMap.paid || 0,
      processing: labMap.processing || 0,
      resultEntered: labMap.result_entered || 0,
      verified: labMap.verified || 0,
      released: labMap.released || 0,
    },
    pharmacy: {
      incoming: (rxMap.sent_to_pharmacy || 0) + (rxMap.under_review || 0),
      awaitingPayment: (rxMap.awaiting_payment || 0) + (rxMap.ready_for_payment || 0),
      paidAwaitingDispensing: rxMap.paid || 0,
      completedDispensings,
      unavailableReports,
    },
    cashier: {
      unpaidInvoices,
      paymentsToday,
      awaitingPayment: awaitingPaymentInvoices,
      pendingLabPricing,
    },
  };
}

export async function getAdminReports(date) {
  const { dateStr, todayStart, tomorrowStart, monthStart, monthEnd } = getAddisBoundaries(date);

  const [
    totalPatients,
    newPatientsThisMonth,
    dailyVisits,
    monthlyVisits,
    appointmentStats,
    totalDoctors,
    activeDoctors,
    doctorWorkload,
    financialPerf,
    labStats,
  ] = await Promise.all([
    Patient.countDocuments(),
    Patient.countDocuments({ createdAt: { $gte: monthStart, $lt: monthEnd } }),
    Appointment.countDocuments({
      appointmentDate: { $gte: todayStart, $lt: tomorrowStart },
      status: { $ne: 'cancelled' },
    }),
    Appointment.countDocuments({
      appointmentDate: { $gte: monthStart, $lt: monthEnd },
      status: { $ne: 'cancelled' },
    }),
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
    getFinancialPerformance('monthly', date),
    LabRequest.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  const apptMap = Object.fromEntries(appointmentStats.map((s) => [s._id, s.count]));
  const totalAppointments = appointmentStats.reduce((sum, s) => sum + s.count, 0);

  const labMap = Object.fromEntries(labStats.map((s) => [s._id, s.count]));
  const totalLabRequests = labStats.reduce((sum, s) => sum + s.count, 0);

  return {
    date: dateStr,
    timezone: ADDIS_TZ,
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
      dailyRevenue: financialPerf.summary.todayRevenue,
      weeklyRevenue: financialPerf.summary.weeklyRevenue,
      monthlyRevenue: financialPerf.summary.monthlyRevenue,
      yearlyRevenue: financialPerf.summary.yearlyRevenue,
      paidInvoices: financialPerf.summary.totalPaidInvoices,
      outstandingBalance: financialPerf.summary.totalOutstandingBalance,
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

const VALID_REPORT_TRANSITIONS = {
  pending_review: 'reviewed',
  reviewed: 'resolved',
};

function escapeRegex(value = '') {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function populateReportQuery(query) {
  return query
    .populate('patient', 'patientNumber firstName lastName phone gender')
    .populate({ path: 'doctor', populate: { path: 'user', select: 'fullName' } })
    .populate('pharmacist', 'fullName')
    .populate('prescription', 'status createdAt reviewedAt reviewNotes items')
    .populate('reviewedByAdmin', 'fullName')
    .populate('resolvedByAdmin', 'fullName');
}

/**
 * Idempotently creates UnavailableMedicineReport documents for any legacy
 * prescriptions that already contain unavailable medicines but predate this model.
 */
export async function syncLegacyUnavailableReports() {
  const existingRxIds = await UnavailableMedicineReport.distinct('prescription');
  const legacyPrescriptions = await Prescription.find({
    _id: { $nin: existingRxIds },
    $or: [
      { hasUnavailableItems: true },
      { 'items.availability': { $in: ['unavailable', 'not_available', 'partially_available'] } },
    ],
  }).lean();

  if (legacyPrescriptions.length === 0) return;

  for (const rx of legacyPrescriptions) {
    if (!rx.patient || !rx.doctor || (!rx.reviewedBy && !rx.acceptedBy)) continue;
    const notif = await Notification.findOne({
      prescription: rx._id,
      type: 'PHARMACY_UNAVAILABLE_REPORT',
    })
      .select('_id')
      .lean();

    const saved = await ensureUnavailableReportsForPrescription(rx, notif?._id || null);
    if (notif && saved.length > 0) {
      await Notification.updateOne(
        { _id: notif._id, unavailableReport: null },
        { $set: { unavailableReport: saved[0]._id } }
      );
    }
  }
}

export async function getAdministrativeAttentionSummary() {
  await syncLegacyUnavailableReports();

  const grouped = await UnavailableMedicineReport.aggregate([
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);

  const counts = Object.fromEntries(grouped.map((g) => [g._id, g.count]));
  const pendingReview = counts.pending_review || 0;
  const reviewed = counts.reviewed || 0;
  const resolved = counts.resolved || 0;

  return {
    pendingReview,
    reviewed,
    resolved,
    total: pendingReview + reviewed + resolved,
  };
}

export async function listUnavailableMedicineReports({
  status = 'all',
  search = '',
  page = 1,
  limit = 20,
} = {}) {
  await syncLegacyUnavailableReports();

  const filter = {};
  if (status && status !== 'all') {
    if (!UNAVAILABLE_REPORT_STATUSES.includes(status)) {
      throw new ApiError(400, `Invalid status filter "${status}"`);
    }
    filter.status = status;
  }

  const trimmedSearch = String(search || '').trim();
  if (trimmedSearch) {
    const safeRegex = new RegExp(escapeRegex(trimmedSearch), 'i');
    const matchingPatients = await Patient.find({
      $or: [
        { firstName: safeRegex },
        { lastName: safeRegex },
        { patientNumber: safeRegex },
        {
          $expr: {
            $regexMatch: {
              input: { $concat: ['$firstName', ' ', '$lastName'] },
              regex: escapeRegex(trimmedSearch),
              options: 'i',
            },
          },
        },
      ],
    })
      .select('_id')
      .lean();

    const patientIds = matchingPatients.map((p) => p._id);
    filter.$or = [
      { medicineName: safeRegex },
      ...(patientIds.length > 0 ? [{ patient: { $in: patientIds } }] : []),
    ];
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  const skip = (safePage - 1) * safeLimit;

  const [reports, total] = await Promise.all([
    populateReportQuery(
      UnavailableMedicineReport.find(filter).sort({ createdAt: -1 }).skip(skip).limit(safeLimit)
    ).lean(),
    UnavailableMedicineReport.countDocuments(filter),
  ]);

  return {
    reports,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

export async function getUnavailableMedicineReportById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid report ID');
  }

  const report = await populateReportQuery(UnavailableMedicineReport.findById(id)).lean();
  if (!report) {
    throw new ApiError(404, 'Unavailable medicine report not found');
  }

  return report;
}

export async function updateUnavailableMedicineReportStatus({ reportId, status, adminUserId }) {
  if (!mongoose.Types.ObjectId.isValid(reportId)) {
    throw new ApiError(400, 'Invalid report ID');
  }

  if (!['reviewed', 'resolved'].includes(status)) {
    throw new ApiError(400, 'Status must be either "reviewed" or "resolved"');
  }

  const requiredCurrentStatus = status === 'reviewed' ? 'pending_review' : 'reviewed';
  const now = new Date();
  const updateFields =
    status === 'reviewed'
      ? {
          status: 'reviewed',
          reviewedByAdmin: adminUserId,
          reviewedAt: now,
        }
      : {
          status: 'resolved',
          resolvedByAdmin: adminUserId,
          resolvedAt: now,
        };

  const updated = await populateReportQuery(
    UnavailableMedicineReport.findOneAndUpdate(
      { _id: reportId, status: requiredCurrentStatus },
      { $set: updateFields },
      { new: true }
    )
  ).lean();

  if (!updated) {
    const existing = await UnavailableMedicineReport.findById(reportId).select('status').lean();
    if (!existing) {
      throw new ApiError(404, 'Unavailable medicine report not found');
    }
    const allowedNext = VALID_REPORT_TRANSITIONS[existing.status];
    if (!allowedNext) {
      throw new ApiError(409, `Report is already "${existing.status}" and cannot be updated`);
    }
    throw new ApiError(
      409,
      `Invalid status transition from "${existing.status}" to "${status}". Expected "${allowedNext}".`
    );
  }

  await recordAudit({
    userId: adminUserId,
    action:
      status === 'reviewed'
        ? 'REVIEW_UNAVAILABLE_MEDICINE_REPORT'
        : 'RESOLVE_UNAVAILABLE_MEDICINE_REPORT',
    resourceType: 'UnavailableMedicineReport',
    resourceId: updated._id,
    changes: {
      reportNumber: updated.reportNumber,
      previousStatus: requiredCurrentStatus,
      newStatus: status,
    },
  });

  const summary = await getAdministrativeAttentionSummary();

  return { report: updated, summary };
}

// Date boundary helper imported from ../../utils/timezone.js

export async function listRecentActivities({
  staffSearch = '',
  department = 'all',
  action = 'all',
  startDate = '',
  endDate = '',
  page = 1,
  limit = 10,
} = {}) {
  const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10));
  const skip = (safePage - 1) * safeLimit;
  const filtersMeta = getSupportedActivityFilters();

  const normalizedDepartment = String(department || 'all').trim().toLowerCase();
  if (normalizedDepartment !== 'all' && !VALID_DEPARTMENT_KEYS.includes(normalizedDepartment)) {
    throw new ApiError(400, `Invalid department filter "${department}"`);
  }

  const normalizedAction = String(action || 'all').trim();
  if (normalizedAction !== 'all' && !VALID_ACTION_CODES.includes(normalizedAction)) {
    throw new ApiError(400, `Invalid action filter "${action}"`);
  }

  const filter = {};

  // Department & action filtering
  if (normalizedDepartment !== 'all' && normalizedAction !== 'all') {
    const deptActions = getActionsForDepartment(normalizedDepartment);
    if (!deptActions.includes(normalizedAction)) {
      return {
        activities: [],
        pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 1, hasMore: false },
        filters: filtersMeta,
      };
    }
    filter.action = normalizedAction;
  } else if (normalizedAction !== 'all') {
    filter.action = normalizedAction;
  } else if (normalizedDepartment !== 'all') {
    filter.action = { $in: getActionsForDepartment(normalizedDepartment) };
  }

  // Date range filtering in Africa/Addis_Ababa timezone
  const hasStart = Boolean(String(startDate || '').trim());
  const hasEnd = Boolean(String(endDate || '').trim());
  if (hasStart || hasEnd) {
    const createdAtFilter = {};
    let startBoundary = null;
    let endDayStart = null;

    if (hasStart) {
      startBoundary = parseAddisDateBoundary(startDate, 'startDate');
      createdAtFilter.$gte = startBoundary;
    }
    if (hasEnd) {
      endDayStart = parseAddisDateBoundary(endDate, 'endDate');
      if (startBoundary && endDayStart < startBoundary) {
        throw new ApiError(400, 'endDate cannot be earlier than startDate.');
      }
      // Exclusive upper bound: 00:00:00 EAT on the day after endDate
      createdAtFilter.$lt = new Date(endDayStart.getTime() + 86400000);
    }
    filter.createdAt = createdAtFilter;
  }

  // Staff name search (server-side via User IDs)
  const trimmedStaffSearch = String(staffSearch || '').trim().slice(0, 100);
  if (trimmedStaffSearch) {
    const safeRegex = new RegExp(escapeRegex(trimmedStaffSearch), 'i');
    const matchingUsers = await User.find({ fullName: safeRegex }).select('_id').lean();
    if (matchingUsers.length === 0) {
      return {
        activities: [],
        pagination: { page: safePage, limit: safeLimit, total: 0, totalPages: 1, hasMore: false },
        filters: filtersMeta,
      };
    }
    filter.user = { $in: matchingUsers.map((u) => u._id) };
  }

  const [docs, total] = await Promise.all([
    AuditLog.find(filter)
      .select('_id action user createdAt')
      .populate('user', 'fullName role')
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / safeLimit));

  return {
    activities: docs.map(formatAuditActivity),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
      hasMore: safePage < totalPages,
    },
    filters: filtersMeta,
  };
}
