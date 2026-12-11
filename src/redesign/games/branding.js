// Branding: "Stamp the planet". Port of test page v12 lines 1655-1674. Press on the planet three times to finish.
import { clamp, RM, $, asset } from '../core.js';
import { stImg } from '../data/stickers.js';
import { fitCanvas, loop, SHAPES } from '../lib/game-utils.js';

export default function start(body, done) {
  const SH = ['star', 'sparkle', 'heart', 'circle', 'ring', 'moon', 'tri', 'diamond'];
  const HO = ['hoshi-happy', 'hoshi-delighted', 'hoshi-shy', 'hoshi-surprised'];
  const ST = [1, 5, 8, 9, 11, 13];
  const COLS = ['#fffef6', '#ff6b5b', '#0d1424', '#56c6b5', '#8b6cf0'];
  const imgs = {};
  const load = (src) => { if (!imgs[src]) { const im = new Image(); im.src = src; imgs[src] = im; } return imgs[src]; };
  const items = [
    ...SH.map((k) => ({ t: 'shape', k })),
    { sep: 1, lab: 'HOSHI' },
    ...HO.map((k) => ({ t: 'img', src: asset(`${k}.webp`) })),
    { sep: 1, lab: 'STICKERS' },
    ...ST.map((n) => ({ t: 'img', src: stImg(n) })),
    { t: 'img', src: asset('wordmark.svg'), wide: 1 },
  ];
  body.innerHTML = `<canvas class="gc"></canvas><p class="ghint">Pick a stamp or sticker, then press on the planet</p><span class="bcount" id="bct">0 / 3</span><div class="btray"><div class="row cols">${COLS.map((c, i) => `<button data-c="${c}" class="${i ? '' : 'sel'}" aria-label="Colour"><span class="sw" style="background:${c}"></span></button>`).join('')}</div><div class="row items">${items.map((it, i) => it.sep ? `<span class="sep"></span><span class="lab">${it.lab}</span>` : `<button data-n="${i}" class="${i ? '' : 'sel'}" aria-label="${it.t === 'shape' ? it.k : 'sticker'}">${it.t === 'shape' ? '<canvas width="60" height="60"></canvas>' : `<img src="${it.src}" alt="">`}</button>`).join('')}</div></div>`;
  body.querySelectorAll('.items canvas').forEach((cv) => { const k = items[+cv.parentElement.dataset.n].k, x2 = cv.getContext('2d'); x2.translate(30, 30); x2.fillStyle = '#fffef6'; SHAPES[k](x2, 22); x2.fill('evenodd'); });
  const c = body.querySelector('canvas.gc');
  let [W, H, x] = fitCanvas(c);
  let cur = items[0], col = COLS[0], rot = 0, stamps = [], sq = 0, fin = false;
  body.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => { cur = items[+b.dataset.n]; body.querySelectorAll('[data-n]').forEach((o) => o.classList.toggle('sel', o === b)); body.querySelector('.cols').style.opacity = cur.t === 'shape' ? 1 : .35; });
  body.querySelectorAll('[data-c]').forEach((b) => b.onclick = () => { col = b.dataset.c; body.querySelectorAll('[data-c]').forEach((o) => o.classList.toggle('sel', o === b)); });
  const geo = () => { const cx = W / 2, cy = H * .42, R = Math.min(W, H * .8) * .28; return [cx, cy, R]; };
  const onDown = (e) => {
    const r = c.getBoundingClientRect(), px = e.clientX - r.left, py = e.clientY - r.top, [cx, cy, R] = geo();
    const dx = px - cx, dy = py - cy; if (dx * dx + dy * dy > R * R) return;
    const lat = Math.asin(clamp(dy / R, -1, 1)), lon = Math.asin(clamp(dx / (R * Math.cos(lat)), -1, 1)) - rot;
    stamps.push({ lat, lon, it: cur, col, spin: (Math.random() - .5) * .6, img: cur.t === 'img' ? load(cur.src) : null });
    sq = 1;
    $('#bct').textContent = `${Math.min(stamps.length, 3)} / 3`;
    if (stamps.length >= 3 && !fin) { fin = true; done(); }
  };
  c.addEventListener('pointerdown', onDown);
  const stopLoop = loop((dt) => {
    rot += dt * (RM ? 0 : .4); sq = Math.max(0, sq - dt * 4);
    const [cx, cy, R0] = geo(), R = R0 * (1 - sq * .06);
    x.clearRect(0, 0, W, H);
    const g = x.createRadialGradient(cx - R * .35, cy - R * .4, R * .1, cx, cy, R);
    g.addColorStop(0, '#fff3a6'); g.addColorStop(.35, '#ffd400'); g.addColorStop(1, '#8a6d00');
    x.fillStyle = g; x.shadowColor = 'rgba(255,212,0,.5)'; x.shadowBlur = 60; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill(); x.shadowBlur = 0;
    x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.clip(); x.strokeStyle = 'rgba(0,0,0,.08)'; x.lineWidth = R * .08;
    for (let k = -2; k <= 2; k++) { x.beginPath(); x.ellipse(cx, cy + k * R * .36, R, R * .1, 0, 0, 6.283); x.stroke(); }
    stamps.forEach((s) => {
      const a = s.lon + rot, z = Math.cos(a) * Math.cos(s.lat); if (z <= 0) return;
      const sx = cx + R * Math.sin(a) * Math.cos(s.lat), sy = cy + R * Math.sin(s.lat);
      x.save(); x.translate(sx, sy); x.scale(Math.max(.05, Math.cos(a)), Math.cos(s.lat)); x.rotate(s.spin); x.globalAlpha = .95;
      if (s.img) { if (s.img.complete && s.img.naturalWidth) { const w = R * (s.it.wide ? .7 : .4), h = w * s.img.naturalHeight / s.img.naturalWidth; x.drawImage(s.img, -w / 2, -h / 2, w, h); } }
      else { x.fillStyle = s.col; SHAPES[s.it.k](x, R * .15); x.fill('evenodd'); }
      x.restore();
    });
    x.restore();
    const sh = x.createRadialGradient(cx + R * .5, cy + R * .5, R * .2, cx, cy, R * 1.05);
    sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.28)');
    x.fillStyle = sh; x.beginPath(); x.arc(cx, cy, R, 0, 6.283); x.fill();
  });
  return () => { stopLoop(); c.removeEventListener('pointerdown', onDown); };
}
