import React, { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertOctagon,
  Building2,
  Database,
  Download,
  History,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Printer,
  QrCode,
  RotateCcw,
  Trash2,
  Upload,
  WifiOff,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { apiClient, type AuditLogItem } from '../../utils/apiClient';
import { buildQRDeepLink } from '../../utils/qr';
import { CampusSurveyPanel } from './CampusSurveyPanel';
import type {
  Announcement,
  AnnouncementCategory,
  Building,
  CampusEvent,
} from '../../types/campus';

type AdminTab = 'overview' | 'survey' | 'qr' | 'events' | 'announcements' | 'buildings' | 'audit';

const KEY_DEMO_NODE_IDS = [
  'node-main-gate',
  'node-adm-foyer',
  'node-cse-g-corr',
  'node-lib-atrium',
  'node-ios-corr',
];

const CLOSABLE_EDGES = [
  { id: 'e1', label: 'South Promenade (Main Gate ↔ South Plaza)' },
  { id: 'e-cse-up-stairs', label: 'CSE Central Stairs (Ground ↔ First Floor)' },
  { id: 'e4', label: 'Admin ↔ Central Quadrangle Walkway' },
];

export const AdminSection: React.FC = () => {
  const {
    buildings,
    rooms,
    floors,
    graph,
    qrAnchors,
    events,
    announcements,
    publicBaseUrl,
    setPublicBaseUrl,
    isOnline,
    backendConnected,
    sseStatus,
    adminUser,
    loginAdmin,
    logoutAdmin,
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
    showToast,
  } = useCampus();

  const [tab, setTab] = useState<AdminTab>('overview');

  // Login form state
  const [loginUser, setLoginUser] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginBusy, setLoginBusy] = useState(false);

  // Audit logs
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);

  // QR Management state
  const [qrNodeId, setQrNodeId] = useState<string>('node-main-gate');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  // Event form (create or edit)
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [evtTitle, setEvtTitle] = useState('');
  const [evtOrganizer, setEvtOrganizer] = useState('');
  const [evtCategory, setEvtCategory] = useState<CampusEvent['category']>('technical');
  const [evtBuildingId, setEvtBuildingId] = useState('bldg-auditorium');
  const [evtDate, setEvtDate] = useState('2026-12-30');
  const [evtStartTime, setEvtStartTime] = useState('10:00');
  const [evtEndTime, setEvtEndTime] = useState('12:30');
  const [evtDesc, setEvtDesc] = useState('');

  // Announcement form (create or edit)
  const [editingAnnId, setEditingAnnId] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annSummary, setAnnSummary] = useState('');
  const [annPriority, setAnnPriority] = useState<Announcement['priority']>('important');
  const [annCategory, setAnnCategory] = useState<AnnouncementCategory>('academic');
  const [annBuildingId, setAnnBuildingId] = useState<string>('');
  const [annPublishDate, setAnnPublishDate] = useState('2026-12-29');
  const [annExpireDate, setAnnExpireDate] = useState('2027-01-15');
  const [annClosureEdge, setAnnClosureEdge] = useState<string>('');

  // Building form
  const [bldgName, setBldgName] = useState('');
  const [bldgCode, setBldgCode] = useState('');
  const [bldgCategory, setBldgCategory] = useState<Building['category']>('academic');
  const [bldgDesc, setBldgDesc] = useState('');

  const writesDisabled = !isOnline || !backendConnected;

  const loadAuditLogs = useCallback(async () => {
    if (!adminUser || writesDisabled) return;
    setAuditLoading(true);
    try {
      const res = await apiClient.fetchAuditLogs(40);
      setAuditLogs(res.logs);
    } catch {
      // Ignore transient error
    } finally {
      setAuditLoading(false);
    }
  }, [adminUser, writesDisabled]);

  useEffect(() => {
    if (tab === 'audit' && adminUser && !writesDisabled) {
      loadAuditLogs();
    }
  }, [tab, adminUser, writesDisabled, loadAuditLogs]);

  const selectedQrNode = graph.nodes.find((n) => n.id === qrNodeId) ?? graph.nodes[0];
  const selectedQrAnchor = qrAnchors.find((a) => a.navNodeId === qrNodeId);
  const selectedQrBuilding = buildings.find((b) => b.id === selectedQrNode?.buildingId);
  const selectedQrFloor = floors.find((f) => f.id === selectedQrNode?.floorId);
  const qrLocationName = selectedQrAnchor?.title ?? selectedQrNode?.label ?? 'Campus Location';
  const qrBuildingName = selectedQrBuilding?.name ?? 'Shobhavana Campus (Outdoor)';
  const qrFloorInfo = selectedQrFloor?.label ?? 'Outdoor Ground Level';
  const deepLinkUrl = buildQRDeepLink(publicBaseUrl, qrNodeId);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(deepLinkUrl, {
      width: 320,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#111827', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [deepLinkUrl]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      await loginAdmin(loginUser, loginPass);
      setLoginPass('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleDownloadQR = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `aiet-qr-${qrNodeId}.png`;
    a.click();
    showToast(`Downloaded QR image for ${qrLocationName}`);
  };

  const handlePrintLabel = () => {
    if (!qrDataUrl) return;
    const printWin = window.open('', '_blank', 'width=480,height=640');
    if (!printWin) {
      showToast('Pop-up blocked. Allow pop-ups to print QR labels.');
      return;
    }
    printWin.document.write(`<!doctype html>
<html>
<head>
  <title>AIET QR Anchor Label — ${qrLocationName}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 24px; text-align: center; color: #111827; }
    .card { border: 2px solid #111827; border-radius: 16px; padding: 20px; max-width: 340px; margin: 0 auto; }
    .brand { font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #007AFF; }
    h1 { font-size: 18px; margin: 8px 0 4px; }
    .meta { font-size: 13px; color: #4b5563; margin: 2px 0; }
    img { width: 220px; height: 220px; margin: 14px auto; display: block; }
    .url { font-family: monospace; font-size: 10px; color: #6b7280; word-break: break-all; }
    .demo { margin-top: 10px; font-size: 10px; color: #92400e; background: #fef3c7; padding: 4px 8px; border-radius: 999px; display: inline-block; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">AIET Smart Campus Navigation</div>
    <h1>${qrLocationName}</h1>
    <p class="meta"><strong>Building:</strong> ${qrBuildingName}</p>
    <p class="meta"><strong>Floor:</strong> ${qrFloorInfo}</p>
    <img src="${qrDataUrl}" alt="QR Anchor" />
    <p class="url">${deepLinkUrl}</p>
    <div class="demo">Demonstration Anchor · Scan to Set Start</div>
  </div>
  <script>window.onload = () => { window.print(); };</script>
</body>
</html>`);
    printWin.document.close();
  };

  const handleExportJson = async () => {
    try {
      const payload =
        adminUser && !writesDisabled
          ? await apiClient.exportCampus()
          : {
              exportedAt: new Date().toISOString(),
              isDemoData: true,
              buildings,
              floors,
              rooms,
              nodes: graph.nodes,
              edges: graph.edges,
              qrAnchors,
              events,
              announcements,
            };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aiet-campus-export.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('Exported campus JSON snapshot.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      await importCampusData(parsed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Invalid JSON file');
    } finally {
      e.target.value = '';
    }
  };

  const resetEventForm = () => {
    setEditingEventId(null);
    setEvtTitle('');
    setEvtOrganizer('');
    setEvtCategory('technical');
    setEvtBuildingId('bldg-auditorium');
    setEvtDate('2026-12-30');
    setEvtStartTime('10:00');
    setEvtEndTime('12:30');
    setEvtDesc('');
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    const bldg = buildings.find((b) => b.id === evtBuildingId);
    const startISO = `${evtDate}T${evtStartTime}:00+05:30`;
    const endISO = `${evtDate}T${evtEndTime}:00+05:30`;
    const dateLabel = new Date(`${evtDate}T00:00:00`).toLocaleDateString(undefined, {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
    });

    const payload = {
      title: evtTitle.trim(),
      organizer: evtOrganizer.trim() || 'AIET Campus Committee',
      category: evtCategory,
      startISO,
      endISO,
      dateLabel,
      timeLabel: `${evtStartTime} – ${evtEndTime}`,
      buildingId: evtBuildingId,
      venueName: bldg?.name ?? 'Campus Venue',
      description: evtDesc.trim() || 'Added via Admin Dashboard.',
    };

    try {
      if (editingEventId) {
        await updateDemoEvent(editingEventId, payload);
      } else {
        await addDemoEvent(payload);
      }
      resetEventForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save event');
    }
  };

  const startEditEvent = (evt: CampusEvent) => {
    setEditingEventId(evt.id);
    setEvtTitle(evt.title);
    setEvtOrganizer(evt.organizer);
    setEvtCategory(evt.category);
    setEvtBuildingId(evt.buildingId);
    setEvtDate(evt.startISO.slice(0, 10));
    setEvtStartTime(evt.startISO.slice(11, 16) || '10:00');
    setEvtEndTime(evt.endISO.slice(11, 16) || '12:00');
    setEvtDesc(evt.description);
  };

  const resetAnnForm = () => {
    setEditingAnnId(null);
    setAnnTitle('');
    setAnnSummary('');
    setAnnPriority('important');
    setAnnCategory('academic');
    setAnnBuildingId('');
    setAnnPublishDate('2026-12-29');
    setAnnExpireDate('2027-01-15');
    setAnnClosureEdge('');
  };

  const handleSaveAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annTitle.trim() || !annSummary.trim()) return;
    const payload: Omit<Announcement, 'id' | 'isDemoData'> = {
      title: annTitle.trim(),
      summary: annSummary.trim(),
      priority: annPriority,
      category: annCategory,
      publishedAt: new Date(`${annPublishDate}T00:00:00`).toLocaleDateString(undefined, {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      publishDateISO: `${annPublishDate}T00:00:00+05:30`,
      expireDateISO: `${annExpireDate}T23:59:00+05:30`,
      buildingId: annBuildingId || undefined,
      closureEdgeIds:
        annCategory === 'closure' && annClosureEdge ? [annClosureEdge] : undefined,
    };

    try {
      if (editingAnnId) {
        await updateDemoAnnouncement(editingAnnId, payload);
      } else {
        await addDemoAnnouncement(payload);
      }
      resetAnnForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save announcement');
    }
  };

  const startEditAnn = (ann: Announcement) => {
    setEditingAnnId(ann.id);
    setAnnTitle(ann.title);
    setAnnSummary(ann.summary);
    setAnnPriority(ann.priority);
    setAnnCategory(ann.category);
    setAnnBuildingId(ann.buildingId ?? '');
    setAnnPublishDate(ann.publishDateISO.slice(0, 10));
    setAnnExpireDate(ann.expireDateISO.slice(0, 10));
    setAnnClosureEdge(ann.closureEdgeIds?.[0] ?? '');
  };

  const handleAddBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bldgName.trim() || !bldgCode.trim()) return;
    try {
      await addDemoBuilding({
        name: bldgName.trim(),
        shortName: bldgName.trim().slice(0, 14),
        code: bldgCode.trim(),
        category: bldgCategory,
        description: bldgDesc.trim() || 'Campus facility',
        openHours: '08:30 AM – 05:30 PM',
      });
      setBldgName('');
      setBldgCode('');
      setBldgDesc('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add building');
    }
  };

  if (writesDisabled) {
    return (
      <div className="space-y-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
        <p className="flex items-center gap-2 font-bold">
          <WifiOff className="h-4 w-4" /> Offline / Backend Disconnected
        </p>
        <p className="leading-relaxed">
          Administrative writes are disabled while disconnected from the self-hosted Express +
          SQLite server. Navigation, A* routing, indoor maps, and QR positioning remain fully
          available offline via IndexedDB.
        </p>
        <button
          type="button"
          onClick={handleExportJson}
          className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900"
        >
          <Download className="h-3.5 w-3.5" /> Export Cached Snapshot
        </button>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <form
        onSubmit={handleLogin}
        className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600/10 text-blue-600 dark:text-blue-400">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              Administrator Sign-In
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Self-hosted SQLite session auth
            </p>
          </div>
        </div>

        <input
          type="text"
          required
          autoComplete="username"
          value={loginUser}
          onChange={(e) => setLoginUser(e.target.value)}
          placeholder="Admin Username"
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          value={loginPass}
          onChange={(e) => setLoginPass(e.target.value)}
          placeholder="Password"
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
        />

        {loginError && (
          <p className="rounded-xl bg-red-500/10 px-3 py-2 text-[11px] font-medium text-red-600 dark:text-red-400">
            {loginError}
          </p>
        )}

        <button
          type="submit"
          disabled={loginBusy}
          className="w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700 disabled:opacity-50"
        >
          {loginBusy ? 'Signing in…' : 'Sign In'}
        </button>

        <p className="text-[10px] leading-relaxed text-zinc-500 dark:text-zinc-400">
          Create an administrator on the server using{' '}
          <code className="font-mono">npm run admin:setup</code>.
        </p>
      </form>
    );
  }

  return (
    <div className="space-y-4">
      {/* Authenticated Admin Header */}
      <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-800/50">
        <div className="min-w-0">
          <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {adminUser.displayName} (@{adminUser.username})
          </p>
          <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
            SSE Sync: {sseStatus}
          </p>
        </div>
        <button
          type="button"
          onClick={logoutAdmin}
          className="inline-flex items-center gap-1 rounded-full border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
        >
          <LogOut className="h-3 w-3" /> Logout
        </button>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'survey', label: 'Survey' },
            { id: 'qr', label: 'QR Codes' },
            { id: 'events', label: 'Events' },
            { id: 'announcements', label: 'Notices' },
            { id: 'buildings', label: 'Map & Graph' },
            { id: 'audit', label: 'Audit Logs' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              tab === t.id
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            {[
              { label: 'Buildings', value: buildings.length },
              { label: 'Rooms & Labs', value: rooms.length },
              { label: 'Graph Nodes', value: graph.nodes.length },
              { label: 'Graph Edges', value: graph.edges.length },
              { label: 'QR Anchors', value: qrAnchors.length },
              { label: 'Events & Notices', value: events.length + announcements.length },
            ].map((stat) => (
              <div
                key={stat.label}
                className="rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{stat.label}</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-900 dark:text-emerald-200">
            <p className="flex items-center gap-1.5 font-semibold">
              <Database className="h-4 w-4" /> Self-Hosted SQLite + SSE Active
            </p>
            <p className="mt-1 leading-relaxed opacity-90">
              All changes persist in SQLite and broadcast in real time to connected devices.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" /> Export
            </button>
            <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200">
              <Upload className="h-3.5 w-3.5" /> Import
              <input
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Reset
            </button>
          </div>
        </div>
      )}

      {tab === 'survey' && <CampusSurveyPanel />}

      {tab === 'qr' && (
        <div className="space-y-3 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <QrCode className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            QR Anchor Generator &amp; Labels
          </p>

          <div>
            <label
              htmlFor="qr-public-url"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Public Deployment URL
            </label>
            <input
              id="qr-public-url"
              type="url"
              value={publicBaseUrl}
              onChange={(e) => setPublicBaseUrl(e.target.value)}
              placeholder="https://aiet-campus-nav.web.app"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>

          <div>
            <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Key Demo Anchors
            </p>
            <div className="flex flex-wrap gap-1.5">
              {KEY_DEMO_NODE_IDS.map((id) => {
                const anchor = qrAnchors.find((a) => a.navNodeId === id);
                const node = graph.nodes.find((n) => n.id === id);
                const active = qrNodeId === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setQrNodeId(id)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    {anchor?.title.split(' ')[0] ?? node?.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="qr-node-select"
              className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Navigation Node
            </label>
            <select
              id="qr-node-select"
              value={qrNodeId}
              onChange={(e) => setQrNodeId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              {graph.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label} ({n.id})
                </option>
              ))}
            </select>
          </div>

          <div className="rounded-2xl border border-zinc-200/80 bg-zinc-50 p-3.5 text-center dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">{qrLocationName}</p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {qrBuildingName} · {qrFloorInfo}
            </p>
            {qrDataUrl && (
              <img
                src={qrDataUrl}
                alt={`QR Code for ${qrLocationName}`}
                className="mx-auto my-3 h-40 w-40 rounded-xl border border-zinc-200 bg-white p-1.5"
              />
            )}
            <p className="break-all font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {deepLinkUrl}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleDownloadQR}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Download className="h-3.5 w-3.5" /> Download PNG
            </button>
            <button
              type="button"
              onClick={handlePrintLabel}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <Printer className="h-3.5 w-3.5" /> Print Label
            </button>
          </div>
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-3">
          <form
            onSubmit={handleSaveEvent}
            className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {editingEventId ? 'Edit Event' : 'Create Event'}
              </p>
              {editingEventId && (
                <button
                  type="button"
                  onClick={resetEventForm}
                  className="text-[11px] font-semibold text-zinc-500 hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>
            <input
              type="text"
              required
              value={evtTitle}
              onChange={(e) => setEvtTitle(e.target.value)}
              placeholder="Event Title"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <input
              type="text"
              value={evtOrganizer}
              onChange={(e) => setEvtOrganizer(e.target.value)}
              placeholder="Organizer (e.g. CSE Dept)"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={evtCategory}
                onChange={(e) => setEvtCategory(e.target.value as CampusEvent['category'])}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="technical">Technical</option>
                <option value="workshop">Workshop</option>
                <option value="academic">Academic</option>
                <option value="cultural">Cultural</option>
                <option value="sports">Sports</option>
              </select>
              <select
                value={evtBuildingId}
                onChange={(e) => setEvtBuildingId(e.target.value)}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {buildings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <input
                type="date"
                value={evtDate}
                onChange={(e) => setEvtDate(e.target.value)}
                aria-label="Event Date"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <input
                type="time"
                value={evtStartTime}
                onChange={(e) => setEvtStartTime(e.target.value)}
                aria-label="Start Time"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <input
                type="time"
                value={evtEndTime}
                onChange={(e) => setEvtEndTime(e.target.value)}
                aria-label="End Time"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
            </div>
            <textarea
              rows={2}
              value={evtDesc}
              onChange={(e) => setEvtDesc(e.target.value)}
              placeholder="Event description..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingEventId ? 'Save Event Changes' : 'Add Event'}
            </button>
          </form>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Manage Events ({events.length})
            </p>
            {events.map((evt) => (
              <div
                key={evt.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {evt.title}
                  </p>
                  <p className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                    {evt.dateLabel} · {evt.venueName}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditEvent(evt)}
                    aria-label={`Edit ${evt.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-blue-600 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDemoEvent(evt.id)}
                    aria-label={`Delete ${evt.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'announcements' && (
        <div className="space-y-3">
          <form
            onSubmit={handleSaveAnnouncement}
            className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                {editingAnnId ? 'Edit Notice' : 'Publish Notice'}
              </p>
              {editingAnnId && (
                <button
                  type="button"
                  onClick={resetAnnForm}
                  className="text-[11px] font-semibold text-zinc-500 hover:underline"
                >
                  Cancel
                </button>
              )}
            </div>
            <input
              type="text"
              required
              value={annTitle}
              onChange={(e) => setAnnTitle(e.target.value)}
              placeholder="Announcement Headline"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <textarea
              required
              rows={2}
              value={annSummary}
              onChange={(e) => setAnnSummary(e.target.value)}
              placeholder="Details for students, faculty, and visitors..."
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={annPriority}
                onChange={(e) => setAnnPriority(e.target.value as Announcement['priority'])}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="urgent">Urgent</option>
                <option value="important">Important</option>
                <option value="general">General</option>
              </select>
              <select
                value={annCategory}
                onChange={(e) => setAnnCategory(e.target.value as AnnouncementCategory)}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="general">General</option>
                <option value="academic">Academic</option>
                <option value="event">Event Update</option>
                <option value="closure">Route Closure</option>
              </select>
            </div>
            <select
              value={annBuildingId}
              onChange={(e) => setAnnBuildingId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">Optional Location (All Campus)</option>
              {buildings.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {annCategory === 'closure' && (
              <select
                value={annClosureEdge}
                onChange={(e) => setAnnClosureEdge(e.target.value)}
                className="w-full rounded-xl border border-red-300 bg-red-50/60 px-2.5 py-2 text-xs text-red-900 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200"
              >
                <option value="">Select closed walkway/stairs for A*...</option>
                {CLOSABLE_EDGES.map((edge) => (
                  <option key={edge.id} value={edge.id}>
                    {edge.label}
                  </option>
                ))}
              </select>
            )}

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-0.5 block text-[10px] text-zinc-500">Publish Date</label>
                <input
                  type="date"
                  value={annPublishDate}
                  onChange={(e) => setAnnPublishDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] text-zinc-500">Expire Date</label>
                <input
                  type="date"
                  value={annExpireDate}
                  onChange={(e) => setAnnExpireDate(e.target.value)}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-1.5 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" />
              {editingAnnId ? 'Save Notice Changes' : 'Publish Notice'}
            </button>
          </form>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Manage Notices ({announcements.length})
            </p>
            {announcements.map((ann) => (
              <div
                key={ann.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-white px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {ann.title}
                  </p>
                  <p className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
                    {ann.priority.toUpperCase()} · {ann.category} · Exp: {ann.expireDateISO.slice(0, 10)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditAnn(ann)}
                    aria-label={`Edit ${ann.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-blue-600 dark:hover:bg-zinc-800"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteDemoAnnouncement(ann.id)}
                    aria-label={`Delete ${ann.title}`}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'buildings' && (
        <div className="space-y-3">
          <form
            onSubmit={handleAddBuilding}
            className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <Building2 className="h-3.5 w-3.5 text-blue-600" /> Add Landmark
            </p>
            <input
              type="text"
              required
              value={bldgName}
              onChange={(e) => setBldgName(e.target.value)}
              placeholder="Building / Facility Name"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={bldgCode}
                onChange={(e) => setBldgCode(e.target.value)}
                placeholder="Code (e.g. MECH)"
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              />
              <select
                value={bldgCategory}
                onChange={(e) => setBldgCategory(e.target.value as Building['category'])}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="academic">Academic</option>
                <option value="lab">Lab</option>
                <option value="admin">Admin</option>
                <option value="dining">Dining</option>
                <option value="sports">Sports</option>
              </select>
            </div>
            <input
              type="text"
              value={bldgDesc}
              onChange={(e) => setBldgDesc(e.target.value)}
              placeholder="Short description"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-3.5 w-3.5" /> Add Building
            </button>
          </form>

          {/* Persistent Route Closures */}
          <div className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <AlertOctagon className="h-3.5 w-3.5 text-red-500" /> Server Route Edge Closures
            </p>
            <div className="space-y-1.5">
              {CLOSABLE_EDGES.map((edgeDef) => {
                const edge = graph.edges.find((e) => e.id === edgeDef.id) as
                  | (typeof graph.edges[number] & { isClosed?: boolean })
                  | undefined;
                const closed = Boolean(edge?.isClosed);
                return (
                  <button
                    key={edgeDef.id}
                    type="button"
                    onClick={() => toggleServerEdgeClosure(edgeDef.id, !closed)}
                    className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition ${
                      closed
                        ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                        : 'bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:bg-zinc-800/70 dark:text-zinc-200'
                    }`}
                  >
                    <span className="truncate">{edgeDef.label}</span>
                    <span className="ml-2 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold">
                      {closed ? 'CLOSED' : 'OPEN'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Buildings List */}
          <div className="space-y-1.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Buildings ({buildings.length})
            </p>
            {buildings.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between rounded-xl border border-zinc-200/80 bg-white px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-900"
              >
                <span className="truncate font-medium text-zinc-800 dark:text-zinc-200">
                  {b.name} ({b.code})
                </span>
                <button
                  type="button"
                  onClick={() => deleteBuildingById(b.id)}
                  aria-label={`Delete ${b.name}`}
                  className="rounded-lg p-1 text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <History className="h-3.5 w-3.5" /> Administrative Audit Logs
            </p>
            <button
              type="button"
              onClick={loadAuditLogs}
              className="text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              {auditLoading ? 'Refreshing…' : 'Refresh'}
            </button>
          </div>
          <div className="space-y-1.5">
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-zinc-200/80 bg-white p-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-center justify-between font-semibold text-zinc-900 dark:text-zinc-100">
                  <span>
                    {log.action} · {log.entityType}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-400">{log.createdAt}</span>
                </div>
                <p className="mt-0.5 text-zinc-500 dark:text-zinc-400">
                  By @{log.adminUsername}
                  {log.entityId ? ` · ${log.entityId}` : ''}
                  {log.details ? ` — ${log.details}` : ''}
                </p>
              </div>
            ))}
            {auditLogs.length === 0 && !auditLoading && (
              <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700">
                No audit log entries recorded yet.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
