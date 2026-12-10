import { useEffect, useRef } from 'react';
import { gsap } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import { STICKERS } from '../data/stickers.js';
import { unitPx } from '../lib/useMedia.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';

const MAX = 7;

// Sticker-collage cursor trail, active only inside [data-sticker-zone]. Pointer:fine drops on movement (>140px),
// touch drops one on a tap in empty space. Pool of 7 nodes, never the same sticker twice in a row.
export default function StickerTrail() {
  const host = useRef(null);
  useEffect(() => {
    if (prefersReducedMotion()) return undefined;
    const pool = Array.from({ length: MAX }, () => {
      const img = document.createElement('img');
      img.className = 'trail-sticker'; img.alt = ''; img.setAttribute('aria-hidden', 'true'); img.draggable = false;
      img.style.display = 'none';
      host.current.appendChild(img);
      return { img, busy: false };
    });
    let lastN = 0, lx = null, ly = null;
    const rand = gsap.utils.random;

    function drop(x, y) {
      const slot = pool.find((p) => !p.busy); if (!slot) return;
      let s; do { s = STICKERS[Math.floor(Math.random() * STICKERS.length)]; } while (s.n === lastN);
      lastN = s.n; slot.busy = true;
      const size = 96 * unitPx();
      const { img } = slot;
      img.src = asset(s.gif);
      gsap.killTweensOf(img);
      // Decode first, so the sticker never pops in half-painted or stalls a frame.
      img.decode().catch(() => {}).then(() => {
        if (!img.isConnected) return;
        gsap.set(img, { display: 'block', x: x - size / 2, y: y - size / 2, width: size, height: size, rotation: rand(-14, 14), scale: 0, opacity: 1 });
        gsap.timeline({ onComplete: () => { img.style.display = 'none'; slot.busy = false; } })
          .to(img, { scale: 1, duration: 0.35, ease: 'back.out(2.2)' })
          .to(img, { y: `+=${40 * unitPx()}`, rotation: `+=20`, opacity: 0, duration: 0.6, ease: 'power2.in' }, '+=1.4');
      });
    }
    const inZone = (t) => t instanceof Element && t.closest('[data-sticker-zone]');
    const onMove = (e) => {
      if (e.pointerType !== 'mouse' || !inZone(e.target)) { lx = null; return; }
      if (lx == null) { lx = e.clientX; ly = e.clientY; return; }
      if (Math.hypot(e.clientX - lx, e.clientY - ly) > 140) { lx = e.clientX; ly = e.clientY; drop(e.clientX, e.clientY); }
    };
    const onTap = (e) => {
      if (e.pointerType === 'mouse' || !inZone(e.target)) return;
      if (e.target.closest('button, a, input, textarea, summary, [role="tab"], [data-no-sticker]')) return;
      drop(e.clientX, e.clientY);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onTap, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onTap);
      pool.forEach((p) => { gsap.killTweensOf(p.img); p.img.remove(); });
    };
  }, []);
  return <div ref={host} className="trail-host" aria-hidden="true" />;
}
