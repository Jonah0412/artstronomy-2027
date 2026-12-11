// Hand tracking (index 5): "Catch the falling stars". Port of test page v12 lines 1806-1818.
// The real site tracks a pinch in front of the camera (hand/radio.js). Here the mouse or finger aims and presses instead,
// so the game also works without a camera. Catch five stars to finish.
import { $ } from '../core.js';
import { fitCanvas, loop, SHAPES } from '../lib/game-utils.js';

export default function start(body, done) {
  body.innerHTML = `<canvas class="gc" style="cursor:none"></canvas><p class="ghint">Press to catch a star · <span id="hc">0</span> / 5</p>`;
  const c = body.querySelector('canvas');
  let [W, H, x] = fitCanvas(c);
  let hx = W / 2, hy = H * .7, pinch = 0, fs = [], caught = 0, fin = false, spawn = 0, sparks = [];
  const onMove = (e) => { const r = c.getBoundingClientRect(); hx = e.clientX - r.left; hy = e.clientY - r.top; };
  const onDown = (e) => {
    const r = c.getBoundingClientRect(); hx = e.clientX - r.left; hy = e.clientY - r.top; pinch = 1;
    fs.forEach((s) => {
      if (!s.c && Math.hypot(s.x - hx, s.y - hy) < Math.max(48, W * .06)) {
        s.c = 1; caught++; $('#hc').textContent = Math.min(caught, 5);
        for (let k = 0; k < 14; k++) sparks.push({ x: s.x, y: s.y, vx: Math.cos(k) * 120, vy: Math.sin(k) * 120, l: 1 });
      }
    });
    if (caught >= 5 && !fin) { fin = true; done(); }
  };
  const onUp = () => { pinch = 0; };
  c.addEventListener('pointermove', onMove);
  c.addEventListener('pointerdown', onDown);
  c.addEventListener('pointerup', onUp);
  const J = [[0, 0], [-14, -18], [-20, -36], [-5, -22], [-5, -48], [3, -22], [4, -52], [11, -20], [14, -44], [16, -14], [24, -30]];
  const stopLoop = loop((dt) => {
    spawn -= dt;
    if (spawn < 0) { spawn = .7; fs.push({ x: W * (.1 + Math.random() * .8), y: -20, v: 60 + Math.random() * 60, c: 0 }); }
    x.clearRect(0, 0, W, H);
    fs.forEach((s) => {
      s.y += s.v * dt; if (s.c) return;
      x.save(); x.translate(s.x, s.y); x.fillStyle = '#ffd400'; x.shadowColor = '#ffd400'; x.shadowBlur = 18; SHAPES.star(x, 12); x.fill(); x.restore();
    });
    fs = fs.filter((s) => s.y < H + 30 && !s.c);
    sparks.forEach((p) => { p.x += p.vx * dt; p.y += p.vy * dt; p.l -= dt * 1.6; x.fillStyle = `rgba(255,246,200,${Math.max(0, p.l)})`; x.fillRect(p.x, p.y, 3, 3); });
    sparks = sparks.filter((p) => p.l > 0);
    const s = 1.4 - pinch * .25;
    x.strokeStyle = '#ff8fc7'; x.lineWidth = 2; x.fillStyle = '#fffef6';
    const P_ = J.map(([a, b]) => [hx + a * s, hy + b * s * (1 - pinch * .35)]);
    [[0, 1], [1, 2], [0, 3], [3, 4], [0, 5], [5, 6], [0, 7], [7, 8], [0, 9], [9, 10]].forEach(([a, b]) => { x.beginPath(); x.moveTo(...P_[a]); x.lineTo(...P_[b]); x.stroke(); });
    P_.forEach((p) => { x.beginPath(); x.arc(p[0], p[1], 3, 0, 6.283); x.fill(); });
  });
  return () => {
    stopLoop();
    c.removeEventListener('pointermove', onMove);
    c.removeEventListener('pointerdown', onDown);
    c.removeEventListener('pointerup', onUp);
  };
}
