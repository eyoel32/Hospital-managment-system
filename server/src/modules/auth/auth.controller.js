import { z } from 'zod';
import { env } from '../../config/env.js';
import { ApiResponse } from '../../utils/ApiResponse.js';
import { loginUser } from './auth.service.js';

export const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const cookieBaseOptions = {
  sameSite: 'lax',
  secure: env.COOKIE_SECURE,
  path: '/',
};

export async function login(req, res, next) {
  try {
    const { user, accessToken, csrfToken } = await loginUser(req.body);

    res.cookie('accessToken', accessToken, {
      ...cookieBaseOptions,
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000, // 1 day
    });

    res.cookie('csrfToken', csrfToken, {
      ...cookieBaseOptions,
      httpOnly: false,
      maxAge: 24 * 60 * 60 * 1000,
    });

    res.status(200).json(new ApiResponse(200, { user, csrfToken }, 'Logged in successfully'));
  } catch (error) {
    next(error);
  }
}

export function logout(_req, res) {
  res.clearCookie('accessToken', { ...cookieBaseOptions, httpOnly: true });
  res.clearCookie('csrfToken', { ...cookieBaseOptions, httpOnly: false });
  res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
}

export function getMe(req, res) {
  res.status(200).json(new ApiResponse(200, { user: req.user }, 'Current user fetched'));
}
