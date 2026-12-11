// HUD: the chapter ruler, the sticker count and sticker sheet, the toast and panel, the Plan / Menu dock buttons,
// closeAll, and the per-frame HUD state (ticks, chapter label, hiding at gates, the "Scroll" hint).
// Ported from the test page v12: lines 1100-1121 and 1831-1835.
import { S, $, $$, P, CHAPS, API, RM } from '../core.js';
import { STK, AWARD, MYST, stImg } from '../data/stickers.js';

const got = new Set(); // sticker numbers collected (1..16)
const regN = () => [...got].filter((n) => n !== MYST).length;
let toastT = 0;
let els = null;

// Which chapter the scroll is in (the label and the ruler highlight use it)
export function activeChap(v) {
  let k = 0;
  CHAPS.forEach(([n, p], i) => { if (v >= p - 0.12) k = i; });
  return k;
}

/* ---------- stickers ---------- */
function updCount() {
  els.cntN.textContent = got.has(MYST) ? '16 / 16' : `${regN()} / 15`;
}

function giveSticker(n, mys) {
  if (!n || got.has(n) || (n === MYST && !mys)) return;
  got.add(n);
  updCount();
  const c = els.cnt;
  c.classList.add('glow');
  setTimeout(() => c.classList.remove('glow'), 1400);
  els.popI.src = stImg(n);
  els.popT.textContent = `+1 sticker · ${STK[n - 1]}`;
  els.pop.animate([
    { opacity: 0, transform: 'scale(.2) rotate(-20deg)' },
    { opacity: 1, transform: 'scale(1.08) rotate(4deg)', offset: 0.35 },
    { opacity: 1, transform: 'scale(1)', offset: 0.7 },
    { opacity: 0, transform: `translate(${innerWidth / 2 - 120}px,${-innerHeight * 0.42}px) scale(.15)` },
  ], { duration: RM ? 600 : 1900, easing: 'cubic-bezier(.16,1,.3,1)' });
  if (mys) els.popT.textContent = `Mystery sticker unlocked · ${STK[n - 1]}`;
  if (!got.has(MYST) && regN() === 15) setTimeout(() => giveSticker(MYST, true), 2300);
  if (mys) setTimeout(() => toast('You tried everything. The mystery sticker is yours.'), 1900);
}

function award(key) {
  giveSticker(AWARD[key]);
}

// Sticker sheet, opened from the sticker count
function openSheet() {
  panel(`<h3>Your stickers</h3><p class="pd">${regN()} of 15 collected${got.has(MYST) ? ' · plus the mystery sticker' : ''}</p><div class="grid16">${STK.map((t, i) => i + 1 === MYST && !got.has(MYST)
    ? `<div class="myst" title="Mystery sticker"><b>?</b><small>Try everything on the site</small></div>`
    : `<div class="${got.has(i + 1) ? 'got' : ''}" title="${t}"><img src="${stImg(i + 1)}" alt="${got.has(i + 1) ? t : 'Not found yet'}"></div>`).join('')}</div>`);
}

/* ---------- toast and panel ---------- */
function toast(t) {
  els.toast.textContent = t;
  els.toast.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => els.toast.classList.remove('on'), 2600);
}

function panel(html) {
  const m = $('#panelM');
  m.innerHTML = `<div class="panel glass" role="dialog" aria-modal="true">${html}</div>`;
  m.classList.add('on');
  S.modal = true;
  m.onclick = (e) => { if (e.target === m || e.target.closest('[data-close]')) closeAll(); };
}

/* ---------- closing everything ---------- */
export function closeAll() {
  $$('.modal').forEach((m) => m.classList.remove('on'));
  S.modal = false;
  if (S.FM) { S.FM.destroy(); S.FM = null; }
  if (S.gameStop) { S.gameStop(); S.gameStop = null; }
  API.arStop?.();
  API.closeScan?.();
  API.closeArcade?.();
}

/* ---------- init ---------- */
export function init() {
  els = {
    hud: $('#hud'), dock: $('#dock'), hint: $('#hint'), ticks: $('#ticks'), ly: $('#ly'), ruler: $('#ruler'),
    cnt: $('#cnt'), cntN: $('#cntN'), pop: $('#pop'), popI: $('#popI'), popT: $('#popT'), toast: $('#toast'),
    chapBtns: [],
  };

  // chapter ruler: one button per chapter, jumps there and closes the ruler
  const chapNav = $('#chap');
  chapNav.innerHTML = CHAPS.map(([n, p], i) => `<button data-p="${p}" data-i="${i}">${n}</button>`).join('');
  els.chapBtns = $$('#chap button');
  chapNav.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    API.jump?.(+b.dataset.p);
    els.ruler.classList.remove('open');
  });
  $('#rulerB').addEventListener('click', () => els.ruler.classList.toggle('open'));

  $('#visitB').addEventListener('click', () => API.openVisit?.());
  $('#menuB').addEventListener('click', () => API.openMenu?.());
  els.cnt.addEventListener('click', openSheet);

  Object.assign(API, { award, giveSticker, toast, panel, closeAll, stickers: () => got });
}

/* ---------- per frame ---------- */
export function step(c) {
  if (!els) return;
  els.ticks.style.backgroundPosition = `${-c * 90}px 0`;
  const t = `${CHAPS[activeChap(c)][0]} · ${(-5 + 5 * c / P.END).toFixed(1).replace('-', '−')} LY`;
  if (els.ly.textContent !== t) els.ly.textContent = t;

  let ci = 0;
  CHAPS.forEach(([n, p], i) => { if (c >= p - 0.3) ci = i; });
  els.chapBtns.forEach((b, i) => b.classList.toggle('cur', i === ci));

  // the HUD and dock step aside at the gates and during the warp
  const atGate = (!S.g1 && c > P.G1 - 0.35) || (S.g1 && !S.g2 && c > P.G2 - 0.35) || (S.warpT >= 0 && S.warpT < 1.6);
  els.hud.classList.toggle('hide', atGate);
  els.dock.classList.toggle('hide', atGate);

  // the "Scroll" hint shows after 4 s of no input, but not while a Three Nights night is being drawn
  const nightLive = (API.nActive?.() ?? -1) >= 0;
  els.hint.classList.toggle('on', S.started && !S.modal && performance.now() - S.lastInput > 4000 && !atGate
    && c < P.END - 0.2 && !(innerWidth <= 640 && c > P.MAP - 0.2) && !nightLive);
}
