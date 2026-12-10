// Exhibition clock. Everything is computed in Asia/Kuala_Lumpur (UTC+8, no DST).
export const OPENS_AT = Date.parse('2026-12-18T11:00:00+08:00');
export const CLOSES_AT = Date.parse('2026-12-20T20:00:00+08:00');
const MYT_OFFSET_MS = 8 * 3600 * 1000;
const DAY_ONE_DATE = 18; // 18 Dec 2026

export function mytParts(now = Date.now()) {
  const d = new Date(now + MYT_OFFSET_MS); // read the UTC fields of the shifted instant
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), min: d.getUTCMinutes() };
}

// Returns { phase: 'before' | 'live' | 'after', day: 1..3 | null, ms, d, h, m, s }
export function getExhibitionState(now = Date.now()) {
  if (now < OPENS_AT) {
    const parts = splitMs(OPENS_AT - now);
    return { phase: 'before', day: null, ...parts };
  }
  if (now < CLOSES_AT) {
    const day = Math.min(3, Math.max(1, mytParts(now).d - DAY_ONE_DATE + 1));
    return { phase: 'live', day, ...splitMs(CLOSES_AT - now) };
  }
  return { phase: 'after', day: null, ...splitMs(0) };
}

function splitMs(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return { ms, d: Math.floor(total / 86400), h: Math.floor((total % 86400) / 3600), m: Math.floor((total % 3600) / 60), s: total % 60 };
}

export const pad2 = (n) => String(n).padStart(2, '0');

// "OPENS IN 07D 23H 12M" / "● LIVE NOW · DAY 2" / "THANK YOU FOR VISITING"
export function headerLabel(state) {
  if (state.phase === 'before') return `OPENS IN ${pad2(state.d)}D ${pad2(state.h)}H ${pad2(state.m)}M`;
  if (state.phase === 'live') return `● LIVE NOW · DAY ${state.day}`;
  return 'THANK YOU FOR VISITING';
}

// "11:15 A.M." -> minutes after midnight
export function parseClock(str) {
  const m = /^(\d{1,2}):(\d{2})\s*([AP])\.?M\.?$/i.exec(str.trim());
  if (!m) return NaN;
  let h = Number(m[1]) % 12;
  if (m[3].toUpperCase() === 'P') h += 12;
  return h * 60 + Number(m[2]);
}

// Index of the programme row that is "now" (last row that has started), or -1.
export function currentItemIndex(items, minutesNow) {
  let idx = -1;
  items.forEach((it, i) => { if (parseClock(it[0]) <= minutesNow) idx = i; });
  return idx;
}
