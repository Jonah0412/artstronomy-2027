import { useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import { FAQ } from '../data/faq.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import { Sticker } from '../ui/Sticker.jsx';
import { SectionFrame } from '../ui/Crosshair.jsx';

// Torn-paper top and bottom edges: a seeded jagged polygon.
function tornClip() {
  let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const top = [], bot = [];
  for (let i = 0; i <= 48; i++) { const x = (i / 48) * 100; top.push(`${x.toFixed(2)}% ${(rnd() * 1.4).toFixed(2)}%`); bot.push(`${(100 - x).toFixed(2)}% ${(98.6 + rnd() * 1.4).toFixed(2)}%`); }
  return `polygon(${top.join(',')},${bot.join(',')})`;
}
const CLIP = tornClip();

function Item({ q, a, link, open, onToggle }) {
  const det = useRef(null);
  const body = useRef(null);
  const toggle = (e) => {
    e.preventDefault();
    const d = det.current, b = body.current;
    if (prefersReducedMotion()) { d.open = !d.open; onToggle(d.open); return; }
    if (d.open) {
      onToggle(false);
      gsap.to(b, { height: 0, duration: 0.4, ease: 'power3.inOut', onComplete: () => { d.open = false; } });
    } else {
      d.open = true; onToggle(true);
      gsap.fromTo(b, { height: 0 }, { height: 'auto', duration: 0.45, ease: 'power3.out' });
    }
  };
  return (
    <details ref={det} className={`faq ${open ? 'is-open' : ''}`}>
      <summary onClick={toggle}><span className="faq__q">{q}</span><span className="faq__plus" aria-hidden="true">+</span></summary>
      <div ref={body} className="faq__a">
        <p>{a}{link?.ar && <> <a className="faq__link" href={asset('ar-poster/')}>{link.label}</a></>}</p>
      </div>
    </details>
  );
}

export default function AskedBefore() {
  const [openIdx, setOpen] = useState(-1);
  return (
    <section id="asked" data-chapter="visit" className="section asked" data-no-scrim>
      <SectionFrame label="CH.5 — ASKED BEFORE" />
      <div className="paper" style={{ clipPath: CLIP }}>
        <div className="paper__inner">
          <div className="paper__head">
            <MisregisterTitle as="h2" className="paper__h2">Asked <em>before.</em></MisregisterTitle>
          </div>
          <div className="paper__list">
            {FAQ.map((f, i) => <Item key={f.q} {...f} open={openIdx === i} onToggle={(o) => setOpen(o ? i : -1)} />)}
          </div>
        </div>
        <span className="tape tape--l" aria-hidden="true"><Sticker n={2} size={96} /></span>
      </div>
    </section>
  );
}
