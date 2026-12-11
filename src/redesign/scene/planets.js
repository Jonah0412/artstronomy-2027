// Opening story scenery: small planets and glowing stars orbit Hoshi, more planets fly past; Hoshi floats in the scene so planets can
// drift in front of her. Test page lines 1047-1070, 1077-1078, 1886-1893.
import * as THREE from 'three';
import { S, GL, PHONE, asset, lerp, ss, clamp } from '../core.js';
import { PK, PC, ptex, pVS, pFS } from './materials.js';

const cards = [];
let hoshi3 = null;
const tmpV = new THREE.Vector3();

export function build(scene) {
  const sphere = new THREE.SphereGeometry(1, PHONE() ? 20 : 28, PHONE() ? 14 : 20);
  const mkPlanet = (k, size) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(sphere, new THREE.ShaderMaterial({ uniforms: { map: { value: ptex(k) }, uOp: { value: 0 }, uRim: { value: new THREE.Color(PC[k][2]) } }, vertexShader: pVS, fragmentShader: pFS, transparent: true }));
    g.add(m); g.scale.setScalar(size);
    if (k === 'ringed' || Math.random() < 0.18) {
      const r = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.3, 48), new THREE.MeshBasicMaterial({ color: PC[k][1], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
      r.rotation.x = 1.2 + Math.random() * 0.4; g.add(r);
    }
    g.userData.spin = 0.2 + Math.random() * 0.6; g.userData.tilt = Math.random() * 0.6 - 0.3; m.rotation.z = g.userData.tilt; scene.add(g); return g;
  };
  // glowing star sprite (four-point sparkle)
  const sc = document.createElement('canvas'); sc.width = sc.height = 128;
  { const x = sc.getContext('2d'), gr = x.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,254,246,1)'); gr.addColorStop(0.18, 'rgba(255,224,90,.85)'); gr.addColorStop(1, 'rgba(255,212,0,0)'); x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(255,250,220,.95)'; x.beginPath(); x.moveTo(64, 4); x.quadraticCurveTo(68, 60, 124, 64); x.quadraticCurveTo(68, 68, 64, 124); x.quadraticCurveTo(60, 68, 4, 64); x.quadraticCurveTo(60, 60, 64, 4); x.fill(); }
  const sTex = new THREE.CanvasTexture(sc);
  const mkStar = (size) => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: sTex, color: Math.random() < 0.5 ? '#ffd400' : '#fffef6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    sp.scale.setScalar(size); sp.userData.star = 1; sp.userData.tw = Math.random() * 6; scene.add(sp); return sp;
  };
  GL.mkStar = mkStar; // "Stars are born" lights the visitor's own stars with the same sprite

  const NO = PHONE() ? 11 : 16, NS = PHONE() ? 10 : 16, NF = PHONE() ? 4 : 7;
  for (let i = 0; i < NO; i++) { const o = mkPlanet(PK[i % PK.length], 0.7 + Math.random() * 1.5); o.userData.mode = 'orbit'; o.userData.a = i / NO * 6.283 + Math.random() * 0.3; o.userData.r = 17 + (i % 5) * 7 + Math.random() * 4; o.userData.s = (0.04 + Math.random() * 0.07) * (i % 2 ? 1 : -1); o.userData.y = (Math.random() - 0.5) * 26; cards.push(o); }
  for (let i = 0; i < NS; i++) { const o = mkStar(0.9 + Math.random() * 1.6); o.userData.mode = 'orbit'; o.userData.a = Math.random() * 6.283; o.userData.r = 14 + Math.random() * 34; o.userData.s = (0.04 + Math.random() * 0.09) * (i % 2 ? 1 : -1); o.userData.y = (Math.random() - 0.5) * 30; cards.push(o); }
  for (let i = 0; i < NF; i++) { const o = mkPlanet(PK[(i * 3 + 2) % PK.length], 1.4 + Math.random() * 2.2); o.userData.mode = 'fly'; o.userData.z = -60 - i * (220 / NF); o.userData.x = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 26); o.userData.y = (Math.random() - 0.5) * 26; o.userData.v = 26 + Math.random() * 16; cards.push(o); }

  // Hoshi floats in the open space inside the scene
  const tx = new THREE.TextureLoader().load(asset('hoshi-happy.webp'));
  hoshi3 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.333), new THREE.MeshBasicMaterial({ map: tx, transparent: true, alphaTest: 0.35, opacity: 0 }));
  hoshi3.scale.setScalar(PHONE() ? 8 : 12); hoshi3.visible = false; scene.add(hoshi3);
  GL.hoshi3 = hoshi3;
}

export function step(c, dt) {
  const { cam } = GL, T = S.T, cz = cam.position.z;
  const co = ss(0.2, 0.6, c) * (1 - ss(2.4, 2.9, c)); // how visible the opening scenery is
  if (hoshi3) {
    hoshi3.visible = S.hO > 0.01;
    if (hoshi3.visible) {
      const hh = 52 * Math.tan(0.5236), hw = hh * cam.aspect;
      hoshi3.position.set(Math.sin(T * 0.19) * hw * 0.34 + Math.sin(T * 0.47) * 2, Math.cos(T * 0.15) * hh * 0.22 + (1 - S.hr) * -26 + 2, cz - 56 + Math.sin(T * 0.11) * 8);
      hoshi3.rotation.z = Math.sin(T * 0.6) * 0.12; hoshi3.material.opacity = S.hO;
    }
  }
  cards.forEach((m) => {
    const u = m.userData; m.visible = co > 0.01; if (!m.visible) return;
    if (u.mode === 'orbit') { u.a += dt * u.s; m.position.set(Math.cos(u.a) * u.r, u.y + Math.sin(u.a * 0.7) * 2.4, cz - 52 + Math.sin(u.a) * u.r * 0.7); }
    else { u.z += dt * u.v; if (u.z > -6) { u.z = -230; u.x = (Math.random() < 0.5 ? -1 : 1) * (14 + Math.random() * 26); u.y = (Math.random() - 0.5) * 26; } m.position.set(u.x, u.y, cz + u.z); }
    // planets keep off any headline that is showing (S.clrBox is written by story.js)
    let clr = 1;
    if (S.clrBox.length) { tmpV.copy(m.position).project(cam); if (tmpV.z < 1) for (const b of S.clrBox) { const dx = Math.max(b[0] - tmpV.x, 0, tmpV.x - b[2]), dy = Math.max(b[1] - tmpV.y, 0, tmpV.y - b[3]); clr = Math.min(clr, 0.06 + 0.94 * ss(0, 0.14, Math.max(dx, dy * 1.4))); } }
    u.clr = lerp(u.clr ?? 1, clr, 0.12);
    if (u.star) { u.tw += dt * 3; m.material.opacity = co * u.clr * (0.55 + 0.45 * Math.sin(u.tw)); }
    else {
      m.children[0].rotation.y += dt * u.spin;
      const fz = (u.mode === 'fly' ? ss(-230, -170, u.z) * (1 - ss(-26, -8, u.z)) : 1) * u.clr;
      m.children[0].material.uniforms.uOp.value = co * fz; if (m.children[1]) m.children[1].material.opacity = co * fz * 0.55;
    }
  });
}
