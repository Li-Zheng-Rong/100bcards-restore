// 10-pull multi-card result grid (2 rows x 5 columns), highest-tier ceremony choreography, and detail inspection.

import { motion, sfx } from '../audio/synth.js';
import { packKind } from '../core/packs.js';
import { RARITIES, personKey } from '../core/population.js';
import { randomFor } from '../core/prng.js';
import { LANG, tr, trNode } from '../i18n/index.js';
import { TAU } from '../render/canvas-utils.js';
import { TIER_COLORS, band, bubble, clearTransientFx, emit, flash, floatDots, ripples } from '../render/fx.js';
import { portrait } from '../render/portraits.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { beat, rays } from './card-ceremony.js';
import { nameOf, prepareCardBackArt, renderPerson, safeHtml } from './card-view.js';
import { planMultiPull, show, views } from './router.js';

const multiView = views.multi;
const multiTitle = byId('multiTitle');
const multiSummary = byId('multiSummary');
const multiPacks = byId('multiPacks');
const multiGrid = byId('multiGrid');
const multiHint = byId('multiHint');
const multiActions = byId('multiActions');
const multiAgainBtn = byId('multiAgainButton');
const multiAgainLabel = byId('multiAgainLabel');
const dimEl = byId('dim');
const splashEl = byId('urSplash');

const TILE_UR_MOTES = Array.from({ length: 8 }, (_, i) => {
  const r = randomFor(193 + i, 0x3a);
  return `<i class="${r() < 0.4 ? 'star' : ''}" style="--x:${(8 + r() * 84).toFixed(1)}%;--d:${(4.2 + r() * 3.8).toFixed(2)}s;--t:${(-r() * 8).toFixed(2)}s;--s:${(0.55 + r() * 0.55).toFixed(2)};--h:${Math.floor(r() * 360)}deg;--w:${((r() - 0.5) * 14).toFixed(1)}px"></i>`;
}).join('');

let multiTimers = [];
let multiBatch = null;
let multiAnimating = false;
let multiAnimStartAt = 0;

function at(ms, fn) {
  multiTimers.push(setTimeout(fn, ms));
}

function clearMultiTimers() {
  multiTimers.forEach(clearTimeout);
  multiTimers = [];
}

function tileCenter(el) {
  const r = el.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2, r];
}

function formatShortAge(months) {
  if (months < 12) return `${months}个月`;
  return `${Math.floor(months / 12)}岁`;
}

function updateAgainButton() {
  const { totalCards } = planMultiPull(10);
  multiAgainBtn.hidden = totalCards < 2;
  if (totalCards >= 2) {
    multiAgainLabel.textContent = totalCards >= 10 ? '再来十连' : `再来${totalCards}连`;
  }
}

export function endMultiCeremony() {
  clearMultiTimers();
  multiAnimating = false;
  session.batchOpening = false;
  multiView.classList.remove('animating', 'dimmed');
  clearTransientFx();
  dimEl.style.opacity = '0';
  splashEl.classList.remove('go');
  rays.classList.remove('go');
  beat.classList.remove('go');
}

function setMultiHint(zhText) {
  multiHint.textContent = LANG === 'zh' ? zhText : tr(zhText);
}

function settleGridNow() {
  endMultiCeremony();
  multiGrid.querySelectorAll('.multi-card').forEach(tile => {
    tile.classList.add('dealt', 'flipped');
    tile.classList.remove('tease-3', 'tease-4', 'foil', 'dissolve');
  });
  setMultiHint('点击任意卡片查看详情');
  multiActions.classList.remove('waiting');
  multiView.classList.add('settled');
  session.batchOpening = false;
  session.onCheckTrophies?.();
}

