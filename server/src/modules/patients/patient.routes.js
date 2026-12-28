import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import { Consultation } from '../../models/Consultation.js';
import { LabRequest } from '../../models/LabRequest.js';
import { Prescription } from '../../models/Prescription.js';
import { FollowUpPlan } from '../../models/FollowUpPlan.js';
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
router.get(
  '/:id/clinical-history',
  authorize('doctor', 'admin'),
  async (req, res, next) => {
    try {
      const patientId = req.params.id;
      const [consultations, labRequests, prescriptions, followUpPlans] = await Promise.all([
        Consultation.find({ patient: patientId })
          .populate('doctor', 'fullName specialization')
          .populate('appointment', 'appointmentDate startTime reason')
          .sort({ createdAt: -1 }),
        LabRequest.find({ patient: patientId, status: 'released' }).sort({ createdAt: -1 }),
        Prescription.find({ patient: patientId }).sort({ createdAt: -1 }),
        FollowUpPlan.find({ patient: patientId })
          .populate('doctor', 'fullName')
          .sort({ createdAt: -1 }),
      ]);
      res.status(200).json({
        success: true,
        data: { consultations, labRequests, prescriptions, followUpPlans },
      });
    } catch (err) {
      next(err);
    }
  }
);
router.patch('/:id', authorize('receptionist', 'admin'), validate(updatePatientSchema), updatePatient);

export default router;
