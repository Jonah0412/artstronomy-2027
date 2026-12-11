// The hand tracking station, built into the page (loaded the first time it opens).
//   Jonah's radio scanner (src/radio) draws the dial; Jonah's pinch code (src/cosmic/hand-tracking.js, hand-gesture.js and
//   src/radio/hand-signal.js, imported as they are) reads the hand. The wiring of the camera, the tracker and the scanner
//   follows his src/room/DialScanner.jsx: getUserMedia -> startHandTracking({video, mirrored:true, assetRoot, visionModule, onHand,
//   onStatus, onState}) -> scanner.setHand(hand). The knob on its own track below the dial, and the mouse-drag camera box, are the
//   test page's fallbacks: they work with no camera, with the camera refused, and on any host where the tracker cannot start.
import '../../radio/radio-scanner.css';
import '../../radio/radio-dial.css';
import '../styles/23-radio.css';
import { mountRadioScanner } from '../../radio/radio-scanner.js';
import { startHandTracking } from '../../cosmic/hand-tracking.js';
import { BAND, makeBeacons } from '../../radio/signal-model.js';
import { gallerySignals } from '../../radio/gallery-signals.js';
import { asset } from '../core.js';

const SPAN = BAND.max - BAND.min;
const TRACK = [0.30, 0.70];              // the knob's track, as a share of the dial's width (the same as the test page)
const SAY_OPEN = 'Hand open · hold still on a signal to reveal a photo';
const SAY_READY = 'Ready · drag the gold knob on the dial';
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// Where the MediaPipe model and WASM are served: the repo's public/mediapipe, as in Jonah's DialScanner.
const MP_ROOT = `${import.meta.env.BASE_URL}mediapipe`;

