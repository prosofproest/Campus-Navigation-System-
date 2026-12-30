import fs from 'node:fs';
import path from 'node:path';
import type Database from 'better-sqlite3';
import type {
  Announcement,
  Building,
  CampusEvent,
  FloorPlan,
  NavigationGraph,
  QRAnchor,
  Room,
} from '../../src/types/campus.ts';

function readJson<T>(relPath: string): T {
  const fullPath = path.resolve(process.cwd(), 'src', 'data', relPath);
  return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
}

export function seedDemonstrationData(db: Database.Database, force = false): boolean {
  const existing = db
    .prepare('SELECT COUNT(*) as count FROM buildings')
    .get() as { count: number };

  if (existing.count > 0 && !force) {
    return false;
  }

  const buildings = readJson<Building[]>('buildings.json');
  const floors = readJson<FloorPlan[]>('floors.json');
  const rooms = readJson<Room[]>('rooms.json');
  const graph = readJson<NavigationGraph>('navigationGraph.json');
  const qrAnchors = readJson<QRAnchor[]>('qrAnchors.json');
  const events = readJson<CampusEvent[]>('events.json');
  const announcements = readJson<Announcement[]>('announcements.json');

  const tx = db.transaction(() => {
    if (force) {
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
    }

    const insBldg = db.prepare(`
      INSERT INTO buildings (id, name, short_name, code, category, description, lat, lng, floors_count, has_indoor_map, entry_node_id, accessible_entry, open_hours, tags_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const b of buildings) {
      insBldg.run(
        b.id,
        b.name,
        b.shortName,
        b.code,
        b.category,
        b.description,
        b.coordinates.lat,
        b.coordinates.lng,
        b.floorsCount,
        b.hasIndoorMap ? 1 : 0,
        b.entryNodeId,
        b.accessibleEntry ? 1 : 0,
        b.openHours,
        JSON.stringify(b.tags ?? [])
      );
    }

    const insFloor = db.prepare(`
      INSERT INTO floors (id, building_id, floor_number, label, view_box, outline_path, features_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const f of floors) {
      insFloor.run(
        f.id,
        f.buildingId,
        f.floorNumber,
        f.label,
        f.viewBox,
        f.outlinePath,
        JSON.stringify(f.features ?? [])
      );
    }

    const insNode = db.prepare(`
      INSERT INTO nav_nodes (id, label, type, environment, building_id, floor_id, lat, lng, svg_x, svg_y, accessible, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const n of graph.nodes) {
      insNode.run(
        n.id,
        n.label,
        n.type,
        n.environment,
        n.buildingId ?? null,
        n.floorId ?? null,
        n.lat ?? null,
        n.lng ?? null,
        n.svgX ?? null,
        n.svgY ?? null,
        n.accessible ? 1 : 0
      );
    }

    const insRoom = db.prepare(`
      INSERT INTO rooms (id, name, code, building_id, floor_id, floor_number, category, department, capacity, description, nav_node_id, accessible, svg_rect_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const r of rooms) {
      insRoom.run(
        r.id,
        r.name,
        r.code,
        r.buildingId,
        r.floorId,
        r.floorNumber,
        r.category,
        r.department ?? null,
        r.capacity ?? null,
        r.description,
        r.navNodeId,
        r.accessible ? 1 : 0,
        JSON.stringify(r.svgRect)
      );
    }

    const insEdge = db.prepare(`
      INSERT INTO nav_edges (id, from_node_id, to_node_id, distance_meters, accessible, kind, bidirectional, is_closed, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0, 1)
    `);
    for (const e of graph.edges) {
      insEdge.run(
        e.id,
        e.from,
        e.to,
        e.distanceMeters,
        e.accessible ? 1 : 0,
        e.kind,
        e.bidirectional ? 1 : 0
      );
    }

    const insQr = db.prepare(`
      INSERT INTO qr_anchors (id, code, title, location_description, environment, building_id, floor_id, nav_node_id, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const q of qrAnchors) {
      insQr.run(
        q.id,
        q.code,
        q.title,
        q.locationDescription,
        q.environment,
        q.buildingId,
        q.floorId ?? null,
        q.navNodeId
      );
    }

    const insEvt = db.prepare(`
      INSERT INTO events (id, title, organizer, category, start_iso, end_iso, date_label, time_label, building_id, room_id, venue_name, description, is_featured, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const ev of events) {
      insEvt.run(
        ev.id,
        ev.title,
        ev.organizer,
        ev.category,
        ev.startISO,
        ev.endISO,
        ev.dateLabel,
        ev.timeLabel,
        ev.buildingId,
        ev.roomId ?? null,
        ev.venueName,
        ev.description,
        ev.isFeatured ? 1 : 0
      );
    }

    const insAnn = db.prepare(`
      INSERT INTO announcements (id, title, summary, category, priority, published_at, publish_date_iso, expire_date_iso, building_id, closure_edge_ids_json, is_demo_data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `);
    for (const a of announcements) {
      insAnn.run(
        a.id,
        a.title,
        a.summary,
        a.category,
        a.priority,
        a.publishedAt,
        a.publishDateISO,
        a.expireDateISO,
        a.buildingId ?? null,
        JSON.stringify(a.closureEdgeIds ?? [])
      );
    }
  });

  tx();
  return true;
}
