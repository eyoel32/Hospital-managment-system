import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  startConsultation,
  getConsultationById,
  updateConsultation,
  listAwaitingReview,
  startConsultationSchema,
  updateConsultationSchema,
} from './consultation.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf, authorize('doctor', 'admin'));

router.post('/', validate(startConsultationSchema), startConsultation);
router.get('/awaiting-review', listAwaitingReview);
router.get('/:id', getConsultationById);
router.patch('/:id', validate(updateConsultationSchema), updateConsultation);

export default router;
