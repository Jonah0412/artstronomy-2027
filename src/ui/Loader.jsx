import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { StickerSprite } from './Sticker.jsx';
import Star, { STAR_PATH } from './Star.jsx';
import { asset } from '../lib/asset.js';
import { useReducedMotion } from '../lib/useReducedMotion.js';

const N = 22; // one star per creator

// Loose spiral of 22 points in a 1000×1000 box
const POINTS = Array.from({ length: N }, (_, i) => {
  const a = i * 0.92 + 0.4, r = 70 + i * 21;
  return { x: 500 + Math.cos(a) * r * 1.0, y: 500 + Math.sin(a) * r * 0.62 };
});

/**
 * "The sky is loading 0%". `progress` is the real Phase A progress (0..1).
 * Counter tweens toward it (never backwards); at 100% it flips to ✦, the constellation collapses to the centre,
 * and the overlay irises shut with clip-path. onIris(0.75s into exit) starts the Prologue intro.
 */
export default function Loader({ progress, ready, onIris, onDone }) {
  const root = useRef(null);
  const counter = useRef({ val: 0 });
  const numRef = useRef(null);
  const starsRef = useRef([]);
  const linesRef = useRef([]);
  const svgRef = useRef(null);
  const barRef = useRef(null);
  const exited = useRef(false);
  const started = useRef(performance.now());
  const rm = useReducedMotion();
  const latest = useRef({ progress: 0, ready: false });
  latest.current = { progress, ready };

  // Counter + constellation follow the real progress
  useEffect(() => {
    const target = Math.max(counter.current.val, Math.min(1, progress) * 100);
    gsap.to(counter.current, {
      val: target, duration: 0.4, ease: 'power1.out', overwrite: true,
      onUpdate: () => {
        const v = counter.current.val;
        if (numRef.current) numRef.current.textContent = Math.round(v);
        if (barRef.current) barRef.current.style.transform = `scaleX(${v / 100})`;
        starsRef.current.forEach((el, i) => { if (el) el.classList.toggle('is-lit', v >= ((i + 1) / N) * 100 - 0.01); });
        linesRef.current.forEach((el, i) => { if (el) el.classList.toggle('is-lit', v >= ((i + 2) / N) * 100 - 0.01); });
      },
    });
  }, [progress]);

  // Exit: min 1.2s on screen; give up waiting after 8s (phase B keeps streaming)
  useEffect(() => {
    const check = setInterval(() => {
      if (exited.current) return;
      const elapsed = performance.now() - started.current;
      const done = latest.current.ready && counter.current.val >= 99.5;
      if ((done && elapsed >= 1200) || elapsed >= 8000) { exited.current = true; clearInterval(check); exit(); }
    }, 80);
    return () => clearInterval(check);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exit() {
    const el = root.current;
    if (rm) {
      gsap.to(el, { opacity: 0, duration: 0.3, onStart: onIris, onComplete: onDone });
      return;
    }
    root.current.classList.add('is-done');
    const tl = gsap.timeline({ onComplete: onDone });
    tl.to(svgRef.current, { scale: 0.05, opacity: 0, duration: 0.5, ease: 'power3.in', transformOrigin: '50% 50%' }, 0)
      .to(el, { clipPath: 'circle(0% at 50% 50%)', duration: 1.1, ease: 'expo.inOut' }, 0.5)
      .call(onIris, null, 0.75 + 0.5 * 0); // intro starts 0.75s into the exit
    gsap.set(el, { clipPath: 'circle(150% at 50% 50%)' });
  }

  return (
    <div ref={root} className="loader" role="status" aria-live="polite" aria-label="Loading the sky">
      {!rm && (
        <svg ref={svgRef} className="loader__sky" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {POINTS.slice(1).map((p, i) => (
            <line key={i} ref={(el) => { linesRef.current[i] = el; }} className="loader__line" x1={POINTS[i].x} y1={POINTS[i].y} x2={p.x} y2={p.y} />
          ))}
          {POINTS.map((p, i) => (
            <g key={i} transform={`translate(${p.x} ${p.y})`}><path ref={(el) => { starsRef.current[i] = el; }} className="loader__star" d={STAR_PATH} /></g>
          ))}
        </svg>
      )}
      <div className="loader__center">
        {rm
          ? <img className="loader__still" src={asset('assets/hoshi-mascot.webp')} alt="" width="200" height="200" />
          : <StickerSprite size={128} />}
        <p className="loader__label u-mono">The sky is loading</p>
        <p className="loader__count" aria-hidden="true"><span ref={numRef} className="loader__num">0</span><span className="loader__pct">{rm ? '' : '%'}</span><Star className="loader__done" /></p>
        {rm && <div className="loader__bar"><i ref={barRef} /></div>}
      </div>
    </div>
  );
}
