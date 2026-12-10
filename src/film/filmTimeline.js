import { gsap, ScrollTrigger } from '../lib/gsap.js';
import { CHAPTERS } from '../data/chapters.js';
import { shared } from '../lib/bus.js';

/**
 * One ScrollTrigger per chapter transition. `prog[i].p` is the 0..1 progress of the clip INTO chapter i,
 * tied directly to scroll position (Lenis already does the smoothing, so scrub is not smoothed again).
 */
export function createFilmTimeline(onChange) {
  const prog = CHAPTERS.map(() => ({ p: 0 }));
  const tweens = [];

  CHAPTERS.forEach((ch, i) => {
    if (!ch.clipIn) return;
    const el = document.getElementById(ch.id);
    if (!el) return;
    tweens.push(gsap.to(prog[i], {
      p: 1, ease: 'none', onUpdate: onChange,
      // The clip completes where a chapter link lands (the section's scroll margin), so a jump always arrives on the still.
      scrollTrigger: { trigger: el, start: 'top bottom', end: () => `top ${parseFloat(getComputedStyle(el).scrollMarginTop) || 0}px`, scrub: true, invalidateOnRefresh: true },
    }));
  });

  // Visit + Asked-before hold kf4 but darken it.
  const triggers = [];
  const visit = document.getElementById('visit');
  const asked = document.getElementById('asked');
  if (visit) {
    triggers.push(ScrollTrigger.create({
      trigger: visit, start: 'top 70%', endTrigger: asked || visit, end: 'bottom 30%',
      onToggle: (self) => { gsap.to(shared.overlay, { visit: self.isActive ? 0.35 : 0, duration: 0.6, ease: 'power2.out', onUpdate: onChange }); },
    }));
  }

  function state() {
    for (let i = CHAPTERS.length - 1; i >= 1; i--) {
      const p = prog[i].p;
      if (p > 0.0005) return p < 0.9995 ? { kind: 'clip', i, p } : { kind: 'still', i };
    }
    return { kind: 'still', i: 0 };
  }

  return {
    state,
    kill() { tweens.forEach((t) => { t.scrollTrigger?.kill(); t.kill(); }); triggers.forEach((t) => t.kill()); },
  };
}
