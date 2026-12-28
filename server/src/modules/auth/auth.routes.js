import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  login,
  logout,
  getMe,
  changePassword,
  loginSchema,
  changePasswordSchema,
} from './auth.controller.js';
import { authenticate, verifyCsrf } from '../../middleware/auth.middleware.js';
import { validate } from '../../middleware/validate.middleware.js';

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    statusCode: 429,
    message: 'Too many login attempts. Please try again later.',
  },
});

router.post('/login', loginLimiter, validate(loginSchema), login);
router.post('/logout', authenticate, verifyCsrf, logout);
router.post(
  '/change-password',
  authenticate,
  verifyCsrf,
  validate(changePasswordSchema),
  changePassword
);
router.get('/me', authenticate, getMe);

export default router;
