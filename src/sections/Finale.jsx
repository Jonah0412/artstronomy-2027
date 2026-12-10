import { useEffect, useRef, useState } from 'react';
import { gsap, ScrollTrigger } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import { bus, scroller } from '../lib/bus.js';
import { EXHIBITION } from '../data/exhibition.js';
import { NAV } from '../data/chapters.js';
import { STICKERS } from '../data/stickers.js';
import { prefersReducedMotion, useReducedMotion } from '../lib/useReducedMotion.js';
import { unitPx } from '../lib/useMedia.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import Pill from '../ui/Pill.jsx';
import { Sticker } from '../ui/Sticker.jsx';
import Star from '../ui/Star.jsx';
import { roomEntryProps } from '../room/entry.js';

/* The wordmark SVG inlined (so its fill can become an outline + a scrubbed gold fill). Fetched once. */
let wordmarkPromise;
function useWordmark() {
  const [svg, setSvg] = useState('');
  useEffect(() => {
    wordmarkPromise ??= fetch(asset('assets/artstronomy-wordmark.svg')).then((r) => r.text());
    wordmarkPromise.then((t) => setSvg(t.replace(/<\?xml[^>]*\?>/, '').replace(/<title>.*?<\/title>/, '').replace(/ width="\d+" height="\d+"/, '')));
  }, []);
  return svg;
}

const KEY = 'artstronomy-stickers';
const loadFound = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };

