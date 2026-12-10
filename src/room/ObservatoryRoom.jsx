import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { bus, scroller, shared } from '../lib/bus.js';
import { roomPanoUrl } from '../lib/images.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { PANO, STATIONS, REST, PLAQUE, ENTRY_FOCAL, stationById } from '../data/room.js';
import { createLook, project, stationRect } from './roomLook.js';
import { createRoomScene, loadPano } from '../three/room.js';
import { createDeviceLook, isHandheld } from '../immersive/device-look.js';
import { panoWidth } from './entry.js';
import Pill from '../ui/Pill.jsx';
import Star from '../ui/Star.jsx';
import Candles from './Candles.jsx';
import RoomFlat from './RoomFlat.jsx';
import RoomHelp from './RoomHelp.jsx';
import DialScanner from './DialScanner.jsx';
import PosterView from './PosterView.jsx';

const VirtualGallery = lazy(() => import('../gallery/VirtualGallery.jsx').then((m) => ({ default: m.VirtualGallery })));

const DEG = Math.PI / 180;
const NAV_NAMES = { ar: 'AR camera', gallery: 'Gallery', scanner: 'Radio scanner', website: 'Exit' };
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const finished = (tween) => new Promise((resolve) => { if (tween) tween.eventCallback('onComplete', resolve); else resolve(); });

/** The page's 3D stage, once it exists (null if WebGL is unavailable). */
function stageReady(timeout) {
  return new Promise((resolve) => {
    if (shared.stage) { resolve(shared.stage); return; }
    if (shared.stageFailed) { resolve(null); return; }
    const offs = [];
    const done = (value) => { clearTimeout(timer); offs.forEach((off) => off()); resolve(value); };
    const timer = setTimeout(() => done(null), timeout);
    offs.push(bus.on('stage:ready', done), bus.on('stage:failed', () => done(null)));
  });
}

/** Width of the dial on screen, in px, once zoomed in. */
const dialZoom = (station, width, height) => 2 * Math.atan(Math.tan(station.r) / (0.72 * Math.min(1, width / height)));

