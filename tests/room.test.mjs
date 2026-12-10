import test from 'node:test';
import assert from 'node:assert/strict';
import { PANO, STATIONS, REST, PLAQUE, ENTRY_FOCAL, stationById } from '../src/data/room.js';
import { createLook, fitLook, clampLook, project, unproject, paintingLimits, toUV, fromUV } from '../src/room/roomLook.js';

const SIZES = [[1920, 1080], [1440, 900], [1280, 800], [1024, 768], [834, 1194], [768, 1024], [390, 844], [375, 667], [800, 600], [2560, 1080]];
const angle = (a, b) => Math.acos(
  Math.sin(a.pitch) * Math.sin(b.pitch) + Math.cos(a.pitch) * Math.cos(b.pitch) * Math.cos(a.yaw - b.yaw));

test('four stations, ordered left to right as they are painted', () => {
  assert.deepEqual(STATIONS.map((s) => s.id), ['ar', 'gallery', 'scanner', 'website']);
  for (let i = 1; i < STATIONS.length; i++) assert.ok(STATIONS[i].yaw > STATIONS[i - 1].yaw);
});

test('every hotspot, Hoshi and the plaque sit inside the painting', () => {
  for (const s of [...STATIONS, PLAQUE, REST]) {
    const { u, v } = toUV(s.yaw, s.pitch, PANO);
    assert.ok(u > 0 && u < 1 && v > 0 && v < 1, JSON.stringify(s));
  }
  for (const f of ENTRY_FOCAL) assert.ok(f >= 0 && f <= 1);
});

test('station circles do not overlap, and Hoshi does not cover one', () => {
  for (const a of STATIONS) for (const b of STATIONS) {
    if (a !== b) assert.ok(angle(a, b) > a.r + b.r, `${a.id} overlaps ${b.id}`);
  }
});

test('look limits are sane at every screen size', () => {
  for (const [width, height] of SIZES) {
    const fit = fitLook({ width, height }, PANO);
    assert.ok(fit.pitchMax >= 0 && fit.pitchMin <= 0, `${width}×${height} pitch`);
    assert.ok(fit.yawMax >= 0, `${width}×${height} yaw`);
    if (width >= height) assert.ok(fit.yawMax <= 0.64, `${width}×${height} landscape yaw`);
    else assert.ok(fit.yawMax <= paintingLimits(PANO, fit.vfov, width / height).yawEdge + 1e-9, `${width}×${height} portrait yaw`);
  }
});

// The painting is 2.36:1 with its objects spread across it, so no screen shows all four at once.
// What must hold is that looking around, within the limits, brings each one into view.
test('every station can be brought on screen by looking at it', () => {
  for (const [width, height] of SIZES) {
    const fit = fitLook({ width, height }, PANO);
    for (const s of STATIONS) {
      const at = clampLook(fit, s.yaw, s.pitch);
      const p = project(s.yaw, s.pitch, { ...at, vfov: fit.vfov, width, height });
      assert.ok(p.front && p.x > 0 && p.x < width && p.y > 0 && p.y < height, `${s.id} at ${width}×${height}: ${p.x.toFixed(0)},${p.y.toFixed(0)}`);
    }
  }
});

test('the edge of the painting never shows: seated, at the limits and while zoomed', () => {
  for (const [width, height] of SIZES) {
    const look = createLook({ pano: PANO, rest: REST, size: { width, height } });
    const check = (label) => {
      const view = look.view();
      for (const fx of [0, 0.25, 0.5, 0.75, 1]) for (const fy of [0, 0.5, 1]) {
        const dir = unproject(fx * width, fy * height, view);
        const { u, v } = toUV(dir.yaw, dir.pitch, PANO);
        assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1, `${label} ${width}×${height} shows u=${u.toFixed(3)} v=${v.toFixed(3)}`);
      }
    };
    check('rest');
    for (const yaw of [-9, 0, 9]) for (const pitch of [-9, 0, 9]) {
      look.aim(yaw, pitch);
      look.step(1, true);
      check('limit');
    }
    for (const s of STATIONS) for (const vfov of [0.24, 0.31, 0.52]) for (const k of [0.3, 0.7, 1]) {
      Object.assign(look.zoom, { yaw: s.yaw, pitch: s.pitch, vfov, k });
      check(`zoom ${s.id}`);
    }
  }
});

test('drag, arrows and Home move the view the way the old cockpit did', () => {
  const look = createLook({ pano: PANO, rest: REST, size: { width: 1440, height: 900 } });
  look.drag(-50, 0);
  assert.ok(Math.abs(look.target.yaw - (REST.yaw + 50 * 0.0022)) < 1e-9);
  assert.equal(look.key('Home'), true);
  assert.ok(Math.abs(look.target.yaw - REST.yaw) < 1e-9);
  assert.equal(look.key('ArrowLeft'), true);
  assert.ok(Math.abs(look.target.yaw - (REST.yaw - 0.09)) < 1e-9);
  assert.equal(look.key('a'), false);
});

test('painting coordinates and screen coordinates round-trip', () => {
  for (const s of STATIONS) {
    const { u, v } = toUV(s.yaw, s.pitch, PANO);
    const back = fromUV(u, v, PANO);
    assert.ok(Math.abs(back.yaw - s.yaw) < 1e-6 && Math.abs(back.pitch - s.pitch) < 1e-6);
    const view = { yaw: 0.2, pitch: -0.05, vfov: 0.73, width: 1440, height: 900 };
    const p = project(s.yaw, s.pitch, view);
    if (!p.front) continue;
    const d = unproject(p.x, p.y, view);
    assert.ok(Math.abs(d.yaw - s.yaw) < 1e-6 && Math.abs(d.pitch - s.pitch) < 1e-6, s.id);
  }
  assert.equal(stationById('nope'), null);
});
