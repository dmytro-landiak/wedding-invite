// Makes the venue photo files for the «Місце» block: two 4:3 WebP sizes.
// Usage: node scripts/venue-photo.mjs <input image>
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/venue-photo.mjs <input image>');
  process.exit(1);
}
mkdirSync('public/img', { recursive: true });
for (const width of [800, 1400]) {
  const out = `public/img/venue-${width}.webp`;
  const info = await sharp(input).rotate().resize({ width, height: Math.round((width * 3) / 4), fit: 'cover' })
    .webp({ quality: 78 }).toFile(out);
  console.log(`${out}: ${Math.round(info.size / 1024)} KB`);
}
