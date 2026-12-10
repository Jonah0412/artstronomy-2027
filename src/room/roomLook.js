// Look maths for the Observatory Room. Pure functions, no DOM or three.js, so tests can run them.
// A "view" is { yaw, pitch, vfov (radians), width, height (px) }.
const DEG = Math.PI / 180;
const MARGIN = 0.004;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** The old cockpit's limits. The painting's own edges usually bite first. */
export const OLD_CLAMP = { yaw: 0.64, pitchMin: -0.25, pitchMax: 0.38 };

/** Half the painting's vertical angle, seen from the centre of the cylinder. */
export const halfHeight = ({ theta, aspect }) => Math.atan(theta / (2 * aspect));

/** Furthest yaw and pitch that keep the painting's edges off screen with this lens. */
export function paintingLimits(pano, vfov, screen, pitch) {
  const pitchEdge = Math.max(0, halfHeight(pano) - vfov / 2 - MARGIN);
  const p = pitch === undefined ? pitchEdge : Math.min(Math.abs(pitch), pitchEdge);
  const t = Math.tan(vfov / 2);
  // The screen corners reach further sideways than its middle once the camera tilts.
  const corner = Math.atan((t * screen) / (Math.cos(p) - t * Math.sin(p)));
  return { yawEdge: pano.theta / 2 - corner - MARGIN, pitchEdge };
}

/** The lens and look limits for a screen size. */
export function fitLook({ width, height }, pano) {
  const screen = width / height;
  const portrait = screen < 1;
  let vfov = portrait ? Math.min(56 * DEG, 2 * halfHeight(pano) * 0.96) : 42 * DEG;
  let limits = paintingLimits(pano, vfov, screen);
  while (limits.yawEdge < 0 && vfov > 10 * DEG) { // very wide screens: use a longer lens
    vfov *= 0.95;
    limits = paintingLimits(pano, vfov, screen);
  }
  const edge = Math.max(0, limits.yawEdge);
  // A portrait phone sees so little at once that the old ±0.64 would leave the door and
  // telescope out of reach, so there the painting's edge is the only limit.
  const yawMax = portrait ? edge : Math.min(OLD_CLAMP.yaw, edge);
  const pitchMax = Math.min(limits.pitchEdge, OLD_CLAMP.pitchMax);
  const pitchMin = -Math.min(limits.pitchEdge, -OLD_CLAMP.pitchMin);
  return { vfov, screen, portrait, yawMax, pitchMax, pitchMin };
}

export const clampLook = (fit, yaw, pitch) => ({
  yaw: clamp(yaw, -fit.yawMax, fit.yawMax),
  pitch: clamp(pitch, fit.pitchMin, fit.pitchMax),
});

/** Screen position (px) of a direction in the room. `front` is false behind the camera. */
export function project(yaw, pitch, view) {
  const dx = Math.sin(yaw) * Math.cos(pitch);
  const dy = Math.sin(pitch);
  const dz = -Math.cos(yaw) * Math.cos(pitch);
  const x = Math.cos(view.yaw) * dx + Math.sin(view.yaw) * dz;
  const z1 = -Math.sin(view.yaw) * dx + Math.cos(view.yaw) * dz;
  const y = Math.cos(view.pitch) * dy + Math.sin(view.pitch) * z1;
  const z = -Math.sin(view.pitch) * dy + Math.cos(view.pitch) * z1;
  const t = Math.tan(view.vfov / 2);
  const depth = Math.max(-z, 1e-4);
  return {
    x: ((x / depth / (t * (view.width / view.height)) + 1) / 2) * view.width,
    y: ((1 - y / depth / t) / 2) * view.height,
    front: -z > 1e-4,
  };
}

