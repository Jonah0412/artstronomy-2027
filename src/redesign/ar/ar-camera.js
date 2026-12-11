// ARTStronomy 2026 redesign: AR camera. Ported from the v12 test page (lines 1353-1386).
// Finds the printed Hoshi stickers in the live camera or in a photo by comparing small image fingerprints
// (16 x 16 colour vectors, four turns) with the 16 sticker images. The algorithm and its thresholds are the test page's.
import { S, API, $, RM } from '../core.js';
import { STK, MYST, stImg } from '../data/stickers.js';

const AR_S = 16;                 // fingerprint size
const SCORE_MIN = 0.55;          // a match must score above this ...
const GAP_MIN = 0.05;            // ... and beat the runner-up by this much
const SCAN_MS = 350;             // live scan interval
const SEEN_TWICE = 2;            // the same sticker in this many scans in a row
const COOLDOWN = -6;             // after a find, skip a few scans

let stream = null, timer = 0, desc = null, descP = null, busy = false, last = -1, hits = 0;
let openId = 0;                  // bumped on every open and stop, so a late getUserMedia answer can be dropped
let photoUrl = '', opener = null, wired = false;
const local = new Set();         // stickers found here, used when the HUD does not share its set (API.stickers)

/* ---------- which stickers the visitor has ---------- */
// The HUD owns the real set. It may offer API.stickers() (a Set of numbers 1..16); otherwise this module keeps its own.
const owned = () => { const s = API.stickers?.(); return s instanceof Set ? s : local; };
const has = (n) => owned().has(n) || local.has(n);
const regN = () => { const all = new Set([...owned(), ...local]); return [...all].filter((n) => n !== MYST).length; };

/* ---------- fingerprints ---------- */
function arVec(src, sx, sy, sw, sh, rot) {
  const c = arVec.c || (arVec.c = document.createElement('canvas')), m = arVec.m || (arVec.m = document.createElement('canvas'));
  m.width = 64; m.height = 64;
  const mx = m.getContext('2d', { willReadFrequently: true });
  mx.imageSmoothingQuality = 'high'; mx.save(); mx.translate(32, 32); mx.rotate((rot || 0) * Math.PI / 2);
  mx.drawImage(src, sx, sy, sw, sh, -32, -32, 64, 64); mx.restore();
  c.width = c.height = AR_S;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.imageSmoothingQuality = 'high'; x.drawImage(m, 0, 0, AR_S, AR_S);
  const d = x.getImageData(0, 0, AR_S, AR_S).data, v = new Float32Array(AR_S * AR_S * 3);
  let k = 0, sum = 0;
  for (let i = 0; i < d.length; i += 4) { v[k++] = d[i]; v[k++] = d[i + 1]; v[k++] = d[i + 2]; }
  for (const a of v) sum += a;
  const mean = sum / v.length;
  let n = 0;
  for (let i = 0; i < v.length; i++) { v[i] -= mean; n += v[i] * v[i]; }
  n = Math.sqrt(n) || 1;
  for (let i = 0; i < v.length; i++) v[i] /= n;
  return v;
}

// fingerprints of the 16 sticker images (cropped to the sticker, on white)
function arLoad() {
  if (desc) return Promise.resolve(desc);
  if (descP) return descP;
  descP = Promise.all(STK.map((t, i) => new Promise((ok) => {
    const im = new Image();
    im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
      for (let y = 0; y < c.height; y += 2) for (let q = 0; q < c.width; q += 2) if (d[(y * c.width + q) * 4 + 3] > 20) { if (q < x0) x0 = q; if (q > x1) x1 = q; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      const w = c.width, h = c.height, o = document.createElement('canvas'); o.width = w; o.height = h;
      const ox = o.getContext('2d'); ox.fillStyle = '#fff'; ox.fillRect(0, 0, w, h); ox.drawImage(im, 0, 0);
      ok(arVec(o, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0));
    };
    im.onerror = () => ok(null);
    im.src = stImg(i + 1);
  }))).then((v) => { desc = v; return v; });
  return descP;
}

