// Downloads the Higgsfield painted keyframes + transition clips into assets-src/higgsfield/.
// Skips files that already exist. Retries x3 with backoff. Fails loudly.
import { mkdir, writeFile, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'assets-src/higgsfield');
const B = 'https://d8j0ntlcm91z4.cloudfront.net/user_3K9OWOyaIDJdNFuaMLwtvQjBhT3/';
const FILES = {
  'kf0.png': 'hf_20261209_190137_b77c74a8-4b53-49e2-a22b-5a868e0787cf.png',
  // v2: the atelier without the painted Hoshi (empty stool).
  'kf1.png': 'hf_20261209_195710_25f809eb-ab6e-4ffe-94d9-e694bc90c1f6.png',
  'kf2.png': 'hf_20261209_190138_d1aa5126-d7a2-4abb-82bf-2bcb4b985dab.png',
  'kf3.png': 'hf_20261209_190139_5abc87b1-68d5-4e31-8e27-3b7fa14d6282.png',
  'kf4.png': 'hf_20261209_190136_862a006e-40b2-4682-83c4-336e00e14aae.png',
  'kf5.png': 'hf_20261209_190138_8732b70d-54d0-4f95-836c-98394c684e27.png',
  'kf0m.png': 'hf_20261209_190139_97e0adb3-5289-4f48-95e0-74c86ab9ccb3.png',
  // v2: 1080p, matching the new kf1.
  'clip0.mp4': 'hf_20261209_195800_ab71a29f-a4cd-4799-8512-f8dc7b6080bb.mp4',
  'clip1.mp4': 'hf_20261209_195801_8178461b-9a0f-4c79-94d0-661232371801.mp4',
  'clip2.mp4': 'hf_20261209_190331_eb09f2d0-1644-486b-af41-cc6dda91415c.mp4',
  'clip3.mp4': 'hf_20261209_190331_ff8820b4-4e99-4f3a-a658-0839895a4d8d.mp4',
  'clip4.mp4': 'hf_20261209_190331_50dcf6e5-52bd-449a-8274-195bcc5b14bf.mp4',
  // Observatory Room panorama.
  'room.png': 'hf_20261209_195711_6c0a5a6f-603f-4820-ba61-7d7096f44ada.png',
};
// clip{2,3,4}_up.mp4 (2K upscales, supplied by hand later) are preferred by build-frames.mjs when present.

const exists = (p) => access(p).then(() => true, () => false);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// .sources.json remembers which remote file each local name came from, so a replaced URL re-downloads.
const ledgerPath = path.join(out, '.sources.json');
let ledger = {};

async function download(name, file) {
  const dest = path.join(out, name);
  if ((await exists(dest)) && ledger[name] === file) { console.log('skip  ', name); return; }
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(B + file);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      await writeFile(dest, Buffer.from(await res.arrayBuffer()));
      ledger[name] = file;
      console.log('ok    ', name);
      return;
    } catch (err) {
      console.warn(`retry ${attempt}/3 ${name}: ${err.message}`);
      if (attempt === 3) throw new Error(`Failed to download ${name}: ${err.message}`);
      await sleep(800 * 2 ** attempt);
    }
  }
}

await mkdir(out, { recursive: true });
ledger = await readFile(ledgerPath, 'utf8').then(JSON.parse, () => ({}));
const results = await Promise.allSettled(Object.entries(FILES).map(([n, f]) => download(n, f)));
await writeFile(ledgerPath, JSON.stringify(ledger, null, 2));
const failed = results.filter((r) => r.status === 'rejected');
if (failed.length) { failed.forEach((f) => console.error(f.reason.message)); process.exit(1); }
console.log('All Higgsfield assets present.');
