export type VerificationStatus =
  | 'officially_documented'
  | 'osm_sourced'
  | 'physically_verified'
  | 'pending_verification'
  | 'demonstration_only';

export type DataMode = 'real' | 'demo';

export interface FacilityDirectoryItem {
  id: string;
  name: string;
  category: string;
  buildingId: string | null;
  hasCoordinates: boolean;
  verificationStatus: VerificationStatus;
  source: string;
  notes: string;
}

export type AppSection =
  | 'map'
  | 'qr'
  | 'events'
  | 'more'
  | 'search'
  | 'navigate'
  | 'announcements'
  | 'admin';

export type BuildingCategory =
  | 'gate'
  | 'academic'
  | 'admin'
  | 'lab'
  | 'library'
  | 'auditorium'
  | 'dining'
  | 'hostel'
  | 'sports';

export interface Building {
  id: string;
  name: string;
  shortName: string;
  code: string;
  category: BuildingCategory;
  description: string;
  /** Demonstration coordinates (pending physical campus survey) */
  coordinates: {
    lat: number;
    lng: number;
  };
  polygon?: Array<[number, number]>;
  osmId?: string;
  verificationStatus?: VerificationStatus;
  floorsCount: number;
  hasIndoorMap: boolean;
  entryNodeId: string;
  accessibleEntry: boolean;
  openHours: string;
  tags: string[];
  isDemoData: boolean;
}

export type RoomCategory =
  | 'department'
  | 'lab'
  | 'classroom'
  | 'office'
  | 'library'
  | 'auditorium'
  | 'restroom'
  | 'facility';

export interface Room {
  id: string;
  name: string;
  code: string;
  buildingId: string;
  floorId: string;
  floorNumber: number;
  category: RoomCategory;
  department?: string;
  capacity?: number;
  description: string;
  navNodeId: string;
  accessible: boolean;
  /** Demonstration SVG bounding box on the indoor floor plan */
  svgRect: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  verificationStatus?: VerificationStatus;
  isDemoData: boolean;
}

export interface FloorFeature {
  id: string;
  type: 'corridor' | 'stairs' | 'ramp' | 'elevator' | 'entrance' | 'courtyard';
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FloorPlan {
  id: string;
  buildingId: string;
  floorNumber: number;
  label: string;
  viewBox: string;
  outlinePath: string;
  features: FloorFeature[];
  verificationStatus?: VerificationStatus;
  isDemoData: boolean;
}

export type NavNodeType =
  | 'outdoor_path'
  | 'building_entry'
  | 'corridor'
  | 'room'
  | 'stairs'
  | 'ramp'
  | 'elevator'
  | 'qr_anchor';

export interface NavNode {
  id: string;
  label: string;
  type: NavNodeType;
  environment: 'outdoor' | 'indoor';
  buildingId?: string;
  floorId?: string;
  /** Demonstration outdoor coordinates */
  lat?: number;
  lng?: number;
  /** Demonstration indoor SVG coordinates */
  svgX?: number;
  svgY?: number;
  accessible: boolean;
  verificationStatus?: VerificationStatus;
  isDemoData: boolean;
}

export interface NavEdge {
  id: string;
  from: string;
  to: string;
  /** Distance in meters */
  distanceMeters: number;
  accessible: boolean;
  kind: 'walkway' | 'corridor' | 'stairs' | 'ramp' | 'elevator' | 'entrance';
  bidirectional: boolean;
  verificationStatus?: VerificationStatus;
  isDemoData: boolean;
}

export interface NavigationGraph {
  nodes: NavNode[];
  edges: NavEdge[];
  isDemoData: boolean;
}

export interface QRAnchor {
  id: string;
  code: string;
  title: string;
  locationDescription: string;
  environment: 'outdoor' | 'indoor';
  buildingId: string;
  floorId?: string;
  navNodeId: string;
  isDemoData: true;
}

export type EventCategory = 'technical' | 'cultural' | 'academic' | 'sports' | 'workshop';
export type EventStatus = 'upcoming' | 'ongoing' | 'completed';

export interface CampusEvent {
  id: string;
  title: string;
  organizer: string;
  category: EventCategory;
  /** ISO date-time strings for calendar & status computation */
  startISO: string;
  endISO: string;
  dateLabel: string;
  timeLabel: string;
  buildingId: string;
  roomId?: string;
  venueName: string;
  description: string;
  isFeatured?: boolean;
  updatedAt?: string;
  isDemoData: true;
}

export type AnnouncementPriority = 'urgent' | 'important' | 'general';
export type AnnouncementCategory = 'general' | 'academic' | 'event' | 'closure';

export interface Announcement {
  id: string;
  title: string;
  summary: string;
  category: AnnouncementCategory;
  priority: AnnouncementPriority;
  publishedAt: string;
  /** ISO dates for scheduled publication & expiration */
  publishDateISO: string;
  expireDateISO: string;
  buildingId?: string;
  /** Optional navigation graph edge IDs closed while this announcement is active */
  closureEdgeIds?: string[];
  updatedAt?: string;
  isDemoData: true;
}

export interface RouteStep {
  nodeId: string;
  instruction: string;
  distanceMeters: number;
  environment: 'outdoor' | 'indoor';
  buildingId?: string;
  floorId?: string;
  floorLabel?: string;
  kind?: NavEdge['kind'];
  accessible: boolean;
  isFloorTransition?: boolean;
  verificationStatus?: VerificationStatus;
}

export interface RouteResult {
  found: boolean;
  startNodeId: string;
  endNodeId: string;
  accessibleOnly: boolean;
  totalDistanceMeters: number;
  estimatedMinutes: number;
  nodeIds: string[];
  nodes: NavNode[];
  steps: RouteStep[];
  hasUnverifiedSegments?: boolean;
  unverifiedSegmentCount?: number;
  blockedByClosures?: boolean;
  reason?: string;
}

export type PositionSource = 'gps' | 'simulated' | 'qr' | 'manual' | 'default';
export type QRScanMethod = 'camera' | 'deep_link' | 'manual' | 'simulated';

export interface UserPosition {
  navNodeId: string;
  label: string;
  source: PositionSource;
  scanMethod?: QRScanMethod;
  buildingId?: string;
  floorId?: string;
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  updatedAt: string;
}

export interface GpsState {
  enabled: boolean;
  status: 'idle' | 'locating' | 'active' | 'denied' | 'unavailable' | 'error';
  lat?: number;
  lng?: number;
  accuracyMeters?: number;
  nearestNodeId?: string;
  distanceToCampusMeters?: number;
  isOnCampus: boolean;
  lastUpdated?: string;
  errorMessage?: string;
}

export interface RouteClosure {
  id: string;
  label: string;
  edgeIds: string[];
  active: boolean;
}

