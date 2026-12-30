import { Router } from 'express';
import { getDb } from '../db/database.ts';
import { seedDemonstrationData } from '../db/seed.ts';
import { requireAdminAuth } from '../middleware/auth.ts';
import { AppError, requireNonEmptyString } from '../middleware/errorHandler.ts';
import { listAuditLogs, recordAuditLog } from '../services/auditService.ts';
import { getCampusDataset } from '../services/campusService.ts';
import { sseService } from '../services/sseService.ts';
import { haversineMeters } from '../../src/engine/astar.ts';

export const adminRoutes = Router();

adminRoutes.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

adminRoutes.use(requireAdminAuth);

// Buildings CRUD
adminRoutes.post('/buildings', (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body ?? {};
    const name = requireNonEmptyString(b.name, 'Building name');
    const code = requireNonEmptyString(b.code, 'Building code').toUpperCase();
    const id = typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `bldg-${Date.now()}`;
    const shortName = (typeof b.shortName === 'string' && b.shortName.trim()) || name.slice(0, 14);
    const category = typeof b.category === 'string' ? b.category : 'academic';
    const description = typeof b.description === 'string' ? b.description : '';
    const lat = Number(b.coordinates?.lat ?? b.lat ?? 13.0218);
    const lng = Number(b.coordinates?.lng ?? b.lng ?? 74.9625);
    const entryNodeId = typeof b.entryNodeId === 'string' && b.entryNodeId.trim() ? b.entryNodeId.trim() : 'node-plaza-central';
    const openHours = typeof b.openHours === 'string' && b.openHours.trim() ? b.openHours.trim() : '08:30 AM – 05:30 PM';

    db.prepare(`
      INSERT INTO buildings (id, name, short_name, code, category, description, lat, lng, floors_count, has_indoor_map, entry_node_id, accessible_entry, open_hours, tags_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      name,
      shortName,
      code,
      category,
      description,
      lat,
      lng,
      Number(b.floorsCount ?? 1),
      b.hasIndoorMap ? 1 : 0,
      entryNodeId,
      b.accessibleEntry === false ? 0 : 1,
      openHours,
      JSON.stringify(Array.isArray(b.tags) ? b.tags : [category])
    );

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'building',
      entityId: id,
      details: `${name} (${code})`,
    });
    sseService.broadcast('campus_update', { entity: 'building', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.delete('/buildings/:id', (req, res, next) => {
  try {
    const db = getDb();
    const info = db.prepare('DELETE FROM buildings WHERE id = ?').run(req.params.id);
    if (info.changes === 0) throw new AppError(404, 'Building not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'DELETE',
      entityType: 'building',
      entityId: req.params.id,
    });
    sseService.broadcast('campus_update', { entity: 'building', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Floors & Rooms
adminRoutes.post('/floors', (req, res, next) => {
  try {
    const db = getDb();
    const f = req.body ?? {};
    const buildingId = requireNonEmptyString(f.buildingId, 'buildingId');
    const label = requireNonEmptyString(f.label, 'Floor label');
    const id = typeof f.id === 'string' && f.id.trim() ? f.id.trim() : `floor-${Date.now()}`;
    db.prepare(`
      INSERT INTO floors (id, building_id, floor_number, label, view_box, outline_path, features_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      buildingId,
      Number(f.floorNumber ?? 0),
      label,
      typeof f.viewBox === 'string' ? f.viewBox : '0 0 600 360',
      typeof f.outlinePath === 'string' ? f.outlinePath : 'M 30 30 H 570 V 330 H 30 Z',
      JSON.stringify(Array.isArray(f.features) ? f.features : [])
    );
    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'floor',
      entityId: id,
      details: label,
    });
    sseService.broadcast('campus_update', { entity: 'floor', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/rooms', (req, res, next) => {
  try {
    const db = getDb();
    const r = req.body ?? {};
    const name = requireNonEmptyString(r.name, 'Room name');
    const code = requireNonEmptyString(r.code, 'Room code').toUpperCase();
    const buildingId = requireNonEmptyString(r.buildingId, 'buildingId');
    const floorId = requireNonEmptyString(r.floorId, 'floorId');
    const navNodeId = requireNonEmptyString(r.navNodeId, 'navNodeId');
    const id = typeof r.id === 'string' && r.id.trim() ? r.id.trim() : `room-${Date.now()}`;

    db.prepare(`
      INSERT INTO rooms (id, name, code, building_id, floor_id, floor_number, category, department, capacity, description, nav_node_id, accessible, svg_rect_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      name,
      code,
      buildingId,
      floorId,
      Number(r.floorNumber ?? 0),
      typeof r.category === 'string' ? r.category : 'classroom',
      typeof r.department === 'string' ? r.department : null,
      r.capacity ? Number(r.capacity) : null,
      typeof r.description === 'string' ? r.description : '',
      navNodeId,
      r.accessible === false ? 0 : 1,
      JSON.stringify(r.svgRect ?? { x: 60, y: 60, width: 120, height: 80 })
    );

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'room',
      entityId: id,
      details: `${code} · ${name}`,
    });
    sseService.broadcast('campus_update', { entity: 'room', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

// Navigation Nodes & Edges + Closures
adminRoutes.post('/nodes', (req, res, next) => {
  try {
    const db = getDb();
    const n = req.body ?? {};
    const label = requireNonEmptyString(n.label, 'Node label');
    const id = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `node-${Date.now()}`;
    db.prepare(`
      INSERT INTO nav_nodes (id, label, type, environment, building_id, floor_id, lat, lng, svg_x, svg_y, accessible, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      label,
      typeof n.type === 'string' ? n.type : 'outdoor_path',
      n.environment === 'indoor' ? 'indoor' : 'outdoor',
      n.buildingId ?? null,
      n.floorId ?? null,
      n.lat ?? null,
      n.lng ?? null,
      n.svgX ?? null,
      n.svgY ?? null,
      n.accessible === false ? 0 : 1
    );
    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'nav_node',
      entityId: id,
      details: label,
    });
    sseService.broadcast('campus_update', { entity: 'nav_node', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/edges', (req, res, next) => {
  try {
    const db = getDb();
    const e = req.body ?? {};
    const from = requireNonEmptyString(e.from, 'from');
    const to = requireNonEmptyString(e.to, 'to');
    const id = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : `edge-${Date.now()}`;
    db.prepare(`
      INSERT INTO nav_edges (id, from_node_id, to_node_id, distance_meters, accessible, kind, bidirectional, is_closed, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)
    `).run(
      id,
      from,
      to,
      Number(e.distanceMeters ?? 25),
      e.accessible === false ? 0 : 1,
      typeof e.kind === 'string' ? e.kind : 'walkway',
      e.bidirectional === false ? 0 : 1
    );
    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'nav_edge',
      entityId: id,
      details: `${from} -> ${to}`,
    });
    sseService.broadcast('campus_update', { entity: 'nav_edge', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.patch('/edges/:id/closure', (req, res, next) => {
  try {
    const db = getDb();
    const isClosed = Boolean(req.body?.isClosed);
    const info = db
      .prepare('UPDATE nav_edges SET is_closed = ? WHERE id = ?')
      .run(isClosed ? 1 : 0, req.params.id);
    if (info.changes === 0) throw new AppError(404, 'Navigation edge not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: isClosed ? 'CLOSE_EDGE' : 'REOPEN_EDGE',
      entityType: 'nav_edge',
      entityId: req.params.id,
    });
    sseService.broadcast('closures_update', { edgeId: req.params.id, isClosed });
    res.json({ ok: true, edgeId: req.params.id, isClosed });
  } catch (err) {
    next(err);
  }
});

// QR Anchors
adminRoutes.post('/qr-anchors', (req, res, next) => {
  try {
    const db = getDb();
    const q = req.body ?? {};
    const code = requireNonEmptyString(q.code, 'QR code').toUpperCase();
    const title = requireNonEmptyString(q.title, 'Title');
    const buildingId = requireNonEmptyString(q.buildingId, 'buildingId');
    const navNodeId = requireNonEmptyString(q.navNodeId, 'navNodeId');
    const id = typeof q.id === 'string' && q.id.trim() ? q.id.trim() : `qr-${Date.now()}`;

    db.prepare(`
      INSERT INTO qr_anchors (id, code, title, location_description, environment, building_id, floor_id, nav_node_id, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      code,
      title,
      typeof q.locationDescription === 'string' ? q.locationDescription : title,
      q.environment === 'indoor' ? 'indoor' : 'outdoor',
      buildingId,
      q.floorId ?? null,
      navNodeId
    );
    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'qr_anchor',
      entityId: id,
      details: code,
    });
    sseService.broadcast('campus_update', { entity: 'qr_anchor', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

// Events CRUD
adminRoutes.post('/events', (req, res, next) => {
  try {
    const db = getDb();
    const ev = req.body ?? {};
    const title = requireNonEmptyString(ev.title, 'Event title');
    const buildingId = requireNonEmptyString(ev.buildingId, 'buildingId');
    const id = typeof ev.id === 'string' && ev.id.trim() ? ev.id.trim() : `evt-${Date.now()}`;

    db.prepare(`
      INSERT INTO events (id, title, organizer, category, start_iso, end_iso, date_label, time_label, building_id, room_id, venue_name, description, is_featured, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      title,
      typeof ev.organizer === 'string' && ev.organizer.trim() ? ev.organizer.trim() : 'AIET Campus Committee',
      typeof ev.category === 'string' ? ev.category : 'technical',
      requireNonEmptyString(ev.startISO, 'startISO'),
      requireNonEmptyString(ev.endISO, 'endISO'),
      typeof ev.dateLabel === 'string' ? ev.dateLabel : ev.startISO.slice(0, 10),
      typeof ev.timeLabel === 'string' ? ev.timeLabel : '10:00 – 12:00',
      buildingId,
      ev.roomId ?? null,
      typeof ev.venueName === 'string' ? ev.venueName : buildingId,
      typeof ev.description === 'string' ? ev.description : '',
      ev.isFeatured ? 1 : 0
    );

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'event',
      entityId: id,
      details: title,
    });
    sseService.broadcast('events_update', { action: 'create', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.patch('/events/:id', (req, res, next) => {
  try {
    const db = getDb();
    const ev = req.body ?? {};
    const title = requireNonEmptyString(ev.title, 'Event title');
    const buildingId = requireNonEmptyString(ev.buildingId, 'buildingId');

    const info = db
      .prepare(`
        UPDATE events
        SET title = ?, organizer = ?, category = ?, start_iso = ?, end_iso = ?,
            date_label = ?, time_label = ?, building_id = ?, room_id = ?,
            venue_name = ?, description = ?, updated_at = datetime('now')
        WHERE id = ?
      `)
      .run(
        title,
        typeof ev.organizer === 'string' ? ev.organizer : 'AIET Campus Committee',
        typeof ev.category === 'string' ? ev.category : 'technical',
        requireNonEmptyString(ev.startISO, 'startISO'),
        requireNonEmptyString(ev.endISO, 'endISO'),
        typeof ev.dateLabel === 'string' ? ev.dateLabel : '',
        typeof ev.timeLabel === 'string' ? ev.timeLabel : '',
        buildingId,
        ev.roomId ?? null,
        typeof ev.venueName === 'string' ? ev.venueName : '',
        typeof ev.description === 'string' ? ev.description : '',
        req.params.id
      );

    if (info.changes === 0) throw new AppError(404, 'Event not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'UPDATE',
      entityType: 'event',
      entityId: req.params.id,
      details: title,
    });
    sseService.broadcast('events_update', { action: 'update', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.delete('/events/:id', (req, res, next) => {
  try {
    const db = getDb();
    const info = db.prepare('DELETE FROM events WHERE id = ?').run(req.params.id);
    if (info.changes === 0) throw new AppError(404, 'Event not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'DELETE',
      entityType: 'event',
      entityId: req.params.id,
    });
    sseService.broadcast('events_update', { action: 'delete', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Announcements CRUD
adminRoutes.post('/announcements', (req, res, next) => {
  try {
    const db = getDb();
    const a = req.body ?? {};
    const title = requireNonEmptyString(a.title, 'Announcement title');
    const summary = requireNonEmptyString(a.summary, 'Summary');
    const id = typeof a.id === 'string' && a.id.trim() ? a.id.trim() : `ann-${Date.now()}`;

    db.prepare(`
      INSERT INTO announcements (id, title, summary, category, priority, published_at, publish_date_iso, expire_date_iso, building_id, closure_edge_ids_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      id,
      title,
      summary,
      typeof a.category === 'string' ? a.category : 'general',
      typeof a.priority === 'string' ? a.priority : 'general',
      typeof a.publishedAt === 'string' ? a.publishedAt : new Date().toISOString().slice(0, 10),
      requireNonEmptyString(a.publishDateISO, 'publishDateISO'),
      requireNonEmptyString(a.expireDateISO, 'expireDateISO'),
      a.buildingId || null,
      JSON.stringify(Array.isArray(a.closureEdgeIds) ? a.closureEdgeIds : [])
    );

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'CREATE',
      entityType: 'announcement',
      entityId: id,
      details: title,
    });
    sseService.broadcast('announcements_update', { action: 'create', id });
    res.status(201).json({ id, ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.patch('/announcements/:id', (req, res, next) => {
  try {
    const db = getDb();
    const a = req.body ?? {};
    const title = requireNonEmptyString(a.title, 'Announcement title');
    const summary = requireNonEmptyString(a.summary, 'Summary');

    const info = db
      .prepare(`
        UPDATE announcements
        SET title = ?, summary = ?, category = ?, priority = ?, published_at = ?,
            publish_date_iso = ?, expire_date_iso = ?, building_id = ?,
            closure_edge_ids_json = ?, updated_at = datetime('now')
        WHERE id = ?
      `)
      .run(
        title,
        summary,
        typeof a.category === 'string' ? a.category : 'general',
        typeof a.priority === 'string' ? a.priority : 'general',
        typeof a.publishedAt === 'string' ? a.publishedAt : '',
        requireNonEmptyString(a.publishDateISO, 'publishDateISO'),
        requireNonEmptyString(a.expireDateISO, 'expireDateISO'),
        a.buildingId || null,
        JSON.stringify(Array.isArray(a.closureEdgeIds) ? a.closureEdgeIds : []),
        req.params.id
      );

    if (info.changes === 0) throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'UPDATE',
      entityType: 'announcement',
      entityId: req.params.id,
      details: title,
    });
    sseService.broadcast('announcements_update', { action: 'update', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

adminRoutes.delete('/announcements/:id', (req, res, next) => {
  try {
    const db = getDb();
    const info = db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
    if (info.changes === 0) throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'DELETE',
      entityType: 'announcement',
      entityId: req.params.id,
    });
    sseService.broadcast('announcements_update', { action: 'delete', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// Export / Import / Reset / Audit Logs
adminRoutes.get('/export', (_req, res) => {
  res.json(getCampusDataset());
});

adminRoutes.post('/import', (req, res, next) => {
  try {
    const payload = req.body ?? {};
    if (!Array.isArray(payload.buildings) || !Array.isArray(payload.nodes)) {
      throw new AppError(400, 'Invalid campus import JSON: buildings and nodes arrays required.', 'VALIDATION_ERROR');
    }
    const db = getDb();
    const tx = db.transaction(() => {
      db.exec(`
        DELETE FROM announcements;
        DELETE FROM events;
        DELETE FROM qr_anchors;
        DELETE FROM nav_edges;
        DELETE FROM rooms;
        DELETE FROM nav_nodes;
        DELETE FROM floors;
        DELETE FROM buildings;
      `);

      const insBldg = db.prepare(`
        INSERT INTO buildings (id, name, short_name, code, category, description, lat, lng, floors_count, has_indoor_map, entry_node_id, accessible_entry, open_hours, tags_json, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `);
      for (const b of payload.buildings) {
        insBldg.run(
          b.id, b.name, b.shortName, b.code, b.category, b.description ?? '',
          Number(b.coordinates?.lat ?? 13.0218), Number(b.coordinates?.lng ?? 74.9625),
          Number(b.floorsCount ?? 1), b.hasIndoorMap ? 1 : 0, b.entryNodeId,
          b.accessibleEntry === false ? 0 : 1, b.openHours ?? '08:30 AM – 05:00 PM',
          JSON.stringify(b.tags ?? [])
        );
      }

      if (Array.isArray(payload.floors)) {
        const insFloor = db.prepare(`
          INSERT INTO floors (id, building_id, floor_number, label, view_box, outline_path, features_json, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const f of payload.floors) {
          insFloor.run(f.id, f.buildingId, f.floorNumber, f.label, f.viewBox, f.outlinePath, JSON.stringify(f.features ?? []));
        }
      }

      const insNode = db.prepare(`
        INSERT INTO nav_nodes (id, label, type, environment, building_id, floor_id, lat, lng, svg_x, svg_y, accessible, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `);
      for (const n of payload.nodes) {
        insNode.run(n.id, n.label, n.type, n.environment, n.buildingId ?? null, n.floorId ?? null, n.lat ?? null, n.lng ?? null, n.svgX ?? null, n.svgY ?? null, n.accessible ? 1 : 0);
      }

      if (Array.isArray(payload.rooms)) {
        const insRoom = db.prepare(`
          INSERT INTO rooms (id, name, code, building_id, floor_id, floor_number, category, department, capacity, description, nav_node_id, accessible, svg_rect_json, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const r of payload.rooms) {
          insRoom.run(r.id, r.name, r.code, r.buildingId, r.floorId, r.floorNumber, r.category, r.department ?? null, r.capacity ?? null, r.description ?? '', r.navNodeId, r.accessible ? 1 : 0, JSON.stringify(r.svgRect));
        }
      }

      if (Array.isArray(payload.edges)) {
        const insEdge = db.prepare(`
          INSERT INTO nav_edges (id, from_node_id, to_node_id, distance_meters, accessible, kind, bidirectional, is_closed, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const e of payload.edges) {
          insEdge.run(e.id, e.from, e.to, e.distanceMeters, e.accessible ? 1 : 0, e.kind, e.bidirectional ? 1 : 0, e.isClosed ? 1 : 0);
        }
      }

      if (Array.isArray(payload.qrAnchors)) {
        const insQr = db.prepare(`
          INSERT INTO qr_anchors (id, code, title, location_description, environment, building_id, floor_id, nav_node_id, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const q of payload.qrAnchors) {
          insQr.run(q.id, q.code, q.title, q.locationDescription ?? q.title, q.environment, q.buildingId, q.floorId ?? null, q.navNodeId);
        }
      }

      if (Array.isArray(payload.events)) {
        const insEvt = db.prepare(`
          INSERT INTO events (id, title, organizer, category, start_iso, end_iso, date_label, time_label, building_id, room_id, venue_name, description, is_featured, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const ev of payload.events) {
          insEvt.run(ev.id, ev.title, ev.organizer, ev.category, ev.startISO, ev.endISO, ev.dateLabel, ev.timeLabel, ev.buildingId, ev.roomId ?? null, ev.venueName, ev.description ?? '', ev.isFeatured ? 1 : 0);
        }
      }

      if (Array.isArray(payload.announcements)) {
        const insAnn = db.prepare(`
          INSERT INTO announcements (id, title, summary, category, priority, published_at, publish_date_iso, expire_date_iso, building_id, closure_edge_ids_json, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
        `);
        for (const a of payload.announcements) {
          insAnn.run(a.id, a.title, a.summary, a.category, a.priority, a.publishedAt, a.publishDateISO, a.expireDateISO, a.buildingId ?? null, JSON.stringify(a.closureEdgeIds ?? []));
        }
      }
    });
    tx();

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'IMPORT',
      entityType: 'campus_dataset',
      details: `Imported ${payload.buildings.length} buildings`,
    });
    sseService.broadcast('campus_update', { imported: true });
    res.json({ ok: true, dataset: getCampusDataset() });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/reset-demo', (req, res) => {
  const db = getDb();
  seedDemonstrationData(db, true);
  const admin = req.adminSession!.admin;
  recordAuditLog({
    adminId: admin.id,
    adminUsername: admin.username,
    action: 'RESET_DEMO',
    entityType: 'campus_dataset',
  });
  sseService.broadcast('campus_update', { reset: true });
  res.json({ ok: true, dataset: getCampusDataset() });
});

adminRoutes.get('/audit-logs', (req, res) => {
  const limit = Number(req.query.limit ?? 50);
  res.json({ logs: listAuditLogs(limit) });
});

// ============================================================
// FIELD CAMPUS SURVEY ENDPOINTS (Protected by requireAdminAuth)
// ============================================================

adminRoutes.post('/survey/building-entrance', (req, res, next) => {
  try {
    const db = getDb();
    const b = req.body ?? {};
    const name = requireNonEmptyString(b.name, 'Building name');
    const code = requireNonEmptyString(b.code, 'Building code').toUpperCase();
    const lat = Number(b.lat);
    const lng = Number(b.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      throw new AppError(400, 'Valid latitude and longitude are required.', 'VALIDATION_ERROR');
    }

    const verificationStatus =
      b.verificationStatus === 'physically_verified'
        ? 'physically_verified'
        : 'pending_verification';
    const accessible = Boolean(b.accessible);
    const buildingId =
      typeof b.buildingId === 'string' && b.buildingId.trim()
        ? b.buildingId.trim()
        : `survey-bldg-${Date.now()}`;
    const entryNodeId = `survey-node-${Date.now()}`;
    const shortName =
      typeof b.shortName === 'string' && b.shortName.trim()
        ? b.shortName.trim()
        : name.slice(0, 16);
    const category = typeof b.category === 'string' ? b.category : 'academic';
    const description =
      typeof b.description === 'string' && b.description.trim()
        ? b.description.trim()
        : `Field-surveyed entrance for ${name}.`;
    const accuracyMeters = b.accuracyMeters !== undefined ? Number(b.accuracyMeters) : null;

    const tx = db.transaction(() => {
      const existing = db
        .prepare('SELECT id FROM buildings WHERE id = ?')
        .get(buildingId) as { id: string } | undefined;

      if (existing) {
        db.prepare(`
          UPDATE buildings
          SET name = ?, short_name = ?, lat = ?, lng = ?, entry_node_id = ?,
              accessible_entry = ?, verification_status = ?, updated_at = datetime('now')
          WHERE id = ?
        `).run(
          name,
          shortName,
          lat,
          lng,
          entryNodeId,
          accessible ? 1 : 0,
          verificationStatus,
          buildingId
        );
      } else {
        db.prepare(`
          INSERT INTO buildings (id, name, short_name, code, category, description, lat, lng, floors_count, has_indoor_map, entry_node_id, accessible_entry, open_hours, tags_json, verification_status, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, 0)
        `).run(
          buildingId,
          name,
          shortName,
          code,
          category,
          description,
          lat,
          lng,
          Number(b.floorsCount ?? 1),
          entryNodeId,
          accessible ? 1 : 0,
          typeof b.openHours === 'string' && b.openHours.trim()
            ? b.openHours.trim()
            : '09:00 AM – 05:00 PM',
          JSON.stringify([category, 'surveyed']),
          verificationStatus
        );
      }

      db.prepare(`
        INSERT INTO nav_nodes (id, label, type, environment, building_id, lat, lng, accessible, verification_status, is_demo_data)
        VALUES (?, ?, 'building_entry', 'outdoor', ?, ?, ?, ?, ?, 0)
      `).run(
        entryNodeId,
        `${name} Entrance`,
        buildingId,
        lat,
        lng,
        accessible ? 1 : 0,
        verificationStatus
      );
    });
    tx();

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'SURVEY_BUILDING_ENTRANCE',
      entityType: 'building',
      entityId: buildingId,
      details: `${name} @ ${lat.toFixed(6)},${lng.toFixed(6)} (±${accuracyMeters ?? '?'}m, ${verificationStatus})`,
    });
    sseService.broadcast('campus_update', { entity: 'survey_building', id: buildingId });
    res.status(201).json({ ok: true, buildingId, entryNodeId });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/survey/pathway', (req, res, next) => {
  try {
    const db = getDb();
    const p = req.body ?? {};
    const verificationStatus =
      p.verificationStatus === 'physically_verified'
        ? 'physically_verified'
        : 'pending_verification';
    const accessible = Boolean(p.accessible);
    const kind = typeof p.kind === 'string' ? p.kind : 'walkway';
    const createdNodeIds: string[] = [];
    const createdEdgeIds: string[] = [];

    const tx = db.transaction(() => {
      // Mode A: Connect two existing node IDs
      if (typeof p.fromNodeId === 'string' && typeof p.toNodeId === 'string' && p.fromNodeId && p.toNodeId) {
        const fromNode = db
          .prepare('SELECT id, lat, lng FROM nav_nodes WHERE id = ?')
          .get(p.fromNodeId) as { id: string; lat: number | null; lng: number | null } | undefined;
        const toNode = db
          .prepare('SELECT id, lat, lng FROM nav_nodes WHERE id = ?')
          .get(p.toNodeId) as { id: string; lat: number | null; lng: number | null } | undefined;

        const computedDist =
          fromNode?.lat != null && fromNode?.lng != null && toNode?.lat != null && toNode?.lng != null
            ? Math.max(1, Math.round(haversineMeters(fromNode.lat, fromNode.lng, toNode.lat, toNode.lng)))
            : Math.max(1, Number(p.distanceMeters ?? 25));

        const edgeId = `survey-edge-${Date.now()}`;
        db.prepare(`
          INSERT INTO nav_edges (id, from_node_id, to_node_id, distance_meters, accessible, kind, bidirectional, is_closed, verification_status, is_demo_data)
          VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, 0)
        `).run(edgeId, p.fromNodeId, p.toNodeId, computedDist, accessible ? 1 : 0, kind, verificationStatus);
        createdEdgeIds.push(edgeId);
        return;
      }

      // Mode B: Multi-point GPS walking path or map-drawn waypoints
      const waypoints = Array.isArray(p.waypoints)
        ? (p.waypoints as Array<{ lat: number; lng: number }>)
        : [];
      if (waypoints.length < 2) {
        throw new AppError(
          400,
          'Provide either fromNodeId/toNodeId or at least 2 GPS/map waypoints.',
          'VALIDATION_ERROR'
        );
      }

      const insNode = db.prepare(`
        INSERT INTO nav_nodes (id, label, type, environment, lat, lng, accessible, verification_status, is_demo_data)
        VALUES (?, ?, 'outdoor_path', 'outdoor', ?, ?, ?, ?, 0)
      `);
      const insEdge = db.prepare(`
        INSERT INTO nav_edges (id, from_node_id, to_node_id, distance_meters, accessible, kind, bidirectional, is_closed, verification_status, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, 1, 0, ?, 0)
      `);

      const stamp = Date.now();
      const labelPrefix =
        typeof p.label === 'string' && p.label.trim() ? p.label.trim() : 'Surveyed Path';

      for (let i = 0; i < waypoints.length; i++) {
        const pt = waypoints[i];
        const nodeId = `survey-wp-${stamp}-${i}`;
        insNode.run(
          nodeId,
          `${labelPrefix} Pt ${i + 1}`,
          Number(pt.lat),
          Number(pt.lng),
          accessible ? 1 : 0,
          verificationStatus
        );
        createdNodeIds.push(nodeId);

        if (i > 0) {
          const prev = waypoints[i - 1];
          const dist = Math.max(
            1,
            Math.round(haversineMeters(Number(prev.lat), Number(prev.lng), Number(pt.lat), Number(pt.lng)))
          );
          const edgeId = `survey-edge-${stamp}-${i}`;
          insEdge.run(
            edgeId,
            createdNodeIds[i - 1],
            nodeId,
            dist,
            accessible ? 1 : 0,
            kind,
            verificationStatus
          );
          createdEdgeIds.push(edgeId);
        }
      }
    });
    tx();

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'SURVEY_PATHWAY',
      entityType: 'nav_edge',
      entityId: createdEdgeIds[0] ?? null,
      details: `${createdEdgeIds.length} edge(s), ${createdNodeIds.length} node(s), status=${verificationStatus}`,
    });
    sseService.broadcast('campus_update', { entity: 'survey_pathway' });
    res.status(201).json({ ok: true, createdNodeIds, createdEdgeIds });
  } catch (err) {
    next(err);
  }
});

adminRoutes.post('/survey/room', (req, res, next) => {
  try {
    const db = getDb();
    const r = req.body ?? {};
    const buildingId = requireNonEmptyString(r.buildingId, 'buildingId');
    const name = requireNonEmptyString(r.name, 'Room name');
    const code = requireNonEmptyString(r.code, 'Room code').toUpperCase();
    const floorNumber = Number(r.floorNumber ?? 0);
    const floorLabel =
      typeof r.floorLabel === 'string' && r.floorLabel.trim()
        ? r.floorLabel.trim()
        : floorNumber === 0
          ? 'Ground Floor'
          : `Floor ${floorNumber}`;
    const verificationStatus =
      r.verificationStatus === 'physically_verified'
        ? 'physically_verified'
        : 'pending_verification';
    const accessible = Boolean(r.accessible);

    const floorId = `survey-floor-${buildingId}-${floorNumber}`;
    const navNodeId = `survey-room-node-${Date.now()}`;
    const roomId = `survey-room-${Date.now()}`;

    const tx = db.transaction(() => {
      const existingFloor = db
        .prepare('SELECT id FROM floors WHERE building_id = ? AND floor_number = ?')
        .get(buildingId, floorNumber) as { id: string } | undefined;

      const resolvedFloorId = existingFloor?.id ?? floorId;
      if (!existingFloor) {
        db.prepare(`
          INSERT INTO floors (id, building_id, floor_number, label, view_box, outline_path, features_json, verification_status, is_demo_data)
          VALUES (?, ?, ?, ?, '0 0 600 360', 'M 30 30 H 570 V 330 H 30 Z', '[]', ?, 0)
        `).run(resolvedFloorId, buildingId, floorNumber, floorLabel, verificationStatus);
      }

      db.prepare(`
        INSERT INTO nav_nodes (id, label, type, environment, building_id, floor_id, svg_x, svg_y, accessible, verification_status, is_demo_data)
        VALUES (?, ?, 'room', 'indoor', ?, ?, 300, 180, ?, ?, 0)
      `).run(navNodeId, `${name} (${code})`, buildingId, resolvedFloorId, accessible ? 1 : 0, verificationStatus);

      db.prepare(`
        INSERT INTO rooms (id, name, code, building_id, floor_id, floor_number, category, department, description, nav_node_id, accessible, svg_rect_json, verification_status, is_demo_data)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
      `).run(
        roomId,
        name,
        code,
        buildingId,
        resolvedFloorId,
        floorNumber,
        typeof r.category === 'string' ? r.category : 'classroom',
        typeof r.department === 'string' ? r.department : null,
        typeof r.description === 'string' ? r.description : `Surveyed room ${code}`,
        navNodeId,
        accessible ? 1 : 0,
        JSON.stringify({ x: 80, y: 80, width: 150, height: 85 }),
        verificationStatus
      );

      db.prepare('UPDATE buildings SET has_indoor_map = 1 WHERE id = ?').run(buildingId);
    });
    tx();

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'SURVEY_ROOM',
      entityType: 'room',
      entityId: roomId,
      details: `${code} · ${name} (${floorLabel}, ${verificationStatus})`,
    });
    sseService.broadcast('campus_update', { entity: 'survey_room', id: roomId });
    res.status(201).json({ ok: true, roomId, floorId, navNodeId });
  } catch (err) {
    next(err);
  }
});

adminRoutes.patch('/survey/verify', (req, res, next) => {
  try {
    const db = getDb();
    const { entityType, id, verificationStatus, accessible } = req.body ?? {};
    const targetId = requireNonEmptyString(id, 'id');
    const status =
      verificationStatus === 'physically_verified'
        ? 'physically_verified'
        : 'pending_verification';

    const tableMap: Record<string, string> = {
      building: 'buildings',
      node: 'nav_nodes',
      edge: 'nav_edges',
      room: 'rooms',
    };
    const table = tableMap[String(entityType)];
    if (!table) {
      throw new AppError(400, 'Invalid entityType for verification.', 'VALIDATION_ERROR');
    }

    const info = db
      .prepare(`UPDATE ${table} SET verification_status = ? WHERE id = ?`)
      .run(status, targetId);
    if (info.changes === 0) throw new AppError(404, 'Entity not found.', 'NOT_FOUND');

    if (accessible !== undefined && (table === 'nav_edges' || table === 'nav_nodes' || table === 'rooms')) {
      db.prepare(`UPDATE ${table} SET accessible = ? WHERE id = ?`).run(
        accessible ? 1 : 0,
        targetId
      );
    }

    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'VERIFY_SURVEY',
      entityType: String(entityType),
      entityId: targetId,
      details: `status=${status}`,
    });
    sseService.broadcast('campus_update', { entity: entityType, id: targetId });
    res.json({ ok: true, id: targetId, verificationStatus: status });
  } catch (err) {
    next(err);
  }
});

adminRoutes.delete('/edges/:id', (req, res, next) => {
  try {
    const db = getDb();
    const info = db.prepare('DELETE FROM nav_edges WHERE id = ?').run(req.params.id);
    if (info.changes === 0) throw new AppError(404, 'Edge not found.', 'NOT_FOUND');
    const admin = req.adminSession!.admin;
    recordAuditLog({
      adminId: admin.id,
      adminUsername: admin.username,
      action: 'DELETE',
      entityType: 'nav_edge',
      entityId: req.params.id,
    });
    sseService.broadcast('campus_update', { entity: 'nav_edge', id: req.params.id });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
