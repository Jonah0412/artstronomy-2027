// The starfield and the gate-1 burst. Test page lines 1022-1046 (NSTAR, NBURST, shaders) and the per-frame part at 1871-1878.
import * as THREE from 'three';
import { S, GL, PHONE, lerp } from '../core.js';

const NSTAR = innerWidth < 700 ? 1800 : 4200, NBURST = innerWidth < 700 ? 18000 : 60000;
let stars, starMat, burst, burstMat;

export function build(scene, R) {
  const g = new THREE.BufferGeometry(), pos = new Float32Array(NSTAR * 3), col = new Float32Array(NSTAR * 3), sz = new Float32Array(NSTAR);
  const tint = [[1, 1, 0.96], [1, 0.83, 0], [0.65, 0.76, 0.96], [1, 1, 1]];
  for (let i = 0; i < NSTAR; i++) {
    const r = 40 + Math.random() * 260, a = Math.random() * 6.283;
    pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r * 0.7; pos[i * 3 + 2] = -Math.random() * 900 + 60;
    const t = tint[Math.random() < 0.85 ? 0 : 1 + (i % 3)]; col.set(t, i * 3); sz[i] = Math.random() * 1.6 + 0.4;
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  starMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uPull: { value: 0 }, uDpr: { value: R.getPixelRatio() }, uWarp: { value: 0 } },
    vertexShader: `attribute float sz;attribute vec3 color;varying vec3 vC;varying float vA;uniform float uT,uPull,uDpr,uWarp;
   void main(){vec3 p=position;p.xy*=1.0-uPull*.55;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;float tw=.65+.35*sin(uT*2.+position.x*.3+position.y);
   gl_PointSize=sz*uDpr*(260./-mv.z)*(1.+uWarp*1.4)*tw;vC=color;vA=clamp(1.2-(-mv.z)/900.,0.,1.);}`,
    fragmentShader: 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5);float a=smoothstep(.5,0.,d);gl_FragColor=vec4(vC,a*vA);}',
  });
  stars = new THREE.Points(g, starMat); scene.add(stars);

  const bg = new THREE.BufferGeometry(), bd = new Float32Array(NBURST * 3), bs = new Float32Array(NBURST);
  for (let i = 0; i < NBURST; i++) { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u); bd.set([s * Math.cos(a), u * 0.8, s * Math.sin(a)], i * 3); bs[i] = Math.pow(Math.random(), 0.6); }
  bg.setAttribute('position', new THREE.BufferAttribute(bd, 3)); bg.setAttribute('spd', new THREE.BufferAttribute(bs, 1));
  burstMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uB: { value: 0 }, uDpr: { value: R.getPixelRatio() } },
    vertexShader: 'attribute float spd;uniform float uB,uDpr;varying float vA;void main(){float e=1.-pow(1.-clamp(uB,0.,1.),3.);vec3 p=position*spd*e*70.;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=uDpr*(1.+spd*1.6)*(90./-mv.z);vA=(1.-smoothstep(.55,1.,uB))*step(.001,uB);}',
    fragmentShader: 'varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(1.,.92,.6,smoothstep(.5,0.,d)*vA);}',
  });
  burst = new THREE.Points(bg, burstMat); burst.frustumCulled = false; scene.add(burst);
}

export function step(c, dt) {
  const { cam } = GL, T = S.T;
  starMat.uniforms.uT.value = T;
  const pull = (!S.g1 ? S.gateH1 : 0) + (S.g1 && !S.g2 ? S.gateH2 * 0.6 : 0);
  starMat.uniforms.uPull.value = pull;
  const w = S.warpT >= 0 && S.warpT < 2.4 ? Math.sin(Math.min(1, Math.max(0, S.warpT / 2.4)) * Math.PI) : 0;
  starMat.uniforms.uWarp.value = w;
  stars.rotation.z += dt * (0.01 + pull * 0.3);
  // camera flies forward with the scroll value; the pointer nudges it a little
  cam.position.z = 60 - c * 22 - (w * 120);
  cam.position.x = lerp(cam.position.x, S.mx * 4, 0.05); cam.position.y = lerp(cam.position.y, -S.my * 3, 0.05);
  cam.lookAt(0, 0, cam.position.z - 100);
  if (cam.position.z < -640) cam.position.z += 700;
  // gate 1 burst
  burst.visible = S.burstT >= 0;
  if (S.burstT >= 0) {
    S.burstT += dt / 1.6; burstMat.uniforms.uB.value = S.burstT; burst.position.set(0, 0, cam.position.z - 60);
    if (S.burstT > 1.05) { S.burstT = -1; burstMat.uniforms.uB.value = 0; }
  }
}
