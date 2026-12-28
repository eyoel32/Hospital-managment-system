import { Router } from 'express';
import { z } from 'zod';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  getReports,
  getFinancialPerformance,
  getDepartmentOverview,
  getAuditLogs,
  getSettings,
  updateSettings,
  getAttentionSummary,
  listUnavailableReports,
  getUnavailableReportById,
  updateUnavailableReportStatus,
  updateReportStatusSchema,
  getRecentActivities,
} from './admin.controller.js';

const router = Router();

const updateSettingsSchema = z.object({
  body: z.object({
    clinicName: z.string().min(2).optional(),
    phone: z.string().optional(),
    email: z.string().email().optional(),
    address: z.string().optional(),
    workingHours: z.string().optional(),
    departments: z.array(z.string()).optional(),
    defaultConsultationFee: z.number().min(0).optional(),
    services: z.array(z.string()).optional(),
  }),
});

router.use(authenticate, verifyCsrf, authorize('admin'));

router.get('/reports', getReports);
router.get('/financial-performance', getFinancialPerformance);
router.get('/department-overview', getDepartmentOverview);
router.get('/audit-logs', getAuditLogs);
router.get('/recent-activities', getRecentActivities);
router.get('/settings', getSettings);
router.patch('/settings', validate(updateSettingsSchema), updateSettings);

router.get('/attention/summary', getAttentionSummary);
router.get('/attention/unavailable-reports', listUnavailableReports);
router.get('/attention/unavailable-reports/:id', getUnavailableReportById);
router.patch(
  '/attention/unavailable-reports/:id/status',
  validate(updateReportStatusSchema),
  updateUnavailableReportStatus
);

export default router;
