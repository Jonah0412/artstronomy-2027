// First frame of each sticker GIF -> public/stickers/still-NN.webp (480px, q80).
// Also copies the sticker-08 loop sprite from the sticker upload zip if missing.
import { mkdir, access } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'public/stickers');
await mkdir(out, { recursive: true });
const exists = (p) => access(p).then(() => true, () => false);

if (!(await exists(path.join(out, 'sticker-08-loop.webp')))) {
  const zip = path.join(root, 'ARTStronomy-Sticker-08-Upload.zip');
  execFileSync('unzip', ['-o', '-j', zip, 'sticker-08-loop.webp', 'sticker-08.png', '-d', out]);
  console.log('Extracted sticker-08 sprite from zip');
}
for (let n = 1; n <= 16; n++) {
  const nn = String(n).padStart(2, '0');
  const gif = path.join(root, `public/ar-poster/Hoshi-Sticker-${nn}.gif`);
  await sharp(gif, { pages: 1 }).resize(480, 480, { fit: 'cover' }).webp({ quality: 80 }).toFile(path.join(out, `still-${nn}.webp`));
}
console.log('Built 16 sticker stills.');
