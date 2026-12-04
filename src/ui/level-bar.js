// Level progression bar, exp charge flights, level-up dialog, odds dialog, and chest counter badge.

import { motion, sfx } from '../audio/synth.js';
import { RARITIES } from '../core/population.js';
import { LEVEL_CELLS, LEVEL_CHARGE, applyLevel, levelWeights, save } from '../core/storage.js';
import { TAU, mixHex, mobileRender } from '../render/canvas-utils.js';
import { easeInOut, emit, fxHooks, mote, ring, startFx } from '../render/fx.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { openDialog } from './dialog.js';
import { fitDock, updateBaseBatchButton } from './router.js';

const levelRow = byId('levelRow');
const levelBar = byId('levelBar');
const levelNum = byId('levelNum');
export const levelChest = byId('levelChest');
export const chestBadge = byId('chestBadge');
export const levelDialog = byId('levelDialog');

save.level.tints ??= [];
export const levelShown = { lv: save.level.lv, charge: save.level.charge, tints: save.level.tints.slice() };

const EXP_NAMES = ['普通卡', '稀有卡', '超稀有卡', 'SSR卡', 'UR卡'];
const EXP_BASE = [['#9aa6ba'], ['#2f7bff'], ['#8b4dff'], ['#ff9412'], ['#ff3d7f', '#ff9f0a', '#f5c400', '#18c98f', '#2f9bff', '#a855f7']];
const EXP_SHADES = EXP_BASE.map(list => list.flatMap(c => [mixHex(c, '#ffffff', 0.5), mixHex(c, '#ffffff', 0.25), c, c, mixHex(c, '#000000', 0.18), mixHex(c, '#000000', 0.34)]));
const EXP_FILL = [
  'linear-gradient(180deg,#e6ebf3,#aab4c6)',
  'linear-gradient(180deg,#8cc0ff,#2f6fe0)',
  'linear-gradient(180deg,#c9a3ff,#7a3fe0)',
  'linear-gradient(180deg,#ffd27a,#f08a12)',
  'linear-gradient(90deg,#ff3d7f,#ff9f0a,#f5c400,#18c98f,#2f9bff,#a855f7)',
];

let chargeQueue = [];
let chargeBusy = false;
let chargeEpoch = 0;
let activeChargeItems = [];
let fastTrophyItems = [];
let fastTrophyRunning = false;
let trophyUpgradePending = false;
let trophyFlushTimer = 0;
let chestSeen = null;
let chestUnlaunched = 0;
export let levelFrom = null;
let levelSoon = null;
let levelDialogFrom = null;
let levelDialogTo = null;

export function setLevelFrom(v) { levelFrom = v; }
export function getChestUnlaunched() { return chestUnlaunched; }
export function setChestUnlaunched(v) { chestUnlaunched = v; }
export const chestShown = () => Math.max(0, (save.chests ?? 0) - Math.max(0, save.level.lv - levelShown.lv));

const cellTimers = new Map();
function clearTint(cell) {
  clearTimeout(cellTimers.get(cell));
  cellTimers.delete(cell);
  cell.style.background = '';
  cell.classList.remove('tint', 'ur');
}
const paintCell = (cell, tier) => {
  cell.classList.toggle('ur', tier === 4);
  cell.style.background = tier === 4 ? '' : EXP_FILL[tier];
};

function renderDock() {
  let changed = !renderDock.ready;
  const shown = [['marketButton', 2], ['giftButton', 3]].map(([id, need]) => {
    const el = byId(id);
    const open = levelShown.lv >= need;
    if (el.hidden === open) {
      changed = true;
      if (open && renderDock.ready) el.classList.add('unlock');
      el.hidden = !open;
    }
    return open;
  });
  if (changed) {
    document.querySelector('.home-entries').style.gridTemplateColumns = `repeat(${3 + Number(shown[0])},1fr)`;
    renderDock.ready = true;
    requestAnimationFrame(fitDock);
  }
}

