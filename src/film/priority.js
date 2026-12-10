// Pure ordering rules for the frame queue (unit-tested).
// The film is treated as one strip: clip k covers global positions [k*(n-1), (k+1)*(n-1)].

export const WINDOW = 16; // decoded frames kept on each side of the playhead

export const globalPos = (clip, i, n) => clip * (n - 1) + i;

/** Frames within ±radius of the playhead, nearest first, the scroll direction winning ties. */
export function windowAround(clip, f, n, clips, dir = 1, radius = WINDOW) {
  const total = clips * (n - 1) + 1;
  const centre = Math.min(total - 1, Math.max(0, Math.round(globalPos(clip, f, n))));
  const out = [];
  const seen = new Set();
  const push = (g) => {
    if (g < 0 || g >= total) return;
    // A boundary position belongs to both neighbouring clips (last frame of one, first of the next).
    const k = Math.min(clips - 1, Math.floor(g / (n - 1)));
    const add = (c, i) => { const key = `${c}:${i}`; if (!seen.has(key)) { seen.add(key); out.push([c, i]); } };
    add(k, g - k * (n - 1));
    if (g % (n - 1) === 0 && k > 0 && g < total - 1) add(k - 1, n - 1);
  };
  push(centre);
  for (let d = 1; d <= radius; d++) { push(centre + d * dir); push(centre - d * dir); }
  return out;
}

/** Every frame of the film, ordered by distance from the playhead; frames behind count 1.6x further. */
export function filmOrder(clip, f, n, clips, dir = 1) {
  const here = globalPos(clip, f, n);
  const all = [];
  for (let c = 0; c < clips; c++) {
    for (let i = 0; i < n; i++) {
      const delta = (globalPos(c, i, n) - here) * dir;
      all.push([c, i, delta >= 0 ? delta : -delta * 1.6]);
    }
  }
  all.sort((a, b) => a[2] - b[2]);
  return all.map(([c, i]) => [c, i]);
}
