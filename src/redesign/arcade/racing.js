// Cosmic Racing: three levels, steer with a finger, the mouse or the arrow keys. The ranking (names and points)
// is kept on this device only, in localStorage. No server, no analytics.
import { RM, clamp } from '../core.js';
import { rnd, pick, esc, tone, fit, planet, ship, timers } from './kit.js';

const RKEY = 'artstronomy-cosmic-racing-ranking';
let memRank = [], canStore = true;

export function loadRank() {
  try {
    const v = JSON.parse(localStorage.getItem(RKEY) || '[]');
    return Array.isArray(v) ? v.filter((r) => r && typeof r.name === 'string' && typeof r.score === 'number').slice(0, 10) : [];
  } catch (e) { canStore = false; return memRank; }
}
export function saveRank(name, score) {
  const list = loadRank().map((r) => ({ name: r.name, score: r.score }));
  const me = { name: name.slice(0, 16), score: Math.round(score) };
  list.push(me); list.sort((a, b) => b.score - a.score);
  const top = list.slice(0, 10), pos = top.indexOf(me);
  try { localStorage.setItem(RKEY, JSON.stringify(top)); } catch (e) { canStore = false; memRank = top; }
  return { top, pos };
}
export function rankHTML(list, pos) {
  return `<h3 class="mono">Cosmic Racing ranking</h3>${list.length ? `<ol>${list.map((r, i) => `<li class="${i === pos ? 'me' : ''}"><span>${esc(r.name)}</span><b>${r.score.toLocaleString()}</b></li>`).join('')}</ol>` : '<p class="none">No runs yet. Be the first name on the board.</p>'}<small>${canStore ? 'Saved on this device only. A shared ranking for every visitor needs a small server later.' : 'This preview cannot save the ranking, so it resets when the page reloads. The real site keeps it on the device.'}</small>`;
}
export function drawRank(el, pos) { el.innerHTML = rankHTML(loadRank(), pos); }

const LV = [{ n: 'Easy', v: .42, rate: 1.1, big: .12, comet: 0, mult: 1 }, { n: 'Medium', v: .62, rate: 1.7, big: .16, comet: .12, mult: 2 }, { n: 'Hard', v: .85, rate: 2.4, big: .2, comet: .25, mult: 3 }];
const LEN = 32;

