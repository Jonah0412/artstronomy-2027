// Meet the Stars: a scroll-driven solar system around Hoshi. Five planets on orbit lines, keys MKEY across MAP..MAPE.
// Planet panel ("Choose a planet": left column on desktop, bottom scroll-snap row at 1024px and below), planet card with
// "See student works" and "Play the game". Test page lines 1201-1245 and 1845. The student works panel and the games are in crew.js.
import { S, P, API, RM, PHONE, $, $$, clamp, lerp, ss, played, busy, asset } from '../core.js';
import { setTarget } from '../scroll.js';
import { show } from '../ui/layers.js';
import { PLANETS, ABOUT } from '../data/planets.js';
import { crewOf } from '../data/students.js';

const TILT = 0.42, MKEY = [0, 0.13, 0.31, 0.49, 0.67, 0.85], ANG = [-0.5, 2.3, 0.9, 3.7, 5.3];
let mF = { w: 1, h: 1, U: 1 };
let W, mapEl, mT = { x: 0, y: 0, z: 1 }, orbDrag = null, hPose = 0;
const ANGo = [0, 0, 0, 0, 0];
// Hoshi changes expression for each orbit (Hoshi expression art, not the sticker pack); tapping Hoshi shows another one
const HEXP = ['happy', 'delighted', 'surprised', 'shy'].map((k) => asset(`hoshi-${k}.webp`));
const HPOSE = [HEXP[0], HEXP[1], HEXP[2], HEXP[3], HEXP[1], HEXP[0]];

