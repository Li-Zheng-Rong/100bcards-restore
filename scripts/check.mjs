import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function walkJs(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkJs(full, out);
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.mjs')) out.push(full);
  }
  return out.sort();
}

const files = [
  ...walkJs(path.join(ROOT, 'src')),
  ...walkJs(path.join(ROOT, 'scripts')),
];

for (const file of files) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`Syntax check passed for ${files.length} JS/MJS files.`);

// Verify pure core & i18n modules execute cleanly in Node without a DOM.
globalThis.localStorage = { getItem: () => null, setItem: () => {} };
const { loadPerson } = await import(pathToFileURL(path.join(ROOT, 'src/core/population.js')).href);
const { PACK_KINDS } = await import(pathToFileURL(path.join(ROOT, 'src/core/packs.js')).href);
const { exportSaveJson, parseSaveJson } = await import(pathToFileURL(path.join(ROOT, 'src/core/storage.js')).href);
const { registerAllLocales, I18N, trIn } = await import(pathToFileURL(path.join(ROOT, 'src/i18n/index.js')).href);

await registerAllLocales();
const newton = loadPerson('80110003081:360');
if (newton.name !== '艾萨克·牛顿' || newton.tier !== 4) {
  throw new Error(`Unexpected person output: ${JSON.stringify(newton)}`);
}
if (Object.keys(I18N).length !== 16 || trIn('en', '1000亿分之一') !== '1 in 100 Billion') {
  throw new Error('Unexpected i18n verification output');
}
const exported = exportSaveJson();
const parsed = parseSaveJson(exported);
if (!parsed.ok || parsed.stats.level !== 1) {
  throw new Error('Save export/import round-trip check failed');
}
if (parseSaveJson('{}').ok || parseSaveJson('not json').ok) {
  throw new Error('Invalid save input should be rejected');
}
console.log(`Core & i18n check passed (${Object.keys(PACK_KINDS).length} pack kinds, ${Object.keys(I18N).length} locales).`);
