// Back to start: an on-brand loader (Hoshi and a constellation draw in), then everything returns to the first star's page.
// Test page line 1607. This file knows every chapter's reset(), so the chapters never import each other.
import { S, API, $ } from './core.js';
import * as gate1 from './chapters/gate1.js';
import * as gate2 from './chapters/gate2.js';
import * as nights from './chapters/nights.js';
import * as ship from './chapters/ship.js';
import * as gl from './scene/gl.js';

export function goHome() {
  $('#whiteout').classList.add('on', 'long');
  API.ldrPlay?.();
  setTimeout(() => {
    API.closeAll?.(); ship.reset();
    S.g1 = false; S.g2 = false; S.gateH1 = 0; S.gateH2 = 0; S.hold1 = false; S.hold2 = false; S.warpT = -1; S.burstT = -1; S.gExp = -1;
    gate1.reset(); gate2.reset(); nights.reset(); gl.reset();
    S.cur = S.tgt = 0;
    $('#warp').style.opacity = 0; $('#aboardT').style.opacity = 0;
    setTimeout(() => $('#whiteout').classList.remove('on', 'long'), 1500);
  }, 450);
}
export function init() { API.goHome = goHome; }
