import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { bus, shared } from '../lib/bus.js';
import { createDprController, dprRange } from './quality.js';

/**
 * The page's one WebGL canvas. With a mouse it draws a few twinkling stars over the painting; it also
 * renders the Observatory Room. Phones and tablets skip the stars, so while you scroll there is nothing
 * for the GPU to draw but the painting: the canvas stays hidden until the room opens.
 */
export default function Stage() {
  const canvasRef = useRef(null);

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};

    (async () => {
      const canvas = canvasRef.current;
      const wantsStars = window.innerWidth >= 768 && window.matchMedia('(pointer: fine)').matches;
      let THREE, renderer, createStarfield;
      try {
        THREE = await import('three');
        if (wantsStars) ({ createStarfield } = await import('./starfield.js'));
        if (disposed) return;
        renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
        renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check blocks the main thread on first use
      } catch (err) {
        console.error('WebGL stage unavailable', err);
        shared.stageFailed = true;
        bus.emit('stage:failed');
        return;
      }
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
      camera.position.set(0, 0, 5);
      const stars = wantsStars ? createStarfield(THREE, scene, { count: window.innerWidth < 1200 ? 900 : 1400 }) : null;

      let W = 1, H = 1;
      let scrollY = window.scrollY;
      let titleBox = null; // the hero headline in document coordinates; stars dim inside it
      const dpr = createDprController(dprRange(window.devicePixelRatio, window.innerWidth < 768));
      let room = null;
      let suspended = false;
      let dirty = true;
      let lastRender = performance.now();

      const show = () => { canvas.style.visibility = !suspended && (room || stars) ? '' : 'hidden'; };
      function applySize() {
        renderer.setPixelRatio(dpr.value);
        renderer.setSize(W, H, false);
        if (stars) stars.material.uniforms.uPR.value = renderer.getPixelRatio();
        dirty = true;
      }
      function measureTitle() {
        const h1 = document.querySelector('.prologue h1');
        if (!h1) { titleBox = null; return; }
        const r = h1.getBoundingClientRect();
        titleBox = { left: r.left, right: r.right, top: r.top + window.scrollY, bottom: r.bottom + window.scrollY };
        dirty = true;
      }
      function resize() {
        W = canvas.clientWidth || window.innerWidth;
        H = canvas.clientHeight || window.innerHeight;
        dpr.setRange(dprRange(window.devicePixelRatio, window.innerWidth < 768));
        camera.aspect = W / H; camera.updateProjectionMatrix();
        if (stars) stars.material.uniforms.uAspect.value = W / H;
        applySize();
        room?.resize(W, H);
        measureTitle();
      }
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);
      resize();
      show();
      document.fonts.ready.then(measureTitle);
      dpr.ignore(performance.now() + 3000);

      let lastPointer = -1e9;
      let starBusyUntil = 0;
      const onScroll = () => { scrollY = window.scrollY; };
      const onMove = (e) => {
        lastPointer = performance.now();
        stars.material.uniforms.uPointer.value.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2);
      };
      if (stars) {
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('pointermove', onMove, { passive: true });
      }
      const offChapter = bus.on('chapter', () => { starBusyUntil = performance.now() + 1500; });
      const offIntro = bus.on('intro', measureTitle);

      const clock = { t: 0 };
      function frame(_time, interval) {
        if (disposed || suspended || document.hidden || (!room && !stars)) return;
        const now = performance.now();
        // The stars are only redrawn while something is happening, and then at half rate.
        if (!room && !(dirty || now - lastPointer < 1500 || now < starBusyUntil)) return;
        const gap = now - lastRender;
        if (gap < (room ? 14.5 : 31)) return;
        lastRender = now;
        const dt = Math.min(gap / 1000, 0.1);
        clock.t += dt;
        dirty = false;

        if (room) {
          room.update(dt, clock.t);
          renderer.render(room.scene, room.camera);
          if (dpr.sample(now, interval, performance.now() - now)) applySize();
          return;
        }
        const u = stars.material.uniforms;
        const target = shared.chapter === 'orrery' ? 0.5 : 0.35;
        u.uOpacity.value += (target - u.uOpacity.value) * 0.08;
        u.uTime.value = clock.t;
        if (titleBox && shared.chapter === 'prologue') {
          u.uBox.value.set(
            (titleBox.left / W) * 2 - 1, 1 - ((titleBox.bottom - scrollY) / H) * 2,
            (titleBox.right / W) * 2 - 1, 1 - ((titleBox.top - scrollY) / H) * 2,
          );
        } else u.uBox.value.set(2, 2, 2, 2);
        renderer.render(scene, camera);
      }
      gsap.ticker.add(frame);

      const onVisibility = () => { if (!document.hidden) { dirty = true; lastRender = performance.now(); } };
      document.addEventListener('visibilitychange', onVisibility);
      const onLost = (e) => { e.preventDefault(); shared.stageFailed = true; bus.emit('stage:failed'); };
      canvas.addEventListener('webglcontextlost', onLost);

      // ---- what the Observatory Room uses
      shared.stage = {
        THREE, renderer, canvas,
        get size() { return { w: W, h: H }; },
        /** Render `next` (the room) instead of the page scene; pass null to go back. */
        setRoom(next) {
          if (room === next) return;
          room = next;
          dirty = true;
          next?.resize(W, H);
          show();
        },
        suspend() { suspended = true; show(); },
        resume() { suspended = false; lastRender = performance.now(); dirty = true; show(); },
        redraw() { dirty = true; },
      };
      bus.emit('stage:ready', shared.stage);

      cleanup = () => {
        gsap.ticker.remove(frame);
        ro.disconnect();
        window.removeEventListener('scroll', onScroll); window.removeEventListener('pointermove', onMove);
        document.removeEventListener('visibilitychange', onVisibility);
        canvas.removeEventListener('webglcontextlost', onLost);
        offChapter(); offIntro();
        stars?.dispose(); renderer.dispose();
        shared.stage = null;
      };
    })();

    return () => { disposed = true; cleanup(); };
  }, []);

  return <canvas ref={canvasRef} className="stage" aria-hidden="true" />;
}
