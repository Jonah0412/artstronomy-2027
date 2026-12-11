// Advertising: "Cut a 15 second ad" (Ad Cut). Port of test page v12 lines 1675-1746.
// Tap-only ad editor: put three clips on the timeline (hook, show, date), reorder, pick music and a tagline, press Play,
// then see a star score and a views count (+5 bonus for a matching story).
import { RM, asset } from '../core.js';
import { loop } from '../lib/game-utils.js';

const CL = [
  { k: 'star', n: 'Shooting star', r: 'hook' }, { k: 'alarm', n: '3 AM alarm', r: 'hook' },
  { k: 'hoshi', n: 'Hoshi waves', r: 'show' }, { k: 'gal', n: 'Student work', r: 'show' },
  { k: 'cta', n: 'Date and place', r: 'cta' }, { k: 'logo', n: 'Spinning logo', r: 'weak' },
];
const MUS = [['Dreamy synth', 10], ['Big drums', 6], ['No music', 0]];
const TAG = [['Four years. One sky.', 15], ['Made at 3 AM. Worth it.', 15], ['Buy now!', 0]];
const ROLE = { hook: 'HOOK', show: 'SHOW', cta: 'CALL TO ACTION', weak: 'FILLER' };
const CLIP = 3, DUR = CLIP * 3;