function setHoshi(src) {
  const im = $('#hoshiI'); if (im.getAttribute('src') === src) return;
  im.animate([{ transform: 'scale(1)' }, { transform: 'scale(.6) rotate(-10deg)', opacity: 0.3 }], { duration: RM ? 1 : 160, easing: 'ease-in' }).onfinish = () => {
    im.src = src;
    im.animate([{ transform: 'scale(.6) rotate(10deg)', opacity: 0.3 }, { transform: 'scale(1.12)', opacity: 1 }, { transform: 'scale(1)' }], { duration: RM ? 1 : 520, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  };
}

const mR = (i) => mF.U * (0.2 + i * 0.15);
function sizePlanets() {
  const f = $('#map .frame').getBoundingClientRect();
  mF = { w: f.width || innerWidth, h: f.height || innerHeight, U: Math.min(f.width || innerWidth, (f.height || innerHeight) * 1.6) };
  PLANETS.forEach((p, i) => { const R = mR(i); ['#ob', '#oh'].forEach((k) => { const o = $(k + i); o.setAttribute('rx', R.toFixed(1)); o.setAttribute('ry', (R * TILT).toFixed(1)); }); });
}
const mPos = (i) => { const a = ANG[i] + ANGo[i] + S.T * 0.05 / (i + 1), R = mR(i); return [Math.cos(a) * R, Math.sin(a) * R * TILT]; };
function mCam(st) {
  const ph = PHONE();
  if (st < 0) { const z = Math.min(mF.w * 0.45 / mR(4), mF.h * 0.36 / (mR(4) * TILT)); return { fx: 0, fy: 0, z, sx: mF.w / 2, sy: mF.h * 0.56 }; }
  const [x, y] = mPos(st);
  return { fx: x, fy: y, z: ph ? 1.05 : 1.5, sx: ph ? mF.w / 2 : (innerWidth <= 1024 ? mF.w * 0.27 : mF.w * 0.42), sy: ph ? mF.h * 0.4 : mF.h * 0.52 };
}
export function flyTo(i) { if (!S.started) return; setTarget(P.MAP + (P.MAPE - P.MAP) * MKEY[i + 1]); }

function mCard(i) {
  const p = PLANETS[i], n = crewOf(p.k).length, c = $('#mcard'); c.style.setProperty('--pc', p.c);
  c.innerHTML = `<div class="k">ORBIT 0${i + 1} · ${n} STUDENT${n === 1 ? '' : 'S'}${played.has(i) ? ' · ✓ PLAYED' : ''}</div><h3><em>${p.k}</em></h3><p>${ABOUT[i]}</p><div class="acts"><button class="a1" data-a="crew">See student works <span>→</span></button><button class="a2" data-a="game">Play the game <small>${p.game}</small></button></div>`;
  c.dataset.i = i;
}

export function init() {
  W = $('#world'); mapEl = $('#map');
  W.insertAdjacentHTML('beforeend', `<svg class="orbs" width="1" height="1" aria-hidden="true">${PLANETS.map((p, i) => `<ellipse class="orb2" id="ob${i}" style="--c:${p.c}" cx="0" cy="0"/>`).join('')}${PLANETS.map((p, i) => `<ellipse class="ohit" id="oh${i}" data-i="${i}" cx="0" cy="0"/>`).join('')}</svg>` +
    PLANETS.map((p, i) => `<span class="gln" id="gl${i}" style="--c:${p.c}"></span>`).join('') +
    PLANETS.map((p, i) => `<button class="wp hit" id="wp${i}" data-i="${i}" style="--c:${p.c};--s:${p.s}px"><i style="animation-delay:${-i * 1.3}s"></i><span>${p.k}</span><small id="pm${i}"></small></button>`).join(''));
  API.setHoshi = setHoshi; API.flyTo = flyTo; API.refreshMapCard = () => { if (S.mapCur >= 0) mCard(S.mapCur); };

  $('#hoshiC').addEventListener('click', () => {
    hPose = (hPose + 1) % HEXP.length; setHoshi(HEXP[hPose]);
    $$('#hoshiC .halo').forEach((h) => h.animate([{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: RM ? 10 : 700, easing: 'ease-out' }));
  });

  // orbit lines: hover lights the orbit and its planet; drag along an orbit spins the planet around Hoshi; tap flies there
  const orbAng = (e) => { const r = $('#sys').getBoundingClientRect(), lx = (e.clientX - r.left - mT.x) / mT.z, ly = (e.clientY - r.top - mT.y) / mT.z / TILT; return Math.atan2(ly, lx); };
  $$('.ohit').forEach((h) => {
    const i = +h.dataset.i, hov = (on) => { $('#ob' + i).classList.toggle('hov', on); $('#wp' + i).classList.toggle('hov', on); };
    h.addEventListener('pointerenter', () => hov(true));
    h.addEventListener('pointerleave', () => { if (!orbDrag) hov(false); });
    h.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); orbDrag = { i, a0: orbAng(e), b: ANGo[i], moved: false, hov }; hov(true); h.setPointerCapture?.(e.pointerId); });
  });
  addEventListener('pointermove', (e) => { if (!orbDrag) return; let d = orbAng(e) - orbDrag.a0; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > 0.04) orbDrag.moved = true; ANGo[orbDrag.i] = orbDrag.b + d; });
  const orbUp = () => {
    if (!orbDrag) return; const o = orbDrag; orbDrag = null; o.hov(false);
    if (!o.moved) flyTo(o.i); else { const b = $('#wp' + o.i); b.classList.remove('tw'); void b.offsetWidth; b.classList.add('tw'); }
  };
  addEventListener('pointerup', orbUp); addEventListener('pointercancel', orbUp);
  busy.push(() => !!orbDrag);

  $('#mdots').innerHTML = '<span class="mlh">FIVE PLANETS</span><div class="mlt">Choose a <em>planet</em></div><button data-all="1" class="mall" aria-label="See all five planets"><b>00</b><i></i>All planets</button>' +
    PLANETS.map((p, i) => `<button data-i="${i}" style="--c:${p.c}" aria-label="Fly to ${p.k}"><b>0${i + 1}</b><i></i>${p.k}<small>✓</small></button>`).join('') + '<div class="mlf">OR KEEP SCROLLING ↓</div>';
  $('#mcard').addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b) return; const i = +$('#mcard').dataset.i; b.dataset.a === 'game' ? API.openGame?.(i) : API.openCrew?.(i); });
  $('#world').addEventListener('click', (e) => { const b = e.target.closest('.wp'); if (b) flyTo(+b.dataset.i); });
  $('#mdots').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.all) { if (S.started) setTarget(P.MAP + (P.MAPE - P.MAP) * 0.05); return; }
    flyTo(+b.dataset.i);
  });
  sizePlanets();
  addEventListener('resize', sizePlanets);
}