export function start(stage, { goPicker }) {
  const T = timers();
  stage.innerHTML = '<canvas class="race-cv" aria-label="Cosmic Racing track"></canvas><div class="hud"><span class="hud-lv">EASY</span><span class="hud-lives"></span><span class="hud-score">0</span><div class="tbar"><i class="hud-t"></i></div></div><div class="over"></div>';
  const cv = stage.querySelector('canvas'), x = cv.getContext('2d');
  const over = stage.querySelector('.over');
  const elLv = stage.querySelector('.hud-lv'), elLives = stage.querySelector('.hud-lives'), elScore = stage.querySelector('.hud-score'), elT = stage.querySelector('.hud-t');
  let W = 1, H = 1, D = 1, raf = 0, st = null, name = '', keys = {}, alive = false, active = true;

  function reset(lv, keep) {
    st = { lv, t: 0, score: keep ? st.score : 0, lives: keep ? st.lives : 3, px: .5, tx: .5, inv: 0, obs: [], stars: [], bg: [], spawn: 0, sspawn: .8, shake: 0, dust: [] };
    for (let i = 0; i < 70; i++) st.bg.push({ x: Math.random(), y: Math.random(), z: rnd(.2, 1) });
    elLv.textContent = LV[lv].n.toUpperCase();
  }
  function resize() { [W, H, D] = fit(cv); }
  function dlg(html) {
    over.innerHTML = `<div class="dlg">${html}</div>`; over.classList.add('on');
    const f = over.querySelector('input,button'); if (f) T.later(() => f.focus({ preventScroll: true }), 40);
  }
  function intro() {
    alive = false;
    dlg(`<span class="mono">Cosmic Racing · 3 levels</span><h3>Ready to <em style="color:#b38f00">race</em>?</h3><ol class="how"><li><span><b>Steer:</b> drag your finger or mouse left and right, or use the arrow keys.</span></li><li><span><b>Dodge</b> rocks, planets and comets. Three hits and the run ends.</span></li><li><span><b>Grab gold stars</b> for points. After each level, choose to keep going or save your score.</span></li></ol>
      <div class="lv"><span>EASY</span><span>MEDIUM</span><span>HARD</span></div><label for="rName">Your name for the ranking</label><input id="rName" class="rname" maxlength="16" autocomplete="off" placeholder="Name" value="${esc(name)}"><div class="row"><button class="pill rgo">Start racing</button></div>`);
    const input = over.querySelector('.rname');
    const go2 = () => {
      const v = input.value.trim().replace(/\s+/g, ' ');
      if (!v) { input.focus(); input.style.borderColor = '#ff6b5b'; return; }
      name = v.slice(0, 16); over.classList.remove('on'); reset(0); countdown();
    };
    over.querySelector('.rgo').onclick = go2;
    input.onkeydown = (e) => { if (e.key === 'Enter') go2(); };
  }
  function countdown() {
    let n = 3; alive = false;
    const tick = () => {
      if (!st) return;
      if (n === 0) { alive = true; tone(880, .25, 'square', .06); return; }
      tone(440, .15, 'square', .05); st.cd = n; n--; T.later(tick, 650);
    };
    st.cd = 3; tick();
  }
  function spawn() {
    const L = LV[st.lv], r = Math.random();
    if (r < L.big) {
      const rad = rnd(.07, .11) * Math.min(W, H * 1.2);
      st.obs.push({ k: 'planet', x: rnd(.15, .85) * W, y: -rad * 2, r: rad, col: pick(['#3e7bef', '#ff6b5b', '#8b6cf0', '#56c6b5']), ring: Math.random() < .5, vy: .7, vx: 0 });
    } else if (r < L.big + L.comet) {
      const fromL = Math.random() < .5;
      st.obs.push({ k: 'comet', x: fromL ? -20 : W + 20, y: rnd(.05, .4) * H, r: .018 * Math.min(W, H * 1.2) + 6, vx: (fromL ? 1 : -1) * rnd(.25, .4) * W, vy: .9 });
    } else {
      const rad = rnd(.022, .042) * Math.min(W, H * 1.2) + 6, pts = [];
      for (let i = 0; i < 8; i++) pts.push(rnd(.75, 1.15));
      st.obs.push({ k: 'rock', x: rnd(.06, .94) * W, y: -rad * 2, r: rad, pts, rot: rnd(0, 6), vr: rnd(-2, 2), vy: rnd(.9, 1.2), vx: rnd(-.04, .04) * W });
    }
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!st) return;
    const dt = Math.min(.05, (now - (st.last || now)) / 1000); st.last = now;
    resize();
    const L = LV[st.lv], sp = L.v * H, s = Math.min(W, H * 1.2) * .05;
    if (alive) {
      st.t += dt;
      const kx = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
      if (kx) st.tx = clamp(st.tx + kx * dt * .9, .05, .95);
      st.px += (st.tx - st.px) * (1 - Math.exp(-dt * 10));
      st.spawn -= dt; if (st.spawn <= 0) { spawn(); st.spawn = 1 / L.rate * rnd(.6, 1.3); }
      st.sspawn -= dt; if (st.sspawn <= 0) { st.stars.push({ x: rnd(.08, .92) * W, y: -20, a: 0 }); st.sspawn = rnd(.7, 1.6); }
      st.score += dt * 10 * L.mult; if (st.inv > 0) st.inv -= dt;
      const sx = st.px * W, sy = H * .8;
      for (const o of st.obs) {
        o.y += o.vy * sp * dt; o.x += o.vx * dt; if (o.k === 'rock') o.rot += o.vr * dt;
        if (st.inv <= 0 && Math.hypot(o.x - sx, o.y - sy) < o.r + s * .55) {
          st.lives--; st.inv = 1.4; st.shake = RM ? 0 : .4; tone(110, .4, 'sawtooth', .1, 50);
          for (let i = 0; i < 18; i++) st.dust.push({ x: sx, y: sy, vx: rnd(-1, 1) * 200, vy: rnd(-1, 1) * 200, l: rnd(.4, .9) });
          if (st.lives <= 0) { end(false); break; }
        }
      }
      for (const o of st.stars) {
        o.y += sp * dt * 1.05; o.a += dt * 3;
        if (!o.got && Math.hypot(o.x - sx, o.y - sy) < s * 1.1) { o.got = 1; st.score += 50 * L.mult; tone(1320, .18, 'triangle', .06, 1760); }
      }
      st.obs = st.obs.filter((o) => o.y < H + o.r * 3 && o.x > -80 && o.x < W + 80);
      st.stars = st.stars.filter((o) => !o.got && o.y < H + 30);
      if (alive && st.t >= LEN) levelDone();
    }
    st.shake = Math.max(0, st.shake - dt);
    draw(dt, sp, s);
    elScore.textContent = Math.round(st.score).toLocaleString();
    elLives.textContent = '♥'.repeat(Math.max(0, st.lives)) + '♡'.repeat(Math.max(0, 3 - st.lives));
    elT.style.width = `${clamp(st.t / LEN, 0, 1) * 100}%`;
  }
  function draw(dt, sp, s) {
    const k = st.shake * 14;
    x.setTransform(1, 0, 0, 1, rnd(-k, k), rnd(-k, k));
    x.fillStyle = '#0d1424'; x.fillRect(-20, -20, W + 40, H + 40);
    for (const b of st.bg) {
      b.y += dt * sp / H * b.z * (alive ? 1 : .15); if (b.y > 1) { b.y = 0; b.x = Math.random(); }
      x.fillStyle = `rgba(255,254,246,${b.z * .8})`; x.fillRect(b.x * W, b.y * H, 1.5 * D * b.z + .5, (alive ? 6 : 1.5) * D * b.z);
    }
    for (const o of st.obs) {
      if (o.k === 'planet') planet(x, o.x, o.y, o.r, o.col, o.ring);
      else if (o.k === 'comet') {
        const g = x.createLinearGradient(o.x, o.y, o.x - Math.sign(o.vx) * o.r * 6, o.y - o.r * 3);
        g.addColorStop(0, 'rgba(255,254,246,.9)'); g.addColorStop(1, 'rgba(86,198,181,0)');
        x.strokeStyle = g; x.lineWidth = o.r * 1.2; x.lineCap = 'round';
        x.beginPath(); x.moveTo(o.x, o.y); x.lineTo(o.x - Math.sign(o.vx) * o.r * 6, o.y - o.r * 3); x.stroke();
        x.fillStyle = '#fffef6'; x.beginPath(); x.arc(o.x, o.y, o.r * .7, 0, 7); x.fill();
      } else {
        x.save(); x.translate(o.x, o.y); x.rotate(o.rot);
        x.fillStyle = '#5b6577'; x.strokeStyle = '#7d8799'; x.lineWidth = 2;
        x.beginPath(); o.pts.forEach((p, i) => { const a = i / o.pts.length * Math.PI * 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * o.r * p, Math.sin(a) * o.r * p); });
        x.closePath(); x.fill(); x.stroke();
        x.fillStyle = '#3d4862'; x.beginPath(); x.arc(o.r * .2, -o.r * .15, o.r * .22, 0, 7); x.fill();
        x.restore();
      }
    }
    for (const o of st.stars) {
      x.save(); x.translate(o.x, o.y); x.rotate(o.a);
      x.fillStyle = '#ffd400'; x.shadowColor = '#ffd400'; x.shadowBlur = 12;
      x.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? s * .18 : s * .45, a = i / 8 * Math.PI * 2; x[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      x.fill(); x.restore();
    }
    st.dust = st.dust.filter((p) => (p.l -= dt) > 0);
    for (const p of st.dust) { p.x += p.vx * dt; p.y += p.vy * dt; x.fillStyle = `rgba(255,107,91,${p.l})`; x.fillRect(p.x, p.y, 3 * D, 3 * D); }
    ship(x, st.px * W, H * .8, s, st.inv > 0 && Math.floor(st.inv * 10) % 2 === 0);
    if (!alive && st.cd && !over.classList.contains('on')) {
      x.fillStyle = '#fffef6'; x.font = `400 ${Math.min(W, H) * .22 | 0}px Fraunces,serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(String(st.cd), W / 2, H * .42);
    }
  }
  function levelDone() {
    alive = false; const L = LV[st.lv];
    st.score += 200 * L.mult; tone(660, .15, 'triangle', .07); T.later(() => tone(990, .3, 'triangle', .07), 150);
    if (st.lv === 2) { end(true); return; }
    dlg(`<span class="mono">${L.n} cleared</span><h3>${Math.round(st.score).toLocaleString()} points</h3><p>Nice flying, ${esc(name)}. ${LV[st.lv + 1].n} is faster, with more rocks${st.lv === 0 ? ' and comets' : ''}. Keep going?</p><div class="row"><button class="pill rnext">Keep going to ${LV[st.lv + 1].n}</button><button class="pill ghost rstop">Stop and save</button></div>`);
    over.querySelector('.rnext').onclick = () => {
      over.classList.remove('on'); const lives = st.lives, score = st.score;
      reset(st.lv + 1, true); st.lives = lives; st.score = score; countdown();
    };
    over.querySelector('.rstop').onclick = () => end(true, true);
  }
  function end(won, stopped) {
    alive = false; const r = saveRank(name, st.score);
    dlg(`<span class="mono">${won && !stopped ? 'All three levels cleared' : stopped ? 'Run saved' : 'Out of shields'}</span><h3>${Math.round(st.score).toLocaleString()} points</h3><p>${r.pos >= 0 ? `${esc(name)}, you are number ${r.pos + 1} on the ranking.` : `${esc(name)}, not on the top ten this time.`}</p><div class="rank">${rankHTML(r.top, r.pos)}</div><div class="row"><button class="pill ragain">Race again</button><button class="pill ghost rpick">Other games</button></div>`);
    over.querySelector('.ragain').onclick = () => { over.classList.remove('on'); reset(0); countdown(); };
    over.querySelector('.rpick').onclick = () => goPicker();
  }

  const kd = (e) => {
    if (!active) return;
    if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { keys[e.key] = 1; e.preventDefault(); }
    if (e.key === 'a' || e.key === 'd') { if (e.target.tagName !== 'INPUT') keys[e.key] = 1; }
  };
  const ku = (e) => { keys[e.key] = 0; };
  function ptr(e) { if (!st) return; const r = cv.getBoundingClientRect(); st.tx = clamp((e.clientX - r.left) / r.width, .05, .95); }
  const down = (e) => { cv.setPointerCapture?.(e.pointerId); ptr(e); };
  const move = (e) => { if (e.buttons || e.pointerType === 'touch') ptr(e); };

  addEventListener('keydown', kd); addEventListener('keyup', ku);
  cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move);

  resize(); reset(0); intro();
  raf = requestAnimationFrame(frame);

  return () => {
    active = false; cancelAnimationFrame(raf); T.clear();
    removeEventListener('keydown', kd); removeEventListener('keyup', ku);
    cv.removeEventListener('pointerdown', down); cv.removeEventListener('pointermove', move);
    alive = false; st = null; keys = {};
    stage.replaceChildren();
  };
}
