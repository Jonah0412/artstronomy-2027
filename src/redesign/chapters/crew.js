// Student works panel and the planet game dispatcher. Port of test page v12 lines 1246-1248 (openCrew), 1610-1638 (openGame, showCrew, openCard).
// Every game opens a "How to play" screen first (unless the planet's game was already played). Tap a name for the project card.
import { $, S, RM, API, asset, played } from '../core.js';
import { PLANETS, ABOUT } from '../data/planets.js';
import { crewOf, initials, COVER } from '../data/students.js';
import { HOWTO, HAND } from '../data/games.js';
import branding from '../games/branding.js';
import publishing from '../games/publishing.js';
import animation from '../games/animation.js';
import web from '../games/web.js';
import advertising from '../games/advertising.js';
import hand from '../games/catch-stars.js';

// Index matches PLANETS; index 5 is Hand tracking (the catch-the-stars game).
const GAMES = [branding, publishing, animation, web, advertising, hand];

// Timers owned by the open sheet. Cleared when the sheet closes so nothing runs on a closed body.
let timers = [];
const later = (fn, ms) => { const id = setTimeout(fn, ms); timers.push(id); return id; };

// Stop the running game (its loops and listeners) and any pending timers.
function stopGame() {
  timers.forEach(clearTimeout); timers = [];
  const stop = S.gameStop; S.gameStop = null;
  if (typeof stop === 'function') stop();
}

// Start game i in body. Returns nothing; the stop function is kept in S.gameStop.
function startGame(i, body, onDone, p) {
  stopGame(); body.innerHTML = '';
  const stop = GAMES[i](body, onDone, p);
  S.gameStop = typeof stop === 'function' ? stop : null;
}

// A game is finished: record it in the shared played set (core.js) and let the map card show "PLAYED".
function markPlayed(i) {
  played.add(i);
  API.refreshMapCard?.();
}

export function init() {
  $('#gX').addEventListener('click', () => API.closeAll?.());
  // Whichever code closes the sheet (closeAll, the X, a menu jump), the running game stops with it.
  const sheet = $('#game');
  new MutationObserver(() => { if (!sheet.classList.contains('on')) stopGame(); })
    .observe(sheet, { attributes: true, attributeFilter: ['class'] });
  API.openCrew = openCrew;
  API.openGame = openGame;
  API.openCard = openCard;
}

export function openCrew(i) {
  const g = $('#game'), body = $('#gBody'), foot = $('#gFoot'), p = PLANETS[i];
  S.modal = true; g.classList.add('on');
  stopGame(); body.innerHTML = '';
  $('#gsheet').style.setProperty('--pc', p.c);
  $('#gTitle span').textContent = `${p.k}: student works`;
  $('#gSub').textContent = ABOUT[i];
  foot.innerHTML = `<p class="msg" id="gMsg">Tap a name to see their project, or play the ${p.k} game to earn its sticker.</p>`;
  showCrew(i, body, true);
}

