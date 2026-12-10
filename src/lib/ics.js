import { PROGRAMME } from '../data/programme.js';
import { EXHIBITION } from '../data/exhibition.js';

const toUtcStamp = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const esc = (s) => String(s).replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

// One all-day-hours event per selected night (11:00–20:00 MYT). nights = [1,2,3]
export function buildIcs(nights = [1, 2, 3]) {
  const stamp = toUtcStamp(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ARTStronomy 2026//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const n of nights) {
    const day = PROGRAMME.find((p) => p.day === n);
    if (!day) continue;
    lines.push(
      'BEGIN:VEVENT',
      `UID:artstronomy-2026-night-${n}@artstronomy2026.github.io`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${toUtcStamp(`${day.date}T11:00:00+08:00`)}`,
      `DTEND:${toUtcStamp(`${day.date}T20:00:00+08:00`)}`,
      `SUMMARY:${esc(`ARTStronomy 2026 — Night 0${n}`)}`,
      `LOCATION:${esc(EXHIBITION.venueFull)}`,
      `DESCRIPTION:${esc('Many Visions, One Creative Universe. Free entrance.')}`,
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcs(nights, filename = 'artstronomy-2026.ics') {
  const blob = new Blob([buildIcs(nights)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
