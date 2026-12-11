// three.js backdrop: renderer, camera, background colour per chapter, and the frame render.
// Starfield/burst: stars.js. Opening planets and Hoshi in 3D: planets.js. Rocks, hold-gate rocks, own stars: rocks.js.
// Test page lines 1020-1092 and 1870-1906. three.js is r185 here (r149 on the test page): colour management is switched off
// and output is linear so every colour matches the test page.
import * as THREE from 'three';
import { S, GL, COARSE, $, ss, P } from '../core.js';
import * as starsM from './stars.js';
import * as planetsM from './planets.js';
import * as rocksM from './rocks.js';

let BG = [];
const bgTmp = new THREE.Color();
function bgAt(c) {
  for (let i = 0; i < BG.length - 1; i++) { if (c <= BG[i + 1][0]) { return bgTmp.copy(BG[i][1]).lerp(BG[i + 1][1], ss(BG[i][0], BG[i + 1][0], c)); } }
  return bgTmp.copy(BG[BG.length - 1][1]);
}
const GATE_TINT = new THREE.Color('#2a0f2a');

export function init() {
  const cv = $('#gl'); GL.cv = cv;
  THREE.ColorManagement.enabled = false;
  let R;
  try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); }
  catch (e) { cv.style.background = 'radial-gradient(circle at 50% 40%,#1a2340,#0d1424)'; return; } // no WebGL: the page still works on its CSS backdrop
  R.outputColorSpace = THREE.LinearSRGBColorSpace;
  R.setPixelRatio(Math.min(devicePixelRatio, COARSE ? 1.5 : 2)); R.setSize(innerWidth, innerHeight, false);
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1424');
  const cam = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 2000); cam.position.z = 60;
  GL.R = R; GL.scene = scene; GL.cam = cam;
  starsM.build(scene, R); planetsM.build(scene); rocksM.build(scene);
  BG = [[0, '#0d1424'], [1.5, '#1a1640'], [2.9, '#241338'], [3.2, '#0a0f1b'], [P.MAP, '#161f30'], [P.MAPE, '#121a2e'], [P.N + 0.1, '#0a0f1b'], [P.G2, '#0a0f1b'], [P.END, '#0d1424']].map(([p, c]) => [p, new THREE.Color(c)]);
  document.body.classList.add('gl');
}

export function resize() {
  const { R, cam } = GL;
  if (R) { R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
}

export function reset() { rocksM.reset(); }
export const rockDragging = rocksM.rockDragging;

export function step(c, dt) {
  const { R, scene, cam } = GL; if (!R) return;
  starsM.step(c, dt);
  const bc = bgAt(c); if (!S.g1 && S.gateH1 > 0) bc.lerp(GATE_TINT, S.gateH1 * 0.8);
  scene.background = bc;
  planetsM.step(c, dt);
  rocksM.step(c, dt);
  if (S.deckOn && GL.deck) R.render(GL.deck.sc, GL.deck.cam); else R.render(scene, cam);
}
