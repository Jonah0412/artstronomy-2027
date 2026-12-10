import { useEffect, useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { pickDiscipline } from '../lib/bus.js';
import { DISCIPLINES } from '../data/creators.js';
import { unitPx } from '../lib/useMedia.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import Planets from './Planets.jsx';

export default function Orrery() {
  const [active, setActive] = useState(DISCIPLINES[0].key);
  const [shown, setShown] = useState(DISCIPLINES[0].key);
  const [lit, setLit] = useState(null); // the planet being pointed at, from the painting or the legend
  const panel = useRef(null);

  // 0.35s crossfade + y 8u when the discipline changes
  useEffect(() => {
    if (active === shown) return;
    const u = unitPx();
    if (prefersReducedMotion()) { setShown(active); return; }
    gsap.to(panel.current, { autoAlpha: 0, y: -8 * u, duration: 0.15, ease: 'power2.in', onComplete: () => {
      setShown(active);
      gsap.fromTo(panel.current, { autoAlpha: 0, y: 8 * u }, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power3.out' });
    } });
  }, [active, shown]);

  const d = DISCIPLINES.find((x) => x.key === shown);
  const hover = (k) => { setLit(k); if (k) setActive(k); };

  return (
    <section id="orrery" data-chapter="orrery" className="section orrery">
      <SectionFrame label="CH.2 — THE ORRERY" />
      <Planets lit={lit} onLight={hover} />
      <div className="section__inner orrery__grid">
        <div className="orrery__head">
          <MisregisterTitle as="h2">Five disciplines, <em>one</em> gravity.</MisregisterTitle>
          <p className="body orrery__sub">Every creator orbits a discipline. Pick a planet to see who lives there.</p>
        </div>
        <ul className="orrery__legend" aria-label="Disciplines">
          {DISCIPLINES.map((x) => (
            <li key={x.key}>
              <button type="button" className={`legend ${active === x.key ? 'is-active' : ''}`}
                onMouseEnter={() => hover(x.key)} onMouseLeave={() => hover(null)} onFocus={() => hover(x.key)} onBlur={() => hover(null)}
                onClick={() => pickDiscipline(x.slug)}>
                <i className="legend__dot" style={{ background: x.color }} />
                <span className="legend__name">{x.key}</span>
                <span className="legend__count u-mono">{x.count}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="orrery__detail">
          <div ref={panel} className="detail-panel" aria-live="polite">
            <p className="detail-panel__k u-mono"><i style={{ background: d.color }} /> {d.key} · {d.count} {d.count === 1 ? 'creator' : 'creators'}</p>
            <p className="detail-panel__v"><strong>{d.key}:</strong> {d.blurb}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
