// Three Nights: the visitor draws each night's real constellation, star by star (one star per time slot).
// Ported from test page v12 lines 1250-1335 (DOM build, drawing, talk card) and 1847-1863 (per-night frame), plus the camera helpers 1299-1304.
// Fixed while porting: hidden or fading days never catch taps; speaker planets keep clear of the time card; no heavy blur on phones.
import { S, P, NDRAW, NHOLD, NOUT, NIN, NSPAN, NLK, dayS0, RM, COARSE, API, $, $$, clamp, lerp, ss, busy } from '../core.js';
import { setTarget } from '../scroll.js';
import { show } from '../ui/layers.js';
import { DAYS, SPEAKERS, CON } from '../data/nights.js';
import { fitCanvas, loop, SHAPES } from '../lib/game-utils.js';

const SKY = '<svg viewBox="-12 -12 24 24"><path d="M0 -11 L2.6 -3.6 L10.5 -3.4 L4.2 1.4 L6.5 9 L0 4.5 L-6.5 9 L-4.2 1.4 L-10.5 -3.4 L-2.6 -3.6Z"/></svg>';

// drawing state: on = a stroke is being drawn, pts = its points, msgT = when the current miss message may be replaced
const ND = { on: false, di: -1, pts: [], id: -1, msgT: 0 };
const NCAM = DAYS.map(() => ({ x: 0, y: 0, z: 1, init: 0 })); // each night's eased camera
const evState = DAYS.map(() => ({ cur: -1, hold: 0 }));
const dayAw = [0, 0, 0];
const evx = [0, 0, 0]; // sideways offset of each time card, so it dodges the speaker planets
const R = []; // per-night element references, filled in init()
let NL, nInk, nx, nGuide, nGuideT, nGuideN;