function buildGridDom(entries, packRuns, bestTier) {
  const showPackTag = packRuns.length > 1;
  multiTitle.textContent = entries.length >= 10 ? '十连结果' : `${entries.length}连结果`;

  const counts = [0, 0, 0, 0, 0];
  for (const e of entries) counts[e.person.tier]++;
  const chips = [];
  for (let t = 4; t >= 0; t--) {
    if (counts[t]) chips.push(`<span class="rarity ${RARITIES[t].key}">${RARITIES[t].key}<strong>×${counts[t]}</strong></span>`);
  }
  multiSummary.innerHTML = chips.join('');
  multiPacks.textContent = packRuns.map(r => `${tr(packKind(r.key).name)} ×${r.count}`).join(' · ');

  const mid = (entries.length - 1) / 2;
  multiGrid.innerHTML = entries.map((entry, idx) => {
    const p = entry.person;
    const grade = RARITIES[p.tier].key;
    const col = idx % 5;
    const row = Math.floor(idx / 5);
    const dealX = ((2 - col) * 42).toFixed(0);
    const dealY = ((0.5 - row) * 64 + 26).toFixed(0);
    const dealR = ((idx - mid) * 1.6).toFixed(1);
    const packLabel = showPackTag ? `<span class="multi-pack-tag">${safeHtml(tr(packKind(entry.packKey).name))}</span>` : '';
    const extraFx = p.tier === 4
      ? `<div class="foil-skin" aria-hidden="true"></div><div class="ur-motes" aria-hidden="true">${TILE_UR_MOTES}</div>`
      : '';
    return `<button type="button" class="multi-card rarity-frame ${grade}" role="listitem" data-multi-idx="${idx}" style="--deal-x:${dealX}px;--deal-y:${dealY}px;--deal-r:${dealR}deg" aria-label="${grade} ${safeHtml(nameOf(p))} ${p.score}">
      <span class="multi-card-body">
        <span class="multi-card-back" aria-hidden="true"></span>
        <span class="multi-card-face">
          ${extraFx}
          <span class="multi-card-glint" aria-hidden="true"></span>
          <span class="multi-thumb">
            <canvas width="336" height="176" aria-hidden="true"></canvas>
            <span class="multi-badge-row"><span class="rarity ${grade}">${grade}<strong>${p.score}</strong></span>${packLabel}</span>
          </span>
          <span class="multi-meta">
            <strong>${safeHtml(nameOf(p))}</strong>
            <small>${safeHtml(p.nation || p.place)} · ${formatShortAge(p.age)}</small>
          </span>
        </span>
      </span>
    </button>`;
  }).join('');

  if (LANG !== 'zh') trNode(multiView);
  multiGrid.querySelectorAll('.multi-thumb canvas').forEach((canvas, i) => {
    portrait(canvas, entries[i].person);
  });
  multiView.dataset.best = RARITIES[bestTier].key;
  updateAgainButton();
}

function flipTile(tile, person, big) {
  const tier = person.tier;
  const needFx = !motion.matches && tier > 0;
  const center = needFx ? tileCenter(tile) : null;
  tile.classList.remove('tease-3', 'tease-4');
  tile.classList.add('flipped');
  if (!center) return;
  const [x, y, r] = center;
  const colors = TIER_COLORS[tier];
  if (tier === 1) {
    emit(x, y, 10, { colors, spread: TAU, speed: [35, 130], life: [0.3, 0.65], size: [1.1, 2.4], gravity: 40, drag: 2.2, jitter: r.width * 0.35 });
  } else if (tier === 2) {
    ripples(x, y, colors, 2, big * 0.36, 1.4, 0.22);
    floatDots(x, y, 2, 26, r.width * 0.85);
  } else if (tier === 3) {
    ripples(x, y, colors, 4, big * 0.62, 1.9, 0.22);
    floatDots(x, y, 3, 55, r.width * 1.15);
    emit(x, y, 28, { colors, spread: TAU, speed: [80, 290], life: [0.5, 1.05], size: [1.5, 3.4], gravity: 30, drag: 1.8 });
  } else if (tier === 4) {
    ripples(x, y, colors, 5, big * 0.85, 2.2, 0.22);
    floatDots(x, y, 4, 72, r.width * 1.35);
    const holo = ['#e8437f', '#f08a2c', '#e8c22a', '#2fc08c', '#3b82f6', '#8b5cf6'];
    emit(innerWidth / 2, -12, 34, { colors: holo, spread: TAU, speed: [40, 170], life: [2.2, 3.4], size: [2, 4.2], gravity: 150, drag: 1.1, jitter: innerWidth * 0.55 });
  }
}

