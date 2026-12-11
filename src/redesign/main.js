// ARTStronomy 2026 redesign: boot and the frame loop.
import '@fontsource-variable/fraunces/full.css';
import '@fontsource-variable/fraunces/full-italic.css';
import '@fontsource-variable/instrument-sans/index.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';
import './tokens.css';
// CSS order is the cascade order of the test page: later files override earlier ones.
import './styles/00-base.css';
import './styles/01-loader.css';
import './styles/02-hud.css';
import './styles/03-scenes.css';
import './styles/04-gate1.css';
import './styles/05-nights-draw.css';
import './styles/06-map.css';
import './styles/07-nights.css';
import './styles/08-ship.css';
import './styles/09-modals.css';
import './styles/10-games-legacy.css';
import './styles/11-sheets.css';
import './styles/12-crew.css';
import './styles/13-games.css';
import './styles/14-deck.css';
import './styles/15-ar.css';
import './styles/16-fx.css';
import './styles/17-menu.css';
import './styles/18-visit.css';
import './styles/19-nights-v6.css';
import './styles/20-talk.css';
import './styles/21-layers-fix.css';

import { S, RM, $, $$, clamp, API } from './core.js';
import { initScroll } from './scroll.js';
import * as gl from './scene/gl.js';
import * as hud from './ui/hud.js';
import * as fx from './ui/fx.js';
import * as menu from './ui/menu.jsx';
import * as visit from './ui/visit.js';
import * as sound from './ui/sound.js';
import * as opening from './chapters/opening.js';
import * as story from './chapters/story.js';
import * as gate1 from './chapters/gate1.js';
import * as meet from './chapters/meet.js';
import * as crew from './chapters/crew.js';
import * as nights from './chapters/nights.js';
import * as gate2 from './chapters/gate2.js';
import * as ship from './chapters/ship.js';
import * as home from './home.js';
import * as ar from './ar/ar-camera.js';
import * as radio from './hand/radio.js';
import * as arcade from './arcade/arcade.js';

function boot() {
  initScroll();
  gl.init();            // three.js: starfield, planets, rocks (needs <canvas id="gl">)
  hud.init();           // HUD, stickers, toast, panel, closeAll
  fx.init(); menu.init(); visit.init(); sound.init();
  story.init(); gate1.init(); meet.init(); crew.init(); nights.init(); gate2.init(); ship.init();
  ar.init(); radio.init(); arcade.init();
  home.init();
  opening.init();       // last: starts the loader count
  addEventListener('resize', () => gl.resize());
  requestAnimationFrame((t) => { last = t; frame(t); });
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; S.T += dt;
  if (!document.hidden) {
    S.cur += (S.tgt - S.cur) * (1 - Math.exp(-dt * (RM ? 12 : 3.6)));
    if (Math.abs(S.tgt - S.cur) < 1e-4) S.cur = S.tgt;
    const c = S.cur;
    // gates first: they decide S.g1 / S.g2 for everything below
    gate1.step(c, dt);
    gate2.step(c, dt);
    hud.step(c, dt);
    fx.step(c, dt);
    story.step(c, dt);
    meet.step(c, dt);
    nights.step(c, dt);
    ship.step(c, dt);
    gl.step(c, dt);
  }
  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') addEventListener('DOMContentLoaded', boot); else boot();
if (import.meta.env.DEV) window.__redesign = { S, API }; // handy in the console and in tests
