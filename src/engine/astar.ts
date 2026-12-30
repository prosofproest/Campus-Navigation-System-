import type { NavEdge, NavNode, NavigationGraph, RouteResult, RouteStep } from '../types/campus.ts';

const EARTH_RADIUS_M = 6371000;
const WALK_SPEED_MPS = 1.25;
const INDOOR_SVG_TO_METERS = 0.08;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const rLat1 = toRad(lat1);
  const rLat2 = toRad(lat2);
  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function geometricDistance(a: NavNode, b: NavNode): number {
  if (
    a.environment === 'outdoor' &&
    b.environment === 'outdoor' &&
    a.lat !== undefined &&
    a.lng !== undefined &&
    b.lat !== undefined &&
    b.lng !== undefined
  ) {
    return haversineMeters(a.lat, a.lng, b.lat, b.lng);
  }

  if (
    a.environment === 'indoor' &&
    b.environment === 'indoor' &&
    a.floorId === b.floorId &&
    a.svgX !== undefined &&
    a.svgY !== undefined &&
    b.svgX !== undefined &&
    b.svgY !== undefined
  ) {
    return Math.hypot(b.svgX - a.svgX, b.svgY - a.svgY) * INDOOR_SVG_TO_METERS;
  }

  return 0;
}

/**
 * Admissible and consistent heuristic between two navigation nodes in meters.
 * Always <= effectiveEdgeWeight(a, b) on direct edges and satisfies triangle inequality
 * within the same environment/floor, and 0 across environment/floor boundaries.
 */
function estimateHeuristic(a: NavNode, b: NavNode): number {
  return geometricDistance(a, b);
}

/**
 * Ensures every edge weight is at least its geometric lower bound so the
 * A* heuristic remains strictly admissible and consistent.
 */
function effectiveEdgeCost(from: NavNode, to: NavNode, edge: NavEdge): number {
  const geo = geometricDistance(from, to);
  return Math.max(edge.distanceMeters, Math.round(geo));
}

function buildAdjacency(
  graph: NavigationGraph,
  accessibleOnly: boolean,
  blockedSet: Set<string>,
  nodeMap: Map<string, NavNode>
): Map<string, Array<{ to: string; edge: NavEdge; cost: number }>> {
  const adj = new Map<string, Array<{ to: string; edge: NavEdge; cost: number }>>();

  for (const node of graph.nodes) {
    adj.set(node.id, []);
  }

  for (const edge of graph.edges) {
    if (blockedSet.has(edge.id)) continue;
    if (accessibleOnly && !edge.accessible) continue;
    const fromNode = nodeMap.get(edge.from);
    const toNode = nodeMap.get(edge.to);
    if (!fromNode || !toNode) continue;

    const cost = effectiveEdgeCost(fromNode, toNode, edge);
    adj.get(edge.from)?.push({ to: edge.to, edge, cost });
    if (edge.bidirectional) {
      adj.get(edge.to)?.push({ to: edge.from, edge, cost });
    }
  }

  return adj;
}

function describeTransition(
  from: NavNode,
  to: NavNode,
  cost: number,
  edge: NavEdge,
  floorLabels?: Record<string, string>
): { instruction: string; isFloorTransition: boolean } {
  const targetFloor = to.floorId ? floorLabels?.[to.floorId] : undefined;
  const floorChanged =
    from.environment === 'indoor' &&
    to.environment === 'indoor' &&
    from.floorId &&
    to.floorId &&
    from.floorId !== to.floorId;

  if (edge.kind === 'elevator') {
    const destText = targetFloor ? ` to ${targetFloor}` : '';
    return {
      instruction: `Take ${to.label}${destText} (${cost} m)`,
      isFloorTransition: Boolean(floorChanged),
    };
  }
  if (edge.kind === 'stairs') {
    const destText = targetFloor ? ` to ${targetFloor}` : '';
    return {
      instruction: `Use ${to.label}${destText} (${cost} m)`,
      isFloorTransition: Boolean(floorChanged),
    };
  }
  if (edge.kind === 'ramp') {
    return {
      instruction: `Follow ${to.label} (${cost} m)`,
      isFloorTransition: false,
    };
  }
  if (edge.kind === 'entrance') {
    if (from.environment === 'outdoor' && to.environment === 'indoor') {
      return {
        instruction: `Enter building toward ${to.label} (${cost} m)`,
        isFloorTransition: false,
      };
    }
    if (from.environment === 'indoor' && to.environment === 'outdoor') {
      return {
        instruction: `Exit building to ${to.label} (${cost} m)`,
        isFloorTransition: false,
      };
    }
  }
  return {
    instruction: `Proceed to ${to.label} (${cost} m)`,
    isFloorTransition: false,
  };
}

