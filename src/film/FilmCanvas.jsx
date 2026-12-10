import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { CHAPTERS } from '../data/chapters.js';
import { asset } from '../lib/asset.js';
import { stillUrl } from '../lib/images.js';
import { bus, shared } from '../lib/bus.js';
import { createFrameLoader } from './frameLoader.js';
import { createFilmTimeline } from './filmTimeline.js';

const lerp = (a, b, t) => a + (b - a) * t;
/** Share of a clip (8 of 120 frames) over which it crossfades from / into its stills. */
const SEAM = 8 / 120;

/**
 * The painted film: a fixed canvas that plays chapter clips while scrolling and holds the 2K chapter still
 * in between. Frames are cross-blended so scrubbing never steps. The slow "Ken Burns" drift is a CSS
 * transform on the canvas element (so pixels are never resampled twice) and is off while scrubbing.
 */
export default function FilmCanvas({ onProgress, onReady, portrait }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const posterRef = useRef(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d', { alpha: false });
    const fine = window.matchMedia('(pointer: fine)').matches;
    const touch = window.matchMedia('(pointer: coarse)').matches; // phones and tablets: no extras while scrolling
    let loader = null;
    let disposed = false;
    let dirty = true;
    let lastKey = '';
    let cur = { clip: -1, i: -1 };
    let W = 0, H = 0, cssW = 0, cssH = 0;
    let moving = false;                   // true while a clip is on screen
    const kb = { z: 0 };
    let kbMode = '';
    let kbTween = null;
    let lastTransform = '';
    let lastFilter = '';
    const pointer = { tx: 0, ty: 0, x: 0, y: 0 };
    const door = { alpha: 0 }; // crossfade to the atelier before stepping inside (see room transition)
    const logged = new Set();
    const markDirty = () => { dirty = true; };

    const timeline = createFilmTimeline(markDirty);

    const fullDpr = () => Math.min(window.devicePixelRatio || 1, portrait ? 1.5 : 2);
    /** Width, in CSS px, that a frame covers the screen with. */
    const coverWidth = () => (portrait ? Math.max(cssW, (cssH * 9) / 16) : Math.max(cssW, (cssH * 16) / 9));

    /**
     * Paintings you stop on get the screen's full resolution. While a clip plays, the canvas is no larger than
     * the video frames themselves (repainting more pixels than they hold costs frames and adds no detail).
     */
    function sizeCanvas() {
      let dpr = fullDpr();
      if (moving && loader) dpr = Math.min(dpr, loader.frameWidth / coverWidth());
      const w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
      if (w === canvas.width && h === canvas.height && w === W) return;
      W = w; H = h;
      canvas.width = W; canvas.height = H;
      ctx.imageSmoothingEnabled = true;     // resizing a canvas resets its context state
      ctx.imageSmoothingQuality = touch ? 'medium' : 'high';
      markDirty();
    }
    function resize() {
      cssW = canvas.clientWidth;            // not 100vw: that would include the scrollbar
      cssH = canvas.clientHeight;
      sizeCanvas();
      const draw = coverWidth() * fullDpr();
      loader?.resize(Math.round(draw), Math.round(portrait ? (draw * 16) / 9 : (draw * 9) / 16));
      markDirty();
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    const onMove = (e) => { pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2; pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2; };
    if (fine) window.addEventListener('pointermove', onMove, { passive: true });

    // Cover-fit with a focal point.
    function cover(iw, ih, focal) {
      const s = Math.max(W / iw, H / ih);
      const dw = iw * s, dh = ih * s;
      return { dx: -(dw - W) * focal[0], dy: -(dh - H) * focal[1], dw, dh };
    }
    const stillFocal = (ch) => (portrait ? [0.5, ch.focal[1]] : ch.focal);

    function blit(bmp, focal, alpha) {
      const r = cover(bmp.width, bmp.height, focal);
      ctx.globalAlpha = alpha;
      ctx.drawImage(bmp, r.dx, r.dy, r.dw, r.dh);
      ctx.globalAlpha = 1;
      return r;
    }

    function drawStill(i, alpha) {
      const ch = CHAPTERS[i];
      const img = loader.still(ch.still);
      if (img) blit(img, stillFocal(ch), alpha);
    }

    /** Dev check: how far a source is being stretched on this screen (draw width / source width). */
    function noteScale(clip, set, drawn) {
      const key = `${clip}:${set}`;
      if (logged.has(key)) return;
      logged.add(key);
      const onScreen = drawn * ((cssW * fullDpr()) / W); // device pixels, whatever the canvas resolution is
      const ratio = Number((onScreen / loader.sourceWidth(set)).toFixed(2));
      loader.stats.scale[key] = ratio;
      if (import.meta.env.DEV) console.info(`[film] ${loader.clipId(clip)} set ${set}: dw/sw ${ratio}`);
    }

    function render(st) {
      if (st.kind === 'still') {
        drawStill(st.i, 1);                 // holds always show the 2K still, never a clip frame
        return;
      }
      const { i, p } = st;
      const c = i - 1;
      const n = loader.n;
      const f = p * (n - 1);
      const i0 = f | 0;
      const t = f - i0;
      const a = CHAPTERS[i - 1], b = CHAPTERS[i];
      const focal = portrait ? [0.5, lerp(a.focal[1], b.focal[1], p)] : [lerp(a.focal[0], b.focal[0], p), lerp(a.focal[1], b.focal[1], p)];
      const first = loader.frame(c, i0);
      if (!first) { drawStill(p < 0.5 ? i - 1 : i, 1); return; } // never flash black
      const r = blit(first.bmp, focal, 1);
      noteScale(c, first.set, r.dw);
      if (t > 0.02 && i0 + 1 < n) {
        const next = loader.frame(c, i0 + 1);
        if (next) blit(next.bmp, focal, t);
      }
      if (p < SEAM) drawStill(i - 1, 1 - p / SEAM);             // blend out of the previous still
      if (p > 1 - SEAM) drawStill(i, (p - (1 - SEAM)) / SEAM);  // and into the next one over the last 8 frames
    }

    function draw(st) {
      render(st);
      if (door.alpha > 0.001) drawStill(1, door.alpha);
      const o = shared.overlay;
      const behindGallery = touch ? 0.5 * (shared.galleryDim || 0) : 0; // painted here instead of a CSS filter
      const dim = 1 - (1 - o.visit) * (1 - o.sheet) * (1 - behindGallery);
      if (dim > 0.002) { ctx.fillStyle = `rgba(5,8,16,${dim})`; ctx.fillRect(0, 0, W, H); }
    }

    function drift(st) {
      // No drift behind the gallery either: the film is blurred there, and a moving blur is redrawn every frame.
      const mode = !touch && st.kind === 'still' && !shared.roomMoving && !(shared.galleryDim > 0.01) ? 'hold' : 'scrub';
      if (mode !== kbMode) {
        kbMode = mode;
        kbTween?.kill();
        kbTween = mode === 'hold'
          ? gsap.to(kb, { z: 1, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 })
          : gsap.to(kb, { z: 0, duration: 0.5, ease: 'power2.out' });
      }
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;
      const scale = 1 + 0.03 * kb.z;
      const mx = Math.min(8, ((scale - 1) * cssW) / 2), my = Math.min(8, ((scale - 1) * cssH) / 2);
      const x = pointer.x * mx, y = pointer.y * my;
      shared.filmDrift = { scale, x, y };
      const tf = scale < 1.0005 ? 'none' : `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) scale(${scale.toFixed(4)})`;
      if (tf !== lastTransform) { lastTransform = tf; canvas.style.transform = tf; }
      const gd = touch ? 0 : shared.galleryDim || 0; // filtering a full-screen canvas is slow on mobile GPUs
      const filter = gd > 0.01 ? `brightness(${(1 - 0.5 * gd).toFixed(2)}) blur(${(2 * gd).toFixed(1)}px)` : 'none';
      if (filter !== lastFilter) { lastFilter = filter; canvas.style.filter = filter; }
    }

    function tick() {
      if (disposed || document.hidden || shared.filmPaused || !loader) return;
      const st = timeline.state();
      shared.film = st;
      const f = st.kind === 'clip' ? st.p * (loader.n - 1) : 0;
      if (st.kind === 'clip') { cur = { clip: st.i - 1, i: f | 0 }; loader.seek(st.i - 1, f); }
      else { cur = { clip: -1, i: -1 }; loader.seek(Math.max(0, st.i - 1), st.i === 0 ? 0 : loader.n - 1); }
      drift(st);
      const nowMoving = st.kind === 'clip';
      if (nowMoving !== moving) { moving = nowMoving; sizeCanvas(); }
      // Redraw only when the picture would actually change.
      const o = shared.overlay;
      const key = `${st.kind}${st.i}:${st.kind === 'clip' ? Math.round(f * 50) : 0}:${(o.visit + o.sheet).toFixed(2)}:${door.alpha.toFixed(2)}:${touch ? (shared.galleryDim || 0).toFixed(2) : 0}`;
      if (dirty || key !== lastKey) { draw(st); dirty = false; lastKey = key; }
    }
    gsap.ticker.add(tick);

    /** Where a point of a chapter's artwork (landscape image fractions) is on screen right now, as viewport fractions. */
    shared.imagePoint = (stillId, fx, fy) => {
      const ch = CHAPTERS.find((c) => c.still === stillId);
      const img = loader?.still(stillId);
      if (!ch || !img || !W) return null;
      let ix = fx;
      if (portrait) {                       // phones see a 9:16 crop of the 16:9 painting
        const crop = (9 / 16) / (16 / 9);   // crop width as a fraction of the landscape width
        ix = (fx - (1 - crop) * ch.focalP) / crop;
      }
      const r = cover(img.width, img.height, stillFocal(ch));
      const x = (r.dx + r.dw * ix) / W, y = (r.dy + r.dh * fy) / H;
      const d = shared.filmDrift ?? { scale: 1, x: 0, y: 0 };
      return { x: 0.5 + (x - 0.5) * d.scale + d.x / cssW, y: 0.5 + (y - 0.5) * d.scale + d.y / cssH };
    };

    // The door transition into the Observatory Room: crossfade to the atelier, then push into the dome.
    shared.filmDoor = {
      open(focal, reduced) {
        const at = shared.imagePoint('kf1', focal[0], focal[1]) ?? { x: 0.5, y: 0.35 };
        wrap.style.transformOrigin = `${(at.x * 100).toFixed(1)}% ${(at.y * 100).toFixed(1)}%`;
        const tl = gsap.timeline({ onUpdate: markDirty });
        if (reduced) return tl.to(door, { alpha: 1, duration: 0.2 });
        return tl.to(door, { alpha: 1, duration: 0.3, ease: 'none' })
          .to(wrap, { scale: 2.4, duration: 0.9, ease: 'power2.in' }, 0.15);
      },
      close(reduced) {
        const tl = gsap.timeline({ onUpdate: markDirty });
        if (reduced) return tl.set(wrap, { scale: 1 }).to(door, { alpha: 0, duration: 0.2 });
        return tl.to(wrap, { scale: 1, duration: 0.9, ease: 'expo.out' }).to(door, { alpha: 0, duration: 0.3, ease: 'none' }, 0.55);
      },
      at: (focal) => shared.imagePoint('kf1', focal[0], focal[1]),
    };

    (async () => {
      try {
        const res = await fetch(asset('film/manifest.json'));
        const manifest = await res.json();
        if (disposed) return;
        loader = createFrameLoader({ manifest, portrait });
        loader.onLoad = (c, i) => { if (c === cur.clip && (i === cur.i || i === cur.i + 1)) markDirty(); };
        shared.loader = loader;
        window.__film = {
          get fallbacks() { return loader.stats.fallbacks; },
          get progress() { return loader.progress; },
          get scale() { return loader.stats.scale; },
          get state() { return shared.film; },
          reset() { loader.stats.fallbacks = 0; },
        };
        resize();
        await loader.start((p) => onProgress?.(p));
        if (disposed) return;
        markDirty();
        onReady?.();
      } catch (err) {
        console.error('Film failed to load', err);
        onProgress?.(1); onReady?.();
      }
    })();

    // Intro: fade up with a scale settle once the loader opens.
    const offIntro = bus.on('intro', () => {
      gsap.fromTo(wrap, { opacity: 0, scale: 1.08 }, { opacity: 1, duration: 0.9, ease: 'power2.out' });
      gsap.to(wrap, { scale: 1, duration: 1.6, ease: 'expo.out' });
      if (posterRef.current) gsap.to(posterRef.current, { opacity: 0, duration: 0.6, delay: 0.9 });
    });
    const onVis = () => { if (!document.hidden) markDirty(); };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      disposed = true;
      gsap.ticker.remove(tick);
      kbTween?.kill(); timeline.kill(); ro.disconnect();
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('visibilitychange', onVis);
      offIntro();
      loader?.dispose();
      shared.imagePoint = null; shared.loader = null; shared.filmDoor = null;
    };
  }, [portrait, onProgress, onReady]);

  return (
    <>
      {/* Static poster = LCP element; the canvas takes over once the film is ready. */}
      <div ref={posterRef} className="film-poster" aria-hidden="true" style={{ backgroundImage: `url(${stillUrl('kf0', { portrait })})` }} />
      <div ref={wrapRef} className="film" aria-hidden="true" style={{ opacity: 0 }}>
        <canvas ref={canvasRef} className="film__canvas" />
      </div>
      <div className="film-vignette" aria-hidden="true" />
    </>
  );
}