function runMultiCeremony(entries, bestTier) {
  endMultiCeremony();
  multiView.classList.remove('settled');
  if (motion.matches) {
    settleGridNow();
    sfx('reveal', Math.min(4, bestTier));
    return;
  }

  multiAnimating = true;
  multiAnimStartAt = performance.now();
  multiView.classList.add('animating');
  setMultiHint('点击空白处跳过动画');
  multiActions.classList.add('waiting');
  const tiles = [...multiGrid.querySelectorAll('.multi-card')];
  const big = Math.max(innerWidth, innerHeight);
  const colors = TIER_COLORS[bestTier];
  const cx = innerWidth / 2;
  const cy = innerHeight * 0.45;

  const splash = (text, cls, delay) => {
    splashEl.querySelector('b').textContent = text;
    splashEl.className = 'ur-splash ' + cls;
    void splashEl.offsetWidth;
    at(delay, () => splashEl.classList.add('go'));
  };

  // Phase A: Highest-tier full-screen buildup
  let dealStart = 40;
  if (bestTier === 1) {
    dealStart = 90;
    ripples(cx, cy, colors, 2, big * 0.52, 1.6, 0.26);
    floatDots(cx, cy, 1, 22, innerWidth * 0.25);
  } else if (bestTier === 2) {
    dealStart = 420;
    dimEl.style.opacity = '0.46';
    multiView.classList.add('dimmed');
    sfx('swell', 2);
    band(['#efe4ff', '#b98cff', '#8b4dff', '#efe4ff'], { duration: 1.6, thick: 0.45, amp: 18, alpha: 0.55 });
    band(['#fbf6ff', '#d9c2ff', '#fbf6ff'], { duration: 1.8, thick: 0.28, amp: 12, alpha: 0.42, delay: 0.18 });
    bubble(cx, innerHeight + 10, 26, { colors, spreadX: innerWidth * 0.5, size: [3, 11], rise: [120, 250], life: [1.8, 2.8], window: 1.0 });
  } else if (bestTier === 3) {
    dealStart = 1280;
    dimEl.style.opacity = '0.68';
    multiView.classList.add('dimmed');
    sfx('urIntro');
    const gold = ['#fff1cc', '#ffd36b', '#f5a623', '#ff7a1a', '#ffd36b', '#fff1cc'];
    band(gold, { duration: 2.3, thick: 1.25, amp: 24, alpha: 0.84 });
    band(gold.slice().reverse(), { duration: 2.5, thick: 0.55, amp: 16, alpha: 0.45, delay: 0.22 });
    bubble(cx, innerHeight + 10, 48, { colors, spreadX: innerWidth * 0.55, size: [4, 15], rise: [140, 300], life: [2.0, 3.0], window: 1.6 });
    splash('SSR', 'ssr', 180);
  } else if (bestTier === 4) {
    dealStart = 1850;
    dimEl.style.opacity = '0.86';
    multiView.classList.add('dimmed');
    sfx('urBuild');
    const holo = ['#e8437f', '#f08a2c', '#e8c22a', '#2fc08c', '#3b82f6', '#8b5cf6', '#e8437f'];
    rays.classList.remove('go');
    void rays.offsetWidth;
    rays.classList.add('go');
    const pulse = (k, scale) => {
      ripples(cx, cy, [holo[k % 6]], 1, big * scale, 0.85, 0);
      beat.classList.remove('go');
      void beat.offsetWidth;
      beat.classList.add('go');
    };
    [0, 520, 960].forEach((d, i) => at(d + 200, () => pulse(i, 0.34 + i * 0.12)));
    at(1150, () => {
      sfx('urDrop');
      splash('UR', 'ur', 0);
      flash.className = 'flash UR';
      void flash.offsetWidth;
      flash.classList.add('go');
      band(holo, { duration: 2.5, thick: 1.4, amp: 26, alpha: 0.88 });
      band(holo.slice().reverse(), { duration: 2.7, thick: 0.65, amp: 18, alpha: 0.5, delay: 0.25 });
      bubble(cx, innerHeight + 10, 44, { colors, spreadX: innerWidth * 0.55, size: [4, 15], rise: [140, 300], life: [2.0, 3.0], window: 1.6 });
    });
  }

  // Phase B: Deal all cards into 2x5 grid face-down
  const dealStep = 40;
  tiles.forEach((tile, idx) => {
    at(dealStart + idx * dealStep, () => {
      tile.classList.add('dealt');
      if (idx === 0) sfx('flip');
      const tier = entries[idx].person.tier;
      if (tier >= 3 && tier === bestTier) tile.classList.add('tease-' + tier);
    });
  });

  // Phase C: Wave-flip ordinary/lower cards first, then dramatic climax flip for highest-tier cards (SSR/UR)
  const flipStart = dealStart + tiles.length * dealStep + 180;
  const flipStep = 52;
  const climaxIndices = [];
  let waveOrder = 0;

  entries.forEach((entry, idx) => {
    const tier = entry.person.tier;
    if (bestTier >= 3 && tier === bestTier) {
      climaxIndices.push(idx);
      return;
    }
    const t = flipStart + waveOrder * flipStep;
    waveOrder++;
    at(t, () => {
      flipTile(tiles[idx], entry.person, big);
      if (tier >= 2) sfx('reveal', tier);
      else if (waveOrder === 1 || idx === entries.length - 1) sfx('flip');
    });
  });

  let climaxEnd = flipStart + waveOrder * flipStep + 260;

  if (bestTier <= 2) {
    at(flipStart + Math.min(2, entries.length - 1) * flipStep, () => sfx('reveal', bestTier));
  } else if (bestTier === 3) {
    const ssrStart = flipStart + waveOrder * flipStep + 300;
    climaxIndices.forEach((idx, k) => {
      at(ssrStart + k * 240, () => {
        if (k === 0) sfx('reveal', 4);
        else sfx('bloop', 3);
        flipTile(tiles[idx], entries[idx].person, big);
      });
    });
    climaxEnd = ssrStart + climaxIndices.length * 240 + 480;
  } else if (bestTier === 4) {
    const urStart = flipStart + waveOrder * flipStep + 320;
    climaxIndices.forEach((idx, k) => {
      const tile = tiles[idx];
      at(urStart + k * 220, () => {
        tile.classList.add('foil');
        tile.classList.remove('tease-4');
        tile.classList.add('flipped');
        if (k === 0) sfx('urShimmer');
      });
      at(urStart + k * 220 + 420, () => {
        tile.classList.add('dissolve');
      });
      at(urStart + k * 220 + 1080, () => {
        tile.classList.remove('foil', 'dissolve');
        if (k === 0) sfx('urLand');
        flipTile(tile, entries[idx].person, big);
      });
    });
    climaxEnd = urStart + climaxIndices.length * 220 + 1380;
  }

  // Phase D: Settle & unlock actions
  at(climaxEnd, () => {
    multiAnimating = false;
    multiView.classList.remove('animating');
    setMultiHint('点击任意卡片查看详情');
    multiActions.classList.remove('waiting');
    multiView.classList.add('settled');
    session.batchOpening = false;
    session.onCheckTrophies?.();
    at(bestTier >= 3 ? 900 : 400, () => {
      dimEl.style.opacity = '0';
      multiView.classList.remove('dimmed');
      rays.classList.remove('go');
    });
  });
}

