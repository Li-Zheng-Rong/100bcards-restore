import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

function buildInlineCss() {
  const mainCssPath = path.join(ROOT, 'src/styles/main.css');
  const mainCss = fs.readFileSync(mainCssPath, 'utf8');
  const cssParts = [];
  for (const match of mainCss.matchAll(/@import\s+["']([^"']+)["'];/g)) {
    const filePath = path.resolve(path.dirname(mainCssPath), match[1]);
    let css = fs.readFileSync(filePath, 'utf8');
    css = css.replace(/url\((['"]?)(\.\.\/assets\/fonts\/[^)'"]+)\1\)/g, (_, _q, relFont) => {
      const fontPath = path.resolve(path.dirname(filePath), relFont);
      const mime = fontPath.endsWith('.woff2') ? 'font/woff2' : 'font/woff';
      const b64 = fs.readFileSync(fontPath).toString('base64');
      return `url(data:${mime};base64,${b64})`;
    });
    cssParts.push(css);
  }
  return cssParts.join('\n');
}

const STATIC_IMPORT_RE = /^\s*(?:import|export)\b[\s\S]*?\bfrom\s+['"]([^'"]+)['"]/gm;
const SIDE_EFFECT_IMPORT_RE = /^\s*import\s+['"]([^'"]+)['"]/gm;

function resolveBundleOrder(entryRel) {
  const state = new Map(); // 0 = visiting, 1 = done
  const stack = [];
  const order = [];

  function visit(rel) {
    const norm = rel.split(path.sep).join('/');
    if (state.get(norm) === 1) return;
    if (state.get(norm) === 0) {
      const cycle = [...stack.slice(stack.indexOf(norm)), norm].join(' -> ');
      throw new Error(`Circular dependency detected during bundle resolution: ${cycle}`);
    }
    state.set(norm, 0);
    stack.push(norm);
    const full = path.join(ROOT, norm);
    const code = fs.readFileSync(full, 'utf8');
    const deps = new Set();
    for (const re of [STATIC_IMPORT_RE, SIDE_EFFECT_IMPORT_RE]) {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(code))) {
        const targetAbs = path.resolve(path.dirname(full), m[1]);
        const targetRel = path.relative(ROOT, targetAbs).split(path.sep).join('/');
        deps.add(targetRel);
      }
    }
    for (const dep of deps) visit(dep);
    stack.pop();
    state.set(norm, 1);
    order.push(norm);
  }

  visit(entryRel);
  return order;
}

const LOCALE_FILES = [
  ['en', 'src/i18n/locales/en.js'],
  ['zh-Hant', 'src/i18n/locales/zh-Hant.js'],
  ['ja', 'src/i18n/locales/ja.js'],
  ['ko', 'src/i18n/locales/ko.js'],
  ['es', 'src/i18n/locales/es.js'],
  ['pt', 'src/i18n/locales/pt.js'],
  ['fr', 'src/i18n/locales/fr.js'],
  ['de', 'src/i18n/locales/de.js'],
  ['it', 'src/i18n/locales/it.js'],
  ['ru', 'src/i18n/locales/ru.js'],
  ['ar', 'src/i18n/locales/ar.js'],
  ['hi', 'src/i18n/locales/hi.js'],
  ['id', 'src/i18n/locales/id.js'],
  ['tr', 'src/i18n/locales/tr.js'],
  ['vi', 'src/i18n/locales/vi.js'],
  ['th', 'src/i18n/locales/th.js'],
  ['_patches', 'src/i18n/locales/patches.js'],
];

function stripEsmSyntax(rel, code) {
  const out = code
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*import\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+\{[^}]*\}\s+from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/^\s*export\s+\{[^}]*\};?\s*$/gm, '')
    .replace(/^\s*export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
  return `// === ${rel} ===\n${out.trim()}`;
}

function gzipBase64(text) {
  return zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 }).toString('base64');
}

function buildStandaloneHtml() {
  const template = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = buildInlineCss();
  const bundleOrder = resolveBundleOrder('src/main.js');
  const jsParts = bundleOrder.map((rel) => stripEsmSyntax(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
  const coreJs = `(async () => {\n'use strict';\n${jsParts.join('\n\n')}\n})();`;

  // Catch top-level identifier collisions or syntax issues across concatenated modules at build time.
  try {
    new Function(coreJs);
  } catch (err) {
    throw new Error(`Standalone bundle syntax/collision check failed: ${err.message}`);
  }

  const coreGz = gzipBase64(coreJs);
  const localeGz = {};
  for (const [key, rel] of LOCALE_FILES) {
    localeGz[key] = gzipBase64(stripEsmSyntax(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
  }
  const bootstrap = `globalThis.__STANDALONE_GZ__=${JSON.stringify(localeGz)};
(async()=>{
  const b=atob("${coreGz}"),a=new Uint8Array(b.length);
  for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);
  const code=await new Response(new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  (new Function(code))();
})();`;

  return {
    moduleCount: bundleOrder.length,
    html: template
      .replace(
        /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\/main\.css"\s*\/?>/,
        () => `<style>\n${css}\n</style>`,
      )
      .replace(
        /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/,
        () => `<script>\n${bootstrap}\n</script>`,
      ),
  };
}

// 1. Clean & emit modular static site in dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(DIST, 'index.html'));
copyDir(path.join(ROOT, 'src'), path.join(DIST, 'src'));

// 2. Emit self-contained single-file offline build
const { html: standalone, moduleCount } = buildStandaloneHtml();
const standalonePath = path.join(DIST, '100bcards-standalone.html');
fs.writeFileSync(standalonePath, standalone, 'utf8');

console.log(`Built modular static site -> dist/index.html + dist/src/`);
console.log(`Built standalone offline HTML -> dist/100bcards-standalone.html (${moduleCount} modules, ${(standalone.length / 1024 / 1024).toFixed(2)} MB)`);
