// Makes album-qr.svg: the QR code for the tables, pointing at the album page with the album code.
// Usage: node scripts/album-qr.mjs <album code from «Налаштування»>
import QRCode from 'qrcode';
import { writeFileSync } from 'node:fs';

const code = process.argv[2] ?? '';
if (!/^[A-Za-z0-9]{8,}$/.test(code)) {
  console.error('Usage: node scripts/album-qr.mjs <album code: 8+ letters or digits>');
  process.exit(1);
}
const url = `https://dmytro-landiak.github.io/wedding-invite/album/?a=${code}`;
const svg = await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 2, color: { dark: '#3E4A33', light: '#FFFFFF' } });
writeFileSync('album-qr.svg', svg);
console.log(`album-qr.svg → ${url}`);
