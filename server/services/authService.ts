import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { serverConfig } from '../config.ts';
import { getDb } from '../db/database.ts';

export interface AdminUser {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

export interface AdminSession {
  sessionId: string;
  csrfToken: string;
  admin: AdminUser;
  expiresAt: string;
}

const BCRYPT_ROUNDS = 12;

export async function createAdministrator(params: {
  username: string;
  displayName: string;
  password: string;
}): Promise<AdminUser> {
  const db = getDb();
  const cleanUser = params.username.trim().toLowerCase();
  const existing = db
    .prepare('SELECT id FROM administrators WHERE username = ?')
    .get(cleanUser) as { id: string } | undefined;

  if (existing) {
    throw new Error(`Administrator "${cleanUser}" already exists.`);
  }

  const id = `admin-${crypto.randomUUID()}`;
  const passwordHash = await bcrypt.hash(params.password, BCRYPT_ROUNDS);

  db.prepare(`
    INSERT INTO administrators (id, username, display_name, password_hash, role)
    VALUES (?, ?, ?, ?, 'admin')
  `).run(id, cleanUser, params.displayName.trim() || cleanUser, passwordHash);

  return {
    id,
    username: cleanUser,
    displayName: params.displayName.trim() || cleanUser,
    role: 'admin',
  };
}

export async function verifyAdminCredentials(
  username: string,
  password: string
): Promise<AdminUser | null> {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT id, username, display_name as displayName, password_hash as passwordHash, role
      FROM administrators
      WHERE username = ?
    `)
    .get(username.trim().toLowerCase()) as
    | { id: string; username: string; displayName: string; passwordHash: string; role: string }
    | undefined;

  if (!row) return null;
  const ok = await bcrypt.compare(password, row.passwordHash);
  if (!ok) return null;

  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    role: row.role,
  };
}

export function createSession(admin: AdminUser): AdminSession {
  const db = getDb();
  const sessionId = crypto.randomBytes(32).toString('hex');
  const csrfToken = crypto.randomBytes(24).toString('hex');
  const expiresAt = new Date(
    Date.now() + serverConfig.sessionTtlHours * 3600 * 1000
  ).toISOString();

  db.prepare(`
    INSERT INTO sessions (id, admin_id, csrf_token, expires_at)
    VALUES (?, ?, ?, ?)
  `).run(sessionId, admin.id, csrfToken, expiresAt);

  return { sessionId, csrfToken, admin, expiresAt };
}

export function getSessionById(sessionId: string): AdminSession | null {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT s.id as sessionId, s.csrf_token as csrfToken, s.expires_at as expiresAt,
             a.id as adminId, a.username, a.display_name as displayName, a.role
      FROM sessions s
      JOIN administrators a ON a.id = s.admin_id
      WHERE s.id = ?
    `)
    .get(sessionId) as
    | {
        sessionId: string;
        csrfToken: string;
        expiresAt: string;
        adminId: string;
        username: string;
        displayName: string;
        role: string;
      }
    | undefined;

  if (!row) return null;
  if (new Date(row.expiresAt).getTime() <= Date.now()) {
    db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
    return null;
  }

  return {
    sessionId: row.sessionId,
    csrfToken: row.csrfToken,
    expiresAt: row.expiresAt,
    admin: {
      id: row.adminId,
      username: row.username,
      displayName: row.displayName,
      role: row.role,
    },
  };
}

export function deleteSession(sessionId: string): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE id = ?').run(sessionId);
}
