import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  createPatient,
  listPatients,
  getPatientById,
  updatePatient,
  createPatientSchema,
  updatePatientSchema,
} from './patient.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.post('/', authorize('receptionist', 'admin'), validate(createPatientSchema), createPatient);
router.get(
  '/',
  authorize('receptionist', 'admin', 'doctor', 'lab_technician', 'cashier', 'pharmacist'),
  listPatients
);
router.get(
  '/:id',
  authorize('receptionist', 'admin', 'doctor', 'lab_technician', 'cashier', 'pharmacist'),
  getPatientById
);
router.patch('/:id', authorize('receptionist', 'admin'), validate(updatePatientSchema), updatePatient);

export default router;
