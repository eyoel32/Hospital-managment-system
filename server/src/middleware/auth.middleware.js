import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const ALLOWED_WHEN_PASSWORD_CHANGE_REQUIRED = new Set([
  'GET /api/v1/auth/me',
  'POST /api/v1/auth/logout',
  'POST /api/v1/auth/change-password',
]);

export async function authenticate(req, _res, next) {
  try {
    const token = req.cookies?.accessToken;
    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }

    const decoded = jwt.verify(token, env.JWT_SECRET);
    const user = await User.findById(decoded.sub);

    if (!user || !user.isActive) {
      throw new ApiError(401, 'User account is inactive or not found');
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new ApiError(401, 'Session has been invalidated. Please log in again.');
    }

    if (user.mustChangePassword) {
      const routeKey = `${req.method.toUpperCase()} ${(req.originalUrl || '').split('?')[0]}`;
      if (!ALLOWED_WHEN_PASSWORD_CHANGE_REQUIRED.has(routeKey)) {
        throw new ApiError(403, 'Password change required before accessing this resource.');
      }
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return next(new ApiError(401, 'Invalid or expired authentication token'));
    }
    next(error);
  }
}

/**
 * Double-submit CSRF protection for cookie-authenticated state-changing requests.
 */
export function verifyCsrf(req, _res, next) {
  const safeMethods = ['GET', 'HEAD', 'OPTIONS'];
  if (safeMethods.includes(req.method)) {
    return next();
  }

  const csrfCookie = req.cookies?.csrfToken;
  const csrfHeader = req.headers['x-csrf-token'];

  if (!csrfCookie || !csrfHeader || csrfCookie !== csrfHeader) {
    return next(new ApiError(403, 'Invalid or missing CSRF token'));
  }

  next();
}