// find the sticker: crop the middle, cut away the plain background around it, even out the light,
// then compare with all 16 stickers in four turns
function arMatch(src, W, H) {
  const c = arMatch.c || (arMatch.c = document.createElement('canvas')), best = new Array(STK.length).fill(-1);
  for (const f of [0.9, 0.7]) {
    const cw = W * f, ch = H * f, sc = Math.min(1, 200 / Math.max(cw, ch)), w = Math.max(8, Math.round(cw * sc)), h = Math.max(8, Math.round(ch * sc));
    c.width = w; c.height = h;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(src, (W - cw) / 2, (H - ch) / 2, cw, ch, 0, 0, w, h);
    const im = x.getImageData(0, 0, w, h), d = im.data;
    const med = [0, 1, 2].map((ch2) => {
      const a = [];
      for (let i = 0; i < w; i++) { a.push(d[i * 4 + ch2], d[((h - 1) * w + i) * 4 + ch2]); }
      for (let j = 0; j < h; j++) { a.push(d[(j * w) * 4 + ch2], d[(j * w + w - 1) * 4 + ch2]); }
      a.sort((p, q) => p - q);
      return Math.max(1, a[a.length >> 1]);
    });
    let x0 = w, y0 = h, x1 = -1, y1 = -1, cnt = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = (j * w + i) * 4;
      if (Math.abs(d[o] - med[0]) + Math.abs(d[o + 1] - med[1]) + Math.abs(d[o + 2] - med[2]) > 60) { cnt++; if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    }
    if (cnt < 50) continue;
    for (let o = 0; o < d.length; o += 4) { d[o] = Math.min(255, d[o] * 255 / med[0]); d[o + 1] = Math.min(255, d[o + 1] * 255 / med[1]); d[o + 2] = Math.min(255, d[o + 2] * 255 / med[2]); }
    x.putImageData(im, 0, 0);
    for (let r = 0; r < 4; r++) {
      const v = arVec(c, x0, y0, x1 - x0 + 1, y1 - y0 + 1, r);
      desc.forEach((s2, i) => {
        if (!s2 || i + 1 === MYST) return;
        let dot = 0; for (let k = 0; k < v.length; k++) dot += v[k] * s2[k];
        if (dot > best[i]) best[i] = dot;
      });
    }
  }
  const o = best.map((b, i) => [b, i]).sort((a, b) => b[0] - a[0]);
  return { i: o[0][1], score: o[0][0], gap: o[0][0] - o[1][0] };
}

/* ---------- the camera screen ---------- */
function arStrip() {
  $('#arStrip').innerHTML = STK.map((t, i) => (i + 1 === MYST ? '' : `<span class="${has(i + 1) ? 'got' : ''}" title="${has(i + 1) ? t : 'Not found yet'}"><img src="${stImg(i + 1)}" alt=""></span>`)).join('');
  $('#arN').textContent = `${regN()} / 15 found`;
}

