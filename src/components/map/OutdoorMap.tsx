import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { DEMO_DATA_META } from '../../data/demoMeta';
import { useCampus } from '../../context/CampusContext';
import { getEventStatus } from '../../utils/ics';
import { OfflineSchematicMap } from './OfflineSchematicMap';
import type { BuildingCategory } from '../../types/campus';

const CATEGORY_COLOR: Record<BuildingCategory, string> = {
  gate: '#007AFF',
  admin: '#5856D6',
  academic: '#0A84FF',
  lab: '#FF2D55',
  library: '#34C759',
  auditorium: '#AF52DE',
  dining: '#FF9500',
  hostel: '#30B0C7',
  sports: '#32ADE6',
};

export const OutdoorMap: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const routeLayerRef = useRef<L.LayerGroup | null>(null);

  const {
    dataMode,
    theme,
    buildings,
    events,
    graph,
    closures,
    selectedBuildingId,
    selectBuilding,
    userPosition,
    gpsState,
    activeRoute,
    isNavigating,
    isOnline,
    recenterTrigger,
    zoomTrigger,
    surveyPickMode,
    setSurveyPickedCoords,
    surveyPickedCoords,
    surveyWaypoints,
    addSurveyWaypoint,
    showToast,
  } = useCampus();

  const [tilesFailed, setTilesFailed] = useState(false);
  const [viewportTick, setViewportTick] = useState(0);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [DEMO_DATA_META.demoCampusCenter.lat, DEMO_DATA_META.demoCampusCenter.lng],
      zoom: DEMO_DATA_META.demoCampusCenter.zoom,
      zoomControl: false,
      touchZoom: true,
      bounceAtZoomLimits: false,
      zoomAnimation: false,
      fadeAnimation: false,
      markerZoomAnimation: false,
    });

    map.on('zoomend moveend', () => {
      setViewportTick((t) => t + 1);
    });

    const markersLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    markersLayerRef.current = markersLayer;
    routeLayerRef.current = routeLayer;

    const resizeObserver = new ResizeObserver(() => {
      if (mapRef.current && containerRef.current?.isConnected) {
        map.invalidateSize({ animate: false });
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.stop();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      routeLayerRef.current = null;
    };
  }, []);

  // Map click handler for Admin Field Survey (mark entrance or draw pathway)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const handleClick = (e: L.LeafletMouseEvent) => {
      if (surveyPickMode === 'mark_entrance') {
        const pt = {
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        };
        setSurveyPickedCoords(pt);
        showToast(`Marked entrance: ${pt.lat}, ${pt.lng}`);
      } else if (surveyPickMode === 'draw_pathway') {
        const pt = {
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        };
        addSurveyWaypoint(pt);
      }
    };

    map.on('click', handleClick);
    return () => {
      map.off('click', handleClick);
    };
  }, [surveyPickMode, setSurveyPickedCoords, addSurveyWaypoint, showToast]);

  // Render survey picked entrance & drawn/recorded waypoints
  useEffect(() => {
    const layer = routeLayerRef.current;
    if (!layer) return;

    if (surveyPickedCoords) {
      const pin = L.divIcon({
        className: 'aiet-survey-pin',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:#F59E0B;border:3px solid #ffffff;box-shadow:0 2px 10px rgba(245,158,11,0.65);transform:translate(-50%,-50%);"></div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([surveyPickedCoords.lat, surveyPickedCoords.lng], { icon: pin, zIndexOffset: 1100 })
        .bindTooltip('Surveyed Entrance Pin', { direction: 'top' })
        .addTo(layer);
    }

    if (surveyWaypoints.length > 0) {
      const latlngs = surveyWaypoints.map((w) => [w.lat, w.lng] as [number, number]);
      if (latlngs.length >= 2) {
        L.polyline(latlngs, {
          color: '#10B981',
          weight: 4,
          dashArray: '6 5',
          opacity: 0.95,
        }).addTo(layer);
      }
      latlngs.forEach((pt, i) => {
        L.circleMarker(pt, {
          radius: 5,
          color: '#ffffff',
          fillColor: '#10B981',
          fillOpacity: 1,
          weight: 1.5,
        })
          .bindTooltip(`Survey Pt ${i + 1}`)
          .addTo(layer);
      });
    }
  }, [surveyPickedCoords, surveyWaypoints, activeRoute]);

  // Switch light/dark basemap tiles
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

    const layer = L.tileLayer(tileUrl, {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    });
    layer.on('tileerror', () => {
      if (!navigator.onLine) setTilesFailed(true);
    });
    layer.on('tileload', () => setTilesFailed(false));
    layer.addTo(map);

    tileLayerRef.current = layer;
  }, [theme]);

  // Render building markers, GPS accuracy ring, and user position
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    const activeEventCounts = new Map<string, number>();
    for (const evt of events) {
      if (getEventStatus(evt) !== 'completed') {
        activeEventCounts.set(evt.buildingId, (activeEventCounts.get(evt.buildingId) ?? 0) + 1);
      }
    }

    const mapSize = map.getSize();
    const placedBoxes: Array<{ left: number; top: number; right: number; bottom: number }> = [];
    const hasBottomCard = Boolean(activeRoute || selectedBuildingId);

    const overlapsUiOrPlaced = (box: { left: number; top: number; right: number; bottom: number }) => {
      if (box.top < 146) return true;
      if (box.right > mapSize.x - 74 && box.top < 340) return true;
      if (hasBottomCard && box.bottom > mapSize.y - 205) return true;
      return placedBoxes.some(
        (b) => !(box.right < b.left || box.left > b.right || box.bottom < b.top || box.top > b.bottom)
      );
    };

    const sortedBuildings = [...buildings].sort((a, b) => {
      if (a.id === selectedBuildingId) return -1;
      if (b.id === selectedBuildingId) return 1;
      return (activeEventCounts.get(b.id) ?? 0) - (activeEventCounts.get(a.id) ?? 0);
    });

    sortedBuildings.forEach((bldg) => {
      const isSelected = bldg.id === selectedBuildingId;
      const color = CATEGORY_COLOR[bldg.category] ?? '#007AFF';

      if (bldg.polygon && bldg.polygon.length >= 3) {
        const poly = L.polygon(bldg.polygon, {
          color: isSelected ? '#ffffff' : color,
          weight: isSelected ? 2.5 : 1.5,
          fillColor: color,
          fillOpacity: isSelected ? 0.42 : 0.22,
        });
        poly.on('click', () => selectBuilding(bldg.id, false));
        poly.addTo(layer);
      }

      const pt = map.latLngToContainerPoint([bldg.coordinates.lat, bldg.coordinates.lng]);
      const nearRightControls = pt.x > mapSize.x - 115 && pt.y < 360;
      const estW = Math.max(58, bldg.shortName.length * 6.4 + 26);
      const estH = 24;
      const box = {
        left: nearRightControls ? pt.x - estW - 6 : pt.x - estW / 2 - 4,
        right: nearRightControls ? pt.x + 4 : pt.x + estW / 2 + 4,
        top: pt.y - estH / 2 - 4,
        bottom: pt.y + estH / 2 + 4,
      };
      const showFullLabel = isSelected || !overlapsUiOrPlaced(box);
      if (showFullLabel) {
        placedBoxes.push(box);
      }

      const evtCount = activeEventCounts.get(bldg.id) ?? 0;
      const evtBadge =
        evtCount > 0
          ? `<span style="margin-left:2px;padding:1px 4px;border-radius:9999px;background:#FF9500;color:#fff;font-size:8.5px;font-weight:700;">${evtCount}</span>`
          : '';

      const pillTransform = nearRightControls
        ? `translate(-100%, -50%) scale(${isSelected ? 1.05 : 1})`
        : `translate(-50%, -50%) scale(${isSelected ? 1.05 : 1})`;

      const icon = L.divIcon({
        className: 'aiet-building-pin',
        html: showFullLabel
          ? `
          <div style="
            display:inline-flex;
            align-items:center;
            gap:5px;
            padding:3px 8px;
            border-radius:9999px;
            background:${isSelected ? color : theme === 'dark' ? 'rgba(24,24,27,0.92)' : 'rgba(255,255,255,0.95)'};
            color:${isSelected ? '#ffffff' : theme === 'dark' ? '#f4f4f5' : '#18181b'};
            border:1.5px solid ${isSelected ? '#ffffff' : color};
            box-shadow:0 2px 8px rgba(0,0,0,0.16);
            font-size:10px;
            font-weight:600;
            white-space:nowrap;
            transform:${pillTransform};
          ">
            <span style="width:5.5px;height:5.5px;border-radius:9999px;background:${isSelected ? '#ffffff' : color};display:inline-block;"></span>
            <span>${bldg.shortName}</span>
            ${evtBadge}
          </div>
        `
          : `
          <div style="
            width:12px;
            height:12px;
            border-radius:9999px;
            background:${color};
            border:2px solid #ffffff;
            box-shadow:0 2px 6px rgba(0,0,0,0.28);
            transform:translate(-50%, -50%);
          "></div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([bldg.coordinates.lat, bldg.coordinates.lng], {
        icon,
        zIndexOffset: isSelected ? 600 : showFullLabel ? 200 : 100,
      });
      if (!showFullLabel || evtCount > 0) {
        marker.bindTooltip(
          evtCount > 0 ? `${bldg.name} · ${evtCount} event(s)` : bldg.name,
          { direction: 'top', offset: [0, -10] }
        );
      }
      marker.on('click', () => {
        selectBuilding(bldg.id, false);
      });
      marker.addTo(layer);
    });

    // Real GPS accuracy circle & pin (distinct from simulated position)
    if (
      gpsState.status === 'active' &&
      gpsState.lat !== undefined &&
      gpsState.lng !== undefined
    ) {
      L.circle([gpsState.lat, gpsState.lng], {
        radius: Math.min(gpsState.accuracyMeters ?? 15, 120),
        color: '#34C759',
        fillColor: '#34C759',
        fillOpacity: 0.14,
        weight: 1.5,
      }).addTo(layer);

      const gpsPin = L.divIcon({
        className: 'aiet-gps-pin',
        html: `
          <div style="width:14px;height:14px;border-radius:9999px;background:#34C759;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(52,199,89,0.55);transform:translate(-50%,-50%);"></div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker([gpsState.lat, gpsState.lng], { icon: gpsPin, zIndexOffset: 950 })
        .bindTooltip(`Real GPS (±${gpsState.accuracyMeters ?? '?'} m)`, {
          direction: 'top',
          offset: [0, -8],
        })
        .addTo(layer);
    }

    // Active campus/simulated user position marker
    const userNode = graph.nodes.find((n) => n.id === userPosition.navNodeId);
    let userLatLng: [number, number] | null = null;
    if (userNode?.lat !== undefined && userNode?.lng !== undefined) {
      userLatLng = [userNode.lat, userNode.lng];
    } else if (userPosition.buildingId) {
      const bldg = buildings.find((b) => b.id === userPosition.buildingId);
      if (bldg) userLatLng = [bldg.coordinates.lat, bldg.coordinates.lng];
    }

    if (userLatLng) {
      const isSim = userPosition.source === 'simulated';
      const isLiveGps = userPosition.source === 'gps' && gpsState.status === 'active';
      const overlapsBuildingPin = buildings.some(
        (b) =>
          Math.abs(b.coordinates.lat - userLatLng![0]) < 0.00018 &&
          Math.abs(b.coordinates.lng - userLatLng![1]) < 0.00018
      );
      const startTransform = overlapsBuildingPin
        ? 'translate(-50%, calc(-100% - 16px))'
        : 'translate(-50%, -50%)';

      const userIcon = L.divIcon({
        className: 'aiet-user-pin',
        html: isLiveGps
          ? `
          <div style="position:relative;width:22px;height:22px;transform:translate(-50%,-50%);">
            <div class="user-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(52,199,89,0.38);"></div>
            <div style="position:absolute;inset:3px;border-radius:9999px;background:#34C759;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(52,199,89,0.5);"></div>
          </div>
        `
          : isSim
            ? `
          <div style="position:relative;width:22px;height:22px;transform:translate(-50%,-50%);">
            <div class="user-pulse-ring" style="position:absolute;inset:0;border-radius:9999px;background:rgba(175,82,222,0.4);"></div>
            <div style="position:absolute;inset:3px;border-radius:9999px;background:#AF52DE;border:2.5px solid #ffffff;box-shadow:0 2px 8px rgba(175,82,222,0.45);"></div>
          </div>
        `
            : `
          <div style="
            display:inline-flex;
            align-items:center;
            gap:4px;
            padding:3px 7px;
            border-radius:9999px;
            background:#4F46E5;
            color:#ffffff;
            border:2px solid #ffffff;
            box-shadow:0 2px 8px rgba(79,70,229,0.45);
            font-size:9.5px;
            font-weight:700;
            white-space:nowrap;
            transform:${startTransform};
          ">${userPosition.source === 'qr' ? 'QR Start' : userPosition.source === 'manual' ? 'Start' : 'Default Gate'}</div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });
      L.marker(userLatLng, { icon: userIcon, zIndexOffset: 1000 })
        .bindTooltip(
          isSim
            ? `Simulated: ${userPosition.label}`
            : isLiveGps
              ? `Live GPS (±${gpsState.accuracyMeters ?? '?'} m): ${userPosition.label}`
              : `Default Start (not live GPS): ${userPosition.label}`,
          { direction: 'top', offset: [0, -10] }
        )
        .addTo(layer);
    }
  }, [
    buildings,
    events,
    graph.nodes,
    selectedBuildingId,
    activeRoute,
    viewportTick,
    theme,
    userPosition,
    gpsState,
    selectBuilding,
  ]);

  // Fit map to actual campus extent within visible area (accounting for search bar & bottom nav/cards)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || buildings.length === 0 || isNavigating) return;
    const pts: Array<[number, number]> = [];
    for (const b of buildings) {
      if (b.polygon?.length) {
        pts.push(...b.polygon);
      } else {
        pts.push([b.coordinates.lat, b.coordinates.lng]);
      }
    }
    if (pts.length >= 2) {
      const vp = map.getSize();
      const topPad = Math.min(185, Math.max(150, Math.round(vp.y * 0.24)));
      const bottomPad = activeRoute
        ? Math.max(320, Math.round(vp.y * 0.5))
        : selectedBuildingId
          ? Math.max(220, Math.round(vp.y * 0.3))
          : 48;
      map.fitBounds(L.latLngBounds(pts), {
        paddingTopLeft: [32, topPad],
        paddingBottomRight: [88, bottomPad],
        maxZoom: 18,
        animate: false,
      });
    }
  }, [dataMode, buildings, isNavigating]);

  // Pan smoothly when a building is selected (unless actively navigating)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBuildingId || isNavigating || !isOnline || tilesFailed) return;
    const bldg = buildings.find((b) => b.id === selectedBuildingId);
    if (!bldg) return;
    map.panTo([bldg.coordinates.lat, bldg.coordinates.lng], { animate: false });
  }, [selectedBuildingId, buildings, isNavigating, isOnline, tilesFailed]);

  // Recenter trigger
  useEffect(() => {
    const map = mapRef.current;
    if (!map || recenterTrigger === 0) return;

    const userNode = graph.nodes.find((n) => n.id === userPosition.navNodeId);
    if (userNode?.lat !== undefined && userNode?.lng !== undefined) {
      map.setView([userNode.lat, userNode.lng], 18, { animate: true });
      return;
    }
    if (gpsState.status === 'active' && gpsState.lat !== undefined && gpsState.lng !== undefined) {
      map.setView([gpsState.lat, gpsState.lng], 18, { animate: true });
      return;
    }
    map.setView(
      [DEMO_DATA_META.demoCampusCenter.lat, DEMO_DATA_META.demoCampusCenter.lng],
      DEMO_DATA_META.demoCampusCenter.zoom,
      { animate: true }
    );
  }, [recenterTrigger, graph.nodes, userPosition.navNodeId, gpsState]);

  // Zoom trigger
  useEffect(() => {
    const map = mapRef.current;
    if (!map || zoomTrigger.id === 0) return;
    if (zoomTrigger.delta > 0) map.zoomIn();
    else if (zoomTrigger.delta < 0) map.zoomOut();
  }, [zoomTrigger]);

  // Render outdoor A* route polyline and temporary closures
  useEffect(() => {
    const map = mapRef.current;
    const layer = routeLayerRef.current;
    if (!map || !layer) return;

    layer.clearLayers();

    // Draw closed outdoor edges in red dashed style
    const nodeMap = new Map(graph.nodes.map((n) => [n.id, n]));
    const activeClosureEdges = new Set(closures.filter((c) => c.active).flatMap((c) => c.edgeIds));
    for (const edge of graph.edges) {
      if (!activeClosureEdges.has(edge.id)) continue;
      const from = nodeMap.get(edge.from);
      const to = nodeMap.get(edge.to);
      if (
        from?.lat !== undefined &&
        from?.lng !== undefined &&
        to?.lat !== undefined &&
        to?.lng !== undefined
      ) {
        L.polyline(
          [
            [from.lat, from.lng],
            [to.lat, to.lng],
          ],
          { color: '#EF4444', weight: 4, dashArray: '4 6', opacity: 0.9 }
        ).addTo(layer);
      }
    }

    if (!activeRoute || !activeRoute.found) return;

    const coords: [number, number][] = [];
    for (const node of activeRoute.nodes) {
      if (node.lat !== undefined && node.lng !== undefined) {
        coords.push([node.lat, node.lng]);
      } else if (node.buildingId) {
        const b = buildings.find((item) => item.id === node.buildingId);
        if (b) {
          const last = coords[coords.length - 1];
          if (!last || last[0] !== b.coordinates.lat || last[1] !== b.coordinates.lng) {
            coords.push([b.coordinates.lat, b.coordinates.lng]);
          }
        }
      }
    }

    if (coords.length >= 2) {
      L.polyline(coords, {
        color: '#007AFF',
        weight: 7,
        opacity: 0.28,
      }).addTo(layer);

      const line = L.polyline(coords, {
        color: '#007AFF',
        weight: 3.5,
        opacity: 0.95,
        dashArray: '8 8',
      }).addTo(layer);

      if (!isNavigating) {
        const vp = map.getSize();
        const topPad = Math.min(190, Math.max(156, Math.round(vp.y * 0.24)));
        const bottomPad = Math.max(340, Math.round(vp.y * 0.52));
        map.fitBounds(line.getBounds(), {
          paddingTopLeft: [36, topPad],
          paddingBottomRight: [88, bottomPad],
          maxZoom: 18,
        });
      }
    }
  }, [activeRoute, buildings, closures, graph.edges, graph.nodes, isNavigating]);

  const showOfflineSchematic = !isOnline || tilesFailed;

  return (
    <div className="relative h-full w-full">
      <div
        ref={containerRef}
        className={showOfflineSchematic ? 'hidden' : 'h-full w-full'}
        aria-label="Interactive Campus Outdoor Map"
      />
      {showOfflineSchematic && <OfflineSchematicMap />}
    </div>
  );
};
