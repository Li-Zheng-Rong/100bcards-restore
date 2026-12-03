import fs from 'node:fs';
import path from 'node:path';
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
      const b64 = fs.readFileSync(fontPath).toString('base64');
      return `url(data:font/woff;base64,${b64})`;
    });
    cssParts.push(css);
  }
  return cssParts.join('\n');
}

// Explicit evaluation order matching the original module dependency graph.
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
  'src/i18n/locales/en.js',
  'src/i18n/locales/zh-Hant.js',
  'src/i18n/locales/ja.js',
  'src/i18n/locales/ko.js',
  'src/i18n/locales/es.js',
  'src/i18n/locales/pt.js',
  'src/i18n/locales/fr.js',
  'src/i18n/locales/de.js',
  'src/i18n/locales/it.js',
  'src/i18n/locales/ru.js',
  'src/i18n/locales/ar.js',
  'src/i18n/locales/hi.js',
  'src/i18n/locales/id.js',
  'src/i18n/locales/tr.js',
  'src/i18n/locales/vi.js',
  'src/i18n/locales/th.js',
  'src/i18n/locales/patches.js',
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

const LOCALE_ALIAS = {
  ja: 'registerJa', ko: 'registerKo', es: 'registerEs', pt: 'registerPt',
  fr: 'registerFr', de: 'registerDe', it: 'registerIt', ru: 'registerRu',
  ar: 'registerAr', hi: 'registerHi', id: 'registerId', tr: 'registerTr',
  vi: 'registerVi', th: 'registerTh',
};

function stripEsmSyntax(rel, code) {
  let out = code
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^import\s+['"][^'"]+['"];\s*$/gm, '')
    .replace(/^export\s+(?=(?:async\s+)?function|const|let|var|class)/gm, '');

  const m = rel.match(/^src\/i18n\/locales\/([a-z-]+)\.js$/);
  if (m && LOCALE_ALIAS[m[1]]) {
    out = out.replace(/function\s+registerLocale\s*\(/, `function ${LOCALE_ALIAS[m[1]]}(`);
  }
  return `// === ${rel} ===\n${out.trim()}`;
}

function buildStandaloneHtml() {
  const template = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  const css = buildInlineCss();
  const jsParts = BUNDLE_ORDER.map((rel) => stripEsmSyntax(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8')));
  const localeBridge = `
globalThis.__STANDALONE_LOCALES__ = {
  en: registerEn, 'zh-Hant': registerZhHant,
  ja: registerJa, ko: registerKo, es: registerEs, pt: registerPt,
  fr: registerFr, de: registerDe, it: registerIt, ru: registerRu,
  ar: registerAr, hi: registerHi, id: registerId, tr: registerTr,
  vi: registerVi, th: registerTh,
};
globalThis.__STANDALONE_PATCHES__ = applyLocalePatches;`;
  // Insert bridge right after patches.js and before src/i18n/index.js
  const i18nIdx = BUNDLE_ORDER.indexOf('src/i18n/index.js');
  jsParts.splice(i18nIdx, 0, localeBridge);
  const bundledJs = `(async () => {\n'use strict';\n${jsParts.join('\n\n')}\n})();`;

  return template
    .replace(
      /<link\s+rel="stylesheet"\s+href="\.\/src\/styles\/main\.css"\s*\/?>/,
      () => `<style>\n${css}\n</style>`
    )
    .replace(
      /<script\s+type="module"\s+src="\.\/src\/main\.js"\s*><\/script>/,
      () => `<script>\n${bundledJs}\n</script>`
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
