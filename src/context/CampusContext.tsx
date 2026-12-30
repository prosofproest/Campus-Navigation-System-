import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import buildingsSeed from '../data/buildings.json';
import floorsSeed from '../data/floors.json';
import roomsSeed from '../data/rooms.json';
import graphSeed from '../data/navigationGraph.json';
import realBuildingsSeed from '../data/realBuildings.json';
import realGraphSeed from '../data/realNavigationGraph.json';
import facilityDirectorySeed from '../data/facilityDirectory.json';
import qrAnchorsSeed from '../data/qrAnchors.json';
import eventsSeed from '../data/events.json';
import announcementsSeed from '../data/announcements.json';
import { DEMO_DATA_META } from '../data/demoMeta';
import {
  distanceToRouteMeters,
  findNearestOutdoorNode,
  findRoute,
  haversineMeters,
} from '../engine/astar';
import { DEFAULT_PUBLIC_BASE_URL, normalizeBaseUrl, parseQRPayload } from '../utils/qr';
import { isAnnouncementActive } from '../utils/ics';
import { Capacitor } from '@capacitor/core';
import {
  apiClient,
  DEFAULT_CAPACITOR_LAN_BACKEND,
  DEFAULT_CAPACITOR_USB_BACKEND,
  getBackendBaseUrl,
  setBackendBaseUrl,
  type AdminUserInfo,
} from '../utils/apiClient';
import {
  loadCampusSnapshotFromIndexedDB,
  saveCampusSnapshotToIndexedDB,
  type CachedCampusDataset,
} from '../utils/offlineCache';
import type {
  Announcement,
  AppSection,
  Building,
  CampusEvent,
  DataMode,
  FacilityDirectoryItem,
  FloorPlan,
  GpsState,
  NavigationGraph,
  PositionSource,
  QRAnchor,
  QRScanMethod,
  Room,
  RouteClosure,
  RouteResult,
  UserPosition,
} from '../types/campus';

type ThemeMode = 'light' | 'dark';
type MapMode = 'outdoor' | 'indoor';
export type SimSpeed = 1 | 2 | 4;

interface SimulationState {
  playing: boolean;
  speed: SimSpeed;
  nodeIndex: number;
}

interface CampusContextValue {
  dataMode: DataMode;
  setDataMode: (mode: DataMode) => void;
  facilityDirectory: FacilityDirectoryItem[];
  theme: ThemeMode;
  toggleTheme: () => void;
  activeSection: AppSection;
  setActiveSection: (section: AppSection) => void;
  mapMode: MapMode;
  setMapMode: (mode: MapMode) => void;
  buildings: Building[];
  floors: FloorPlan[];
  rooms: Room[];
  graph: NavigationGraph;
  qrAnchors: QRAnchor[];
  events: CampusEvent[];
  announcements: Announcement[];
  selectedBuildingId: string | null;
  selectedRoomId: string | null;
  activeFloorId: string | null;
  selectBuilding: (buildingId: string | null, openIndoor?: boolean) => void;
  selectRoom: (roomId: string) => void;
  setActiveFloorId: (floorId: string | null) => void;
  userPosition: UserPosition;
  setUserPositionFromNode: (navNodeId: string, source: PositionSource) => void;
  activateQRCode: (
    code: string,
    scanMethod?: QRScanMethod
  ) => {
    ok: boolean;
    message: string;
    anchor?: QRAnchor;
    nodeId?: string;
    buildingName?: string;
    floorLabel?: string;
    scanMethod: QRScanMethod;
  };
  publicBaseUrl: string;
  setPublicBaseUrl: (url: string) => void;
  gpsState: GpsState;
  startGpsTracking: () => void;
  stopGpsTracking: () => void;
  useGpsAsStart: () => void;
  destinationNodeId: string | null;
  setDestinationNodeId: (nodeId: string | null) => void;
  accessibleOnly: boolean;
  setAccessibleOnly: (val: boolean) => void;
  closures: RouteClosure[];
  toggleClosure: (closureId: string) => void;
  activeRoute: RouteResult | null;
  isNavigating: boolean;
  activeStepIndex: number;
  setStepIndex: (idx: number) => void;
  startNavigation: () => void;
  exitNavigation: () => void;
  recenterTrigger: number;
  triggerRecenter: () => void;
  zoomTrigger: { id: number; delta: number };
  triggerZoom: (delta: number) => void;
  simState: SimulationState;
  startSimulation: () => void;
  pauseSimulation: () => void;
  restartSimulation: () => void;
  setSimSpeed: (speed: SimSpeed) => void;
  navigateToBuilding: (buildingId: string) => void;
  navigateToRoom: (roomId: string) => void;
  clearRoute: () => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  isOnline: boolean;
  backendConnected: boolean;
  sseStatus: 'connected' | 'reconnecting' | 'offline';
  lastSyncedAt: string | null;
  adminUser: AdminUserInfo | null;
  loginAdmin: (username: string, password: string) => Promise<void>;
  logoutAdmin: () => Promise<void>;
  refreshCampusFromServer: () => Promise<void>;
  toggleServerEdgeClosure: (edgeId: string, isClosed: boolean) => Promise<void>;
  importCampusData: (payload: unknown) => Promise<void>;
  addDemoEvent: (evt: Omit<CampusEvent, 'id' | 'isDemoData'>) => Promise<void>;
  updateDemoEvent: (
    id: string,
    updates: Partial<Omit<CampusEvent, 'id' | 'isDemoData'>>
  ) => Promise<void>;
  deleteDemoEvent: (id: string) => Promise<void>;
  addDemoAnnouncement: (ann: Omit<Announcement, 'id' | 'isDemoData'>) => Promise<void>;
  updateDemoAnnouncement: (
    id: string,
    updates: Partial<Omit<Announcement, 'id' | 'isDemoData'>>
  ) => Promise<void>;
  deleteDemoAnnouncement: (id: string) => Promise<void>;
  addDemoBuilding: (bldg: {
    name: string;
    shortName: string;
    code: string;
    category: Building['category'];
    description: string;
    openHours: string;
  }) => Promise<void>;
  deleteBuildingById: (id: string) => Promise<void>;
  resetDemoData: () => Promise<void>;
  surveyPickMode: 'none' | 'mark_entrance' | 'draw_pathway';
  setSurveyPickMode: (mode: 'none' | 'mark_entrance' | 'draw_pathway') => void;
  surveyPickedCoords: { lat: number; lng: number } | null;
  setSurveyPickedCoords: (pt: { lat: number; lng: number } | null) => void;
  surveyWaypoints: Array<{ lat: number; lng: number }>;
  addSurveyWaypoint: (pt: { lat: number; lng: number }) => void;
  clearSurveyWaypoints: () => void;
  isRecordingWalkPath: boolean;
  startWalkRecording: () => void;
  stopWalkRecording: () => void;
}