/* ---------- DOM build ---------- */
function build() {
  NL.innerHTML = DAYS.map((d, di) => {
    const C = CON[di], pts = C.pts, sp = SPEAKERS.filter((s) => s.d === di), full = 'M' + pts.map((q) => q.join(' ')).join('L');
    return `<div class="day" id="day${di}" style="opacity:0"><div class="ttl"><p class="mono" data-rb="scramble">${d.label}</p><h2 class="disp" data-rb="blur">${d.h}</h2><p class="ccap"><small>CONSTELLATION</small> ${C.name}</p></div>
<div class="cst"><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="ghost" d="${full}"/>${C.ex.map(([a, b]) => `<line class="ghost" x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[b][0]}" y2="${pts[b][1]}"/>`).join('')}<path class="con" id="con${di}" d=""/>${C.ex.map(([a, b]) => `<line class="exl" data-a="${a}" data-b="${b}" x1="${pts[a][0]}" y1="${pts[a][1]}" x2="${pts[a][0]}" y2="${pts[a][1]}"/>`).join('')}</svg><span class="head" id="hd${di}"></span>
${d.items.map((it, i) => `<button class="ev hit${it[2] ? ' big' : ''}" data-d="${di}" data-i="${i}" style="left:${pts[i][0]}%;top:${pts[i][1]}%;--z:${it[2] ? 30 : 18}px" aria-label="${it[0]}, ${it[1]}">${SKY}<span class="ring"></span><small>${it[0]}</small><span class="nm">${it[1]}</span></button>`).join('')}
${sp.map((s) => `<button class="spk hit" data-d="${di}" data-i="${s.i}" style="--c:${s.c};left:${pts[s.i][0]}%;top:${pts[s.i][1]}%" aria-label="${s.name}: ${d.items[s.i][3]}. Open the talk"><span class="orb"></span><span class="pulse"></span><b>${s.name}</b><small>TALK · ${d.items[s.i][0]}</small></button>`).join('')}
<span class="cname" id="cn${di}"><small>CONSTELLATION</small>${C.name}</span></div>
<p class="nx mono" id="nx${di}">${di < DAYS.length - 1 ? `KEEP SCROLLING · ${['NIGHT TWO', 'NIGHT THREE'][di]}` : 'KEEP SCROLLING · BOARD THE SHIP'} ↓</p>
<div class="evc glass hit" id="evc${di}"></div></div>`;
  }).join('');
  DAYS.forEach((d, di) => {
    const el = $('#day' + di);
    R[di] = {
      el, box: el.querySelector('.cst'), evs: [...el.querySelectorAll('.ev')], spks: [...el.querySelectorAll('.spk')],
      exl: [...el.querySelectorAll('.exl')], con: $('#con' + di), hd: $('#hd' + di), cn: $('#cn' + di), nx: $('#nx' + di), evc: $('#evc' + di),
      live: null, // are the cards taking taps right now
    };
  });
}

/* ---------- which night is being drawn ---------- */
function nStar(di, i) {
  const b = R[di]?.evs[i];
  if (!b) return null;
  const r = b.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + Math.min(r.height / 2, 22)];
}
function nActive() {
  if (!S.g1 || S.g2 || S.nVis < 0.6) return -1;
  for (let di = 0; di < 3; di++) {
    const n = DAYS[di].items.length;
    if (S.NDONE[di] < n - 1) { const s0 = dayS0(di); return S.cur > s0 - 0.2 && +R[di].el.style.opacity > 0.6 ? di : -1; }
  }
  return -1;
}
// distance from point p to the segment a-b
function segD(p, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2; t = clamp(t, 0, 1);
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
}

/* ---------- the guide pill ---------- */
function nSay(di, t, miss) {
  nGuideT.textContent = t; nGuide.classList.toggle('miss', !!miss);
  ND.msgT = performance.now() + (miss ? 2600 : 0);
}
function nStep(di) {
  const n = DAYS[di].items.length;
  nGuideN.textContent = `${S.NDONE[di] + 1} / ${n}`;
  if (performance.now() > ND.msgT) nSay(di, S.NDONE[di] ? 'Now drag to the next glowing star' : 'Drag from the glowing star to the next one');
}

// the line to the next star is drawn: move on
function nGo(di) {
  const n = DAYS[di].items.length;
  if (S.NDONE[di] >= n - 1) return;
  S.NDONE[di]++; lineTo(di, S.NDONE[di]); ND.msgT = 0;
  if (S.NDONE[di] >= n - 1) {
    nSay(di, CON[di].name + ' is complete. Keep scrolling');
    setTimeout(() => { if (S.started) setTarget(Math.max(S.tgt, dayS0(di) + NDRAW + 0.02)); }, 900);
  } else nStep(di);
}

/* ---------- drawing ---------- */
function onDown(e) {
  const di = nActive();
  if (di < 0 || S.modal) return;
  const a = nStar(di, S.NDONE[di]);
  if (!a) return;
  const p = [e.clientX, e.clientY];
  if (Math.hypot(p[0] - a[0], p[1] - a[1]) > Math.max(44, innerWidth * 0.05)) return; // must start on the current star
  e.preventDefault(); e.stopPropagation();
  ND.on = true; ND.di = di; ND.pts = [p]; ND.id = e.pointerId;
  try { nInk.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers cannot be captured */ }
  S.lastInput = performance.now();
}
function onMove(e) {
  if (!ND.on || e.pointerId !== ND.id) return;
  ND.pts.push([e.clientX, e.clientY]); S.lastInput = performance.now();
}
function onUp(e) {
  if (!ND.on || e.pointerId !== ND.id) return;
  ND.on = false;
  const di = ND.di, a = nStar(di, S.NDONE[di]), b = nStar(di, S.NDONE[di] + 1), pts = ND.pts;
  ND.pts = [];
  if (!a || !b) return;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tol = Math.max(22, L * 0.14), end = pts[pts.length - 1];
  const off = pts.filter((q) => segD(q, a, b) > tol).length / Math.max(1, pts.length); // share of points that stray from the line
  if (Math.hypot(end[0] - b[0], end[1] - b[1]) < Math.max(40, L * 0.2) && off < 0.25) nGo(di);
  else if (pts.length < 4) nSay(di, 'Press on the glowing star and drag to the next one', true);
  else if (off >= 0.25) nSay(di, 'Nearly. Stay on the faint guide line', true);
  else nSay(di, 'Nearly. Let go on the next glowing star', true);
}

// per frame: the faint guide, the moving dot, the visitor's stroke
function nFrame() {
  const di = nActive();
  nInk.classList.toggle('on', di >= 0); nGuide.classList.toggle('on', di >= 0);
  $$('.cst .ev.nextS').forEach((b) => b.classList.remove('nextS'));
  nx.clearRect(0, 0, innerWidth, innerHeight);
  if (di < 0) return;
  const n = DAYS[di].items.length, a = nStar(di, S.NDONE[di]), b = nStar(di, S.NDONE[di] + 1);
  if (!a || !b) return;
  R[di].evs[S.NDONE[di] + 1]?.classList.add('nextS');
  if (performance.now() > ND.msgT) { nGuide.classList.remove('miss'); nStep(di); } else nGuideN.textContent = `${S.NDONE[di] + 1} / ${n}`;
  nx.save(); nx.setLineDash([6, 8]); nx.lineWidth = 2; nx.strokeStyle = 'rgba(255,212,0,.42)';
  nx.beginPath(); nx.moveTo(a[0], a[1]); nx.lineTo(b[0], b[1]); nx.stroke(); nx.restore();
  if (!ND.on) { // a dot runs along the guide
    const k = (S.T * 0.6) % 1;
    nx.fillStyle = `rgba(255,212,0,${(1 - k) * 0.8})`;
    nx.beginPath(); nx.arc(lerp(a[0], b[0], k), lerp(a[1], b[1], k), 3.2, 0, 6.283); nx.fill();
  }
  const P2 = ND.pts;
  if (P2.length > 1) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), tol = Math.max(22, L * 0.14);
    nx.lineWidth = 4; nx.lineCap = nx.lineJoin = 'round'; nx.shadowBlur = 10;
    for (let i = 1; i < P2.length; i++) {
      const bad = segD(P2[i], a, b) > tol; // gold on the line, coral off it
      nx.strokeStyle = bad ? '#ff6b5b' : '#ffd400'; nx.shadowColor = nx.strokeStyle;
      nx.beginPath(); nx.moveTo(P2[i - 1][0], P2[i - 1][1]); nx.lineTo(P2[i][0], P2[i][1]); nx.stroke();
    }
    nx.shadowBlur = 0;
  }
}

/* ---------- timeline helpers ---------- */
function nightBox(el) {
  const W = innerWidth < 700 ? innerWidth * 1.75 : Math.min(innerWidth * 1.02, innerHeight * 2.05);
  if (el._w !== W) { el._w = W; el.style.width = W + 'px'; el.style.height = W / 2.2 + 'px'; }
  return [W, W / 2.2];
}
function headAt(di, k) {
  const pts = CON[di].pts, n = pts.length, f = clamp(k, 0, 1) * (n - 1), fl = Math.min(n - 2, Math.floor(f)), fr = f - fl;
  return [lerp(pts[fl][0], pts[fl + 1][0], fr), lerp(pts[fl][1], pts[fl + 1][1], fr)];
}
function conPath(di, k) {
  const pts = CON[di].pts, n = pts.length, f = clamp(k, 0, 1) * (n - 1), fl = Math.floor(f);
  let d = '';
  for (let i = 0; i <= fl; i++) d += (i ? 'L' : 'M') + pts[i][0] + ' ' + pts[i][1];
  const fr = f - fl;
  if (fr > 0 && fl < n - 1) d += 'L' + lerp(pts[fl][0], pts[fl + 1][0], fr).toFixed(2) + ' ' + lerp(pts[fl][1], pts[fl + 1][1], fr).toFixed(2);
  return d;
}

// the time card at the bottom shows the current slot
function evCard(di, i) {
  const d = DAYS[di], it = d.items[i], el = R[di].evc;
  el.classList.toggle('talk', !!it[3]);
  el.innerHTML = `<span class="mono">${d.label} · ${it[0]}</span><b>${it[1]}</b>${it[3] ? `<span class="tt">“${it[3]}”</span>` : ''}`;
  R[di].evs.forEach((b, k) => b.classList.toggle('cur', k === i));
}

// a little burst on a speaker planet (Meet the Stars uses it on Hoshi's planets too)
function burstAt(btn) {
  const orb = btn.querySelector('.orb'), pl = btn.querySelector('.pulse');
  orb.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: RM ? 10 : 650, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  pl.animate([{ opacity: 0.9, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(2.6)' }], { duration: RM ? 10 : 800, easing: 'ease-out' });
  if (RM) return;
  for (let k = 0; k < 12; k++) {
    const sk = document.createElement('span'); sk.className = 'sp'; btn.appendChild(sk);
    const a = k / 12 * 6.283 + Math.random() * 0.3, r = 50 + Math.random() * 30;
    const an = sk.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.2)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' });
    an.onfinish = () => sk.remove();
  }
}

// move the scroll position to a time slot (never past the cap)
function lineTo(di, i) {
  const n = DAYS[di].items.length;
  if (S.started) setTarget(dayS0(di) + NDRAW * NLK * (i / (n - 1)) + 0.001); else S.lastInput = performance.now();
  const st = evState[di]; st.hold = performance.now() + 2500; st.cur = i; evCard(di, i);
}

/* ---------- talk card ---------- */
// speaker panel: poster first, then a video, otherwise the talk text with an animated on-brand visual
function openTalk(s) {
  const d = DAYS[s.d], it = d.items[s.i], m = $('#cardM'), parts = s.name.split(' '), nm = `${parts[0]} <em>${parts.slice(1).join(' ')}</em>`;
  const vis = s.poster ? `<img src="${s.poster}" alt="${s.name} talk poster">` : s.video ? `<video src="${s.video}" controls playsinline preload="metadata"></video>` : '<canvas></canvas>';
  m.innerHTML = `<div class="tcard" role="dialog" aria-modal="true" aria-label="${s.name}" style="--pc:${s.c}"><div class="vis">${vis}</div><button class="tx" data-close aria-label="Close"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button><div class="in"><div class="k">${d.label.toUpperCase()} · ${it[0]} · TALK</div><h3>${nm}</h3><p class="tt">“${it[3]}”</p><p>${s.poster || s.video ? '' : 'The talk poster and video come later. '}Come to GMBB at ${it[0]} on ${d.label} to hear it live.</p><button class="a1" data-close>Back to the night</button></div></div>`;
  m.classList.add('on'); S.modal = true;
  m.onclick = (e) => { if (!e.target.closest('.tcard') || e.target.closest('[data-close]')) API.closeAll?.(); };
  const cv = m.querySelector('.vis canvas');
  if (cv) talkVis(cv, s, CON[s.d]);
}

function talkVis(cv, s, C) {
  const [W, H, x] = fitCanvas(cv);
  let T = 0, stop;
  const st = Array.from({ length: 70 }, () => [Math.random(), Math.random(), Math.random() * 6]);
  const bod = Array.from({ length: 6 }, (_, k) => ({ a: k, r: 0.5 + Math.random() * 0.5, k: ['star', 'circle', 'tri', 'heart', 'sparkle', 'moon'][k], v: 0.4 + Math.random() * 0.6 }));
  stop = loop((dt) => {
    if (!cv.isConnected || !cv.closest('.modal.on')) { stop && stop(); return; } // stop when the card is closed
    T += RM ? 0 : dt; x.clearRect(0, 0, W, H);
    st.forEach(([a, b, t]) => { x.globalAlpha = 0.25 + 0.5 * Math.abs(Math.sin(T * 1.2 + t)); x.fillStyle = '#fffef6'; x.fillRect(a * W, b * H, 1.4, 1.4); }); x.globalAlpha = 1;
    // the night's constellation, faint, top left
    const cx0 = W * 0.06, cy0 = H * 0.1, cw = W * 0.32, ch = H * 0.3;
    x.strokeStyle = 'rgba(255,212,0,.45)'; x.lineWidth = 1; x.beginPath();
    C.pts.forEach(([a, b], i) => { const px = cx0 + a / 100 * cw, py = cy0 + b / 100 * ch; i ? x.lineTo(px, py) : x.moveTo(px, py); }); x.stroke();
    C.pts.forEach(([a, b], i) => { x.fillStyle = i === s.i ? s.c : '#fffef6'; x.beginPath(); x.arc(cx0 + a / 100 * cw, cy0 + b / 100 * ch, i === s.i ? 3 + Math.sin(T * 3) : 1.6, 0, 6.283); x.fill(); });
    const px = W * 0.62, py = H * 0.56, Rr = Math.min(W, H) * 0.24;
    if (s.motif === 'trails') { x.lineWidth = 1.2; for (let k = 1; k < 16; k++) { const r = k * Math.max(W, H) * 0.05; x.strokeStyle = `rgba(167,194,245,${0.12 + 0.02 * (k % 4)})`; x.beginPath(); x.arc(W * 0.62, -H * 0.1, r, (k * 0.9) % 6.283, (k * 0.9) % 6.283 + 0.4 + ((T * 0.15) % 1) * 1.2); x.stroke(); } }
    const g = x.createRadialGradient(px - Rr * 0.35, py - Rr * 0.4, Rr * 0.1, px, py, Rr);
    g.addColorStop(0, '#fffef6'); g.addColorStop(0.3, s.c); g.addColorStop(1, '#0d1424');
    x.fillStyle = g; x.beginPath(); x.arc(px, py, Rr, 0, 6.283); x.fill();
    if (s.motif === 'film') {
      x.save(); x.translate(px, py); x.rotate(-0.35); x.scale(1, 0.32);
      const rr = Rr * 1.55, n = 24;
      for (let k = 0; k < n; k++) { const a = k / n * 6.283 + T * 0.35, back = Math.sin(a) < 0; if (back) continue; x.save(); x.rotate(a); x.fillStyle = '#0d1424'; x.strokeStyle = '#fffef6'; x.lineWidth = 1.5; x.fillRect(rr - 9, -Rr * 0.12, 18, Rr * 0.24); x.strokeRect(rr - 9, -Rr * 0.12, 18, Rr * 0.24); x.restore(); }
      x.restore();
      // clapperboard snaps every two seconds
      const cl = (T % 2) < 0.15 ? 0 : 0.45;
      x.save(); x.translate(W * 0.16, H * 0.74); x.fillStyle = '#fffef6'; x.fillRect(0, 0, Rr * 0.9, Rr * 0.55); x.fillStyle = '#0d1424';
      x.font = `500 ${Math.round(Rr * 0.1)}px "IBM Plex Mono",monospace`; x.fillText('SCENE 01', Rr * 0.08, Rr * 0.32);
      x.rotate(-cl); x.fillStyle = '#ff6b5b'; x.fillRect(0, -Rr * 0.16, Rr * 0.9, Rr * 0.14); x.restore();
    }
    if (s.motif === 'trails') { x.fillStyle = '#0d1424'; x.strokeStyle = '#a7c2f5'; x.lineWidth = 2; const bx = W * 0.18, by = H * 0.78; x.beginPath(); x.moveTo(bx, by); x.lineTo(bx - 18, H); x.moveTo(bx, by); x.lineTo(bx + 18, H); x.stroke(); x.fillStyle = '#a7c2f5'; x.fillRect(bx - 16, by - 22, 32, 20); x.fillStyle = '#0d1424'; x.beginPath(); x.arc(bx, by - 12, 6, 0, 6.283); x.fill(); }
    if (s.motif === 'play') bod.forEach((o) => {
      const a = T * o.v + o.a * 1.05, ox = px + Math.cos(a) * Rr * (1.35 + o.r * 0.3), oy = py + Math.sin(a) * Rr * 0.55 - Math.abs(Math.sin(T * 2 + o.a)) * Rr * 0.25;
      if (Math.sin(a) < -0.2 && Math.hypot(ox - px, oy - py) < Rr) return;
      x.save(); x.translate(ox, oy); x.rotate(T + o.a); x.fillStyle = ['#ffd400', '#ff6b5b', '#56c6b5', '#a7c2f5', '#fffef6', '#8b6cf0'][o.a]; SHAPES[o.k](x, Rr * 0.13); x.fill('evenodd'); x.restore();
    });
  });
}

/* ---------- taps and keys ---------- */
function onClick(e) {
  const sp = e.target.closest('.spk'), b = sp || e.target.closest('.ev');
  if (!b) return;
  const di = +b.dataset.d, i = +b.dataset.i;
  if (i <= S.NDONE[di]) lineTo(di, i);
  else if (!sp) { nSay(di, 'Draw the line to this star first', true); return; }
  if (sp) { burstAt(sp); openTalk(SPEAKERS.find((s) => s.d === di && s.i === i)); }
  else { b.classList.remove('tw'); void b.offsetWidth; b.classList.add('tw'); }
}
function onKey(e) {
  if ((e.key === 'Enter' || e.key === ' ') && !S.modal) {
    const di = nActive();
    if (di >= 0 && !e.target.closest?.('button,a,input')) { e.preventDefault(); nGo(di); } // keyboard: draw the next line
  }
}

/* ---------- module API ---------- */
function nSize() {
  const d = Math.min(devicePixelRatio || 1, 2);
  nInk.width = innerWidth * d; nInk.height = innerHeight * d; nx.setTransform(d, 0, 0, d, 0, 0);
}

// cards and planets only take taps while their day is clearly visible
function setLive(r, live) {
  if (r.live === live) return;
  r.live = live;
  if (live) r.el.removeAttribute('data-inert'); else r.el.setAttribute('data-inert', '');
  const v = live ? '' : 'none';
  r.evs.forEach((b) => { b.style.pointerEvents = v; });
  r.spks.forEach((b) => { b.style.pointerEvents = v; });
  r.evc.style.pointerEvents = v;
}

export function init() {
  NL = $('#nights'); nInk = $('#nInk'); nGuide = $('#nGuide'); nGuideT = $('#nGuideT'); nGuideN = $('#nGuideN');
  if (!NL || !nInk) return;
  nx = nInk.getContext('2d');
  nSize(); addEventListener('resize', nSize);
  build();
  DAYS.forEach((d, di) => { evCard(di, 0); setLive(R[di], false); });

  addEventListener('pointerdown', onDown, true);
  addEventListener('pointermove', onMove, true);
  addEventListener('pointerup', onUp, true);
  addEventListener('pointercancel', (e) => { if (ND.on && e.pointerId === ND.id) { ND.on = false; ND.pts = []; } }, true);
  addEventListener('keydown', onKey);
  NL.addEventListener('click', onClick);
  busy.push(() => ND.on);
  API.burstAt = burstAt; API.lineTo = lineTo; API.nightsReset = reset; API.nActive = nActive;
}

export function step(c, dt) {
  if (!NL) return;
  const nOn = ss(P.N - 0.2, P.N, c) * (1 - ss(P.G2 - 1.0, P.G2 - 0.62, c));
  show(NL, nOn); S.nVis = nOn;
  nFrame();
  DAYS.forEach((d, di) => {
    const r = R[di], el = r.el, s0 = dayS0(di), last = di === DAYS.length - 1, local = clamp((c - s0) / NDRAW, 0, 1);
    const qi = di ? 1 - ss(s0 - NIN, s0 + 0.02, c) : 0, qo = last ? 0 : ss(s0 + NDRAW + NHOLD, s0 + NDRAW + NHOLD + NOUT, c), o = (1 - qi) * (1 - qo);
    el.style.opacity = o;
    el.style.transform = RM || (qi < 0.001 && qo < 0.001) ? '' : `translateY(${((qi * qi) * 7 - (qo * qo) * 7).toFixed(2)}vh) scale(${(1 - qi * 0.05 - qo * 0.05).toFixed(4)})`;
    // blur is heavy on phones and coarse pointers: skip it there
    el.style.filter = RM || COARSE || (qi < 0.02 && qo < 0.02) ? '' : `blur(${((qi + qo) * 6).toFixed(1)}px)`;
    el.style.visibility = o > 0.01 && nOn > 0.01 ? '' : 'hidden';
    const live = o > 0.6 && nOn > 0.6;
    el.style.pointerEvents = live ? '' : 'none';
    setLive(r, live);
    if (o < 0.01) { NCAM[di].init = 0; return; }
    const n = d.items.length, lk = clamp(local / NLK, 0, 1), pts = CON[di].pts;
    r.evs.forEach((b, i) => b.classList.toggle('lit', lk >= i / (n - 1) - 0.001));
    r.con.setAttribute('d', conPath(di, lk));
    const ex = ss(NLK, NLK + 0.08, local), fullL = ex > 0.98;
    r.exl.forEach((l) => {
      const a = pts[+l.dataset.a], b = pts[+l.dataset.b];
      l.setAttribute('x2', lerp(a[0], b[0], ex).toFixed(2)); l.setAttribute('y2', lerp(a[1], b[1], ex).toFixed(2)); l.classList.toggle('on', ex > 0);
    });
    r.cn.classList.toggle('on', fullL);
    r.nx.style.opacity = ss(NLK + 0.1, NLK + 0.17, local);
    const ci = Math.min(n - 1, Math.floor(lk * (n - 1) + 0.001)), st = evState[di];
    if (ci !== st.cur && performance.now() > st.hold) { st.cur = ci; evCard(di, ci); }
    // camera: keep the head of the line near the middle, lower when a speaker planet is coming; then pull back to show the whole figure
    const box = r.box, [W, H] = nightBox(box), vw = innerWidth, vh = innerHeight, ph = vw < 700, hd = headAt(di, lk), cam = NCAM[di];
    const near = SPEAKERS.some((s) => s.d === di && Math.abs(s.i - lk * (n - 1)) < 0.9), zF = ph ? 1.05 : 1.4;
    const zO = Math.min(0.94 * vw / W, (ph ? 0.5 : 0.62) * vh / H) * (ph ? 1.25 : 1);
    const ov = ss(NLK + 0.04, NLK + 0.16, local), z = lerp(zF, zO, ov);
    const fx = vw * 0.5 - hd[0] / 100 * W * z, fy = vh * (ph ? 0.54 : 0.56) + (near ? vh * (ph ? 0.12 : 0.13) : 0) - hd[1] / 100 * H * z;
    const ox = (vw - W * z) / 2, oy = (vh - H * z) / 2 + vh * 0.05;
    const tx = lerp(fx, ox, ov), ty = lerp(fy, oy, ov), k = cam.init ? 1 - Math.exp(-dt * (RM ? 30 : 4.5)) : 1;
    cam.init = 1;
    cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k; cam.z += (z - cam.z) * k;
    box.style.transform = `translate(${cam.x.toFixed(1)}px,${cam.y.toFixed(1)}px) scale(${cam.z.toFixed(3)})`;
    box.style.setProperty('--iz', (1 / Math.max(0.3, cam.z)).toFixed(3));
    const h = r.hd; h.style.left = hd[0] + '%'; h.style.top = hd[1] + '%'; h.style.opacity = lk > 0 && lk < 0.999 ? 1 : 0;
    // the time card steps aside when a speaker planet would touch it (moves left or right, never off screen)
    {
      const evc = r.evc, w = evc.offsetWidth, h0 = evc.getBoundingClientRect(), base = vw / 2 - w / 2;
      let want = 0;
      for (const sp of r.spks) {
        const q = sp.getBoundingClientRect(), pl = q.left - 18, pr = q.right + 18; // 18px for the orb's ring overhang
        if (q.bottom + 10 < h0.top || q.top > h0.bottom + 10) continue;
        const left = -(base + w) + pl, right = pr - base; // card shifted so its right edge is at pl / its left edge at pr
        const cand = [left, right].filter((x) => base + x >= 12 && base + x + w <= vw - 12);
        if (cand.length) want = cand.reduce((a, b) => (Math.abs(a) < Math.abs(b) ? a : b));
      }
      evx[di] += (want - evx[di]) * (RM ? 1 : 1 - Math.exp(-dt * 8));
      evc.style.transform = Math.abs(evx[di]) < 0.5 ? '' : `translateX(calc(-50% + ${evx[di].toFixed(1)}px))`;
    }
    if (local > 0.85 && !dayAw[di]) { dayAw[di] = 1; API.award?.('day' + di); }
  });
}

export function reset() {
  S.NDONE.fill(0);
  ND.on = false; ND.pts = [];
  if (!NL) return;
  DAYS.forEach((d, di) => { NCAM[di].init = 0; evState[di].cur = -1; evState[di].hold = 0; evCard(di, 0); });
  nGuide?.classList.remove('miss');
}
