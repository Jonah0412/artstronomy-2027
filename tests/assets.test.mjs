import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STICKERS } from '../src/data/stickers.js';
import { CHAPTERS } from '../src/data/chapters.js';

const pub = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const has = (p) => existsSync(path.join(pub, p));

test('sticker gifs and stills exist', () => {
  assert.equal(STICKERS.length, 16);
  for (const s of STICKERS) { assert.ok(has(s.gif), s.gif); assert.ok(has(s.still), s.still); }
  assert.ok(has('stickers/sticker-08-loop.webp'));
  assert.ok(has('stickers/sticker-08.png'));
});

const manifest = () => JSON.parse(readFileSync(path.join(pub, 'film/manifest.json'), 'utf8'));

test('chapter stills exist and every clip is in the manifest', () => {
  const m = manifest();
  for (const c of CHAPTERS) {
    assert.ok(m.stills.includes(c.still), c.still);
    for (const name of ['2560.avif', '1600.avif', '1600.webp', 'p-1080x1920.avif', 'p-1080x1920.webp']) {
      assert.ok(has(`film/stills/${c.still}-${name}`), `${c.still}-${name}`);
    }
    if (c.clipIn) assert.ok(m.clips.some((k) => k.id === c.clipIn), c.clipIn);
  }
});

test('manifest frame counts match the files on disk, exactly', () => {
  for (const clip of manifest().clips) {
    for (const [set, formats] of [['L', ['avif']], ['M', ['avif', 'webp']], ['P', ['avif', 'webp']]]) {
      const { frames } = clip.sets[set];
      const files = readdirSync(path.join(pub, 'film', clip.id, set));
      assert.equal(files.length, frames * formats.length, `${clip.id}/${set} holds ${files.length} files`);
      for (const ext of formats) for (let i = 0; i < frames; i++) {
        const name = `f${String(i).padStart(3, '0')}.${ext}`;
        assert.ok(has(`film/${clip.id}/${set}/${name}`), `${clip.id}/${set}/${name}`);
      }
    }
  }
});

test('clips keep their native frame rate on desktop and half of it on phones', () => {
  for (const clip of manifest().clips) {
    const { L, M, P } = clip.sets;
    assert.equal(L.fps, clip.native.fps, clip.id);
    assert.equal(M.fps, clip.native.fps, clip.id);
    assert.equal(P.fps, clip.native.fps / 2, clip.id);
    assert.equal(L.frames, M.frames, clip.id);
    // same running time in both frame rates, to within one frame
    assert.ok(Math.abs(M.frames / M.fps - P.frames / P.fps) <= 1 / P.fps, clip.id);
  }
});

test('the Observatory Room has its painting and hand-tracking files', () => {
  for (const w of [1376, 2752]) for (const ext of ['avif', 'webp']) assert.ok(has(`room/room-pano-${w}.${ext}`), `pano ${w} ${ext}`);
  const wasm = ['vision_wasm_internal', 'vision_wasm_module_internal', 'vision_wasm_nosimd_internal'];
  for (const p of ['mediapipe/hand_landmarker.task', ...wasm.flatMap((n) => [`mediapipe/wasm/${n}.js`, `mediapipe/wasm/${n}.wasm`])]) assert.ok(has(p), p);
});

test('brand assets and AR route are in place', () => {
  for (const p of ['assets/artstronomy-wordmark.svg', 'assets/utar-logo.png', 'assets/fci-logo.png', 'assets/hoshi-mascot.webp', 'assets/hoshi-emotions.webp', 'ar-poster/index.html', 'og.jpg']) assert.ok(has(p), p);
});
