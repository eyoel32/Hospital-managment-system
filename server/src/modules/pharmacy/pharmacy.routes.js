import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  listMedicines,
  createMedicine,
  addMedicineBatch,
  createPrescription,
  listPrescriptions,
  acceptPrescription,
  dispensePrescription,
  listDispensings,
  createMedicineSchema,
  addBatchSchema,
  createPrescriptionSchema,
  dispenseSchema,
} from './pharmacy.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.get('/medicines', authorize('pharmacist', 'doctor', 'admin'), listMedicines);
router.post('/medicines', authorize('pharmacist', 'admin'), validate(createMedicineSchema), createMedicine);
router.post(
  '/medicines/:id/batches',
  authorize('pharmacist', 'admin'),
  validate(addBatchSchema),
  addMedicineBatch
);

router.get('/prescriptions', authorize('pharmacist', 'doctor', 'admin'), listPrescriptions);
router.post(
  '/prescriptions',
  authorize('doctor', 'admin'),
  validate(createPrescriptionSchema),
  createPrescription
);
router.patch('/prescriptions/:id/accept', authorize('pharmacist', 'admin'), acceptPrescription);

router.get('/dispensings', authorize('pharmacist', 'admin'), listDispensings);
router.post(
  '/dispensings',
  authorize('pharmacist', 'admin'),
  validate(dispenseSchema),
  dispensePrescription
);

export default router;
