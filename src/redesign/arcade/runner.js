// Hoshi Adventure: an endless pixel run. Jump with space, the up arrow, a tap or a press on the stage; hold for a higher jump.
// The best run is kept on this device (localStorage).
import { hoshi, drawSprite, tone, timers, ALIEN, ALIEN2, ROCK, ROCK2 } from './kit.js';

const W = 300, H = 110, GY = 92;
const BEST_KEY = 'artstronomy-hoshi-best';

export function start(stage) {
  const T = timers();
  const HS = hoshi();
  let best = 0;
  try { best = +localStorage.getItem(BEST_KEY) || 0; } catch (e) { best = 0; }

  stage.innerHTML = '<div class="rwrap"><canvas class="px" width="300" height="110" aria-label="Hoshi Adventure. Press space or tap to jump."></canvas><p class="tip">Space, up arrow or tap to jump · hold for a higher jump</p></div><div class="over"></div>';
  const cv = stage.querySelector('canvas.px'), x = cv.getContext('2d');
  const over = stage.querySelector('.over');

  let st = null, raf = 0, active = true;

  function reset() {
    st = { mode: 'ready', t: 0, v: 95, dist: 0, y: GY, vy: 0, ground: true, obs: [], next: 1.2, stars: [], blink: 0, dead: 0, fall: false, last: 0 };
    for (let i = 0; i < 40; i++) st.stars.push({ x: Math.random() * W, y: Math.random() * 60, z: Math.random() < .3 ? 2 : 1 });
  }
  function jump() {
    if (over.classList.contains('on') || !st) return;
    if (st.mode === 'ready') { st.mode = 'play'; tone(660, .08, 'square', .04); }
    if (st.mode === 'over') { if (st.dead > .4) { reset(); st.mode = 'play'; } return; }
    if (st.ground && st.mode === 'play') { st.vy = -190; st.ground = false; tone(520, .12, 'square', .04, 780); }
  }
  function release() { if (st && st.vy < -70) st.vy = -70; }
  function spawn() {
    const r = Math.random(), sc = st.dist / 5;
    if (r < .28 && sc > 60) { const w = 18 + Math.random() * (sc > 300 ? 16 : 8) | 0; st.obs.push({ k: 'crater', x: W + 4, w }); }
    else if (r < .6) { const big = Math.random() < .5; st.obs.push({ k: 'alien', x: W + 4, spr: big ? ALIEN : ALIEN2, w: big ? 12 : 10, h: big ? 9 : 7 }); }
    else { const big = Math.random() < .5; st.obs.push({ k: 'rock', x: W + 4, spr: big ? ROCK : ROCK2, w: big ? 10 : 6, h: big ? 6 : 4 }); }
    st.next = Math.max(.8, 1.3 - st.v / 500) + Math.random() * .7;
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!st) return;
    const dt = Math.min(.05, (now - (st.last || now)) / 1000); st.last = now;
    if (st.mode === 'play') {
      st.t += dt; st.v = Math.min(220, 95 + st.t * 3); st.dist += st.v * dt;
      st.next -= dt; if (st.next <= 0) spawn();
      st.vy += 520 * dt; st.y += st.vy * dt;
      const hx = 40, hw = 14;
      const overGap = st.obs.some((o) => o.k === 'crater' && hx + 4 > o.x && hx + hw - 4 < o.x + o.w);
      if (st.fall) { if (st.y > GY + 8) die(); }
      else if (st.y >= GY) {
        if (overGap) { st.fall = true; st.ground = false; st.vy = Math.max(st.vy, 70); }
        else { st.y = GY; st.vy = 0; st.ground = true; }
      }
      for (const o of st.obs) {
        o.x -= st.v * dt;
        if (o.k !== 'crater') {
          const ox = o.x + 1, ow = o.w * 1 - 2, oy = GY - o.h;
          if (hx + 3 < ox + ow && hx + hw - 3 > ox && st.y - 4 > oy) die();
        }
      }
      st.obs = st.obs.filter((o) => o.x + (o.w || 0) > -10);
      if (Math.floor(st.dist / 5 / 100) > Math.floor((st.dist - st.v * dt) / 5 / 100)) tone(990, .1, 'triangle', .04);
    } else if (st.mode === 'over') st.dead += dt;
    draw(dt, HS);
  }
  function die() {
    if (st.mode !== 'play') return;
    st.mode = 'over'; st.dead = 0; tone(200, .4, 'square', .06, 60);
    const sc = Math.floor(st.dist / 5);
    if (sc > best) { best = sc; try { localStorage.setItem(BEST_KEY, String(best)); } catch (e) { /* ranking stays in memory */ } }
  }
  function draw(dt, HSimg) {
    x.imageSmoothingEnabled = false;
    x.fillStyle = '#0d1424'; x.fillRect(0, 0, W, H);
    const mv = st.mode === 'play' ? st.v * dt : 0;
    for (const s of st.stars) { s.x -= mv * .05 * s.z; if (s.x < 0) s.x += W; x.fillStyle = s.z > 1 ? '#fffef6' : 'rgba(255,254,246,.5)'; x.fillRect(s.x | 0, s.y | 0, 1, 1); }
    // ringed planet in the distance
    const px = ((230 - st.dist * .02) % 380 + 380) % 380 - 40;
    x.fillStyle = '#3e7bef'; x.fillRect(px + 4, 14, 12, 1); x.fillRect(px + 2, 15, 16, 10); x.fillRect(px + 4, 25, 12, 1);
    x.fillStyle = '#ffd400'; x.fillRect(px - 3, 20, 26, 1); x.fillRect(px, 19, 4, 1); x.fillRect(px + 16, 21, 4, 1);
    // ground with craters cut out
    x.fillStyle = '#2b344a'; x.fillRect(0, GY, W, H - GY);
    x.fillStyle = '#3d4862'; for (let i = 0; i < W; i += 7) { const gx = ((i - st.dist * .9) % W + W) % W; x.fillRect(gx | 0, GY + 3 + (i * 13) % 9, 2, 1); }
    x.fillStyle = '#4a5672'; x.fillRect(0, GY, W, 1);
    for (const o of st.obs) if (o.k === 'crater') { x.fillStyle = '#0d1424'; x.fillRect(o.x | 0, GY, o.w, H - GY); x.fillStyle = '#1b2335'; x.fillRect((o.x | 0) - 2, GY, 2, 3); x.fillRect((o.x + o.w) | 0, GY, 2, 3); }
    for (const o of st.obs) {
      if (o.k === 'alien') drawSprite(x, o.spr[(st.t * 6 | 0) % 2], o.x | 0, GY - o.h);
      if (o.k === 'rock') drawSprite(x, o.spr, o.x | 0, GY - o.spr.length);
    }
    // Hoshi
    const bob = st.ground && st.mode === 'play' ? ((st.t * 10 | 0) % 2) : 0;
    if (HSimg.ready) x.drawImage(HSimg.c, 37, (st.y - 22 - bob) | 0, 22, 22);
    // text
    x.fillStyle = '#fffef6'; x.font = '8px "IBM Plex Mono",monospace'; x.textAlign = 'right';
    x.fillText(`HI ${String(best).padStart(5, '0')}  ${String(Math.floor(st.dist / 5)).padStart(5, '0')}`, W - 6, 12);
    x.textAlign = 'center';
    if (st.mode === 'ready') { x.fillStyle = '#ffd400'; x.font = '10px "IBM Plex Mono",monospace'; x.fillText('PRESS SPACE OR TAP TO RUN', W / 2, 48); }
    if (st.mode === 'over') {
      x.fillStyle = 'rgba(13,20,36,.6)'; x.fillRect(0, 30, W, 34);
      x.fillStyle = '#ff6b5b'; x.font = '11px "IBM Plex Mono",monospace'; x.fillText('HOSHI TRIPPED!', W / 2, 45);
      x.fillStyle = '#fffef6'; x.font = '8px "IBM Plex Mono",monospace'; x.fillText('TAP OR SPACE TO RUN AGAIN', W / 2, 57);
    }
  }

  const isJumpKey = (e) => e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w';
  const kd = (e) => { if (!active || !isJumpKey(e)) return; e.preventDefault(); if (!e.repeat) jump(); };
  const ku = (e) => { if (active && isJumpKey(e)) release(); };
  const pdown = (e) => { if (e.target.closest('button')) return; e.preventDefault(); jump(); };
  const pup = () => release();

  addEventListener('keydown', kd); addEventListener('keyup', ku);
  stage.addEventListener('pointerdown', pdown); stage.addEventListener('pointerup', pup);

  reset();
  over.innerHTML = '<div class="dlg"><span class="mono">Hoshi Adventure · endless</span><h3>Run, <em style="color:#b38f00">Hoshi</em>, run</h3><ol class="how"><li><span><b>Jump:</b> tap the screen, or press space or the up arrow.</span></li><li><span><b>Hold</b> for a higher jump over tall rocks.</span></li><li><span><b>Avoid</b> aliens, rocks and craters. It gets faster the longer you last.</span></li></ol><div class="row"><button class="pill rgo">Start running</button></div></div>';
  over.classList.add('on');
  const go = over.querySelector('.rgo');
  go.onclick = () => { over.classList.remove('on'); };
  T.later(() => go.focus({ preventScroll: true }), 40);
  raf = requestAnimationFrame(frame);

  return () => {
    active = false; cancelAnimationFrame(raf); T.clear();
    removeEventListener('keydown', kd); removeEventListener('keyup', ku);
    stage.removeEventListener('pointerdown', pdown); stage.removeEventListener('pointerup', pup);
    st = null;
    stage.replaceChildren();
  };
}
