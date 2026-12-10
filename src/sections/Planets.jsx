import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { bus, shared, pickDiscipline } from '../lib/bus.js';
import { disciplineByKey } from '../data/creators.js';
import { PLANETS } from '../data/planets.js';

/**
 * Invisible buttons laid exactly over the painted planets. Hovering or focusing one rings it in its
 * discipline colour and dims the rest of the painting; clicking filters the gallery.
 */
export default function Planets({ lit, onLight }) {
  const layer = useRef(null);
  const refs = useRef({});
  const dim = useRef(null);
  const litRef = useRef(lit);
  litRef.current = lit;

  useEffect(() => {
    let on = false;
    const last = {};
    // Follow the painting (including its slow drift). Only shown while that painting is the one on screen.
    const tick = () => {
      const f = shared.film;
      const show = !!f && f.kind === 'still' && f.i === 2 && !!shared.imagePoint;
      if (show !== on) { on = show; layer.current.classList.toggle('is-on', show); }
      if (!show) return;
      for (const p of PLANETS) {
        const c = shared.imagePoint('kf2', p.x, p.y);
        const e = shared.imagePoint('kf2', p.x + p.r, p.y);
        if (!c || !e) return;
        const r = (e.x - c.x) * window.innerWidth;
        const next = `${(c.x * window.innerWidth - r).toFixed(1)},${(c.y * window.innerHeight - r).toFixed(1)},${(r * 2).toFixed(1)}`;
        if (next !== last[p.key]) {
          last[p.key] = next;
          const [x, y, d] = next.split(',');
          Object.assign(refs.current[p.key].style, { width: `${d}px`, height: `${d}px`, transform: `translate3d(${x}px,${y}px,0)` });
        }
        if (litRef.current === p.key) {
          const hole = `radial-gradient(circle at ${(c.x * 100).toFixed(2)}% ${(c.y * 100).toFixed(2)}%, transparent ${r.toFixed(0)}px, rgba(5,8,16,.35) ${(r + 3).toFixed(0)}px)`;
          if (dim.current.dataset.hole !== hole) { dim.current.dataset.hole = hole; dim.current.style.background = hole; }
        }
      }
    };
    gsap.ticker.add(tick);

    // The "throw": the picked planet's halo flies down towards the gallery.
    const off = bus.on('orrery:throw', (slug) => {
      const p = PLANETS.find((x) => disciplineByKey[x.key].slug === slug);
      const el = p && refs.current[p.key];
      if (!el || !on || document.documentElement.classList.contains('rm')) return;
      const r = el.getBoundingClientRect();
      const halo = document.createElement('i');
      halo.className = 'planet-throw';
      Object.assign(halo.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, color: disciplineByKey[p.key].hex });
      document.body.appendChild(halo);
      gsap.to(halo, { x: window.innerWidth / 2 - r.left - r.width / 2, y: window.innerHeight * 1.05 - r.top, scale: 0.25, opacity: 0, duration: 0.9, ease: 'power2.in', onComplete: () => halo.remove() });
    });
    return () => { gsap.ticker.remove(tick); off(); };
  }, []);

  return (
    <div ref={layer} className="planets">
      <i ref={dim} className={`planets__dim ${lit ? 'is-on' : ''}`} aria-hidden="true" />
      {PLANETS.map((p) => {
        const d = disciplineByKey[p.key];
        return (
          <button key={p.key} ref={(el) => { refs.current[p.key] = el; }} type="button"
            className={`planet ${lit === p.key ? 'is-lit' : ''}`} style={{ color: d.hex }}
            aria-label={`${d.key}: ${d.count} creators. Show them in the gallery`}
            onPointerEnter={() => onLight(p.key)} onPointerLeave={() => onLight(null)}
            onFocus={() => onLight(p.key)} onBlur={() => onLight(null)}
            onClick={() => pickDiscipline(d.slug)}>
            <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49" /></svg>
            <span className="planet__label u-mono" aria-hidden="true">{d.key} · {d.count}</span>
          </button>
        );
      })}
    </div>
  );
}
