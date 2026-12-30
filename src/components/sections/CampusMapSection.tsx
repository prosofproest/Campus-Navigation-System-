import React from 'react';
import {
  Accessibility,
  Building2,
  Clock,
  Layers,
  MapPin,
  Navigation,
  QrCode,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const CampusMapSection: React.FC = () => {
  const {
    buildings,
    rooms,
    selectedBuildingId,
    selectedRoomId,
    selectBuilding,
    selectRoom,
    mapMode,
    setMapMode,
    navigateToBuilding,
    navigateToRoom,
    setUserPositionFromNode,
    userPosition,
    setActiveSection,
  } = useCampus();

  const building = buildings.find((b) => b.id === selectedBuildingId) ?? buildings[0];
  const buildingRooms = rooms.filter((r) => r.buildingId === building?.id);
  const selectedRoom = rooms.find((r) => r.id === selectedRoomId);

  return (
    <div className="space-y-4">
      {/* Current Position Pill */}
      <div className="flex items-center justify-between rounded-2xl border border-zinc-200/80 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-800/50">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Current Position ({userPosition.source === 'qr' ? 'QR Anchor' : userPosition.source === 'manual' ? 'Manual' : 'Default'})
          </p>
          <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {userPosition.label}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setActiveSection('qr')}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-blue-600/10 px-3 py-1.5 text-xs font-semibold text-blue-600 transition hover:bg-blue-600/20 dark:bg-blue-500/15 dark:text-blue-400"
        >
          <QrCode className="h-3.5 w-3.5" />
          Scan QR
        </button>
      </div>

      {/* Selected Room Card (if a room is selected) */}
      {selectedRoom && (
        <div className="rounded-2xl border border-blue-500/30 bg-blue-500/5 p-3.5 dark:border-blue-400/30 dark:bg-blue-500/10">
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="inline-block rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                {selectedRoom.code}
              </span>
              <h3 className="mt-1 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {selectedRoom.name}
              </h3>
              <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                {selectedRoom.description}
              </p>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateToRoom(selectedRoom.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Navigation className="h-3.5 w-3.5" />
              Route to Room
            </button>
            <button
              type="button"
              onClick={() => setUserPositionFromNode(selectedRoom.navNodeId, 'manual')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              Set Start
            </button>
          </div>
        </div>
      )}

      {/* Selected Building Card */}
      {building && (
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  {building.code}
                </span>
                {building.accessibleEntry && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
                    <Accessibility className="h-3 w-3" /> Accessible
                  </span>
                )}
              </div>
              <h2 className="mt-1.5 text-base font-semibold text-zinc-900 dark:text-zinc-100">
                {building.name}
              </h2>
            </div>
            <Building2 className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
          </div>

          <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
            {building.description}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {building.openHours}
            </span>
            <span className="inline-flex items-center gap-1">
              <Layers className="h-3.5 w-3.5" /> {building.floorsCount} Floor{building.floorsCount > 1 ? 's' : ''}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => navigateToBuilding(building.id)}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.99]"
            >
              <Navigation className="h-3.5 w-3.5" />
              Directions
            </button>

            {building.hasIndoorMap && (
              <button
                type="button"
                onClick={() => setMapMode(mapMode === 'indoor' ? 'outdoor' : 'indoor')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
              >
                <Layers className="h-3.5 w-3.5" />
                {mapMode === 'indoor' ? 'Outdoor Map' : 'Floor Plan'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setUserPositionFromNode(building.entryNodeId, 'manual')}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <MapPin className="h-3.5 w-3.5" />
              Start Here
            </button>
          </div>

          {/* Rooms inside this building */}
          {buildingRooms.length > 0 && (
            <div className="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Rooms & Labs ({buildingRooms.length})
              </p>
              <div className="space-y-1.5">
                {buildingRooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => selectRoom(room.id)}
                    className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left text-xs transition ${
                      room.id === selectedRoomId
                        ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
                        : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/70'
                    }`}
                  >
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {room.name}
                    </span>
                    <span className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                      {room.code}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Quick Campus Landmarks */}
      <div>
        <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          Campus Landmarks
        </p>
        <div className="flex flex-wrap gap-1.5">
          {buildings.map((b) => {
            const active = b.id === building?.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => selectBuilding(b.id, false)}
                className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                    : 'border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800'
                }`}
              >
                {b.shortName}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
