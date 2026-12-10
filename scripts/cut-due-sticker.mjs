// Makes public/stickers/due-clock.webp: the "DUE! o-clock" sticker without its white disc, so it sits
// directly on the night sky. Reads the still only; nothing under public/ar-poster is touched.
import sharp from 'sharp';

const { data, info } = await sharp('public/stickers/still-12.webp').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: w, height: h } = info;
const ramp = (v) => Math.max(0, Math.min(1, v));
for (let y = 0; y < h; y++) {
  for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = max ? (max - min) / max : 0;
    const fromCentre = Math.hypot(x - w / 2, y - h / 2) / (w / 2);
    // keep ink (dark) and colour; drop the white face, its grey shading and the blue rim
    let a = Math.max(ramp((sat - 0.22) / 0.2), ramp((120 - luma) / 60));
    a *= ramp((0.775 - fromCentre) / 0.015);
    // Black clock hands -> moon white, except Hoshi's eyes and mouth.
    const onFace = ((x - w * 0.292) / (w * 0.082)) ** 2 + ((y - h * 0.422) / (h * 0.048)) ** 2 < 1;
    if (!onFace && max < 130) { data[i] = 255; data[i + 1] = 254; data[i + 2] = 246; }
    data[i + 3] = Math.round(data[i + 3] * a);
  }
}
await sharp(data, { raw: info }).trim().resize(320, 320, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp({ quality: 90 }).toFile('public/stickers/due-clock.webp');
console.log('public/stickers/due-clock.webp');
