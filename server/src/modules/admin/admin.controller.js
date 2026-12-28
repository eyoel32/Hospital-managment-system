import { z } from 'zod';
import { ApiResponse } from '../../utils/ApiResponse.js';
import * as adminService from './admin.service.js';

export const updateReportStatusSchema = z.object({
  status: z.enum(['reviewed', 'resolved']),
});

export async function getReports(req, res, next) {
  try {
    const reports = await adminService.getAdminReports(req.query.date);
    res.status(200).json(new ApiResponse(200, reports));
  } catch (err) {
    next(err);
  }
}

export async function getFinancialPerformance(req, res, next) {
  try {
    const performance = await adminService.getFinancialPerformance(req.query.range, req.query.date);
    res.status(200).json(new ApiResponse(200, performance));
  } catch (err) {
    next(err);
  }
}

export async function getDepartmentOverview(req, res, next) {
  try {
    const overview = await adminService.getDepartmentOverview(req.query.date);
    res.status(200).json(new ApiResponse(200, overview));
  } catch (err) {
    next(err);
  }
}

export async function getAuditLogs(req, res, next) {
  try {
    const logs = await adminService.listAuditLogs(req.query);
    res.status(200).json(new ApiResponse(200, logs));
  } catch (err) {
    next(err);
  }
}

export async function getSettings(_req, res, next) {
  try {
    const settings = await adminService.getClinicSettings();
    res.status(200).json(new ApiResponse(200, settings));
  } catch (err) {
    next(err);
  }
}

export async function updateSettings(req, res, next) {
  try {
    const settings = await adminService.updateClinicSettings(req.body, req.user._id);
    res.status(200).json(new ApiResponse(200, settings, 'Clinic settings updated'));
  } catch (err) {
    next(err);
  }
}

export async function getAttentionSummary(_req, res, next) {
  try {
    const summary = await adminService.getAdministrativeAttentionSummary();
    res.status(200).json(new ApiResponse(200, summary, 'Administrative attention summary fetched'));
  } catch (err) {
    next(err);
  }
}

export async function listUnavailableReports(req, res, next) {
  try {
    const data = await adminService.listUnavailableMedicineReports({
      status: req.query.status,
      search: req.query.search,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.status(200).json(new ApiResponse(200, data, 'Unavailable medicine reports fetched'));
  } catch (err) {
    next(err);
  }
}

export async function getUnavailableReportById(req, res, next) {
  try {
    const report = await adminService.getUnavailableMedicineReportById(req.params.id);
    res.status(200).json(new ApiResponse(200, { report }, 'Unavailable medicine report fetched'));
  } catch (err) {
    next(err);
  }
}

export async function updateUnavailableReportStatus(req, res, next) {
  try {
    const data = await adminService.updateUnavailableMedicineReportStatus({
      reportId: req.params.id,
      status: req.body.status,
      adminUserId: req.user._id,
    });
    res.status(200).json(new ApiResponse(200, data, 'Report status updated'));
  } catch (err) {
    next(err);
  }
}

export async function getRecentActivities(req, res, next) {
  try {
    const data = await adminService.listRecentActivities({
      staffSearch: req.query.staffSearch,
      department: req.query.department,
      action: req.query.action,
      startDate: req.query.startDate,
      endDate: req.query.endDate,
      page: req.query.page,
      limit: req.query.limit,
    });
    res.status(200).json(new ApiResponse(200, data, 'Recent hospital activities fetched'));
  } catch (err) {
    next(err);
  }
}
