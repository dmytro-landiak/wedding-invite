// Lists the [bracketed] placeholders left in the invitation content.
// Usage: node scripts/check-content.mjs src/content.ts
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** @param {string} text @returns {string[]} */
export function findPlaceholders(text) {
  return text.match(/\[[^\]\n]+\]/g) ?? [];
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = process.argv[2] ?? 'src/content.ts';
  const found = findPlaceholders(readFileSync(file, 'utf8'));
  if (found.length) {
    console.error(`Заглушки в ${file}:\n` + found.map((p) => `  ${p}`).join('\n'));
    process.exit(1);
  }
  console.log(`Заглушок немає: ${file}`);
}
