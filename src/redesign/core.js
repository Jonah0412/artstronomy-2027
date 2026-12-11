// ARTStronomy 2026 redesign: shared state and helpers.
// One scroll value (S.cur, eased towards S.tgt) drives the whole page, as on the test page.
// Modules import what they need from here and register cross-module calls in API, so they never import each other in a circle.

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const RM = matchMedia('(prefers-reduced-motion: reduce)').matches; // reduced motion: instant changes, no fly-throughs
export const COARSE = matchMedia('(pointer: coarse)').matches;
export const PHONE = () => innerWidth <= 640;

// Public assets live in public/redesign/assets. Always go through asset() so a sub-path base still works.
export const asset = (p) => `${import.meta.env.BASE_URL}redesign/assets/${p}`;

/* ---------- scroll model ---------- */
// Three Nights: each night draws over NDRAW, holds the finished figure, then hands over slowly to the next night.
export const NDRAW = 1.05, NHOLD = 0.36, NOUT = 0.32, NIN = 0.3, NSPAN = NDRAW + NHOLD + NOUT + 0.12;
export const NLK = 0.78; // share of a night's scroll that draws the main line; the rest finishes the figure and pulls back
export const P = { G1: 3, BORN: 3.1, MAP: 4.2, MAPE: 7.2, N: 7.4, G2: 7.4 + 2 * NSPAN + NDRAW + 0.4 + 1.0, END: 0 };
P.END = P.G2 + 0.9;
export const CHAPS = [['Launch', 0], ['Origin', 0.15], ['Stars are born', P.BORN + 0.2], ['Meet the Stars', P.MAP + 0.4], ['Three Nights', P.N + 0.3], ['Board the ship', P.G2 - 0.25]];
export const dayS0 = (di) => P.N + di * NSPAN;

/* ---------- shared mutable state ---------- */
export const S = {
  cur: 0, tgt: 0,            // scroll position and where it is heading, in P units
  T: 0,                      // seconds since boot (animation clock)
  started: false,            // the opening star has been drawn
  modal: false,              // a modal is open: scrolling and drawing are paused
  lastInput: 0,              // performance.now() of the last visitor input (drives the "Scroll" hint)
  g1: false, g2: false,      // gate 1 and gate 2 are open
  gateH1: 0, gateH2: 0,      // hold progress 0..1
  hold1: false, hold2: false,// the visitor is holding the gate button
  burstT: -1, warpT: -1, gExp: -1, // gate explosion / warp / rock explosion timers (-1 = idle)
  h1End: 0,                  // when gate 1 opened
  nVis: 0,                   // how visible the Three Nights layer is, 0..1
  bornVis: 0,                // how visible "Stars are born" is, 0..1
  mx: 0, my: 0,              // pointer position, -0.5..0.5
  NDONE: [0, 0, 0],          // index of the last star drawn on each night
  clrBox: [],                // screen boxes of visible headlines (planets keep off them), written by story.js
  deckOn: false,             // the ship deck scene is being rendered
  gameStop: null,            // stop function of the planet game that is open
  FM: null,                  // the FlowingMenu instance while the menu is open
  mapCur: -2,                // which planet the map is on, -1 = all
  hO: 0, hr: 0,              // Hoshi in the opening: opacity and how far she has floated in (story.js writes, scene/planets.js reads)
};

// Predicates that say "a drag is in progress, do not scroll" (touch scroll checks these).
export const busy = [];

// GL objects shared between scene modules
export const GL = { R: null, scene: null, cam: null, cv: null };

// Cross-module calls. Each module registers what it offers here in init() and calls others lazily: API.openGame(2).
// Names used: award, giveSticker, toast, panel, closeAll, openGame, openCrew, openCard, openVisit, openMenu, closeMenu,
// openAR, arStop, openScan, closeScan, openArcade, closeArcade, goHome, jump, flyTo, burstAt, rkReset, dock2,
// lineTo, nightsReset, deckClose, setHoshi, shipFocus, loadShip
export const API = {};

// Planet games the visitor has played (by planet index). The map card shows "PLAYED" for these; the games add to it.
export const played = new Set();