/** The direction under a screen point. */
export function unproject(px, py, view) {
  const t = Math.tan(view.vfov / 2);
  const x = ((px / view.width) * 2 - 1) * t * (view.width / view.height);
  const y = (1 - (py / view.height) * 2) * t;
  const y1 = Math.cos(view.pitch) * y - Math.sin(view.pitch) * -1;
  const z1 = Math.sin(view.pitch) * y + Math.cos(view.pitch) * -1;
  const wx = Math.cos(view.yaw) * x - Math.sin(view.yaw) * z1;
  const wz = Math.sin(view.yaw) * x + Math.cos(view.yaw) * z1;
  return { yaw: Math.atan2(wx, -wz), pitch: Math.atan2(y1, Math.hypot(wx, wz)) };
}

/** Screen rectangle covering a station. */
export function stationRect(station, view) {
  const { yaw, pitch, r } = station;
  const pts = [[yaw - r, pitch], [yaw + r, pitch], [yaw, pitch - r], [yaw, pitch + r]].map(([a, b]) => project(a, b, view));
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const left = Math.min(...xs), top = Math.min(...ys);
  return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top, front: pts.every((p) => p.front) };
}

/** Direction -> image coordinates of the painting (0..1, from the top left). */
export const toUV = (yaw, pitch, pano) => ({ u: 0.5 + yaw / pano.theta, v: 0.5 - (Math.tan(pitch) * pano.aspect) / pano.theta });
export const fromUV = (u, v, pano) => ({ yaw: (u - 0.5) * pano.theta, pitch: Math.atan(((0.5 - v) * pano.theta) / pano.aspect) });

/**
 * Where the camera is looking. `target` is where the visitor wants to look; `current` eases
 * towards it. A zoom (k from 0 to 1) blends towards a station without losing that place.
 */
export function createLook({ pano, rest, size }) {
  let fit = fitLook(size, pano);
  let dims = size;
  const start = clampLook(fit, rest.yaw, rest.pitch);
  const target = { ...start };
  const current = { ...start };
  const zoom = { k: 0, yaw: 0, pitch: 0, vfov: fit.vfov };
  let unlimited = false; // calibration mode only

  const aim = (yaw, pitch) => {
    const next = unlimited ? { yaw: clamp(yaw, -pano.theta / 2, pano.theta / 2), pitch: clamp(pitch, -0.5, 0.5) } : clampLook(fit, yaw, pitch);
    Object.assign(target, next);
  };

  return {
    target, current, zoom,
    get fit() { return fit; },
    get locked() { return zoom.k > 0.001; },
    set unlimited(v) { unlimited = v; },
    aim,
    drag(dx, dy) { aim(target.yaw - dx * 0.0022, target.pitch + dy * 0.0018); },
    /** Returns true when the key moved the view. */
    key(key) {
      const step = { ArrowLeft: [-0.09, 0], ArrowRight: [0.09, 0], ArrowUp: [0, 0.07], ArrowDown: [0, -0.07] }[key];
      if (step) { aim(target.yaw + step[0], target.pitch + step[1]); return true; }
      if (key === 'Home') { aim(rest.yaw, rest.pitch); return true; }
      return false;
    },
    resize(next) { dims = next; fit = fitLook(next, pano); aim(target.yaw, target.pitch); },
    /** Advance the easing and return the view to render. */
    step(dt, instant = false) {
      const blend = instant ? 1 : 1 - Math.exp(-dt * 9);
      current.yaw += (target.yaw - current.yaw) * blend;
      current.pitch += (target.pitch - current.pitch) * blend;
      return this.view();
    },
    view() {
      const k = zoom.k;
      const vfov = fit.vfov + (zoom.vfov - fit.vfov) * k;
      let yaw = current.yaw + (zoom.yaw - current.yaw) * k;
      let pitch = current.pitch + (zoom.pitch - current.pitch) * k;
      if (!unlimited) { // the edge of the painting must never show, mid-zoom included
        const { yawEdge, pitchEdge } = paintingLimits(pano, vfov, dims.width / dims.height, pitch);
        yaw = clamp(yaw, -Math.max(0, yawEdge), Math.max(0, yawEdge));
        pitch = clamp(pitch, -pitchEdge, pitchEdge);
      }
      return { yaw, pitch, vfov, width: dims.width, height: dims.height };
    },
  };
}
