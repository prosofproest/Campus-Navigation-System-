import React, { Suspense, lazy, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Moon,
  QrCode,
  Server,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { DemoScenariosBar } from '../navigation/DemoScenariosBar';
import { PwaInstallCard } from '../layout/PwaControls';

const AnnouncementsSection = lazy(() =>
  import('./AnnouncementsSection').then((m) => ({ default: m.AnnouncementsSection }))
);
const AdminSection = lazy(() =>
  import('./AdminSection').then((m) => ({ default: m.AdminSection }))
);

type MoreView = 'menu' | 'notices' | 'demo' | 'admin' | 'connection';

export const MoreSection: React.FC = () => {
  const {
    theme,
    toggleTheme,
    dataMode,
    setDataMode,
    announcements,
    qrAnchors,
    activateQRCode,
    setActiveSection,
    isOnline,
    backendConnected,
    showToast,
  } = useCampus();

  const [view, setView] = useState<MoreView>('menu');

  const activeNoticesCount = announcements.filter(
    (a) => new Date(a.expireDateISO).getTime() >= Date.now()
  ).length;

  const renderHeader = (title: string, subtitle?: string) => (
    <div className="mb-4 flex items-center gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800">
      <button
        type="button"
        onClick={() => setView('menu')}
        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"
        aria-label="Back to More"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <div className="min-w-0">
        <h2 className="truncate text-base font-bold text-zinc-900 dark:text-zinc-100">{title}</h2>
        {subtitle && (
          <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">{subtitle}</p>
        )}
      </div>
    </div>
  );

  if (view === 'notices') {
    return (
      <div className="p-4">
        {renderHeader('Campus Notices', 'Announcements and temporary route closures')}
        <Suspense fallback={<p className="text-xs text-zinc-500">Loading notices...</p>}>
          <AnnouncementsSection />
        </Suspense>
      </div>
    );
  }

  if (view === 'admin') {
    return (
      <div className="p-4">
        {renderHeader('Admin & Field Survey', 'Manage campus data, QR tags, and GPS surveys')}
        <Suspense fallback={<p className="text-xs text-zinc-500">Loading admin dashboard...</p>}>
          <AdminSection />
        </Suspense>
      </div>
    );
  }

  if (view === 'connection') {
    return (
      <div className="p-4">
        {renderHeader('Backend & Offline Sync', 'Server connection and app installation')}
        <PwaInstallCard />
      </div>
    );
  }

  if (view === 'demo') {
    return (
      <div className="space-y-4 p-4">
        {renderHeader('Demo Mode & Simulation', 'Separate simulated campus routes for presentations')}

        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Dataset Mode
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Real Campus uses surveyed/OSM data. Demo uses simulated indoor & outdoor routes.
              </p>
            </div>
            <div className="inline-flex shrink-0 rounded-xl border border-zinc-200 bg-white p-1 dark:border-zinc-700 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setDataMode('real');
                  showToast('Switched to Real Campus mode');
                }}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                  dataMode === 'real'
                    ? 'bg-emerald-600 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Real
              </button>
              <button
                type="button"
                onClick={() => {
                  setDataMode('demo');
                  showToast('Switched to Demo mode');
                }}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition ${
                  dataMode === 'demo'
                    ? 'bg-amber-500 text-white'
                    : 'text-zinc-600 dark:text-zinc-300'
                }`}
              >
                Demo
              </button>
            </div>
          </div>
        </div>

        <DemoScenariosBar />

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center gap-2">
            <QrCode className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              Simulate QR Anchor Scan
            </h3>
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Jump straight to a demonstration QR anchor without a physical print.
          </p>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {qrAnchors.map((anchor) => (
              <button
                key={anchor.id}
                type="button"
                onClick={() => {
                  if (dataMode !== 'demo') setDataMode('demo');
                  activateQRCode(anchor.code, 'simulated');
                  setActiveSection('map');
                }}
                className="flex min-h-[44px] items-center justify-between rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-left transition hover:border-blue-500/40 dark:border-zinc-800 dark:bg-zinc-800/60"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {anchor.title}
                  </p>
                  <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                    {anchor.locationDescription}
                  </p>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-zinc-400" />
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4">
      <div>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">More</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Campus notices, settings, demo mode, and admin tools
        </p>
      </div>

      {/* Primary Settings & Tools List */}
      <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
        <button
          type="button"
          onClick={() => setView('notices')}
          className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Bell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Campus Notices
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Announcements & route closures
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {activeNoticesCount > 0 && (
              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                {activeNoticesCount}
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-zinc-400" />
          </div>
        </button>

        <button
          type="button"
          onClick={toggleTheme}
          className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
              {theme === 'dark' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">Appearance</p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {theme === 'dark' ? 'Dark mode enabled' : 'Light mode (default)'}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setView('demo')}
          className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Demo Mode & Simulation
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {dataMode === 'demo' ? 'Currently in Demo Mode' : 'Currently in Real Campus Mode'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => setView('admin')}
          className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-500/10 text-zinc-700 dark:text-zinc-300">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Admin & Field Survey
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                GPS surveying, QR generator & content
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400" />
        </button>

        <button
          type="button"
          onClick={() => setView('connection')}
          className="flex min-h-[56px] w-full items-center justify-between px-4 py-3 text-left transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                Backend Connection
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {!isOnline
                  ? 'Offline — local routing active'
                  : backendConnected
                  ? 'Connected to local server'
                  : 'Using cached campus data'}
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-zinc-400" />
        </button>
      </div>
    </div>
  );
};
