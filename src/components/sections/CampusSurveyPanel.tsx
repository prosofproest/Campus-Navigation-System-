import React, { useState } from 'react';
import {
  Accessibility,
  CheckCircle2,
  Compass,
  Crosshair,
  Footprints,
  MapPin,
  Plus,
  Route,
  Satellite,
  Square,
  Trash2,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { apiClient } from '../../utils/apiClient';
import type { Building } from '../../types/campus';

type SurveySubTab = 'entrance' | 'pathway' | 'room' | 'approve';

export const CampusSurveyPanel: React.FC = () => {
  const {
    dataMode,
    setDataMode,
    buildings,
    graph,
    rooms,
    facilityDirectory,
    gpsState,
    startGpsTracking,
    surveyPickMode,
    setSurveyPickMode,
    surveyPickedCoords,
    setSurveyPickedCoords,
    surveyWaypoints,
    clearSurveyWaypoints,
    isRecordingWalkPath,
    startWalkRecording,
    stopWalkRecording,
    refreshCampusFromServer,
    showToast,
  } = useCampus();

  const [subTab, setSubTab] = useState<SurveySubTab>('entrance');
  const [busy, setBusy] = useState(false);

  // Building / Entrance form
  const [bldgName, setBldgName] = useState('');
  const [bldgCode, setBldgCode] = useState('');
  const [bldgCategory, setBldgCategory] = useState<Building['category']>('academic');
  const [bldgAccessible, setBldgAccessible] = useState(false);
  const [bldgVerified, setBldgVerified] = useState(true);
  const [acceptedLat, setAcceptedLat] = useState<string>('');
  const [acceptedLng, setAcceptedLng] = useState<string>('');
  const [acceptedAcc, setAcceptedAcc] = useState<number | null>(null);

  // Pathway form
  const [fromNodeId, setFromNodeId] = useState('');
  const [toNodeId, setToNodeId] = useState('');
  const [pathLabel, setPathLabel] = useState('Campus Walkway');
  const [pathKind, setPathKind] = useState<'walkway' | 'ramp' | 'stairs'>('walkway');
  const [pathAccessible, setPathAccessible] = useState(false);
  const [pathVerified, setPathVerified] = useState(true);

  // Room & Floor form
  const [roomBuildingId, setRoomBuildingId] = useState('');
  const [floorNumber, setFloorNumber] = useState('0');
  const [floorLabel, setFloorLabel] = useState('Ground Floor');
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [roomDept, setRoomDept] = useState('');
  const [roomAccessible, setRoomAccessible] = useState(false);
  const [roomVerified, setRoomVerified] = useState(true);

  const accuracy = gpsState.accuracyMeters;
  const accuracyQuality =
    accuracy === undefined
      ? null
      : accuracy <= 10
        ? { label: `Good (±${accuracy} m)`, cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' }
        : accuracy <= 25
          ? { label: `Fair (±${accuracy} m)`, cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' }
          : { label: `Poor (±${accuracy} m) — Wait for better fix`, cls: 'bg-red-500/15 text-red-700 dark:text-red-300' };

  const acceptCurrentGps = () => {
    if (gpsState.status !== 'active' || gpsState.lat === undefined || gpsState.lng === undefined) {
      startGpsTracking();
      showToast('Acquiring GPS fix…');
      return;
    }
    setAcceptedLat(gpsState.lat.toFixed(6));
    setAcceptedLng(gpsState.lng.toFixed(6));
    setAcceptedAcc(gpsState.accuracyMeters ?? null);
    showToast(`Captured GPS (${gpsState.lat.toFixed(5)}, ${gpsState.lng.toFixed(5)})`);
  };

  const acceptMapPin = () => {
    if (!surveyPickedCoords) {
      setSurveyPickMode(surveyPickMode === 'mark_entrance' ? 'none' : 'mark_entrance');
      return;
    }
    setAcceptedLat(surveyPickedCoords.lat.toFixed(6));
    setAcceptedLng(surveyPickedCoords.lng.toFixed(6));
    setAcceptedAcc(null);
    setSurveyPickMode('none');
    showToast('Accepted tapped map coordinates');
  };

  const handleSaveEntrance = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(acceptedLat || surveyPickedCoords?.lat);
    const lng = Number(acceptedLng || surveyPickedCoords?.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat === 0) {
      showToast('Capture GPS or tap map to set entrance coordinates first.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.surveyBuildingEntrance({
        name: bldgName.trim(),
        code: bldgCode.trim(),
        category: bldgCategory,
        lat,
        lng,
        accuracyMeters: acceptedAcc,
        accessible: bldgAccessible,
        verificationStatus: bldgVerified ? 'physically_verified' : 'pending_verification',
      });
      await refreshCampusFromServer();
      if (dataMode !== 'real') setDataMode('real');
      setBldgName('');
      setBldgCode('');
      setAcceptedLat('');
      setAcceptedLng('');
      setSurveyPickedCoords(null);
      showToast('Saved surveyed building & entrance to SQLite.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save entrance');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveWaypointsPath = async () => {
    if (surveyWaypoints.length < 2) {
      showToast('Record or draw at least 2 points first.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.surveyPathway({
        label: pathLabel.trim() || 'Surveyed Path',
        waypoints: surveyWaypoints,
        kind: pathKind,
        accessible: pathAccessible,
        verificationStatus: pathVerified ? 'physically_verified' : 'pending_verification',
      });
      await refreshCampusFromServer();
      clearSurveyWaypoints();
      setSurveyPickMode('none');
      if (isRecordingWalkPath) stopWalkRecording();
      showToast('Saved surveyed pathway to SQLite.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save pathway');
    } finally {
      setBusy(false);
    }
  };

  const handleConnectNodes = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fromNodeId || !toNodeId || fromNodeId === toNodeId) {
      showToast('Select two different navigation nodes.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.surveyPathway({
        fromNodeId,
        toNodeId,
        kind: pathKind,
        accessible: pathAccessible,
        verificationStatus: pathVerified ? 'physically_verified' : 'pending_verification',
      });
      await refreshCampusFromServer();
      showToast('Connected nodes with surveyed pathway.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to connect nodes');
    } finally {
      setBusy(false);
    }
  };

  const handleSaveRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetBldg = roomBuildingId || buildings[0]?.id;
    if (!targetBldg) {
      showToast('Select a building first.');
      return;
    }
    setBusy(true);
    try {
      await apiClient.surveyRoom({
        buildingId: targetBldg,
        floorNumber: Number(floorNumber),
        floorLabel: floorLabel.trim() || `Floor ${floorNumber}`,
        name: roomName.trim(),
        code: roomCode.trim(),
        department: roomDept.trim() || undefined,
        accessible: roomAccessible,
        verificationStatus: roomVerified ? 'physically_verified' : 'pending_verification',
      });
      await refreshCampusFromServer();
      setRoomName('');
      setRoomCode('');
      showToast('Saved surveyed room & floor to SQLite.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save room');
    } finally {
      setBusy(false);
    }
  };

  const handleApproveEntity = async (
    entityType: 'building' | 'node' | 'edge' | 'room',
    id: string,
    approve: boolean
  ) => {
    try {
      await apiClient.verifySurveyEntity({
        entityType,
        id,
        verificationStatus: approve ? 'physically_verified' : 'pending_verification',
      });
      await refreshCampusFromServer();
      showToast(approve ? 'Marked as Physically Verified' : 'Marked Pending Verification');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Verification update failed');
    }
  };

  const pendingBuildings = buildings.filter(
    (b) => b.verificationStatus !== 'physically_verified'
  );
  const pendingEdges = graph.edges.filter(
    (e) => e.verificationStatus !== 'physically_verified'
  );
  const verifiedBuildingsCount = buildings.filter(
    (b) => !b.isDemoData && b.verificationStatus === 'physically_verified'
  ).length;
  const verifiedEdgesCount = graph.edges.filter(
    (e) => !e.isDemoData && e.verificationStatus === 'physically_verified'
  ).length;
  const verifiedRoomsCount = rooms.filter(
    (r) => !r.isDemoData && r.verificationStatus === 'physically_verified'
  ).length;
  const unmappedDirectory = facilityDirectory.filter((f) => !f.hasCoordinates).slice(0, 8);

  const prefillFacility = (item: (typeof facilityDirectory)[number]) => {
    const isBuildingLevel =
      item.category === 'hostel' ||
      item.category === 'dining' ||
      item.category === 'sports' ||
      item.category === 'auditorium' ||
      item.category === 'facility';
    if (isBuildingLevel) {
      setSubTab('entrance');
      setBldgName(item.name);
      setBldgCode(
        item.name
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 6)
          .toUpperCase()
      );
      if (
        item.category === 'hostel' ||
        item.category === 'dining' ||
        item.category === 'sports' ||
        item.category === 'auditorium' ||
        item.category === 'admin'
      ) {
        setBldgCategory(item.category);
      } else {
        setBldgCategory('academic');
      }
      showToast(`Prefilled "${item.name}". Stand at entrance & tap Capture GPS.`);
    } else {
      setSubTab('room');
      setRoomName(item.name);
      setRoomDept(item.name);
      setRoomCode(
        item.name
          .replace(/[^A-Za-z0-9]/g, '')
          .slice(0, 6)
          .toUpperCase()
      );
      showToast(`Prefilled "${item.name}". Select building/floor & save.`);
    }
  };

  return (
    <div className="space-y-3">
      {/* Guided Real-Campus Survey Progress */}
      <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/5 p-3 dark:bg-emerald-500/10">
        <p className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
          Guided Shobhavana Campus Survey
        </p>
        <p className="mt-0.5 text-[11px] text-emerald-800/80 dark:text-emerald-300/80">
          Verified: {verifiedBuildingsCount} buildings · {verifiedEdgesCount} pathways ·{' '}
          {verifiedRoomsCount} rooms
        </p>
        {unmappedDirectory.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {unmappedDirectory.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => prefillFacility(item)}
                className="rounded-full border border-emerald-600/30 bg-white px-2.5 py-1 text-[10px] font-semibold text-emerald-800 transition hover:bg-emerald-50 dark:border-emerald-500/30 dark:bg-zinc-900 dark:text-emerald-300"
              >
                + {item.name}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Live GPS Accuracy Banner */}
      <div className="rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Satellite className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Field Survey GPS
              </p>
              <p className="font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                {gpsState.status === 'active' && gpsState.lat !== undefined
                  ? `${gpsState.lat.toFixed(6)}, ${gpsState.lng?.toFixed(6)}`
                  : gpsState.status === 'locating'
                    ? 'Acquiring GPS…'
                    : 'GPS Off'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={acceptCurrentGps}
            className="rounded-full bg-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-700"
          >
            {gpsState.status === 'active' ? 'Capture GPS' : 'Enable GPS'}
          </button>
        </div>

        {accuracyQuality && (
          <div className="mt-2">
            <span className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${accuracyQuality.cls}`}>
              Accuracy: {accuracyQuality.label}
            </span>
          </div>
        )}
      </div>

      {/* Survey Sub-tabs */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'entrance', label: 'Entrance' },
            { id: 'pathway', label: 'Pathway' },
            { id: 'room', label: 'Room & Floor' },
            { id: 'approve', label: `Approve (${pendingBuildings.length + pendingEdges.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              subTab === t.id
                ? 'bg-emerald-600 text-white'
                : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {subTab === 'entrance' && (
        <form
          onSubmit={handleSaveEntrance}
          className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            <MapPin className="h-3.5 w-3.5 text-amber-500" /> Survey Building &amp; Entrance
          </p>

          <select
            value=""
            onChange={(e) => {
              const fac = facilityDirectory.find((f) => f.id === e.target.value);
              if (fac) {
                setBldgName(fac.name);
                setBldgCode(fac.id.replace('fac-', '').toUpperCase().slice(0, 8));
              }
            }}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            <option value="">Prefill from Unmapped Facility Directory…</option>
            {facilityDirectory
              .filter((f) => !f.hasCoordinates)
              .map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
          </select>

          <input
            type="text"
            required
            value={bldgName}
            onChange={(e) => setBldgName(e.target.value)}
            placeholder="Building / Facility Name"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-blue-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={bldgCode}
              onChange={(e) => setBldgCode(e.target.value)}
              placeholder="Code (e.g. AUD)"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <select
              value={bldgCategory}
              onChange={(e) => setBldgCategory(e.target.value as Building['category'])}
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="academic">Academic</option>
              <option value="lab">Lab</option>
              <option value="admin">Admin</option>
              <option value="auditorium">Auditorium</option>
              <option value="dining">Canteen</option>
              <option value="hostel">Hostel</option>
              <option value="sports">Sports</option>
            </select>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                setSurveyPickMode(surveyPickMode === 'mark_entrance' ? 'none' : 'mark_entrance')
              }
              className={`inline-flex flex-1 items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                surveyPickMode === 'mark_entrance'
                  ? 'border-amber-500 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" />
              {surveyPickMode === 'mark_entrance' ? 'Tap Map Now…' : 'Tap Map to Mark'}
            </button>
            {surveyPickedCoords && (
              <button
                type="button"
                onClick={acceptMapPin}
                className="rounded-xl bg-amber-500 px-2.5 py-2 text-[11px] font-semibold text-white"
              >
                Use Pin
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={acceptedLat || (surveyPickedCoords ? String(surveyPickedCoords.lat) : '')}
              onChange={(e) => setAcceptedLat(e.target.value)}
              placeholder="Latitude"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <input
              type="text"
              value={acceptedLng || (surveyPickedCoords ? String(surveyPickedCoords.lng) : '')}
              onChange={(e) => setAcceptedLng(e.target.value)}
              placeholder="Longitude"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 font-mono text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>

          <div className="flex flex-wrap gap-3 text-[11px]">
            <label className="flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={bldgAccessible}
                onChange={(e) => setBldgAccessible(e.target.checked)}
                className="accent-emerald-600"
              />
              <Accessibility className="h-3.5 w-3.5 text-emerald-600" /> Step-Free Entrance
            </label>
            <label className="flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={bldgVerified}
                onChange={(e) => setBldgVerified(e.target.checked)}
                className="accent-blue-600"
              />
              Physically Verified
            </label>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            <Plus className="h-3.5 w-3.5" /> Save Surveyed Entrance
          </button>
        </form>
      )}

      {subTab === 'pathway' && (
        <div className="space-y-3">
          {/* GPS Walk Recording / Map Drawing */}
          <div className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <Footprints className="h-3.5 w-3.5 text-emerald-600" /> Record Walk Path / Draw on Map
            </p>
            <input
              type="text"
              value={pathLabel}
              onChange={(e) => setPathLabel(e.target.value)}
              placeholder="Pathway Label"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={isRecordingWalkPath ? stopWalkRecording : startWalkRecording}
                className={`inline-flex items-center justify-center gap-1 rounded-xl px-2.5 py-2 text-[11px] font-semibold ${
                  isRecordingWalkPath
                    ? 'bg-red-600 text-white'
                    : 'bg-emerald-600 text-white hover:bg-emerald-700'
                }`}
              >
                {isRecordingWalkPath ? (
                  <>
                    <Square className="h-3 w-3" /> Stop Walk
                  </>
                ) : (
                  <>
                    <Footprints className="h-3.5 w-3.5" /> Record GPS Walk
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  setSurveyPickMode(surveyPickMode === 'draw_pathway' ? 'none' : 'draw_pathway')
                }
                className={`inline-flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-[11px] font-semibold ${
                  surveyPickMode === 'draw_pathway'
                    ? 'border-emerald-600 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200'
                }`}
              >
                <Route className="h-3.5 w-3.5" />
                {surveyPickMode === 'draw_pathway' ? 'Drawing…' : 'Draw on Map'}
              </button>
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
              <span>Waypoints captured: {surveyWaypoints.length}</span>
              {surveyWaypoints.length > 0 && (
                <button
                  type="button"
                  onClick={clearSurveyWaypoints}
                  className="text-red-600 hover:underline"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <select
                value={pathKind}
                onChange={(e) => setPathKind(e.target.value as 'walkway' | 'ramp' | 'stairs')}
                className="rounded-xl border border-zinc-200 bg-zinc-50 px-2 py-1.5 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <option value="walkway">Walkway</option>
                <option value="ramp">Ramp</option>
                <option value="stairs">Stairs</option>
              </select>
              <label className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={pathAccessible}
                  onChange={(e) => setPathAccessible(e.target.checked)}
                />
                Accessible
              </label>
              <label className="flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={pathVerified}
                  onChange={(e) => setPathVerified(e.target.checked)}
                />
                Verified
              </label>
            </div>

            <button
              type="button"
              disabled={busy || surveyWaypoints.length < 2}
              onClick={handleSaveWaypointsPath}
              className="w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-40"
            >
              Save Recorded Pathway ({surveyWaypoints.length} pts)
            </button>
          </div>

          {/* Connect Existing Nodes */}
          <form
            onSubmit={handleConnectNodes}
            className="space-y-2 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <p className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              <Compass className="h-3.5 w-3.5 text-blue-600" /> Connect Existing Nodes
            </p>
            <select
              value={fromNodeId}
              onChange={(e) => setFromNodeId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">From Node…</option>
              {graph.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <select
              value={toNodeId}
              onChange={(e) => setToNodeId(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-[11px] dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            >
              <option value="">To Node…</option>
              {graph.nodes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-zinc-900 px-3 py-2 text-xs font-semibold text-white dark:bg-white dark:text-zinc-900"
            >
              Connect Nodes
            </button>
          </form>
        </div>
      )}

      {subTab === 'room' && (
        <form
          onSubmit={handleSaveRoom}
          className="space-y-2.5 rounded-2xl border border-zinc-200/80 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            Add Surveyed Room &amp; Floor
          </p>
          <select
            value={roomBuildingId || buildings[0]?.id || ''}
            onChange={(e) => setRoomBuildingId(e.target.value)}
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          >
            {buildings.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              value={floorNumber}
              onChange={(e) => setFloorNumber(e.target.value)}
              placeholder="Floor (0=Ground)"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <input
              type="text"
              value={floorLabel}
              onChange={(e) => setFloorLabel(e.target.value)}
              placeholder="Floor Label"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room Name"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
            <input
              type="text"
              required
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              placeholder="Code (e.g. MB-204)"
              className="rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
            />
          </div>
          <input
            type="text"
            value={roomDept}
            onChange={(e) => setRoomDept(e.target.value)}
            placeholder="Department (optional)"
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
          />
          <div className="flex gap-3 text-[11px]">
            <label className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={roomAccessible}
                onChange={(e) => setRoomAccessible(e.target.checked)}
              />
              Wheelchair Accessible
            </label>
            <label className="flex items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={roomVerified}
                onChange={(e) => setRoomVerified(e.target.checked)}
              />
              Physically Verified
            </label>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Save Surveyed Room ({rooms.length} total)
          </button>
        </form>
      )}

      {subTab === 'approve' && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Review &amp; Approve Pending Survey Data
          </p>
          {pendingBuildings.map((b) => (
            <div
              key={b.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-zinc-900 dark:text-zinc-100">{b.name}</p>
                <p className="text-[10px] text-zinc-500">{b.verificationStatus ?? 'pending'}</p>
              </div>
              <button
                type="button"
                onClick={() => handleApproveEntity('building', b.id, true)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white"
              >
                <CheckCircle2 className="h-3 w-3" /> Approve
              </button>
            </div>
          ))}

          {pendingEdges.map((edge) => (
            <div
              key={edge.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="min-w-0">
                <p className="truncate font-semibold text-zinc-900 dark:text-zinc-100">
                  {edge.from} ↔ {edge.to}
                </p>
                <p className="text-[10px] text-zinc-500">
                  {edge.distanceMeters} m · {edge.verificationStatus ?? 'pending'}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleApproveEntity('edge', edge.id, true)}
                  className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1 text-[10px] font-semibold text-white"
                >
                  <CheckCircle2 className="h-3 w-3" /> Approve
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await apiClient.deleteEdge(edge.id);
                    await refreshCampusFromServer();
                    showToast('Deleted pathway');
                  }}
                  aria-label="Delete pathway"
                  className="rounded-full p-1 text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}

          {pendingBuildings.length === 0 && pendingEdges.length === 0 && (
            <p className="rounded-xl border border-dashed border-zinc-300 p-4 text-center text-xs text-zinc-500 dark:border-zinc-700">
              All items in the active dataset are physically verified.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