export default function start(body, done) {
  const im = (src) => { const i = new Image(); i.src = src; return i; };
  const IMG = {
    h: im(asset('hoshi-happy.webp')), d: im(asset('hoshi-delighted.webp')),
    g: [im(asset('project-graphic-design.webp')), im(asset('project-animation.webp')), im(asset('project-web-publishing.webp'))],
    w: im(asset('wordmark.svg')),
  };
  let tl = [null, null, null], sel = -1, mus = 0, tag = 0, play = -1, ac = null, stopAud = null, fin = false, prevK = 'star', T = 0, res = null;

  body.innerHTML = `<p class="ghint">Make a 15 second ad: hook, show, then the date</p>
  <div class="ae"><div class="aeL">
    <div class="aeV"><canvas id="aeCv" aria-label="Ad preview"></canvas><div class="aeTag" id="aeTag"></div><div class="aeBar"><i id="aeProg"></i></div><div class="aeRes" id="aeRes" hidden></div></div>
    <div class="aeTL" id="aeTL"></div>
  </div><div class="aePanel">
    <div class="amBrief"><div class="amK">CLIENT BRIEF</div><div class="amC">ARTStronomy 2026</div><p>Make students and lecturers walking past stop, feel the late nights, and come to the show from 18 to 20 Dec.</p></div>
    <div class="amG"><div class="lab">CLIPS · TAP TO ADD</div><div class="aeLib" id="aeLib">${CL.map((c, i) => `<button data-c="${i}"><canvas width="96" height="54"></canvas><span>${c.n}</span></button>`).join('')}</div></div>
    <div class="amG"><div class="lab">MUSIC</div><div class="amO" id="aeMus">${MUS.map((m, i) => `<button data-m="${i}" class="${i ? '' : 'sel'}" aria-pressed="${!i}">${m[0]}</button>`).join('')}</div></div>
    <div class="amG"><div class="lab">TAGLINE</div><div class="amO" id="aeTagO">${TAG.map((m, i) => `<button data-t="${i}" class="${i ? '' : 'sel'}" aria-pressed="${!i}">${m[0]}</button>`).join('')}</div></div>
    <button class="amGo" id="aePlay" disabled>Play your ad</button>
  </div></div>`;

  const $b = (q) => body.querySelector(q), cv = $b('#aeCv');
  let W = 0, H = 0, x = null;
  const fit = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); };
  fit();
  const ro = new ResizeObserver(fit); ro.observe(cv);

  // scenes: u goes 0..1 over one clip
  const STARS = Array.from({ length: 60 }, () => [Math.random(), Math.random(), Math.random()]);
  function sky(c, w, h, t) {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0d1424'); g.addColorStop(1, '#1b2440'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    STARS.forEach(([a, b, z]) => { c.globalAlpha = .3 + .7 * Math.abs(Math.sin((RM ? 0 : t) * 2 + z * 9)); c.fillStyle = '#fffef6'; c.fillRect(a * w, b * h, 1 + z * 1.4, 1 + z * 1.4); });
    c.globalAlpha = 1;
  }
  function txt(c, s, xx, yy, sz, col, f = 'Fraunces,serif', al = 'center') { c.font = `400 ${sz}px ${f}`; c.textAlign = al; c.textBaseline = 'middle'; c.fillStyle = col; c.fillText(s, xx, yy); }
  function scene(c, k, w, h, u, t) {
    c.save(); sky(c, w, h, t); const m = Math.min(w, h);
    if (k === 'star') {
      const p = Math.min(1, u * 1.6), sx = w * (1.1 - p * 1.2), sy = h * (.1 + p * .5);
      const g = c.createLinearGradient(sx, sy, sx + w * .3, sy - h * .18); g.addColorStop(0, '#fff6c8'); g.addColorStop(1, 'rgba(255,212,0,0)');
      c.strokeStyle = g; c.lineWidth = Math.max(2, m * .025); c.lineCap = 'round'; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + w * .3, sy - h * .18); c.stroke();
      c.fillStyle = '#fff'; c.beginPath(); c.arc(sx, sy, m * .02, 0, 7); c.fill();
      if (u > .55) { c.globalAlpha = Math.min(1, (u - .55) * 4); txt(c, 'Look up.', w / 2, h * .72, m * .13, '#fffef6'); }
    }
    else if (k === 'alarm') {
      const sh = (u < .6 && !RM) ? Math.sin(t * 60) * m * .02 : 0;
      c.translate(w / 2 + sh, h * .45); c.fillStyle = '#ff6b5b'; c.beginPath(); c.arc(0, 0, m * .24, 0, 7); c.fill();
      c.fillStyle = '#fffef6'; c.beginPath(); c.arc(0, 0, m * .2, 0, 7); c.fill();
      c.strokeStyle = '#0d1424'; c.lineWidth = m * .025; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -m * .14); c.moveTo(0, 0); c.lineTo(m * .1, m * .02); c.stroke();
      c.restore(); c.save(); txt(c, '3:00 AM', w / 2, h * .85, m * .11, '#ffd400', '"IBM Plex Mono",monospace');
    }
    else if (k === 'hoshi') {
      const b = RM ? 0 : Math.sin(t * 3) * m * .04, s = m * .55 * (.85 + .15 * Math.min(1, u * 3));
      if (IMG.h.complete && IMG.h.naturalWidth) c.drawImage(IMG.h, w / 2 - s / 2, h * .48 - s / 2 + b, s, s);
      for (let i = 0; i < 8; i++) { const a = t * 1.2 + i * .8, r = m * .34; c.fillStyle = '#ffd400'; c.globalAlpha = .5 + .5 * Math.sin(t * 4 + i); c.fillRect(w / 2 + Math.cos(a) * r, h * .48 + Math.sin(a) * r * .6, 3, 3); }
      c.globalAlpha = 1;
    }
    else if (k === 'gal') {
      IMG.g.forEach((g, i) => {
        const p = Math.min(1, Math.max(0, u * 2.2 - i * .35)), e = 1 - Math.pow(1 - p, 3), cw = w * .26, ch = cw * .72, cx = w * (.2 + i * .3) - cw / 2, cy = h * .42 - ch / 2 + (1 - e) * h * .6;
        c.globalAlpha = e; c.fillStyle = '#fffef6'; c.fillRect(cx - 4, cy - 4, cw + 8, ch + 20);
        if (g.complete && g.naturalWidth) c.drawImage(g, cx, cy, cw, ch);
        else { c.fillStyle = ['#ffd400', '#8b6cf0', '#56c6b5'][i]; c.fillRect(cx, cy, cw, ch); }
      });
      c.globalAlpha = 1; if (u > .6) txt(c, '22 graduating artists', w / 2, h * .86, m * .08, '#fffef6');
    }
    else if (k === 'cta') {
      const r = m * (.1 + u * .5); c.strokeStyle = 'rgba(255,212,0,' + (1 - u) + ')'; c.lineWidth = 3; c.beginPath(); c.arc(w / 2, h / 2, r, 0, 7); c.stroke();
      txt(c, '18 to 20 Dec', w / 2, h * .4, m * .15, '#ffd400'); txt(c, 'GMBB · LEVEL 5 · FREE ENTRY', w / 2, h * .62, m * .06, '#fffef6', '"IBM Plex Mono",monospace');
    }
    else if (k === 'logo') {
      c.translate(w / 2, h / 2); c.rotate(t * 2); const s = m * .5;
      if (IMG.w.complete && IMG.w.naturalWidth) c.drawImage(IMG.w, -s / 2, -s * .15, s, s * .3); else txt(c, 'ARTSTRONOMY', 0, 0, m * .08, '#fffef6');
    }
    c.restore();
  }

  // library thumbnails
  body.querySelectorAll('#aeLib button').forEach((b) => { const k = CL[+b.dataset.c].k, c2 = b.querySelector('canvas').getContext('2d'); const dr = () => scene(c2, k, 96, 54, .8, 1.3); dr(); setTimeout(dr, 600); });

  const drawTL = () => {
    $b('#aeTL').innerHTML = tl.map((ci, i) => {
      const c = ci === null ? null : CL[ci];
      return `<div class="aeS${c ? ' f' : ''}${sel === i ? ' sel' : ''}" data-s="${i}"><span class="aeN">${['0:00', '0:05', '0:10'][i]}</span>${c ? `<button class="aeSel" data-s="${i}" aria-label="Clip ${i + 1}: ${c.n}"><b>${c.n}</b><small>${ROLE[c.r]}</small></button><div class="aeAct"><button data-mv="-1" data-s="${i}" aria-label="Move earlier" ${i ? '' : 'disabled'}>‹</button><button data-mv="1" data-s="${i}" aria-label="Move later" ${i < 2 ? '' : 'disabled'}>›</button><button data-rm="${i}" aria-label="Remove clip">×</button></div>` : `<em>Empty · tap a clip</em>`}</div>`;
    }).join('');
    $b('#aePlay').disabled = tl.some((v) => v === null) || play >= 0;
  };
  const onLib = (e) => {
    const b = e.target.closest('button'); if (!b || play >= 0) return;
    const ci = +b.dataset.c; prevK = CL[ci].k; let s = tl.indexOf(null); if (s < 0) s = sel >= 0 ? sel : 2;
    tl[s] = ci; sel = -1; res = null; $b('#aeRes').hidden = true; drawTL();
    b.animate?.([{ transform: 'scale(.92)' }, { transform: 'none' }], { duration: 220 });
  };
  const onTL = (e) => {
    if (play >= 0) return; const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.rm !== undefined) { tl[+b.dataset.rm] = null; sel = -1; }
    else if (b.dataset.mv) { const i = +b.dataset.s, j = i + (+b.dataset.mv); [tl[i], tl[j]] = [tl[j], tl[i]]; sel = j; }
    else if (b.classList.contains('aeSel')) { const i = +b.dataset.s; sel = sel === i ? -1 : i; prevK = CL[tl[i]].k; }
    drawTL();
  };
  const opt = (id, set) => $b(id).onclick = (e) => {
    const b = e.target.closest('button'); if (!b || play >= 0) return;
    set(b); b.parentElement.querySelectorAll('button').forEach((o) => { o.classList.toggle('sel', o === b); o.setAttribute('aria-pressed', o === b); });
  };
  $b('#aeLib').addEventListener('click', onLib);
  $b('#aeTL').addEventListener('click', onTL);
  opt('#aeMus', (b) => mus = +b.dataset.m);
  opt('#aeTagO', (b) => tag = +b.dataset.t);

  // original synth music, made live with Web Audio (no recordings)
  function music(dur) {
    try {
      const A = window.AudioContext || window.webkitAudioContext; if (!A || mus === 2) return;
      ac = ac || new A(); ac.resume?.();
      const t0 = ac.currentTime + .05, out = ac.createGain(); out.gain.value = .18; out.connect(ac.destination);
      const note = (f, at, len, type = 'sine', v = .5) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .03); g.gain.exponentialRampToValueAtTime(.001, at + len); o.connect(g); g.connect(out); o.start(at); o.stop(at + len + .05); };
      if (mus === 0) { const CH = [[220, 277.2, 329.6], [196, 246.9, 293.7], [174.6, 220, 261.6], [196, 246.9, 329.6]]; for (let b = 0; b * 2.25 < dur; b++) { CH[b % 4].forEach((f) => note(f, t0 + b * 2.25, 2.4, 'triangle', .22)); for (let k = 0; k < 6; k++) note(CH[b % 4][k % 3] * 2, t0 + b * 2.25 + k * .375, .4, 'sine', .18); } }
      else { for (let b = 0; b * .5 < dur; b++) { const at = t0 + b * .5; const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(140, at); o.frequency.exponentialRampToValueAtTime(40, at + .25); g.gain.setValueAtTime(.9, at); g.gain.exponentialRampToValueAtTime(.001, at + .3); o.connect(g); g.connect(out); o.start(at); o.stop(at + .32); if (b % 2) note(1800, at + .25, .06, 'square', .06); } }
      stopAud = () => { try { out.gain.setTargetAtTime(0, ac.currentTime, .1); } catch (_) { /* context closed */ } };
    } catch (_) { /* no audio here: the ad plays silently */ }
  }

  const onPlay = () => {
    if (tl.some((v) => v === null) || play >= 0) return;
    play = 0; sel = -1; drawTL(); $b('#aeRes').hidden = true; body.querySelector('.ae').classList.add('playing'); music(DUR);
  };
  $b('#aePlay').addEventListener('click', onPlay);

  function score() {
    const r = tl.map((i) => CL[i].r); let o = 0; const why = [];
    o += r[0] === 'hook' ? 25 : 0; o += r[1] === 'show' ? 25 : 0; o += r[2] === 'cta' ? 25 : 0;
    if (r[0] !== 'hook') why.push('Open with a hook so people stop.'); if (r[1] !== 'show') why.push('Show the work in the middle.'); if (r[2] !== 'cta') why.push('End on the date and place, or nobody knows when to come.');
    o += MUS[mus][1]; o += TAG[tag][1]; if (mus === 2) why.push('Music makes people feel it.'); if (tag === 2) why.push('"Buy now!" does not fit a free show.');
    const bonus = CL[tl[0]].k === 'alarm' && tag === 1; if (bonus) o += 5;
    o = Math.min(100, o);
    return { o, why, bonus };
  }
  function finish() {
    play = -1; body.querySelector('.ae').classList.remove('playing'); stopAud?.(); res = score();
    const st = res.o >= 85 ? 3 : res.o >= 60 ? 2 : 1, views = Math.round(res.o * res.o * 1.7 + 40);
    const R = $b('#aeRes');
    R.innerHTML = `<div class="aeStars">${'★'.repeat(st)}<span>${'★'.repeat(3 - st)}</span></div><b>${res.o}<small> / 100</small></b><p>${res.o >= 85 ? 'The hallway stopped to watch.' : res.o >= 60 ? 'People noticed it.' : 'Most people walked past.'} ${views.toLocaleString()} views on the lobby screen.</p>${res.bonus ? '<p class="aeBonus">Bonus: the 3 AM alarm and the 3 AM tagline tell one story. +5</p>' : ''}${res.why.length ? `<p class="aeTip">${res.why[0]}</p>` : ''}<div class="amRow"><button class="amAlt" id="aeEdit">Edit again</button><button class="amGo" id="aeDone">${fin ? 'Done' : 'Publish it'}</button></div>`;
    R.hidden = false;
    $b('#aeEdit').onclick = () => { R.hidden = true; drawTL(); };
    $b('#aeDone').onclick = () => { R.hidden = true; if (!fin) { fin = true; setTimeout(done, 200); } };
    drawTL();
  }
  drawTL();

  const stopL = loop((dt) => {
    T += dt; let k = prevK, u = (T * .4) % 1; $b('#aeTag').classList.remove('on');
    if (play >= 0) {
      play += dt; const ci = Math.min(2, Math.floor(play / CLIP)); k = CL[tl[ci]].k; u = (play - ci * CLIP) / CLIP;
      $b('#aeProg').style.width = (Math.min(1, play / DUR) * 100).toFixed(1) + '%';
      body.querySelectorAll('.aeS').forEach((s, i) => s.classList.toggle('now', i === ci));
      if (play > DUR - 1.6) { const tg = $b('#aeTag'); tg.textContent = TAG[tag][0]; tg.classList.add('on'); }
      if (play >= DUR) { finish(); return; }
    }
    else $b('#aeProg').style.width = '0%';
    if (!x || !W) return;
    x.clearRect(0, 0, W, H); scene(x, k, W, H, u, T);
    if (play < 0 && !res) { x.fillStyle = 'rgba(13,20,36,.55)'; x.fillRect(0, H - 26, W, 26); txt(x, 'PREVIEW · ' + CL.find((c) => c.k === k).n.toUpperCase(), 12, H - 13, 11, '#fffef6', '"IBM Plex Mono",monospace', 'left'); }
  });
  return () => {
    stopL(); ro.disconnect(); stopAud?.();
    $b('#aeLib')?.removeEventListener('click', onLib); $b('#aeTL')?.removeEventListener('click', onTL);
    try { ac?.close(); } catch (_) { /* already closed */ }
  };
}
