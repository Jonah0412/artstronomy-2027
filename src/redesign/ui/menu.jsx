// Menu: a FlowingMenu (React Bits style) as a small React island, opened from the menu button.
// Ported from the test page v12, lines 1408-1495. The markup and classes are the same as the vanilla port,
// so styles/17-menu.css applies unchanged. The hover band and the marquee are driven by GSAP.
import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { gsap } from 'gsap';
import { S, $, RM, API, CHAPS, asset } from '../core.js';
import { stImg } from '../data/stickers.js';
import { activeChap, closeAll } from './hud.js';

const MENU = () => [
  { text: 'Launch', meta: 'CH 01', image: asset('hoshi-happy.webp'), marquee: 'Every artist starts as stardust', go: () => API.jump?.(CHAPS[0][1]) },
  { text: 'Origin', meta: 'CH 02', image: asset('hoshi-shy.webp'), marquee: 'Four years of late nights', go: () => API.jump?.(CHAPS[1][1]) },
  { text: 'Stars are born', meta: 'CH 03', image: asset('hoshi-delighted.webp'), go: () => API.jump?.(CHAPS[2][1]) },
  { text: 'Meet the Stars', meta: 'CH 04', image: stImg(3), marquee: 'Five planets, five disciplines', go: () => API.jump?.(CHAPS[3][1]) },
  { text: 'Three Nights', meta: 'CH 05', image: asset('hoshi-surprised.webp'), marquee: '18 · 19 · 20 December', go: () => API.jump?.(CHAPS[4][1]) },
  { text: 'Board the ship', meta: 'CH 06', image: stImg(8), marquee: 'Make it aboard', go: () => API.jump?.(CHAPS[5][1]) },
  { text: 'Plan your visit', meta: '18–20 DEC', image: asset('poster.webp'), marquee: 'GMBB · Level 5 · Kuala Lumpur', go: () => API.openVisit?.() },
];

const MCIRC = 'circle(0% at calc(100% - 40px) calc(100% - 36px))';
const MOPEN = 'circle(150% at calc(100% - 40px) calc(100% - 36px))';
const SPEED = 55;          // marquee speed, px per second (the test page value)
const BAND_BG = '#ffd400', BAND_FG = '#0d1424';
const ARROW = <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17L17 7M8 7h9v9" /></svg>;

// One row's marquee strip: the text (and image) repeated along the track
function Part({ it }) {
  return (
    <div className="flowing-menu__part">
      <span className="flowing-menu__part-text">{it.marquee ?? it.text}</span>
      {it.image && <span className="flowing-menu__image" style={{ backgroundImage: `url(${it.image})` }} />}
    </div>
  );
}

