import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { gsap, ScrollTrigger } from './lib/gsap.js';
import { asset } from './lib/asset.js';
import { stillUrl } from './lib/images.js';
import { scheduleRefresh } from './lib/live.js';
import { bus, scroller, shared } from './lib/bus.js';
import { useReducedMotion } from './lib/useReducedMotion.js';
import { useIsMobile } from './lib/useMedia.js';
import { CHAPTERS, SECTION_TO_NAV } from './data/chapters.js';
import FilmCanvas from './film/FilmCanvas.jsx';
import Loader from './ui/Loader.jsx';
import Header from './ui/Header.jsx';
import { ChapterRail } from './ui/ChapterRail.jsx';
import StickerTrail from './ui/StickerTrail.jsx';
import Marquee from './ui/Marquee.jsx';
import { Crosshair } from './ui/Crosshair.jsx';
import Prologue from './sections/Prologue.jsx';
import Atelier from './sections/Atelier.jsx';
import Orrery from './sections/Orrery.jsx';
import Gallery from './sections/Gallery.jsx';
import Nights from './sections/Nights.jsx';
import Visit from './sections/Visit.jsx';
import AskedBefore from './sections/AskedBefore.jsx';
import Finale from './sections/Finale.jsx';
import NotFound from './sections/NotFound.jsx';
import RoomHost from './room/RoomHost.jsx';

// Stage (three.js) is lazy: its chunk only downloads after the loader starts to exit.
const Stage = lazy(() => import('./three/Stage.jsx'));

function useRoute() {
  const base = import.meta.env.BASE_URL;
  const p = window.location.pathname;
  const rest = p.startsWith(base) ? p.slice(base.length) : p.replace(/^\//, '');
  return rest === '' || rest === 'index.html' ? 'site' : '404';
}

const TITLES = { prologue: 'Many Visions, One Creative Universe', atelier: 'The Atelier', orrery: 'The Orrery', gallery: 'The Gallery', nights: 'Three Nights', visit: 'Visit & RSVP', finale: 'Goodnight' };

export default function App() {
  const route = useRoute();
  const rm = useReducedMotion();
  const mobile = useIsMobile();
  const [phase, setPhase] = useState('loading'); // loading | exiting | done
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);

  /* html flags */
  useEffect(() => {
    const el = document.documentElement;
    el.classList.toggle('rm', rm);
    el.classList.toggle('show-grid', new URLSearchParams(window.location.search).has('grid'));
    const portrait = window.matchMedia('(max-width: 767px)').matches;
    CHAPTERS.forEach(({ still }) => el.style.setProperty(`--still-${still}`, `url(${stillUrl(still, { portrait })})`));
    el.style.setProperty('--grain', `url(${asset('textures/grain.png')})`);
  }, [rm]);

  /* 404 route: no film, no loader */
  if (route === '404') return <NotFoundShell />;

  /* eslint-disable react-hooks/rules-of-hooks */
  const onProgress = useCallback((p) => setProgress(p), []);
  const onReady = useCallback(() => setReady(true), []);

  // Reduced motion: no film; just preload the stills so the progress bar is honest.
  useEffect(() => {
    if (!rm) return;
    let n = 0;
    CHAPTERS.forEach(({ still }) => { const i = new Image(); i.onload = i.onerror = () => { n++; setProgress(n / CHAPTERS.length); if (n === CHAPTERS.length) setReady(true); }; i.src = stillUrl(still); });
  }, [rm]);

  useEffect(() => {
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);
    document.body.classList.add('is-loading');
  }, []);

  /* Lenis + ScrollTrigger (disabled under reduced motion) */
  useEffect(() => {
    const emit = (y, velocity = 0) => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      shared.scrollProgress = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      shared.scrollVelocity = velocity;
      bus.emit('scroll', { y });
    };
    if (rm) {
      const onScroll = () => emit(window.scrollY);
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      return () => window.removeEventListener('scroll', onScroll);
    }
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1, syncTouch: false, autoRaf: false });
    scroller.lenis = lenis;
    lenis.on('scroll', ScrollTrigger.update);
    lenis.on('scroll', (l) => emit(l.scroll, l.velocity));
    const tick = (t) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    lenis.stop(); // held until the loader exits
    return () => { gsap.ticker.remove(tick); lenis.destroy(); scroller.lenis = null; };
  }, [rm]);

  /* Chapter detection -> bus 'chapter' + document title */
  useEffect(() => {
    const els = [...document.querySelectorAll('main section[id], footer[id]')];
    // One position-based detector. A pinned section (the gallery) is measured through its
    // pin-spacer, because the pinned element itself stays fixed while the spacer carries the scroll length.
    const detect = () => {
      const line = window.innerHeight * 0.55;
      let hit = null;
      for (const el of els) {
        const box = el.closest('.pin-spacer') || el;
        const r = box.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) { hit = el; break; }
      }
      if (!hit) return;
      const id = SECTION_TO_NAV[hit.id] ?? hit.id;
      if (shared.chapter === id) return;
      shared.chapter = id;
      bus.emit('chapter', { id });
      document.title = `ARTStronomy 2026 — ${TITLES[id]}`;
    };
    const sts = [ScrollTrigger.create({ start: 0, end: 'max', onUpdate: detect, onRefresh: detect })];
    detect();
    // reduced motion: sections crossfade in
    let io;
    if (rm) {
      io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('rm-in')), { threshold: 0.05 });
      els.forEach((el) => io.observe(el));
    }
    return () => { sts.forEach((s) => s.kill()); io?.disconnect(); };
  }, [rm]);

  // Layout settles after fonts + loader: refresh ScrollTrigger measurements.
  useEffect(() => { document.fonts?.ready.then(scheduleRefresh); }, []);
  useEffect(() => { if (phase === 'done') scheduleRefresh(); }, [phase]);

  const onIris = useCallback(() => {
    shared.introDone = true;
    setPhase('exiting');
    document.body.classList.remove('is-loading');
    scroller.lenis?.start();
    bus.emit('intro');
  }, []);
  const onDone = useCallback(() => setPhase('done'), []);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <div className="chart" aria-hidden="true">
        <i className="chart__rail" /><i className="chart__header" />
        <div className="chart__guide">{Array.from({ length: 12 }, (_, i) => <i key={i} />)}</div>
        <Crosshair pos="chart" />
      </div>
      <Header />
      <ChapterRail />
      <main id="main" tabIndex={-1}>
        <Prologue />
        <Atelier />
        <Marquee />
        <Orrery />
        <Gallery />
        <Nights />
        <Visit />
        <AskedBefore />
      </main>
      <Finale />

      {/* Fixed layers after <main> so their effects (ScrollTriggers) run after the sections are mounted */}
      {!rm && <FilmCanvas onProgress={onProgress} onReady={onReady} portrait={mobile} />}
      {!rm && (phase !== 'loading') && <Suspense fallback={null}><Stage /></Suspense>}
      <StickerTrail />
      <RoomHost ready={phase === 'done'} />
      {phase !== 'done' && <Loader progress={progress} ready={ready} onIris={onIris} onDone={onDone} />}
    </>
  );
}

function NotFoundShell() {
  const rm = useReducedMotion();
  useEffect(() => { document.title = 'Page not found — ARTStronomy 2026'; document.documentElement.classList.toggle('rm', rm); }, [rm]);
  return <><div className="film-vignette" aria-hidden="true" /><Header plain /><NotFound /></>;
}
