// Builds the scroll-film assets: stills, clip frames (AVIF, WebP fallback), the room panorama,
// manifest.json and og.jpg.
//
// Frame sets (per clip):
//   L  1920x1080, native fps, AVIF only          desktop retina
//   M  1280x720,  native fps, AVIF + WebP        base layer everywhere
//   P  720x1280,  12 fps (frame-blended), AVIF + WebP   phones, pre-cropped around each chapter's focal point
//
// Usage: node scripts/build-frames.mjs [--stills-only]
import { mkdir, rm, readdir, writeFile, readFile, stat, access } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import ffmpeg from 'ffmpeg-static';
import { CHAPTERS } from '../src/data/chapters.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'assets-src/higgsfield');
const pub = path.join(root, 'public');
const film = path.join(pub, 'film');
const roomDir = path.join(pub, 'room');
const tmpRoot = path.join(root, 'assets-src/tmp');
const KF = CHAPTERS.map((c) => c.still);
const CLIPS = CHAPTERS.filter((c) => c.clipIn).map((c) => c.clipIn);
const BUDGET_MB = { L: 8, M: 4, P: 3 };
const QUALITY = 50;
const WORKERS = Math.max(2, os.cpus().length - 1);
const stillsOnly = process.argv.includes('--stills-only');

sharp.concurrency(1); // we parallelise across files instead
const exists = (p) => access(p).then(() => true, () => false);
const pad = (i) => String(i).padStart(3, '0');

async function pool(items, fn) {
  let next = 0;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (next < items.length) { const i = next++; await fn(items[i], i); }
  }));
}

/** Native frame rate and size, read from the container (ffmpeg's stream line, same data ffprobe reports). */
function probe(file) {
  const out = spawnSync(ffmpeg, ['-hide_banner', '-i', file], { encoding: 'utf8' }).stderr;
  const line = out.split('\n').find((l) => l.includes('Video:')) ?? '';
  const size = line.match(/,\s(\d{3,5})x(\d{3,5})/);
  const fps = line.match(/([\d.]+)\s+fps/);
  if (!size || !fps) throw new Error(`Could not probe ${file}`);
  return { width: Number(size[1]), height: Number(size[2]), fps: Number(fps[1]) };
}

/** Crop a landscape image to 9:16 around a horizontal focal fraction. */
function portraitCrop(width, height, fx) {
  const w = Math.round((height * 9) / 16);
  return { left: Math.round((width - w) * Math.max(0, Math.min(1, fx))), top: 0, width: w, height };
}

async function stills() {
  const dir = path.join(film, 'stills');
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  await pool(CHAPTERS, async (ch) => {
    const load = (name) => path.join(src, `${name}.png`);
    const input = load(ch.still);
    const base = path.join(dir, ch.still);
    const avif = (q) => ({ quality: q, effort: 6, chromaSubsampling: '4:4:4' });
    await sharp(input).resize({ width: 2560 }).avif(avif(60)).toFile(`${base}-2560.avif`);
    await sharp(input).resize({ width: 1600 }).avif(avif(60)).toFile(`${base}-1600.avif`);
    await sharp(input).resize({ width: 1600 }).webp({ quality: 82 }).toFile(`${base}-1600.webp`);
    // Portrait: kf0 has its own painted portrait version; every other keyframe is cropped around its focal point.
    let portrait;
    if (await exists(path.join(src, `${ch.still}m.png`))) portrait = sharp(load(`${ch.still}m`)).resize(1080, 1920, { fit: 'cover' });
    else {
      const meta = await sharp(input).metadata();
      portrait = sharp(input).extract(portraitCrop(meta.width, meta.height, ch.focalP)).resize(1080, 1920);
    }
    const buf = await portrait.png().toBuffer();
    await sharp(buf).avif(avif(60)).toFile(`${base}-p-1080x1920.avif`);
    await sharp(buf).webp({ quality: 80 }).toFile(`${base}-p-1080x1920.webp`);
  });
  await sharp(path.join(src, 'kf0.png')).resize(1200, 630, { fit: 'cover', position: 'centre' }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(pub, 'og.jpg'));
  console.log('stills done');
}

async function room() {
  await mkdir(roomDir, { recursive: true });
  const input = path.join(src, 'room.png');
  const meta = await sharp(input).metadata();
  for (const w of [2752, 1376]) {
    await sharp(input).resize({ width: w }).avif({ quality: 60, effort: 6, chromaSubsampling: '4:4:4' }).toFile(path.join(roomDir, `room-pano-${w}.avif`));
    await sharp(input).resize({ width: w }).webp({ quality: 82 }).toFile(path.join(roomDir, `room-pano-${w}.webp`));
  }
  console.log(`room panorama done (source ${meta.width}x${meta.height}, aspect ${(meta.width / meta.height).toFixed(4)})`);
}

