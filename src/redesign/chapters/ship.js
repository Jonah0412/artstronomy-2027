// Inside the ship: the deck scene (scene/deck.js), the glowing station dots and the bottom station bar.
// Stations: AR camera, Hand tracking, Plan your visit, Mini games, Back to start. Test page lines 1528-1618 and 1819-1821, 1867-1869.
// The real 3D cockpit (public/redesign/assets/ship.js, 550 KB, Jonah's cockpit scene) is lazy-loaded only near the end and only
// with ?ship3d in the address: the test page never called it and it could not be checked in the cloud test engine.
// Until Jonah has seen it in a real browser, the deck scene is the ship.
import { S, P, GL, API, COARSE, PHONE, $, ss, asset } from '../core.js';
import { show } from '../ui/layers.js';
import { buildDeck, deckStep, deckClose, resetDeck } from '../scene/deck.js';

let shipEl, shipApi = null, shipTried = false;

function loadShip() {
  if (shipTried) return; shipTried = true;
  import(/* @vite-ignore */ asset('ship.js'))
    .then((m) => new Promise((ok) => (window.requestIdleCallback || setTimeout)(() => ok(m), { timeout: 1200 })))
    .then((m) => {
      shipApi = m.mountShip($('#shipHost'), {
        base: asset(''), phone: COARSE || PHONE(),
        onPick: (id) => ({ ar: () => API.openAR?.(), hand: () => API.openScan?.(), visit: () => API.openVisit?.(), game: () => API.openArcade?.() })[id]?.(),
      });
      if (!shipApi) API.toast?.('3D is not available here, so the ship shows as a picture.');
    })
    .catch(() => API.toast?.('The 3D ship could not load, so it shows as a picture.'));
}

export function init() {
  shipEl = $('#ship');
  API.deckClose = deckClose; API.loadShip = loadShip; API.shipFocus = (id) => shipApi?.focus?.(id);
  $('#stAR').addEventListener('click', () => API.openAR?.());
  $('#stHand').addEventListener('click', () => API.openScan?.());
  $('#stVisit').addEventListener('click', () => { shipApi?.focus?.('visit'); API.openVisit?.(); });
  $('#stGame').addEventListener('click', () => API.openArcade?.());
  $('#stHome').addEventListener('click', () => API.goHome?.());
}

export function step(c, dt) {
  const shipO = S.g2 ? ss(2.0, 2.9, S.warpT < 0 ? 9 : S.warpT) * ss(P.G2 + 0.15, P.G2 + 0.45, c) : 0;
  show(shipEl, shipO);
  if (GL.R && S.g1 && c > P.G2 - 0.8 && !GL.deck) buildDeck();
  if (c > P.G2 - 0.8 && !shipTried && location.search.includes('ship3d')) loadShip();
  S.deckOn = !!GL.deck && S.g2 && S.warpT > 1.3 && c > P.G2 + 0.1;
  if (S.deckOn) deckStep(dt);
}

export function reset() { deckClose(); resetDeck(); }
