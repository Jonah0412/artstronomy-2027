import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { gsap } from '../lib/gsap.js';
import { asset } from '../lib/asset.js';
import Star, { STAR_PATH } from '../ui/Star.jsx';
import { EXHIBITION } from '../data/exhibition.js';
import { PROGRAMME } from '../data/programme.js';
import { getExhibitionState, pad2 } from '../lib/countdown.js';
import { downloadIcs } from '../lib/ics.js';
import { prefersReducedMotion } from '../lib/useReducedMotion.js';
import { SectionFrame } from '../ui/Crosshair.jsx';
import MisregisterTitle from '../ui/MisregisterTitle.jsx';
import DotDigits from '../ui/DotDigits.jsx';
import Pill from '../ui/Pill.jsx';
import { Sticker } from '../ui/Sticker.jsx';

/* ---------- info + countdown ---------- */
function Copy({ text, children }) {
  const [ok, setOk] = useState(false);
  const click = async () => {
    try { await navigator.clipboard.writeText(text); } catch { /* clipboard may be blocked; still show feedback */ }
    setOk(true); setTimeout(() => setOk(false), 1200);
  };
  return <Pill onClick={click} aria-label={`Copy ${text}`}>{ok ? <>Copied <Star /></> : children}</Pill>;
}

function BigCountdown() {
  const [st, setSt] = useState(() => getExhibitionState());
  useEffect(() => { const id = setInterval(() => setSt(getExhibitionState()), 1000); return () => clearInterval(id); }, []);
  if (st.phase === 'live') return <p className="bigcount__msg display">OPEN NOW · NIGHT {pad2(st.day)}</p>;
  if (st.phase === 'after') return <p className="bigcount__msg display">SEE YOU IN THE NEXT SKY</p>;
  const parts = [['DAYS', st.d], ['HOURS', st.h], ['MINS', st.m], ['SECS', st.s]];
  return (
    <div className="bigcount" role="timer" aria-label={`Opens in ${st.d} days, ${st.h} hours, ${st.m} minutes`}>
      {parts.map(([l, v], i) => (
        <div key={l} className="bigcount__cell">
          <DotDigits value={pad2(v)} height={56} />
          <span className="u-mono">{l}</span>
          {i < 3 && <i className="bigcount__colon" aria-hidden="true">:</i>}
        </div>
      ))}
    </div>
  );
}

/* ---------- constellation form ---------- */
const NIGHTS = PROGRAMME.map((p) => ({ day: p.day, label: p.label.replace(' Dec', '') })); // "Fri 18"
const ROLES = ['Student', 'Lecturer', 'Industry', 'Family & friends', 'Just curious'];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const FIELD_LABELS = ['NAME', 'EMAIL', 'WHICH NIGHT(S)?', 'COMING AS', 'ANYTHING FOR THE ARTISTS?'];

const validators = [
  (v) => (v.name.trim().length < 2 ? 'Tell us what to call you.' : ''),
  (v) => (!EMAIL.test(v.email.trim()) ? 'That email looks a little off.' : ''),
  (v) => (v.nights.length < 1 ? 'Pick at least one night.' : ''),
  (v) => (!v.role ? 'Pick one that fits.' : ''),
  (v) => (v.note.length > 280 ? 'A little shorter, please (280 max).' : ''),
];

function ticketNumber() { return String(Math.floor(Math.random() * 10000)).padStart(4, '0'); }