export function renderChest() {
  if (!levelChest) return;
  const n = chestShown() + (chestUnlaunched || 0);
  if (n === chestSeen) return;
  levelChest.classList.toggle('has', n > 0);
  chestBadge.hidden = !n;
  chestBadge.textContent = n;
  if (chestSeen !== null && n > chestSeen) {
    levelChest.classList.remove('got');
    void levelChest.offsetWidth;
    levelChest.classList.add('got');
    setTimeout(() => levelChest.classList.remove('got'), 620);
  }
  chestSeen = n;
}

export function renderLevel() {
  renderDock();
  renderChest();
  updateBaseBatchButton();
  if (renderLevel.lastLv !== levelShown.lv) {
    renderLevel.lastLv = levelShown.lv;
    levelNum.textContent = levelShown.lv + ' 级';
  }
  [...levelBar.children].forEach((cell, i) => {
    const on = i < levelShown.charge;
    cell.classList.toggle('on', on);
    if (!cellTimers.has(cell)) {
      cell.classList.remove('tint');
      if (on) paintCell(cell, levelShown.tints[i] ?? 0);
      else { cell.style.background = ''; cell.classList.remove('ur'); }
    }
  });
}

export function gainExp(tier) {
  const L = save.level;
  L.tints ??= [];
  const up = () => { L.charge = 0; L.lv++; L.tints = []; save.chests = (save.chests ?? 0) + 1; };
  for (let n = LEVEL_CHARGE[tier] ?? 0; n > 0; n--) {
    if (L.charge >= LEVEL_CELLS) up();
    L.charge++;
    L.tints.push(tier);
  }
  if (L.charge >= LEVEL_CELLS) up();
  applyLevel();
}

export const chargeItem = (tier, from, name) => ({ tier, from, label: (name ?? EXP_NAMES[tier]) + ' exp+' + LEVEL_CHARGE[tier] });

export function addCharge(tiers) {
  for (const tier of tiers) {
    gainExp(tier);
    chargeQueue.push(chargeItem(tier, 'pack'));
  }
}

export function levelUpFx() {
  levelRow.classList.remove('up');
  void levelRow.offsetWidth;
  levelRow.classList.add('up');
  sfx('levelUp');
  const bar = levelBar.getBoundingClientRect();
  const num = levelNum.getBoundingClientRect();
  const cx = bar.x + bar.width / 2;
  const cy = bar.y + bar.height / 2;
  const gold = ['#ffe9a6', '#f6c84e', '#ffffff', '#8fe07a', '#35b04f'];
  for (let i = 0; i < LEVEL_CELLS; i++) {
    emit(bar.x + (bar.width * (i + 0.5)) / LEVEL_CELLS, cy, 7, { colors: gold, angle: -Math.PI / 2, spread: Math.PI * 1.2, speed: [90, 360], life: [0.6, 1.3], size: [1.6, 4], gravity: 380, drag: 1.6, delay: i * 0.018 });
  }
  ring(cx, cy, '#f6c84e', bar.width * 0.75, 0.8);
  ring(cx, cy, '#8fe07a', bar.width * 1.1, 1, 0.08);
  ring(num.x + num.width / 2, num.y + num.height / 2, '#ffe9a6', 60, 0.7, 0.05);
  const splash = byId('levelSplash');
  splash.textContent = levelShown.lv + ' 级';
  splash.classList.remove('go');
  void splash.offsetWidth;
  splash.classList.add('go');
}

function levelUnit(tier) {
  if (levelShown.charge >= LEVEL_CELLS) {
    levelShown.charge = 0;
    levelShown.tints = [];
    levelShown.lv++;
    [...levelBar.children].forEach(clearTint);
    renderLevel();
    levelUpFx();
  }
  const cell = levelBar.children[levelShown.charge];
  levelShown.charge++;
  levelShown.tints.push(tier);
  clearTint(cell);
  cell.classList.add('on', 'tint');
  paintCell(cell, tier);
  cell.classList.remove('pop');
  void cell.offsetWidth;
  cell.classList.add('pop');
  cellTimers.set(cell, setTimeout(() => { cellTimers.delete(cell); cell.classList.remove('tint'); }, 1000));
}

