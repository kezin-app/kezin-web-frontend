// Fails when kk or en lacks a key that ru has (BRQ-12 AC12: a missing KZ string fails the build).
// TypeScript also enforces this (kk.ts and en.ts are typed as Dict); this script is a quick check without tsc.
import fs from 'node:fs';

function keys(file) {
  const src = fs.readFileSync(new URL(`../src/i18n/${file}`, import.meta.url), 'utf8');
  const out = [];
  const stack = [];
  for (const line of src.split('\n')) {
    const m = /^(\s*)([a-zA-Z_][\w]*)\s*:/.exec(line);
    if (!m) continue;
    const depth = m[1].length / 2 - 1;
    stack.length = Math.max(0, depth);
    stack[depth] = m[2];
    out.push(stack.slice(0, depth + 1).join('.'));
  }
  return new Set(out);
}

const ru = keys('ru.ts');
let failed = false;
for (const file of ['kk.ts', 'en.ts']) {
  const other = keys(file);
  const missing = [...ru].filter((k) => !other.has(k));
  if (missing.length) {
    failed = true;
    console.error(`${file}: missing ${missing.length} keys:\n  ${missing.join('\n  ')}`);
  }
}
if (failed) process.exit(1);
console.log('i18n: kk and en have every ru key');
