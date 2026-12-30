import type {
  Announcement,
  Building,
  CampusEvent,
  FloorPlan,
  NavEdge,
  NavNode,
  QRAnchor,
  Room,
} from '../types/campus';

export interface CachedCampusDataset {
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

const DB_NAME = 'aiet-campus-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'campus_snapshot';
const SNAPSHOT_KEY = 'latest';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function saveCampusSnapshotToIndexedDB(
  dataset: CachedCampusDataset
): Promise<void> {
  try {
    const db = await openOfflineDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(dataset, SNAPSHOT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Graceful no-op if IndexedDB is blocked
  }
}

export async function loadCampusSnapshotFromIndexedDB(): Promise<CachedCampusDataset | null> {
  try {
    const db = await openOfflineDb();
    const result = await new Promise<CachedCampusDataset | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve((req.result as CachedCampusDataset | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return result;
  } catch {
    return null;
  }
}
