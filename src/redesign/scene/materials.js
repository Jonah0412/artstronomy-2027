// Shared three.js bits: planet textures drawn on a canvas and the small shaders the planets and rocks use.
// Ported from the test page (r149) to r185. The test page used r149's default "no colour management" look,
// so gl.js switches ColorManagement off and renders in linear output to keep every colour the same.
import * as THREE from 'three';

export const PK = ['gas', 'rock', 'ice', 'lava', 'ocean', 'moon', 'ringed', 'gas', 'rock', 'ice', 'moon', 'ocean', 'lava', 'gas'];
export const PC = {
  gas: ['#ffd400', '#ff9f43', '#fffef6'], rock: ['#b9785a', '#7a4d3a', '#e0a37f'], ice: ['#d9ecff', '#a7c2f5', '#ffffff'],
  lava: ['#2a1414', '#ff6b5b', '#ffd400'], ocean: ['#2f6fd6', '#56c6b5', '#e9f4ff'], moon: ['#9aa3b5', '#6b7385', '#d5dae4'], ringed: ['#e9c98b', '#c7955a', '#fff3cf'],
};

export const ptex = (k) => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d'), [a, b, d] = PC[k];
  x.fillStyle = a; x.fillRect(0, 0, 256, 128);
  if (k === 'gas' || k === 'ringed') { for (let y = 0; y < 128; y += 4 + Math.random() * 10) { x.fillStyle = Math.random() < 0.5 ? b : d; x.globalAlpha = 0.25 + Math.random() * 0.5; x.fillRect(0, y, 256, 2 + Math.random() * 7); } }
  else if (k === 'lava') { x.strokeStyle = b; x.lineWidth = 2; for (let i = 0; i < 26; i++) { x.globalAlpha = 0.6 + Math.random() * 0.4; x.beginPath(); let px = Math.random() * 256, py = Math.random() * 128; x.moveTo(px, py); for (let j = 0; j < 5; j++) { px += Math.random() * 30 - 15; py += Math.random() * 20 - 10; x.lineTo(px, py); } x.stroke(); } }
  else if (k === 'ocean') { for (let i = 0; i < 9; i++) { x.fillStyle = i % 3 ? b : d; x.globalAlpha = 0.8; x.beginPath(); x.ellipse(Math.random() * 256, 20 + Math.random() * 88, 10 + Math.random() * 26, 6 + Math.random() * 14, Math.random() * 3, 0, 7); x.fill(); } }
  else if (k === 'ice') { for (let i = 0; i < 40; i++) { x.fillStyle = Math.random() < 0.5 ? b : d; x.globalAlpha = 0.4; x.fillRect(Math.random() * 256, Math.random() * 128, 20 + Math.random() * 60, 1 + Math.random() * 2); } }
  else { for (let i = 0; i < 34; i++) { const r = 2 + Math.random() * 9; x.fillStyle = Math.random() < 0.5 ? b : d; x.globalAlpha = 0.55; x.beginPath(); x.arc(Math.random() * 256, Math.random() * 128, r, 0, 7); x.fill(); } }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; return t;
};

export const pVS = 'varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
export const pFS = 'uniform sampler2D map;uniform float uOp;uniform vec3 uRim;varying vec2 vU;varying vec3 vN;void main(){vec3 L=normalize(vec3(-.5,.6,.65));float d=max(dot(vN,L),0.);vec3 c=texture2D(map,vU).rgb*(.18+.95*d);float rim=pow(1.-max(vN.z,0.),3.);c+=uRim*rim*.55;gl_FragColor=vec4(c,uOp);}';
// rocks: same lighting plus a gold glow when held
export const rFS = 'uniform sampler2D map;uniform float uOp;uniform float uGlow;uniform vec3 uRim;varying vec2 vU;varying vec3 vN;void main(){vec3 L=normalize(vec3(-.5,.6,.65));float d=max(dot(vN,L),0.);vec3 c=texture2D(map,vU).rgb*(.16+1.*d);float rim=pow(1.-max(vN.z,0.),2.5);c+=uRim*rim*.35+vec3(1.,.83,0.)*uGlow*(rim*.9+.12);gl_FragColor=vec4(c,uOp);}';
