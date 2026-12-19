// Makes the couple photo files: two WebP widths under 300 KB in the source's own proportions.
//   hero:  public/img/hero-800/1333.webp, plus a 1200×630 JPEG for link previews (og.jpg)
//   closing: public/img/closing-800/1333.webp, for the closing block
// Usage: node scripts/photos.mjs hero <input image> [preview centre, 0..1 of the height; default: sharp's attention crop]
//        node scripts/photos.mjs closing <input image>
import sharp from 'sharp';
import { mkdirSync, rmSync } from 'node:fs';

const MAX_BYTES = 300 * 1024;
const [kind, input, centreArg] = process.argv.slice(2);
const ogCenter = centreArg === undefined ? null : Number(centreArg);
if (!['hero', 'closing'].includes(kind) || !input || (ogCenter !== null && !(ogCenter >= 0 && ogCenter <= 1))) {
  console.error('Usage: node scripts/photos.mjs hero|closing <input image> [preview centre 0..1]');
  process.exit(1);
}
mkdirSync('public/img', { recursive: true });

async function webp(width, out) {
  for (let quality = 80; quality >= 30; quality -= 5) {
    const buf = await sharp(input).rotate().resize({ width, withoutEnlargement: true }).webp({ quality }).toBuffer();
    if (buf.length <= MAX_BYTES) {
      await sharp(buf).toFile(out);
      console.log(`${out}: ${Math.round(buf.length / 1024)} KB, quality ${quality}`);
      return;
    }
  }
  throw new Error(`${out}: cannot fit under 300 KB`);
}

async function preview() {
  const { data, info } = await sharp(input).rotate().toBuffer({ resolveWithObject: true });
  let img = sharp(data);
  if (ogCenter !== null) {
    const band = Math.min(info.height, Math.round((info.width * 630) / 1200));
    const top = Math.max(0, Math.min(info.height - band, Math.round(ogCenter * info.height - band / 2)));
    img = img.extract({ left: 0, top, width: info.width, height: band });
  }
  await img.resize({ width: 1200, height: 630, fit: 'cover', position: 'attention' })
    .jpeg({ quality: 82, mozjpeg: true }).toFile('public/img/og.jpg');
  console.log('public/img/og.jpg');
}

await webp(800, `public/img/${kind}-800.webp`);
await webp(1333, `public/img/${kind}-1333.webp`);
if (kind === 'hero') {
  await preview();
  for (const old of [800, 1333]) rmSync(`public/img/couple-${old}.webp`, { force: true });
} else {
  for (const old of [800, 1333]) rmSync(`public/img/final-${old}.webp`, { force: true });
}
