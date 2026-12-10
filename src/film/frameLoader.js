import FrameWorker from './decode.worker.js?worker';
import { asset } from '../lib/asset.js';
import { frameExt, stillPath } from '../lib/images.js';
import { WINDOW, windowAround, filmOrder, globalPos } from './priority.js';

const FETCHES = 6;
const DECODES = 4;

/**
 * Loads the film.
 *  - The base set (M, or the portrait set P on phones) is fetched for the whole film first.
 *  - Large desktop screens then fetch the L set, only for the clip in view and the next one in the scroll direction.
 *  - Bitmaps are decoded only for the playhead ±16 frames; everything else is closed.
 * The queue is re-planned from the playhead every time it moves. Nothing waits for idle time.
 */
export function createFrameLoader({ manifest, portrait }) {
  // Phones get WebP frames: a few MB heavier than AVIF, but much quicker to decode while a finger is scrolling.
  const ext = portrait ? 'webp' : frameExt();
  const baseSet = portrait ? 'P' : 'M';
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const wantsLarge = !portrait && ext === 'avif' && window.innerWidth * dpr >= 1600 && !navigator.connection?.saveData;
  const clips = manifest.clips;
  const n = clips[0].sets[baseSet].frames;

  const worker = new FrameWorker();
  const waiting = new Map();
  let seq = 0;
  worker.onmessage = ({ data }) => {
    const job = waiting.get(data.id);
    if (!job) return;
    waiting.delete(data.id);
    if (data.ok) job.resolve(data.bitmap ?? null); else job.reject(new Error(data.error));
  };
  const call = (op, url, size) => new Promise((resolve, reject) => {
    const id = ++seq;
    waiting.set(id, { resolve, reject });
    // The worker resolves URLs against its own script, so hand it an absolute one.
    worker.postMessage({ id, op, url: new URL(url, window.location.href).href, ...size });
  });

  const setName = (c, set) => clips[c].sets[set];
  const frameWidth = clips[0].sets[wantsLarge ? 'L' : baseSet].w;
  const url = (c, i, set) => asset(`film/${clips[c].id}/${set}/f${String(i).padStart(3, '0')}.${ext}`);
  const key = (c, i, set) => `${c}/${set}/${i}`;

  const fetched = new Set();   // compressed blob is in the worker
  const fetching = new Set();
  const failed = new Map();    // key -> attempts
  const bitmaps = new Map();   // key -> { bmp, c, i, set }
  const decoding = new Set();
  const stills = new Map();
  let play = { c: 0, f: 0, dir: 1 };
  let plan = null;             // cached fetch order
  let onLoad = () => {};
  let drawSize = { w: 1920, h: 1080 };
  let disposed = false;
  let baseDone = 0;
  const baseTotal = clips.length * n;
  const stats = { fallbacks: 0, scale: {} };

  // Never decode larger than the source; shrink to the size actually drawn.
  const decodeSize = (set) => {
    const s = setName(0, set);
    const k = Math.min(1, Math.max(drawSize.w / s.w, drawSize.h / s.h));
    return k < 0.98 ? { w: Math.round(s.w * k), h: Math.round(s.h * k) } : {};
  };

  function startDecodes() {
    const wanted = windowAround(play.c, play.f, n, clips.length, play.dir);
    for (const [c, i] of wanted) {
      if (decoding.size >= DECODES) return;
      const set = wantsLarge && fetched.has(key(c, i, 'L')) ? 'L' : baseSet;
      const k = key(c, i, set);
      if (!fetched.has(k) || bitmaps.has(k) || decoding.has(k)) continue;
      decoding.add(k);
      call('decode', url(c, i, set), decodeSize(set))
        .then((bmp) => {
          if (disposed) { bmp?.close(); return; }
          bitmaps.set(k, { bmp, c, i, set });
          if (set === 'L') { const low = key(c, i, baseSet); bitmaps.get(low)?.bmp.close(); bitmaps.delete(low); }
          onLoad(c, i);
        })
        .catch(() => { fetched.delete(k); })
        .finally(() => { decoding.delete(k); pump(); });
    }
  }

  function nextFetch() {
    if (!plan) {
      plan = filmOrder(play.c, play.f, n, clips.length, play.dir).map(([c, i]) => [c, i, baseSet]);
      if (wantsLarge) {
        const ahead = new Set([play.c, Math.min(clips.length - 1, Math.max(0, play.c + play.dir))]);
        plan.push(...filmOrder(play.c, play.f, n, clips.length, play.dir).filter(([c]) => ahead.has(c)).map(([c, i]) => [c, i, 'L']));
      }
      plan.cursor = 0;
    }
    while (plan.cursor < plan.length) {
      const [c, i, set] = plan[plan.cursor++];
      const k = key(c, i, set);
      if (!fetched.has(k) && !fetching.has(k) && (failed.get(k) ?? 0) < 3) return [c, i, set, k];
    }
    return null;
  }

  function startFetches() {
    while (fetching.size < FETCHES) {
      const job = nextFetch();
      if (!job) return;
      const [c, i, set, k] = job;
      fetching.add(k);
      call('fetch', url(c, i, set))
        .then(() => { fetched.add(k); if (set === baseSet) baseDone++; })
        .catch(() => { failed.set(k, (failed.get(k) ?? 0) + 1); plan = null; })
        .finally(() => { fetching.delete(k); pump(); });
    }
  }

  function evict() {
    const here = globalPos(play.c, play.f, n);
    for (const [k, b] of bitmaps) {
      if (Math.abs(globalPos(b.c, b.i, n) - here) > WINDOW + 2) { b.bmp.close(); bitmaps.delete(k); }
    }
  }

  function pump() {
    if (disposed) return;
    startDecodes();
    startFetches();
  }

  async function loadStill(id) {
    const bmp = await call('decode', asset(stillPath(id, { portrait })), {});
    stills.set(id, bmp);
  }

  return {
    n,
    portrait,
    baseSet,
    wantsLarge,
    stats,
    get loaded() { return baseDone >= baseTotal; },
    get progress() { return baseDone / baseTotal; },
    set onLoad(fn) { onLoad = fn; },
    sourceWidth: (set) => setName(0, set).w,
    frameWidth,
    clipId: (c) => clips[c].id,

    /** Blocking part: every still plus the opening second of clip0. The rest streams on. */
    async start(onProgress) {
      const opening = 24;
      let done = 0;
      const total = manifest.stills.length + opening;
      const tick = () => { done++; onProgress?.(done / total); };
      onProgress?.(0);
      const jobs = manifest.stills.map((id) => loadStill(id).catch((e) => console.warn('still failed', id, e)).finally(tick));
      for (let i = 0; i < Math.min(opening, n); i++) {
        const k = key(0, i, baseSet);
        fetching.add(k);
        jobs.push(call('fetch', url(0, i, baseSet))
          .then(() => { fetched.add(k); baseDone++; })
          .catch(() => {})
          .finally(() => { fetching.delete(k); tick(); }));
      }
      await Promise.all(jobs);
      pump();
    },

    /** Tell the loader where the film is. c = clip index, f = fractional frame. */
    seek(c, f) {
      const here = globalPos(c, f, n), before = globalPos(play.c, play.f, n);
      if (Math.abs(here - before) < 0.5) return;
      const dir = here > before ? 1 : -1;
      // Re-plan the fetch order on a clip change, a direction change or a jump.
      if (c !== play.c || dir !== play.dir || Math.abs(here - before) > 6) plan = null;
      play = { c, f, dir };
      evict();
      pump();
    },

    resize(w, h) {
      // Throwing the decoded frames away stalls the film, so only do it for a real change of size,
      // not for a mobile browser sliding its toolbar in or out.
      if (Math.abs(w / drawSize.w - 1) < 0.2 && Math.abs(h / drawSize.h - 1) < 0.2) return;
      drawSize = { w, h };
      for (const b of bitmaps.values()) b.bmp.close();
      bitmaps.clear();
      pump();
    },

    still: (id) => stills.get(id) ?? null,

    /** Best decoded bitmap for a frame; falls back to a close neighbour (and counts it). */
    frame(c, i) {
      const get = (j) => bitmaps.get(key(c, j, 'L')) ?? bitmaps.get(key(c, j, baseSet));
      const exact = get(i);
      if (exact) return exact;
      if (baseDone >= baseTotal) stats.fallbacks++;
      for (let d = 1; d <= 8; d++) {
        const near = (i - d >= 0 && get(i - d)) || (i + d < n && get(i + d));
        if (near) return near;
      }
      return null;
    },

    dispose() {
      disposed = true;
      worker.terminate();
      for (const b of bitmaps.values()) b.bmp.close();
      for (const b of stills.values()) b.close();
      bitmaps.clear(); stills.clear();
    },
  };
}
