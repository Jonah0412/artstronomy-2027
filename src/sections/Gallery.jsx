import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { gsap, Flip } from '../lib/gsap.js';
import { liveText, scheduleRefresh } from '../lib/live.js';
import { asset } from '../lib/asset.js';
import { bus, shared, scroller } from '../lib/bus.js';
import { CREATORS_SORTED, DISCIPLINES, disciplineByKey, disciplineBySlug, displayName, placeholderFor } from '../data/creators.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { unitPx } from '../lib/useMedia.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import Pill from '../ui/Pill.jsx';

/* ---------- initials constellation (avatar fallback) ---------- */
// 3x5 stroke font on a 0..2 × 0..4 grid; stars sit on the vertices.
const F = {
  A: [[[0,4],[1,0],[2,4]], [[.5,2.4],[1.5,2.4]]], B: [[[0,0],[0,4],[1.5,4],[2,3],[1.5,2],[0,2]], [[0,0],[1.5,0],[2,1],[1.5,2]]],
  C: [[[2,.6],[1.5,0],[.5,0],[0,.8],[0,3.2],[.5,4],[1.5,4],[2,3.4]]], D: [[[0,0],[0,4],[1,4],[2,3],[2,1],[1,0],[0,0]]],
  E: [[[2,0],[0,0],[0,4],[2,4]], [[0,2],[1.5,2]]], F: [[[2,0],[0,0],[0,4]], [[0,2],[1.5,2]]],
  G: [[[2,.6],[1.5,0],[.5,0],[0,.8],[0,3.2],[.5,4],[1.5,4],[2,3.2],[2,2],[1,2]]], H: [[[0,0],[0,4]], [[2,0],[2,4]], [[0,2],[2,2]]],
  I: [[[0,0],[2,0]], [[1,0],[1,4]], [[0,4],[2,4]]], J: [[[2,0],[2,3.2],[1.5,4],[.5,4],[0,3.2]]], K: [[[0,0],[0,4]], [[2,0],[0,2],[2,4]]],
  L: [[[0,0],[0,4],[2,4]]], M: [[[0,4],[0,0],[1,2],[2,0],[2,4]]], N: [[[0,4],[0,0],[2,4],[2,0]]],
  O: [[[.5,0],[1.5,0],[2,1],[2,3],[1.5,4],[.5,4],[0,3],[0,1],[.5,0]]], P: [[[0,4],[0,0],[1.5,0],[2,.8],[1.5,2],[0,2]]],
  Q: [[[.5,0],[1.5,0],[2,1],[2,3],[1.5,4],[.5,4],[0,3],[0,1],[.5,0]], [[1.2,3],[2,4.2]]], R: [[[0,4],[0,0],[1.5,0],[2,.8],[1.5,2],[0,2]], [[1,2],[2,4]]],
  S: [[[2,.6],[1.5,0],[.5,0],[0,.8],[.5,2],[1.5,2],[2,3.2],[1.5,4],[.5,4],[0,3.4]]], T: [[[0,0],[2,0]], [[1,0],[1,4]]],
  U: [[[0,0],[0,3],[.5,4],[1.5,4],[2,3],[2,0]]], V: [[[0,0],[1,4],[2,0]]], W: [[[0,0],[.5,4],[1,2],[1.5,4],[2,0]]],
  X: [[[0,0],[2,4]], [[2,0],[0,4]]], Y: [[[0,0],[1,2],[2,0]], [[1,2],[1,4]]], Z: [[[0,0],[2,0],[0,4],[2,4]]],
};
const STAR = 'M0,-1 L.24,-.24 L1,0 L.24,.24 L0,1 L-.24,.24 L-1,0 L-.24,-.24Z';

export function InitialsConstellation({ name, color }) {
  const initials = displayName(name).split(' ').filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase());
  const gw = 2, gap = 1.1, W = initials.length * gw + (initials.length - 1) * gap;
  return (
    <svg className="initials" viewBox={`${-1.2} ${-1.2} ${W + 2.4} ${6.4}`} role="img" aria-label={`${displayName(name)} initials as a constellation`} preserveAspectRatio="xMidYMid meet">
      <rect x={-1.2} y={-1.2} width={W + 2.4} height={6.4} fill="#161f30" />
      {initials.map((ch, li) => (F[ch] ?? F.O).map((stroke, si) => (
        <g key={`${li}-${si}`} transform={`translate(${li * (gw + gap)} 0)`}>
          <polyline points={stroke.map((p) => p.join(',')).join(' ')} fill="none" stroke={color} strokeWidth=".08" strokeLinejoin="round" opacity=".8" />
          {stroke.map((p, i) => <path key={i} d={STAR} transform={`translate(${p[0]} ${p[1]}) scale(.17)`} fill={color} />)}
        </g>
      )))}
    </svg>
  );
}

