import { useEffect, useRef } from 'react';
import { gsap, ScrollTrigger, SplitText } from '../lib/gsap.js';
import { unitPx } from '../lib/useMedia.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { bus, shared } from '../lib/bus.js';

/**
 * Riso-print heading. The text is split into lines once; every line gets a coral and a teal copy inside the
 * same mask, offset by a whole pixel or two, so each ghost always sits on its own line.
 * `intro` waits for the loader's intro event instead of scrolling into view. `scrubOut` pulls the print apart on exit.
 */
export default function MisregisterTitle({ as: Tag = 'h2', className = '', children, intro = false, scrubOut = false, id }) {
  const root = useRef(null);

  useEffect(() => {
    const el = root.current;
    const base = el.querySelector('.mt__base');
    const reduced = prefersReducedMotion();
    let alive = true;
    const cleanups = [];

    const build = () => {
      if (!alive) return;
      const u = unitPx();
      const rest = {
        a: { x: Math.round(2 * u), y: Math.round(1 * u), opacity: 0.3 },
        b: { x: Math.round(-1.5 * u), y: Math.round(-1 * u), opacity: 0.28 },
      };
      const split = SplitText.create(base, { type: 'lines', mask: 'lines', linesClass: 'mt__line', aria: 'none' });
      const plates = { a: [], b: [] };
      split.lines.forEach((line) => {
        for (const k of ['a', 'b']) {
          const copy = line.cloneNode(true);
          copy.classList.add('mt__plate', `mt__plate--${k}`);
          copy.setAttribute('aria-hidden', 'true');
          copy.style.position = 'absolute'; // SplitText sets `relative` inline, which would beat the stylesheet
          line.parentNode.insertBefore(copy, line); // painted under the real line
          plates[k].push(copy);
        }
      });
      cleanups.push(() => { plates.a.concat(plates.b).forEach((n) => n.remove()); split.revert(); });
      gsap.set(plates.a, rest.a);
      gsap.set(plates.b, rest.b);
      if (reduced) return;

      const all = [...split.lines, ...plates.a, ...plates.b];
      gsap.set(all, { yPercent: 110 });
      let played = false;
      let ready = false;
      let scrubbing = false;
      let inView = false;

      const play = () => {
        if (played) return;
        played = true;
        gsap.to(all, { yPercent: 0, duration: 1.0, ease: 'power4.out', delay: (i) => (i % split.lines.length) * 0.08 });
        gsap.fromTo(plates.a, { x: rest.a.x + 8 * u, y: rest.a.y + 5 * u, opacity: 0 }, { ...rest.a, duration: 1.1, ease: 'expo.out' });
        gsap.fromTo(plates.b, { x: rest.b.x - 7 * u, y: rest.b.y - 4 * u, opacity: 0 }, { ...rest.b, duration: 1.1, ease: 'expo.out', onComplete: () => { ready = true; } });
      };

      if (intro) {
        const off = bus.on('intro-title', play);
        cleanups.push(off);
        if (shared.introDone) gsap.delayedCall(0.35, play);
      } else {
        const st = ScrollTrigger.create({ trigger: el, start: 'top 80%', once: true, onEnter: play });
        cleanups.push(() => st.kill());
      }

      // The plates lean after the pointer. The ticker only runs while the title is on screen and still moving.
      const drift = { x: 0, y: 0, tx: 0, ty: 0 };
      let ticking = false;
      const stop = () => { if (ticking) { ticking = false; gsap.ticker.remove(tick); } };
      const start = () => { if (!ticking && inView && ready && !scrubbing) { ticking = true; gsap.ticker.add(tick); } };
      const apply = () => {
        gsap.set(plates.a, { x: rest.a.x + drift.x, y: rest.a.y + drift.y });
        gsap.set(plates.b, { x: rest.b.x - drift.x, y: rest.b.y - drift.y });
      };
      function tick() {
        const dx = (drift.tx - drift.x) * 0.08, dy = (drift.ty - drift.y) * 0.08;
        drift.x += dx; drift.y += dy;
        apply();
        if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) stop();
      }
      const onMove = (e) => {
        const r = el.getBoundingClientRect();
        drift.tx = ((e.clientX - r.left) / r.width - 0.5) * 2 * 2 * u;
        drift.ty = ((e.clientY - r.top) / r.height - 0.5) * 2 * u;
        start();
      };
      const onLeave = () => { drift.tx = drift.ty = 0; start(); };
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
      const io = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; if (!inView) stop(); });
      io.observe(el);
      cleanups.push(() => { stop(); io.disconnect(); el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); });

      if (scrubOut) {
        const masks = split.lines.map((l) => l.parentNode);
        const st = ScrollTrigger.create({
          trigger: el.closest('section'), start: 'top top', end: 'bottom top', scrub: 0.3,
          onUpdate: (self) => {
            const p = self.progress;
            scrubbing = p > 0.001;
            if (scrubbing) stop();
            masks.forEach((m, i) => gsap.set(m, { y: Math.round(-(60 + i * 30) * u * p) }));
            if (!ready) return;
            // The plates separate as the title leaves, never more than 4u from their own line.
            const k = Math.min(1, p * 2);
            gsap.set(plates.a, { x: rest.a.x + (4 * u - rest.a.x) * k, y: rest.a.y + (2.4 * u - rest.a.y) * k });
            gsap.set(plates.b, { x: rest.b.x + (-4 * u - rest.b.x) * k, y: rest.b.y + (-2.4 * u - rest.b.y) * k });
          },
        });
        cleanups.push(() => st.kill());
      }
    };

    // Split once, after the real fonts have decided where the lines break.
    document.fonts.ready.then(build);

    return () => { alive = false; cleanups.reverse().forEach((fn) => fn()); };
  }, [intro, scrubOut]);

  return (
    <Tag id={id} ref={root} className={`mt ${className}`}>
      <span className="mt__base">{children}</span>
    </Tag>
  );
}