function BlindBox() {
  const [found, setFound] = useState(loadFound);
  const [pulls, setPulls] = useState([]);
  const [busy, setBusy] = useState(false);
  const pouch = useRef(null);
  const row = useRef(null);
  const rm = useReducedMotion();

  function open() {
    if (busy) return;
    const pool = [...STICKERS].sort(() => Math.random() - 0.5).slice(0, 3); // 3 random stickers, no duplicates
    const commit = () => {
      setPulls(pool);
      setFound((f) => { const next = [...new Set([...f, ...pool.map((s) => s.n)])]; try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* ignore */ } return next; });
      setBusy(false);
    };
    if (rm) { commit(); return; }
    setBusy(true);
    const u = unitPx();
    gsap.timeline()
      .to(pouch.current, { x: 8, rotation: 4, duration: 0.05, repeat: 7, yoyo: true, ease: 'sine.inOut' }) // shake 0.4s
      .to(pouch.current, { x: 0, rotation: 0, duration: 0.05 })
      .to(pouch.current.querySelector('.pouch__top'), { yPercent: -120, rotation: -30, autoAlpha: 0, duration: 0.35, ease: 'power3.in' }, '>')
      .call(() => {
        commit();
        requestAnimationFrame(() => {
          const items = row.current?.querySelectorAll('.pull');
          if (!items) return;
          items.forEach((el, i) => {
            gsap.fromTo(el, { x: (1 - i) * -60 * u, y: -140 * u, rotation: (i - 1) * 40, scale: 0.2, autoAlpha: 0 }, { x: 0, y: 0, rotation: (i - 1) * 6, scale: 1, autoAlpha: 1, duration: 0.9, delay: i * 0.1, ease: 'back.out(1.6)' });
          });
          gsap.fromTo(pouch.current.querySelector('.pouch__top'), { yPercent: 0 }, { yPercent: 0, autoAlpha: 1, delay: 1, duration: 0.01 });
        });
      });
  }

  return (
    <div className="blind">
      <button ref={pouch} type="button" className="pouch" onClick={open} disabled={busy}>
        <span className="pouch__top" aria-hidden="true" />
        <span className="pouch__body"><Star /><span className="pouch__label">Open a sticker pack</span><Star /></span>
      </button>
      <div ref={row} className="pulls" aria-live="polite">
        {pulls.map((s) => (
          <figure key={s.n} className="pull">
            <Sticker n={s.n} size={120} lazy={false} />
            <figcaption className="u-mono">{s.label}</figcaption>
            <a className="pull__save u-mono" href={asset(s.gif)} download={`hoshi-sticker-${String(s.n).padStart(2, '0')}.gif`}>Save ↓</a>
          </figure>
        ))}
      </div>
      {pulls.length > 0 && <button type="button" className="again u-mono" onClick={open}>Open another</button>}
      <div className="collection">
        <p className="u-mono">You've found {found.length} / 16 stickers</p>
        <ul className="collection__grid" aria-label="Sticker collection">
          {STICKERS.map((s) => (
            <li key={s.n} className={found.includes(s.n) ? 'is-found' : ''} title={found.includes(s.n) ? s.label : 'Not found yet'}>
              {found.includes(s.n) ? <img src={asset(s.still)} alt={s.label} width="48" height="48" loading="lazy" /> : <span className="collection__empty" role="img" aria-label="Not found yet"><Star /></span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Finale() {
  const wm = useWordmark();
  const fill = useRef(null);
  const root = useRef(null);

  const dust = useRef(null);
  useEffect(() => {
    const v = dust.current;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => {}); else v.pause(); });
    io.observe(v);
    return () => io.disconnect();
  }, []);

  // the giant wordmark fills with gold left→right as the footer scrolls into full view
  useEffect(() => {
    if (!wm || !fill.current) return undefined;
    if (prefersReducedMotion()) { fill.current.style.clipPath = 'inset(0 0 0 0)'; return undefined; }
    gsap.set(fill.current, { clipPath: 'inset(0 100% 0 0)' });
    const t = gsap.to(fill.current, { clipPath: 'inset(0 0% 0 0)', ease: 'none', scrollTrigger: { trigger: fill.current, start: 'top 95%', end: 'bottom 70%', scrub: true } });
    return () => { t.scrollTrigger?.kill(); t.kill(); };
  }, [wm]);

  const rewind = () => scroller.scrollTo(0, { duration: 3, easing: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2) }); // the film plays backwards through every chapter

  return (
    <footer ref={root} id="finale" data-chapter="finale" data-sticker-zone className="section finale">
      <SectionFrame label="CH.6 — GOODNIGHT" />
      <video ref={dust} className="finale__dust" src={asset('journey/dust.mp4')} poster={asset('journey/dust-still.webp')} preload="none" muted loop playsInline aria-hidden="true" tabIndex={-1} />
      <div className="finale__top">
        <MisregisterTitle as="h2" className="finale__h">See you <em>under</em> the stars.</MisregisterTitle>
        <BlindBox />
      </div>

      <div className="foot">
        <div className="foot__grid u-mono">
          <div className="foot__col foot__brand">
            <img src={asset('assets/artstronomy-wordmark.svg')} alt="ARTStronomy" width="1318" height="316" />
            <p>{EXHIBITION.tagline}</p>
          </div>
          <nav className="foot__col" aria-label="Footer chapters">
            <h3 className="u-mono">Chapters</h3>
            {NAV.map((c) => <a key={c.id} href={`#${c.id}`} onClick={(e) => { e.preventDefault(); scroller.scrollTo(`#${c.id}`); }}>Ch.{c.ch} {c.label}</a>)}
          </nav>
          <div className="foot__col">
            <h3 className="u-mono">Visit</h3>
            <p>{EXHIBITION.venue}</p><p>{EXHIBITION.datesShort}</p><p>11AM—8PM DAILY</p><p>FREE ENTRANCE</p>
          </div>
          <div className="foot__col">
            <h3 className="u-mono">Follow</h3>
            <a href={EXHIBITION.instagram.url} target="_blank" rel="noopener noreferrer">Instagram {EXHIBITION.instagram.handle} ↗</a>
            <p>Xiaohongshu {EXHIBITION.xiaohongshu.handle}</p>
            <button type="button" className="foot__room" {...roomEntryProps}>The Observatory Room <Star /></button>
            <a href={asset(EXHIBITION.arPath)}>Living poster (AR) ↗</a>
          </div>
        </div>
        <div className="foot__bottom">
          <div className="presented u-mono"><span>Presented by</span><img src={asset('assets/utar-logo.png')} alt="UTAR" width="338" height="170" /><img src={asset('assets/fci-logo.png')} alt="Faculty of Creative Industries" width="400" height="460" /></div>
          <p className="u-mono">© 2026 ARTStronomy · UTAR FCI Final Year Project Exhibition</p>
          <button type="button" className="u-mono totop" onClick={rewind}>Back to the top ↑</button>
        </div>
        <div className="giant" aria-hidden="true">
          <div className="giant__out" dangerouslySetInnerHTML={{ __html: wm }} />
          <div ref={fill} className="giant__fill" dangerouslySetInnerHTML={{ __html: wm }} />
        </div>
      </div>
    </footer>
  );
}
