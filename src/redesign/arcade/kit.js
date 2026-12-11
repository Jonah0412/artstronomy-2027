// Shared helpers for the mini games: a small sound kit made in the browser (no files), drawing helpers,
// the pixel sprites and a timer scheduler, so a game can clear every pending timer when it closes.
import { asset } from '../core.js';

export const rnd = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[Math.random() * a.length | 0];
export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- sound (original tones, synthesised here; only plays while the arcade is open) ---------- */
let AC = null, live = false;
export function soundOn(v) {
  live = v;
  if (!v && AC) { try { AC.close().catch(() => {}); } catch (e) { /* already closed */ } AC = null; }
}
function ac() {
  if (!live) return null;
  try {
    if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
    if (AC.state === 'suspended') AC.resume();
    return AC;
  } catch (e) { return null; }
}
export function tone(f, d, type, vol, slide) {
  const a = ac();
  if (!a) return;
  const t = a.currentTime, o = a.createOscillator(), g = a.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + d);
  g.gain.setValueAtTime(vol || .08, t);
  g.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(g); g.connect(a.destination);
  o.start(t); o.stop(t + d + .02);
}

/* ---------- timers: every timeout a game starts is cleared when it stops ---------- */
export function timers() {
  const ids = new Set();
  return {
    later(fn, ms) { const id = setTimeout(() => { ids.delete(id); fn(); }, ms); ids.add(id); return id; },
    clear() { ids.forEach((id) => clearTimeout(id)); ids.clear(); },
  };
}

/* ---------- canvas ---------- */
// Sizes a canvas to its box (device pixels, capped at 2x). Returns [width, height, scale].
export function fit(cv) {
  const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  const w = Math.max(1, r.width * d | 0), h = Math.max(1, r.height * d | 0);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  return [w, h, d];
}

export function planet(x, cx, cy, r, col, ring) {
  const g = x.createRadialGradient(cx - r * .35, cy - r * .35, r * .1, cx, cy, r);
  g.addColorStop(0, '#fffef6'); g.addColorStop(.25, col); g.addColorStop(1, '#0d1424');
  x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  if (ring) { x.strokeStyle = 'rgba(255,212,0,.7)'; x.lineWidth = Math.max(1.5, r * .07); x.beginPath(); x.ellipse(cx, cy, r * 1.6, r * .38, -.35, 0, 7); x.stroke(); }
}

export function ship(x, cx, cy, s, blink) {
  x.save(); x.translate(cx, cy); if (blink) x.globalAlpha = .35;
  const fl = s * (.5 + Math.random() * .4);
  x.fillStyle = '#ff6b5b'; x.beginPath(); x.moveTo(-s * .25, s * .55); x.lineTo(0, s * .55 + fl); x.lineTo(s * .25, s * .55); x.fill();
  x.fillStyle = '#ffd400'; x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .45, -s * .2, s * .42, s * .6); x.lineTo(-s * .42, s * .6); x.quadraticCurveTo(-s * .45, -s * .2, 0, -s); x.fill();
  x.fillStyle = '#0d1424'; x.beginPath(); x.arc(0, -s * .2, s * .18, 0, 7); x.fill();
  x.fillStyle = '#56c6b5'; x.beginPath(); x.arc(0, -s * .2, s * .11, 0, 7); x.fill();
  x.fillStyle = '#fffef6';
  x.beginPath(); x.moveTo(-s * .42, s * .1); x.lineTo(-s * .8, s * .7); x.lineTo(-s * .42, s * .6); x.fill();
  x.beginPath(); x.moveTo(s * .42, s * .1); x.lineTo(s * .8, s * .7); x.lineTo(s * .42, s * .6); x.fill();
  x.restore();
}

/* ---------- pixel sprites for Hoshi Adventure and the picker art ---------- */
export const PAL = { a: '#56c6b5', b: '#0d1424', c: '#fffef6', d: '#8b6cf0', e: '#7d8799', f: '#5b6577', g: '#3d4862', h: '#ff6b5b', y: '#ffd400' };
export const ALIEN = [[
  '..a......a..', '...a....a...', '..aaaaaaaa..', '.aacaaaacaa.', '.aabaaaabaa.', 'aaaaaaaaaaaa', 'a.aaaaaaaa.a', 'a.a......a.a', '...aa..aa...'], [
  '..a......a..', '...a....a...', '..aaaaaaaa..', '.aacaaaacaa.', '.aabaaaabaa.', 'aaaaaaaaaaaa', '.aaaaaaaaaa.', '..a.a..a.a..', '.a........a.']];
export const ALIEN2 = [[
  '...dddd...', '..dddddd..', '.ddcddcdd.', '.ddbddbdd.', 'dddddddddd', 'd.dd..dd.d', '..d....d..'], [
  '...dddd...', '..dddddd..', '.ddcddcdd.', '.ddbddbdd.', 'dddddddddd', '.d.dddd.d.', 'd........d']];
export const ROCK = ['...eeee...', '..eeeeef..', '.eceeeeff.', 'eeeeefffff', 'eeefffffgg', 'ffffffgggg'];
export const ROCK2 = ['..ee..', '.ecef.', 'eeeeff', 'efffgg'];
export function drawSprite(x, spr, px, py, s) {
  s = s || 1;
  for (let r = 0; r < spr.length; r++) for (let c = 0; c < spr[r].length; c++) {
    const k = spr[r][c];
    if (k !== '.') { x.fillStyle = PAL[k]; x.fillRect(px + c * s, py + r * s, s, s); }
  }
}

// Hoshi as a 22 px sprite (a thresholded copy of the mascot image, or a small fallback drawing).
const HS = { c: null, ready: false };
export function hoshi() {
  if (HS.c) return HS;
  HS.c = document.createElement('canvas'); HS.c.width = HS.c.height = 22;
  const im = new Image();
  im.onload = () => {
    const x = HS.c.getContext('2d'); x.imageSmoothingEnabled = true; x.clearRect(0, 0, 22, 22);
    const r = Math.min(22 / im.naturalWidth, 22 / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
    x.drawImage(im, (22 - w) / 2, 22 - h, w, h);
    try { const d = x.getImageData(0, 0, 22, 22); for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0; x.putImageData(d, 0, 0); } catch (e) { /* keep the copy as drawn */ }
    HS.ready = true;
  };
  im.onerror = () => {
    const x = HS.c.getContext('2d');
    drawSprite(x, ['....yy....', '...yyyy...', 'yyyyyyyyyy', '.yybyybyy.', '..yyyyyy..', '.yyy..yyy.', 'yy......yy'], 1, 6, 2);
    HS.ready = true;
  };
  im.src = asset('hoshi-happy.webp');
  return HS;
}
