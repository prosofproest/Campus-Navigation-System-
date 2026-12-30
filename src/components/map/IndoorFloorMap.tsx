import React from 'react';
import { Accessibility, ArrowUpDown, Compass, Flag, QrCode } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const IndoorFloorMap: React.FC = () => {
  const {
    dataMode,
    setDataMode,
    buildings,
    floors,
    rooms,
    graph,
    qrAnchors,
    selectedBuildingId,
    activeFloorId,
    setActiveFloorId,
    selectedRoomId,
    selectRoom,
    destinationNodeId,
    userPosition,
    activeRoute,
    isNavigating,
    setMapMode,
  } = useCampus();

  const building = buildings.find((b) => b.id === selectedBuildingId);
  const buildingFloors = floors.filter((f) => f.buildingId === selectedBuildingId);
  const currentFloor =
    buildingFloors.find((f) => f.id === activeFloorId) ?? buildingFloors[0] ?? null;

  if (!building || !currentFloor) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center bg-zinc-100 p-6 text-center dark:bg-zinc-950">
        <Compass className="mb-3 h-10 w-10 text-zinc-400" />
        <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
          No Indoor Floor Plan Available
        </h3>
        <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
          {dataMode === 'real'
            ? 'Verified indoor floor plans for this building are pending physical survey (we do not fabricate unverified room layouts). Switch to Demo Mode to preview sample SVG floor plans.'
            : 'Select Administrative Block, CSE Department, Apple iOS Lab, or Central Library to view demonstration indoor SVG maps.'}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => setMapMode('outdoor')}
            className="rounded-full bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700"
          >
            Back to Outdoor Map
          </button>
          {dataMode === 'real' && (
            <button
              type="button"
              onClick={() => setDataMode('demo')}
              className="rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-800 dark:text-amber-200"
            >
              Preview Demo Indoor Maps
            </button>
          )}
        </div>
      </div>
    );
  }

  const floorRooms = rooms.filter((r) => r.floorId === currentFloor.id);
  const floorAnchors = qrAnchors.filter((q) => q.floorId === currentFloor.id);

  // Indoor route polyline points for this floor
  const indoorRoutePoints =
    activeRoute?.found
      ? activeRoute.nodes
          .filter(
            (n) =>
              n.environment === 'indoor' &&
              n.floorId === currentFloor.id &&
              n.svgX !== undefined &&
              n.svgY !== undefined
          )
          .map((n) => `${n.svgX},${n.svgY}`)
      : [];

  const userIndoorNode =
    userPosition.floorId === currentFloor.id
      ? graph.nodes.find((n) => n.id === userPosition.navNodeId) ?? null
      : null;

  const isSim = userPosition.source === 'simulated';

  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-start overflow-y-auto bg-zinc-100/90 px-4 dark:bg-zinc-950 ${
        isNavigating ? 'pt-44 pb-36' : 'pt-36 pb-40 md:pb-10'
      }`}
    >
      {/* Floor Header & Switcher */}
      <div className="mb-3 flex w-full max-w-3xl flex-wrap items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white/90 px-4 py-2.5 shadow-sm backdrop-blur-md dark:border-zinc-800 dark:bg-zinc-900/90">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
            Indoor Floor Plan (Demo)
          </p>
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {building.name} · {currentFloor.label}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {buildingFloors.map((fl) => {
            const active = fl.id === currentFloor.id;
            return (
              <button
                key={fl.id}
                type="button"
                onClick={() => setActiveFloorId(fl.id)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
                }`}
              >
                {fl.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* SVG Floor Canvas */}
      <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-zinc-200/80 bg-white p-3 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
        <svg
          viewBox={currentFloor.viewBox}
          className="h-auto max-h-[54vh] w-full select-none"
          role="img"
          aria-label={`${building.name} ${currentFloor.label} SVG floor map`}
        >
          {/* Building Shell */}
          <path
            d={currentFloor.outlinePath}
            className="fill-zinc-50 stroke-zinc-300 dark:fill-zinc-950 dark:stroke-zinc-700"
            strokeWidth={3}
          />

          {/* Structural Features: Corridors, Stairs, Ramps, Elevators */}
          {currentFloor.features.map((feat) => {
            const isAccessibleFeature = feat.type === 'ramp' || feat.type === 'elevator';
            const fillClass =
              feat.type === 'corridor'
                ? 'fill-zinc-200/60 dark:fill-zinc-800/70'
                : isAccessibleFeature
                  ? 'fill-emerald-500/15 stroke-emerald-500/60'
                  : feat.type === 'stairs'
                    ? 'fill-amber-500/15 stroke-amber-500/60'
                    : 'fill-blue-500/15 stroke-blue-500/60';

            return (
              <g key={feat.id}>
                <rect
                  x={feat.x}
                  y={feat.y}
                  width={feat.width}
                  height={feat.height}
                  rx={8}
                  className={fillClass}
                  strokeWidth={feat.type === 'corridor' ? 0 : 1.5}
                />
                <text
                  x={feat.x + feat.width / 2}
                  y={feat.y + feat.height / 2 + 4}
                  textAnchor="middle"
                  className="fill-zinc-600 text-[10px] font-medium dark:fill-zinc-300"
                >
                  {feat.label}
                </text>
              </g>
            );
          })}

          {/* Interactive Rooms */}
          {floorRooms.map((room) => {
            const isSelected = room.id === selectedRoomId;
            const isDestination = destinationNodeId === room.navNodeId;
            return (
              <g
                key={room.id}
                onClick={() => selectRoom(room.id)}
                className="cursor-pointer transition-opacity hover:opacity-90"
              >
                <rect
                  x={room.svgRect.x}
                  y={room.svgRect.y}
                  width={room.svgRect.width}
                  height={room.svgRect.height}
                  rx={10}
                  className={
                    isDestination
                      ? 'fill-emerald-500/20 stroke-emerald-600 dark:fill-emerald-500/25 dark:stroke-emerald-400'
                      : isSelected
                        ? 'fill-blue-500/20 stroke-blue-600 dark:fill-blue-500/25 dark:stroke-blue-400'
                        : 'fill-white stroke-zinc-300 dark:fill-zinc-800/90 dark:stroke-zinc-600'
                  }
                  strokeWidth={isDestination || isSelected ? 2.5 : 1.5}
                />
                <text
                  x={room.svgRect.x + room.svgRect.width / 2}
                  y={room.svgRect.y + room.svgRect.height / 2 - 4}
                  textAnchor="middle"
                  className="fill-zinc-900 text-[11px] font-semibold dark:fill-zinc-100"
                >
                  {room.code}
                </text>
                <text
                  x={room.svgRect.x + room.svgRect.width / 2}
                  y={room.svgRect.y + room.svgRect.height / 2 + 11}
                  textAnchor="middle"
                  className="fill-zinc-500 text-[9px] dark:fill-zinc-400"
                >
                  {room.name.length > 22 ? `${room.name.slice(0, 20)}…` : room.name}
                </text>
                {isDestination && (
                  <g>
                    <rect
                      x={room.svgRect.x + room.svgRect.width - 42}
                      y={room.svgRect.y + 6}
                      width={36}
                      height={15}
                      rx={7.5}
                      className="fill-emerald-600"
                    />
                    <text
                      x={room.svgRect.x + room.svgRect.width - 24}
                      y={room.svgRect.y + 16.5}
                      textAnchor="middle"
                      className="fill-white text-[8px] font-bold"
                    >
                      DEST
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Indoor A* Route Path */}
          {indoorRoutePoints.length >= 2 && (
            <polyline
              points={indoorRoutePoints.join(' ')}
              fill="none"
              stroke="#007AFF"
              strokeWidth={4}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="7 6"
            />
          )}

          {/* QR Anchors on this floor */}
          {floorAnchors.map((anchor) => {
            const anchorNode = graph.nodes.find((n) => n.id === anchor.navNodeId);
            const cx = anchorNode?.svgX ?? 300;
            const cy = anchorNode?.svgY ?? 180;
            return (
              <g key={anchor.id}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={8}
                  className="fill-purple-600/20 stroke-purple-600"
                  strokeWidth={1.5}
                />
                <circle cx={cx} cy={cy} r={3.5} className="fill-purple-600" />
              </g>
            );
          })}

          {/* User Position Marker if on this floor */}
          {userIndoorNode?.svgX !== undefined && userIndoorNode?.svgY !== undefined && (
            <g>
              <circle
                cx={userIndoorNode.svgX}
                cy={userIndoorNode.svgY}
                r={13}
                className={isSim ? 'fill-purple-500/30' : 'fill-blue-500/25'}
              />
              <circle
                cx={userIndoorNode.svgX}
                cy={userIndoorNode.svgY}
                r={6.5}
                className={`${isSim ? 'fill-purple-600' : 'fill-blue-600'} stroke-white`}
                strokeWidth={2}
              />
            </g>
          )}
        </svg>

        {/* Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2.5 text-[11px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Accessibility className="h-3.5 w-3.5 text-emerald-500" /> Ramp / Lift
            </span>
            <span className="inline-flex items-center gap-1">
              <ArrowUpDown className="h-3.5 w-3.5 text-amber-500" /> Stairs
            </span>
            <span className="inline-flex items-center gap-1">
              <QrCode className="h-3.5 w-3.5 text-purple-500" /> QR Anchor
            </span>
            <span className="inline-flex items-center gap-1">
              <Flag className="h-3.5 w-3.5 text-emerald-600" /> Destination
            </span>
          </div>
          <span>Tap any room to inspect</span>
        </div>
      </div>
    </div>
  );
};
