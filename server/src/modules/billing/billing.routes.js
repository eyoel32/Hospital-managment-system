import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { authorize } from '../../middleware/role.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';
import {
  listInvoices,
  getInvoiceById,
  recordPayment,
  listPayments,
  recordPaymentSchema,
} from './billing.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);

router.get('/invoices', authorize('cashier', 'admin', 'receptionist'), listInvoices);
router.get('/invoices/:id', authorize('cashier', 'admin', 'receptionist'), getInvoiceById);
router.post('/payments', authorize('cashier', 'admin'), validate(recordPaymentSchema), recordPayment);
router.get('/payments', authorize('cashier', 'admin'), listPayments);

export default router;
