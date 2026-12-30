import { Capacitor } from '@capacitor/core';
import type { CachedCampusDataset } from './offlineCache';

export interface AdminUserInfo {
  id: string;
  username: string;
  displayName: string;
  role: string;
}

export interface AuditLogItem {
  id: number;
  adminId: string | null;
  adminUsername: string;
  action: string;
  entityType: string;
  entityId: string | null;
  details: string | null;
  createdAt: string;
}

const BACKEND_URL_KEY = 'aiet-nav-backend-url';
export const DEFAULT_CAPACITOR_USB_BACKEND = 'https://localhost:3443';
export const DEFAULT_CAPACITOR_LAN_BACKEND =
  (import.meta.env.VITE_LAN_BACKEND_URL as string | undefined) || 'https://192.168.23.179:3443';

let cachedCsrfToken: string | null = null;

export function getBackendBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  const stored = localStorage.getItem(BACKEND_URL_KEY);
  if (stored !== null && stored.trim()) {
    return stored.trim().replace(/\/+$/, '');
  }
  if (Capacitor.isNativePlatform()) {
    return DEFAULT_CAPACITOR_USB_BACKEND;
  }
  return '';
}

export function setBackendBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    localStorage.removeItem(BACKEND_URL_KEY);
  } else {
    localStorage.setItem(BACKEND_URL_KEY, clean);
  }
}

function getCookie(name: string): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
}

async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (method !== 'GET' && method !== 'HEAD') {
    const csrf = cachedCsrfToken || getCookie('aiet_csrf_token');
    if (csrf) {
      headers.set('x-csrf-token', csrf);
    }
  }

  const base = getBackendBaseUrl();
  const res = await fetch(`${base}/api/v1${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new Error(
      typeof data.error === 'string' ? data.error : `Request failed (${res.status})`
    );
  }
  return data as T;
}

export const apiClient = {
  fetchCampus: () => apiRequest<CachedCampusDataset>('/campus'),

  getSession: async () => {
    const res = await apiRequest<{
      authenticated: boolean;
      admin?: AdminUserInfo;
      csrfToken?: string;
    }>('/auth/me');
    if (res.csrfToken) cachedCsrfToken = res.csrfToken;
    return res;
  },

  login: async (username: string, password: string) => {
    const res = await apiRequest<{
      authenticated: boolean;
      admin: AdminUserInfo;
      csrfToken: string;
    }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
    if (res.csrfToken) cachedCsrfToken = res.csrfToken;
    return res;
  },

  logout: async () => {
    const res = await apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    cachedCsrfToken = null;
    return res;
  },

  createBuilding: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/buildings', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteBuilding: (id: string) =>
    apiRequest<{ ok: boolean }>(`/admin/buildings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createRoom: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/rooms', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createNode: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/nodes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createEdge: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/edges', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  setEdgeClosure: (edgeId: string, isClosed: boolean) =>
    apiRequest<{ ok: boolean; edgeId: string; isClosed: boolean }>(
      `/admin/edges/${encodeURIComponent(edgeId)}/closure`,
      {
        method: 'PATCH',
        body: JSON.stringify({ isClosed }),
      }
    ),

  createQrAnchor: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/qr-anchors', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  createEvent: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateEvent: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean }>(`/admin/events/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteEvent: (id: string) =>
    apiRequest<{ ok: boolean }>(`/admin/events/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  createAnnouncement: (payload: Record<string, unknown>) =>
    apiRequest<{ id: string; ok: boolean }>('/admin/announcements', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateAnnouncement: (id: string, payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean }>(`/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteAnnouncement: (id: string) =>
    apiRequest<{ ok: boolean }>(`/admin/announcements/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  exportCampus: () => apiRequest<CachedCampusDataset>('/admin/export'),

  importCampus: (payload: unknown) =>
    apiRequest<{ ok: boolean; dataset: CachedCampusDataset }>('/admin/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetDemo: () =>
    apiRequest<{ ok: boolean; dataset: CachedCampusDataset }>('/admin/reset-demo', {
      method: 'POST',
    }),

  fetchAuditLogs: (limit = 50) =>
    apiRequest<{ logs: AuditLogItem[] }>(`/admin/audit-logs?limit=${limit}`),

  surveyBuildingEntrance: (payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean; buildingId: string; entryNodeId: string }>(
      '/admin/survey/building-entrance',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  surveyPathway: (payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean; createdNodeIds: string[]; createdEdgeIds: string[] }>(
      '/admin/survey/pathway',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  surveyRoom: (payload: Record<string, unknown>) =>
    apiRequest<{ ok: boolean; roomId: string; floorId: string; navNodeId: string }>(
      '/admin/survey/room',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  verifySurveyEntity: (payload: {
    entityType: 'building' | 'node' | 'edge' | 'room';
    id: string;
    verificationStatus: 'physically_verified' | 'pending_verification';
    accessible?: boolean;
  }) =>
    apiRequest<{ ok: boolean; id: string; verificationStatus: string }>(
      '/admin/survey/verify',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  deleteEdge: (id: string) =>
    apiRequest<{ ok: boolean }>(`/admin/edges/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