/* ---------- lenticular frame content ---------- */
function Lenticular({ c, disc }) {
  const [avatarOk, setAvatarOk] = useState(!!c.avatar);
  const [projOk, setProjOk] = useState(true);
  const proj = c.projectImage && projOk ? c.projectImage : placeholderFor(c.discipline);
  return (
    <span className="lent">
      <span className="lent__a">
        {avatarOk
          ? <img src={asset(c.avatar)} alt="" width="300" height="400" loading="lazy" decoding="async" onError={() => setAvatarOk(false)} />
          : <InitialsConstellation name={c.name} color={disc.hex} />}
      </span>
      <span className="lent__b"><img src={asset(proj)} alt="" width="300" height="400" loading="lazy" decoding="async" onError={() => setProjOk(false)} /></span>
    </span>
  );
}

function Links({ c, small }) {
  return (
    <span className={`links ${small ? '' : 'links--lg'}`}>
      {c.behance
        ? <Pill variant="ink" href={c.behance} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Behance ↗</Pill>
        : <Pill variant="ink" disabled aria-disabled="true">Behance soon</Pill>}
      {c.portfolio && <Pill variant="ink" href={c.portfolio} target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>Portfolio ↗</Pill>}
    </span>
  );
}

/* ---------- card ---------- */
function Card({ c, index, onOpen }) {
  const disc = disciplineByKey[c.discipline];
  const root = useRef(null);
  const tilt = useRef(null);
  const name = displayName(c.name);
  const tag = c.medium ? `${c.discipline.toUpperCase()} · ${c.medium.replace(/ Animation$/, '').toUpperCase()}` : c.discipline.toUpperCase();

  useEffect(() => {
    const el = tilt.current;
    if (prefersReducedMotion() || !window.matchMedia('(pointer: fine)').matches) return undefined;
    gsap.set(el, { transformPerspective: 900 });
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.4, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.4, ease: 'power3.out' });
    const move = (e) => { const r = el.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - 0.5) * 16); rx(-((e.clientY - r.top) / r.height - 0.5) * 16); };
    const leave = () => { rx(0); ry(0); };
    el.addEventListener('pointermove', move); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, []);

  // On touch layouts the card closest to the vertical centre plays the lenticular flip
  useEffect(() => {
    if (!window.matchMedia('(max-width: 767px)').matches) return undefined;
    const io = new IntersectionObserver(([e]) => root.current?.classList.toggle('is-flipped', e.isIntersecting), { rootMargin: '-42% 0px -42% 0px' });
    io.observe(root.current);
    return () => io.disconnect();
  }, []);

  return (
    <li ref={root} className="gcard" data-d={disc.slug} data-i={index} style={{ '--i': index }}>
      <div className="gcard__depth">
        <div className="gcard__scale">
          <div ref={tilt} className="gcard__tilt">
            <button type="button" className="frame" onClick={(e) => onOpen(c, e.currentTarget)} aria-label={`${name}, ${tag.toLowerCase()}. Open details`}>
              <Lenticular c={c} disc={disc} />
            </button>
          </div>
          <div className="label">
            <span className="label__name">{name}</span>
            <span className="label__tag" style={{ color: disc.hex }}>{tag}</span>
            <q className="label__cap">{c.caption || 'Work revealed at the exhibition.'}</q>
            <Links c={c} small />
          </div>
        </div>
      </div>
    </li>
  );
}

