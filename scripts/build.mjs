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

// Explicit evaluation order matching the core module dependency graph (locales are gzipped separately on demand).
const BUNDLE_ORDER = [
  'src/utils/dom.js',
  'src/data/name-romanization.js',
  'src/data/historical-bios.js',
  'src/data/abilities.js',
  'src/data/historical-profiles.js',
  'src/data/demographics.js',
  'src/data/geography.js',
  'src/data/pixel-art.js',
  'src/data/pack-art.js',
  'src/data/name-packs.js',
  'src/i18n/s2t.js',
  'src/core/names.js',
  'src/core/population.js',
  'src/core/wishes.js',
  'src/core/geography.js',
  'src/core/packs.js',
  'src/core/storage.js',
  'src/i18n/index.js',
  'src/render/portraits.js',
  'src/render/pack3d.js',
  'src/audio/synth.js',
  'src/render/fx.js',
  'src/ui/interface.js',
  'src/ui/pack-opener.js',
  'src/ui/market.js',
  'src/ui/tray.js',
  'src/ui/share-gift.js',
  'src/ui/level-chest.js',
  'src/ui/trophies.js',
  'src/ui/save-transfer.js',
  'src/ui/bootstrap.js',
  'src/main.js',
];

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
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '');
  return `// === ${rel} ===\n${out.trim()}`;
}

function gzipBase64(text) {
  return zlib.gzipSync(Buffer.from(text, 'utf8'), { level: 9 }).toString('base64');
}

function buildStandaloneHtml() {
  const template = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = buildInlineCss();
  const jsParts = BUNDLE_ORDER.map((rel) => stripEsmSyntax(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
  const coreJs = `(async () => {\n'use strict';\n${jsParts.join('\n\n')}\n})();`;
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

  return template
    .replace(
      /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\/main\.css"\s*\/?>/,
      () => `<style>\n${css}\n</style>`
    )
    .replace(
      /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/,
      () => `<script>\n${bootstrap}\n</script>`
    );
}

// 1. Clean & emit modular static site in dist/
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(DIST, 'index.html'));
copyDir(path.join(ROOT, 'src'), path.join(DIST, 'src'));

// 2. Emit self-contained single-file offline build
const standalone = buildStandaloneHtml();
const standalonePath = path.join(DIST, '100bcards-standalone.html');
fs.writeFileSync(standalonePath, standalone, 'utf8');

console.log(`Built modular static site -> dist/index.html + dist/src/`);
console.log(`Built standalone offline HTML -> dist/100bcards-standalone.html (${(standalone.length / 1024 / 1024).toFixed(2)} MB)`);
