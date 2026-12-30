import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  Accessibility,
  AlertTriangle,
  Building2,
  Calendar,
  Compass,
  Crosshair,
  Layers,
  Map as MapIcon,
  MapPin,
  Minus,
  MoreHorizontal,
  Navigation,
  Plus,
  QrCode,
  Search,
  WifiOff,
  X,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import type { AppSection } from '../../types/campus';
import { OutdoorMap } from '../map/OutdoorMap';
import { IndoorFloorMap } from '../map/IndoorFloorMap';
import { FullscreenNavOverlay } from '../navigation/FullscreenNavOverlay';
import { PwaUpdateBanner } from './PwaControls';

const QRScannerSection = lazy(() =>
  import('../sections/QRScannerSection').then((m) => ({ default: m.QRScannerSection }))
);
const EventsSection = lazy(() =>
  import('../sections/EventsSection').then((m) => ({ default: m.EventsSection }))
);
const MoreSection = lazy(() =>
  import('../sections/MoreSection').then((m) => ({ default: m.MoreSection }))
);

const PRIMARY_TABS: Array<{
  id: 'map' | 'qr' | 'events' | 'more';
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'map', label: 'Map', icon: MapIcon },
  { id: 'qr', label: 'QR Scanner', icon: QrCode },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'more', label: 'More', icon: MoreHorizontal },
];