export function openGame(i) {
  const g = $('#game'), body = $('#gBody'), foot = $('#gFoot');
  S.modal = true; g.classList.add('on');
  stopGame(); body.innerHTML = '';
  const p = i === 5 ? HAND : PLANETS[i];
  $('#gsheet').style.setProperty('--pc', p.c);
  $('#gTitle span').textContent = i === 5 ? p.game : `${p.k}: ${p.game}`;
  $('#gSub').textContent = p.sub;
  foot.innerHTML = `<p class="msg" id="gMsg">${i === 5 ? 'The real site uses your camera to track your hand. This test page uses your mouse or finger instead.' : 'Finish the game to meet this planet’s creators.'}</p>`;
  const done = () => {
    API.award?.(i === 5 ? 'ship' : p.k);
    if (i === 5) { $('#gMsg').innerHTML = '<b>All stars caught.</b> Thanks for flying with ARTStronomy.'; return; }
    markPlayed(i);
    $('#gMsg').innerHTML = `<b>Sticker earned.</b> Here are the ${p.k} students.`;
    later(() => showCrew(i, body), RM ? 0 : 700);
  };
  const run = () => startGame(i, body, done, p);
  if (played.has(i)) run();
  else {
    const H = HOWTO[i];
    body.innerHTML = `<div class="howto"><div class="hcard" style="--pc:${p.c}"><span class="hk">HOW TO PLAY · ${i === 5 ? 'HAND TRACKING' : p.k.toUpperCase()}</span><h4>${H[0]}</h4><ol>${H[1].map((t) => `<li>${t}</li>`).join('')}</ol><p class="hdev">${H[2] || 'Works with a mouse or your finger.'}</p><button class="hgo" id="hGo">Start</button></div></div>`;
    $('#hGo').onclick = run;
    later(() => $('#hGo')?.focus({ preventScroll: true }), 60);
  }
  if (i < 5) {
    foot.insertAdjacentHTML('beforeend', `<button class="again" style="height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--rule2);font-size:14px;flex:none" id="skipCrew">See the students</button>`);
    $('#skipCrew').onclick = () => showCrew(i, body);
  }
  if (played.has(i)) showCrew(i, body);
}

function showCrew(i, body, full) {
  const p = PLANETS[i], list = crewOf(p.k);
  body.querySelector('.crew')?.remove();
  body.insertAdjacentHTML('beforeend', `<section class="crew${full ? ' full' : ''}" aria-label="${p.k} students"><header><div>${full ? '' : `<h4>Meet the <em>${p.k}</em> stars</h4>`}<p>${list.length} student${list.length === 1 ? '' : 's'} · tap a name to see their project</p></div><button class="again">${played.has(i) ? 'Play again' : 'Play the game'}</button></header><div class="crewList">${list.map((c, n) => `<button class="cr" data-n="${n}"><i>${initials(c.name)}</i><span><b>${c.name}</b><small>${c.sub === p.k ? p.k : p.k + ' · ' + c.sub}</small></span>${full ? '<em class="go">View project →</em>' : ''}</button>`).join('')}</div></section>`);
  const cw = body.querySelector('.crew');
  // Play again: the game runs straight away (no How to play screen), as on the test page.
  cw.querySelector('.again').onclick = () => {
    cw.remove();
    startGame(i, body, () => { markPlayed(i); showCrew(i, body); }, p);
  };
  cw.querySelectorAll('.cr').forEach((b) => b.onclick = () => openCard(p, +b.dataset.n));
  $('#skipCrew')?.remove();
}

// The name card: cover, initials, the student's name and the project placeholder. Tap outside (or the X) to close.
export function openCard(p, n) {
  if (typeof p === 'number') p = PLANETS[p];
  const list = crewOf(p.k), c = list[n], m = $('#cardM');
  m.innerHTML = `<div class="scard" role="dialog" aria-modal="true" aria-label="${c.name}" style="--pc:${p.c}"><div class="sc-cover"><img src="${asset(`${COVER[p.k]}.webp`)}" alt="${p.k} cover image"><span class="flag">COVER IMAGE · PROJECT TO COME</span><button class="sc-x" data-close aria-label="Close"><svg viewBox="0 0 16 16"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div><div class="sc-body"><div class="sc-av">${initials(c.name)}</div><div class="sc-k">${(c.sub === p.k ? p.k : p.k + ' · ' + c.sub).toUpperCase()}</div><h4>${c.name}</h4><div class="sc-t">PROJECT TITLE TO COME</div><p>Their project title, picture and Behance link appear here once they send them in.</p><button class="sc-b" disabled>Behance link to come</button></div></div><p class="sc-close">TAP OUTSIDE TO CLOSE</p>`;
  m.classList.add('on'); S.modal = true;
  m.onclick = (e) => { if (!e.target.closest('.scard') || e.target.closest('[data-close]')) { m.classList.remove('on'); m.innerHTML = ''; } };
  API.award?.(p.k + '+');
}
