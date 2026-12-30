import React, { useMemo, useState } from 'react';
import { Building2, DoorOpen, Layers, MapPin, Navigation, Search, X } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import type { VerificationStatus } from '../../types/campus';

type FilterType = 'all' | 'buildings' | 'rooms' | 'directory';

const STATUS_META: Record<VerificationStatus, { label: string; cls: string }> = {
  physically_verified: {
    label: 'Physically Verified',
    cls: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  osm_sourced: {
    label: 'OSM Sourced',
    cls: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
  },
  officially_documented: {
    label: 'Officially Documented · Survey Pending',
    cls: 'bg-amber-500/15 text-amber-800 dark:text-amber-300',
  },
  pending_verification: {
    label: 'Pending Survey',
    cls: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
  demonstration_only: {
    label: 'Demo Only',
    cls: 'bg-purple-500/15 text-purple-700 dark:text-purple-300',
  },
};

export const SearchSection: React.FC = () => {
  const {
    buildings,
    rooms,
    facilityDirectory,
    selectBuilding,
    selectRoom,
    navigateToBuilding,
    navigateToRoom,
    setActiveSection,
  } = useCampus();

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');

  const q = query.trim().toLowerCase();

  const filteredBuildings = useMemo(() => {
    if (filter === 'rooms' || filter === 'directory') return [];
    return buildings.filter((b) => {
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.category.toLowerCase().includes(q) ||
        b.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [buildings, filter, q]);

  const filteredRooms = useMemo(() => {
    if (filter === 'buildings' || filter === 'directory') return [];
    return rooms.filter((r) => {
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.code.toLowerCase().includes(q) ||
        (r.department?.toLowerCase().includes(q) ?? false) ||
        r.category.toLowerCase().includes(q)
      );
    });
  }, [rooms, filter, q]);

  const filteredDirectory = useMemo(() => {
    if (filter !== 'directory' && !q) return [];
    return facilityDirectory.filter((f) => {
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.notes.toLowerCase().includes(q)
      );
    });
  }, [facilityDirectory, filter, q]);

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search buildings, departments, Apple iOS Lab..."
          aria-label="Search campus destinations"
          className="w-full rounded-2xl border border-zinc-200 bg-white py-2.5 pr-9 pl-10 text-sm text-zinc-900 shadow-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute top-1/2 right-3 -translate-y-1/2 rounded-full p-0.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-600 dark:hover:bg-zinc-800"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'Mapped' },
            { id: 'buildings', label: 'Buildings' },
            { id: 'rooms', label: 'Rooms' },
            { id: 'directory', label: 'Facility Directory' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition ${
              filter === tab.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredBuildings.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Mapped Buildings ({filteredBuildings.length})
          </p>
          {filteredBuildings.map((b) => {
            const st = STATUS_META[b.verificationStatus ?? (b.isDemoData ? 'demonstration_only' : 'osm_sourced')];
            return (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white p-3 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              >
                <button
                  type="button"
                  onClick={() => {
                    selectBuilding(b.id, false);
                    setActiveSection('map');
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                    <Building2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {b.name}
                    </p>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        {b.code}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-[9px] font-semibold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                  </div>
                </button>
                <div className="flex shrink-0 items-center gap-1.5">
                  {b.hasIndoorMap && (
                    <button
                      type="button"
                      title="Open Indoor Floor Map"
                      onClick={() => {
                        selectBuilding(b.id, true);
                        setActiveSection('map');
                      }}
                      className="rounded-xl border border-zinc-200 p-2 text-zinc-600 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Layers className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    title="Navigate Here"
                    onClick={() => navigateToBuilding(b.id)}
                    className="rounded-xl bg-blue-600 p-2 text-white shadow-xs transition hover:bg-blue-700"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {filteredRooms.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Rooms &amp; Facilities ({filteredRooms.length})
          </p>
          {filteredRooms.map((r) => {
            const parent = buildings.find((b) => b.id === r.buildingId);
            return (
              <div
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-zinc-200/80 bg-white p-3 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700"
              >
                <button
                  type="button"
                  onClick={() => selectRoom(r.id)}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                    <DoorOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {r.name}
                    </p>
                    <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {r.code} · {parent?.shortName ?? r.buildingId}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  title="Navigate to Room"
                  onClick={() => navigateToRoom(r.id)}
                  className="shrink-0 rounded-xl bg-blue-600 p-2 text-white shadow-xs transition hover:bg-blue-700"
                >
                  <Navigation className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {filteredDirectory.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Official Campus Facility Directory ({filteredDirectory.length})
          </p>
          {filteredDirectory.map((fac) => {
            const st = STATUS_META[fac.verificationStatus];
            return (
              <div
                key={fac.id}
                className="rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      {fac.name}
                    </p>
                    <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[9px] font-semibold ${st.cls}`}>
                      {st.label}
                    </span>
                  </div>
                  {fac.buildingId ? (
                    <button
                      type="button"
                      onClick={() => {
                        selectBuilding(fac.buildingId!, false);
                        setActiveSection('map');
                      }}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-blue-600 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                    >
                      <MapPin className="h-3 w-3" /> Map
                    </button>
                  ) : (
                    <span className="shrink-0 rounded-xl bg-zinc-100 px-2 py-1 text-[10px] font-medium text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                      No GPS Yet
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">{fac.notes}</p>
              </div>
            );
          })}
        </div>
      )}

      {filteredBuildings.length === 0 &&
        filteredRooms.length === 0 &&
        filteredDirectory.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700">
            <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
              No matching campus locations
            </p>
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
              Try &ldquo;Library&rdquo;, &ldquo;Main Block&rdquo;, &ldquo;Cauvery&rdquo;, or open
              Facility Directory.
            </p>
          </div>
        )}
    </div>
  );
};
