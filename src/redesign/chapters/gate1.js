// Gate 1, "Stars are born": step 1 drag four loose rocks into the circle, step 2 press and hold the gold button for about 3 seconds.
// Ported from test page v12 lines 1150-1178, 1193-1195, 1199 and 1843-1844.
// The 3D rocks that fly in, fuse and explode are drawn by scene/gl.js from S.gateH1, S.gExp and S.burstT: this module only sets those fields.
import { S, P, GL, API, RM, $, clamp, ss, busy } from '../core.js';
import { show } from '../ui/layers.js';

const C = 339.3; // circumference of the ring (r = 54)
const RK = { n: 4, inn: 0, ok: false, said: 0, drag: false, el: [], st: [] };
let g1El, bornEl, ringEl;

// press and hold on the gold button (pointer or Space / Enter)
function bindRing(el, set) {
  const dn = (e) => { e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers */ } set(true); };
  const up = () => set(false);
  el.addEventListener('pointerdown', dn);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('lostpointercapture', up);
  el.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); set(true); } });
  el.addEventListener('keyup', (e) => { if (e.key === ' ' || e.key === 'Enter') set(false); });
  el.addEventListener('contextmenu', (e) => e.preventDefault());
}

const rkCtr = () => { const r = ringEl.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width / 2 || 80]; };
const rkPos = (i) => { const s = RK.st[i]; RK.el[i].style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px)`; };

// place the rocks: docked ones sit on the ring edge (never over the button), loose ones float around the ring
function rkLay(fresh) {
  const W = innerWidth, H = innerHeight, [cx, cy, rr] = rkCtr(), ph = W <= 640, base = Math.random() * 6.283;
  RK.st.forEach((s, i) => {
    if (s.in) {
      const a = [3.67, 4.32, 5.11, 5.76][i % 4], d = rr * 0.98;
      s.x = cx + Math.cos(a) * d; s.y = cy + Math.sin(a) * d; rkPos(i); return;
    }
    if (!fresh && s.moved) return;
    const a = base + i * 1.5708 + (Math.random() - 0.5) * 0.8;
    const rx = Math.max(rr + 64, Math.min(W * 0.38, 380)), ry = Math.max(rr + 80, Math.min(H * 0.3, 300));
    s.x = clamp(cx + Math.cos(a) * rx, 44, W - 44);
    s.y = clamp(cy + Math.sin(a) * ry, ph ? 200 : 150, H - (ph ? 150 : 120));
    rkPos(i);
  });
}

function rkStep() {
  const t = $('#g1stepT'), n = $('#g1cnt'), b = $('#g1step b');
  if (!RK.ok) {
    b.textContent = 'Step 1 of 2';
    t.textContent = `Drag the ${RK.n} rocks into the circle`;
    n.textContent = `${RK.inn} / ${RK.n}`; n.style.display = '';
  } else {
    b.textContent = 'Step 2 of 2';
    t.textContent = RK.said ? 'Keep holding, the rocks are sticking together' : 'Press and hold the gold button for a long time';
    n.style.display = 'none';
  }
}

function rkDock(i) {
  const s = RK.st[i];
  if (s.in) return;
  s.in = true; s.moved = true; RK.inn++;
  const b = RK.el[i]; b.classList.add('in'); b.tabIndex = -1;
  rkLay(false); S.lastInput = performance.now();
  if (RK.inn >= RK.n) {
    RK.ok = true; g1El.classList.add('ready');
    ringEl.setAttribute('aria-label', 'Press and hold this button until the rocks stick together and explode');
  }
  rkStep();
}

function rkReset() {
  RK.inn = 0; RK.ok = false; RK.said = 0; RK.drag = false;
  g1El.classList.remove('ready');
  RK.st.forEach((s, i) => { s.in = false; s.moved = false; s.d = null; RK.el[i].classList.remove('in', 'drag', 'near'); RK.el[i].tabIndex = 0; });
  ringEl.setAttribute('aria-label', 'Drag the rocks into this circle first');
  rkLay(true); rkStep();
}

function flash() {
  $('#flash').animate([{ opacity: 0 }, { opacity: 0.85, offset: 0.15 }, { opacity: 0 }], { duration: RM ? 200 : 900 });
}

export function init() {
  g1El = $('#g1'); bornEl = $('#born'); ringEl = $('#ring1');
  if (!g1El || !ringEl) return;
  bindRing(ringEl, (v) => { S.hold1 = v; });

  const box = $('#rk');
  for (let i = 0; i < RK.n; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'rkB';
    b.setAttribute('aria-label', `Rock ${i + 1}. Drag it into the circle, or press Enter to send it there`);
    b.innerHTML = `<i class="r${i}"></i>`;
    box.appendChild(b); RK.el.push(b); RK.st.push({ x: 0, y: 0, in: false, moved: false, d: null });
  }
  RK.el.forEach((b, i) => {
    const s = RK.st[i];
    b.addEventListener('pointerdown', (e) => {
      if (s.in || S.g1 || +g1El.style.opacity < 0.5) return;
      e.preventDefault(); e.stopPropagation();
      s.d = { id: e.pointerId, ox: e.clientX - s.x, oy: e.clientY - s.y, sx: e.clientX, sy: e.clientY };
      RK.drag = true;
      try { b.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers */ }
      b.classList.add('drag'); S.lastInput = performance.now();
    });
    b.addEventListener('pointermove', (e) => {
      const d = s.d;
      if (!d || d.id !== e.pointerId) return;
      s.x = e.clientX - d.ox; s.y = e.clientY - d.oy;
      if (Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 8) s.moved = true;
      rkPos(i);
      const [cx, cy, rr] = rkCtr();
      b.classList.toggle('near', Math.hypot(s.x - cx, s.y - cy) < rr * 1.1);
      S.lastInput = performance.now();
    });
    const up = (e) => {
      const d = s.d;
      if (!d) return;
      s.d = null; RK.drag = RK.st.some((q) => q.d); b.classList.remove('drag', 'near');
      const [cx, cy, rr] = rkCtr(), tap = Math.hypot(e.clientX - d.sx, e.clientY - d.sy) < 8;
      if (tap || Math.hypot(s.x - cx, s.y - cy) < rr * 1.1) rkDock(i);
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', () => { s.d = null; RK.drag = RK.st.some((q) => q.d); b.classList.remove('drag', 'near'); });
    b.addEventListener('lostpointercapture', up);
    b.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); rkDock(i); } });
  });
  addEventListener('resize', () => rkLay(false));
  busy.push(() => RK.drag, () => S.hold1);
  API.rkReset = rkReset;
  requestAnimationFrame(() => rkReset());
}

export function step(c, dt) {
  if (!g1El) return;
  if (!S.g1) {
    // the hold only counts once all rocks are in and the visitor has scrolled to the gate
    const ready = c > P.G1 - 0.08 && RK.ok;
    S.gateH1 = clamp(S.gateH1 + (S.hold1 && ready ? dt / (GL.R ? 3.2 : 0.8) : -dt / (GL.R ? 4 : 0.6)), 0, 1);
    $('#ring1 .fg').style.strokeDashoffset = C * (1 - S.gateH1);
    ringEl.classList.toggle('held', S.hold1 && ready);
    if (S.hold1 && ready && !RK.said) { RK.said = 1; rkStep(); }
    if (S.gateH1 >= 1) {
      S.g1 = true; S.hold1 = false; S.h1End = performance.now(); S.burstT = 0; S.gExp = 0;
      flash(); API.award?.('gate');
      S.tgt = Math.max(S.tgt, P.BORN + 0.15);
    }
  }
  show(g1El, S.g1 ? 0 : ss(P.G1 - 0.38, P.G1 - 0.05, c));
  g1El.style.setProperty('--h', S.gateH1.toFixed(3));
  show(bornEl, ss(P.BORN - 0.05, P.BORN + 0.2, c) * (1 - ss(P.MAP - 0.5, P.MAP - 0.2, c)) * (S.g1 ? 1 : 0));
  S.bornVis = +bornEl.style.opacity || 0;
}

export function reset() {
  S.g1 = false; S.gateH1 = 0; S.hold1 = false; S.burstT = -1; S.gExp = -1; S.h1End = 0;
  if (g1El) { $('#ring1 .fg').style.strokeDashoffset = C; rkReset(); }
}
