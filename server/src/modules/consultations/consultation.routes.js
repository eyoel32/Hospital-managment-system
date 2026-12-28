import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  startConsultation,
  getConsultationById,
  updateConsultation,
  listAwaitingReview,
  createFollowUpPlan,
  listFollowUpPlans,
  scheduleFollowUpPlan,
  rejectFollowUpPlan,
  cancelFollowUpPlan,
  startConsultationSchema,
  updateConsultationSchema,
  createFollowUpSchema,
  followUpActionSchema,
} from './consultation.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.get('/follow-ups', authorize('doctor', 'receptionist', 'admin'), listFollowUpPlans);
router.post('/follow-ups/:id/schedule', authorize('receptionist', 'admin'), scheduleFollowUpPlan);
router.patch(
  '/follow-ups/:id/reject',
  authorize('receptionist', 'admin'),
  validate(followUpActionSchema),
  rejectFollowUpPlan
);
router.patch(
  '/follow-ups/:id/cancel',
  authorize('receptionist', 'admin'),
  validate(followUpActionSchema),
  cancelFollowUpPlan
);
router.post('/', authorize('doctor', 'admin'), validate(startConsultationSchema), startConsultation);
router.get('/awaiting-review', authorize('doctor', 'admin'), listAwaitingReview);
router.get('/:id', authorize('doctor', 'admin'), getConsultationById);
router.patch('/:id', authorize('doctor', 'admin'), validate(updateConsultationSchema), updateConsultation);
router.post('/:id/follow-up', authorize('doctor', 'admin'), validate(createFollowUpSchema), createFollowUpPlan);

export default router;
