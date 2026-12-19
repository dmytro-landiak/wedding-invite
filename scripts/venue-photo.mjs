// Makes the venue photo files for the «Місце» block: two 4:5 WebP sizes.
// Usage: node scripts/venue-photo.mjs <input image> [vertical centre of the crop, 0..1, default 0.5]
import sharp from 'sharp';
import { mkdirSync, rmSync } from 'node:fs';

const input = process.argv[2];
const centre = Number(process.argv[3] ?? 0.5);
if (!input || !(centre >= 0 && centre <= 1)) {
  console.error('Usage: node scripts/venue-photo.mjs <input image> [vertical centre 0..1]');
  process.exit(1);
}
mkdirSync('public/img', { recursive: true });
const meta = await sharp(input).rotate().metadata();
const cropH = Math.min(meta.height, Math.round((meta.width * 5) / 4));
const cropW = Math.round((cropH * 4) / 5);
const top = Math.max(0, Math.min(meta.height - cropH, Math.round(meta.height * centre - cropH / 2)));
const left = Math.round((meta.width - cropW) / 2);
for (const width of [800, 1200]) {
  const out = `public/img/tent-${width}.webp`;
  const info = await sharp(input).rotate().extract({ left, top, width: cropW, height: cropH })
    .resize({ width, height: Math.round((width * 5) / 4) }).webp({ quality: 78 }).toFile(out);
  console.log(`${out}: ${Math.round(info.size / 1024)} KB`);
}
for (const old of [800, 1200, 1400]) rmSync(`public/img/venue-${old}.webp`, { force: true });