// a little ring of sparks around the sticker that popped up (the test page called the planet-button burst here, which needs an .orb)
function sparks(pop) {
  if (RM) return;
  for (let k = 0; k < 12; k++) {
    const sk = document.createElement('span'); sk.className = 'sp'; pop.appendChild(sk);
    const a = k / 12 * 6.283 + Math.random() * 0.3, r = 90 + Math.random() * 60;
    const an = sk.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r}px) scale(.2)`, opacity: 0 }], { duration: 700 + Math.random() * 300, easing: 'cubic-bezier(.16,1,.3,1)' });
    an.onfinish = () => sk.remove();
  }
}

function arFound(i) {
  const n = i + 1, had = has(n), pop = $('#arPop');
  pop.innerHTML = `<img src="${stImg(n)}" alt="${STK[i]}"><b>${had ? 'Found again' : 'Sticker found'}</b><span>${STK[i]}</span>`;
  pop.classList.remove('on'); void pop.offsetWidth; pop.classList.add('on');
  pop.onanimationend = () => pop.classList.remove('on'); // 'on' means "the pop-up is showing": it gates the next live find
  sparks(pop);
  if (!had) { local.add(n); API.giveSticker?.(n); }
  arStrip();
  $('#arMsg').textContent = had ? 'You already have this one. Try another sticker.' : 'Added to your sticker sheet. Find another one.';
}

function arScanOnce(src, W, H, fromPhoto) {
  if (!desc) return;
  const r = arMatch(src, W, H), ok = r.score > SCORE_MIN && r.gap > GAP_MIN;
  if (fromPhoto) {
    if (ok) arFound(r.i);
    else { $('#arMsg').textContent = 'No Hoshi sticker in that photo. Fill the frame with one sticker and try again.'; $('#arSt').textContent = 'Nothing found'; }
    return ok;
  }
  if (ok && r.i === last) { if (++hits >= SEEN_TWICE && !$('#arPop').classList.contains('on')) { arFound(r.i); hits = COOLDOWN; } }
  else { last = ok ? r.i : -1; hits = ok ? 1 : 0; }
}

// why the camera did not start, in words a visitor can act on
function noCamera(e) {
  const name = e?.name || '';
  if (!navigator.mediaDevices?.getUserMedia) return ['Camera not available', 'This browser cannot open the camera here. Take or choose a photo of a sticker instead.'];
  if (name === 'NotAllowedError' || name === 'SecurityError') return ['Camera is off', 'The camera is blocked. Allow it in your browser settings, or take or choose a photo of a sticker instead.'];
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return ['No camera found', 'No camera found on this device. Take or choose a photo of a sticker instead.'];
  return ['Camera is off', 'The camera could not start. Take or choose a photo of a sticker instead.'];
}

export async function openAR() {
  const m = $('#arM'); if (!m) return;
  const id = ++openId;
  if (!m.classList.contains('on')) opener = document.activeElement;
  m.classList.add('on'); S.modal = true;
  arStrip();
  $('#arImg').style.display = 'none'; $('#arPop').classList.remove('on'); $('#arShot').classList.remove('hi');
  $('#arMsg').textContent = 'Point the camera at a Hoshi sticker or the poster.'; $('#arSt').textContent = 'Starting the camera';
  last = -1; hits = 0;
  arLoad();
  $('#arX').focus({ preventScroll: true });
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('no mediaDevices');
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    if (id !== openId) { s.getTracks().forEach((t) => t.stop()); return; } // closed while the permission prompt was open
    stream = s;
    const v = $('#arV'); v.srcObject = stream; await v.play();
    if (id !== openId) return;
    $('#arVf').classList.add('live'); $('#arSt').textContent = 'Scanning for stickers';
    timer = setInterval(() => {
      if (v.videoWidth && !busy && desc) { busy = true; try { arScanOnce(v, v.videoWidth, v.videoHeight, false); } finally { busy = false; } }
    }, SCAN_MS);
  } catch (e) {
    if (id !== openId) return;
    stopStream();
    const [chip, msg] = noCamera(e);
    $('#arVf').classList.remove('live'); $('#arSt').textContent = chip; $('#arMsg').textContent = msg; $('#arShot').classList.add('hi');
  }
}

function stopStream() {
  clearInterval(timer); timer = 0;
  stream?.getTracks().forEach((t) => t.stop()); stream = null;
  const v = $('#arV'); if (v) { v.pause?.(); v.srcObject = null; }
  $('#arVf')?.classList.remove('live');
}

// stop the camera and the scan timer (called on close, and by closeAll via API.arStop)
export function arStop() {
  openId++;
  stopStream();
  busy = false;
}

function close() {
  arStop();
  $('#arM').classList.remove('on'); S.modal = false;
  if (photoUrl) { URL.revokeObjectURL(photoUrl); photoUrl = ''; }
  opener?.focus?.({ preventScroll: true }); opener = null;
}

export function init() {
  if (wired) return; wired = true;
  API.openAR = openAR; API.arStop = arStop;
  $('#stAR')?.addEventListener('click', () => openAR());
  $('#arX')?.addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#arM')?.classList.contains('on')) close(); });
  addEventListener('pagehide', arStop);
  $('#arFile')?.addEventListener('change', (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    const url = photoUrl = URL.createObjectURL(f), im = $('#arImg');
    im.onload = () => {
      im.style.display = 'block'; $('#arSt').textContent = 'Scanning your photo';
      const sc = $('#arScan'); sc.classList.remove('go'); void sc.offsetWidth; sc.classList.add('go');
      arLoad().then(() => setTimeout(() => {
        if (!$('#arM').classList.contains('on') || photoUrl !== url) return;
        if (arScanOnce(im, im.naturalWidth, im.naturalHeight, true)) $('#arSt').textContent = 'Sticker found';
      }, RM ? 50 : 1100));
    };
    im.onerror = () => { $('#arSt').textContent = 'Nothing found'; $('#arMsg').textContent = 'That file could not be opened as a photo. Try another one.'; };
    im.src = url; e.target.value = '';
  });
}