/** Prefer a hand-supplied upscale (clipN_up.mp4) when it exists. */
async function clipSource(clip) {
  const up = path.join(src, `${clip}_up.mp4`);
  return (await exists(up)) ? up : path.join(src, `${clip}.mp4`);
}

async function extract(file, dir, filters) {
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', file, '-vf', filters, '-fps_mode', 'passthrough', path.join(dir, '%03d.png')]);
  return (await readdir(dir)).filter((f) => f.endsWith('.png')).sort().map((f) => path.join(dir, f));
}

async function dirMB(dir, ext) {
  let total = 0;
  for (const f of await readdir(dir)) if (f.endsWith(ext)) total += (await stat(path.join(dir, f))).size;
  return total / 1048576;
}

/** Encode one set; if its AVIF weight is over budget, drop quality by 5 and retry once. */
async function encodeSet(clip, set, files, { webp, transform }) {
  const dir = path.join(film, clip, set);
  let q = QUALITY;
  for (let attempt = 0; attempt < 2; attempt++) {
    await rm(dir, { recursive: true, force: true });
    await mkdir(dir, { recursive: true });
    await pool(files, async (f, i) => {
      const img = transform(sharp(f), i, files.length);
      await img.avif({ quality: q, effort: 6, chromaSubsampling: '4:2:0' }).toFile(path.join(dir, `f${pad(i)}.avif`));
    });
    const mb = await dirMB(dir, '.avif');
    if (mb <= BUDGET_MB[set] || attempt === 1) {
      if (webp) {
        await pool(files, async (f, i) => {
          await transform(sharp(f), i, files.length).webp({ quality: q + 12 }).toFile(path.join(dir, `f${pad(i)}.webp`));
        });
      }
      console.log(`${clip} ${set}: ${files.length} frames, q${q}, ${mb.toFixed(1)} MB avif (budget ${BUDGET_MB[set]})${mb > BUDGET_MB[set] ? '  OVER BUDGET' : ''}`);
      return { quality: q, mb: Number(mb.toFixed(2)) };
    }
    console.log(`${clip} ${set}: ${mb.toFixed(1)} MB over ${BUDGET_MB[set]} MB, retrying at q${q - 5}`);
    q -= 5;
  }
  return null;
}

async function clips() {
  const out = [];
  for (let k = 0; k < CLIPS.length; k++) {
    const id = CLIPS[k];
    const file = await clipSource(id);
    const native = probe(file);
    const from = CHAPTERS[k], to = CHAPTERS[k + 1];
    const big = await extract(file, path.join(tmpRoot, id, 'full'), 'scale=1920:1080:flags=lanczos');
    // 12 fps portrait: each kept frame is blended with the one before it, so motion stays smooth.
    const half = await extract(file, path.join(tmpRoot, id, 'half'), "scale=1920:1080:flags=lanczos,tmix=frames=2:weights='1 1',select='not(mod(n\\,2))'");
    await rm(path.join(film, id), { recursive: true, force: true });
    const L = await encodeSet(id, 'L', big, { webp: false, transform: (s) => s });
    const M = await encodeSet(id, 'M', big, { webp: true, transform: (s) => s.resize(1280, 720) });
    const P = await encodeSet(id, 'P', half, {
      webp: true,
      transform: (s, i, n) => {
        const p = n > 1 ? i / (n - 1) : 0;
        const fx = from.focalP + (to.focalP - from.focalP) * p;
        return s.extract(portraitCrop(1920, 1080, fx)).resize(720, 1280);
      },
    });
    out.push({
      id,
      source: path.basename(file),
      native,
      sets: {
        L: { w: 1920, h: 1080, fps: native.fps, frames: big.length, ...L },
        M: { w: 1280, h: 720, fps: native.fps, frames: big.length, ...M },
        P: { w: 720, h: 1280, fps: native.fps / 2, frames: half.length, ...P },
      },
    });
    await rm(path.join(tmpRoot, id), { recursive: true, force: true });
  }
  return out;
}

await stills();
await room();
if (!stillsOnly) {
  const list = await clips();
  const manifest = { version: 2, clips: list, stills: KF };
  await writeFile(path.join(film, 'manifest.json'), JSON.stringify(manifest, null, 2));
  await rm(tmpRoot, { recursive: true, force: true });
  const total = (set) => list.reduce((a, c) => a + c.sets[set].mb, 0).toFixed(1);
  console.log(`TOTAL avif: L ${total('L')} MB, M ${total('M')} MB, P ${total('P')} MB`);
}