export interface FindRouteOptions {
  accessibleOnly?: boolean;
  blockedEdgeIds?: string[];
  floorLabels?: Record<string, string>;
}

function runAStarCore(
  graph: NavigationGraph,
  startNodeId: string,
  endNodeId: string,
  accessibleOnly: boolean,
  blockedEdgeIds: string[],
  floorLabels?: Record<string, string>
): RouteResult {
  const nodeMap = new Map<string, NavNode>(graph.nodes.map((n: NavNode) => [n.id, n]));
  const startNode = nodeMap.get(startNodeId);
  const endNode = nodeMap.get(endNodeId);

  if (!startNode || !endNode) {
    return {
      found: false,
      startNodeId,
      endNodeId,
      accessibleOnly,
      totalDistanceMeters: 0,
      estimatedMinutes: 0,
      nodeIds: [],
      nodes: [],
      steps: [],
      reason: 'Selected start or destination does not exist in the campus graph.',
    };
  }

  if (startNodeId === endNodeId) {
    return {
      found: true,
      startNodeId,
      endNodeId,
      accessibleOnly,
      totalDistanceMeters: 0,
      estimatedMinutes: 0,
      nodeIds: [startNodeId],
      nodes: [startNode],
      steps: [
        {
          nodeId: startNode.id,
          instruction: `You are at ${startNode.label}`,
          distanceMeters: 0,
          environment: startNode.environment,
          buildingId: startNode.buildingId,
          floorId: startNode.floorId,
          floorLabel: startNode.floorId ? floorLabels?.[startNode.floorId] : undefined,
          accessible: startNode.accessible,
        },
      ],
    };
  }

  const blockedSet = new Set(blockedEdgeIds);
  const adj = buildAdjacency(graph, accessibleOnly, blockedSet, nodeMap);

  const openSet = new Set<string>([startNodeId]);
  const cameFrom = new Map<string, { prevId: string; edge: NavEdge; cost: number }>();
  const gScore = new Map<string, number>([[startNodeId, 0]]);
  const fScore = new Map<string, number>([
    [startNodeId, estimateHeuristic(startNode, endNode)],
  ]);

  while (openSet.size > 0) {
    let currentId: string | null = null;
    let lowestF = Infinity;

    for (const id of openSet) {
      const score = fScore.get(id) ?? Infinity;
      if (score < lowestF) {
        lowestF = score;
        currentId = id;
      }
    }

    if (!currentId) break;

    if (currentId === endNodeId) {
      const nodeIds: string[] = [currentId];
      const edgesUsed: Array<{ edge: NavEdge; cost: number }> = [];
      let cursor = currentId;

      while (cameFrom.has(cursor)) {
        const entry = cameFrom.get(cursor)!;
        edgesUsed.unshift({ edge: entry.edge, cost: entry.cost });
        nodeIds.unshift(entry.prevId);
        cursor = entry.prevId;
      }

      const nodes = nodeIds.map((id) => nodeMap.get(id)!);
      const totalDistanceMeters = edgesUsed.reduce((sum, e) => sum + e.cost, 0);
      const estimatedMinutes = Math.max(1, Math.round(totalDistanceMeters / WALK_SPEED_MPS / 60));

      const steps: RouteStep[] = [
        {
          nodeId: nodes[0].id,
          instruction: `Start at ${nodes[0].label}`,
          distanceMeters: 0,
          environment: nodes[0].environment,
          buildingId: nodes[0].buildingId,
          floorId: nodes[0].floorId,
          floorLabel: nodes[0].floorId ? floorLabels?.[nodes[0].floorId] : undefined,
          accessible: nodes[0].accessible,
        },
      ];

      for (let i = 0; i < edgesUsed.length; i++) {
        const from = nodes[i];
        const to = nodes[i + 1];
        const { edge, cost } = edgesUsed[i];
        const { instruction, isFloorTransition } = describeTransition(
          from,
          to,
          cost,
          edge,
          floorLabels
        );
        steps.push({
          nodeId: to.id,
          instruction,
          distanceMeters: cost,
          environment: to.environment,
          buildingId: to.buildingId,
          floorId: to.floorId,
          floorLabel: to.floorId ? floorLabels?.[to.floorId] : undefined,
          kind: edge.kind,
          accessible: edge.accessible,
          isFloorTransition,
          verificationStatus: edge.verificationStatus,
        });
      }

      const unverifiedSegmentCount = edgesUsed.filter(({ edge }) => {
        if (edge.isDemoData && !edge.verificationStatus) return false;
        return (
          edge.verificationStatus !== 'physically_verified' &&
          edge.verificationStatus !== 'demonstration_only'
        );
      }).length;

      steps.push({
        nodeId: endNode.id,
        instruction: `Arrive at ${endNode.label}`,
        distanceMeters: 0,
        environment: endNode.environment,
        buildingId: endNode.buildingId,
        floorId: endNode.floorId,
        floorLabel: endNode.floorId ? floorLabels?.[endNode.floorId] : undefined,
        accessible: endNode.accessible,
      });

      return {
        found: true,
        startNodeId,
        endNodeId,
        accessibleOnly,
        totalDistanceMeters,
        estimatedMinutes,
        nodeIds,
        nodes,
        steps,
        hasUnverifiedSegments: unverifiedSegmentCount > 0,
        unverifiedSegmentCount,
      };
    }

    openSet.delete(currentId);
    const currentG = gScore.get(currentId) ?? Infinity;
    const neighbors = adj.get(currentId) ?? [];

    for (const { to, edge, cost } of neighbors) {
      const neighborNode = nodeMap.get(to);
      if (!neighborNode) continue;
      if (accessibleOnly && !neighborNode.accessible && to !== endNodeId) continue;

      const tentativeG = currentG + cost;
      if (tentativeG < (gScore.get(to) ?? Infinity)) {
        cameFrom.set(to, { prevId: currentId, edge, cost });
        gScore.set(to, tentativeG);
        fScore.set(to, tentativeG + estimateHeuristic(neighborNode, endNode));
        openSet.add(to);
      }
    }
  }

  return {
    found: false,
    startNodeId,
    endNodeId,
    accessibleOnly,
    totalDistanceMeters: 0,
    estimatedMinutes: 0,
    nodeIds: [],
    nodes: [],
    steps: [],
    reason: accessibleOnly
      ? 'No step-free accessible route found between these points.'
      : 'No connected path found between these points.',
  };
}

