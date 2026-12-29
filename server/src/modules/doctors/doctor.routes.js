import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createDoctor,
  listDoctors,
  getDoctorById,
  updateDoctor,
  deleteDoctor,
  createDoctorSchema,
  updateDoctorSchema,
} from './doctor.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.post('/', authorize('admin'), validate(createDoctorSchema), createDoctor);
router.get('/', authorize('admin', 'receptionist', 'doctor', 'cashier'), listDoctors);
router.get('/:id', authorize('admin', 'receptionist', 'doctor', 'cashier'), getDoctorById);
router.patch('/:id', authorize('admin'), validate(updateDoctorSchema), updateDoctor);
router.delete('/:id', authorize('admin'), deleteDoctor);

export default router;
