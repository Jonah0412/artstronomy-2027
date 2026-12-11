// Rocks and the visitor's own stars:
//  - Three Nights asteroids the visitor can press, hold, drag and fling (test page 1071-1076, 1338-1351, 1880-1885)
//  - the gate-1 hold rocks that fly in, stick together and burst into stars (1079-1087, 1894-1903)
//  - "Stars are born": tap anywhere to light a star, joined into a constellation (1088-1089, 1343-1347, 1904-1905)
// Fix over the test page: the floating rocks keep out of the night title, the time card and the draw guide
// (on the test page they sometimes drifted behind them).
import * as THREE from 'three';
import { S, GL, API, COARSE, PHONE, P, $, lerp, ss, clamp, busy } from '../core.js';
import { ptex, rFS } from './materials.js';

const ROCK_D = 24;
const rocks = [];
let gRock = null, gWave = null, myLine = null;
const myStars = [];
const tmpO = new THREE.Object3D();
let rockDrag = null, rockCur = '';
const rockP = { x: 0, y: 0 };
let rRay, rNdc;

export function build(scene) {
  rRay = new THREE.Raycaster(); rNdc = new THREE.Vector2();
  const pVS = 'varying vec2 vU;varying vec3 vN;void main(){vU=uv;vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
  const rockGeo = () => {
    const g = new THREE.IcosahedronGeometry(1, PHONE() ? 1 : 2), q = g.attributes.position, v = new THREE.Vector3(), sd = Math.random() * 10;
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); const k = 1 + 0.24 * Math.sin(v.x * 3.1 + sd) * Math.cos(v.y * 2.7 + sd * 0.7) + 0.13 * Math.sin(v.z * 5.3 + sd * 1.3); q.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    g.computeVertexNormals(); return g;
  };
  const HOME = PHONE() ? [[-0.72, 0.66], [0.78, -0.5], [-0.66, -0.78], [0.8, 0.74]] : [[-0.84, 0.6], [0.9, -0.62], [-0.6, -0.74], [0.62, 0.8], [0.2, -0.86], [-0.93, 0.02]];
  HOME.forEach(([hx, hy], i) => {
    const m = new THREE.Mesh(rockGeo(), new THREE.ShaderMaterial({ uniforms: { map: { value: ptex(i % 2 ? 'rock' : 'moon') }, uOp: { value: 0 }, uGlow: { value: 0 }, uRim: { value: new THREE.Color(i % 2 ? '#e0a37f' : '#d5dae4') } }, vertexShader: pVS, fragmentShader: rFS, transparent: true }));
    const sz = (PHONE() ? 1.1 : 1.3) + Math.random() * 1.3; m.scale.set(sz, sz * 0.82, sz * 0.92); m.visible = false; scene.add(m);
    rocks.push({ m, hx, hy, x: 0, y: 0, vx: 0, vy: 0, s: sz, w: 0.15 + Math.random() * 0.35, g: 0, held: false, init: false });
  });

  // hold gate: one rock in the middle; while held, rocks fly in from the sides and stick to it until the screen is full
  {
    const g = new THREE.IcosahedronGeometry(1, 1), q = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i).normalize(); const k = 1 + 0.22 * Math.sin(v.x * 3.3 + 1.7) * Math.cos(v.y * 2.9 + 0.4) + 0.12 * Math.sin(v.z * 5.1 + 2.2); q.setXYZ(i, v.x * k, v.y * k, v.z * k); }
    g.computeVertexNormals();
    const iVS = 'varying vec2 vU;varying vec3 vN;void main(){vU=uv;vec4 p=instanceMatrix*vec4(position,1.);vN=normalize(normalMatrix*mat3(instanceMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*p;}';
    const N = PHONE() ? 260 : 520;
    const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: ptex('rock') }, uOp: { value: 1 }, uGlow: { value: 0 }, uRim: { value: new THREE.Color('#e0a37f') } }, vertexShader: iVS, fragmentShader: rFS, transparent: true });
    gRock = new THREE.InstancedMesh(g, mat, N); gRock.frustumCulled = false; gRock.visible = false; gRock.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const D = { N, sd: [], sy: [], j: [], rx: [], ry: [], ex: [], ey: [] };
    for (let i = 0; i < N; i++) { const a = i * 2.39996; D.sd.push(Math.cos(a) < 0 ? -1 : 1); D.sy.push(Math.random() * 2 - 1); D.j.push(Math.random()); D.rx.push(Math.random() * 6.3); D.ry.push(Math.random() * 6.3); const b = Math.random() * 6.283; D.ex.push(Math.cos(b)); D.ey.push(Math.sin(b)); }
    gRock.userData = D; scene.add(gRock);
    const wc = document.createElement('canvas'); wc.width = wc.height = 256; const wx = wc.getContext('2d'), wg = wx.createRadialGradient(128, 128, 80, 128, 128, 128);
    wg.addColorStop(0, 'rgba(255,212,0,0)'); wg.addColorStop(0.7, 'rgba(255,240,170,.9)'); wg.addColorStop(1, 'rgba(255,212,0,0)'); wx.fillStyle = wg; wx.fillRect(0, 0, 256, 256);
    gWave = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wc), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    gWave.visible = false; scene.add(gWave);
  }

  // stars are born: the visitor lights their own stars, joined into a constellation
  myLine = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(24 * 3), 3)), new THREE.LineBasicMaterial({ color: '#ffd400', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  myLine.frustumCulled = false; myLine.geometry.setDrawRange(0, 0); scene.add(myLine);

  bindInput();
  busy.push(() => !!rockDrag); // pause touch scroll while a rock is held
}

/* ---------- input: light a star, grab a rock ---------- */
function setCur(c) { if (c !== rockCur) { rockCur = c; document.body.style.cursor = c; } }
function rockAt(e) {
  const { R, cam } = GL;
  if (!R || !rocks.length || S.modal || S.nVis < 0.5) return null;
  rNdc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); rRay.setFromCamera(rNdc, cam);
  const h = rRay.intersectObjects(rocks.map((r) => r.m), false)[0];
  return h ? rocks.find((r) => r.m === h.object) : null;
}
function rockPt(e) {
  const { cam } = GL;
  const v = new THREE.Vector3(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize(), t = -ROCK_D / v.z;
  rockP.x = v.x * t; rockP.y = v.y * t;
}
function bindInput() {
  const { cam } = GL;
  addEventListener('pointerdown', (e) => {
    if (!GL.R || !GL.mkStar || S.modal || S.bornVis < 0.5 || performance.now() - S.h1End < 700 || (e.target.closest && e.target.closest('.hit,button,a,.modal,#hud,#ruler'))) return;
    const v = new THREE.Vector3(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, 0.5).unproject(cam).sub(cam.position).normalize(), t = -24 / v.z, m = GL.mkStar(1);
    m.position.copy(cam.position).addScaledVector(v, t); m.userData.t0 = S.T; m.userData.sz = 1.6 + Math.random() * 1.2; m.material.opacity = 1; myStars.push(m);
    if (myStars.length > 24) GL.scene.remove(myStars.shift());
    const a = myLine.geometry.attributes.position; myStars.forEach((s, i) => a.setXYZ(i, s.position.x, s.position.y, s.position.z)); a.needsUpdate = true; myLine.geometry.setDrawRange(0, myStars.length);
    $('#bhint').textContent = myStars.length < 3 ? 'Tap anywhere to light a star' : `Your constellation · ${myStars.length} stars`;
    if (myStars.length === 5) API.award?.('born');
  });
  addEventListener('pointerdown', (e) => {
    if (e.target.closest && e.target.closest('.hit,button,a,.modal')) return;
    const r = rockAt(e); if (!r) return;
    e.preventDefault(); rockDrag = r; r.held = true; rockPt(e); setCur('grabbing');
  });
  addEventListener('pointermove', (e) => { if (rockDrag) { rockPt(e); return; } if (!COARSE) setCur(rockAt(e) ? 'grab' : ''); });
  const rockUp = () => { if (!rockDrag) return; const r = rockDrag; r.held = false; const sp = Math.hypot(r.vx, r.vy); if (sp > 160) { r.vx *= 160 / sp; r.vy *= 160 / sp; } rockDrag = null; setCur(''); };
  addEventListener('pointerup', rockUp); addEventListener('pointercancel', rockUp);
}
export const rockDragging = () => !!rockDrag;

// "Back to start" clears the visitor's stars
export function reset() {
  myStars.splice(0).forEach((s) => GL.scene.remove(s));
  if (myLine) { myLine.geometry.setDrawRange(0, 0); }
  const b = $('#bhint'); if (b) b.textContent = 'Tap anywhere to light a star';
  if (gRock) gRock.visible = false; if (gWave) gWave.visible = false;
}

/* ---------- Three Nights: keep rocks out of the text ---------- */
const avoidEls = () => {
  const out = [];
  document.querySelectorAll('.day').forEach((d) => {
    if (!(+d.style.opacity > 0.05) || d.style.visibility === 'hidden') return;
    const t = d.querySelector('.ttl'), c = d.querySelector('.evc'); if (t) out.push(t); if (c) out.push(c);
  });
  const g = document.getElementById('nGuide'); if (g && g.classList.contains('on')) out.push(g);
  return out;
};

export function step(c, dt) {
  const { cam } = GL, T = S.T, cz = cam.position.z;
  // Three Nights rocks
  {
    const hh = ROCK_D * Math.tan(0.5236), hw = hh * cam.aspect;
    const live = S.nVis > 0.01;
    const boxes = live ? avoidEls().map((el) => el.getBoundingClientRect()).filter((r) => r.width) : [];
    rocks.forEach((r) => {
      r.m.visible = live; if (!r.m.visible) return;
      let tx = r.hx * hw, ty = r.hy * hh;
      if (!r.init) { r.init = true; r.x = tx; r.y = ty; }
      // push the home spot and the rock out of any text box (in world units on the rock plane)
      const mg = r.s * 1.25;
      for (const b of boxes) {
        const x0 = (b.left / innerWidth * 2 - 1) * hw - mg, x1 = (b.right / innerWidth * 2 - 1) * hw + mg;
        const y1 = (1 - b.top / innerHeight * 2) * hh + mg, y0 = (1 - b.bottom / innerHeight * 2) * hh - mg;
        const out = (px, py) => {
          if (px <= x0 || px >= x1 || py <= y0 || py >= y1) return null;
          const d = [px - x0, x1 - px, py - y0, y1 - py], k = d.indexOf(Math.min(...d));
          return k === 0 ? [x0, py] : k === 1 ? [x1, py] : k === 2 ? [px, y0] : [px, y1];
        };
        const h = out(tx, ty); if (h) { tx = h[0]; ty = h[1]; }
        if (!r.held) { const q = out(r.x, r.y); if (q) { r.x += (q[0] - r.x) * Math.min(1, dt * 6); r.y += (q[1] - r.y) * Math.min(1, dt * 6); } }
      }
      if (r.held) {
        const nx = lerp(r.x, rockP.x, 0.45), ny = lerp(r.y, rockP.y, 0.45), k = 1 / Math.max(dt, 0.004);
        r.vx = lerp(r.vx, (nx - r.x) * k, 0.35); r.vy = lerp(r.vy, (ny - r.y) * k, 0.35); r.x = nx; r.y = ny;
      } else {
        r.vx += (tx - r.x) * 1.1 * dt; r.vy += (ty - r.y) * 1.1 * dt; const f = Math.exp(-1.1 * dt); r.vx *= f; r.vy *= f; r.x += r.vx * dt; r.y += r.vy * dt;
      }
      const sp = Math.hypot(r.vx, r.vy); r.m.rotation.x += dt * (r.w + sp * 0.05); r.m.rotation.y += dt * (r.w * 0.7 + sp * 0.035); r.g = lerp(r.g, r.held ? 1 : 0, 0.15);
      const u = r.m.material.uniforms; u.uGlow.value = r.g; u.uOp.value = S.nVis; const k2 = r.s * (1 + r.g * 0.15); r.m.scale.set(k2, k2 * 0.82, k2 * 0.92);
      r.m.position.set(cam.position.x + r.x, cam.position.y + r.y + (r.held ? 0 : Math.sin(T * 0.8 + r.w * 20) * 0.35), cz - ROCK_D);
    });
  }
  // hold gate rocks: they fly in from the sides as the hold fills, stick on, then burst into stars
  if (gRock) {
    const D = gRock.userData, gO = S.g1 ? 0 : ss(P.G1 - 0.45, P.G1 - 0.05, c), vis = (gO > 0.01 && !S.g1) || S.gExp >= 0;
    gRock.visible = vis; gWave.visible = S.gExp >= 0;
    if (S.gExp >= 0) { S.gExp += dt / 1.5; if (S.gExp > 1) { S.gExp = -1; gRock.visible = false; gWave.visible = false; } }
    if (gRock.visible) {
      const Dz = 30, hh = Dz * Math.tan(0.5236), hw = hh * cam.aspect, Rm = Math.hypot(hw, hh) + 3, N = D.N, sp = Rm / Math.sqrt(N), bz = cam.position.z - Dz, fill = S.gateH1 * 1.08,
        sw = T * 0.05 + S.gateH1 * 0.5, cs = Math.cos(sw), sn = Math.sin(sw), e0 = S.gExp >= 0 ? S.gExp : 0, shake = S.gExp < 0 ? S.gateH1 * S.gateH1 * 0.25 : 0;
      for (let i = 0; i < N; i++) {
        const rr = i ? sp * Math.sqrt(i + 0.5) : 0, a = i * 2.39996, ax = Math.cos(a) * rr, ay = Math.sin(a) * rr, tx = ax * cs - ay * sn, ty = ax * sn + ay * cs, sc = i ? sp * (0.95 + D.j[i] * 0.4) : Math.min(3, hh * 0.16);
        let x, y, z = 0, s;
        if (S.gExp >= 0) { const l = Math.hypot(tx, ty) || 1, dx = i ? tx / l : D.ex[i], dy = i ? ty / l : D.ey[i], dist = e0 * e0 * (18 + D.j[i] * 46) + e0 * 8; x = tx + dx * dist; y = ty + dy * dist; z = e0 * D.j[i] * 14; s = sc * (1 - ss(0.15, 0.95, e0)); }
        else {
          const p = i ? clamp((fill * N - i) / (N * 0.06), 0, 1) : 1, e = p < 1 ? 1 + 2.70158 * Math.pow(p - 1, 3) + 1.70158 * Math.pow(p - 1, 2) : 1;
          x = lerp(D.sd[i] * (hw + 10), tx, e); y = lerp(D.sy[i] * hh * 1.3, ty, e); s = p > 0 ? sc * (0.55 + 0.45 * Math.min(1, p * 1.6)) : 0;
          if (p >= 1 && shake) { x += Math.sin(T * 40 + i) * shake; y += Math.cos(T * 37 + i) * shake; }
        }
        tmpO.position.set(cam.position.x + x, cam.position.y + y, bz + z); tmpO.rotation.set(D.rx[i] + T * (0.2 + D.j[i] * 0.3), D.ry[i] + T * 0.15, 0); tmpO.scale.set(s, s * 0.85, s * 0.92); tmpO.updateMatrix(); gRock.setMatrixAt(i, tmpO.matrix);
      }
      gRock.instanceMatrix.needsUpdate = true;
      const u = gRock.material.uniforms; u.uOp.value = S.gExp >= 0 ? 1 - ss(0.7, 1, S.gExp) : gO; u.uGlow.value = S.gExp >= 0 ? ss(0, 0.25, S.gExp) : S.gateH1 * 0.3;
      if (S.gExp >= 0) { const k = 4 + S.gExp * S.gExp * 160; gWave.position.set(cam.position.x, cam.position.y, bz + 2); gWave.scale.set(k, k, 1); gWave.material.opacity = (1 - ss(0.2, 1, S.gExp)) * 0.9; }
    }
  }
  // stars are born: the visitor's own stars twinkle and the line joins them
  if (myStars.length) {
    myStars.forEach((m, i) => { const a = T - m.userData.t0, k = a < 0.6 ? 1 + 2.70158 * Math.pow(a / 0.6 - 1, 3) + 1.70158 * Math.pow(a / 0.6 - 1, 2) : 1; m.scale.setScalar(m.userData.sz * k * (1 + 0.08 * Math.sin(T * 3 + i))); m.material.opacity = S.bornVis; });
    myLine.material.opacity = S.bornVis * 0.7;
  }
}
