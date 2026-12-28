import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  bookAppointment,
  listAppointments,
  getDoctorQueue,
  getAppointmentById,
  checkInAppointment,
  sendToDoctor,
  cancelAppointment,
  bookAppointmentSchema,
} from './appointment.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.post('/', authorize('receptionist', 'admin'), validate(bookAppointmentSchema), bookAppointment);
router.get('/', authorize('receptionist', 'admin', 'doctor', 'cashier'), listAppointments);
router.get('/queue', authorize('doctor', 'admin', 'receptionist'), getDoctorQueue);
router.get('/:id', authorize('receptionist', 'admin', 'doctor', 'cashier'), getAppointmentById);
router.patch('/:id/check-in', authorize('receptionist', 'admin'), checkInAppointment);
router.patch('/:id/send-to-doctor', authorize('cashier', 'admin'), sendToDoctor);
router.patch('/:id/cancel', authorize('receptionist', 'admin'), cancelAppointment);

export default router;
