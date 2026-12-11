// Gate 2, "Board the ship": drag the red launch button into the circle, press and hold, then the warp text and the ship.
// Ported from test page v12 lines 1179-1191, 1196-1197 and 1865-1866 (the ship layer at 1867 is scene/ship code, not here).
import { S, P, API, RM, PHONE, $, clamp, ss, busy } from '../core.js';
import { show } from '../ui/layers.js';

const C = 339.3;
const G2 = { x: 0, y: 0, vx: 0, vy: 0, drag: null, docked: false };
let g2El, ringEl, hintEl, titleEl, warpEl, aboardEl;

export function dock2(on) {
  G2.docked = on;
  ringEl.classList.toggle('docked', on);
  hintEl.textContent = on ? 'Now press and hold to launch' : 'Drag the launch button into the circle';
}

// Phone fix: the "Board the ship" title sits at the top on a phone. Keep the floating button inside the band under the title,
// so it still floats but never covers the title. Returns [min, max] for G2.y (offset from the screen centre).
function phoneBand() {
  const vh = innerHeight, tb = titleEl.getBoundingClientRect().bottom, half = 52; // half of the 104px button
  const min = tb + 14 + half - vh / 2;                       // button top edge 14px under the title
  const max = Math.max(min + 40, 150 - half - 8); // the hint line sits 150px under the centre: stay above it
  return [min, max];
}

function g2Step(dt) {
  if (!G2.drag) {
    const vw = innerWidth, vh = innerHeight;
    let tx = 0, ty = 0;
    if (!G2.docked) {
      const rx = Math.min(vw * 0.34, 380), ry = Math.min(vh * 0.26, 240);
      tx = Math.cos(S.T * 0.42) * rx + Math.sin(S.T * 1.1) * 24;
      ty = Math.sin(S.T * 0.57) * ry + Math.cos(S.T * 0.9) * 18;
      if (PHONE()) {
        // squeeze the same wander into the band under the title
        const [lo, hi] = phoneBand(), span = ry + 18, k = (ty + span) / (2 * span);
        ty = lo + clamp(k, 0, 1) * (hi - lo);
        tx = clamp(tx, -(vw / 2 - 70), vw / 2 - 70);
      }
    }
    const k = G2.docked ? 16 : 2.2;
    G2.vx += (tx - G2.x) * k * dt; G2.vy += (ty - G2.y) * k * dt;
    const f = Math.exp(-(G2.docked ? 9 : 1.6) * dt);
    G2.vx *= f; G2.vy *= f; G2.x += G2.vx * dt; G2.y += G2.vy * dt;
    if (PHONE() && !G2.docked) G2.y = Math.max(G2.y, phoneBand()[0]); // never above the band, even with spring overshoot
  }
  ringEl.style.transform = `translate(${G2.x.toFixed(1)}px,${G2.y.toFixed(1)}px)`;
}

export function init() {
  g2El = $('#g2'); ringEl = $('#ring2'); hintEl = $('#g2hint'); titleEl = $('#g2 .gateTitle'); warpEl = $('#warp'); aboardEl = $('#aboardT');
  if (!g2El || !ringEl) return;
  const el = ringEl;
  el.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (G2.docked) { S.hold2 = true; try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* synthetic pointers */ } return; }
    G2.drag = { id: e.pointerId, ox: e.clientX - G2.x, oy: e.clientY - G2.y, lx: e.clientX, ly: e.clientY, t: performance.now() };
    try { el.setPointerCapture?.(e.pointerId); } catch (_) { /* synthetic pointers */ }
    el.classList.add('drag');
  });
  el.addEventListener('pointermove', (e) => {
    const d = G2.drag;
    if (!d) return;
    const now = performance.now(), k = 1000 / Math.max(8, now - d.t);
    G2.vx = (e.clientX - d.lx) * k; G2.vy = (e.clientY - d.ly) * k;
    d.lx = e.clientX; d.ly = e.clientY; d.t = now;
    G2.x = e.clientX - d.ox; G2.y = e.clientY - d.oy;
  });
  const up = () => {
    S.hold2 = false;
    if (!G2.drag) return;
    G2.drag = null; el.classList.remove('drag');
    if (Math.hypot(G2.x, G2.y) < Math.max(80, Math.min(innerWidth, innerHeight) * 0.12)) { dock2(true); G2.vx = G2.vy = 0; }
    else { G2.vx *= 0.3; G2.vy *= 0.3; }
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  el.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!G2.docked) dock2(true); else S.hold2 = true; } });
  el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') S.hold2 = false; });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
  busy.push(() => !!G2.drag, () => S.hold2);
  API.dock2 = dock2;
}

export function step(c, dt) {
  if (!g2El) return;
  if (S.g1 && !S.g2) {
    g2Step(dt);
    const ready = c > P.G2 - 0.08;
    S.gateH2 = clamp(S.gateH2 + (S.hold2 && ready && G2.docked ? dt / 1.2 : -dt / 0.4), 0, 1);
    $('#ring2 .fg').style.strokeDashoffset = C * (1 - S.gateH2);
    if (S.gateH2 >= 1) { S.g2 = true; S.hold2 = false; S.warpT = 0; S.tgt = Math.max(S.tgt, P.G2 + 0.6); }
  }
  // the gate layer, then the warp flash and the "Make it aboard" line
  const gq = S.g2 ? 0 : ss(P.G2 - 0.52, P.G2 - 0.08, c);
  show(g2El, gq);
  g2El.style.transform = RM || gq > 0.999 || gq < 0.001 ? '' : `translateY(${((1 - gq) * (1 - gq) * 6).toFixed(2)}vh) scale(${(0.96 + gq * 0.04).toFixed(4)})`;
  if (S.g2 && S.warpT >= 0) {
    S.warpT += dt;
    warpEl.style.opacity = S.warpT < 2.4 ? Math.sin(S.warpT / 2.4 * Math.PI) : 0;
    aboardEl.style.opacity = ss(0.1, 0.6, S.warpT) * (1 - ss(2.1, 2.8, S.warpT));
    aboardEl.style.transform = `translate(-50%,-50%) scale(${(0.9 + ss(0, 2.8, S.warpT) * 0.25).toFixed(3)})`;
  }
}

export function reset() {
  dock2(false);
  G2.x = G2.y = G2.vx = G2.vy = 0; G2.drag = null;
  S.gateH2 = 0; S.hold2 = false; S.g2 = false; S.warpT = -1;
  if (ringEl) { ringEl.classList.remove('drag'); $('#ring2 .fg').style.strokeDashoffset = C; }
  if (warpEl) warpEl.style.opacity = 0;
  if (aboardEl) aboardEl.style.opacity = 0;
}
