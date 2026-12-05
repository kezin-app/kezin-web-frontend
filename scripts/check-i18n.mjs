// Fails the build when a string is missing in ru.ts or kk.ts (BRQ-12 AC12: missing KZ string → build fails).
// TypeScript also checks this, this script gives a clear message with the missing keys.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../src/i18n/', import.meta.url));
const keysOf = (file) => {
  const text = readFileSync(dir + file, 'utf8');
  return new Set([...text.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1]));
};

const source = keysOf('en.ts');
let failed = false;
for (const file of ['ru.ts', 'kk.ts']) {
  const keys = keysOf(file);
  const missing = [...source].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !source.has(k));
  if (missing.length) {
    failed = true;
    console.error(`✖ ${file}: missing ${missing.length} string(s): ${missing.join(', ')}`);
  }
  if (extra.length) console.warn(`! ${file}: unknown key(s): ${extra.join(', ')}`);
}
if (failed) process.exit(1);
console.log(`✔ i18n: ${source.size} strings present in en, ru, kk`);