export function mountStation(host, { onStatus } = {}) {
  const ac = new AbortController(), on = (t, ev, fn, o) => t.addEventListener(ev, fn, { ...o, signal: ac.signal });
  host.innerHTML = `<div class="rs-stage">
  <div class="rs-dialW" id="rsDial" role="slider" tabindex="0" aria-label="Tune the radio dial" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-valuetext="Searching for a signal"><div class="rs-dial"><div class="rs-face"></div></div><div class="rs-tune"></div><span class="rs-knob"></span><p class="rs-hint">DRAG THE GOLD KNOB LEFT OR RIGHT TO TUNE</p></div>
  <div class="rs-side">
    <span class="rs-k">STATION 02 · HAND TRACKING</span>
    <h2>Tune the sky with your <em>hand</em></h2>
    <p>Pinch your thumb and index finger, then move left or right to tune. Hold still on a signal to reveal a photo from the ARTStronomy gallery.</p>
    <div class="rs-state" role="status"><i></i><span>${SAY_READY}</span></div>
    <div class="rs-steps"><span>OPEN HAND</span><span>PINCH</span><span>MOVE TO TUNE</span></div>
    <figure class="rs-cam"><video muted playsinline autoplay></video><canvas></canvas><figcaption>Camera off</figcaption></figure>
    <button class="rs-btn" type="button">Turn on camera</button>
    <p class="rs-note">No camera? Drag the gold knob across the dial, or press and drag inside the box above. Your mouse or finger stands in for the pinch. Arrow keys work too.</p>
  </div></div>`;
  const q = (s) => host.querySelector(s);
  const dialW = q('.rs-dialW'), knob = q('.rs-knob'), hint = q('.rs-hint'), stEl = q('.rs-state'), stT = q('.rs-state span');
  const cam = q('.rs-cam'), vid = q('video'), cv = q('canvas'), cap = q('figcaption'), btn = q('.rs-btn'), note = q('.rs-note');
  const steps = [...host.querySelectorAll('.rs-steps span')];

  const scanner = mountRadioScanner(q('.rs-face'), { variant: 'dial', wordmark: asset('wordmark.svg') });
  const freqIn = host.querySelector('[data-frequency-input]'); // the scanner's own range input always holds the current frequency
  const headline = host.querySelector('[data-headline]');
  const say = (onn, txt) => { stEl.classList.toggle('on', onn); stT.textContent = txt; };
  const setStep = (n) => steps.forEach((s, i) => s.classList.toggle('on', i === n));
  const status = (t) => { cap.textContent = t; onStatus?.(t); };

  /* ---------- the knob: its place is the frequency ---------- */
  const freqNow = () => Number(freqIn?.value) || BAND.min;
  const kxOf = (f) => clamp01((f - BAND.min) / SPAN);
  let shown = -1;
  function syncKnob() {
    const f = freqNow(); if (f === shown) return; shown = f;
    const kx = kxOf(f);
    knob.style.left = `${((TRACK[0] + kx * (TRACK[1] - TRACK[0])) * 100).toFixed(2)}%`;
    dialW.setAttribute('aria-valuenow', String(Math.round(kx * 100)));
    dialW.setAttribute('aria-valuetext', freqIn?.getAttribute('aria-valuetext') === 'Searching for a signal' ? `${headline?.textContent || 'Radio'} · searching` : `${headline?.textContent} signal`);
  }
  let raf = 0; const loop = () => { syncKnob(); raf = requestAnimationFrame(loop); }; loop();

  const tuneAtKx = (kx) => scanner.tune(BAND.min + clamp01(kx) * SPAN);
  const kxAtPointer = (e) => { const r = dialW.getBoundingClientRect(); return ((e.clientX - r.left) / r.width - TRACK[0]) / (TRACK[1] - TRACK[0]); };
  // pressing the dial is the stand-in for a pinch; moving left or right tunes; letting go opens the hand
  let dd = null, keyT = 0;
  on(dialW, 'pointerdown', (e) => {
    if (stream || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault(); dialW.focus({ preventScroll: true }); dialW.setPointerCapture?.(e.pointerId);
    dd = { id: e.pointerId }; dialW.classList.add('drag'); hint.style.opacity = 0;
    tuneAtKx(kxAtPointer(e)); say(true, 'Pinch held · drag left or right to tune'); setStep(2);
  });
  on(dialW, 'pointermove', (e) => { if (dd && e.pointerId === dd.id) tuneAtKx(kxAtPointer(e)); });
  const dUp = (e) => { if (!dd || e.pointerId !== dd.id) return; dd = null; dialW.classList.remove('drag'); say(false, SAY_OPEN); setStep(0); };
  on(dialW, 'pointerup', dUp); on(dialW, 'pointercancel', dUp); on(dialW, 'lostpointercapture', dUp);
  // keyboard: left and right fine-tune, up and down (or Page Up and Page Down) jump to the next and the last galaxy, Home and End to the ends
  const beacons = () => makeBeacons(gallerySignals).map((b) => b.frequency);
  on(dialW, 'keydown', (e) => {
    if (stream) return;
    const f = freqNow(), B = beacons(); let to = null, jump = false;
    if (e.key === 'ArrowRight') to = f + SPAN * 0.01;
    else if (e.key === 'ArrowLeft') to = f - SPAN * 0.01;
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') { to = B.find((b) => b > f + 1) ?? B[B.length - 1]; jump = true; }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { to = [...B].reverse().find((b) => b < f - 1) ?? B[0]; jump = true; }
    else if (e.key === 'Home') to = BAND.min;
    else if (e.key === 'End') to = BAND.max;
    if (to == null) return;
    e.preventDefault(); hint.style.opacity = 0; scanner.tune(to, { jump }); say(true, 'Tuning with the keyboard');
    clearTimeout(keyT); keyT = setTimeout(() => say(false, SAY_OPEN), 700);
  });

  /* ---------- the hand (real tracking, or the mouse in the camera box) ---------- */
  let stream = null, tracking = null, hand = null, demo = null, gen = 0, t = 0;
  function feed(h) { hand = h; scanner.setHand(h); setStep(!h ? -1 : h.gesture === 'pinch' || h.pinched ? 2 : 0); }
  const noCamera = !navigator.mediaDevices?.getUserMedia;
  if (noCamera) { btn.textContent = 'No camera here'; btn.classList.add('off'); btn.setAttribute('aria-disabled', 'true'); note.textContent = 'This device cannot open a camera here. Drag the gold knob across the dial, or press and drag inside the box above. Your mouse or finger stands in for the pinch.'; cap.textContent = 'No camera · drag in this box instead'; }

  function stop() {
    gen++;
    tracking?.stop(); tracking = null;
    stream?.getTracks().forEach((k) => k.stop()); stream = null;
    vid.pause?.(); vid.srcObject = null; cam.classList.remove('live');
    feed(null); btn.textContent = noCamera ? 'No camera here' : 'Turn on camera'; btn.disabled = false;
    if (!demo) cap.textContent = noCamera ? 'No camera · drag in this box instead' : 'Camera off';
  }
  function fail(why) {
    stop();
    cap.textContent = 'Camera blocked here · drag in this box instead';
    note.textContent = why;
    btn.textContent = 'Try camera again';
    onStatus?.('error');
  }
  async function start() {
    if (noCamera) return;
    const my = ++gen;
    btn.disabled = true; btn.textContent = 'Starting camera…'; status('Asking for the camera');
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
      if (my !== gen) { s.getTracks().forEach((k) => k.stop()); return; } // closed, or turned off, while the prompt was open
      stream = s; vid.srcObject = s; await vid.play().catch(() => {}); cam.classList.add('live');
      if (my !== gen) return;
      // the tracker: Jonah's code, called as in DialScanner.jsx
      const tr = await startHandTracking({
        video: vid, mirrored: true, assetRoot: MP_ROOT, visionModule: import('@mediapipe/tasks-vision'),
        onHand: (h) => { if (my === gen) feed(h); },
        onStatus: (text) => { if (my === gen) { status(text); scanner.setTrackingStatus(text); } },
        onState: (st) => { if (my === gen && st.state === 'error') fail('Hand tracking could not start here, so the camera is off. Drag the gold knob across the dial, or press and drag inside the box above. Your mouse or finger stands in for the pinch.'); },
      });
      if (my !== gen) { tr.stop(); return; }
      tracking = tr; btn.textContent = 'Turn off camera'; btn.disabled = false;
    } catch (e) {
      if (my !== gen) return;
      console.warn('Hand control unavailable', e);
      const denied = e?.name === 'NotAllowedError' || e?.name === 'SecurityError';
      fail(denied ? 'The camera is blocked. Allow it in your browser settings to use your hand, or drag the gold knob across the dial instead.'
        : 'No camera could be opened here. Drag the gold knob across the dial, or press and drag inside the box above. Your mouse or finger stands in for the pinch.');
    }
  }
  on(btn, 'click', () => { if (stream) { stop(); } else start(); });

  // mouse or finger in the camera box: pressing is a pinch, moving left or right tunes (x is in the same mirrored sense as the tracker's)
  const pos = (e) => { const r = cam.getBoundingClientRect(); return { x: clamp01((e.clientX - r.left) / r.width), y: clamp01((e.clientY - r.top) / r.height) }; };
  const give = (p, pinch) => feed({ x: p.x, y: p.y, pinched: pinch, gesture: pinch ? 'pinch' : 'open' });
  on(cam, 'pointermove', (e) => { if (stream) return; const p = pos(e); if (!demo) demo = { ...p, pinch: false }; Object.assign(demo, p); give(p, demo.pinch); });
  on(cam, 'pointerdown', (e) => { if (stream) return; e.preventDefault(); cam.setPointerCapture?.(e.pointerId); const p = pos(e); demo = { ...p, pinch: true }; status('Pinch held · move left or right to tune'); say(true, 'Pinch held · move left or right to tune'); give(p, true); });
  const up = () => { if (stream || !demo) return; demo.pinch = false; status('Hand open · press to pinch'); say(false, SAY_OPEN); give(demo, false); };
  on(cam, 'pointerup', up); on(cam, 'pointercancel', up);
  on(cam, 'pointerleave', () => { if (!stream && demo && !demo.pinch) { demo = null; feed(null); cap.textContent = noCamera ? 'No camera · drag in this box instead' : 'Camera off'; } });

  /* ---------- the drawn hand in the camera box ---------- */
  const x = cv.getContext('2d');
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); cv.width = Math.max(1, r.width * d); cv.height = Math.max(1, r.height * d); x.setTransform(d, 0, 0, d, 0, 0); };
  const ro = new ResizeObserver(fit); ro.observe(cv); fit();
  function drawHand(cx, cy, s, pinch) {
    const F = [[-.55, -.2, -1.05, -.75], [-.2, -.6, -.25, -1.55], [.05, -.65, .05, -1.7], [.3, -.6, .32, -1.55], [.5, -.45, .62, -1.25]];
    x.lineCap = 'round'; x.lineJoin = 'round';
    x.fillStyle = 'rgba(86,198,181,.18)'; x.beginPath(); x.ellipse(cx, cy, s * .62, s * .55, 0, 0, 6.283); x.fill();
    F.forEach(([bx, by, tx, ty], i) => {
      let ex = tx, ey = ty;
      if (pinch && i < 2) { ex = i === 0 ? -.45 : -.38; ey = -1.05; }
      const p0 = [cx + bx * s, cy + by * s], p2 = [cx + ex * s, cy + ey * s], p1 = [(p0[0] + p2[0]) / 2 + (i === 0 ? -s * .08 : 0), (p0[1] + p2[1]) / 2];
      x.strokeStyle = i < 2 && pinch ? '#ffd400' : '#8ff0e0'; x.lineWidth = 2.5; x.beginPath(); x.moveTo(cx, cy + s * .35); x.lineTo(...p0); x.lineTo(...p1); x.lineTo(...p2); x.stroke();
      [p0, p1, p2].forEach((p) => { x.fillStyle = '#fffef6'; x.beginPath(); x.arc(p[0], p[1], 3.2, 0, 6.283); x.fill(); });
    });
    if (pinch) { const px = cx - .42 * s, py = cy - 1.05 * s; x.strokeStyle = '#ffd400'; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 10 + Math.sin(t * 8) * 3, 0, 6.283); x.stroke(); }
  }
  let last = performance.now(), cfr = 0;
  (function cloop(now) {
    cfr = requestAnimationFrame(cloop); const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    const r = cv.getBoundingClientRect(); x.clearRect(0, 0, r.width, r.height);
    if (!stream) { // faint scan grid when there is no camera
      x.strokeStyle = 'rgba(143,240,224,.12)'; x.lineWidth = 1; for (let i = 1; i < 8; i++) { x.beginPath(); x.moveTo(r.width * i / 8, 0); x.lineTo(r.width * i / 8, r.height); x.stroke(); }
      const sy = (t * .35 % 1) * r.height; x.fillStyle = 'rgba(143,240,224,.18)'; x.fillRect(0, sy, r.width, 2);
    }
    const h = hand && Number.isFinite(hand.x) ? hand : null;
    if (h) drawHand(h.x * r.width, (Number.isFinite(h.y) ? h.y : .5) * r.height + r.height * .25, Math.min(r.width, r.height) * .22, h.pinched || h.gesture === 'pinch');
    else if (!stream) { const g = .5 + Math.sin(t * 1.4) * .5; x.globalAlpha = .35 + g * .25; drawHand(r.width * (.5 + Math.sin(t * .8) * .18), r.height * .7, Math.min(r.width, r.height) * .2, g > .7); x.globalAlpha = 1; }
  })(last);

  // the camera is released when the tab is hidden or the page goes away, as in DialScanner.jsx
  on(document, 'visibilitychange', () => { if (document.hidden && stream) { stop(); say(false, SAY_READY); } });
  on(window, 'pagehide', stop);

  return {
    scanner,
    get cameraOn() { return !!stream; },
    destroy() {
      stop(); clearTimeout(keyT); cancelAnimationFrame(raf); cancelAnimationFrame(cfr); ro.disconnect();
      ac.abort(); scanner.destroy(); host.textContent = '';
    },
  };
}
