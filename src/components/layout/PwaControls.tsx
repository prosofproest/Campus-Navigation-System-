import React, { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Download, RefreshCw, Server, Share, Smartphone, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import {
  DEFAULT_CAPACITOR_LAN_BACKEND,
  DEFAULT_CAPACITOR_USB_BACKEND,
  getBackendBaseUrl,
  setBackendBaseUrl,
} from '../../utils/apiClient';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const WebPwaUpdateBanner: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  if (!needRefresh) return null;

  return (
    <div className="pointer-events-auto fixed top-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-blue-500/30 bg-zinc-900/95 px-3.5 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md">
      <span>Update available</span>
      <button
        type="button"
        onClick={() => updateServiceWorker(true)}
        className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-blue-700"
      >
        <RefreshCw className="h-3 w-3" /> Reload
      </button>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update"
        className="rounded-full p-1 text-zinc-400 hover:text-white"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
};

export const PwaUpdateBanner: React.FC = () => {
  if (Capacitor.isNativePlatform()) return null;
  return <WebPwaUpdateBanner />;
};

export const PwaInstallCard: React.FC = () => {
  const { refreshCampusFromServer, showToast, backendConnected } = useCampus();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [backendInput, setBackendInput] = useState(() => getBackendBaseUrl());
  const isNative = Capacitor.isNativePlatform();

  const isStandalone =
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true);

  const isIos =
    typeof navigator !== 'undefined' &&
    /iPad|iPhone|iPod/.test(navigator.userAgent);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  if (isNative) {
    const applyBackend = async (url: string) => {
      setBackendInput(url);
      setBackendBaseUrl(url);
      await refreshCampusFromServer();
      showToast(`Backend URL set: ${url}`);
    };

    return (
      <div className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <Server className="h-4 w-4 text-blue-600" /> Backend Connection
          </p>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
              backendConnected
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
            }`}
          >
            {backendConnected ? 'Connected' : 'Offline'}
          </span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => applyBackend(DEFAULT_CAPACITOR_USB_BACKEND)}
            className="flex-1 rounded-xl bg-zinc-100 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
          >
            USB (localhost:3443)
          </button>
          <button
            type="button"
            onClick={() => applyBackend(DEFAULT_CAPACITOR_LAN_BACKEND)}
            className="flex-1 rounded-xl bg-zinc-100 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
          >
            Wi-Fi LAN
          </button>
        </div>
        <div className="flex gap-1.5">
          <input
            type="url"
            value={backendInput}
            onChange={(e) => setBackendInput(e.target.value)}
            placeholder="https://localhost:3443"
            className="flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={() => applyBackend(backendInput)}
            className="rounded-xl bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white"
          >
            Save
          </button>
        </div>
      </div>
    );
  }

  if (isStandalone) {
    return (
      <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
        Installed as Standalone PWA
      </div>
    );
  }

  const handleInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
    } else {
      setShowIosGuide((prev) => !prev);
    }
  };

  return (
    <div className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-blue-600 dark:text-blue-400" />
          <div>
            <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              Install Mobile App (PWA)
            </p>
            <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
              {deferredPrompt
                ? 'Ready for one-tap install'
                : isIos
                  ? 'iOS Safari: Add to Home Screen'
                  : 'Android Chrome / Desktop'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleInstall}
          className="inline-flex min-h-[36px] items-center gap-1 rounded-full bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Download className="h-3.5 w-3.5" />
          {deferredPrompt ? 'Install' : 'How to'}
        </button>
      </div>

      {showIosGuide && (
        <div className="space-y-1 rounded-xl bg-zinc-50 p-2.5 text-[11px] text-zinc-600 dark:bg-zinc-800/70 dark:text-zinc-300">
          <p className="font-semibold text-zinc-800 dark:text-zinc-100">
            Install Instructions:
          </p>
          <p className="flex items-center gap-1">
            <strong>iOS Safari:</strong> Tap <Share className="inline h-3 w-3" /> Share →{' '}
            <em>Add to Home Screen</em>.
          </p>
          <p>
            <strong>Android Chrome:</strong> Tap ⋮ Menu → <em>Install app</em> or{' '}
            <em>Add to Home screen</em>.
          </p>
        </div>
      )}
    </div>
  );
};