export default function Visit() {
  const [v, setV] = useState({ name: '', email: '', nights: [], role: '', note: '' });
  const [touched, setTouched] = useState({});
  const [focus, setFocus] = useState(-1);
  const [status, setStatus] = useState('idle'); // idle | sending | success | error
  const [ticket, setTicket] = useState(null);
  const panel = useRef(null);
  const svg = useRef(null);
  const fieldEls = useRef([]);
  const starEls = useRef([]);
  const lineEls = useRef([]);
  const pos = useRef(Array.from({ length: 5 }, () => ({ x: 24, y: 24 })));
  const drawn = useRef([false, false, false, false, false, false]);
  const flip = useRef(null);
  const reduce = prefersReducedMotion();

  const errors = validators.map((fn) => fn(v));
  const valid = errors.map((e, i) => !e && (i === 4 ? v.note.length > 0 : true));
  const requiredOk = errors.slice(0, 4).every((e) => !e);
  const complete = requiredOk;

  /* --- star geometry: one star per field, then they gather into Hoshi's 5-point silhouette --- */
  const render = useCallback(() => {
    pos.current.forEach((p, i) => {
      starEls.current[i]?.setAttribute('transform', `translate(${p.x} ${p.y})`);
    });
    lineEls.current.forEach((l, i) => {
      if (!l) return;
      const a = pos.current[i], b = pos.current[(i + 1) % 5];
      l.setAttribute('x1', a.x); l.setAttribute('y1', a.y); l.setAttribute('x2', b.x); l.setAttribute('y2', b.y);
    });
  }, []);

  const layoutToFields = useCallback((animate) => {
    const box = panel.current?.getBoundingClientRect(); if (!box) return;
    fieldEls.current.forEach((el, i) => {
      if (!el) return;
      const r = el.getBoundingClientRect();
      const t = { x: 26, y: r.top - box.top + 12 };
      if (animate) gsap.to(pos.current[i], { ...t, duration: 0.7, ease: 'power3.inOut', onUpdate: render }); else Object.assign(pos.current[i], t);
    });
    if (!animate) render();
  }, [render]);

  const layoutToStar = useCallback(() => {
    const box = panel.current?.getBoundingClientRect(); if (!box) return;
    const cx = box.width * 0.62, cy = box.height * 0.46, R = Math.min(box.width, box.height) * 0.4;
    pos.current.forEach((p, i) => {
      const a = -Math.PI / 2 + i * ((Math.PI * 4) / 5); // consecutive points of a pentagram trace the star outline
      gsap.to(p, { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, duration: reduce ? 0.01 : 1.1, ease: 'expo.inOut', onUpdate: render });
    });
  }, [render, reduce]);

  useLayoutEffect(() => {
    layoutToFields(false);
    const ro = new ResizeObserver(() => { if (!complete) layoutToFields(false); });
    ro.observe(panel.current);
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (complete) layoutToStar(); else layoutToFields(true); }, [complete, layoutToStar, layoutToFields]);

  // the line INTO star i+1 draws solid gold when that field is focused or valid; the closing line completes the star
  const lit = [0, 1, 2, 3, 4].map((i) => (i < 4 ? !!(valid[i + 1] || focus === i + 1) : complete));
  useEffect(() => {
    lineEls.current.forEach((l, i) => {
      if (!l) return;
      const on = lit[i], was = drawn.current[i];
      drawn.current[i] = on;
      if (on && !was && !reduce) {
        const len = Math.hypot(l.x2.baseVal.value - l.x1.baseVal.value, l.y2.baseVal.value - l.y1.baseVal.value) || 100;
        gsap.fromTo(l, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 0.6, ease: 'power2.out' });
      } else if (!on && was) gsap.set(l, { clearProps: 'strokeDasharray,strokeDashoffset' });
    });
  });

  /* --- handlers --- */
  const set = (k, val) => setV((s) => ({ ...s, [k]: val }));
  const blur = (i) => { setTouched((t) => ({ ...t, [i]: true })); setFocus(-1); };
  const showErr = (i) => (touched[i] || status === 'error') && errors[i];
  const toggleNight = (d) => set('nights', v.nights.includes(d) ? v.nights.filter((x) => x !== d) : [...v.nights, d].sort());

  async function submit(e) {
    e.preventDefault();
    setTouched({ 0: true, 1: true, 2: true, 3: true, 4: true });
    const bad = errors.findIndex((x) => x);
    if (bad >= 0) { fieldEls.current[bad]?.querySelector('input, textarea, button')?.focus(); return; }
    const payload = { name: v.name.trim(), email: v.email.trim(), nights: v.nights, role: v.role, note: v.note.trim(), at: new Date().toISOString() };
    try { // always keep a local copy
      const all = JSON.parse(localStorage.getItem('artstronomy-rsvp') || '[]'); all.push(payload);
      localStorage.setItem('artstronomy-rsvp', JSON.stringify(all));
    } catch { /* storage unavailable: fine */ }
    setStatus('sending');
    const endpoint = import.meta.env.VITE_RSVP_ENDPOINT;
    if (endpoint) {
      try {
        const res = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(payload) });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      } catch { setStatus('error'); return; } // network failure only: never blame the user
    }
    setTicket({ ...payload, no: ticketNumber() });
    setStatus('success');
    if (reduce) { gsap.set(flip.current, { rotationY: 180 }); return; }
    gsap.timeline()
      .to(lineEls.current, { stroke: '#fffef6', strokeWidth: 3, duration: 0.2, yoyo: true, repeat: 3 })
      .to(flip.current, { rotationY: 180, duration: 0.8, ease: 'power3.inOut' }, '+=0.1');
  }

  function saveTicket() {
    const c = document.createElement('canvas'); c.width = 1200; c.height = 630;
    const g = c.getContext('2d');
    g.fillStyle = '#0d1424'; g.fillRect(0, 0, 1200, 630);
    g.strokeStyle = '#ffd400'; g.lineWidth = 4; g.setLineDash([14, 10]); g.strokeRect(30, 30, 1140, 570); g.setLineDash([]);
    g.fillStyle = '#ffd400'; g.font = '28px monospace'; g.fillText('ARTSTRONOMY 2026 · FREE ENTRANCE', 70, 100);
    g.fillStyle = '#fffef6'; g.font = '110px Georgia, serif'; g.fillText(ticket.name.slice(0, 22), 70, 280);
    g.font = '32px monospace'; g.fillText(`NIGHTS: ${ticket.nights.map((n) => NIGHTS.find((x) => x.day === n).label).join(' · ')}`, 70, 360);
    g.fillText(`COMING AS: ${ticket.role.toUpperCase()}`, 70, 410);
    g.fillStyle = '#ffd400'; g.font = '56px monospace'; g.fillText(`NO. ${ticket.no}`, 70, 520);
    g.fillStyle = '#fffef6'; g.font = '24px monospace'; g.fillText(`${EXHIBITION.venue} · 11AM–8PM`, 70, 570);
    c.toBlob((b) => { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(b), download: 'artstronomy-2026-ticket.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
  }

  const starLit = (i) => valid[i] || (i === 4 && complete);
  const fieldClass = (i) => `field ${focus === i ? 'is-focus' : ''} ${errors[i] && touched[i] ? 'has-err' : ''}`;

  return (
    <section id="visit" data-chapter="visit" className="section visit">
      <SectionFrame label="CH.5 — VISIT" />
      <div className="section__inner visit__grid">
        <div className="visit__info">
          <MisregisterTitle as="h2">Find us under <em>level five</em>.</MisregisterTitle>
          <dl className="info">
            <div><dt className="u-mono">WHERE</dt><dd>{EXHIBITION.venue} <a className="info__link u-mono" href={EXHIBITION.mapsUrl} target="_blank" rel="noopener noreferrer">Open in Maps ↗</a></dd></div>
            <div><dt className="u-mono">WHEN</dt><dd>{EXHIBITION.dates}</dd></div>
            <div><dt className="u-mono">HOURS</dt><dd>{EXHIBITION.hours}</dd></div>
            <div><dt className="u-mono">ENTRY</dt><dd>Free entrance, everyone welcome</dd></div>
            <div><dt className="u-mono">FOLLOW</dt><dd className="info__follow">
              <Pill href={EXHIBITION.instagram.url} target="_blank" rel="noopener noreferrer">Instagram {EXHIBITION.instagram.handle}</Pill>
              <Copy text={EXHIBITION.xiaohongshu.handle}>Xiaohongshu {EXHIBITION.xiaohongshu.handle}</Copy>
            </dd></div>
          </dl>
          <div className="countrow"><BigCountdown /><img className="countrow__due" src={asset('stickers/due-clock.webp')} alt="" aria-hidden="true" width="320" height="320" loading="lazy" /></div>
        </div>

        <div className="visit__formcol">
          <div ref={panel} className="chart-panel">
            <div ref={flip} className="flipper">
              {/* FRONT: the constellation form */}
              <form className="face face--front" onSubmit={submit} noValidate aria-hidden={status === 'success'}>
                <svg ref={svg} className="constellation" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <line key={i} ref={(el) => { lineEls.current[i] = el; }} className={`cline ${lit[i] ? 'is-drawn' : ''} ${i === 4 && !complete ? 'is-hidden' : ''}`} />
                  ))}
                  {[0, 1, 2, 3, 4].map((i) => (
                    <g key={i} ref={(el) => { starEls.current[i] = el; }}><path className={`cstar ${starLit(i) ? 'is-lit' : ''} ${focus === i ? 'is-focus' : ''}`} d={STAR_PATH} /></g>
                  ))}
                </svg>

                <div className={fieldClass(0)} ref={(el) => { fieldEls.current[0] = el; }}>
                  <label className="u-mono" htmlFor="rsvp-name">{FIELD_LABELS[0]}</label>
                  <input id="rsvp-name" name="name" type="text" autoComplete="name" required value={v.name} aria-invalid={!!showErr(0)} aria-describedby="err-name"
                    onChange={(e) => set('name', e.target.value)} onFocus={() => setFocus(0)} onBlur={() => blur(0)} />
                  <span id="err-name" className="err" role={showErr(0) ? 'alert' : undefined}>{showErr(0) || ''}</span>
                </div>
                <div className={fieldClass(1)} ref={(el) => { fieldEls.current[1] = el; }}>
                  <label className="u-mono" htmlFor="rsvp-email">{FIELD_LABELS[1]}</label>
                  <input id="rsvp-email" name="email" type="email" autoComplete="email" required value={v.email} aria-invalid={!!showErr(1)} aria-describedby="err-email"
                    onChange={(e) => set('email', e.target.value)} onFocus={() => setFocus(1)} onBlur={() => blur(1)} />
                  <span id="err-email" className="err" role={showErr(1) ? 'alert' : undefined}>{showErr(1) || ''}</span>
                </div>
                <fieldset className={fieldClass(2)} ref={(el) => { fieldEls.current[2] = el; }} onFocus={() => setFocus(2)} onBlur={() => blur(2)}>
                  <legend className="u-mono">{FIELD_LABELS[2]}</legend>
                  <div className="chips2" aria-describedby="err-nights">
                    {NIGHTS.map((n) => (
                      <button key={n.day} type="button" className={`chip2 ${v.nights.includes(n.day) ? 'is-on' : ''}`} aria-pressed={v.nights.includes(n.day)} onClick={() => toggleNight(n.day)}>{n.label}</button>
                    ))}
                  </div>
                  <span id="err-nights" className="err" role={showErr(2) ? 'alert' : undefined}>{showErr(2) || ''}</span>
                </fieldset>
                <fieldset className={fieldClass(3)} ref={(el) => { fieldEls.current[3] = el; }} onFocus={() => setFocus(3)} onBlur={() => blur(3)}>
                  <legend className="u-mono">{FIELD_LABELS[3]}</legend>
                  <div className="chips2" role="radiogroup" aria-label="Coming as" aria-describedby="err-role">
                    {ROLES.map((r) => (
                      <button key={r} type="button" role="radio" aria-checked={v.role === r} className={`chip2 ${v.role === r ? 'is-on' : ''}`} onClick={() => set('role', r)}>{r}</button>
                    ))}
                  </div>
                  <span id="err-role" className="err" role={showErr(3) ? 'alert' : undefined}>{showErr(3) || ''}</span>
                </fieldset>
                <div className={fieldClass(4)} ref={(el) => { fieldEls.current[4] = el; }}>
                  <label className="u-mono" htmlFor="rsvp-note">{FIELD_LABELS[4]} <em className="opt">(optional)</em></label>
                  <textarea id="rsvp-note" name="note" rows={2} maxLength={280} value={v.note} aria-describedby="count-note"
                    onChange={(e) => set('note', e.target.value)} onFocus={() => setFocus(4)} onBlur={() => blur(4)} />
                  <span id="count-note" className="count u-mono">{v.note.length} / 280</span>
                </div>

                {status === 'error' && (
                  <div className="signal" role="alert">
                    <Sticker n={15} size={72} />
                    <p>Our star signal dropped. Your RSVP is saved on this device. Try again?</p>
                  </div>
                )}
                <div className="submit">
                  <Pill variant="solid" size="lg" arrow type="submit" className={complete ? 'is-ready' : ''} disabled={status === 'sending'}>
                    {status === 'error' ? 'Try again' : status === 'sending' ? 'Sending…' : 'Lock in my star'}
                  </Pill>
                </div>
              </form>

              {/* BACK: the ticket */}
              <div className="face face--back" aria-hidden={status !== 'success'}>
                {ticket && (
                  <div className="ticket">
                    <p className="u-mono ticket__k"><Star /> ARTSTRONOMY 2026 · ADMIT ONE</p>
                    <p className="ticket__name display">{ticket.name}</p>
                    <div className="ticket__when">
                      <ul className="ticket__chips" aria-label="Your nights">
                        {ticket.nights.map((n) => <li key={n} className="u-mono">{NIGHTS.find((x) => x.day === n).label} Dec</li>)}
                      </ul>
                      <p className="u-mono">11AM–8PM · {EXHIBITION.venue}</p>
                    </div>
                    <div className="ticket__actions">
                      <Pill variant="solid" onClick={() => downloadIcs(ticket.nights, 'artstronomy-2026.ics')}>Add to calendar</Pill>
                      <Pill onClick={saveTicket}>Screenshot this ticket</Pill>
                    </div>
                    <div className="ticket__stub">
                      <p className="ticket__no u-mono">NO. <Star /> {ticket.no}</p>
                      <p className="u-mono">{ticket.role}</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
          <p className="visually-hidden" role="status">{status === 'success' ? 'Your star is locked in. Your ticket is ready.' : ''}</p>
        </div>
      </div>
    </section>
  );
}
