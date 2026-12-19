import { Router } from 'express';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { getDashboard } from './dashboard.controller.js';

const router = Router();

router.use(authenticate, verifyCsrf);
router.get('/', getDashboard);

export default router;
