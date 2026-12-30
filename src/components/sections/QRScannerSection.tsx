import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Keyboard,
  Navigation,
  QrCode,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

interface ScanFeedback {
  ok: boolean;
  text: string;
  buildingName?: string;
  floorLabel?: string;
}

export const QRScannerSection: React.FC = () => {
  const {
    graph,
    activateQRCode,
    destinationNodeId,
    setDestinationNodeId,
    setActiveSection,
    startNavigation,
  } = useCampus();

  const [manualCode, setManualCode] = useState('');
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastDecodeAtRef = useRef<number>(0);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not available on this device. Use manual code entry below.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraActive(true);
    } catch {
      setCameraError('Camera permission is needed to scan QR signs. You can also enter a code manually.');
    }
  }, []);

  useEffect(() => {
    void startCamera();
    return () => stopCamera();
  }, [startCamera, stopCamera]);

  useEffect(() => {
    if (!cameraActive) return;

    const scanFrame = (timestamp: number) => {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (
        video &&
        canvas &&
        video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
        video.videoWidth > 0 &&
        video.videoHeight > 0
      ) {
        if (timestamp - lastDecodeAtRef.current >= 140) {
          lastDecodeAtRef.current = timestamp;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'dontInvert',
            });

            if (decoded?.data) {
              const res = activateQRCode(decoded.data, 'camera');
              setFeedback({
                ok: res.ok,
                text: res.ok
                  ? `You are at ${res.buildingName ?? 'Campus Location'}`
                  : 'QR code not recognized for this campus.',
                buildingName: res.buildingName,
                floorLabel: res.floorLabel,
              });
              if (res.ok) {
                stopCamera();
                return;
              }
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(scanFrame);
    };

    rafRef.current = requestAnimationFrame(scanFrame);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, activateQRCode, stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    const res = activateQRCode(manualCode.trim(), 'manual');
    setFeedback({
      ok: res.ok,
      text: res.ok
        ? `You are at ${res.buildingName ?? 'Campus Location'}`
        : 'Code not recognized. Please check the sign and try again.',
      buildingName: res.buildingName,
      floorLabel: res.floorLabel,
    });
    if (res.ok) {
      setManualCode('');
      setShowManualEntry(false);
      stopCamera();
    }
  };

  const selectableDestinations = graph.nodes.filter(
    (n) => n.type === 'building_entry' || n.type === 'room'
  );

  return (
    <div className="relative flex h-full w-full flex-col bg-zinc-950 text-white">
      {/* Top Bar */}
      <div className="flex items-center justify-between px-4 pb-3 pt-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600/20 text-blue-400">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-base font-bold leading-tight">Scan QR Code</h1>
            <p className="text-xs text-zinc-400">Set your current campus location</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            stopCamera();
            setActiveSection('map');
          }}
          aria-label="Close scanner"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-zinc-900 text-zinc-300 transition hover:bg-zinc-800 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Large Camera Viewfinder */}
      <div className="relative mx-4 flex-1 overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900">
        <video
          ref={videoRef}
          playsInline
          muted
          className={`h-full w-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
        />
        <canvas ref={canvasRef} className="hidden" />

        {/* Scanning Frame Overlay */}
        {cameraActive && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center p-6">
            <div className="relative h-60 w-60 rounded-3xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]">
              <span className="absolute -left-1 -top-1 h-7 w-7 rounded-tl-2xl border-l-4 border-t-4 border-blue-400" />
              <span className="absolute -right-1 -top-1 h-7 w-7 rounded-tr-2xl border-r-4 border-t-4 border-blue-400" />
              <span className="absolute -bottom-1 -left-1 h-7 w-7 rounded-bl-2xl border-b-4 border-l-4 border-blue-400" />
              <span className="absolute -bottom-1 -right-1 h-7 w-7 rounded-br-2xl border-b-4 border-r-4 border-blue-400" />
            </div>
            <p className="mt-6 rounded-full bg-zinc-950/75 px-4 py-1.5 text-xs font-medium text-zinc-100 backdrop-blur">
              Point camera at any AIET location QR sign
            </p>
          </div>
        )}

        {/* Inactive / Error Placeholder */}
        {!cameraActive && !feedback?.ok && (
          <div className="flex h-full flex-col items-center justify-center px-6 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-zinc-800 text-zinc-400">
              <CameraOff className="h-8 w-8" />
            </div>
            <p className="mt-4 text-sm font-semibold text-zinc-100">
              {cameraError ? 'Camera Unavailable' : 'Starting Camera...'}
            </p>
            {cameraError && (
              <p className="mt-1.5 max-w-xs text-xs text-zinc-400">{cameraError}</p>
            )}
            <button
              type="button"
              onClick={() => void startCamera()}
              className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              <Camera className="h-4 w-4" />
              Enable Camera
            </button>
          </div>
        )}

        {/* Success Overlay Sheet */}
        {feedback?.ok && (
          <div className="absolute inset-0 flex flex-col justify-end bg-zinc-950/85 p-5 backdrop-blur-sm">
            <div className="rounded-2xl border border-emerald-500/30 bg-zinc-900 p-4 shadow-2xl">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-400" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
                    Location Confirmed
                  </p>
                  <p className="mt-0.5 text-base font-bold text-white">
                    {feedback.buildingName ?? 'Campus Location'}
                  </p>
                  {feedback.floorLabel && (
                    <p className="text-xs text-zinc-400">{feedback.floorLabel}</p>
                  )}
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <label className="block text-xs font-medium text-zinc-300">
                  Where would you like to go?
                </label>
                <select
                  value={destinationNodeId ?? ''}
                  onChange={(e) => setDestinationNodeId(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                >
                  <option value="">Select destination...</option>
                  {selectableDestinations.map((node) => (
                    <option key={node.id} value={node.id}>
                      {node.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="mt-4 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setActiveSection('map');
                    if (destinationNodeId) {
                      startNavigation();
                    }
                  }}
                  className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
                >
                  <Navigation className="h-4 w-4" />
                  {destinationNodeId ? 'Start Navigation' : 'View on Map'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(null);
                    void startCamera();
                  }}
                  className="min-h-[46px] rounded-xl border border-zinc-700 px-4 py-2.5 text-sm font-medium text-zinc-200 hover:bg-zinc-800"
                >
                  Rescan
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Error Toast inside scanner */}
      {feedback && !feedback.ok && (
        <div className="mx-4 mt-3 rounded-xl border border-rose-500/30 bg-rose-950/60 px-3.5 py-2.5 text-xs font-medium text-rose-200">
          {feedback.text}
        </div>
      )}

      {/* Secondary Collapsible Manual Entry */}
      <div className="px-4 pb-4 pt-3">
        <button
          type="button"
          onClick={() => setShowManualEntry((v) => !v)}
          className="flex min-h-[44px] w-full items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-900 px-4 py-2.5 text-sm font-medium text-zinc-200 transition hover:bg-zinc-800"
        >
          <span className="flex items-center gap-2">
            <Keyboard className="h-4 w-4 text-zinc-400" />
            Enter location code manually
          </span>
          {showManualEntry ? (
            <ChevronUp className="h-4 w-4 text-zinc-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-zinc-400" />
          )}
        </button>

        {showManualEntry && (
          <form onSubmit={handleManualSubmit} className="mt-2.5 flex gap-2">
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Enter QR code label"
              className="min-h-[44px] flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-sm text-white placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              Confirm
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