const CHARGE_T = { burst: 0.42, gather: 0.34, hold: 0.26, depart: 0.42, fly: 0.5, gap: 0.5 };
const expStack = [];
let barCellCenters = null;
function levelBarCenter(index) {
  if (!barCellCenters) {
    barCellCenters = [...levelBar.children].map(el => {
      const r = el.getBoundingClientRect();
      return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
    });
  }
  return barCellCenters[index] || barCellCenters[0] || { x: innerWidth / 2, y: 100 };
}

function chargeSource(from) {
  const r = byId(from === 'pack' ? 'binderButton' : 'trophyButton').getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, top: r.y };
}

function expBubble(item, src) {
  const stack = expStack;
  const el = document.createElement('div');
  const cut = item.label.lastIndexOf(' ');
  el.className = 'exp-tag t' + item.tier;
  el.innerHTML = `<i></i><span>${item.label.slice(0, cut)}</span><b>${item.label.slice(cut + 1)}</b>`;
  document.body.appendChild(el);
  const w = el.offsetWidth;
  const half = w / 2 + 8;
  const left = Math.max(half, Math.min(innerWidth - half, src.x));
  const top = src.top - 8;
  el.style.left = left + 'px';
  el.style.top = top + 'px';
  el._owner = item;
  item.gx = left;
  item._baseTop = top;
  item.gy = top - 15;
  item.gw = w * 0.56;
  stack.unshift(el);
  stack.forEach((b, i) => {
    b.style.setProperty('--slot', i);
    if (b._owner) b._owner.gy = b._owner._baseTop - i * 37 - 15;
  });
  void el.offsetWidth;
  el.classList.add('in');
  item.el = el;
  item.stack = stack;
}

function expBubbleGone(item, quick) {
  const el = item.el;
  if (!el) return;
  item.el = null;
  const i = item.stack.indexOf(el);
  if (i >= 0) item.stack.splice(i, 1);
  if (quick) { el.remove(); return; }
  el.classList.add('out');
  setTimeout(() => el.remove(), 460);
}

const trophyTextItems = new Set();
function showTrophyText(item, src) {
  const label = { tier: item.tier, label: item.label };
  expBubble(label, src);
  label.el.classList.add('trophy-exp-tag');
  trophyTextItems.add(label);
  label.timer = setTimeout(() => {
    trophyTextItems.delete(label);
    expBubbleGone(label);
  }, (CHARGE_T.burst + CHARGE_T.gather + CHARGE_T.hold + CHARGE_T.depart) * 1000);
}

export function clearTrophyText() {
  for (const label of trophyTextItems) {
    clearTimeout(label.timer);
    expBubbleGone(label, true);
  }
  trophyTextItems.clear();
  document.querySelectorAll('.trophy-exp-tag').forEach(el => el.remove());
}

export function shownFromSave() {
  const L = save.level;
  let lv = L.lv;
  let charge = L.charge;
  let tints = (L.tints ??= []).slice();
  const pending = [...chargeQueue, ...activeChargeItems, ...session.dockCharges, ...fastTrophyItems].filter(item => !item.credited);
  for (const item of pending.reverse()) {
    for (let n = Math.max(0, (LEVEL_CHARGE[item.tier] ?? 0) - (item.filled ?? 0)); n > 0; n--) {
      if (charge === 0) {
        if (lv <= 1) break;
        lv--;
        charge = LEVEL_CELLS;
        tints = Array(LEVEL_CELLS).fill(0);
      }
      charge--;
      tints.pop();
    }
  }
  levelShown.lv = lv;
  levelShown.charge = charge;
  levelShown.tints = tints;
}

function blockForLevel() {
  byId('levelBlock').hidden = true;
}

function oddsPct(weights, i) {
  const p = (100 * weights[i]) / weights.reduce((a, b) => a + b, 0);
  const rounded = p.toFixed(4);
  return p > 0 && rounded === '0.0000' ? '&lt;0.0001%' : rounded + '%';
}

