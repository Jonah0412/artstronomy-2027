// Mini games arcade ("Pick a mission"): the picker, the device-only ranking (see racing.js) and the open and close of the modal #arcM.
// Each game mounts into its own screen and stops (loops, listeners, timers, sound) when the visitor leaves it.
import '../styles/22-arcade.css';
import { S, API, $, RM } from '../core.js';
import { fit, planet, ship, drawSprite, ALIEN, hoshi, soundOn } from './kit.js';
import * as racing from './racing.js';
import * as emergency from './emergency.js';
import * as runner from './runner.js';

const GAMES = { race: racing, emerg: emergency, run: runner };
const TITLES = { race: 'Cosmic Racing', emerg: 'Spaceship Emergency', run: 'Hoshi Adventure' };
const CLASSES = { race: 'g-race', emerg: 'g-emerg', run: 'g-run' };
const CLOSE_SVG = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';

let open = false, host = null, wrap = null, screen = null, stopGame = null, stopArt = null, lastFocus = null;

/* ---------- screens ---------- */
function stopScreen() {
  if (stopGame) { const f = stopGame; stopGame = null; f(); }
  if (stopArt) { const f = stopArt; stopArt = null; f(); }
  if (screen) { screen.remove(); screen = null; }
}
function mount(el) {
  stopScreen();
  screen = el;
  wrap.append(el);
}

function showPicker() {
  const el = document.createElement('section');
  el.className = 'scr pk';
  el.setAttribute('aria-label', 'Mini games');
  el.innerHTML = `<div class="bar"><span class="mono">ARTStronomy arcade · on board</span><button class="x" data-close aria-label="Back to the ship">${CLOSE_SVG}</button></div>
    <div class="wrap">
      <h1 class="disp">Pick a <em>mission</em></h1>
      <p class="lede">Three quick games on the ship. Each one works with touch or the keyboard.</p>
      <div class="cards">
        <button class="gcard" data-go="race"><div class="art"><canvas data-art="race" aria-hidden="true"></canvas></div><div class="body"><span class="mono">Game 01 · race</span><h2 class="disp">Cosmic <em>Racing</em></h2><p>Weave between planets and rocks through three levels. Your best run goes on the ranking.</p><span class="pill play">Play</span></div></button>
        <button class="gcard" data-go="emerg"><div class="art"><canvas data-art="emerg" aria-hidden="true"></canvas></div><div class="body"><span class="mono">Game 02 · 30 seconds</span><h2 class="disp">Spaceship <em>Emergency</em></h2><p>The ship is failing. Fix the circuits, rewire it, enter the code and restart the engine.</p><span class="pill play">Play</span></div></button>
        <button class="gcard" data-go="run"><div class="art"><canvas data-art="run" aria-hidden="true"></canvas></div><div class="body"><span class="mono">Game 03 · endless</span><h2 class="disp">Hoshi <em>Adventure</em></h2><p>A pixel run across the moon. Jump Hoshi over aliens, rocks and craters.</p><span class="pill play">Play</span></div></button>
      </div>
      <div class="rank" data-rank></div>
    </div>`;
  el.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { showGame(g.dataset.go); return; }
    if (e.target.closest('[data-close]')) closeArcade();
  });
  mount(el);
  racing.drawRank(el.querySelector('[data-rank]'));
  stopArt = startArt(el);
  el.querySelector('.gcard')?.focus({ preventScroll: true });
}

function showGame(id) {
  const sec = document.createElement('section');
  sec.className = `scr ${CLASSES[id]}`;
  sec.setAttribute('aria-label', TITLES[id]);
  sec.innerHTML = `<div class="bar"><button class="back" data-pick>← Games</button><span class="mono">${TITLES[id]}</span><button class="x" data-close aria-label="Back to the ship">${CLOSE_SVG}</button></div><div class="stage"></div>`;
  sec.addEventListener('click', (e) => {
    if (e.target.closest('[data-pick]')) { showPicker(); return; }
    if (e.target.closest('[data-close]')) closeArcade();
  });
  mount(sec);
  stopGame = GAMES[id].start(sec.querySelector('.stage'), { root: sec, goPicker: showPicker, close: closeArcade }) || null;
}