const STORAGE_KEYS = {
  theme: 'aiet-nav-theme',
  events: 'aiet-nav-demo-events-v2',
  announcements: 'aiet-nav-demo-announcements-v2',
  buildings: 'aiet-nav-demo-buildings',
  publicBaseUrl: 'aiet-nav-public-url',
};

const INITIAL_CLOSURES: RouteClosure[] = [
  {
    id: 'closure-promenade',
    label: 'South Promenade Maintenance (e1)',
    edgeIds: ['e1'],
    active: false,
  },
  {
    id: 'closure-cse-stairs',
    label: 'CSE Central Stairs Closed (e-cse-up-stairs)',
    edgeIds: ['e-cse-up-stairs'],
    active: false,
  },
];

const CampusContext = createContext<CampusContextValue | null>(null);

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export const CampusProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'light' || saved === 'dark') return saved;
    return 'light';
  });

  const [dataMode, setDataModeState] = useState<DataMode>('real');
  const [activeSection, setActiveSection] = useState<AppSection>('map');
  const [mapMode, setMapMode] = useState<MapMode>('outdoor');

  const [buildings, setBuildings] = useState<Building[]>(buildingsSeed as Building[]);
  const [floors, setFloors] = useState<FloorPlan[]>(floorsSeed as FloorPlan[]);
  const [rooms, setRooms] = useState<Room[]>(roomsSeed as Room[]);
  const [graph, setGraph] = useState<NavigationGraph>(graphSeed as NavigationGraph);
  const [facilityDirectory] = useState<FacilityDirectoryItem[]>(
    facilityDirectorySeed as FacilityDirectoryItem[]
  );
  const [qrAnchors, setQrAnchors] = useState<QRAnchor[]>(qrAnchorsSeed as QRAnchor[]);
  const [events, setEvents] = useState<CampusEvent[]>(eventsSeed as CampusEvent[]);
  const [announcements, setAnnouncements] = useState<Announcement[]>(
    announcementsSeed as Announcement[]
  );
  const [serverClosedEdgeIds, setServerClosedEdgeIds] = useState<string[]>([]);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [backendConnected, setBackendConnected] = useState<boolean>(false);
  const [sseStatus, setSseStatus] = useState<'connected' | 'reconnecting' | 'offline'>('offline');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [adminUser, setAdminUser] = useState<AdminUserInfo | null>(null);
  const [surveyPickMode, setSurveyPickMode] = useState<'none' | 'mark_entrance' | 'draw_pathway'>(
    'none'
  );
  const [surveyPickedCoords, setSurveyPickedCoords] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [surveyWaypoints, setSurveyWaypoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [isRecordingWalkPath, setIsRecordingWalkPath] = useState<boolean>(false);

  const [selectedBuildingId, setSelectedBuildingId] = useState<string | null>('osm-aiet-main-block');
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [activeFloorId, setActiveFloorId] = useState<string | null>(null);

  const [userPosition, setUserPosition] = useState<UserPosition>({
    navNodeId: 'real-node-nh169-entry',
    label: 'Campus Gate Walkway',
    source: 'default',
    lat: 13.02367,
    lng: 74.96671,
    updatedAt: 'Initial',
  });
  const userPositionRef = useRef<UserPosition>(userPosition);
  useEffect(() => {
    userPositionRef.current = userPosition;
  }, [userPosition]);

  const [gpsState, setGpsState] = useState<GpsState>({
    enabled: false,
    status: 'idle',
    isOnCampus: false,
  });
  const watchIdRef = useRef<number | null>(null);

  const [destinationNodeId, setDestinationNodeId] = useState<string | null>(null);
  const [accessibleOnly, setAccessibleOnly] = useState<boolean>(false);
  const [closures, setClosures] = useState<RouteClosure[]>(INITIAL_CLOSURES);

  const [isNavigating, setIsNavigating] = useState<boolean>(false);
  const [activeStepIndex, setActiveStepIndex] = useState<number>(0);
  const [recenterTrigger, setRecenterTrigger] = useState<number>(0);
  const [zoomTrigger, setZoomTrigger] = useState<{ id: number; delta: number }>({
    id: 0,
    delta: 0,
  });

  const [simState, setSimState] = useState<SimulationState>({
    playing: false,
    speed: 1,
    nodeIndex: 0,
  });

  const [publicBaseUrl, setPublicBaseUrlState] = useState<string>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.publicBaseUrl);
    if (saved) return normalizeBaseUrl(saved);
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      return window.location.origin;
    }
    return DEFAULT_PUBLIC_BASE_URL;
  });

  const setPublicBaseUrl = useCallback((url: string) => {
    const normalized = normalizeBaseUrl(url);
    setPublicBaseUrlState(normalized);
    localStorage.setItem(STORAGE_KEYS.publicBaseUrl, normalized);
  }, []);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.events, JSON.stringify(events));
  }, [events]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.announcements, JSON.stringify(announcements));
  }, [announcements]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.buildings, JSON.stringify(buildings));
  }, [buildings]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3400);
  }, []);

  const applyDataset = useCallback((dataset: CachedCampusDataset) => {
    setBuildings(dataset.buildings);
    setFloors(dataset.floors);
    setRooms(dataset.rooms);
    setGraph({
      nodes: dataset.nodes,
      edges: dataset.edges,
      isDemoData: true,
    });
    setQrAnchors(dataset.qrAnchors);
    setEvents(dataset.events);
    setAnnouncements(dataset.announcements);
    setServerClosedEdgeIds(dataset.closedEdgeIds ?? []);
    if (dataset.publicBaseUrl) {
      setPublicBaseUrlState(normalizeBaseUrl(dataset.publicBaseUrl));
    } else if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      setPublicBaseUrlState(window.location.origin);
    }
    setLastSyncedAt(dataset.updatedAt || new Date().toISOString());
  }, []);

  const refreshCampusFromServer = useCallback(async () => {
    try {
      const dataset = await apiClient.fetchCampus();
      applyDataset(dataset);
      setBackendConnected(true);
      await saveCampusSnapshotToIndexedDB(dataset);
    } catch {
      if (Capacitor.isNativePlatform()) {
        const current = getBackendBaseUrl();
        const fallback =
          current === DEFAULT_CAPACITOR_USB_BACKEND
            ? DEFAULT_CAPACITOR_LAN_BACKEND
            : DEFAULT_CAPACITOR_USB_BACKEND;
        try {
          const probe = await fetch(`${fallback}/api/v1/health`);
          if (probe.ok) {
            setBackendBaseUrl(fallback);
            const dataset = await apiClient.fetchCampus();
            applyDataset(dataset);
            setBackendConnected(true);
            await saveCampusSnapshotToIndexedDB(dataset);
            return;
          }
        } catch {
          // Fallback also unreachable; remain offline
        }
      }
      setBackendConnected(false);
    }
  }, [applyDataset]);

  // Initial load: IndexedDB offline cache first, then live SQLite backend + admin session
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await loadCampusSnapshotFromIndexedDB();
      if (cached && !cancelled) {
        applyDataset(cached);
      }
      if (typeof navigator !== 'undefined' && navigator.onLine) {
        await refreshCampusFromServer();
        try {
          const sess = await apiClient.getSession();
          if (!cancelled && sess.authenticated && sess.admin) {
            setAdminUser(sess.admin);
          }
        } catch {
          // Session check optional when offline
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyDataset, refreshCampusFromServer]);

  // Browser online/offline listeners
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      refreshCampusFromServer();
    };
    const handleOffline = () => {
      setIsOnline(false);
      setBackendConnected(false);
      setSseStatus('offline');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [refreshCampusFromServer]);

  // Real-time Server-Sent Events (SSE) synchronization with automatic reconnect
  useEffect(() => {
    if (!isOnline) {
      setSseStatus('offline');
      return;
    }

    const es = new EventSource(`${getBackendBaseUrl()}/api/v1/stream`, {
      withCredentials: true,
    });
    const handleSync = () => {
      refreshCampusFromServer();
    };

    es.addEventListener('connected', () => {
      setSseStatus('connected');
      setBackendConnected(true);
      void refreshCampusFromServer();
    });
    es.addEventListener('campus_update', handleSync);
    es.addEventListener('events_update', handleSync);
    es.addEventListener('announcements_update', handleSync);
    es.addEventListener('closures_update', handleSync);
    es.onerror = () => {
      setSseStatus('reconnecting');
      setBackendConnected(false);
    };

    return () => {
      es.close();
    };
  }, [isOnline, refreshCampusFromServer]);

  // Automatic periodic reconnection when online but backend was temporarily unreachable
  useEffect(() => {
    if (!isOnline || backendConnected) return;
    const timer = window.setInterval(() => {
      void refreshCampusFromServer();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [isOnline, backendConnected, refreshCampusFromServer]);

  const toggleTheme = () => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));

  const floorLabels = useMemo(() => {
    const map: Record<string, string> = {};
    for (const fl of floors) {
      map[fl.id] = fl.label;
    }
    return map;
  }, [floors]);

  const blockedEdgeIds = useMemo(() => {
    const manualEdges = closures.filter((c) => c.active).flatMap((c) => c.edgeIds);
    const announcementEdges = announcements
      .filter((a) => a.category === 'closure' && isAnnouncementActive(a) && a.closureEdgeIds?.length)
      .flatMap((a) => a.closureEdgeIds ?? []);
    return Array.from(new Set([...manualEdges, ...announcementEdges, ...serverClosedEdgeIds]));
  }, [closures, announcements, serverClosedEdgeIds]);

  const activeBuildings = useMemo(() => {
    if (dataMode === 'demo') return buildings.filter((b) => b.isDemoData !== false);
    const map = new Map<string, Building>();
    for (const b of realBuildingsSeed as Building[]) map.set(b.id, b);
    for (const b of buildings) {
      if (b.isDemoData === false) map.set(b.id, b);
    }
    return Array.from(map.values());
  }, [dataMode, buildings]);

  const activeFloors = useMemo(() => {
    if (dataMode === 'demo') return floors.filter((f) => f.isDemoData !== false);
    return floors.filter((f) => f.isDemoData === false);
  }, [dataMode, floors]);

  const activeRooms = useMemo(() => {
    if (dataMode === 'demo') return rooms.filter((r) => r.isDemoData !== false);
    return rooms.filter((r) => r.isDemoData === false);
  }, [dataMode, rooms]);

  const activeGraph = useMemo<NavigationGraph>(() => {
    if (dataMode === 'demo') {
      return {
        nodes: graph.nodes.filter((n) => n.isDemoData !== false),
        edges: graph.edges.filter((e) => e.isDemoData !== false),
        isDemoData: true,
      };
    }
    const base = realGraphSeed as NavigationGraph;
    const nodeMap = new Map(base.nodes.map((n) => [n.id, n]));
    const edgeMap = new Map(base.edges.map((e) => [e.id, e]));
    for (const n of graph.nodes) {
      if (n.isDemoData === false) nodeMap.set(n.id, n);
    }
    for (const e of graph.edges) {
      if (e.isDemoData === false) edgeMap.set(e.id, e);
    }
    return {
      nodes: Array.from(nodeMap.values()),
      edges: Array.from(edgeMap.values()),
      isDemoData: false,
    };
  }, [dataMode, graph]);

  const setDataMode = useCallback(
    (mode: DataMode) => {
      setDataModeState(mode);
      setDestinationNodeId(null);
      setIsNavigating(false);
      setSimState((prev) => ({ ...prev, playing: false, nodeIndex: 0 }));
      setMapMode('outdoor');
      if (mode === 'real') {
        setSelectedBuildingId('osm-aiet-main-block');
        setSelectedRoomId(null);
        setActiveFloorId(null);
        setUserPosition({
          navNodeId: 'real-node-nh169-entry',
          label: 'Campus Gate Walkway',
          source: 'default',
          lat: 13.02367,
          lng: 74.96671,
          updatedAt: nowTimeLabel(),
        });
        showToast('Switched to Real Campus GIS (OpenStreetMap)');
      } else {
        setSelectedBuildingId('bldg-cse');
        setSelectedRoomId(null);
        setActiveFloorId('floor-cse-g');
        setUserPosition({
          navNodeId: 'node-main-gate',
          label: 'Main Gate',
          source: 'default',
          buildingId: 'bldg-main-gate',
          lat: 13.0204,
          lng: 74.9612,
          updatedAt: nowTimeLabel(),
        });
        showToast('Switched to Demo Simulation Mode');
      }
    },
    [showToast]
  );

  const activeRoute = useMemo<RouteResult | null>(() => {
    if (!destinationNodeId) return null;
    return findRoute(activeGraph, userPosition.navNodeId, destinationNodeId, {
      accessibleOnly,
      blockedEdgeIds,
      floorLabels,
    });
  }, [activeGraph, userPosition.navNodeId, destinationNodeId, accessibleOnly, blockedEdgeIds, floorLabels]);

  const selectBuilding = useCallback(
    (buildingId: string | null, openIndoor = false) => {
      setSelectedBuildingId(buildingId);
      setSelectedRoomId(null);
      if (!buildingId) return;

      const bldgFloors = floors.filter((f) => f.buildingId === buildingId);
      if (bldgFloors.length > 0) {
        setActiveFloorId(bldgFloors[0].id);
        if (openIndoor) {
          setMapMode('indoor');
        }
      } else {
        setActiveFloorId(null);
        if (openIndoor) {
          setMapMode('outdoor');
        }
      }
    },
    [floors]
  );

  const selectRoom = useCallback(
    (roomId: string) => {
      const room = rooms.find((r) => r.id === roomId);
      if (!room) return;
      setSelectedBuildingId(room.buildingId);
      setSelectedRoomId(room.id);
      setActiveFloorId(room.floorId);
      setMapMode('indoor');
      setActiveSection('map');
    },
    [rooms]
  );

  const setUserPositionFromNode = useCallback(
    (navNodeId: string, source: PositionSource) => {
      const node = activeGraph.nodes.find((n) => n.id === navNodeId);
      if (!node) return;
      setUserPosition({
        navNodeId: node.id,
        label: node.label,
        source,
        buildingId: node.buildingId,
        floorId: node.floorId,
        lat: node.lat,
        lng: node.lng,
        updatedAt: nowTimeLabel(),
      });
      if (node.environment === 'indoor' && node.buildingId && node.floorId) {
        setSelectedBuildingId(node.buildingId);
        setActiveFloorId(node.floorId);
      }
      if (source !== 'simulated') {
        showToast(`Start updated: ${node.label}`);
      }
    },
    [activeGraph.nodes, showToast]
  );

  const activateQRCode = useCallback(
    (rawInput: string, scanMethod: QRScanMethod = 'manual') => {
      const parsed = parseQRPayload(rawInput);
      if (parsed.kind === 'empty') {
        return {
          ok: false,
          message: 'Empty QR payload. Scan a campus QR anchor or enter a valid code.',
          scanMethod,
        };
      }

      const matchedAnchor =
        parsed.kind === 'anchor_code'
          ? qrAnchors.find(
              (q) =>
                q.code.toUpperCase() === parsed.value &&
                activeGraph.nodes.some((n) => n.id === q.navNodeId)
            )
          : qrAnchors.find(
              (q) =>
                q.navNodeId === parsed.value &&
                activeGraph.nodes.some((n) => n.id === q.navNodeId)
            );

      const targetNodeId = matchedAnchor?.navNodeId ?? (parsed.kind === 'node' ? parsed.value : '');
      const targetNode = activeGraph.nodes.find((n) => n.id === targetNodeId);

      if (!targetNode) {
        const isDemoOnlyAnchor =
          parsed.kind === 'anchor_code'
            ? qrAnchors.some((q) => q.code.toUpperCase() === parsed.value)
            : graph.nodes.some((n) => n.id === parsed.value);
        return {
          ok: false,
          message:
            dataMode === 'real' && isDemoOnlyAnchor
              ? 'This is a Demo Mode QR anchor. Switch to Demo Mode in More to simulate it.'
              : `Unrecognized QR location "${rawInput}". Scan a valid campus QR code.`,
          scanMethod,
        };
      }

      const buildingId = matchedAnchor?.buildingId ?? targetNode.buildingId;
      const floorId = matchedAnchor?.floorId ?? targetNode.floorId;
      const buildingName =
        activeBuildings.find((b) => b.id === buildingId)?.name ?? targetNode.label;
      const floorLabel = floorId ? floorLabels[floorId] : undefined;
      const displayLabel = matchedAnchor?.title ?? targetNode.label;
      const isSimulated = scanMethod === 'simulated';

      setUserPosition({
        navNodeId: targetNode.id,
        label: isSimulated ? `Sim QR · ${displayLabel}` : displayLabel,
        source: isSimulated ? 'simulated' : 'qr',
        scanMethod,
        buildingId,
        floorId,
        lat: targetNode.lat,
        lng: targetNode.lng,
        updatedAt: nowTimeLabel(),
      });

      if (buildingId) {
        setSelectedBuildingId(buildingId);
      }
      if (floorId) {
        setActiveFloorId(floorId);
        setMapMode('indoor');
      } else {
        setMapMode('outdoor');
      }

      const prefix =
        scanMethod === 'camera'
          ? 'Camera QR Scanned'
          : scanMethod === 'deep_link'
            ? 'QR Deep Link'
            : scanMethod === 'simulated'
              ? 'Simulated QR Anchor'
              : 'QR Positioned';
      showToast(`${prefix}: ${displayLabel}`);

      return {
        ok: true,
        message: `${prefix}: ${displayLabel}`,
        anchor: matchedAnchor,
        nodeId: targetNode.id,
        buildingName,
        floorLabel,
        scanMethod,
      };
    },
    [dataMode, qrAnchors, activeGraph.nodes, activeBuildings, graph.nodes, floorLabels, showToast]
  );

  // Auto-recognize ?start=NODE_ID deep links when opened from phone camera app
  const deepLinkCheckedRef = useRef(false);
  useEffect(() => {
    if (deepLinkCheckedRef.current) return;
    deepLinkCheckedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const startParam = params.get('start');
    if (!startParam) return;

    const res = activateQRCode(`?start=${startParam}`, 'deep_link');
    if (!res.ok) {
      showToast(`Unknown QR start "${startParam}" — using default Main Gate`);
    }
  }, [activateQRCode, showToast]);

  // Real-time Geolocation API tracking
  const stopGpsTracking = useCallback(() => {
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setGpsState((prev) => ({
      ...prev,
      enabled: false,
      status: 'idle',
    }));
  }, []);

  const startGpsTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setGpsState({
        enabled: false,
        status: 'unavailable',
        isOnCampus: false,
        errorMessage: 'Geolocation API is not supported by this browser.',
      });
      showToast('Geolocation not supported in this browser.');
      return;
    }

    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }

    setGpsState((prev) => ({
      ...prev,
      enabled: true,
      status: 'locating',
      errorMessage: undefined,
    }));

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude: lat, longitude: lng, accuracy } = pos.coords;
        const centerLat = dataMode === 'real' ? 13.02361 : DEMO_DATA_META.demoCampusCenter.lat;
        const centerLng = dataMode === 'real' ? 74.96763 : DEMO_DATA_META.demoCampusCenter.lng;
        const distToCenter = Math.round(haversineMeters(lat, lng, centerLat, centerLng));
        const nearest = findNearestOutdoorNode(activeGraph, lat, lng, accessibleOnly);
        const isOnCampus = distToCenter <= 1200;

        setGpsState({
          enabled: true,
          status: 'active',
          lat,
          lng,
          accuracyMeters: Math.round(accuracy),
          nearestNodeId: nearest?.node.id,
          distanceToCampusMeters: distToCenter,
          isOnCampus,
          lastUpdated: nowTimeLabel(),
        });

        const currentSource = userPositionRef.current.source;
        if (isOnCampus && nearest?.node && (currentSource === 'default' || currentSource === 'gps')) {
          setUserPosition({
            navNodeId: nearest.node.id,
            label: `GPS · ${nearest.node.label}`,
            source: 'gps',
            buildingId: nearest.node.buildingId,
            floorId: nearest.node.floorId,
            lat,
            lng,
            accuracyMeters: Math.round(accuracy),
            updatedAt: nowTimeLabel(),
          });
        }
      },
      (err) => {
        const denied = err.code === err.PERMISSION_DENIED;
        if (!denied && err.code === err.TIMEOUT) {
          navigator.geolocation.getCurrentPosition(
            (pos) => {
              const { latitude: lat, longitude: lng, accuracy } = pos.coords;
              const centerLat = dataMode === 'real' ? 13.02361 : DEMO_DATA_META.demoCampusCenter.lat;
              const centerLng = dataMode === 'real' ? 74.96763 : DEMO_DATA_META.demoCampusCenter.lng;
              const distToCenter = Math.round(haversineMeters(lat, lng, centerLat, centerLng));
              const nearest = findNearestOutdoorNode(activeGraph, lat, lng, accessibleOnly);
              const isOnCampus = distToCenter <= 1200;
              setGpsState({
                enabled: true,
                status: 'active',
                lat,
                lng,
                accuracyMeters: Math.round(accuracy),
                nearestNodeId: nearest?.node.id,
                distanceToCampusMeters: distToCenter,
                isOnCampus,
                lastUpdated: nowTimeLabel(),
              });
            },
            () => {
              setGpsState({
                enabled: false,
                status: 'error',
                isOnCampus: false,
                errorMessage: err.message || 'Unable to retrieve GPS fix.',
              });
            },
            { enableHighAccuracy: false, maximumAge: 60000, timeout: 8000 }
          );
          return;
        }
        setGpsState({
          enabled: false,
          status: denied ? 'denied' : 'error',
          isOnCampus: false,
          errorMessage: denied
            ? 'Location permission denied. Enable GPS or use Demo Simulation.'
            : err.message || 'Unable to retrieve GPS fix.',
        });
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 10000,
      }
    );
  }, [activeGraph, dataMode, accessibleOnly, showToast]);

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.permissions?.query) {
      navigator.permissions
        .query({ name: 'geolocation' as PermissionName })
        .then((status) => {
          if (status.state === 'granted') {
            startGpsTracking();
          }
        })
        .catch(() => undefined);
    }
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
    };
  }, [startGpsTracking]);

  // Off-route deviation detection & automatic recalculation when real GPS is active
  useEffect(() => {
    if (
      !gpsState.enabled ||
      gpsState.status !== 'active' ||
      !gpsState.isOnCampus ||
      gpsState.lat === undefined ||
      gpsState.lng === undefined ||
      !gpsState.nearestNodeId ||
      simState.playing ||
      !activeRoute?.found
    ) {
      return;
    }

    const deviation = distanceToRouteMeters(activeRoute, gpsState.lat, gpsState.lng);
    if (deviation > 25 && gpsState.nearestNodeId !== userPosition.navNodeId) {
      const snappedNode = activeGraph.nodes.find((n) => n.id === gpsState.nearestNodeId);
      if (snappedNode) {
        setUserPosition({
          navNodeId: snappedNode.id,
          label: `GPS · ${snappedNode.label}`,
          source: 'gps',
          buildingId: snappedNode.buildingId,
          floorId: snappedNode.floorId,
          lat: gpsState.lat,
          lng: gpsState.lng,
          accuracyMeters: gpsState.accuracyMeters,
          updatedAt: nowTimeLabel(),
        });
        showToast(`Off-route (${Math.round(deviation)} m) — recalculating`);
      }
    }
  }, [gpsState, simState.playing, activeRoute, userPosition.navNodeId, graph.nodes, showToast]);

  const useGpsAsStart = useCallback(() => {
    if (gpsState.status !== 'active' || !gpsState.nearestNodeId) {
      showToast('Waiting for active GPS fix…');
      return;
    }
    const snappedNode = graph.nodes.find((n) => n.id === gpsState.nearestNodeId);
    if (!snappedNode) return;
    setUserPosition({
      navNodeId: snappedNode.id,
      label: gpsState.isOnCampus
        ? `GPS · ${snappedNode.label}`
        : `GPS Snapped (${snappedNode.label})`,
      source: 'gps',
      buildingId: snappedNode.buildingId,
      floorId: snappedNode.floorId,
      lat: gpsState.lat,
      lng: gpsState.lng,
      accuracyMeters: gpsState.accuracyMeters,
      updatedAt: nowTimeLabel(),
    });
    showToast(`Start set to GPS (${snappedNode.label})`);
  }, [gpsState, graph.nodes, showToast]);

  const syncViewToStep = useCallback(
    (stepIdx: number) => {
      if (!activeRoute?.found) return;
      const clamped = Math.max(0, Math.min(stepIdx, activeRoute.steps.length - 1));
      setActiveStepIndex(clamped);
      const step = activeRoute.steps[clamped];
      if (!step) return;
      if (step.environment === 'indoor' && step.buildingId && step.floorId) {
        setSelectedBuildingId(step.buildingId);
        setActiveFloorId(step.floorId);
        setMapMode('indoor');
      } else {
        setMapMode('outdoor');
      }
    },
    [activeRoute]
  );

  const setStepIndex = useCallback(
    (idx: number) => {
      syncViewToStep(idx);
    },
    [syncViewToStep]
  );

  const startNavigation = useCallback(() => {
    if (!activeRoute?.found) return;
    setIsNavigating(true);
    syncViewToStep(0);
    setRecenterTrigger((n) => n + 1);
  }, [activeRoute, syncViewToStep]);

  const exitNavigation = useCallback(() => {
    setIsNavigating(false);
    setSimState((prev) => ({ ...prev, playing: false }));
  }, []);

  const triggerRecenter = useCallback(() => {
    setRecenterTrigger((n) => n + 1);
  }, []);

  const triggerZoom = useCallback((delta: number) => {
    setZoomTrigger((prev) => ({ id: prev.id + 1, delta }));
  }, []);

  // Route movement simulator
  const startSimulation = useCallback(() => {
    if (!activeRoute?.found) return;
    setIsNavigating(true);
    setSimState((prev) => ({
      ...prev,
      playing: true,
      nodeIndex: prev.nodeIndex >= activeRoute.nodes.length - 1 ? 0 : prev.nodeIndex,
    }));
  }, [activeRoute]);

  const pauseSimulation = useCallback(() => {
    setSimState((prev) => ({ ...prev, playing: false }));
  }, []);

  const restartSimulation = useCallback(() => {
    if (!activeRoute?.found) return;
    const firstNode = activeRoute.nodes[0];
    setSimState((prev) => ({ ...prev, playing: true, nodeIndex: 0 }));
    if (firstNode) {
      setUserPosition({
        navNodeId: firstNode.id,
        label: `Sim · ${firstNode.label}`,
        source: 'simulated',
        buildingId: firstNode.buildingId,
        floorId: firstNode.floorId,
        lat: firstNode.lat,
        lng: firstNode.lng,
        updatedAt: nowTimeLabel(),
      });
      syncViewToStep(0);
    }
  }, [activeRoute, syncViewToStep]);

  const setSimSpeed = useCallback((speed: SimSpeed) => {
    setSimState((prev) => ({ ...prev, speed }));
  }, []);

  // Advance simulated position along route nodes
  const simRouteNodesRef = useRef(activeRoute?.nodes ?? []);
  useEffect(() => {
    if (!simState.playing) {
      simRouteNodesRef.current = activeRoute?.nodes ?? [];
    }
  }, [activeRoute, simState.playing]);

  useEffect(() => {
    if (!simState.playing) return;
    const nodes = simRouteNodesRef.current;
    if (nodes.length === 0) {
      setSimState((prev) => ({ ...prev, playing: false }));
      return;
    }

    const intervalMs = Math.round(1800 / simState.speed);
    const timer = window.setInterval(() => {
      setSimState((prev) => {
        const nextIdx = prev.nodeIndex + 1;
        if (nextIdx >= nodes.length) {
          showToast('Demo simulation arrived at destination');
          return { ...prev, playing: false };
        }
        const node = nodes[nextIdx];
        setUserPosition({
          navNodeId: node.id,
          label: `Sim · ${node.label}`,
          source: 'simulated',
          buildingId: node.buildingId,
          floorId: node.floorId,
          lat: node.lat,
          lng: node.lng,
          updatedAt: nowTimeLabel(),
        });
        setActiveStepIndex(nextIdx);
        if (node.environment === 'indoor' && node.buildingId && node.floorId) {
          setSelectedBuildingId(node.buildingId);
          setActiveFloorId(node.floorId);
          setMapMode('indoor');
        } else {
          setMapMode('outdoor');
        }
        return { ...prev, nodeIndex: nextIdx };
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [simState.playing, simState.speed, showToast]);

  const toggleClosure = useCallback((closureId: string) => {
    setClosures((prev) =>
      prev.map((c) => (c.id === closureId ? { ...c, active: !c.active } : c))
    );
  }, []);

  const ensureDemoOriginIfReal = () => {
    setDataModeState('demo');
    if (userPosition.navNodeId.startsWith('real-')) {
      setUserPosition({
        navNodeId: 'node-main-gate',
        label: 'Main Gate',
        source: 'default',
        buildingId: 'bldg-main-gate',
        lat: 13.0204,
        lng: 74.9612,
        updatedAt: nowTimeLabel(),
      });
    }
  };

  const navigateToBuilding = (buildingId: string) => {
    const activeBldg = activeBuildings.find((b) => b.id === buildingId);
    if (activeBldg) {
      setSelectedBuildingId(activeBldg.id);
      setSelectedRoomId(null);
      setDestinationNodeId(activeBldg.entryNodeId);
      setMapMode('outdoor');
      setActiveSection('map');
      return;
    }
    const demoBldg = buildings.find((b) => b.id === buildingId);
    if (!demoBldg) {
      showToast('Venue not found in active campus dataset.');
      return;
    }
    ensureDemoOriginIfReal();
    setSelectedBuildingId(demoBldg.id);
    setSelectedRoomId(null);
    setDestinationNodeId(demoBldg.entryNodeId);
    setMapMode('outdoor');
    setActiveSection('map');
    showToast(`Switched to Demo Mode for ${demoBldg.name}`);
  };

  const navigateToRoom = (roomId: string) => {
    const activeRoom = activeRooms.find((r) => r.id === roomId);
    if (activeRoom) {
      setSelectedBuildingId(activeRoom.buildingId);
      setSelectedRoomId(activeRoom.id);
      setActiveFloorId(activeRoom.floorId);
      setDestinationNodeId(activeRoom.navNodeId);
      setActiveSection('map');
      return;
    }
    const demoRoom = rooms.find((r) => r.id === roomId);
    if (!demoRoom) {
      showToast('Room not found in active campus dataset.');
      return;
    }
    ensureDemoOriginIfReal();
    setSelectedBuildingId(demoRoom.buildingId);
    setSelectedRoomId(demoRoom.id);
    setActiveFloorId(demoRoom.floorId);
    setDestinationNodeId(demoRoom.navNodeId);
    setMapMode('outdoor');
    setActiveSection('map');
    showToast(`Switched to Demo Mode for ${demoRoom.name}`);
  };

  const clearRoute = () => {
    setDestinationNodeId(null);
    setIsNavigating(false);
    setSimState((prev) => ({ ...prev, playing: false, nodeIndex: 0 }));
  };

  const ensureAdminOnline = (): boolean => {
    if (!isOnline || !backendConnected) {
      showToast('Offline: administrative writes are disabled until reconnected.');
      return false;
    }
    if (!adminUser) {
      showToast('Please sign in as an administrator.');
      return false;
    }
    return true;
  };

  const loginAdmin = async (username: string, password: string) => {
    if (!isOnline) {
      throw new Error('Cannot sign in while offline.');
    }
    const res = await apiClient.login(username, password);
    setAdminUser(res.admin);
    setBackendConnected(true);
    showToast(`Signed in as ${res.admin.displayName}`);
  };

  const logoutAdmin = async () => {
    try {
      await apiClient.logout();
    } catch {
      // Clear local session state even if network dropped
    }
    setAdminUser(null);
    showToast('Signed out of Admin Dashboard.');
  };

  const toggleServerEdgeClosure = async (edgeId: string, isClosed: boolean) => {
    if (!ensureAdminOnline()) return;
    await apiClient.setEdgeClosure(edgeId, isClosed);
    await refreshCampusFromServer();
    showToast(isClosed ? `Closed route edge ${edgeId}` : `Reopened route edge ${edgeId}`);
  };

  const importCampusData = async (payload: unknown) => {
    if (!ensureAdminOnline()) return;
    const res = await apiClient.importCampus(payload);
    applyDataset(res.dataset);
    await saveCampusSnapshotToIndexedDB(res.dataset);
    showToast('Imported campus dataset to SQLite.');
  };

  const addDemoEvent = async (evt: Omit<CampusEvent, 'id' | 'isDemoData'>) => {
    if (!ensureAdminOnline()) return;
    await apiClient.createEvent(evt as unknown as Record<string, unknown>);
    await refreshCampusFromServer();
    showToast(`Added event: ${evt.title}`);
  };

  const updateDemoEvent = async (
    id: string,
    updates: Partial<Omit<CampusEvent, 'id' | 'isDemoData'>>
  ) => {
    if (!ensureAdminOnline()) return;
    await apiClient.updateEvent(id, updates as unknown as Record<string, unknown>);
    await refreshCampusFromServer();
    showToast('Updated event.');
  };

  const deleteDemoEvent = async (id: string) => {
    if (!ensureAdminOnline()) return;
    await apiClient.deleteEvent(id);
    await refreshCampusFromServer();
    showToast('Deleted event.');
  };

  const addDemoAnnouncement = async (ann: Omit<Announcement, 'id' | 'isDemoData'>) => {
    if (!ensureAdminOnline()) return;
    await apiClient.createAnnouncement(ann as unknown as Record<string, unknown>);
    await refreshCampusFromServer();
    showToast(`Published notice: ${ann.title}`);
  };

  const updateDemoAnnouncement = async (
    id: string,
    updates: Partial<Omit<Announcement, 'id' | 'isDemoData'>>
  ) => {
    if (!ensureAdminOnline()) return;
    await apiClient.updateAnnouncement(id, updates as unknown as Record<string, unknown>);
    await refreshCampusFromServer();
    showToast('Updated notice.');
  };

  const deleteDemoAnnouncement = async (id: string) => {
    if (!ensureAdminOnline()) return;
    await apiClient.deleteAnnouncement(id);
    await refreshCampusFromServer();
    showToast('Deleted notice.');
  };

  const addDemoBuilding = async (bldg: {
    name: string;
    shortName: string;
    code: string;
    category: Building['category'];
    description: string;
    openHours: string;
  }) => {
    if (!ensureAdminOnline()) return;
    const offsetLat = 13.0218 + (Math.random() - 0.5) * 0.0014;
    const offsetLng = 74.9625 + (Math.random() - 0.5) * 0.0014;
    await apiClient.createBuilding({
      ...bldg,
      coordinates: { lat: Number(offsetLat.toFixed(5)), lng: Number(offsetLng.toFixed(5)) },
      entryNodeId: 'node-plaza-central',
    });
    await refreshCampusFromServer();
    showToast(`Added building: ${bldg.name}`);
  };

  const deleteBuildingById = async (id: string) => {
    if (!ensureAdminOnline()) return;
    await apiClient.deleteBuilding(id);
    await refreshCampusFromServer();
    showToast('Deleted building.');
  };

  const resetDemoData = async () => {
    if (!ensureAdminOnline()) return;
    const res = await apiClient.resetDemo();
    applyDataset(res.dataset);
    await saveCampusSnapshotToIndexedDB(res.dataset);
    setClosures(INITIAL_CLOSURES);
    showToast('Database restored to demonstration defaults.');
  };

  const addSurveyWaypoint = useCallback((pt: { lat: number; lng: number }) => {
    setSurveyWaypoints((prev) => [...prev, pt]);
  }, []);

  const clearSurveyWaypoints = useCallback(() => {
    setSurveyWaypoints([]);
  }, []);

  const startWalkRecording = useCallback(() => {
    setSurveyWaypoints([]);
    setIsRecordingWalkPath(true);
    if (!gpsState.enabled) {
      startGpsTracking();
    }
    showToast('Walk-path GPS recording started');
  }, [gpsState.enabled, startGpsTracking, showToast]);

  const stopWalkRecording = useCallback(() => {
    setIsRecordingWalkPath(false);
    showToast('Walk-path recording stopped');
  }, [showToast]);

  // Append GPS breadcrumb while walking path is recording (>= 5m spacing)
  useEffect(() => {
    if (
      !isRecordingWalkPath ||
      gpsState.status !== 'active' ||
      gpsState.lat === undefined ||
      gpsState.lng === undefined
    ) {
      return;
    }
    const lat = gpsState.lat;
    const lng = gpsState.lng;
    setSurveyWaypoints((prev) => {
      const last = prev[prev.length - 1];
      if (!last || haversineMeters(last.lat, last.lng, lat, lng) >= 5) {
        return [...prev, { lat, lng }];
      }
      return prev;
    });
  }, [isRecordingWalkPath, gpsState.status, gpsState.lat, gpsState.lng]);

  return (
    <CampusContext.Provider
      value={{
        dataMode,
        setDataMode,
        facilityDirectory,
        theme,
        toggleTheme,
        activeSection,
        setActiveSection,
        mapMode,
        setMapMode,
        buildings: activeBuildings,
        floors: activeFloors,
        rooms: activeRooms,
        graph: activeGraph,
        qrAnchors,
        events,
        announcements,
        selectedBuildingId,
        selectedRoomId,
        activeFloorId,
        selectBuilding,
        selectRoom,
        setActiveFloorId,
        userPosition,
        setUserPositionFromNode,
        activateQRCode,
        publicBaseUrl,
        setPublicBaseUrl,
        gpsState,
        startGpsTracking,
        stopGpsTracking,
        useGpsAsStart,
        destinationNodeId,
        setDestinationNodeId,
        accessibleOnly,
        setAccessibleOnly,
        closures,
        toggleClosure,
        activeRoute,
        isNavigating,
        activeStepIndex,
        setStepIndex,
        startNavigation,
        exitNavigation,
        recenterTrigger,
        triggerRecenter,
        zoomTrigger,
        triggerZoom,
        simState,
        startSimulation,
        pauseSimulation,
        restartSimulation,
        setSimSpeed,
        navigateToBuilding,
        navigateToRoom,
        clearRoute,
        toastMessage,
        showToast,
        isOnline,
        backendConnected,
        sseStatus,
        lastSyncedAt,
        adminUser,
        loginAdmin,
        logoutAdmin,
        refreshCampusFromServer,
        toggleServerEdgeClosure,
        importCampusData,
        addDemoEvent,
        updateDemoEvent,
        deleteDemoEvent,
        addDemoAnnouncement,
        updateDemoAnnouncement,
        deleteDemoAnnouncement,
        addDemoBuilding,
        deleteBuildingById,
        resetDemoData,
        surveyPickMode,
        setSurveyPickMode,
        surveyPickedCoords,
        setSurveyPickedCoords,
        surveyWaypoints,
        addSurveyWaypoint,
        clearSurveyWaypoints,
        isRecordingWalkPath,
        startWalkRecording,
        stopWalkRecording,
      }}
    >
      {children}
    </CampusContext.Provider>
  );
};

export function useCampus(): CampusContextValue {
  const ctx = useContext(CampusContext);
  if (!ctx) throw new Error('useCampus must be used within CampusProvider');
  return ctx;
}
