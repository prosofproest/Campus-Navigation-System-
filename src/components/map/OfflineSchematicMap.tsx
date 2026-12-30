import React from 'react';
import { WifiOff } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';

export const OfflineSchematicMap: React.FC = () => {
  const {
    buildings,
    graph,
    closures,
    selectedBuildingId,
    selectBuilding,
    userPosition,
    activeRoute,
  } = useCampus();

  // Compute bounding box of outdoor nodes/buildings for clean schematic projection
  const outdoorNodes = graph.nodes.filter(
    (n) => n.environment === 'outdoor' && n.lat !== undefined && n.lng !== undefined
  );
  const allLats = [
    ...buildings.map((b) => b.coordinates.lat),
    ...outdoorNodes.map((n) => n.lat!),
  ];
  const allLngs = [
    ...buildings.map((b) => b.coordinates.lng),
    ...outdoorNodes.map((n) => n.lng!),
  ];

  const minLat = Math.min(...allLats) - 0.0004;
  const maxLat = Math.max(...allLats) + 0.0004;
  const minLng = Math.min(...allLngs) - 0.0004;
  const maxLng = Math.max(...allLngs) + 0.0004;

  const project = (lat: number, lng: number): { x: number; y: number } => {
    const x = 60 + ((lng - minLng) / Math.max(maxLng - minLng, 0.0001)) * 680;
    const y = 440 - ((lat - minLat) / Math.max(maxLat - minLat, 0.0001)) * 380;
    return { x, y };
  };

  const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
  const closedSet = new Set(closures.filter((c) => c.active).flatMap((c) => c.edgeIds));

  const routePoints =
    activeRoute?.found
      ? activeRoute.nodes
          .filter((n) => n.environment === 'outdoor' && n.lat !== undefined && n.lng !== undefined)
          .map((n) => {
            const pt = project(n.lat!, n.lng!);
            return `${pt.x},${pt.y}`;
          })
      : [];

  const userNode = graph.nodes.find((n) => n.id === userPosition.navNodeId);
  const userBuilding = userPosition.buildingId
    ? buildings.find((b) => b.id === userPosition.buildingId)
    : null;
  const userCoords =
    userNode?.lat !== undefined && userNode?.lng !== undefined
      ? project(userNode.lat, userNode.lng)
      : userBuilding
        ? project(userBuilding.coordinates.lat, userBuilding.coordinates.lng)
        : null;

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-zinc-100 p-3 pt-20 pb-28 dark:bg-zinc-950 md:pb-8">
      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
        <WifiOff className="h-3.5 w-3.5" />
        Offline Schematic Map · Local A* Routing Active
      </div>

      <div className="w-full max-w-4xl overflow-hidden rounded-3xl border border-zinc-200/80 bg-white p-2 shadow-lg dark:border-zinc-800 dark:bg-zinc-900">
        <svg
          viewBox="0 0 800 500"
          className="h-auto max-h-[60vh] w-full select-none"
          role="img"
          aria-label="Offline Campus Schematic Map"
        >
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="offline-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                className="stroke-zinc-100 dark:stroke-zinc-800/70"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="800" height="500" fill="url(#offline-grid)" rx="16" />

          {/* Outdoor Walkways */}
          {graph.edges.map((edge) => {
            const from = nodeMap.get(edge.from);
            const to = nodeMap.get(edge.to);
            if (
              from?.environment !== 'outdoor' ||
              to?.environment !== 'outdoor' ||
              from.lat === undefined ||
              from.lng === undefined ||
              to.lat === undefined ||
              to.lng === undefined
            ) {
              return null;
            }
            const p1 = project(from.lat, from.lng);
            const p2 = project(to.lat, to.lng);
            const isClosed = closedSet.has(edge.id);
            return (
              <line
                key={edge.id}
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                className={
                  isClosed
                    ? 'stroke-red-500'
                    : 'stroke-zinc-300 dark:stroke-zinc-700'
                }
                strokeWidth={isClosed ? 3 : 2}
                strokeDasharray={isClosed ? '4 4' : undefined}
              />
            );
          })}

          {/* Active A* Outdoor Route */}
          {routePoints.length >= 2 && (
            <polyline
              points={routePoints.join(' ')}
              fill="none"
              stroke="#007AFF"
              strokeWidth={5}
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeDasharray="8 7"
            />
          )}

          {/* Building Footprints & Markers */}
          {buildings.map((b) => {
            const pt = project(b.coordinates.lat, b.coordinates.lng);
            const isSelected = b.id === selectedBuildingId;
            const polyPts = b.polygon?.length
              ? b.polygon
                  .map(([lat, lng]) => {
                    const p = project(lat, lng);
                    return `${p.x},${p.y}`;
                  })
                  .join(' ')
              : null;
            return (
              <g
                key={b.id}
                onClick={() => selectBuilding(b.id, false)}
                className="cursor-pointer"
              >
                {polyPts && (
                  <polygon
                    points={polyPts}
                    className={
                      isSelected
                        ? 'fill-blue-500/30 stroke-blue-600'
                        : 'fill-blue-500/15 stroke-blue-500/60'
                    }
                    strokeWidth={2}
                  />
                )}
                <rect
                  x={pt.x - 44}
                  y={pt.y - 14}
                  width={88}
                  height={28}
                  rx={14}
                  className={
                    isSelected
                      ? 'fill-blue-600 stroke-white'
                      : 'fill-white stroke-zinc-300 dark:fill-zinc-800 dark:stroke-zinc-600'
                  }
                  strokeWidth={2}
                />
                <text
                  x={pt.x}
                  y={pt.y + 4}
                  textAnchor="middle"
                  className={
                    isSelected
                      ? 'fill-white text-[10px] font-bold'
                      : 'fill-zinc-800 text-[10px] font-semibold dark:fill-zinc-100'
                  }
                >
                  {b.shortName}
                </text>
              </g>
            );
          })}

          {/* User Position */}
          {userCoords && (
            <g>
              <circle
                cx={userCoords.x}
                cy={userCoords.y}
                r={12}
                className={
                  userPosition.source === 'simulated'
                    ? 'fill-purple-500/30'
                    : 'fill-blue-500/30'
                }
              />
              <circle
                cx={userCoords.x}
                cy={userCoords.y}
                r={6}
                className={`${
                  userPosition.source === 'simulated' ? 'fill-purple-600' : 'fill-blue-600'
                } stroke-white`}
                strokeWidth={2}
              />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
};
