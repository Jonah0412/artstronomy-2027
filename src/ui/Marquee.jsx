import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { STICKERS } from '../data/stickers.js';
import Star from './Star.jsx';

const PHRASES = ['MANY VISIONS', 'ONE CREATIVE UNIVERSE', 'FREE ENTRANCE', '18—20 DEC 2026', '11AM—8PM', 'GMBB LEVEL 5', '22 CREATORS', '5 DISCIPLINES'];

// Full-bleed marquee strip: 60px/s, scroll velocity adds speed and direction follows the scroll.
export default function Marquee() {
  const track = useRef(null);
  const items = [];
  let star = 0;
  for (let rep = 0; rep < 3; rep++) {
    PHRASES.forEach((p, i) => {
      items.push(<span key={`${rep}-${i}`}>{p}</span>);
      star++;
      items.push(star % 3 === 0
        ? <img key={`s${rep}-${i}`} className="marquee__sticker" src={asset(STICKERS[(star / 3) % 16].still)} alt="" aria-hidden="true" width="28" height="28" />
        : <span key={`s${rep}-${i}`} className="marquee__star" aria-hidden="true"><Star /></span>);
    });
  }

  useEffect(() => {
    const el = track.current;
    if (prefersReducedMotion()) return undefined;
    let x = 0, dir = -1, mult = 1;
    const st = ScrollTrigger.create({ trigger: document.body, start: 0, end: 'max', onUpdate: (self) => {
      if (self.direction) dir = self.direction === 1 ? -1 : 1;
      mult = Math.min(6, Math.max(1, Math.abs(self.getVelocity()) / 40));
    } });
    let w = el.scrollWidth / 3; // one third = one full repeat; measured on resize, never per frame
    const ro = new ResizeObserver(() => { w = el.scrollWidth / 3; });
    ro.observe(el);
    const tick = (_t, dtMs) => {
      mult += (1 - mult) * 0.04; // ease back to cruising speed
      x += dir * 60 * mult * (dtMs / 1000);
      if (x <= -w) x += w; if (x >= 0) x -= w;
      el.style.transform = `translate3d(${x}px,0,0)`;
    };
    const io = new IntersectionObserver(([e]) => {
      gsap.ticker.remove(tick);
      if (e.isIntersecting) gsap.ticker.add(tick);
    });
    io.observe(el.parentElement);
    return () => { gsap.ticker.remove(tick); st.kill(); io.disconnect(); ro.disconnect(); };
  }, []);

  return (
    <div className="marquee" role="presentation" aria-hidden="true">
      <div ref={track} className="marquee__track">{items}</div>
    </div>
  );
}
