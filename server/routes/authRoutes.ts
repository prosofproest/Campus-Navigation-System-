import { Router } from 'express';
import { serverConfig } from '../config.ts';
import {
  loginRateLimiter,
  requireAdminAuth,
  resetLoginRateLimit,
} from '../middleware/auth.ts';
import { AppError, requireNonEmptyString } from '../middleware/errorHandler.ts';
import { recordAuditLog } from '../services/auditService.ts';
import {
  createSession,
  deleteSession,
  getSessionById,
  verifyAdminCredentials,
} from '../services/authService.ts';

export const authRoutes = Router();

authRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

function setAuthCookies(
  res: Parameters<Parameters<typeof authRoutes.post>[1]>[1],
  sessionId: string,
  csrfToken: string
): void {
  const maxAge = serverConfig.sessionTtlHours * 3600 * 1000;
  const sameSiteMode = serverConfig.cookieSecure ? ('none' as const) : ('lax' as const);
  res.cookie(serverConfig.sessionCookieName, sessionId, {
    httpOnly: true,
    sameSite: sameSiteMode,
    secure: serverConfig.cookieSecure,
    maxAge,
    path: '/',
  });
  res.cookie(serverConfig.csrfCookieName, csrfToken, {
    httpOnly: false,
    sameSite: sameSiteMode,
    secure: serverConfig.cookieSecure,
    maxAge,
    path: '/',
  });
}

authRoutes.get('/me', (req, res) => {
  const sessionId = req.cookies?.[serverConfig.sessionCookieName] as string | undefined;
  if (!sessionId) {
    res.json({ authenticated: false });
    return;
  }
  const session = getSessionById(sessionId);
  if (!session) {
    res.json({ authenticated: false });
    return;
  }
  res.json({
    authenticated: true,
    admin: session.admin,
    csrfToken: session.csrfToken,
  });
});

authRoutes.post('/login', loginRateLimiter, async (req, res, next) => {
  try {
    const username = requireNonEmptyString(req.body?.username, 'Username');
    const password = requireNonEmptyString(req.body?.password, 'Password');

    const admin = await verifyAdminCredentials(username, password);
    if (!admin) {
      recordAuditLog({
        adminUsername: username,
        action: 'LOGIN_FAILED',
        entityType: 'session',
        details: `Failed login from ${req.ip}`,
      });
      throw new AppError(401, 'Invalid administrator username or password.', 'INVALID_CREDENTIALS');
    }

    resetLoginRateLimit(req.ip || 'unknown');
    const session = createSession(admin);
    setAuthCookies(res, session.sessionId, session.csrfToken);

    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'LOGIN_SUCCESS',
      entityType: 'session',
      entityId: session.sessionId.slice(0, 12),
    });

    res.json({
      authenticated: true,
      admin,
      csrfToken: session.csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

authRoutes.post('/logout', requireAdminAuth, (req, res) => {
  const session = req.adminSession!;
  deleteSession(session.sessionId);
  res.clearCookie(serverConfig.sessionCookieName, { path: '/' });
  res.clearCookie(serverConfig.csrfCookieName, { path: '/' });

  recordAuditLog({
    adminId: session.admin.id,
    adminUsername: session.admin.username,
    action: 'LOGOUT',
    entityType: 'session',
  });

  res.json({ ok: true });
});
