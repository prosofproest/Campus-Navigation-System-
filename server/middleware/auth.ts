import type { NextFunction, Request, Response } from 'express';
import { serverConfig } from '../config.ts';
import { getSessionById, type AdminSession } from '../services/authService.ts';
import { AppError } from './errorHandler.ts';

declare global {
  namespace Express {
    interface Request {
      adminSession?: AdminSession;
    }
  }
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function requireAdminAuth(req: Request, _res: Response, next: NextFunction): void {
  const sessionId = req.cookies?.[serverConfig.sessionCookieName] as string | undefined;
  if (!sessionId) {
    next(new AppError(401, 'Administrator authentication required.', 'UNAUTHORIZED'));
    return;
  }

  const session = getSessionById(sessionId);
  if (!session) {
    next(new AppError(401, 'Session expired or invalid. Please log in again.', 'UNAUTHORIZED'));
    return;
  }

  if (!SAFE_METHODS.has(req.method.toUpperCase())) {
    const headerToken = req.header('x-csrf-token');
    const cookieToken = req.cookies?.[serverConfig.csrfCookieName] as string | undefined;
    if (!headerToken || !cookieToken || headerToken !== session.csrfToken || cookieToken !== session.csrfToken) {
      next(new AppError(403, 'Invalid or missing CSRF token.', 'CSRF_ERROR'));
      return;
    }
  }

  req.adminSession = session;
  next();
}

// Login rate limiter: max 8 attempts per 15-minute window per IP
const loginAttempts = new Map<string, { count: number; resetAt: number }>();
const MAX_ATTEMPTS = 8;
const WINDOW_MS = 15 * 60 * 1000;

export function loginRateLimiter(req: Request, res: Response, next: NextFunction): void {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = loginAttempts.get(key);

  if (entry && entry.resetAt > now) {
    if (entry.count >= MAX_ATTEMPTS) {
      const retrySeconds = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retrySeconds));
      next(
        new AppError(
          429,
          `Too many login attempts. Please try again in ${Math.ceil(retrySeconds / 60)} minute(s).`,
          'RATE_LIMITED'
        )
      );
      return;
    }
    entry.count += 1;
  } else {
    loginAttempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
  }

  next();
}

export function resetLoginRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}
