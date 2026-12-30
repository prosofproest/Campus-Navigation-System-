import React, { useMemo, useState } from 'react';
import { AlertOctagon, AlertTriangle, Bell, MapPin, Navigation } from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { isAnnouncementActive } from '../../utils/ics';
import type { AnnouncementCategory, AnnouncementPriority } from '../../types/campus';

const PRIORITY_STYLE: Record<AnnouncementPriority, string> = {
  urgent: 'bg-red-500/10 text-red-700 dark:bg-red-500/15 dark:text-red-300',
  important: 'bg-amber-500/10 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  general: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
};

const PRIORITY_RANK: Record<AnnouncementPriority, number> = {
  urgent: 0,
  important: 1,
  general: 2,
};

export const AnnouncementsSection: React.FC = () => {
  const { announcements, buildings, selectBuilding, navigateToBuilding, setActiveSection } =
    useCampus();
  const [catFilter, setCatFilter] = useState<'all' | AnnouncementCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'active' | 'expired' | 'all'>('active');

  const items = useMemo(() => {
    return [...announcements]
      .filter((a) => {
        if (catFilter !== 'all' && a.category !== catFilter) return false;
        const active = isAnnouncementActive(a);
        if (statusFilter === 'active' && !active) return false;
        if (statusFilter === 'expired' && active) return false;
        return true;
      })
      .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]);
  }, [announcements, catFilter, statusFilter]);

  return (
    <div className="space-y-3.5">
      {/* Active / Expired Switcher */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-1.5">
          {(['active', 'expired', 'all'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition ${
                statusFilter === st
                  ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                  : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
        <span className="text-[10px] font-medium text-zinc-400">Sorted by priority</span>
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: 'all', label: 'All' },
            { id: 'general', label: 'General' },
            { id: 'academic', label: 'Academic' },
            { id: 'event', label: 'Event Updates' },
            { id: 'closure', label: 'Route Closures' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setCatFilter(tab.id)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              catFilter === tab.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {items.map((ann) => {
          const active = isAnnouncementActive(ann);
          const bldg = ann.buildingId ? buildings.find((b) => b.id === ann.buildingId) : null;
          const hasClosureEdges = (ann.closureEdgeIds?.length ?? 0) > 0;

          return (
            <article
              key={ann.id}
              className={`rounded-2xl border bg-white p-4 shadow-xs dark:bg-zinc-900 ${
                active
                  ? 'border-zinc-200/80 dark:border-zinc-800'
                  : 'border-zinc-200/50 opacity-70 dark:border-zinc-800/50'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                      PRIORITY_STYLE[ann.priority]
                    }`}
                  >
                    {ann.category === 'closure' ? (
                      <AlertOctagon className="h-3 w-3" />
                    ) : ann.priority === 'urgent' ? (
                      <AlertTriangle className="h-3 w-3" />
                    ) : (
                      <Bell className="h-3 w-3" />
                    )}
                    {ann.priority}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {ann.category === 'closure' ? 'Route Closure' : ann.category}
                  </span>
                  {!active && (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                      Expired
                    </span>
                  )}
                </div>
                <span className="text-[11px] text-zinc-400">{ann.publishedAt}</span>
              </div>

              <h3 className="mt-2 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                {ann.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
                {ann.summary}
              </p>

              {hasClosureEdges && active && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-lg bg-red-500/10 px-2 py-1 text-[10px] font-semibold text-red-700 dark:text-red-300">
                  <AlertOctagon className="h-3 w-3" /> Active A* Closure ({ann.closureEdgeIds?.join(', ')})
                </p>
              )}

              {bldg && (
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      selectBuilding(bldg.id, false);
                      setActiveSection('map');
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                  >
                    <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    {bldg.shortName}
                  </button>

                  {ann.category === 'closure' && active && (
                    <button
                      type="button"
                      onClick={() => navigateToBuilding(bldg.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Alternative Route
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}

        {items.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            No {statusFilter === 'all' ? '' : statusFilter} announcements in this category.
          </div>
        )}
      </div>
    </div>
  );
};
