// Makes the couple photo files: two WebP sizes under 300 KB and a 1200×630 JPEG for link previews.
// Usage: node scripts/photos.mjs <input image>
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const MAX_BYTES = 300 * 1024;
const input = process.argv[2];
if (!input) {
  console.error('Usage: node scripts/photos.mjs <input image>');
  process.exit(1);
}
mkdirSync('public/img', { recursive: true });

async function webp(width, out) {
  for (let quality = 80; quality >= 30; quality -= 5) {
    const buf = await sharp(input).rotate().resize({ width, height: Math.round((width * 340) / 260), fit: 'cover' })
      .webp({ quality }).toBuffer();
    if (buf.length <= MAX_BYTES) {
      await sharp(buf).toFile(out);
      console.log(`${out}: ${Math.round(buf.length / 1024)} KB, quality ${quality}`);
      return;
    }
  }
  throw new Error(`${out}: cannot fit under 300 KB`);
}

await webp(520, 'public/img/couple-1x.webp');
await webp(1040, 'public/img/couple-2x.webp');
await sharp(input).rotate().resize({ width: 1200, height: 630, fit: 'cover', position: 'attention' })
  .jpeg({ quality: 82, mozjpeg: true }).toFile('public/img/og.jpg');
console.log('public/img/og.jpg');
