import React from 'react';
import {
  Accessibility,
  AlertOctagon,
  ArrowRight,
  Clock,
  Footprints,
  Layers,
  MapPin,
  Navigation,
  Play,
  QrCode,
  RotateCcw,
  Satellite,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { DemoScenariosBar } from '../navigation/DemoScenariosBar';

export const NavigationSection: React.FC = () => {
  const {
    graph,
    userPosition,
    setUserPositionFromNode,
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
    startNavigation,
    startSimulation,
    clearRoute,
    setActiveSection,
    selectBuilding,
    setActiveFloorId,
    setMapMode,
  } = useCampus();

  const selectableNodes = graph.nodes.filter(
    (n) => n.type === 'building_entry' || n.type === 'room' || n.type === 'corridor' || n.type === 'outdoor_path'
  );

  return (
    <div className="space-y-4">
      {/* Real-Time Phone GPS Card */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                gpsState.status === 'active'
                  ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                  : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400'
              }`}
            >
              <Satellite className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Phone GPS Positioning
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                {gpsState.status === 'active'
                  ? `Active · ±${gpsState.accuracyMeters ?? '?'} m (${
                      gpsState.isOnCampus ? 'On Campus' : 'Off Campus'
                    })`
                  : gpsState.status === 'locating'
                    ? 'Acquiring GPS fix…'
                    : gpsState.errorMessage ?? 'Off · Tap Enable for live GPS'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={gpsState.enabled ? stopGpsTracking : startGpsTracking}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              gpsState.enabled
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-zinc-900 text-white hover:bg-zinc-800 dark:bg-white dark:text-zinc-900'
            }`}
          >
            {gpsState.enabled ? 'GPS On' : 'Enable'}
          </button>
        </div>

        {gpsState.status === 'active' && (
          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-[11px] dark:border-zinc-800">
            <span className="font-mono text-zinc-500 dark:text-zinc-400">
              {gpsState.lat?.toFixed(5)}, {gpsState.lng?.toFixed(5)}
            </span>
            <button
              type="button"
              onClick={useGpsAsStart}
              className="font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Snap &amp; Set Start
            </button>
          </div>
        )}
      </div>

      {/* Start & Destination Selectors */}
      <div className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <label
              htmlFor="nav-start-select"
              className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
            >
              Start Location ({userPosition.source.toUpperCase()})
            </label>
            <button
              type="button"
              onClick={() => setActiveSection('qr')}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              <QrCode className="h-3 w-3" /> Set via QR
            </button>
          </div>
          <select
            id="nav-start-select"
            value={userPosition.navNodeId}
            onChange={(e) => setUserPositionFromNode(e.target.value, 'manual')}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {selectableNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} ({n.environment === 'indoor' ? 'Indoor' : 'Outdoor'})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="nav-dest-select"
            className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
          >
            Destination
          </label>
          <select
            id="nav-dest-select"
            value={destinationNodeId ?? ''}
            onChange={(e) => setDestinationNodeId(e.target.value || null)}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-medium text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <option value="">Choose a building or room…</option>
            {selectableNodes.map((n) => (
              <option key={n.id} value={n.id}>
                {n.label} ({n.environment === 'indoor' ? 'Indoor' : 'Outdoor'})
              </option>
            ))}
          </select>
        </div>

        {/* Accessible Route Toggle */}
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-800/50">
          <div className="flex items-center gap-2.5">
            <Accessibility className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
            <div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Wheelchair-Accessible Route
              </p>
              <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                Use ramps &amp; elevators; avoid stairs
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={accessibleOnly}
            onChange={(e) => setAccessibleOnly(e.target.checked)}
            className="h-4 w-4 accent-emerald-600"
          />
        </label>

        {/* Temporary Route Closures (Demo) */}
        <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
          <p className="mb-1.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <AlertOctagon className="h-3 w-3 text-red-500" /> Temporary Closures (Demo)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {closures.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => toggleClosure(c.id)}
                className={`rounded-full px-2.5 py-1 text-[10px] font-semibold transition ${
                  c.active
                    ? 'bg-red-600 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
                }`}
              >
                {c.active ? 'Closed: ' : 'Close '}
                {c.label.split(' (')[0]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Route Result */}
      {activeRoute ? (
        activeRoute.found ? (
          <div className="space-y-3">
            {/* Summary Banner */}
            <div className="rounded-2xl bg-blue-600 p-4 text-white shadow-md">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <div>
                    <p className="text-[11px] font-medium text-blue-100">Est. Walk Time</p>
                    <p className="flex items-center gap-1 text-xl font-bold tabular-nums">
                      <Clock className="h-4 w-4" /> {activeRoute.estimatedMinutes} min
                    </p>
                  </div>
                  <div className="h-8 w-px bg-white/20" />
                  <div>
                    <p className="text-[11px] font-medium text-blue-100">Demo Distance</p>
                    <p className="flex items-center gap-1 text-xl font-bold tabular-nums">
                      <Footprints className="h-4 w-4" /> {activeRoute.totalDistanceMeters} m
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={clearRoute}
                  title="Clear Route"
                  className="rounded-full bg-white/15 p-2 text-white transition hover:bg-white/25"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>

              {activeRoute.accessibleOnly && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-[11px] font-medium text-white">
                  <Accessibility className="h-3 w-3" /> Step-free accessible path active
                </p>
              )}

              {activeRoute.hasUnverifiedSegments && (
                <p className="mt-2 rounded-xl border border-amber-300/40 bg-amber-500/25 px-2.5 py-1.5 text-[11px] font-medium text-amber-50">
                  Warning: Includes {activeRoute.unverifiedSegmentCount} unverified pathway
                  segment(s). Physical verification pending.
                </p>
              )}

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={startNavigation}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-blue-700 shadow-sm transition hover:bg-blue-50"
                >
                  <Navigation className="h-3.5 w-3.5" /> Start Navigation
                </button>
                <button
                  type="button"
                  onClick={startSimulation}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-purple-600 px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-purple-700"
                >
                  <Play className="h-3.5 w-3.5" /> Simulate
                </button>
              </div>
            </div>

            {/* Step-by-Step Instructions */}
            <div className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                A* Turn-by-Turn Directions ({activeRoute.steps.length} steps)
              </p>
              <ol className="space-y-2">
                {activeRoute.steps.map((step, idx) => {
                  const isIndoorStep =
                    step.environment === 'indoor' && step.buildingId && step.floorId;
                  return (
                    <li
                      key={`${step.nodeId}-${idx}`}
                      className="flex items-start gap-2.5 rounded-xl p-2 transition hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600/10 text-[10px] font-bold text-blue-600 dark:bg-blue-500/20 dark:text-blue-300">
                        {idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                          {step.instruction}
                        </p>
                        {step.isFloorTransition && (
                          <span className="mt-0.5 inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-300">
                            Floor Transition
                          </span>
                        )}
                        {isIndoorStep && (
                          <button
                            type="button"
                            onClick={() => {
                              selectBuilding(step.buildingId!, true);
                              setActiveFloorId(step.floorId!);
                              setMapMode('indoor');
                              setActiveSection('map');
                            }}
                            className="mt-1 ml-1 inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
                          >
                            <Layers className="h-3 w-3" /> View Indoor Floor
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-900 dark:text-red-200">
            <p className="font-semibold">
              {activeRoute.blockedByClosures ? 'Blocked by Temporary Closure' : 'Route Unavailable'}
            </p>
            <p className="mt-1">{activeRoute.reason}</p>
          </div>
        )
      ) : (
        <div className="rounded-2xl border border-dashed border-zinc-300 p-5 text-center dark:border-zinc-700">
          <MapPin className="mx-auto mb-2 h-6 w-6 text-blue-600 dark:text-blue-400" />
          <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
            Select a destination to compute an A* route
          </p>
          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            Try routing from Main Gate to AI &amp; Data Science Lab (CSE-201) with Accessible Mode
            or Demo Simulation!
          </p>
          <button
            type="button"
            onClick={() =>
              setDestinationNodeId(
                graph.nodes.some((n) => n.id === 'real-node-main-block')
                  ? 'real-node-main-block'
                  : 'node-cse-201'
              )
            }
            className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
          >
            {graph.nodes.some((n) => n.id === 'real-node-main-block')
              ? 'Route to AIET Main Block'
              : 'Demo: Route to CSE-201'}{' '}
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <DemoScenariosBar />
    </div>
  );
};
