import { serverConfig } from '../config.ts';
import { getDb } from '../db/database.ts';
import type {
  Announcement,
  Building,
  CampusEvent,
  FloorPlan,
  NavEdge,
  NavNode,
  QRAnchor,
  Room,
} from '../../src/types/campus.ts';

export interface CampusDataset {
  buildings: Building[];
  floors: FloorPlan[];
  rooms: Room[];
  nodes: NavNode[];
  edges: Array<NavEdge & { isClosed?: boolean }>;
  qrAnchors: QRAnchor[];
  events: CampusEvent[];
  announcements: Announcement[];
  closedEdgeIds: string[];
  publicBaseUrl?: string;
  updatedAt: string;
}

export function getCampusDataset(): CampusDataset {
  const db = getDb();

  const buildings = (
    db.prepare('SELECT * FROM buildings ORDER BY name ASC').all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    shortName: String(r.short_name),
    code: String(r.code),
    category: r.category as Building['category'],
    description: String(r.description),
    coordinates: { lat: Number(r.lat), lng: Number(r.lng) },
    polygon: r.polygon_json ? (JSON.parse(String(r.polygon_json)) as Array<[number, number]>) : undefined,
    osmId: r.osm_id ? String(r.osm_id) : undefined,
    verificationStatus: (r.verification_status ? String(r.verification_status) : 'demonstration_only') as Building['verificationStatus'],
    floorsCount: Number(r.floors_count),
    hasIndoorMap: Boolean(r.has_indoor_map),
    entryNodeId: String(r.entry_node_id),
    accessibleEntry: Boolean(r.accessible_entry),
    openHours: String(r.open_hours),
    tags: JSON.parse(String(r.tags_json || '[]')) as string[],
    isDemoData: Boolean(r.is_demo_data),
  }));

  const floors = (
    db.prepare('SELECT * FROM floors ORDER BY building_id, floor_number ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    buildingId: String(r.building_id),
    floorNumber: Number(r.floor_number),
    label: String(r.label),
    viewBox: String(r.view_box),
    outlinePath: String(r.outline_path),
    features: JSON.parse(String(r.features_json || '[]')) as FloorPlan['features'],
    isDemoData: Boolean(r.is_demo_data),
  }));

  const rooms = (
    db.prepare('SELECT * FROM rooms ORDER BY building_id, code ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    code: String(r.code),
    buildingId: String(r.building_id),
    floorId: String(r.floor_id),
    floorNumber: Number(r.floor_number),
    category: r.category as Room['category'],
    department: r.department ? String(r.department) : undefined,
    capacity: r.capacity !== null && r.capacity !== undefined ? Number(r.capacity) : undefined,
    description: String(r.description),
    navNodeId: String(r.nav_node_id),
    accessible: Boolean(r.accessible),
    svgRect: JSON.parse(String(r.svg_rect_json)) as Room['svgRect'],
    isDemoData: Boolean(r.is_demo_data),
  }));

  const nodes = (
    db.prepare('SELECT * FROM nav_nodes ORDER BY id ASC').all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    label: String(r.label),
    type: r.type as NavNode['type'],
    environment: r.environment as NavNode['environment'],
    buildingId: r.building_id ? String(r.building_id) : undefined,
    floorId: r.floor_id ? String(r.floor_id) : undefined,
    lat: r.lat !== null && r.lat !== undefined ? Number(r.lat) : undefined,
    lng: r.lng !== null && r.lng !== undefined ? Number(r.lng) : undefined,
    svgX: r.svg_x !== null && r.svg_x !== undefined ? Number(r.svg_x) : undefined,
    svgY: r.svg_y !== null && r.svg_y !== undefined ? Number(r.svg_y) : undefined,
    accessible: Boolean(r.accessible),
    verificationStatus: (r.verification_status ? String(r.verification_status) : 'demonstration_only') as NavNode['verificationStatus'],
    isDemoData: Boolean(r.is_demo_data),
  }));

  const edges = (
    db.prepare('SELECT * FROM nav_edges ORDER BY id ASC').all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    from: String(r.from_node_id),
    to: String(r.to_node_id),
    distanceMeters: Number(r.distance_meters),
    accessible: Boolean(r.accessible),
    kind: r.kind as NavEdge['kind'],
    bidirectional: Boolean(r.bidirectional),
    isClosed: Boolean(r.is_closed),
    verificationStatus: (r.verification_status ? String(r.verification_status) : 'demonstration_only') as NavEdge['verificationStatus'],
    isDemoData: Boolean(r.is_demo_data),
  }));

  const qrAnchors = (
    db.prepare('SELECT * FROM qr_anchors ORDER BY id ASC').all() as Array<Record<string, unknown>>
  ).map((r) => ({
    id: String(r.id),
    code: String(r.code),
    title: String(r.title),
    locationDescription: String(r.location_description),
    environment: r.environment as QRAnchor['environment'],
    buildingId: String(r.building_id),
    floorId: r.floor_id ? String(r.floor_id) : undefined,
    navNodeId: String(r.nav_node_id),
    isDemoData: true as const,
  }));

  const events = (
    db.prepare('SELECT * FROM events ORDER BY start_iso ASC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    organizer: String(r.organizer),
    category: r.category as CampusEvent['category'],
    startISO: String(r.start_iso),
    endISO: String(r.end_iso),
    dateLabel: String(r.date_label),
    timeLabel: String(r.time_label),
    buildingId: String(r.building_id),
    roomId: r.room_id ? String(r.room_id) : undefined,
    venueName: String(r.venue_name),
    description: String(r.description),
    isFeatured: Boolean(r.is_featured),
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    isDemoData: true as const,
  }));

  const announcements = (
    db.prepare('SELECT * FROM announcements ORDER BY publish_date_iso DESC').all() as Array<
      Record<string, unknown>
    >
  ).map((r) => ({
    id: String(r.id),
    title: String(r.title),
    summary: String(r.summary),
    category: r.category as Announcement['category'],
    priority: r.priority as Announcement['priority'],
    publishedAt: String(r.published_at),
    publishDateISO: String(r.publish_date_iso),
    expireDateISO: String(r.expire_date_iso),
    buildingId: r.building_id ? String(r.building_id) : undefined,
    closureEdgeIds: JSON.parse(String(r.closure_edge_ids_json || '[]')) as string[],
    updatedAt: r.updated_at ? String(r.updated_at) : undefined,
    isDemoData: true as const,
  }));

  const closedEdgeIds = edges.filter((e) => e.isClosed).map((e) => e.id);

  return {
    buildings,
    floors,
    rooms,
    nodes,
    edges,
    qrAnchors,
    events,
    announcements,
    closedEdgeIds,
    publicBaseUrl: serverConfig.publicBaseUrl || undefined,
    updatedAt: new Date().toISOString(),
  };
}