/* ---------- detail sheet ---------- */
function DetailSheet({ item, onClose }) {
  const ref = useRef(null);
  const close = useRef(null);
  const c = item?.c;
  useEffect(() => {
    if (!item) return undefined;
    const el = ref.current;
    const rm = prefersReducedMotion();
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    gsap.fromTo(el, mobile ? { yPercent: 100 } : { xPercent: 100 }, { xPercent: 0, yPercent: 0, duration: rm ? 0.01 : 0.6, ease: 'expo.out' });
    gsap.to(shared.overlay, { sheet: 0.35, duration: 0.6 });
    scroller.lenis?.stop();
    close.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { onClose(); return; }
      if (e.key !== 'Tab') return;
      const f = [...el.querySelectorAll('button:not([disabled]), a[href]')];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); gsap.to(shared.overlay, { sheet: 0, duration: 0.4 }); scroller.lenis?.start(); };
  }, [item, onClose]);
  if (!item) return null;
  const disc = disciplineByKey[c.discipline];
  return createPortal(
    <div className="sheet-wrap">
      <div className="sheet-scrim" onClick={onClose} />
      <aside ref={ref} className="sheet" role="dialog" aria-modal="true" aria-label={`${displayName(c.name)} details`}>
        <button ref={close} type="button" className="sheet__close pill" onClick={onClose} aria-label="Close details">✕</button>
        <div className="sheet__frame frame frame--static"><Lenticular c={c} disc={disc} /></div>
        <p className="mono sheet__tag" style={{ color: disc.hex }}>{c.discipline}{c.medium ? ` · ${c.medium}` : ''}</p>
        <h3 className="sheet__name">{displayName(c.name)}</h3>
        {c.projectTitle && <p className="sheet__proj serif-i">{c.projectTitle}</p>}
        <p className="sheet__cap">{c.caption || 'Work revealed at the exhibition.'}</p>
        <Links c={c} />
      </aside>
    </div>,
    document.body,
  );
}

/* ---------- section ---------- */
const FILTERS = [{ key: 'all', label: 'All', count: 22, color: 'var(--moon)' }, ...DISCIPLINES.map((d) => ({ key: d.slug, label: d.key, count: d.count, color: d.color }))];
const pad2 = (n) => String(n).padStart(2, '0');

