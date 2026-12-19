import { ApiResponse } from '../../utils/ApiResponse.js';
import * as adminService from './admin.service.js';

export async function getReports(_req, res, next) {
  try {
    const reports = await adminService.getAdminReports();
    res.status(200).json(new ApiResponse(200, reports));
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
