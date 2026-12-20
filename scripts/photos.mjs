// Makes the couple photos for the invitation page.
//   node scripts/photos.mjs <role> <input image>
//     one WebP in public/img/couple/<role>.webp, at most 1600 px on the long side and under 300 KB;
//     roles: hero, sunset, grass, close, kiss, hands (where each is used: src/invite/render.ts)
//   node scripts/photos.mjs og <input image> [preview centre, 0..1 of the height; default: sharp's attention crop]
//     the 1200×630 JPEG for link previews, public/img/og.jpg
import sharp from 'sharp';
import { mkdirSync } from 'node:fs';

const ROLES = ['hero', 'sunset', 'grass', 'close', 'kiss', 'hands'];
const MAX_BYTES = 300 * 1024;
const [role, input, centreArg] = process.argv.slice(2);
const ogCenter = centreArg === undefined ? null : Number(centreArg);
if (!input || ![...ROLES, 'og'].includes(role) || (ogCenter !== null && !(ogCenter >= 0 && ogCenter <= 1))) {
  console.error(`Usage: node scripts/photos.mjs ${ROLES.join('|')} <input image>\n       node scripts/photos.mjs og <input image> [centre 0..1]`);
  process.exit(1);
}

async function webp(out) {
  for (let quality = 80; quality >= 30; quality -= 5) {
    const buf = await sharp(input).rotate()
      .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).webp({ quality }).toBuffer();
    if (buf.length <= MAX_BYTES) {
      await sharp(buf).toFile(out);
      const { width, height } = await sharp(buf).metadata();
      console.log(`${out}: ${width}×${height}, ${Math.round(buf.length / 1024)} KB, quality ${quality}`);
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

if (role === 'og') {
  await preview();
} else {
  mkdirSync('public/img/couple', { recursive: true });
  await webp(`public/img/couple/${role}.webp`);
}