export const AppShell: React.FC = () => {
  const {
    dataMode,
    activeSection,
    setActiveSection,
    mapMode,
    setMapMode,
    buildings,
    rooms,
    facilityDirectory,
    selectedBuildingId,
    selectBuilding,
    selectRoom,
    activeRoute,
    navigateToBuilding,
    navigateToRoom,
    clearRoute,
    accessibleOnly,
    setAccessibleOnly,
    isNavigating,
    startNavigation,
    userPosition,
    gpsState,
    startGpsTracking,
    useGpsAsStart: activateGpsStart,
    triggerRecenter,
    triggerZoom,
    toastMessage,
    showToast,
    isOnline,
  } = useCampus();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [showPreviewSteps, setShowPreviewSteps] = useState(false);

  const normalizedTab: 'map' | 'qr' | 'events' | 'more' =
    activeSection === 'qr'
      ? 'qr'
      : activeSection === 'events'
      ? 'events'
      : activeSection === 'more' ||
        activeSection === 'announcements' ||
        activeSection === 'admin'
      ? 'more'
      : 'map';

  useEffect(() => {
    if (activeSection === 'search' || activeSection === 'navigate') {
      setActiveSection('map');
    }
  }, [activeSection, setActiveSection]);

  const selectedBuilding = useMemo(
    () => buildings.find((b) => b.id === selectedBuildingId) ?? null,
    [buildings, selectedBuildingId]
  );

  const destinationBuilding = useMemo(() => {
    if (!activeRoute?.found) return null;
    const endNode = activeRoute.nodes[activeRoute.nodes.length - 1];
    return buildings.find((b) => b.id === endNode?.buildingId || b.entryNodeId === activeRoute.endNodeId) ?? null;
  }, [activeRoute, buildings]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const matchedBuildings = buildings
      .filter(
        (b) =>
          !q ||
          b.name.toLowerCase().includes(q) ||
          b.shortName.toLowerCase().includes(q) ||
          b.code.toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q))
      )
      .slice(0, 6)
      .map((b) => ({
        kind: 'building' as const,
        id: b.id,
        title: b.name,
        subtitle: b.verificationStatus === 'physically_verified' ? 'Verified campus building' : 'Shobhavana Campus',
        building: b,
      }));

    const matchedRooms = q
      ? rooms
          .filter(
            (r) =>
              r.name.toLowerCase().includes(q) ||
              r.code.toLowerCase().includes(q) ||
              (r.department?.toLowerCase().includes(q) ?? false)
          )
          .slice(0, 4)
          .map((r) => ({
            kind: 'room' as const,
            id: r.id,
            title: `${r.code} · ${r.name}`,
            subtitle: `Floor ${r.floorNumber}`,
            room: r,
          }))
      : [];

    const unmappedFacilities = facilityDirectory
      .filter(
        (f) =>
          !f.hasCoordinates &&
          (!q ||
            f.name.toLowerCase().includes(q) ||
            f.category.toLowerCase().includes(q))
      )
      .slice(0, 3)
      .map((f) => ({
        kind: 'unmapped' as const,
        id: f.id,
        title: f.name,
        subtitle: 'Location pending verification',
        facility: f,
      }));

    return { matchedBuildings, matchedRooms, unmappedFacilities };
  }, [searchQuery, buildings, rooms, facilityDirectory]);

  const handleSelectTab = (tab: AppSection) => {
    setSearchFocused(false);
    setActiveSection(tab);
  };

  const handleGpsPress = () => {
    if (gpsState.status === 'denied' || gpsState.status === 'error') {
      showToast(gpsState.errorMessage ?? 'GPS unavailable. Check location settings.');
      startGpsTracking();
      return;
    }
    if (gpsState.status !== 'active') {
      startGpsTracking();
      showToast('Locating your GPS position...');
    } else if (!gpsState.isOnCampus) {
      showToast(
        `GPS active (±${gpsState.accuracyMeters ?? '?'} m) · ${
          gpsState.distanceToCampusMeters ?? '?'
        } m from AIET campus`
      );
      triggerRecenter();
    } else {
      activateGpsStart();
      triggerRecenter();
    }
  };

  const showSearchDropdown = searchFocused || searchQuery.trim().length > 0;

  return (
    <div className="relative flex h-[100dvh] w-full flex-col overflow-hidden bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <PwaUpdateBanner />

      {/* Main Viewport */}
      <div className="relative flex flex-1 overflow-hidden">
        {/* Map Screen (always mounted for instant switching) */}
        <div
          className={`relative z-0 h-full w-full flex-1 isolate ${
            normalizedTab === 'map' ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="relative z-0 h-full w-full isolate">
            {mapMode === 'outdoor' ? <OutdoorMap /> : <IndoorFloorMap />}
          </div>

          {/* Top Header + Full-Width Search Bar (Map screen only, hidden during fullscreen nav) */}
          {!isNavigating && normalizedTab === 'map' && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-[1000] px-3 pt-3 sm:px-4">
              <div className="pointer-events-auto mx-auto max-w-xl space-y-2">
                {/* Clean Heading Row */}
                <div className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white/95 px-3.5 py-2 shadow-md backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white">
                      <Compass className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <h1 className="text-base font-bold leading-tight text-zinc-900 dark:text-zinc-100">
                        AIET Campus
                      </h1>
                      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                        Shobhavana Campus, Mijar
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    {!isOnline && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                        <WifiOff className="h-3 w-3" />
                        Offline
                      </span>
                    )}
                    {dataMode === 'demo' && (
                      <span className="rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-bold text-white">
                        Demo
                      </span>
                    )}
                  </div>
                </div>

                {/* Full-Width Destination Search Bar */}
                <div className="relative">
                  <div className="flex min-h-[48px] items-center gap-2 rounded-2xl border border-zinc-200/90 bg-white/95 px-3.5 shadow-lg backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
                    <Search className="h-4 w-4 shrink-0 text-zinc-400" />
                    <input
                      type="text"
                      value={searchQuery}
                      onFocus={() => setSearchFocused(true)}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setSearchFocused(true);
                      }}
                      placeholder="Search buildings, facilities..."
                      className="h-full w-full bg-transparent text-sm text-zinc-900 placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100"
                    />
                    {showSearchDropdown && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchFocused(false);
                        }}
                        aria-label="Clear search"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 dark:hover:bg-zinc-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {/* Inline Search Results */}
                  {showSearchDropdown && (
                    <div className="mt-1.5 max-h-[calc(100dvh-165px)] overflow-y-auto overscroll-contain rounded-2xl border border-zinc-200 bg-white p-1.5 shadow-xl dark:border-zinc-800 dark:bg-zinc-900">
                      {searchResults.matchedBuildings.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            selectBuilding(item.id);
                            setMapMode('outdoor');
                            setSearchFocused(false);
                            setSearchQuery('');
                          }}
                          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <Building2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      ))}

                      {searchResults.matchedRooms.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            selectRoom(item.id);
                            navigateToRoom(item.id);
                            setSearchFocused(false);
                            setSearchQuery('');
                          }}
                          className="flex min-h-[48px] w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <MapPin className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                              {item.title}
                            </p>
                            <p className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      ))}

                      {searchResults.unmappedFacilities.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setSearchFocused(false);
                            showToast(
                              `${item.title}: location pending physical verification.`
                            );
                          }}
                          className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <MapPin className="h-4 w-4 shrink-0 text-zinc-400" />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-zinc-700 dark:text-zinc-300">
                                {item.title}
                              </p>
                              <p className="truncate text-xs text-amber-600 dark:text-amber-400">
                                {item.subtitle}
                              </p>
                            </div>
                          </div>
                        </button>
                      ))}

                      {searchResults.matchedBuildings.length === 0 &&
                        searchResults.matchedRooms.length === 0 &&
                        searchResults.unmappedFacilities.length === 0 && (
                          <p className="px-3 py-4 text-center text-xs text-zinc-500">
                            No matching campus locations found.
                          </p>
                        )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Non-overlapping Map Controls (Right edge, clear of top bar & bottom cards) */}
          {!isNavigating && normalizedTab === 'map' && !showSearchDropdown && (
            <div className="pointer-events-auto absolute right-3 top-36 z-[900] flex flex-col gap-2 sm:right-4">
              <button
                type="button"
                onClick={handleGpsPress}
                aria-label="Use my location"
                title="Use my location"
                className={`flex h-11 w-11 items-center justify-center rounded-2xl border shadow-md backdrop-blur-md transition ${
                  gpsState.status === 'active'
                    ? 'border-blue-500 bg-blue-600 text-white'
                    : 'border-zinc-200 bg-white/95 text-zinc-700 hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-200'
                }`}
              >
                <Crosshair className="h-5 w-5" />
              </button>

              {(selectedBuilding?.hasIndoorMap || mapMode === 'indoor') && (
                <button
                  type="button"
                  onClick={() => setMapMode(mapMode === 'outdoor' ? 'indoor' : 'outdoor')}
                  aria-label="Toggle indoor and outdoor map"
                  title={mapMode === 'outdoor' ? 'Indoor floor map' : 'Outdoor map'}
                  className="flex h-11 w-11 items-center justify-center rounded-2xl border border-zinc-200 bg-white/95 text-zinc-700 shadow-md backdrop-blur-md transition hover:bg-white dark:border-zinc-800 dark:bg-zinc-900/95 dark:text-zinc-200"
                >
                  <Layers className="h-5 w-5" />
                </button>
              )}

              <div className="flex flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white/95 shadow-md backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
                <button
                  type="button"
                  onClick={() => triggerZoom(1)}
                  aria-label="Zoom in"
                  className="flex h-11 w-11 items-center justify-center border-b border-zinc-200 text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerZoom(-1)}
                  aria-label="Zoom out"
                  className="flex h-11 w-11 items-center justify-center text-zinc-700 hover:bg-zinc-50 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <Minus className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}

          {/* Compact Destination Card (when building tapped and no active route) */}
          {!isNavigating &&
            normalizedTab === 'map' &&
            selectedBuilding &&
            !activeRoute &&
            !showSearchDropdown && (
              <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[1000] px-3 sm:px-4">
                <div className="pointer-events-auto mx-auto max-w-xl rounded-3xl border border-zinc-200 bg-white/95 p-4 shadow-2xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-zinc-900 dark:text-zinc-100">
                        {selectedBuilding.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                        {selectedBuilding.isDemoData
                          ? `${selectedBuilding.floorsCount} floor${
                              selectedBuilding.floorsCount > 1 ? 's' : ''
                            } · ${selectedBuilding.openHours} (Demo)`
                          : selectedBuilding.verificationStatus === 'physically_verified'
                          ? 'Physically verified campus building'
                          : 'Shobhavana Campus · OpenStreetMap footprint'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => selectBuilding(null)}
                      aria-label="Close destination card"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigateToBuilding(selectedBuilding.id)}
                      className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                    >
                      <Navigation className="h-4 w-4" />
                      Directions
                    </button>
                    {selectedBuilding.hasIndoorMap && (
                      <button
                        type="button"
                        onClick={() => setMapMode(mapMode === 'outdoor' ? 'indoor' : 'outdoor')}
                        className="inline-flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl border border-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                      >
                        <Layers className="h-4 w-4" />
                        {mapMode === 'outdoor' ? 'Indoor' : 'Outdoor'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

          {/* Compact Route Preview Card (when route computed) */}
          {!isNavigating && normalizedTab === 'map' && activeRoute && !showSearchDropdown && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 z-[1000] px-3 sm:px-4">
              <div className="pointer-events-auto mx-auto max-w-xl rounded-3xl border border-zinc-200 bg-white/95 p-4 shadow-2xl backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95">
                {activeRoute.found ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-400">
                          {dataMode === 'real' && activeRoute.hasUnverifiedSegments
                            ? 'Route Preview (Unverified)'
                            : 'Walking Route'}
                        </p>
                        <h2 className="truncate text-base font-bold text-zinc-900 dark:text-zinc-100">
                          {destinationBuilding?.name ??
                            activeRoute.nodes[activeRoute.nodes.length - 1]?.label ??
                            'Selected Destination'}
                        </h2>
                        <p className="mt-0.5 text-sm font-medium text-zinc-600 dark:text-zinc-300">
                          {Math.round(activeRoute.totalDistanceMeters)} m ·{' '}
                          {activeRoute.estimatedMinutes} min walk
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {userPosition.source === 'gps'
                            ? `From Live GPS (±${userPosition.accuracyMeters ?? '?'} m)`
                            : userPosition.source === 'qr'
                            ? `From QR: ${userPosition.label}`
                            : 'From Default Gate (tap location for live GPS)'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setShowPreviewSteps(false);
                          clearRoute();
                        }}
                        aria-label="Clear route"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-100 text-zinc-500 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    {activeRoute.hasUnverifiedSegments && (
                      <div className="mt-2.5 flex items-center gap-2 rounded-xl bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
                        <AlertTriangle className="h-4 w-4 shrink-0" />
                        <span>
                          {dataMode === 'real'
                            ? 'Route preview only — pathways are pending physical verification.'
                            : 'Includes unverified pathway — verify on ground.'}
                        </span>
                      </div>
                    )}

                    {showPreviewSteps && dataMode === 'real' && activeRoute.hasUnverifiedSegments && (
                      <ol className="mt-2.5 max-h-28 space-y-1 overflow-y-auto rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-700 dark:border-zinc-800 dark:bg-zinc-800/60 dark:text-zinc-300">
                        {activeRoute.steps.map((s, idx) => (
                          <li key={`${s.nodeId}-${idx}`}>
                            {idx + 1}. {s.instruction}
                          </li>
                        ))}
                      </ol>
                    )}

                    <div className="mt-3 flex items-center gap-2">
                      {dataMode === 'real' && activeRoute.hasUnverifiedSegments ? (
                        <button
                          type="button"
                          onClick={() => setShowPreviewSteps((v) => !v)}
                          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-700"
                        >
                          <Navigation className="h-4 w-4" />
                          {showPreviewSteps ? 'Hide Preview Steps' : 'Preview Route Steps'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={startNavigation}
                          className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700"
                        >
                          <Navigation className="h-4 w-4" />
                          Start Navigation
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setAccessibleOnly(!accessibleOnly)}
                        aria-label="Toggle wheelchair accessible route"
                        title="Wheelchair accessible route"
                        className={`flex min-h-[46px] min-w-[46px] items-center justify-center rounded-2xl border px-3 transition ${
                          accessibleOnly
                            ? 'border-blue-600 bg-blue-600/10 text-blue-600 dark:text-blue-400'
                            : 'border-zinc-200 text-zinc-600 dark:border-zinc-700 dark:text-zinc-300'
                        }`}
                      >
                        <Accessibility className="h-5 w-5" />
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        Route Unavailable
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {activeRoute.reason ?? 'No walkable path found between these points.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={clearRoute}
                      className="min-h-[40px] rounded-xl bg-zinc-100 px-3 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {isNavigating && <FullscreenNavOverlay />}
        </div>

        {/* Dedicated Fullscreen QR Scanner */}
        {normalizedTab === 'qr' && (
          <div className="absolute inset-0 z-30 md:static md:w-[440px] md:border-l md:border-zinc-200 md:dark:border-zinc-800">
            <Suspense
              fallback={
                <div className="flex h-full items-center justify-center bg-zinc-950 text-sm text-zinc-400">
                  Opening scanner...
                </div>
              }
            >
              <QRScannerSection />
            </Suspense>
          </div>
        )}

        {/* Events Panel */}
        {normalizedTab === 'events' && (
          <div className="absolute inset-0 z-30 overflow-y-auto bg-white dark:bg-zinc-950 md:static md:w-[440px] md:border-l md:border-zinc-200 md:dark:border-zinc-800">
            <div className="p-4">
              <Suspense
                fallback={<p className="text-xs text-zinc-500">Loading campus events...</p>}
              >
                <EventsSection />
              </Suspense>
            </div>
          </div>
        )}

        {/* More Panel */}
        {normalizedTab === 'more' && (
          <div className="absolute inset-0 z-30 overflow-y-auto bg-zinc-50 dark:bg-zinc-950 md:static md:w-[440px] md:border-l md:border-zinc-200 md:dark:border-zinc-800">
            <Suspense
              fallback={<p className="p-4 text-xs text-zinc-500">Loading options...</p>}
            >
              <MoreSection />
            </Suspense>
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="pointer-events-none fixed bottom-20 left-1/2 z-[1100] -translate-x-1/2 rounded-full bg-zinc-900/95 px-4 py-2 text-xs font-medium text-white shadow-lg backdrop-blur-md dark:bg-zinc-100 dark:text-zinc-900">
          {toastMessage}
        </div>
      )}

      {/* Simplified 4-Tab Bottom Navigation Bar */}
      {!isNavigating && normalizedTab !== 'qr' && !showSearchDropdown && (
        <nav
          aria-label="Primary navigation"
          className="z-30 shrink-0 border-t border-zinc-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/95"
        >
          <div className="mx-auto grid max-w-xl grid-cols-4 px-2 py-1">
            {PRIMARY_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = normalizedTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-1 rounded-xl px-2 py-1.5 text-[11px] font-semibold transition ${
                    active
                      ? 'text-blue-600 dark:text-blue-400'
                      : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