export function showMultiResult(entries, packRuns, bestTier) {
  multiBatch = { entries, packRuns, bestTier };
  prepareCardBackArt();
  buildGridDom(entries, packRuns, bestTier);
  show('multi');
  runMultiCeremony(entries, bestTier);
}

export function returnToMultiResult() {
  if (!multiBatch) {
    session.onPrepareNext?.();
    return;
  }
  show('multi');
  updateAgainButton();
  multiActions.classList.remove('waiting');
  multiView.classList.add('settled');
}

export function refreshMultiLabels() {
  if (!multiBatch || session.screen !== 'multi') return;
  buildGridDom(multiBatch.entries, multiBatch.packRuns, multiBatch.bestTier);
  settleGridNow();
}

export function initMultiPull() {
  session.onReturnToMulti = returnToMultiResult;
  session.onEndMultiCeremony = endMultiCeremony;

  document.addEventListener('click', event => {
    if (!multiAnimating || session.screen !== 'multi') return;
    if (performance.now() - multiAnimStartAt < 150) return;
    if (event.target.closest('#multiClose')) return;
    sfx('tick');
    settleGridNow();
  });

  multiGrid.addEventListener('click', event => {
    const tile = event.target.closest('[data-multi-idx]');
    if (!tile || !multiBatch || multiAnimating) return;
    const idx = Number(tile.dataset.multiIdx);
    const entry = multiBatch.entries[idx];
    if (!entry) return;
    sfx('flip');
    renderPerson(entry.person, 'multi', false);
  });

  const closeToHome = () => {
    sfx('nav');
    endMultiCeremony();
    multiBatch = null;
    session.opening = false;
    session.batchOpening = false;
    session.onPrepareNext?.();
  };

  byId('multiBackHome').addEventListener('click', closeToHome);
  byId('multiClose').addEventListener('click', closeToHome);

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || session.screen !== 'multi') return;
    if (multiAnimating) {
      sfx('tick');
      settleGridNow();
    } else {
      closeToHome();
    }
  });

  multiAgainBtn.addEventListener('click', () => {
    if (multiAnimating) return;
    sfx('tick');
    endMultiCeremony();
    multiBatch = null;
    session.onMultiAgain?.();
  });
}