/* ---------- picker art: the three little scenes on the cards ---------- */
function artRace(c, t) {
  const x = c.getContext('2d'), [w, h] = fit(c);
  x.fillStyle = '#0d1424'; x.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { const y = ((i * 53 + t * 90 * (1 + i % 3)) % h); x.fillStyle = `rgba(255,254,246,${.2 + (i % 4) * .15})`; x.fillRect((i * 97) % w, y, 2, 2); }
  planet(x, w * .2, ((t * 40) % (h + 120)) - 60, h * .22, '#3e7bef', 1);
  planet(x, w * .8, ((t * 25 + h * .6) % (h + 160)) - 80, h * .3, '#ff6b5b', 0);
  ship(x, w / 2 + Math.sin(t * 1.6) * w * .12, h * .74, h * .11);
}
function artEmerg(c, t) {
  const x = c.getContext('2d'), [w, h] = fit(c), a = .5 + .5 * Math.sin(t * 6);
  x.fillStyle = '#120b10'; x.fillRect(0, 0, w, h);
  const g = x.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w * .7);
  g.addColorStop(0, `rgba(255,60,60,${.15 + a * .35})`); g.addColorStop(1, 'rgba(13,20,36,0)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.font = `500 ${h * .32 | 0}px "IBM Plex Mono",monospace`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = `rgba(255,254,246,${.6 + a * .4})`;
  x.fillText(`00:${String(30 - Math.floor(t % 30)).padStart(2, '0')}`, w / 2, h / 2);
  for (let i = 0; i < 5; i++) { x.fillStyle = (Math.floor(t * 3) + i) % 2 ? '#ffd400' : '#2a3346'; x.beginPath(); x.arc(w / 2 + (i - 2) * h * .16, h * .82, h * .04, 0, 7); x.fill(); }
}
function artRun(c, t, hs) {
  const x = c.getContext('2d'), [w, h] = fit(c);
  x.imageSmoothingEnabled = false; x.fillStyle = '#0d1424'; x.fillRect(0, 0, w, h);
  const s = Math.max(2, h / 40 | 0);
  for (let i = 0; i < 30; i++) { x.fillStyle = 'rgba(255,254,246,.5)'; x.fillRect(((i * 71 - t * 20 * s) % w + w) % w, (i * 37) % (h * .6), s, s); }
  x.fillStyle = '#2b344a'; x.fillRect(0, h * .78, w, h * .22);
  for (let i = 0; i < 20; i++) { x.fillStyle = '#3d4862'; x.fillRect(((i * 60 - t * 60 * s) % w + w) % w, h * .82 + (i % 3) * s * 2, s * 3, s); }
  const jy = Math.max(0, Math.sin(t * 3)) * h * .25;
  if (hs.ready) x.drawImage(hs.c, w * .25, h * .78 - h * .36 - jy, h * .36, h * .36);
  drawSprite(x, ALIEN[(t * 4 | 0) % 2], w * 1.1 - (t * 120 * s / 2) % (w * 1.3), h * .78 - 10 * s * .8, s * .8);
}
// Returns a stop function. Reduced motion: one still frame, no loop.
function startArt(root) {
  const hs = hoshi(), t0 = performance.now();
  const canvases = { race: root.querySelector('[data-art="race"]'), emerg: root.querySelector('[data-art="emerg"]'), run: root.querySelector('[data-art="run"]') };
  let raf = 0, alive = true;
  const paint = (now) => {
    const t = (now - t0) / 1000;
    artRace(canvases.race, t); artEmerg(canvases.emerg, t); artRun(canvases.run, t, hs);
  };
  const step = (now) => { if (!alive) return; paint(now); raf = requestAnimationFrame(step); };
  if (RM) paint(t0); else raf = requestAnimationFrame(step);
  return () => { alive = false; cancelAnimationFrame(raf); };
}

/* ---------- open and close ---------- */
export function openArcade() {
  if (open) return;
  host = $('#arcHost');
  const modal = $('#arcM');
  if (!host || !modal) return;
  open = true;
  S.modal = true;
  wrap = document.createElement('div');
  wrap.className = 'arcade-mg';
  host.replaceChildren(wrap);
  lastFocus = document.activeElement;
  API.shipFocus?.('game');
  soundOn(true);
  modal.classList.add('on');
  showPicker();
}

export function closeArcade() {
  if (!open) return;
  open = false;
  stopScreen();
  host?.replaceChildren();
  wrap = null;
  S.modal = false;
  $('#arcM')?.classList.remove('on');
  soundOn(false);
  if (lastFocus && lastFocus.isConnected) lastFocus.focus?.({ preventScroll: true });
  lastFocus = null;
}

// Escape goes back one step (game to picker, picker to the ship). Capture phase, so the page's own Escape handler does not also run.
function onKey(e) {
  if (!open || e.key !== 'Escape') return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (screen && screen.classList.contains('pk')) closeArcade(); else showPicker();
}

export function init() {
  API.openArcade = openArcade;
  API.closeArcade = closeArcade;
  const modal = $('#arcM');
  modal?.addEventListener('click', (e) => { if (e.target === modal) closeArcade(); });
  $('#stGame')?.addEventListener('click', openArcade); // idempotent: a second call while open does nothing
  addEventListener('keydown', onKey, true);
}
