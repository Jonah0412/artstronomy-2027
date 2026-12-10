import Star from './Star.jsx';
import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import Pill from './Pill.jsx';

export function Crosshair({ pos = 'tl' }) {
  return (
    <span className={`crosshair crosshair--${pos}`} aria-hidden="true"><span className="crosshair__glyph"><Star /></span></span>
  );
}

// Section chrome: the "CH.n — NAME" pill on the rail plus ✦ crosshairs at the content box corners.
export function SectionFrame({ label }) {
  const ref = useRef(null);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const glyphs = ref.current.querySelectorAll('.crosshair__glyph');
    gsap.set(glyphs, { rotation: 0 });
    const st = ScrollTrigger.create({
      trigger: ref.current.parentElement, start: 'top 75%', once: true,
      onEnter: () => gsap.fromTo(glyphs, { rotation: 0 }, { rotation: 90, duration: 0.8, ease: 'power3.out' }),
    });
    return () => st.kill();
  }, []);
  return (
    <>
      <div className="section__label"><Pill static>{label}</Pill></div>
      <div ref={ref} className="section-frame" aria-hidden="true"><Crosshair pos="tl" /><Crosshair pos="br" /></div>
    </>
  );
}
