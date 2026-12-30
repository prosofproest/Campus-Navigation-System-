import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar as CalendarIcon,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  List,
  MapPin,
  Navigation,
  Search,
  User,
} from 'lucide-react';
import { useCampus } from '../../context/CampusContext';
import { downloadEventIcs, getEventStatus } from '../../utils/ics';
import type { CampusEvent, EventCategory, EventStatus } from '../../types/campus';

const CATEGORIES: Array<{ id: 'all' | EventCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'technical', label: 'Technical' },
  { id: 'academic', label: 'Academic' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'sports', label: 'Sports' },
];

const STATUS_BADGE: Record<EventStatus, string> = {
  ongoing: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  upcoming: 'bg-blue-500/10 text-blue-700 dark:text-blue-300',
  completed: 'bg-zinc-200/80 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400',
};

function toDateKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const EventsSection: React.FC = () => {
  const { events, navigateToBuilding, navigateToRoom, selectBuilding, setActiveSection, showToast } =
    useCampus();

  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | EventStatus>('all');
  const [category, setCategory] = useState<'all' | EventCategory>('all');
  const [selectedEvent, setSelectedEvent] = useState<CampusEvent | null>(null);

  // Calendar state
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(2026, 11, 1)); // Dec 2026
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...events]
      .sort((a, b) => new Date(a.startISO).getTime() - new Date(b.startISO).getTime())
      .filter((evt) => {
        if (category !== 'all' && evt.category !== category) return false;
        const st = getEventStatus(evt);
        if (statusFilter !== 'all' && st !== statusFilter) return false;
        if (viewMode === 'calendar' && selectedDateKey && toDateKey(evt.startISO) !== selectedDateKey) {
          return false;
        }
        if (!q) return true;
        return (
          evt.title.toLowerCase().includes(q) ||
          evt.organizer.toLowerCase().includes(q) ||
          evt.venueName.toLowerCase().includes(q) ||
          evt.description.toLowerCase().includes(q)
        );
      });
  }, [events, category, statusFilter, viewMode, selectedDateKey, searchQuery]);

  const eventDateKeys = useMemo(() => {
    const set = new Set<string>();
    for (const evt of events) {
      const k = toDateKey(evt.startISO);
      if (k) set.add(k);
    }
    return set;
  }, [events]);

  const handleNavigateVenue = (evt: CampusEvent) => {
    if (evt.roomId) navigateToRoom(evt.roomId);
    else navigateToBuilding(evt.buildingId);
  };

  // Detailed Event Information Screen
  if (selectedEvent) {
    const st = getEventStatus(selectedEvent);
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setSelectedEvent(null)}
          className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Events
        </button>

        <div className="rounded-2xl border border-zinc-200/80 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide ${STATUS_BADGE[st]}`}
            >
              {st}
            </span>
            <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
              Demo Event
            </span>
          </div>

          <h3 className="mt-2.5 text-base font-bold text-zinc-900 dark:text-zinc-100">
            {selectedEvent.title}
          </h3>

          <div className="mt-3 space-y-2 rounded-xl bg-zinc-50 p-3 text-xs text-zinc-700 dark:bg-zinc-800/60 dark:text-zinc-300">
            <p className="flex items-center gap-2">
              <User className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{selectedEvent.organizer}</span>
            </p>
            <p className="flex items-center gap-2">
              <CalendarIcon className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{selectedEvent.dateLabel}</span>
            </p>
            <p className="flex items-center gap-2">
              <Clock className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{selectedEvent.timeLabel}</span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>{selectedEvent.venueName}</span>
            </p>
          </div>

          <p className="mt-3 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {selectedEvent.description}
          </p>

          <div className="mt-4 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => handleNavigateVenue(selectedEvent)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              <Navigation className="h-3.5 w-3.5" /> Navigate to Venue (A*)
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  downloadEventIcs(selectedEvent);
                  showToast('Downloaded .ics calendar invite');
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              >
                <CalendarPlus className="h-3.5 w-3.5" /> Add to Calendar (.ics)
              </button>
              <button
                type="button"
                onClick={() => {
                  selectBuilding(selectedEvent.buildingId, false);
                  setActiveSection('map');
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300"
              >
                <MapPin className="h-3.5 w-3.5" /> Map
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Calendar grid helper
  const year = calendarMonth.getFullYear();
  const month = calendarMonth.getMonth();
  const firstDayOfWeek = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = calendarMonth.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const hasDemoEvents = events.some((e) => e.isDemoData);

  return (
    <div className="space-y-3.5">
      {hasDemoEvents && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-800 dark:text-amber-300">
          Demonstration Data: Sample events, dates, and venues are for demonstration only.
        </div>
      )}
      {/* Search + List/Calendar Toggle */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search events or venues..."
            aria-label="Search campus events"
            className="w-full rounded-xl border border-zinc-200 bg-white py-2 pr-3 pl-8 text-xs text-zinc-900 outline-none focus:border-blue-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
        <div className="flex rounded-xl border border-zinc-200 bg-white p-0.5 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={() => {
              setViewMode('list');
              setSelectedDateKey(null);
            }}
            aria-label="List View"
            className={`rounded-lg p-1.5 transition ${
              viewMode === 'list'
                ? 'bg-blue-600 text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            aria-label="Calendar View"
            className={`rounded-lg p-1.5 transition ${
              viewMode === 'calendar'
                ? 'bg-blue-600 text-white'
                : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400'
            }`}
          >
            <CalendarIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(['all', 'ongoing', 'upcoming', 'completed'] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
              statusFilter === st
                ? 'bg-zinc-900 text-white dark:bg-white dark:text-zinc-900'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => setCategory(cat.id)}
            className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition ${
              category === cat.id
                ? 'bg-blue-600 text-white shadow-xs'
                : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200 dark:bg-zinc-800 dark:text-zinc-300'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Calendar Grid View */}
      {viewMode === 'calendar' && (
        <div className="rounded-2xl border border-zinc-200/80 bg-white p-3 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setCalendarMonth(new Date(year, month - 1, 1))}
              aria-label="Previous Month"
              className="rounded-lg p-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
              {monthLabel}
            </span>
            <button
              type="button"
              onClick={() => setCalendarMonth(new Date(year, month + 1, 1))}
              aria-label="Next Month"
              className="rounded-lg p-1 text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-zinc-400">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>

          <div className="mt-1 grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
              <div key={`empty-${idx}`} />
            ))}
            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(
                2,
                '0'
              )}`;
              const hasEvent = eventDateKeys.has(dateKey);
              const isSelected = selectedDateKey === dateKey;
              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => setSelectedDateKey(isSelected ? null : dateKey)}
                  className={`relative flex h-8 flex-col items-center justify-center rounded-lg text-xs font-medium transition ${
                    isSelected
                      ? 'bg-blue-600 text-white'
                      : hasEvent
                        ? 'bg-blue-500/10 font-bold text-blue-700 dark:text-blue-300'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800'
                  }`}
                >
                  <span>{day}</span>
                  {hasEvent && (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? 'bg-white' : 'bg-blue-600 dark:bg-blue-400'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
          {selectedDateKey && (
            <button
              type="button"
              onClick={() => setSelectedDateKey(null)}
              className="mt-2 w-full text-center text-[11px] font-semibold text-blue-600 hover:underline dark:text-blue-400"
            >
              Show all dates in month
            </button>
          )}
        </div>
      )}

      {/* Chronological Event Cards */}
      <div className="space-y-3">
        {filteredEvents.map((evt) => {
          const status = getEventStatus(evt);
          return (
            <div
              key={evt.id}
              className="rounded-2xl border border-zinc-200/80 bg-white p-3.5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${STATUS_BADGE[status]}`}
                  >
                    {status}
                  </span>
                  <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-semibold capitalize text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                    {evt.category}
                  </span>
                </div>
                <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {evt.dateLabel}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEvent(evt)}
                className="mt-2 block w-full text-left"
              >
                <h3 className="text-sm font-semibold text-zinc-900 hover:text-blue-600 dark:text-zinc-100 dark:hover:text-blue-400">
                  {evt.title}
                </h3>
                <p className="mt-0.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                  {evt.organizer}
                </p>
              </button>

              <div className="mt-2 space-y-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                <p className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 shrink-0" /> {evt.timeLabel}
                </p>
                <p className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 shrink-0" /> {evt.venueName}
                </p>
              </div>

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handleNavigateVenue(evt)}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-blue-700"
                >
                  <Navigation className="h-3.5 w-3.5" /> Navigate
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(evt)}
                  className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  Details
                </button>
              </div>
            </div>
          );
        })}

        {filteredEvents.length === 0 && (
          <div className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-xs text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            No matching demonstration events for the selected filters.
          </div>
        )}
      </div>
    </div>
  );
};