function mapStep(c) {
  const local = clamp((c - P.MAP) / (P.MAPE - P.MAP), 0, 1); let st = -1, f = 0;
  for (let j = 0; j < 5; j++) { const a = MKEY[j], b = MKEY[j + 1]; if (local >= a) { st = j - 1; f = ss(a + (b - a) * 0.4, b - (b - a) * 0.2, local); } }
  if (local >= MKEY[5]) { st = 4; f = 0; }
  const A = mCam(st), B = f > 0 && st < 4 ? mCam(st + 1) : A, z = lerp(A.z, B.z, f), fx = lerp(A.fx, B.fx, f), fy = lerp(A.fy, B.fy, f), sx = lerp(A.sx, B.sx, f), sy = lerp(A.sy, B.sy, f);
  mT = { x: sx - fx * z, y: sy - fy * z, z };
  W.style.transform = `translate(${mT.x.toFixed(1)}px,${mT.y.toFixed(1)}px) scale(${z.toFixed(3)})`;
  W.style.setProperty('--iz', (1 / Math.max(z, 0.55)).toFixed(3));
  PLANETS.forEach((p, i) => {
    const [x, y] = mPos(i), b = $('#wp' + i); b.style.left = x.toFixed(1) + 'px'; b.style.top = y.toFixed(1) + 'px'; b.style.zIndex = y > 0 ? 7 : 3;
    const ga = -S.T * 0.35 / (i * 0.5 + 1) + i * 1.7, R = mR(i), g = $('#gl' + i); g.style.left = (Math.cos(ga) * R).toFixed(1) + 'px'; g.style.top = (Math.sin(ga) * R * TILT).toFixed(1) + 'px'; g.style.zIndex = Math.sin(ga) > 0 ? 6 : 2;
  });
  const s = st + f, near = Math.round(s), d = Math.abs(s - near), on = near >= 0 && d < 0.14 ? 1 - d / 0.14 : 0, card = $('#mcard');
  card.style.opacity = on; card.style.pointerEvents = on > 0.6 ? '' : 'none';
  const here = on > 0 ? near : -1;
  if (here !== S.mapCur) {
    S.mapCur = here; setHoshi(HPOSE[here + 1]);
    $$('.wp').forEach((b, i) => b.classList.toggle('cur', i === here)); $$('.orb2').forEach((o, i) => o.classList.toggle('cur', i === here));
    $$('#mdots button[data-i]').forEach((b, i) => b.classList.toggle('cur', i === here)); $('#mdots .mall').classList.toggle('cur', here < 0);
    if (innerWidth <= 1024) { const md = $('#mdots'), cb = md.querySelector('.cur'); if (cb) md.scrollTo?.({ left: cb.offsetLeft - (md.clientWidth - cb.offsetWidth) / 2, behavior: RM ? 'auto' : 'smooth' }); }
    if (here >= 0) mCard(here);
    $('#msub').textContent = here < 0 ? 'Keep scrolling to fly out, one orbit at a time' : `Orbit ${here + 1} of 5 · keep scrolling for the next`;
  }
}

export function step(c) {
  const mO = ss(P.MAP - 0.15, P.MAP + 0.1, c) * (1 - ss(P.MAPE, P.MAPE + 0.2, c));
  show(mapEl, mO);
  mapEl.style.visibility = mO > 0.01 ? '' : 'hidden';
  if (mO > 0.01) mapStep(c);
}