export function findRoute(
  graph: NavigationGraph,
  startNodeId: string,
  endNodeId: string,
  options: FindRouteOptions = {}
): RouteResult {
  const accessibleOnly = Boolean(options.accessibleOnly);
  const blockedEdgeIds = options.blockedEdgeIds ?? [];

  const result = runAStarCore(
    graph,
    startNodeId,
    endNodeId,
    accessibleOnly,
    blockedEdgeIds,
    options.floorLabels
  );

  // If blocked by temporary closures, check if a route would otherwise exist
  if (!result.found && blockedEdgeIds.length > 0) {
    const withoutClosures = runAStarCore(
      graph,
      startNodeId,
      endNodeId,
      accessibleOnly,
      [],
      options.floorLabels
    );
    if (withoutClosures.found) {
      return {
        ...result,
        blockedByClosures: true,
        reason: 'Route unavailable due to active temporary route closure(s). Clear closures or choose another path.',
      };
    }
  }

  return result;
}

export function findNearestOutdoorNode(
  graph: NavigationGraph,
  lat: number,
  lng: number,
  accessibleOnly = false
): { node: NavNode; distanceMeters: number } | null {
  let best: { node: NavNode; distanceMeters: number } | null = null;
  for (const node of graph.nodes) {
    if (node.environment !== 'outdoor' || node.lat === undefined || node.lng === undefined) {
      continue;
    }
    if (accessibleOnly && !node.accessible) continue;
    const d = haversineMeters(lat, lng, node.lat, node.lng);
    if (!best || d < best.distanceMeters) {
      best = { node, distanceMeters: Math.round(d) };
    }
  }
  return best;
}

export function distanceToRouteMeters(
  route: RouteResult,
  lat: number,
  lng: number
): number {
  let minDist = Infinity;
  for (const node of route.nodes) {
    if (node.environment === 'outdoor' && node.lat !== undefined && node.lng !== undefined) {
      const d = haversineMeters(lat, lng, node.lat, node.lng);
      if (d < minDist) minDist = d;
    }
  }
  return minDist;
}
