// The Observatory Room's 3D scene: the painting wrapped on a cylinder with a soft glow on each
// station. It is rendered by the page's one Stage renderer. The camera only turns and zooms.
import * as THREE from 'three';
import { PANO } from '../data/room.js';
import { halfHeight } from '../room/roomLook.js';

const R = 10;
const GLOW_DISTANCE = 6;

const direction = (yaw, pitch, distance) => new THREE.Vector3(
  Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch),
).multiplyScalar(distance);

/** Load the painting, giving up after `timeout` ms (the room then shows its flat version). */
export function loadPano(url, renderer, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The painting took too long to load')), timeout);
    new THREE.TextureLoader().load(url, (texture) => {
      clearTimeout(timer);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      resolve(texture);
    }, undefined, (err) => { clearTimeout(timer); reject(err); });
  });
}

function radialTexture(stops) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  stops.forEach(([at, color]) => grad.addColorStop(at, color));
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/**
 * @param look    createLook() state
 * @param stations STATIONS (read live, so calibration edits show at once)
 * @param onFrame called with the view after each update, to move the DOM hit areas
 */
export function createRoomScene({ texture, look, stations, onFrame, onResize }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 50);
  camera.rotation.order = 'YXZ';
  const owned = [texture];
  const own = (x) => { owned.push(x); return x; };

  const height = 2 * R * Math.tan(halfHeight(PANO));
  const geometry = own(new THREE.CylinderGeometry(R, R, height, 96, 1, true, Math.PI - PANO.theta / 2, PANO.theta));
  geometry.scale(-1, 1, 1); // seen from inside, with the painting the right way round
  scene.add(new THREE.Mesh(geometry, own(new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }))));

  const glowMap = own(radialTexture([[0, 'rgba(255,217,160,.9)'], [0.45, 'rgba(255,217,160,.35)'], [1, 'rgba(255,217,160,0)']]));
  const glows = stations.map((station) => {
    const sprite = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glowMap, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, opacity: 0.2, toneMapped: false })));
    sprite.renderOrder = 2;
    scene.add(sprite);
    return { station, sprite, level: 0 };
  });

  // The wireless dial: a small teal trace, redrawn 6 times a second so it looks switched on.
  const wave = document.createElement('canvas');
  wave.width = wave.height = 96;
  const waveCtx = wave.getContext('2d');
  const waveMap = own(new THREE.CanvasTexture(wave));
  waveMap.colorSpace = THREE.SRGBColorSpace;
  const dial = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: waveMap, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true, toneMapped: false })));
  dial.renderOrder = 3;
  scene.add(dial);
  let waveAt = -1;
  function drawWave(t) {
    waveCtx.clearRect(0, 0, 96, 96);
    waveCtx.save();
    waveCtx.beginPath(); waveCtx.arc(48, 48, 34, 0, Math.PI * 2); waveCtx.clip();
    waveCtx.strokeStyle = '#8ff0e0'; waveCtx.lineWidth = 2.5; waveCtx.globalAlpha = 0.85;
    waveCtx.beginPath();
    for (let x = 14; x <= 82; x += 2) {
      const envelope = Math.sin(((x - 14) / 68) * Math.PI);
      const y = 60 + Math.sin(x * 0.33 + t * 7) * 9 * envelope + Math.sin(x * 0.12 - t * 3) * 3;
      if (x === 14) waveCtx.moveTo(x, y); else waveCtx.lineTo(x, y);
    }
    waveCtx.stroke();
    waveCtx.restore();
    waveMap.needsUpdate = true;
  }

  let hover = null;

  return {
    scene,
    camera,
    resize(w, h) {
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      onResize?.(w, h);
    },
    /** Highlight a station. */
    setHover(id) { hover = id; },
    update(dt, t) {
      const view = look.step(dt);
      camera.rotation.set(view.pitch, -view.yaw, 0);
      const fov = (view.vfov * 180) / Math.PI;
      if (Math.abs(camera.fov - fov) > 0.001) { camera.fov = fov; camera.updateProjectionMatrix(); }

      const pulse = 0.25 + 0.07 * Math.sin((t * Math.PI * 2) / 2.4); // 0.18 ↔ 0.32
      const calm = 1 - look.zoom.k; // glows step back while zoomed in
      glows.forEach((g) => {
        g.level += ((g.station.id === hover ? 1 : 0) - g.level) * Math.min(1, dt * 10);
        g.sprite.position.copy(direction(g.station.yaw, g.station.pitch, GLOW_DISTANCE));
        const size = 2 * Math.tan(g.station.r) * GLOW_DISTANCE * 1.5 * (1 + 0.15 * g.level);
        g.sprite.scale.set(size, size, 1);
        g.sprite.material.opacity = (pulse + (0.85 - pulse) * g.level) * calm;
      });
      const radio = stations.find((s) => s.id === 'scanner');
      dial.position.copy(direction(radio.yaw, radio.pitch, GLOW_DISTANCE - 0.1));
      const d = 2 * Math.tan(radio.r) * GLOW_DISTANCE;
      dial.scale.set(d, d, 1);
      dial.material.opacity = calm;
      if (t - waveAt > 1 / 6) { waveAt = t; drawWave(t); }

      onFrame?.(view);
    },
    dispose() {
      owned.forEach((x) => x.dispose());
    },
  };
}
