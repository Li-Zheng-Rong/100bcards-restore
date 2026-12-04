import crypto from 'node:crypto';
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

const srcFiles = walkJs(path.join(ROOT, 'src'));
const scriptFiles = walkJs(path.join(ROOT, 'scripts'));
const allFiles = [...srcFiles, ...scriptFiles];

for (const file of allFiles) {
  execFileSync(process.execPath, ['--check', file], { stdio: 'inherit' });
}
console.log(`Syntax check passed for ${allFiles.length} JS/MJS files.`);

// Enforce zero circular dependencies and strict architectural layer boundaries.
const STATIC_IMPORT_RE = /^\s*(?:import|export)\b[\s\S]*?\bfrom\s+['"]([^'"]+)['"]/gm;
const SIDE_EFFECT_IMPORT_RE = /^\s*import\s+['"]([^'"]+)['"]/gm;

const graph = new Map();
for (const file of srcFiles) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  const code = fs.readFileSync(file, 'utf8');
  const deps = new Set();
  for (const re of [STATIC_IMPORT_RE, SIDE_EFFECT_IMPORT_RE]) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code))) {
      const targetAbs = path.resolve(path.dirname(file), m[1]);
      if (!fs.existsSync(targetAbs)) {
        throw new Error(`Broken import in ${rel}: ${m[1]}`);
      }
      deps.add(path.relative(ROOT, targetAbs).split(path.sep).join('/'));
    }
  }
  graph.set(rel, [...deps]);
}

const visitState = new Map();
const visitStack = [];
const cycles = [];
function detectCycles(node) {
  visitState.set(node, 1);
  visitStack.push(node);
  for (const dep of graph.get(node) ?? []) {
    if (visitState.get(dep) === 1) {
      cycles.push([...visitStack.slice(visitStack.indexOf(dep)), dep].join(' -> '));
    } else if (!visitState.has(dep)) {
      detectCycles(dep);
    }
  }
  visitStack.pop();
  visitState.set(node, 2);
}
for (const node of graph.keys()) {
  if (!visitState.has(node)) detectCycles(node);
}
if (cycles.length) {
  throw new Error(`Circular dependencies detected (${cycles.length}):\n  ${cycles.join('\n  ')}`);
}

const CORE_FORBIDDEN = /^src\/(ui|render|i18n|audio|state)\/|^src\/utils\/dom\.js$/;
const RENDER_FORBIDDEN = /^src\/ui\//;
const layerViolations = [];
for (const [node, deps] of graph.entries()) {
  if (node.startsWith('src/core/') || node.startsWith('src/data/')) {
    for (const dep of deps) {
      if (CORE_FORBIDDEN.test(dep)) layerViolations.push(`pure-core violation: ${node} -> ${dep}`);
    }
  }
  if (node.startsWith('src/render/')) {
    for (const dep of deps) {
      if (RENDER_FORBIDDEN.test(dep)) layerViolations.push(`render->ui violation: ${node} -> ${dep}`);
    }
  }
}
if (layerViolations.length) {
  throw new Error(`Layer boundary violations:\n  ${layerViolations.join('\n  ')}`);
}
console.log(`Architecture check passed (${graph.size} modules, 0 cycles, 0 layer violations).`);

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

// Golden regression checksum over local 1,314-card save fixture when present.
const GOLDEN_SAVE = path.join(ROOT, '100bcards-save.json');
const GOLDEN_SHA256 = 'cb4938bf65c5b2554f30147fca3bdde987f0a17aa8c6614ed1dcbecb6b624714';
if (fs.existsSync(GOLDEN_SAVE)) {
  const fixture = parseSaveJson(fs.readFileSync(GOLDEN_SAVE, 'utf8'));
  const keys = fixture.ok ? fixture.data.keys : [];
  const h = crypto.createHash('sha256');
  for (const key of keys) {
    h.update(JSON.stringify(loadPerson(key)) + '\n');
  }
  const digest = h.digest('hex');
  if (digest !== GOLDEN_SHA256) {
    throw new Error(`Golden 1314-card regression mismatch: got ${digest}, expected ${GOLDEN_SHA256}`);
  }
  console.log(`Golden card regression passed (${keys.length} cards, SHA-256 verified).`);
}

console.log(`Core & i18n check passed (${Object.keys(PACK_KINDS).length} pack kinds, ${Object.keys(I18N).length} locales).`);