export default function Gallery() {
  const section = useRef(null);
  const track = useRef(null);
  const counter = useRef(null);
  const position = useRef(1); // frame number in view, written to the counter by the ticker
  const filters = useRef(null);
  const [filter, setFilter] = useState(() => {
    const d = new URLSearchParams(window.location.search).get('d');
    return d && disciplineBySlug[d] ? d : 'all';
  });
  const [open, setOpen] = useState(null);
  const lastFocus = useRef(null);
  const firstRun = useRef(true);
  const total = filter === 'all' ? 22 : disciplineBySlug[filter].count;
  const filterRef = useRef(filter);
  filterRef.current = filter;

  // keep URL (?d=) in sync, without adding history entries
  useEffect(() => {
    const url = new URL(window.location.href);
    if (filter === 'all') url.searchParams.delete('d'); else url.searchParams.set('d', filter);
    window.history.replaceState(null, '', url);
  }, [filter]);

  // orrery clicks set the filter
  useEffect(() => bus.on('filter', (slug) => setFilter(disciplineBySlug[slug] || slug === 'all' ? slug : 'all')), []);

  // Apply filter: Flip the cards (reorder matches to the front, ghost the rest), then recompute the track.
  useLayoutEffect(() => {
    const cards = [...track.current.children];
    const pinned = window.matchMedia('(min-width: 768px)').matches && !prefersReducedMotion();
    const state = pinned && !firstRun.current ? Flip.getState(cards) : null;
    let m = 0, g = 0;
    cards.forEach((el) => {
      const on = filter === 'all' || el.dataset.d === filter;
      el.classList.toggle('is-off', !on);
      el.style.order = on ? m++ : 100 + g++;
      el.toggleAttribute('inert', !on);
      el.setAttribute('aria-hidden', on ? 'false' : 'true');
    });
    // Changing the filter changes the pin length: bring a reader who is mid-hall back to the first frame
    // so the page doesn't shift under them (and the filtered cards start at the left).
    if (state) {
      const spacer = track.current.closest('.pin-spacer');
      if (spacer && window.scrollY > spacer.offsetTop) scroller.scrollTo(spacer.offsetTop, { immediate: true });
    }
    if (state) Flip.from(state, { duration: 0.7, ease: 'power3.inOut', onComplete: scheduleRefresh });
    firstRun.current = false;
    position.current = 1;
    scheduleRefresh();
  }, [filter]);

  useEffect(() => liveText(counter.current, () => {
    const n = filterRef.current === 'all' ? 22 : disciplineBySlug[filterRef.current].count;
    return `${pad2(Math.min(n, position.current))} / ${pad2(n)}`;
  }), []);

  // The frames start below the filter pills, however many rows the pills wrap to.
  useEffect(() => {
    const measure = () => {
      const el = filters.current;
      section.current.style.setProperty('--pills-bottom', `${Math.ceil(el.offsetTop + el.offsetHeight + el.offsetParent.offsetTop)}px`);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(filters.current);
    window.addEventListener('resize', measure);
    document.fonts.ready.then(measure);
    return () => { ro.disconnect(); window.removeEventListener('resize', measure); };
  }, []);

  // Pinned horizontal hall (tablet+desktop); mobile / reduced motion get a plain 2-column grid.
  useEffect(() => {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 768px) and (prefers-reduced-motion: no-preference)', () => {
      const t = track.current;
      const n = () => (filterRef.current === 'all' ? 22 : disciplineBySlug[filterRef.current].count);
      const dist = () => {
        const card = t.firstElementChild.offsetWidth;
        const gap = parseFloat(getComputedStyle(t).columnGap) || 64;
        return Math.round(Math.max(0, n() * (card + gap) + 200 * unitPx() - window.innerWidth * 0.62));
      };
      const wholePx = gsap.utils.snap(1);
      // The painting behind dims and softens over the first 200px of the hall, and clears over the last 200px.
      const dim = (self) => {
        shared.galleryDim = self.isActive ? Math.max(0, Math.min(1, (self.scroll() - self.start) / 200, (self.end - self.scroll()) / 200)) : 0;
      };
      const tween = gsap.to(t, {
        x: () => -dist(), ease: 'none', modifiers: { x: (v) => `${wholePx(parseFloat(v))}px` },
        scrollTrigger: {
          trigger: section.current, pin: true, start: 'top top', end: () => `+=${n() * 380 * unitPx()}`, scrub: true, invalidateOnRefresh: true, anticipatePin: 1,
          onRefresh: (self) => { shared.starts = { ...shared.starts, gallery: self.start }; },
          onToggle: (self) => { t.classList.toggle('is-pinned', self.isActive); dim(self); },
          onUpdate: (self) => { position.current = Math.round(self.progress * (n() - 1)) + 1; dim(self); },
        },
      });
      return () => { tween.scrollTrigger?.kill(); tween.kill(); t.classList.remove('is-pinned'); shared.galleryDim = 0; gsap.set(t, { clearProps: 'transform' }); };
    });
    return () => mm.revert();
  }, []);

  const onOpen = useCallback((c, el) => { lastFocus.current = el; setOpen({ c }); }, []);
  const onClose = useCallback(() => { setOpen(null); requestAnimationFrame(() => lastFocus.current?.focus?.()); }, []);

  return (
    <section ref={section} id="gallery" data-chapter="gallery" data-sticker-zone className="section gallery">
      <SectionFrame label="CH.3 — THE GALLERY" />
      <div className="gallery__head">
        <MisregisterTitle as="h2">Twenty-two <em>worlds</em>, hung in the dark.</MisregisterTitle>
        <div ref={filters} className="filters" role="group" aria-label="Filter by discipline">
          {FILTERS.map((f) => (
            <button key={f.key} type="button" className={`pill filter ${filter === f.key ? 'is-on' : ''}`} aria-pressed={filter === f.key}
              style={filter === f.key ? { background: f.color, borderColor: f.color, color: 'var(--ink)' } : undefined}
              onClick={() => setFilter(f.key)}>{f.label} {f.count}</button>
          ))}
        </div>
      </div>
      <div ref={counter} className="gallery__counter display" aria-hidden="true" />
      <div className="gallery__stage">
        <ul ref={track} className="gallery__track">
          {CREATORS_SORTED.map((c, i) => <Card key={c.id} c={c} index={i} onOpen={onOpen} />)}
        </ul>
      </div>
      <p className="visually-hidden" role="status">{total} creators shown</p>
      <DetailSheet item={open} onClose={onClose} />
    </section>
  );
}
