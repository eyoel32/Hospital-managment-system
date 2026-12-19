import { Router } from 'express';
import { z } from 'zod';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  getReports,
  getAuditLogs,
  getSettings,
  updateSettings,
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
router.get('/audit-logs', getAuditLogs);
router.get('/settings', getSettings);
router.patch('/settings', validate(updateSettingsSchema), updateSettings);

export default router;
