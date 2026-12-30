import React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Layers,
  Minus,
  Navigation,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Satellite,
  Sparkles,
  X,
} from 'lucide-react';
import { useCampus, type SimSpeed } from '../../context/CampusContext';

const SPEEDS: SimSpeed[] = [1, 2, 4];

export const FullscreenNavOverlay: React.FC = () => {
  const {
    dataMode,
    buildings,
    selectedBuildingId,
    activeRoute,
    activeStepIndex,
    setStepIndex,
    exitNavigation,
    triggerRecenter,
    triggerZoom,
    mapMode,
    setMapMode,
    userPosition,
    gpsState,
    simState,
    startSimulation,
    pauseSimulation,
    restartSimulation,
    setSimSpeed,
  } = useCampus();

  if (!activeRoute?.found) return null;

  const currentStep = activeRoute.steps[activeStepIndex] ?? activeRoute.steps[0];
  const selectedBuilding = buildings.find((b) => b.id === selectedBuildingId);
  const hasIndoorMap =
    dataMode === 'demo' &&
    Boolean(selectedBuilding?.hasIndoorMap || currentStep.environment === 'indoor');
  const nextStep = activeRoute.steps[activeStepIndex + 1];
  const remainingMeters = activeRoute.steps
    .slice(activeStepIndex + 1)
    .reduce((sum, s) => sum + s.distanceMeters, 0);
  const remainingMins = Math.max(1, Math.round(remainingMeters / 1.25 / 60));

  const isSim = userPosition.source === 'simulated' || simState.playing;
  const isGps = !isSim && userPosition.source === 'gps' && gpsState.status === 'active';

  const cycleSpeed = () => {
    const idx = SPEEDS.indexOf(simState.speed);
    const next = SPEEDS[(idx + 1) % SPEEDS.length];
    setSimSpeed(next);
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-[1100] flex flex-col justify-between">
      {/* Top Prominent Next Instruction Card */}
      <div className="pointer-events-auto mx-auto w-full max-w-2xl px-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="rounded-3xl border border-zinc-200/20 bg-zinc-900/95 p-4 text-white shadow-2xl backdrop-blur-xl dark:border-zinc-700/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-600 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider">
                <Navigation className="h-3 w-3" />
                Step {activeStepIndex + 1} / {activeRoute.steps.length}
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-semibold text-zinc-200">
                {currentStep.environment === 'indoor'
                  ? `Indoor${currentStep.floorLabel ? ` · ${currentStep.floorLabel}` : ''}`
                  : 'Outdoor'}
              </span>
              {currentStep.isFloorTransition && (
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-semibold text-amber-300">
                  Floor Transition
                </span>
              )}
            </div>

            {/* Positioning Source Pill */}
            {isSim ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-purple-500/25 px-2.5 py-0.5 text-[10px] font-semibold text-purple-200">
                <Sparkles className="h-3 w-3" /> Simulated Demo
              </span>
            ) : isGps ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                <Satellite className="h-3 w-3" /> Live GPS (±{gpsState.accuracyMeters ?? '?'}m)
              </span>
            ) : (
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-medium text-zinc-300">
                {userPosition.source.toUpperCase()}
              </span>
            )}
          </div>

          <p className="mt-2.5 text-base font-bold leading-snug sm:text-lg">
            {currentStep.instruction}
          </p>

          {nextStep && (
            <p className="mt-1 truncate text-xs text-zinc-400">
              Then: {nextStep.instruction}
            </p>
          )}

          {activeRoute.hasUnverifiedSegments && (
            <p className="mt-2 rounded-xl bg-amber-500/20 px-2.5 py-1 text-[10px] font-semibold text-amber-200">
              Unverified Route Warning: {activeRoute.unverifiedSegmentCount} segment(s) pending
              physical verification.
            </p>
          )}
        </div>
      </div>

      {/* Bottom Non-Overlapping Controls & Simulation Bar */}
      <div className="pointer-events-auto mx-auto w-full max-w-2xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {/* Floating Map Controls (Zoom / Recenter / Indoor-Outdoor) positioned cleanly above bottom bar */}
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-zinc-200/80 bg-white/90 p-1 shadow-lg backdrop-blur-xl dark:border-zinc-700 dark:bg-zinc-900/90">
            <button
              type="button"
              onClick={triggerRecenter}
              aria-label="Recenter Map"
              title="Recenter Map"
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Crosshair className="h-4 w-4" />
            </button>
            {mapMode === 'outdoor' && (
              <>
                <button
                  type="button"
                  onClick={() => triggerZoom(1)}
                  aria-label="Zoom In"
                  title="Zoom In"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerZoom(-1)}
                  aria-label="Zoom Out"
                  title="Zoom Out"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full text-zinc-700 transition hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </>
            )}
            {hasIndoorMap && (
              <button
                type="button"
                onClick={() => setMapMode(mapMode === 'outdoor' ? 'indoor' : 'outdoor')}
                className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"
              >
                <Layers className="h-3 w-3" />
                {mapMode === 'outdoor' ? 'Indoor' : 'Outdoor'}
              </button>
            )}
          </div>

          {/* Demo Movement Simulator Controls (Demo Mode only) */}
          {dataMode === 'demo' && (
            <div className="flex items-center gap-1 rounded-full border border-purple-500/30 bg-white/90 p-1 shadow-lg backdrop-blur-xl dark:bg-zinc-900/90">
              <button
                type="button"
                onClick={simState.playing ? pauseSimulation : startSimulation}
                aria-label={simState.playing ? 'Pause Simulation' : 'Play Simulation'}
                className="inline-flex items-center gap-1 rounded-full bg-purple-600 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-purple-700"
              >
                {simState.playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {simState.playing ? 'Pause' : 'Simulate'}
              </button>
              <button
                type="button"
                onClick={restartSimulation}
                aria-label="Restart Simulation"
                title="Restart Simulation"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={cycleSpeed}
                title="Simulation Speed"
                className="rounded-full px-2 py-1 text-[11px] font-bold tabular-nums text-purple-700 hover:bg-purple-500/10 dark:text-purple-300"
              >
                {simState.speed}x
              </button>
            </div>
          )}
        </div>

        {/* Summary & Step/Exit Bar */}
        <div className="flex items-center justify-between gap-2 rounded-3xl border border-zinc-200/80 bg-white/95 px-4 py-3 shadow-2xl backdrop-blur-2xl dark:border-zinc-800 dark:bg-zinc-900/95">
          <div>
            <p className="text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
              {remainingMeters > 0 ? `${remainingMeters} m` : 'Arrived'} ·{' '}
              {remainingMeters > 0 ? `${remainingMins} min` : '0 min'}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {activeRoute.accessibleOnly ? 'Step-Free Accessible' : 'Shortest Path'}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={activeStepIndex === 0}
              onClick={() => setStepIndex(activeStepIndex - 1)}
              aria-label="Previous Step"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-zinc-700 disabled:opacity-35 dark:border-zinc-700 dark:text-zinc-200"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={activeStepIndex >= activeRoute.steps.length - 1}
              onClick={() => setStepIndex(activeStepIndex + 1)}
              aria-label="Next Step"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-zinc-200 text-zinc-700 disabled:opacity-35 dark:border-zinc-700 dark:text-zinc-200"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={exitNavigation}
              className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-red-700"
            >
              <X className="h-3.5 w-3.5" />
              Exit
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
