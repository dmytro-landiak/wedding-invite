// Makes the venue photo files for the «Місце» block: two 4:3 WebP sizes cut from one box of the source.
// Usage: node scripts/venue-photo.mjs <input image> [left top width of the box, each 0..1 of the source; default 0 0 1]
import sharp from 'sharp';
import { mkdirSync, rmSync } from 'node:fs';

const [input, ...box] = process.argv.slice(2);
const [l, t, w] = box.length ? box.map(Number) : [0, 0, 1];
if (!input || ![l, t, w].every((v) => v >= 0 && v <= 1) || w === 0) {
  console.error('Usage: node scripts/venue-photo.mjs <input image> [left top width, 0..1]');
  process.exit(1);
}
mkdirSync('public/img', { recursive: true });
const meta = await sharp(input).rotate().metadata();
const left = Math.round(meta.width * l);
const top = Math.round(meta.height * t);
const cropW = Math.min(meta.width - left, Math.round(meta.width * w));
const cropH = Math.min(meta.height - top, Math.round((cropW * 3) / 4));
const fitW = Math.round((cropH * 4) / 3);
for (const width of [800, 1400]) {
  const out = `public/img/nashe-${width}.webp`;
  const info = await sharp(input).rotate().extract({ left, top, width: fitW, height: cropH })
    .resize({ width, height: Math.round((width * 3) / 4) }).webp({ quality: 78 }).toFile(out);
  console.log(`${out}: ${Math.round(info.size / 1024)} KB`);
}
for (const old of [800, 1200]) rmSync(`public/img/tent-${old}.webp`, { force: true });
