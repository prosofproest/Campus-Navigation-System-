import { getDb } from '../db/database.ts';

export interface AuditLogEntry {
  id: number;
  adminId: string | null;
  adminUsername: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

export function recordAuditLog(params: {
  adminId?: string | null;
  adminUsername: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
}): void {
  const db = getDb();
  db.prepare(`
    INSERT INTO audit_logs (admin_id, admin_username, action, entity_type, entity_id, details)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    params.adminId ?? null,
    params.adminUsername,
    params.action,
    params.entityType,
    params.entityId ?? null,
    params.details ?? null
  );
}

export function listAuditLogs(limit = 50): AuditLogEntry[] {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT id, admin_id as adminId, admin_username as adminUsername, action,
             entity_type as entityType, entity_id as entityId, details, created_at as createdAt
      FROM audit_logs
      ORDER BY id DESC
      LIMIT ?
    `)
    .all(Math.min(Math.max(limit, 1), 200)) as AuditLogEntry[];
  return rows;
}
