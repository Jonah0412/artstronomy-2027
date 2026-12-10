import { useEffect, useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { PROGRAMME } from '../data/programme.js';
import { currentItemIndex, getExhibitionState, mytParts } from '../lib/countdown.js';
import { downloadIcs } from '../lib/ics.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { unitPx } from '../lib/useMedia.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import { Sticker } from '../ui/Sticker.jsx';
import Star from '../ui/Star.jsx';

function Moon({ phase }) {
  const ink = '#0a0f1b';
  return (
    <svg className="pack__moon" viewBox="0 0 64 64" aria-hidden="true">
      {phase === 'full' && <circle cx="32" cy="32" r="26" fill="#fffef6" stroke="#0d1424" strokeWidth="1.5" />}
      {phase !== 'full' && <circle cx="32" cy="32" r="26" fill="none" stroke={ink} strokeWidth="1.5" />}
      {phase === 'crescent' && <path d="M32 6A26 26 0 0 0 32 58A12 26 0 0 1 32 6Z" fill={ink} />}
      {phase === 'half' && <path d="M32 6A26 26 0 0 0 32 58Z" fill={ink} />}
    </svg>
  );
}
const PHASES = ['crescent', 'half', 'full'];
const p2 = (n) => String(n).padStart(2, '0');

function defaultDay() {
  const s = getExhibitionState();
  const d = mytParts().d;
  if (s.phase === 'live' && (d === 19 || d === 20)) return d - 17;
  return 1;
}

export default function Nights() {
  const [day, setDay] = useState(defaultDay);
  const [now, setNow] = useState(() => Date.now());
  const packs = useRef([]);
  const panel = useRef(null);
  const first = useRef(true);
  const root = useRef(null);

  // Looping sheen and pulse animations rest while the section is off screen.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => root.current.classList.toggle('is-offscreen', !e.isIntersecting));
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(id); }, []);

  // tear / re-seal animations on active change
  useEffect(() => {
    const u = unitPx();
    const rm = prefersReducedMotion();
    PROGRAMME.forEach((p, i) => {
      const el = packs.current[i]; if (!el) return;
      const flap = el.querySelector('.pack__flap');
      const open = p.day === day;
      if (rm || first.current) {
        gsap.set(flap, open ? { rotation: -25, yPercent: -140, autoAlpha: 0 } : { rotation: 0, yPercent: 0, autoAlpha: 1 });
        return;
      }
      if (open) {
        gsap.to(flap, { rotation: -25, yPercent: -160, xPercent: -20, autoAlpha: 0, duration: 0.5, ease: 'power3.in', overwrite: 'auto' });
      } else {
        gsap.to(flap, { rotation: 0, yPercent: 0, xPercent: 0, autoAlpha: 1, duration: 0.4, ease: 'power2.out', overwrite: 'auto' });
      }
    });
    if (!rm && !first.current && panel.current) {
      gsap.fromTo(panel.current.querySelectorAll('.row'), { y: 20 * u, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, stagger: 0.05, ease: 'power3.out', delay: 0.35 });
    }
    first.current = false;
  }, [day]);

  const onKey = (e, i) => {
    const n = PROGRAMME.length;
    let t = null;
    if (e.key === 'ArrowRight') t = (i + 1) % n; else if (e.key === 'ArrowLeft') t = (i - 1 + n) % n;
    else if (e.key === 'Home') t = 0; else if (e.key === 'End') t = n - 1;
    if (t == null) return;
    e.preventDefault(); setDay(PROGRAMME[t].day); packs.current[t]?.focus();
  };

  const onPackMove = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', ((e.clientX - r.left) / r.width) * 100);
    e.currentTarget.style.setProperty('--my', ((e.clientY - r.top) / r.height) * 100);
  };

  const current = PROGRAMME.find((p) => p.day === day);
  const st = getExhibitionState(now);
  const mt = mytParts(now);
  const isToday = st.phase === 'live' && current.date === `${mt.y}-${p2(mt.m)}-${p2(mt.d)}`;
  const nowIdx = isToday ? currentItemIndex(current.items, mt.h * 60 + mt.min) : -1;

  return (
    <section ref={root} id="nights" data-chapter="nights" data-sticker-zone className="section nights scrim-left">
      <SectionFrame label="CH.4 — THREE NIGHTS" />
      <div className="section__inner nights__inner">
        <MisregisterTitle as="h2">Three nights, <em>three</em> moons.</MisregisterTitle>

        <div className="packs" role="tablist" aria-label="Choose a night">
          {PROGRAMME.map((p, i) => {
            const rare = p.items.filter((it) => it[2]?.rare).length;
            const [wd, , dn] = p.label.split(' ');
            return (
              <button key={p.day} ref={(el) => { packs.current[i] = el; }} type="button" role="tab" id={`night-tab-${p.day}`}
                aria-selected={day === p.day} aria-controls="night-panel" tabIndex={day === p.day ? 0 : -1}
                className={`pack ${day === p.day ? 'is-open' : ''}`} onClick={() => setDay(p.day)} onKeyDown={(e) => onKey(e, i)} onPointerMove={onPackMove}>
                <span className="pack__foil" aria-hidden="true" />
                <span className="pack__flap" aria-hidden="true" />
                {day === p.day && <span className="pack__open u-mono" aria-hidden="true">Open</span>}
                <span className="pack__body">
                  <span className="pack__night u-mono">NIGHT {p2(p.day)}</span>
                  <Moon phase={PHASES[i]} />
                  <span className="pack__date display">{wd} {p.label.split(' ')[1]}</span>
                  <span className="pack__foot u-mono">
                    <span>DEC 2026 · {p.items.length} ACTS</span>
                    {rare > 0 && <span className="pack__rare" aria-label={`${rare} highlight${rare > 1 ? 's' : ''}`}><Star /> ×{rare}</span>}
                  </span>
                </span>
                <span className="visually-hidden">{p.label}</span>
              </button>
            );
          })}
        </div>

        <div id="night-panel" ref={panel} role="tabpanel" aria-labelledby={`night-tab-${day}`} className="ticket-strip" tabIndex={0}>
          <ul className="rows">
            {current.items.map(([time, title, opts = {}], i) => (
              <li key={`${day}-${i}`} className={`row ${opts.rare ? 'row--rare' : ''} ${i === nowIdx ? 'row--now' : ''}`}>
                <span className="row__time u-mono">{time}</span>
                <span className="row__title">
                  <span className="row__t1">{title}</span>
                  {opts.talk && <span className="row__talk serif-i">{opts.talk}</span>}
                </span>
                <span className="row__tags">
                  {i === nowIdx && <span className="tag tag--now u-mono">● NOW</span>}
                  {opts.ongoing && <span className="tag u-mono">ONGOING</span>}
                  {opts.rare && <span className="tag tag--rare u-mono"><Star /> HIGHLIGHT</span>}
                </span>
                <span className="row__sticker">{opts.rare && <Sticker n={9} size={44} />}</span>
              </li>
            ))}
          </ul>
        </div>
        <button type="button" className="cal u-mono" onClick={() => downloadIcs([day], `artstronomy-2026-night-${p2(day)}.ics`)}>Add this night to your calendar ↓</button>
      </div>
    </section>
  );
}
