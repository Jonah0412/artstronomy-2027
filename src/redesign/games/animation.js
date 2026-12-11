// Animation: "Animate Hoshi" (draw a motion path). Port of test page v12 lines 1760-1788.
// Draw a loop around the planet, Hoshi flies along it. Easing, onion skin, trail, 12 fps and a scrub bar.
import { clamp, lerp, $, asset } from '../core.js';
import { fitCanvas, loop } from '../lib/game-utils.js';

export default function start(body, done) {
  body.innerHTML = `<canvas class="gc"></canvas><p class="ghint">Draw a loop around the planet. Hoshi flies along it.</p><div class="atray"><div class="r"><span class="lab">EASING</span>${['Linear', 'Ease in-out', 'Bounce'].map((l, i) => `<button class="chip${i === 1 ? ' sel' : ''}" data-e="${i}">${l}</button>`).join('')}<span class="lab" style="margin-left:6px">SHOW</span><button class="chip sel" data-o="onion">Onion skin</button><button class="chip sel" data-o="trail">Trail</button><button class="chip" data-o="twos">12 fps</button></div><div class="r"><input type="range" id="scrub" min="0" max="1000" value="0" aria-label="Scrub the timeline"><span class="fr" id="afr">frame 0 / 31</span></div></div>`;
  const c = body.querySelector('canvas');
  let [W, H, x] = fitCanvas(c);
  const img = new Image(); img.src = asset('hoshi-delighted.webp');
  let raw = [], pts = [], len = [], L = 0, dr = false, t = -1, fin = false, scrub = false, ease = 1, opt = { onion: true, trail: true, twos: false }, hist = [], hold = 0;
  const sc = body.querySelector('#scrub'), DUR = 2.6, FR = 31;
  const E = [u => u, u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2, u => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) return n * (u -= 1.5 / d) * u + .75; if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + .9375; return n * (u -= 2.625 / d) * u + .984375; }];
  body.querySelectorAll('[data-e]').forEach((b) => b.onclick = () => { ease = +b.dataset.e; body.querySelectorAll('[data-e]').forEach((o) => o.classList.toggle('sel', o === b)); });
  body.querySelectorAll('[data-o]').forEach((b) => b.onclick = () => { opt[b.dataset.o] = !opt[b.dataset.o]; b.classList.toggle('sel', opt[b.dataset.o]); });
  sc.oninput = () => { scrub = true; t = sc.value / 1000 * DUR; };
  sc.onchange = () => { scrub = false; };
  const chaikin = (a) => { let p = a; for (let k = 0; k < 2; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const [x0, y0] = p[i], [x1, y1] = p[i + 1]; q.push([x0 * .75 + x1 * .25, y0 * .75 + y1 * .25], [x0 * .25 + x1 * .75, y0 * .25 + y1 * .75]); } q.push(p[p.length - 1]); p = q; } return p; };
  const build = () => { pts = chaikin(raw); len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); L = len[len.length - 1]; };
  const at = (d) => { let lo = 0, hi = len.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (len[m] < d) lo = m; else hi = m; } const r = (d - len[lo]) / ((len[hi] - len[lo]) || 1); return [lerp(pts[lo][0], pts[hi][0], r), lerp(pts[lo][1], pts[hi][1], r)]; };
  const posT = (tt) => { let u = clamp(tt / DUR, 0, 1); if (opt.twos) u = Math.round(u * FR) / FR; return at(E[ease](u) * L); };
  const onDown = (e) => { const r = c.getBoundingClientRect(); dr = true; t = -1; hist = []; raw = [[e.clientX - r.left, e.clientY - r.top]]; pts = raw; c.setPointerCapture(e.pointerId); };
  const onMove = (e) => { if (!dr) return; const r = c.getBoundingClientRect(); const p = [e.clientX - r.left, e.clientY - r.top], q = raw[raw.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 3) { raw.push(p); pts = raw; } };
  const onUp = () => { dr = false; if (raw.length > 12) { build(); t = 0; hist = []; } };
  c.addEventListener('pointerdown', onDown);
  c.addEventListener('pointermove', onMove);
  c.addEventListener('pointerup', onUp);
  const hoshi = (p, q, alpha, tint) => {
    const Sz = Math.min(W, H) * .13, sp = Math.hypot(p[0] - q[0], p[1] - q[1]), st = clamp(1 + sp * .03, 1, 1.55);
    x.save(); x.globalAlpha = alpha; x.translate(p[0], p[1]); x.rotate(Math.atan2(p[1] - q[1], p[0] - q[0]) * .25); x.scale(st, 1 / st);
    if (tint) x.filter = tint;
    x.drawImage(img, -Sz / 2, -Sz * .66, Sz, Sz * 1.33); x.restore();
  };
  const stopLoop = loop((dt) => {
    x.clearRect(0, 0, W, H);
    const cx = W / 2, cy = H * .4, R = Math.min(W, H) * .17;
    const g = x.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    g.addColorStop(0, '#d8ccff'); g.addColorStop(.35, '#8b6cf0'); g.addColorStop(1, '#2e1f6b');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill();
    if (pts.length > 1) { x.strokeStyle = dr ? '#fff6c8' : 'rgba(255,254,246,.28)'; x.lineWidth = dr ? 3 : 2; x.lineCap = x.lineJoin = 'round'; x.setLineDash(dr ? [] : [5, 7]); x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.stroke(); x.setLineDash([]); }
    if (t < 0 || dr || !L || !img.complete) return;
    if (!scrub) { if (t >= DUR) { hold += dt; if (hold > .6) { hold = 0; t = 0; hist = []; } } else t = Math.min(DUR, t + dt); sc.value = t / DUR * 1000; }
    // spacing chart: one dot per frame shows how easing bunches frames at the ends
    for (let f = 0; f <= FR; f++) { const p = at(E[ease](f / FR) * L); x.fillStyle = f % 6 ? 'rgba(255,254,246,.35)' : '#ffd400'; x.beginPath(); x.arc(p[0], p[1], f % 6 ? 2 : 3.2, 0, 6.283); x.fill(); }
    const p = posT(t), q = posT(Math.max(0, t - 1 / 24));
    if (opt.trail) { hist.push(p); if (hist.length > 40) hist.shift(); for (let i = 1; i < hist.length; i++) { x.strokeStyle = `rgba(255,212,0,${i / hist.length * .8})`; x.lineWidth = 1 + i / hist.length * 7; x.beginPath(); x.moveTo(hist[i - 1][0], hist[i - 1][1]); x.lineTo(hist[i][0], hist[i][1]); x.stroke(); } }
    if (opt.onion) {
      for (let k = 3; k >= 1; k--) { const d = k * 3 / FR * DUR, a = posT(t - d), b = posT(t - d - 1 / 24); hoshi(a, b, .12 + .06 * (3 - k), 'sepia(1) saturate(4) hue-rotate(300deg)'); }
      for (let k = 1; k <= 2; k++) { const a = posT(t + k * 3 / FR * DUR), b = posT(t + k * 3 / FR * DUR - 1 / 24); if (t + k * 3 / FR * DUR <= DUR) hoshi(a, b, .14, 'sepia(1) saturate(4) hue-rotate(120deg)'); }
    }
    hoshi(p, q, 1, null);
    const fr = Math.round(clamp(t / DUR, 0, 1) * FR); $('#afr').textContent = `frame ${fr} / ${FR}`;
    if (t >= DUR && !fin) { fin = true; done(); }
  });
  return () => {
    stopLoop();
    c.removeEventListener('pointerdown', onDown);
    c.removeEventListener('pointermove', onMove);
    c.removeEventListener('pointerup', onUp);
  };
}