export function levelUpDialog() {
  if (session.screen !== 'home' || session.opening || session.grip) { blockForLevel(); return; }
  const open = !levelDialog.hidden && levelDialogFrom !== null;
  const from = open ? levelDialogFrom : levelFrom;
  const to = levelShown.lv;
  levelFrom = null;
  if (from === null || to <= from) { if (!open) blockForLevel(); return; }
  if (open && to === levelDialogTo) return;
  levelDialogFrom = from;
  levelDialogTo = to;
  const before = levelWeights(from);
  const after = levelWeights(to);
  byId('levelDialogBody').innerHTML = `<div class="lu-rays" aria-hidden="true"></div>
    <p class="lu-title">升级</p>
    <div class="lu-levels"><span class="lu-old">${from}</span><svg viewBox="0 0 40 16" aria-hidden="true"><path d="M2 8h30M26 2l8 6-8 6" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg><span class="lu-new">${to}</span><i>级</i></div>
    <div class="lu-rows">${RARITIES.map((r, i) => {
      const a = oddsPct(before, i);
      const b = oddsPct(after, i);
      const up = after[i] / after.reduce((x, y) => x + y, 0) > before[i] / before.reduce((x, y) => x + y, 0);
      return `<div class="lu-row${a === b ? ' same' : up ? ' up' : ' down'}" style="--i:${i}"><span class="rarity ${r.key}">${r.key}</span><span class="lu-a">${a}</span><svg viewBox="0 0 16 10" aria-hidden="true"><path d="M1 5h11M9 1.500l4 3.500-4 3.500" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round" stroke-linejoin="round"/></svg><b class="lu-b">${b}</b></div>`;
    }).join('')}</div>
    <button type="button" class="lu-ok" id="levelDialogOk">太棒了！</button>`;
  if (!open) {
    levelDialog.hidden = false;
    void levelDialog.offsetWidth;
    levelDialog.classList.add('in');
    sfx('levelParty');
  }
  byId('levelDialogOk').focus({ preventScroll: true });
}

function announceTrophyUpgrade() {
  if (!trophyUpgradePending || session.screen !== 'home' || session.opening || session.grip) return;
  trophyUpgradePending = false;
  const before = levelShown.lv;
  for (const item of [...chargeQueue, ...activeChargeItems, ...session.dockCharges, ...fastTrophyItems]) {
    item.credited = true;
    item.filled = LEVEL_CHARGE[item.tier] ?? 0;
  }
  clearTimeout(levelSoon);
  levelSoon = null;
  for (const cell of levelBar.children) clearTint(cell);
  shownFromSave();
  renderLevel();
  if (levelShown.lv > before) {
    levelFrom = levelFrom === null ? before : Math.min(levelFrom, before);
    levelUpFx();
    levelUpDialog();
    levelFrom = levelShown.lv;
  } else if (levelFrom !== null) {
    levelUpDialog();
  }
}

export function flushTrophyExp() {
  if (session.screen !== 'home' || session.opening || session.batchOpening) return;
  if (!session.dockCharges.length && !trophyUpgradePending) return;
  if (session.grip) {
    if (!trophyFlushTimer) trophyFlushTimer = setTimeout(() => { trophyFlushTimer = 0; flushTrophyExp(); }, 80);
    return;
  }
  clearTimeout(trophyFlushTimer);
  trophyFlushTimer = 0;
  announceTrophyUpgrade();
  if (!session.dockCharges.length) return;
  const exp = session.dockCharges.splice(0);
  if (motion.matches) {
    const before = levelShown.lv;
    shownFromSave();
    renderLevel();
    if (levelShown.lv > before) { levelFrom ??= before; levelUpFx(); levelUpDialog(); }
    return;
  }
  const now = performance.now();
  const src = chargeSource('dock');
  for (const item of exp) {
    const units = LEVEL_CHARGE[item.tier] ?? 0;
    const count = Math.min(mobileRender ? 28 : 54, 18 + units * 2);
    const shades = EXP_SHADES[item.tier];
    item.start = now;
    item.filled = item.credited ? units : 0;
    item.arrived = 0;
    item.parts = Array.from({ length: count }, (_, i) => ({
      sx: src.x + (Math.random() - 0.5) * src.w * 0.35,
      sy: src.y + (Math.random() - 0.5) * 8,
      leave: (CHARGE_T.depart * 0.5 * i) / count,
      bend: (Math.random() - 0.5) * 110,
      size: (1.8 + Math.random() * 2.4) * (item.tier >= 3 ? 1.2 : 1),
      color: shades[Math.floor(Math.random() * shades.length)],
      star: i % 3 === 0,
      hist: [],
      done: false,
    }));
    showTrophyText(item, src);
    fastTrophyItems.push(item);
  }
  if (fastTrophyRunning) return;
  fastTrophyRunning = true;
  barCellCenters = null;
  fxHooks.push(() => {
    if (session.screen !== 'home') {
      for (const item of fastTrophyItems) expBubbleGone(item, true);
      fastTrophyItems = [];
      fastTrophyRunning = false;
      barCellCenters = null;
      shownFromSave();
      renderLevel();
      return false;
    }
    const time = performance.now();
    for (const item of fastTrophyItems) {
      const t = (time - item.start) / 1000;
      const units = LEVEL_CHARGE[item.tier] ?? 0;
      const { x: tx, y: ty } = levelBarCenter(Math.min(LEVEL_CELLS - 1, levelShown.charge >= LEVEL_CELLS ? 0 : levelShown.charge));
      for (const p of item.parts) {
        if (p.done || t < p.leave) continue;
        const k = Math.min(1, (t - p.leave) / (CHARGE_T.fly * 0.5));
        const e = easeInOut(k);
        const u = 1 - e;
        const cx = (p.sx + tx) / 2 + p.bend;
        const cy = Math.min(p.sy, ty) - 60 - Math.abs(p.bend) * 0.3;
        const x = u * u * p.sx + 2 * u * e * cx + e * e * tx;
        const y = u * u * p.sy + 2 * u * e * cy + e * e * ty;
        const size = p.size * (1 - 0.5 * e);
        if (k >= 1) { p.done = true; item.arrived++; continue; }
        p.hist.push(x, y);
        if (p.hist.length > 8) p.hist.splice(0, 2);
        for (let h = 0; h < p.hist.length - 2; h += 2) {
          const f = (h / 2 + 1) / (p.hist.length / 2);
          mote(p.hist[h], p.hist[h + 1], size * f * 0.7, p.color, f * 0.35, false);
        }
        mote(x, y, size, p.color, Math.min(1, k * 8), p.star);
      }
      const due = Math.floor((item.arrived / item.parts.length) * units + 1e-6);
      while (item.filled < due) {
        item.filled++;
        levelUnit(item.tier);
        sfx('cell', (levelShown.charge + LEVEL_CELLS - 1) % LEVEL_CELLS);
      }
      item.done = item.arrived >= item.parts.length;
    }
    fastTrophyItems = fastTrophyItems.filter(item => !item.done);
    if (fastTrophyItems.length) return true;
    fastTrophyRunning = false;
    const before = levelShown.lv;
    shownFromSave();
    renderLevel();
    if (levelShown.lv > before) { levelFrom ??= before; levelUpFx(); levelUpDialog(); }
    return false;
  });
  startFx();
}

export function playCharge() {
  if (session.batchOpening || (session.screen === 'result' && session.resultSource === 'batch')) return;
  flushTrophyExp();
  if (chargeBusy || session.opening) return;
  if (!chargeQueue.length) {
    if (levelFrom !== null && levelDialog.hidden) levelUpDialog();
    return;
  }
  levelFrom ??= levelShown.lv;
  const settle = () => { shownFromSave(); renderLevel(); session.onCheckTrophies?.(); };
  if (motion.matches || session.screen !== 'home') {
    chargeQueue = [];
    settle();
    levelUpDialog();
    return;
  }
  chargeBusy = true;
  const epoch = ++chargeEpoch;
  barCellCenters = null;
  if (save.level.lv > levelShown.lv) blockForLevel();
  const T = CHARGE_T;
  const streamAt = T.burst + T.gather + T.hold;
  const items = [];
  activeChargeItems = items;
  let clock = 0;
  const take = () => {
    const gap = chargeQueue.length >= 3 ? T.gap * 0.35 : T.gap;
    while (chargeQueue.length) {
      const item = chargeQueue.shift();
      items.push({ ...item, start: Math.max(clock, items.length ? items.at(-1).start + gap : 0), parts: null, done: false, filled: item.credited ? LEVEL_CHARGE[item.tier] : 0, arrived: 0 });
    }
  };
  const finish = () => {
    if (epoch !== chargeEpoch) return;
    for (const item of items) expBubbleGone(item, true);
    activeChargeItems = [];
    chargeBusy = false;
    barCellCenters = null;
    settle();
    if (chargeQueue.length) playCharge();
    else levelUpDialog();
  };
  take();
  let last = performance.now();
  fxHooks.push(() => {
    if (epoch !== chargeEpoch) return false;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    clock += dt;
    take();
    if (session.screen !== 'home') {
      for (const item of items) expBubbleGone(item, true);
      activeChargeItems = [];
      chargeQueue = [];
      chargeBusy = false;
      barCellCenters = null;
      settle();
      blockForLevel();
      return false;
    }
    const { x: tx, y: ty } = levelBarCenter(Math.min(LEVEL_CELLS - 1, levelShown.charge >= LEVEL_CELLS ? 0 : levelShown.charge));
    for (const item of items) {
      const t = clock - item.start;
      if (t < 0 || item.done) continue;
      if (!item.parts) {
        const src = chargeSource(item.from);
        const units = LEVEL_CHARGE[item.tier];
        const count = Math.min(54, 18 + units * 2);
        const shades = EXP_SHADES[item.tier];
        item.parts = Array.from({ length: count }, (_, i) => {
          const ang = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          return {
            sx: src.x + (Math.random() - 0.5) * src.w * 0.4,
            sy: src.y,
            vx: Math.cos(ang),
            vy: Math.sin(ang),
            reach: 40 + Math.random() * 60,
            spin: (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4),
            phase: Math.random() * TAU,
            orbit: 0.75 + Math.random() * 0.55,
            size: (1.8 + Math.random() * 2.4) * (item.tier >= 3 ? 1.2 : 1),
            color: shades[Math.floor(Math.random() * shades.length)],
            star: i % 3 === 0,
            leave: streamAt + T.depart * (i / count) + Math.random() * 0.05,
            bend: (Math.random() - 0.5) * 120,
            hist: [],
            done: false,
          };
        });
        item.count = count;
        expBubble(item, src);
      }
      if (t >= streamAt && item.el && !item.el.classList.contains('drain')) item.el.classList.add('drain');
      const gw = item.gw ?? 50;
      for (const p of item.parts) {
        if (p.done) continue;
        const k1 = Math.min(1, t / T.burst);
        const e1 = 1 - Math.pow(1 - k1, 3);
        const ax = p.sx + p.vx * p.reach * e1;
        const ay = p.sy + p.vy * p.reach * e1;
        const ao = p.phase + t * p.spin * 2.2;
        const bx = item.gx + Math.cos(ao) * gw * p.orbit;
        const by = item.gy + Math.sin(ao) * 14 * p.orbit;
        let x = ax, y = ay, size = p.size, alpha = Math.min(1, t * 8);
        if (t > T.burst) {
          const k2 = Math.min(1, (t - T.burst) / T.gather);
          const e2 = k2 * k2 * (3 - 2 * k2);
          x = ax + (bx - ax) * e2;
          y = ay + (by - ay) * e2;
        }
        if (t > p.leave) {
          if (p.fx === undefined) { p.fx = x; p.fy = y; }
          const k3 = Math.min(1, (t - p.leave) / T.fly);
          const e3 = k3 < 0.5 ? 4 * k3 * k3 * k3 : 1 - Math.pow(-2 * k3 + 2, 3) / 2;
          const cx = (p.fx + tx) / 2 + p.bend;
          const cy = Math.min(p.fy, ty) - 60 - Math.abs(p.bend) * 0.3;
          const u = 1 - e3;
          x = u * u * p.fx + 2 * u * e3 * cx + e3 * e3 * tx;
          y = u * u * p.fy + 2 * u * e3 * cy + e3 * e3 * ty;
          size = p.size * (1 - 0.5 * e3);
          if (k3 >= 1) { p.done = true; item.arrived++; continue; }
        }
        p.hist.push(x, y);
        if (p.hist.length > 10) p.hist.splice(0, 2);
        for (let h = 0; h < p.hist.length - 2; h += 2) {
          const f = (h / 2 + 1) / (p.hist.length / 2);
          mote(p.hist[h], p.hist[h + 1], size * f * 0.7, p.color, alpha * f * 0.35, false);
        }
        mote(x, y, size, p.color, alpha * (0.85 + 0.15 * Math.sin(clock * 10 + p.phase)), p.star);
      }
      const units = LEVEL_CHARGE[item.tier];
      const due = Math.floor((item.arrived / item.count) * units + 1e-6);
      while (item.filled < Math.min(units, due)) {
        item.filled++;
        levelUnit(item.tier);
        sfx('cell', (levelShown.charge + LEVEL_CELLS - 1) % LEVEL_CELLS);
        const c = levelBarCenter((levelShown.charge + LEVEL_CELLS - 1) % LEVEL_CELLS);
        emit(c.x, c.y, 6, { colors: EXP_SHADES[item.tier], spread: TAU, speed: [40, 140], life: [0.25, 0.5], size: [1, 2.4], gravity: 40, drag: 3 });
      }
      if (item.el && item.parts.every(p => p.done || p.fx !== undefined)) expBubbleGone(item);
      if (item.arrived >= item.count) {
        while (item.filled < units) { item.filled++; levelUnit(item.tier); }
        item.done = true;
        expBubbleGone(item);
      }
    }
    if (levelShown.charge >= LEVEL_CELLS && save.level.lv > levelShown.lv && !levelSoon) {
      levelSoon = setTimeout(() => {
        levelSoon = null;
        if (session.screen !== 'home' || levelShown.charge < LEVEL_CELLS) return;
        levelShown.charge = 0;
        levelShown.tints = [];
        levelShown.lv++;
        [...levelBar.children].forEach(clearTint);
        renderLevel();
        levelUpFx();
        levelFrom ??= levelShown.lv - 1;
        levelUpDialog();
        levelFrom = levelShown.lv;
      }, 250);
    }
    if (items.length && items.every(item => item.done) && !chargeQueue.length) {
      setTimeout(finish, 1050);
      return false;
    }
  });
  startFx();
}

export function recoverChargeFx() {
  clearTrophyText();
  if (!chargeBusy && !fastTrophyRunning) return;
  fastTrophyItems = [];
  fastTrophyRunning = false;
  ++chargeEpoch;
  chargeBusy = false;
  chargeQueue = [];
  activeChargeItems = [];
  clearTimeout(levelSoon);
  levelSoon = null;
  for (const el of expStack) el.remove();
  expStack.length = 0;
  document.querySelectorAll('.exp-tag').forEach(el => el.remove());
  blockForLevel();
  try { shownFromSave(); renderLevel(); session.onCheckTrophies?.(); levelUpDialog(); }
  catch (e) { console.warn('Level visual recovery interrupted', e); }
}

export function markTrophyUpgradePending() {
  trophyUpgradePending = true;
}

export function initLevelBar() {
  session.onRecoverChargeFx = recoverChargeFx;
  session.onClearTrophyText = clearTrophyText;
  addEventListener('resize', () => { barCellCenters = null; });
  levelBar.innerHTML = '<i></i>'.repeat(LEVEL_CELLS);
  save.level.tints ??= [];
  levelDialog.addEventListener('click', event => {
    if (!event.target.closest('#levelDialogOk') && event.target.closest('#levelDialogBody')) return;
    sfx('nav');
    levelDialogFrom = levelDialogTo = null;
    levelDialog.classList.remove('in');
    levelDialog.hidden = true;
    blockForLevel();
  });
  byId('levelInfo').addEventListener('click', () => {
    const weights = levelWeights(save.level.lv);
    sfx('nav');
    openDialog(
      '抽卡几率',
      `<p class="odds-sub">升级后提升</p><div class="odds">${RARITIES.map((r, i) => `<div class="odds-row"><span class="rarity ${r.key}">${r.key}</span><b>${oddsPct(weights, i)}</b></div>`).join('')}</div><p class="odds-note">注意：清理浏览器记录可能会导致游戏进度丢失！</p>`,
    );
  });
  renderLevel();
}