function FlowingMenu({ items, activeIndex, onItemClick, ariaLabel = 'Chapters' }) {
  const [hi, setHi] = useState(-1);                   // the row the band is on (-1 = none)
  const [copies, setCopies] = useState(() => items.map(() => 3));
  const rootRef = useRef(null), bandRefs = useRef([]), trackRefs = useRef([]);
  const hiRef = useRef(-1), shownRef = useRef(-1), introStop = useRef(null), hiSide = useRef('top');
  const part = useRef(items.map(() => 0)), spin = useRef(items.map(() => 0)), x = useRef(items.map(() => 0));
  const dim = activeIndex >= 0 && hi >= 0; // inactive rows dim while a row is picked

  // show the band of a row (sliding in from the side the pointer came in on), hide the one before it
  useEffect(() => {
    const prev = shownRef.current;
    if (prev >= 0 && prev !== hi) hideBand(prev, 'bottom');
    if (hi >= 0) showBand(hi, hiSide.current);
    shownRef.current = hi;
    hiRef.current = hi;
  }, [hi]);

  function showBand(i, side) {
    const band = bandRefs.current[i];
    if (!band) return;
    band.style.visibility = 'visible';
    const from = side === 'bottom' ? 'inset(100% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)';
    if (RM) { band.style.clipPath = 'inset(0% 0% 0% 0%)'; return; }
    gsap.fromTo(band, { clipPath: from }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.5, ease: 'power3.out', overwrite: true });
  }
  function hideBand(i, side) {
    const band = bandRefs.current[i];
    if (!band) return;
    const to = side === 'top' ? 'inset(0% 0% 100% 0%)' : 'inset(100% 0% 0% 0%)';
    const done = () => { band.style.visibility = 'hidden'; };
    if (RM) { done(); return; }
    gsap.to(band, { clipPath: to, duration: 0.45, ease: 'power3.inOut', overwrite: true, onComplete: done });
  }

  // measure the marquee: how many copies fill the row, and where one copy ends
  useEffect(() => {
    const measure = () => {
      const next = items.map((_, i) => {
        const track = trackRefs.current[i];
        const pt = track?.firstElementChild;
        const w = pt ? pt.getBoundingClientRect().width : 0;
        const row = rootRef.current?.querySelectorAll('.flowing-menu__item')[i];
        const tot = row ? row.getBoundingClientRect().width : 0;
        if (w > 0) { part.current[i] = w; x.current[i] = ((x.current[i] % w) + w) % w - w; }
        return w > 0 ? Math.max(2, Math.ceil(tot / w) + 1) : 3;
      });
      setCopies((prev) => (next.some((n, i) => n !== prev[i]) ? next : prev));
    };
    measure();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measure) : null;
    if (ro && rootRef.current) ro.observe(rootRef.current);
    return () => ro?.disconnect();
  }, [items]);

  // marquee: rows under the band move, the others slow to a stop (GSAP ticker, no movement under reduced motion)
  useEffect(() => {
    const tick = (_t, ms) => {
      const el = Math.min(ms / 1000, 1 / 20);
      items.forEach((_, i) => {
        const goal = i === hiRef.current ? 1 : 0;
        spin.current[i] += (goal - spin.current[i]) * (1 - Math.exp(-el / 0.35));
        if (Math.abs(goal - spin.current[i]) < 0.002) spin.current[i] = goal;
        if (spin.current[i] === 0 || RM || part.current[i] <= 0) return;
        const w = part.current[i];
        x.current[i] = ((x.current[i] - SPEED * spin.current[i] * el) % w + w) % w - w;
        const track = trackRefs.current[i];
        if (track) track.style.transform = `translate3d(${x.current[i].toFixed(2)}px, 0, 0)`;
      });
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, [items]);

  // intro: the lines rise, the rules draw, then the bands sweep through the rows once and let go
  useEffect(() => {
    const root = rootRef.current;
    const timers = [];
    let touched = false;
    const stop = () => { touched = true; timers.forEach(clearTimeout); timers.length = 0; };
    introStop.current = stop;
    if (!RM && root) {
      gsap.fromTo(root.querySelectorAll('[data-intro-line]'), { yPercent: 110 }, { yPercent: 0, duration: 0.9, stagger: 0.07, ease: 'power3.out', delay: 0.0 });
      gsap.fromTo(root.querySelectorAll('[data-intro-fade]'), { opacity: 0 }, { opacity: 1, duration: 0.7, stagger: 0.04, delay: 0.2 });
      gsap.fromTo(root.querySelectorAll('[data-intro-rule]'), { scaleX: 0 }, { scaleX: 1, duration: 1.1, stagger: 0.07, ease: 'power3.out' });
      const count = items.length, start = 650 + count * 70;
      for (let i = 0; i < count; i++) timers.push(setTimeout(() => { if (!touched) { hiSide.current = 'top'; setHi(i); } }, start + i * 170));
      timers.push(setTimeout(() => { if (!touched) setHi(-1); }, start + count * 170 + 120));
    }
    return () => { stop(); introStop.current = null; };
  }, [items]);

  const stopIntro = () => introStop.current?.();
  const halfOf = (e, i) => {
    const r = e.currentTarget.getBoundingClientRect();
    return e.clientY - r.top < r.height / 2 ? 'top' : 'bottom';
  };

  return (
    <div ref={rootRef} className="flowing-menu" data-align="left" data-shape="circle" aria-label={ariaLabel}
      style={{ backgroundColor: '#0d1424', color: '#fffef6', height: '100%', '--flowing-menu-border': 'rgba(255,254,246,.14)' }}>
      <ul className="flowing-menu__list" aria-label={ariaLabel}>
        {items.map((it, i) => {
          const act = i === activeIndex;
          return (
            <li key={i} className="flowing-menu__item"
              data-current={i === hi ? '' : undefined}
              data-dimmed={dim && i !== hi ? '' : undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === 'touch') return;
                stopIntro(); hiSide.current = halfOf(e, i); setHi(i);
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === 'touch') return;
                hiSide.current = halfOf(e, i); setHi(-1);
              }}>
              {i > 0 && <span className="flowing-menu__divider" data-intro-rule aria-hidden="true" />}
              <button type="button" className="flowing-menu__link" aria-current={act ? 'page' : undefined}
                onPointerDown={(e) => { if (e.pointerType === 'touch') { stopIntro(); hiSide.current = halfOf(e, i); setHi(i); } }}
                onFocus={(e) => {
                  let fv = false;
                  try { fv = e.currentTarget.matches(':focus-visible'); } catch (_) { /* older browsers */ }
                  if (!fv) return;
                  stopIntro(); hiSide.current = 'top'; setHi(i);
                }}
                onBlur={(e) => {
                  if (e.relatedTarget && rootRef.current?.contains(e.relatedTarget)) return;
                  hiSide.current = 'bottom'; setHi(-1);
                }}
                onClick={(e) => onItemClick?.(it, i, e)}>
                <span className="flowing-menu__index" data-intro-fade aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                <span className="flowing-menu__label">
                  <span className="flowing-menu__label-text" data-intro-line>{it.text}</span>
                  {act && <span className="flowing-menu__dot" aria-hidden="true" />}
                </span>
                <span className="flowing-menu__end" data-intro-fade aria-hidden="true">
                  {it.meta && <span className="flowing-menu__meta">{it.meta}</span>}
                  <span className="flowing-menu__arrow">{ARROW}</span>
                </span>
              </button>
              <div className="flowing-menu__band" aria-hidden="true" ref={(n) => { bandRefs.current[i] = n; }}
                style={{ backgroundColor: BAND_BG, color: BAND_FG }}>
                <div className="flowing-menu__track" ref={(n) => { trackRefs.current[i] = n; }}>
                  {Array.from({ length: copies[i] ?? 3 }, (_, k) => <Part key={k} it={it} />)}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- the menu modal ---------- */
let fmRoot = null;

function unmountMenu() {
  if (!fmRoot) return;
  const r = fmRoot;
  fmRoot = null;
  r.unmount();
}

function mountMenu(items, activeIdx) {
  unmountMenu();
  fmRoot = createRoot($('#fmHost'));
  fmRoot.render(<FlowingMenu items={items} activeIndex={activeIdx} ariaLabel="Chapters"
    onItemClick={(it) => closeMenu(it.go)} />);
  return { destroy: unmountMenu };
}

export function openMenu() {
  closeAll();
  const m = $('#menuM');
  m.classList.add('on');
  S.modal = true;
  m.style.clipPath = '';
  S.FM = mountMenu(MENU(), activeChap(S.cur));
  if (!RM) {
    gsap.fromTo(m, { clipPath: MCIRC }, { clipPath: MOPEN, duration: 0.75, ease: 'power3.inOut', clearProps: 'clipPath' });
    gsap.fromTo('#menuM .mtop > *, #menuM .mbot > *', { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.06, delay: 0.3, duration: 0.6, ease: 'power3.out' });
  }
  setTimeout(() => $('#menuX').focus({ preventScroll: true }), 60);
}

export function closeMenu(after) {
  const m = $('#menuM');
  const done = () => { closeAll(); m.style.clipPath = ''; if (after) after(); };
  if (!RM && m.classList.contains('on')) gsap.to(m, { clipPath: MCIRC, duration: 0.45, ease: 'power3.in', onComplete: done });
  else done();
}

export function init() {
  $('#menuX').addEventListener('click', () => closeMenu());
  API.openMenu = openMenu;
  API.closeMenu = closeMenu;
}
