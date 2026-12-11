// Spaceship Emergency: fix four systems in 30 seconds. Circuits, wires, engine code, then press and hold the engine button.
import { clamp } from '../core.js';
import { pick, tone, timers } from './kit.js';

const COLS = [['gold', '#ffd400'], ['teal', '#56c6b5'], ['coral', '#ff6b5b'], ['violet', '#8b6cf0']];
const SYMS = ['★', '◆', '●', '▲', '✚', '◐', '✦', '■'];

export function start(stage, { root, goPicker }) {
  const T = timers();
  stage.innerHTML = `<div class="head"><div class="beacons" aria-hidden="true"><i></i><i></i></div><div class="clock" aria-live="off">30.0</div><span class="mono eleft">4 systems down</span></div>
    <div class="mods">
      <div class="mod mcirc"><header><b>01 · CIRCUITS</b><i class="st"></i></header><p class="hint">Flip the breakers to match the lights.</p><div class="leds"></div><div class="sws"></div></div>
      <div class="mod mwire"><header><b>02 · WIRES</b><i class="st"></i></header><p class="hint">Tap a plug, then the socket of the same colour. You can drag too.</p><div class="wires"><svg class="wsvg"></svg><div class="col wl"></div><div class="col wr"></div></div></div>
      <div class="mod mcode"><header><b>03 · ENGINE CODE</b><i class="st"></i></header><p class="hint">Read the symbols, find each one in the legend, type the digits.</p><div class="code"><div class="screen"><small>CODE</small><span class="csym"></span></div><div class="legend"></div><div class="entry" aria-live="polite"></div><div class="pad"></div></div></div>
      <div class="mod meng"><header><b>04 · RESTART ENGINE</b><i class="st"></i></header><div class="engine"><button class="ebtn" disabled aria-label="Press and hold to restart the engine"><svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="18" pathLength="100"/></svg>HOLD</button><div class="locks"><i></i><i></i><i></i><span class="elock">Fix 01 to 03 first</span></div></div></div>
    </div>
    <div class="flash" aria-hidden="true"></div>
    <div class="over"></div>
    <div class="cine" aria-live="assertive"></div>`;

  const q = (s) => stage.querySelector(s);
  const mCirc = q('.mcirc'), mWire = q('.mwire'), mCode = q('.mcode'), mEng = q('.meng');
  const elClock = q('.clock'), elLeft = q('.eleft'), elLeds = q('.leds'), elSws = q('.sws');
  const wl = q('.wl'), wr = q('.wr'), wsvg = q('.wsvg'), wires = q('.wires');
  const elSym = q('.csym'), elLegend = q('.legend'), elEntry = q('.entry'), elPad = q('.pad');
  const eb = q('.ebtn'), eCirc = eb.querySelector('circle'), elLock = q('.elock'), locks = [...stage.querySelectorAll('.locks i')];
  const over = q('.over'), cine = q('.cine');
  const modsAll = [mCirc, mWire, mCode, mEng];

  let t = 30, raf = 0, run = false, active = true, done = { c: false, w: false, k: false }, beepT = 0;
  let code = '', entry = '', sel = null, lines = [], hold = 0, holding = false, last = 0;

  function setup() {
    done = { c: false, w: false, k: false };
    modsAll.forEach((m) => m.classList.remove('done'));
    // circuits: the breakers start three flips away from the lights
    const tgt = [0, 0, 0, 0, 0].map(() => Math.random() < .5), sw = tgt.slice(); let diff = 0;
    while (diff < 3) { const i = Math.random() * 5 | 0; if (sw[i] === tgt[i]) { sw[i] = !sw[i]; diff++; } }
    elLeds.innerHTML = tgt.map((v) => `<i class="${v ? 'on' : ''}"></i>`).join('');
    elSws.innerHTML = sw.map((v, i) => `<button class="${v ? 'on' : ''}" data-i="${i}" aria-label="Breaker ${i + 1}" aria-pressed="${v}"></button>`).join('');
    elSws.querySelectorAll('button').forEach((b) => b.onclick = () => {
      if (!run || done.c) return;
      const i = +b.dataset.i; sw[i] = !sw[i]; b.classList.toggle('on', sw[i]); b.setAttribute('aria-pressed', sw[i]);
      tone(sw[i] ? 520 : 380, .06, 'square', .04);
      if (sw.every((v, j) => v === tgt[j])) fixed('c', mCirc);
    });
    // wires
    const Lc = COLS.slice().sort(() => Math.random() - .5), Rc = COLS.slice().sort(() => Math.random() - .5);
    lines = []; sel = null;
    wl.innerHTML = Lc.map((c) => `<button data-c="${c[0]}" style="background:${c[1]}" aria-label="${c[0]} plug"></button>`).join('');
    wr.innerHTML = Rc.map((c) => `<button data-c="${c[0]}" style="background:${c[1]}" aria-label="${c[0]} socket"></button>`).join('');
    drawWires();
    wl.querySelectorAll('button').forEach((b) => {
      b.onpointerdown = (e) => { if (!run || b.classList.contains('ok')) return; selPlug(b); b.releasePointerCapture?.(e.pointerId); };
      b.onclick = () => { if (run && !b.classList.contains('ok')) selPlug(b); };
    });
    wr.querySelectorAll('button').forEach((b) => { b.onclick = () => tryWire(b); b.onpointerup = () => tryWire(b); });
    // code: four symbols to read, the digits come from the legend
    const map = {}; const syms = SYMS.slice().sort(() => Math.random() - .5).slice(0, 8);
    const digits = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].sort(() => Math.random() - .5);
    syms.forEach((s, i) => map[s] = digits[i]);
    const use = []; for (let i = 0; i < 4; i++) use.push(pick(syms));
    code = use.map((s) => map[s]).join(''); entry = '';
    elSym.textContent = use.join(' ');
    elLegend.innerHTML = syms.map((s) => `<span><b>${s}</b>${map[s]}</span>`).join('');
    elEntry.textContent = '';
    elPad.innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n) => `<button data-n="${n}">${n}</button>`).join('');
    elPad.querySelectorAll('button').forEach((b) => b.onclick = () => key(b.dataset.n));
    // engine
    hold = 0; holding = false; eb.disabled = true; eCirc.style.strokeDashoffset = 100; updateLocks();
  }
  function selPlug(b) { wl.querySelectorAll('button').forEach((z) => z.classList.remove('sel')); sel = b; b.classList.add('sel'); tone(600, .05, 'square', .03); }
  function tryWire(b) {
    if (!run || !sel || b.classList.contains('ok')) return;
    if (b.dataset.c === sel.dataset.c) {
      sel.classList.add('ok'); b.classList.add('ok'); sel.classList.remove('sel'); lines.push([sel, b]); sel = null;
      drawWires(); tone(880, .08, 'triangle', .05);
      if (lines.length === 4) fixed('w', mWire);
    } else { buzz(mWire); sel.classList.remove('sel'); sel = null; }
  }
  function drawWires() {
    const box = wires.getBoundingClientRect();
    wsvg.innerHTML = lines.map(([a, b]) => {
      const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      const x1 = ra.right - box.left, y1 = ra.top + ra.height / 2 - box.top, x2 = rb.left - box.left, y2 = rb.top + rb.height / 2 - box.top, mx = (x1 + x2) / 2;
      return `<path d="M${x1} ${y1} C${mx} ${y1},${mx} ${y2},${x2} ${y2}" stroke="${a.style.background}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
    }).join('');
  }
  function key(n) {
    if (!run || done.k) return;
    tone(700, .04, 'square', .03);
    entry += n; elEntry.textContent = entry.padEnd(4, '_');
    if (entry.length === 4) {
      if (entry === code) fixed('k', mCode);
      else { buzz(mCode); T.later(() => { entry = ''; elEntry.textContent = ''; }, 300); }
    }
  }
  function buzz(m) { m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake'); tone(140, .25, 'sawtooth', .08, 90); }
  function fixed(k, m) { done[k] = true; m.classList.add('done'); tone(660, .12, 'triangle', .07); T.later(() => tone(990, .2, 'triangle', .07), 110); updateLocks(); }
  function updateLocks() {
    const n = [done.c, done.w, done.k];
    locks.forEach((i, j) => i.classList.toggle('on', n[j]));
    const ok = n.every(Boolean);
    eb.disabled = !ok;
    elLock.textContent = ok ? 'Press and hold' : 'Fix 01 to 03 first';
    const left = 4 - n.filter(Boolean).length;
    elLeft.textContent = `${left} system${left === 1 ? '' : 's'} down`;
  }

  // engine button: hold it until the ring is full
  const down = (e) => { if (eb.disabled || !run) return; holding = true; eb.setPointerCapture?.(e.pointerId); };
  const up = () => { holding = false; };
  const kdown = (e) => { if ((e.key === ' ' || e.key === 'Enter') && !eb.disabled && run) { holding = true; e.preventDefault(); } };
  const kup = () => { holding = false; };
  eb.addEventListener('pointerdown', down); eb.addEventListener('pointerup', up); eb.addEventListener('pointercancel', up);
  eb.addEventListener('keydown', kdown); eb.addEventListener('keyup', kup);

  function step(now) {
    raf = requestAnimationFrame(step);
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    if (!run) return;
    t -= dt;
    if (holding) { hold += dt / 1.6; if (Math.random() < .3) tone(120 + hold * 500, .06, 'sawtooth', .025); }
    else hold = Math.max(0, hold - dt * 1.2);
    eCirc.style.strokeDashoffset = 100 - clamp(hold, 0, 1) * 100;
    if (hold >= 1) { win(); return; }
    beepT -= dt;
    if (beepT <= 0) { tone(t < 10 ? 1040 : 880, .12, 'square', .05); beepT = t < 10 ? .45 : 1; }
    root.classList.toggle('late', t < 10);
    elClock.textContent = Math.max(0, t).toFixed(1);
    if (t <= 0) lose();
  }
  function begin() {
    over.classList.remove('on');
    cine.classList.remove('on', 'win', 'lose');
    setup(); t = 30; let n = 3;
    const tick = () => {
      if (!active) return;
      if (n === 0) { run = true; root.classList.add('run'); tone(220, .5, 'sawtooth', .08, 440); return; }
      elClock.textContent = n; tone(330, .12, 'square', .05); n--; T.later(tick, 600);
    };
    tick();
    requestAnimationFrame(() => { if (active) drawWires(); });
  }
  function win() {
    run = false; root.classList.remove('run', 'late');
    const left = Math.max(0, t);
    tone(220, .6, 'sine', .08, 660); T.later(() => tone(880, .8, 'triangle', .06), 300);
    cine.className = 'cine on win';
    cine.innerHTML = `<div><p class="mono" style="font-size:12px;margin:0 0 8px">All systems online</p><h3>Engine <em style="color:#0d1424">restarted</em></h3><p>You saved the ship with ${left.toFixed(1)} seconds to spare.</p><div class="row"><button class="pill alt eagain">Play again</button><button class="pill ghost epick" style="color:#0d1424;border-color:rgba(13,20,36,.3)">Other games</button></div></div>`;
    cine.querySelector('.eagain').onclick = begin;
    cine.querySelector('.epick').onclick = () => goPicker();
  }
  function lose() {
    run = false; root.classList.remove('run', 'late');
    tone(400, 1.2, 'sawtooth', .09, 40);
    const n = [done.c, done.w, done.k].filter(Boolean).length;
    cine.className = 'cine on lose';
    cine.innerHTML = `<div><h3>SYSTEM FAILURE</h3><p>${n} of 4 systems fixed before the power ran out.</p><div class="row"><button class="pill eagain">Try again</button><button class="pill ghost epick">Other games</button></div></div>`;
    cine.querySelector('.eagain').onclick = begin;
    cine.querySelector('.epick').onclick = () => goPicker();
  }
  function intro() {
    over.innerHTML = `<div class="dlg"><span class="mono">Spaceship Emergency · medium</span><h3>The ship is <em style="color:#c1121f">failing</em></h3><p>You have 30 seconds to fix four things, in any order.</p><ol class="how"><li><span><b>Circuits:</b> tap each switch until it matches the light above it.</span></li><li><span><b>Wires:</b> tap a wire end, then tap the socket of the same colour.</span></li><li><span><b>Code:</b> read the symbols and type the matching digits on the keypad.</span></li><li><span><b>Engine:</b> when all three are green, press and hold the big button.</span></li></ol><div class="row"><button class="pill estart">Start the repair</button></div></div>`;
    over.classList.add('on');
    const b = over.querySelector('.estart'); b.onclick = begin;
    T.later(() => b.focus({ preventScroll: true }), 40);
  }

  const onResize = () => { if (active) drawWires(); };
  const onKey = (e) => { if (active && run && /^[0-9]$/.test(e.key)) key(e.key); };
  addEventListener('resize', onResize);
  addEventListener('keydown', onKey);

  root.classList.remove('run', 'late');
  q('.clock').textContent = '30.0';
  setup(); // lay the panels out behind the intro card, as on the test page
  intro();
  last = 0;
  raf = requestAnimationFrame(step);

  return () => {
    active = false; run = false; cancelAnimationFrame(raf); T.clear();
    removeEventListener('resize', onResize); removeEventListener('keydown', onKey);
    eb.removeEventListener('pointerdown', down); eb.removeEventListener('pointerup', up); eb.removeEventListener('pointercancel', up);
    eb.removeEventListener('keydown', kdown); eb.removeEventListener('keyup', kup);
    root.classList.remove('run', 'late');
    stage.replaceChildren();
  };
}