export default function ObservatoryRoom({ via, opener, station, closing, onStation, onExit, onClosed }) {
  const reduced = useRef(prefersReducedMotion()).current;
  const [mode, setMode] = useState('loading'); // loading | 3d | flat
  const [phase, setPhase] = useState('entering'); // entering | in | leaving
  const [open, setOpen] = useState(null); // the station whose view is showing
  const [sheet, setSheet] = useState(false);
  const [hover, setHoverState] = useState(null);
  const [motion, setMotion] = useState('off');

  const dialog = useRef(null);
  const surface = useRef(null);
  const flare = useRef(null);
  const label = useRef(null);
  const plaque = useRef(null);
  const dial = useRef(null);
  const hits = useRef({});
  const navButtons = useRef({});
  const room = useRef({}); // stage, look, scene, sensors, calibrator, tweens
  const openRef = useRef(null);
  openRef.current = open;
  const hoverRef = useRef(null);
  const drag = useRef(null);
  const handlers = useRef({});
  handlers.current = { station, onStation, onExit };

  const setHover = (id) => {
    hoverRef.current = id;
    setHoverState(id);
    room.current.scene?.setHover(id);
  };
  const select = (id) => { if (room.current.suppressClick) return; if (id === 'website') onExit(); else onStation(id); };

  // ---- every rendered frame: move the DOM over the painting
  const placeBox = (el, rect) => {
    if (!el) return;
    const key = `${rect.front}|${rect.left.toFixed(1)}|${rect.top.toFixed(1)}|${rect.width.toFixed(1)}|${rect.height.toFixed(1)}`;
    if (el.dataset.box === key) return;
    el.dataset.box = key;
    el.style.transform = rect.front ? `translate3d(${rect.left.toFixed(1)}px,${rect.top.toFixed(1)}px,0)` : 'translate3d(-9999px,0,0)';
    el.style.width = `${rect.width.toFixed(1)}px`;
    el.style.height = `${rect.height.toFixed(1)}px`;
  };
  const place = (view) => {
    const r = room.current;
    STATIONS.forEach((s) => placeBox(hits.current[s.id], stationRect(s, view)));
    if (plaque.current) {
      const at = project(PLAQUE.yaw, PLAQUE.pitch, view);
      plaque.current.style.transform = at.front ? `translate3d(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px,0) translate(-50%,-50%)` : 'translate3d(-9999px,0,0)';
    }
    const hovered = hoverRef.current && stationById(hoverRef.current);
    if (label.current && hovered) {
      const rect = stationRect(hovered, view);
      const half = label.current.offsetWidth / 2;
      const x = Math.min(view.width - half - 12, Math.max(half + 12, rect.left + rect.width / 2));
      const y = Math.min(view.height - 150, rect.top + rect.height + 10);
      label.current.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) translateX(-50%)`;
    }
    if (openRef.current === 'scanner' && dial.current) {
      const s = stationById('scanner');
      const px = (vfov) => (Math.tan(s.r) / Math.tan(vfov / 2)) * view.height;
      const final = px(r.look.zoom.vfov);
      const at = project(s.yaw, s.pitch, view);
      const el = dial.current;
      el.style.width = el.style.height = `${final.toFixed(1)}px`;
      el.style.transform = `translate3d(${(at.x - final / 2).toFixed(1)}px,${(at.y - final / 2).toFixed(1)}px,0) scale(${(px(view.vfov) / final).toFixed(4)})`;
      el.style.opacity = Math.min(1, r.look.zoom.k ** 3).toFixed(3);
    }
    r.calibrator?.update(view);
  };
  const placeRef = useRef(place);
  placeRef.current = place;

  // ---- the way in
  async function build() {
    const r = room.current;
    try {
      const stage = await stageReady(5000);
      if (!stage) return null;
      const texture = await loadPano(roomPanoUrl(panoWidth()), stage.renderer);
      r.stage = stage;
      r.look = createLook({ pano: PANO, rest: REST, size: { width: stage.size.w, height: stage.size.h } });
      r.scene = createRoomScene({
        texture,
        look: r.look,
        stations: STATIONS,
        onFrame: (view) => placeRef.current(view),
        onResize: (width, height) => {
          r.look.resize({ width, height });
          if (openRef.current === 'scanner') {
            r.look.zoom.vfov = dialZoom(stationById('scanner'), width, height);
            setSheet(Math.min(width, height) * 0.72 < 380);
          }
        },
      });
      return r.scene;
    } catch (err) {
      console.warn('Observatory Room: using the flat painting.', err);
      return null;
    }
  }

  async function enter() {
    const r = room.current;
    const html = document.documentElement;
    r.scrollY = window.scrollY;
    scroller.lenis?.stop(); // the page doesn't move while we're inside
    document.getElementById('root').inert = true;
    shared.roomMoving = true;
    dialog.current.focus({ preventScroll: true });

    // Through the door: the film pushes into the atelier.
    r.door = via === 'door' && !reduced && !!shared.filmDoor;
    let pushIn = Promise.resolve();
    if (r.door) {
      html.classList.add('is-entering');
      pushIn = finished(shared.filmDoor.open(ENTRY_FOCAL, false));
    }
    const [scene] = await Promise.all([reduced ? null : build(), pushIn, wait(400)]);

    if (r.door) await finished(gsap.to(flare.current, { opacity: 1, duration: 0.2, ease: 'power1.in' }));
    html.classList.add('is-room');
    shared.filmPaused = true;
    if (scene) {
      if (r.door) {
        // arrive through a slightly longer lens, then open out
        Object.assign(r.look.zoom, { yaw: r.look.current.yaw, pitch: r.look.current.pitch, vfov: 30 * DEG, k: 1 });
        r.zoomTween = gsap.to(r.look.zoom, { k: 0, duration: 0.5, ease: 'power2.out' });
      }
      r.stage.setRoom(scene);
      if (!r.door) gsap.fromTo(r.stage.canvas, { opacity: 0 }, { opacity: 1, duration: 0.6, clearProps: 'opacity' });
      setMode('3d');
      r.sensors = createDeviceLook({
        read: () => ({ yaw: -r.look.target.yaw, pitch: r.look.target.pitch }),
        apply: (v) => r.look.aim(-v.yaw, v.pitch),
        blocked: () => !!drag.current || !!openRef.current,
        onState: setMotion,
      });
      if (isHandheld()) r.sensors.start(false);
    } else setMode('flat');
    gsap.to(flare.current, { opacity: 0, duration: 0.5, ease: 'power1.out' });
    setPhase('in');
  }

  // ---- the way out
  async function leave() {
    const r = room.current;
    const html = document.documentElement;
    await r.entering;
    setPhase('leaving');
    setHover(null);
    r.zoomTween?.kill();
    r.flashTween?.kill();
    setOpen(null);
    await wait(30); // let an open station unmount first
    if (r.suspended) { r.stage.resume(); r.suspended = false; }
    r.sensors?.dispose();
    r.calibrator?.dispose();
    r.calibrator = null;

    if (r.scene && !reduced) {
      if (r.look.zoom.k > 0.01) await finished(gsap.to(r.look.zoom, { k: 0, duration: 0.25 }));
      const door = stationById('website');
      Object.assign(r.look.zoom, { yaw: door.yaw, pitch: door.pitch, vfov: 30 * DEG });
      gsap.to(flare.current, { opacity: 1, duration: 0.2, delay: 0.3 });
      await finished(gsap.to(r.look.zoom, { k: 1, duration: 0.5, ease: 'power2.in' }));
    }
    r.stage?.setRoom(null);
    r.scene?.dispose();
    r.scene = null;
    html.classList.remove('is-room');
    shared.filmPaused = false;

    // Put the page back exactly where it was, then pull the film back out.
    window.scrollTo(0, r.scrollY);
    scroller.lenis?.scrollTo(r.scrollY, { immediate: true, force: true });
    shared.filmDoor?.close(!r.door);
    html.classList.add('is-returning');
    html.classList.remove('is-entering');
    gsap.to(flare.current, { opacity: 0, duration: 0.5 });
    await wait(reduced ? 200 : r.door ? 900 : 300);
    html.classList.remove('is-returning');

    shared.roomMoving = false;
    document.getElementById('root').inert = false;
    scroller.lenis?.start();
    const back = opener?.isConnected && opener !== document.body ? opener : document.getElementById('main');
    back?.focus({ preventScroll: true });
    onClosed();
  }

  useEffect(() => { room.current.entering = enter(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (closing) leave(); }, [closing]); // eslint-disable-line react-hooks/exhaustive-deps

  // WebGL lost while inside: carry on with the flat painting.
  useEffect(() => bus.on('stage:failed', () => {
    const r = room.current;
    if (!r.scene) return;
    r.stage.setRoom(null);
    r.scene.dispose();
    r.scene = null;
    r.look = null;
    setSheet(true);
    setMode('flat');
  }), []);

  // Calibration (development only).
  useEffect(() => {
    if (!import.meta.env.DEV || mode !== '3d' || !new URLSearchParams(window.location.search).has('room-calibrate')) return;
    import('./calibrate.js').then(({ startCalibration }) => {
      const r = room.current;
      if (r.look && !r.calibrator) r.calibrator = startCalibration({ root: dialog.current, look: r.look });
    });
  }, [mode]);

  // ---- stations
  useEffect(() => {
    if (phase !== 'in' || station === openRef.current) return;
    const r = room.current;
    const previous = openRef.current;
    r.zoomTween?.kill();
    r.flashTween?.kill();
    gsap.set(flare.current, { opacity: 0 });
    setHover(null);

    if (!station) {
      setOpen(null);
      if (r.look) r.zoomTween = gsap.to(r.look.zoom, { k: 0, duration: 0.6, ease: 'power2.inOut' });
      setTimeout(() => navButtons.current[previous]?.focus({ preventScroll: true }), 60);
      return;
    }
    if (!r.look) { setSheet(true); setOpen(station); return; } // flat painting

    const s = stationById(station);
    const { width, height } = r.look.view();
    const vfov = station === 'scanner' ? dialZoom(s, width, height) : (station === 'ar' ? 14 : 18) * DEG;
    r.look.zoom.k = 0;
    Object.assign(r.look.zoom, { yaw: s.yaw, pitch: s.pitch, vfov });
    if (station === 'gallery') {
      // zoom into a frame, then through a gold flash into the gallery
      setOpen(null);
      r.zoomTween = gsap.to(r.look.zoom, { k: 1, duration: 0.7, ease: 'power2.in' });
      r.flashTween = gsap.to(flare.current, {
        opacity: 1, duration: 0.25, delay: 0.45,
        onComplete: () => { setOpen('gallery'); gsap.to(flare.current, { opacity: 0, duration: 0.4, delay: 0.15 }); },
      });
      return;
    }
    setSheet(station === 'scanner' && Math.min(width, height) * 0.72 < 380);
    setOpen(station);
    r.zoomTween = gsap.to(r.look.zoom, { k: 1, duration: station === 'ar' ? 0.6 : 0.7, ease: 'power2.inOut' });
  }, [station, phase]); // eslint-disable-line react-hooks/exhaustive-deps

  // The gallery has its own renderer, so ours stops while it is open: only one ever draws.
  useEffect(() => {
    const r = room.current;
    if (open === 'gallery' && r.stage && !r.suspended) { r.stage.suspend(); r.suspended = true; }
    else if (open !== 'gallery' && r.suspended) { r.stage.resume(); r.suspended = false; }
  }, [open]);

  // Escape goes back one level: station, then seat, then the website.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      if (handlers.current.station) handlers.current.onStation(null); else handlers.current.onExit();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  function trapTab(e) {
    if (e.key !== 'Tab') return;
    const items = [...dialog.current.querySelectorAll('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), iframe, [tabindex="0"]')]
      .filter((el) => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    const inside = items.includes(document.activeElement);
    if (e.shiftKey && (!inside || document.activeElement === first)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (!inside || document.activeElement === last)) { e.preventDefault(); first.focus(); }
  }

  // ---- looking around
  const onPointerDown = (e) => {
    if (e.button !== 0 || openRef.current) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, startX: e.clientX, startY: e.clientY, moved: false };
  };
  const onPointerMove = (e) => {
    const r = room.current;
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (!d.moved && Math.hypot(e.clientX - d.startX, e.clientY - d.startY) > 6) {
      d.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
      e.currentTarget.classList.add('is-dragging');
    }
    if (d.moved && r.look && !r.look.locked) r.look.drag(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX;
    d.y = e.clientY;
  };
  const onPointerEnd = (e) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    e.currentTarget.classList.remove('is-dragging');
    if (d.moved) { // a drag that ends on an object must not open it
      room.current.suppressClick = true;
      setTimeout(() => { room.current.suppressClick = false; }, 0);
    }
  };
  const onSurfaceKey = (e) => {
    const r = room.current;
    if (!r.look || openRef.current) return;
    if (r.look.key(e.key)) { e.preventDefault(); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const view = r.look.view();
    const nearest = [...STATIONS].sort((a, b) => Math.hypot(a.yaw - view.yaw, a.pitch - view.pitch) - Math.hypot(b.yaw - view.yaw, b.pitch - view.pitch))[0];
    select(hoverRef.current ?? nearest.id);
  };
  const aimAt = (id) => { const s = stationById(id); room.current.look?.aim(s.yaw, s.pitch); };

  const fullScreen = open === 'ar' || open === 'gallery';

  return (
    <div ref={dialog} className={`room room--${mode} is-${phase}`} role="dialog" aria-modal="true" aria-labelledby="room-title" tabIndex={-1} onKeyDown={trapTab}>
      <h2 id="room-title" className="visually-hidden">The Observatory Room</h2>

      {mode === '3d' && !fullScreen && (
        <div className="room__view" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
          <div ref={surface} className="room__surface" tabIndex={open ? -1 : 0} role="application"
            aria-label="The study. Drag or use the arrow keys to look around, Home to face the desk, Enter to open what is in front of you." onKeyDown={onSurfaceKey} />
          <p ref={plaque} className="room-plaque"><Star /> Hoshi’s study</p>
          {!open && STATIONS.map((s) => (
            <button key={s.id} ref={(el) => { hits.current[s.id] = el; }} type="button" className="room-hit" aria-label={s.label}
              onPointerEnter={() => setHover(s.id)} onPointerLeave={() => setHover(null)}
              onFocus={(e) => { setHover(s.id); if (e.currentTarget.matches(':focus-visible')) aimAt(s.id); }}
              onBlur={() => setHover(null)} onClick={() => select(s.id)} />
          ))}
          <p ref={label} className="room-label pill pill--static" aria-hidden="true" hidden={!hover || !!open}>{hover && `${stationById(hover).label} →`}</p>
        </div>
      )}

      {mode === 'flat' && !fullScreen && <RoomFlat hover={hover} onHover={setHover} onSelect={select} />}

      {open === 'scanner' && <DialScanner sheet={sheet || mode === 'flat'} dialRef={dial} onClose={() => onStation(null)} />}
      {open === 'ar' && <PosterView onClose={() => onStation(null)} />}
      {open === 'gallery' && (
        <div className="room-gallery">
          <Suspense fallback={<Candles />}>
            <VirtualGallery onClose={() => onStation(null)} onWebsite={onExit} />
          </Suspense>
        </div>
      )}

      {mode !== 'loading' && !fullScreen && (
        <>
          {!(open === 'scanner' && (sheet || mode === 'flat')) && (
            <>
              <Pill className="room__leave" onClick={onExit}>Leave ✕</Pill>
              <nav className="room__nav" aria-label="Room stations">
                {STATIONS.map((s) => (
                  <Pill key={s.id} className={`room__navpill ${hover === s.id ? 'is-hover' : ''}`} aria-current={open === s.id ? 'true' : undefined}
                    data-station={s.id} onPointerEnter={() => setHover(s.id)} onPointerLeave={() => setHover(null)}
                    onFocus={(e) => { navButtons.current[s.id] = e.currentTarget; setHover(s.id); if (!openRef.current) aimAt(s.id); }}
                    onBlur={() => setHover(null)} onClick={(e) => { navButtons.current[s.id] = e.currentTarget; select(s.id); }}>
                    <span className="room__navlong">{s.title}</span><span className="room__navshort" aria-hidden="true">{NAV_NAMES[s.id]}</span>
                  </Pill>
                ))}
              </nav>
            </>
          )}
          {mode === '3d' && !open && (
            <RoomHelp motion={motion} onMotion={(on) => (on ? room.current.sensors?.start(true) : room.current.sensors?.stop())} />
          )}
        </>
      )}

      {mode === 'loading' && <Candles />}
      <div ref={flare} className="room__flare" aria-hidden="true" />
    </div>
  );
}
