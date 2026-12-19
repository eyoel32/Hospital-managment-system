import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  listLabTests,
  createLabTest,
  createLabRequest,
  listLabRequests,
  enterLabResults,
  verifyLabResults,
  releaseLabResults,
  priceLabRequest,
  createLabTestSchema,
  createLabRequestSchema,
  enterResultsSchema,
  priceLabRequestSchema,
} from './laboratory.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.get('/tests', authorize('doctor', 'lab_technician', 'admin'), listLabTests);
router.post('/tests', authorize('lab_technician', 'admin'), validate(createLabTestSchema), createLabTest);

router.post('/requests', authorize('doctor', 'admin'), validate(createLabRequestSchema), createLabRequest);
router.get('/requests', authorize('doctor', 'lab_technician', 'cashier', 'admin'), listLabRequests);
router.patch(
  '/requests/:id/pricing',
  authorize('cashier', 'admin'),
  validate(priceLabRequestSchema),
  priceLabRequest
);
router.patch(
  '/requests/:id/results',
  authorize('lab_technician', 'admin'),
  validate(enterResultsSchema),
  enterLabResults
);
router.patch('/requests/:id/verify', authorize('lab_technician', 'admin'), verifyLabResults);
router.patch('/requests/:id/release', authorize('lab_technician', 'admin'), releaseLabResults);

export default router;
