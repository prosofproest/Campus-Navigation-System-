import type { Announcement, CampusEvent, EventStatus } from '../types/campus';

export function getEventStatus(event: CampusEvent, now = new Date()): EventStatus {
  const start = new Date(event.startISO).getTime();
  const end = new Date(event.endISO).getTime();
  const current = now.getTime();
  if (Number.isNaN(start) || Number.isNaN(end)) return 'upcoming';
  if (current < start) return 'upcoming';
  if (current <= end) return 'ongoing';
  return 'completed';
}

export function isAnnouncementActive(ann: Announcement, now = new Date()): boolean {
  const pub = new Date(ann.publishDateISO).getTime();
  const exp = new Date(ann.expireDateISO).getTime();
  const current = now.getTime();
  if (!Number.isNaN(pub) && current < pub) return false;
  if (!Number.isNaN(exp) && current > exp) return false;
  return true;
}

function toIcsTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '20261230T043000Z';
  }
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

function escapeIcsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
}

export function generateEventIcs(event: CampusEvent): string {
  const dtStamp = toIcsTimestamp(new Date().toISOString());
  const dtStart = toIcsTimestamp(event.startISO);
  const dtEnd = toIcsTimestamp(event.endISO);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//AIET Smart Campus Navigation//Demo//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${event.id}@aiet-campus-nav.demo`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(event.title)}`,
    `LOCATION:${escapeIcsText(`${event.venueName}, Shobhavana Campus, Moodbidri`)}`,
    `DESCRIPTION:${escapeIcsText(`${event.description} (Organizer: ${event.organizer} · Demo Event)`)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadEventIcs(event: CampusEvent): void {
  const content = generateEventIcs(event);
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${event.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

