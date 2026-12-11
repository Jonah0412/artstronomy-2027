// Loader and opening star. Count 0 to 99 while loading, then the visitor traces the dotted star from the glowing tip.
// Ported from test page v12 lines 1122-1148. A half trace or a wobbly trace is refused with a message that says why.
import { S, API, RM, $, $$, clamp, lerp } from '../core.js';

// the star polygon in the loader's 220 x 220 coordinate box: 10 points, tip first, outer radius 96, inner radius 38
const SP = [];
for (let i = 0; i < 10; i++) { const r = i % 2 ? 38 : 96, a = -Math.PI / 2 + i * Math.PI / 5; SP.push([Math.cos(a) * r, Math.sin(a) * r]); }

let loadDone = false, hintOn = true, gHit = new Set(), pts = [], drawing = false;
let ink, ix, dpr = 1;

// screen point -> star box point
const gV = (q) => { const r = $('#guide').getBoundingClientRect(); return [(q[0] - r.left) / r.width * 220 - 110, (q[1] - r.top) / r.height * 220 - 110]; };
// distance from a star box point to the nearest edge of the star
const gD = (v) => {
  let m = 1e9;
  for (let i = 0; i < 10; i++) {
    const a = SP[i], b = SP[(i + 1) % 10], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / (dx * dx + dy * dy)));
    m = Math.min(m, Math.hypot(v[0] - a[0] - t * dx, v[1] - a[1] - t * dy));
  }
  return m;
};
const gMark = () => $$('#gPts circle').forEach((c, i) => c.classList.toggle('hit', gHit.has(i)));
const ready = () => $('#drawWrap').classList.contains('on');

function sizeInk() {
  dpr = Math.min(devicePixelRatio, 2);
  ink.width = innerWidth * dpr; ink.height = innerHeight * dpr;
  ix.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// the small glowing dot that runs round the star to show where to go
function hintLoop() {
  const h = $('#gHint'), star = [...SP, SP[0]], t0 = performance.now();
  if (!h) return;
  h.style.display = '';
  (function f(t) {
    if (!hintOn || loadDone) { h.style.display = 'none'; return; }
    const k = (Math.max(0, t - t0) % 3600) / 1600; // rAF time can be a hair before t0
    if (k <= 1) {
      const L = k * 10, i = Math.floor(L) % 10, fr = L - Math.floor(L), a = star[i], b = star[i + 1];
      h.setAttribute('cx', lerp(a[0], b[0], fr)); h.setAttribute('cy', lerp(a[1], b[1], fr)); h.style.opacity = 1;
    } else h.style.opacity = 0;
    requestAnimationFrame(f);
  })(t0);
}

function count() {
  const el = $('#count'), t0 = performance.now(), D = RM ? 400 : 2600;
  (function f(t) {
    const k = clamp((t - t0) / D, 0, 1), e = 1 - Math.pow(1 - k, 3);
    if (!el) return;
    el.textContent = Math.round(e * 99);
    if (k < 1) requestAnimationFrame(f); else { $('#drawWrap')?.classList.add('on'); hintLoop(); }
  })(t0);
}

function starDone() {
  if (loadDone) return;
  loadDone = true; hintOn = false;
  ix.clearRect(0, 0, innerWidth, innerHeight);
  const g = $('#gGold');
  if (!g) return;
  g.setAttribute('points', [...SP, SP[0]].map((p) => p.join(',')).join(' '));
  const L = g.getTotalLength ? g.getTotalLength() : 900;
  g.style.strokeDasharray = L;
  g.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: RM ? 10 : 600, fill: 'forwards', easing: 'ease-out' });
  setTimeout(() => { API.award?.('star'); }, 650);
  setTimeout(() => {
    const ld = $('#loader');
    if (ld) { ld.style.opacity = 0; ld.style.pointerEvents = 'none'; }
    $('#hud').classList.add('on'); $('#dock').classList.add('on');
    S.started = true; S.lastInput = 0;
    setTimeout(() => ld?.remove(), 900);
  }, RM ? 700 : 1900);
}

function refuse(msg) {
  ix.clearRect(0, 0, innerWidth, innerHeight);
  const t = $('#tryAgain'); t.textContent = msg; t.style.opacity = 1;
  gHit = new Set(); gMark(); hintOn = true; hintLoop();
}

export function init() {
  const loader = $('#loader');
  if (!loader) return;
  $('#gStar').setAttribute('points', SP.map((p) => p.join(',')).join(' '));
  $('#gPts').innerHTML = SP.map((p, i) => `<circle class="${i ? '' : 's0'}" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="${i % 2 ? 3.5 : 5}"/>`).join('');
  ink = $('#ink'); ix = ink.getContext('2d');
  sizeInk(); addEventListener('resize', sizeInk);

  ink.addEventListener('pointerdown', (e) => {
    if (!ready() || loadDone) return;
    drawing = true; hintOn = false; pts = [[e.clientX, e.clientY]]; gHit = new Set(); gMark();
    try { ink.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers cannot be captured */ }
    $('#tryAgain').style.opacity = 0;
  });
  ink.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    const q = [e.clientX, e.clientY], v = gV(q);
    q.d = gD(v); pts.push(q);
    SP.forEach((s, i) => { if (Math.hypot(v[0] - s[0], v[1] - s[1]) < 22) gHit.add(i); });
    gMark();
    ix.clearRect(0, 0, innerWidth, innerHeight);
    ix.lineWidth = 4; ix.lineCap = ix.lineJoin = 'round'; ix.shadowBlur = 14;
    for (let i = 1; i < pts.length; i++) {
      const off = (pts[i].d || 0) > 15;
      ix.strokeStyle = off ? '#ff6b5b' : '#fff6c8'; ix.shadowColor = off ? '#ff6b5b' : '#ffd400';
      ix.beginPath(); ix.moveTo(pts[i - 1][0], pts[i - 1][1]); ix.lineTo(pts[i][0], pts[i][1]); ix.stroke();
    }
  });
  ink.addEventListener('pointerup', () => {
    if (!drawing) return;
    drawing = false;
    let len = 0;
    for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const gs = $('#guide').getBoundingClientRect().width * 0.8;
    const ds = pts.filter((q) => q.d != null).map((q) => q.d), avg = ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : 99;
    if (gHit.size >= 8 && avg < 13 && len > gs * 1.6) starDone();
    else refuse(gHit.size < 8 ? `Nearly. Go all the way round: ${gHit.size} of 10 points touched.` : 'Nearly. Stay closer to the dotted line.');
  });
  ink.addEventListener('pointercancel', () => { drawing = false; pts = []; });

  $('#skip').addEventListener('click', () => { if (ready()) starDone(); });
  addEventListener('keydown', (e) => { if (e.key === 'Enter' && !loadDone && ready()) starDone(); });

  count();
}

export function reset() {
  // Back to start does not replay the loader: the opening star stays drawn.
}
