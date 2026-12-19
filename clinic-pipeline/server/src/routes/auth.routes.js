import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { env } from '../config/env.js';
import { authenticate } from '../middleware/auth.middleware.js';

const router = Router();

router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email).toLowerCase(), isActive: true });
    if (!user || !(await bcrypt.compare(password || '', user.passwordHash))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    const token = jwt.sign({ userId: user._id, role: user.role }, env.JWT_SECRET, {
      expiresIn: '12h',
    });
    res.json({
      success: true,
      data: {
        token,
        user: {
          _id: user._id,
          fullName: user.fullName,
          email: user.email,
          role: user.role,
          department: user.department,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, (req, res) => {
  res.json({ success: true, data: req.user });
});

router.get('/doctors', authenticate, async (_req, res, next) => {
  try {
    const doctors = await User.find({ role: 'DOCTOR', isActive: true }).select(
      'fullName email department schedule'
    );
    res.json({ success: true, data: doctors });
  } catch (err) {
    next(err);
  }
});

export default router;
