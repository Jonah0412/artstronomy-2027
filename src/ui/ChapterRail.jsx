import { useEffect, useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { NAV } from '../data/chapters.js';
import { asset } from '../lib/asset.js';
import { bus, scroller, shared } from '../lib/bus.js';
import { live } from '../lib/live.js';
import { stillUrl } from '../lib/images.js';
import { useIsDesktop, useIsMobile } from '../lib/useMedia.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { openRoom, prefetchRoom } from '../room/entry.js';
import Star from './Star.jsx';

const EASE = (t) => 1 - Math.pow(1 - t, 4);
const go = (id) => scroller.scrollTo(`#${id}`, { duration: 2.2, easing: EASE });

function useActive() {
  const [active, setActive] = useState(shared.chapter);
  useEffect(() => bus.on('chapter', ({ id }) => setActive(id)), []);
  return active;
}

// Desktop: vertical rail on the left. Tablet: bottom bar of chips. Mobile: nothing here (MENU sheet in the header).
export function ChapterRail() {
  const active = useActive();
  const desktop = useIsDesktop();
  const mobile = useIsMobile();
  const fill = useRef(null);
  useEffect(() => live(() => `scaleY(${shared.scrollProgress.toFixed(4)})`, (v) => { if (fill.current) fill.current.style.transform = v; }), []);
  if (mobile) return null;

  if (!desktop) {
    return (
      <nav className="chapter-bar" aria-label="Chapters">
        <ul>
          {NAV.map((c) => (
            <li key={c.id}>
              <button type="button" className={`chip ${active === c.id ? 'is-active' : ''}`} aria-current={active === c.id ? 'step' : undefined} onClick={() => go(c.id)}>
                <span className="u-mono">Ch.{c.ch}</span> {c.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
    );
  }
  return (
    <nav className="rail" aria-label="Chapters">
      <div className="rail__line"><i ref={fill} className="rail__fill" /></div>
      <ol className="rail__list">
        {NAV.map((c, i) => (
          <li key={c.id} className={`rail__item ${active === c.id ? 'is-active' : ''}`}>
            <button type="button" className="rail__btn" aria-current={active === c.id ? 'step' : undefined} aria-label={`Chapter ${c.ch}: ${c.label}`} onClick={() => go(c.id)}>
              <span className="rail__tick" aria-hidden="true" />
              <span className="rail__label u-mono">Ch.{c.ch}</span>
              <span className="rail__name u-mono">{c.label}</span>
            </button>
            {i < NAV.length - 1 && (
              <span className="rail__minor" aria-hidden="true">{[0, 1, 2, 3, 4].map((k) => <i key={k} />)}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

// Mobile full-screen sheet: clip-path reveal from the top-right, focus trap, Esc closes.
export function MenuSheet({ open, onClose }) {
  const ref = useRef(null);
  const closeBtn = useRef(null);
  const active = useActive();
  const [mounted, setMounted] = useState(false);

  useEffect(() => { if (open) setMounted(true); }, [open]);
  useEffect(() => {
    if (!mounted || !ref.current) return undefined;
    const el = ref.current;
    const prev = document.activeElement;
    if (open) {
      if (prefersReducedMotion()) gsap.set(el, { clipPath: 'none' });
      else gsap.fromTo(el, { clipPath: 'circle(0% at 100% 0%)' }, { clipPath: 'circle(150% at 100% 0%)', duration: 0.7, ease: 'expo.out' });
      closeBtn.current?.focus();
      scroller.lenis?.stop();
      document.documentElement.style.overflow = 'hidden';
      const onKey = (e) => {
        if (e.key === 'Escape') { onClose(); return; }
        if (e.key !== 'Tab') return;
        const f = el.querySelectorAll('button, a[href]');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      };
      document.addEventListener('keydown', onKey);
      return () => { document.removeEventListener('keydown', onKey); scroller.lenis?.start(); document.documentElement.style.overflow = ''; prev?.focus?.(); };
    }
    return undefined;
  }, [mounted, open, onClose]);

  useEffect(() => {
    if (open || !mounted || !ref.current) return;
    const el = ref.current;
    gsap.to(el, { clipPath: 'circle(0% at 100% 0%)', duration: prefersReducedMotion() ? 0.01 : 0.45, ease: 'power3.in', onComplete: () => setMounted(false) });
  }, [open, mounted]);

  if (!mounted) return null;
  return (
    <div ref={ref} className="menu-sheet" role="dialog" aria-modal="true" aria-label="Chapters">
      <button ref={closeBtn} type="button" className="menu-sheet__close pill" onClick={onClose}>Close ✕</button>
      <ul>
        <li>
          <button type="button" className="menu-sheet__room" data-room-entry aria-haspopup="dialog" onPointerEnter={prefetchRoom} onFocus={prefetchRoom}
            onClick={() => { onClose(); setTimeout(() => openRoom(document.querySelector('.header__menu')), 480); }}>
            <span className="menu-sheet__thumb menu-sheet__thumb--star" aria-hidden="true"><Star /></span>
            <span><span className="u-mono">Step inside</span><span className="menu-sheet__name">Hoshi's study</span></span>
          </button>
        </li>
        {NAV.map((c) => (
          <li key={c.id}>
            <button type="button" aria-current={active === c.id ? 'step' : undefined} className={active === c.id ? 'is-active' : ''}
              onClick={() => { onClose(); setTimeout(() => go(c.id), 350); }}>
              <span className="menu-sheet__thumb" style={{ backgroundImage: `url(${stillUrl(c.still)})` }} aria-hidden="true" />
              <span><span className="u-mono">Ch.{c.ch}</span><span className="menu-sheet__name">{c.label}</span></span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
