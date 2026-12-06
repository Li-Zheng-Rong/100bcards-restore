// Screen navigation, shared tab dock, home stage elements, counters, and responsive dock/title sizing.

import { AC, icon, sfx } from '../audio/synth.js';
import { packCards } from '../core/packs.js';
import { number } from '../core/prng.js';
import { BASIC_PACK, save, storageIssue, storeSave } from '../core/storage.js';
import { clearTransientFx } from '../render/fx.js';
import { cancelLabelWarm } from '../render/pack-label.js';
import { kickMini, swap3d } from '../render/pack-overlay.js';
import { clearMouthFx, pack3d, wakePack } from '../render/pack-stage.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { endCeremony } from './card-ceremony.js';

export const views = {
  home: byId('homeView'),
  result: byId('resultView'),
  multi: byId('multiResultView'),
  binder: byId('binderView'),
  market: byId('marketView'),
  trophy: byId('trophyView'),
};
export const stage = byId('stage');
export const packWrap = byId('packWrap');
export const pouch = byId('pouch');
export const baseBatchButton = byId('baseBatchButton');
export const mainViewport = document.querySelector('#frame>main');
export const sharedDock = byId('sharedDock');

export const tabIds = { home: 'homeButton', binder: 'binderButton', trophy: 'trophyButton', market: 'marketButton' };
export const tabScroll = { home: 0, binder: 0, trophy: 0, market: 0 };

export function updateSharedDock(target) {
  const isTab = Object.prototype.hasOwnProperty.call(tabIds, target);
  document.documentElement.classList.toggle('tab-layout', isTab);
  sharedDock.hidden = !isTab;
  for (const [key, id] of Object.entries(tabIds)) {
    const button = byId(id);
    const active = key === target;
    button.classList.toggle('selected', active);
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
}

export function show(target) {
  const previous = session.screen;
  const hadWinScroll = target !== previous && window.scrollY !== 0;
  if (target !== previous && Object.prototype.hasOwnProperty.call(tabIds, previous)) {
    tabScroll[previous] = mainViewport.scrollTop;
  }
  if (target !== previous) {
    clearTransientFx();
    if (previous === 'home') {
      session.onClearTrophyText?.();
      swap3d.finish?.();
      clearMouthFx();
      session.onCancelChestFlights?.();
    }
    if (previous === 'result') endCeremony();
    if (previous === 'multi') session.onEndMultiCeremony?.();
  }
  if (previous === 'home' && target !== 'home') {
    views.home.classList.add('home-entered');
    for (const slot of byId('tray').children) slot.classList.remove('tray-new', 'landed');
    cancelLabelWarm();
  }
  if (target === 'home' && previous !== 'home') {
    pack3d.spin = 1;
    pack3d.flyStart = 0;
  }
  session.screen = target;
  document.body.dataset.screen = target;
  for (const key of Object.keys(views)) views[key].hidden = key !== target;
  updateSharedDock(target);
  if (target !== previous) {
    if (hadWinScroll) window.scrollTo(0, 0);
    if (Object.prototype.hasOwnProperty.call(tabIds, target)) {
      const nextScroll = tabScroll[target] ?? 0;
      if (mainViewport.scrollTop !== nextScroll) mainViewport.scrollTop = nextScroll;
    }
  }
  if (target === 'home') wakePack();
  kickMini();
}

export const shownCount = key => Math.max(0, (save.packs[key] ?? 0) - (session.chestIncoming[key] ?? 0));
export const packCountLabel = key => '×' + shownCount(key);

export const isNamePackKey = key => {
  const base = String(key).split(':')[0];
  return base === 'past' || base === 'namesake';
};

export function ownedPacks() {
  const keys = Object.keys(save.packs).filter(key => save.packs[key] > 0);
  return keys.includes(BASIC_PACK) ? [BASIC_PACK, ...keys.filter(k => k !== BASIC_PACK)] : keys;
}

// Plans an ordered pack sequence for multi-pull: current pack first, then tray order,
// skipping interactive name packs, strictly capped so totalCards never exceeds targetCards.
export function planMultiPull(targetCards = 10) {
  const all = ownedPacks();
  const ordered = save.currentPack && all.includes(save.currentPack)
    ? [save.currentPack, ...all.filter(k => k !== save.currentPack)]
    : all;
  const packs = [];
  let totalCards = 0;
  for (const key of ordered) {
    if (isNamePackKey(key)) continue;
    const avail = shownCount(key);
    if (avail <= 0) continue;
    const perPack = packCards(key);
    if (totalCards + perPack > targetCards) break;
    let take = 0;
    while (take < avail && totalCards + perPack <= targetCards) {
      take++;
      totalCards += perPack;
    }
    if (take > 0) packs.push({ key, count: take, cards: take * perPack });
    if (totalCards >= targetCards) break;
  }
  return { packs, totalCards };
}

export function multiPullLabel(totalCards) {
  return totalCards >= 10 ? '十连抽' : `${totalCards}连抽`;
}

export function canBatchOpen() {
  return planMultiPull(10).totalCards >= 2;
}

export function updateBaseBatchButton() {
  if (!baseBatchButton || session.chestBusy) return;
  const { totalCards } = planMultiPull(10);
  baseBatchButton.hidden = totalCards < 2;
  if (totalCards >= 2) {
    const label = multiPullLabel(totalCards);
    if (baseBatchButton.textContent !== label) baseBatchButton.textContent = label;
  }
}

let freshTimer = 0;
export function counters() {
  const count = `已开启 <strong>${number(save.draws)}</strong> 包`;
  const suffix = storageIssue ? ' · 当前浏览器未能保存进度' : '';
  byId('homeCount').innerHTML = count + suffix;
  const fresh = !save.draws && !save.keys.length;
  const body = document.body.classList;
  if (fresh) body.add('fresh');
  else if (body.contains('fresh') && !freshTimer) {
    freshTimer = setTimeout(() => body.remove('fresh'), 2000);
  }
}

export function updateSound() {
  const button = byId('soundButton');
  const label = save.sound ? '关闭音效' : '开启音效';
  button.innerHTML = icon(save.sound ? 'sound' : 'mute');
  button.setAttribute('aria-label', label);
  button.title = label;
}

export function fitTitle() {
  const h = byId('gameTitle');
  h.style.fontSize = '';
  const room = document.documentElement.clientWidth - 32;
  const r = document.createRange();
  r.selectNodeContents(h);
  let size = parseFloat(getComputedStyle(h).fontSize);
  for (let n = 0; n < 30 && r.getBoundingClientRect().width > room && size > 18; n++) {
    size -= 1;
    h.style.fontSize = size + 'px';
  }
}

export function fitDock() {
  const entries = [...document.querySelectorAll('.home-entries .entry:not([hidden])')];
  entries.forEach(e => { e.style.fontSize = ''; });
  if (!entries.length) return;
  let size = parseFloat(getComputedStyle(entries[0]).fontSize);
  const over = () => entries.some(e => e.scrollWidth > e.clientWidth + 1);
  for (let n = 0; n < 14 && over() && size > 9; n++) {
    size -= 0.5;
    entries.forEach(e => { e.style.fontSize = size + 'px'; });
  }
}

const ENTRY_ICONS = {
  home: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7M5.5 9v11h13V9M9.5 20v-6h5v6"/></svg>`,
  binder: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6.5" width="11" height="14" rx="1.8" transform="rotate(-8 9 13.5)"/><rect x="9.5" y="4" width="11" height="14" rx="1.8" transform="rotate(8 15 11)" fill="#1c1630"/><path d="M15.2 8.2l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" stroke-width="1.1"/></svg>`,
  market: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5l1.6-5h12.8l1.6 5"/><path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/></svg>`,
  trophy: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4h9v5a4.500 4.500 0 0 1-9 0z"/><path d="M7.500 5.500H4.500c0 3 1.200 4.600 3.400 5M16.500 5.500h3c0 3-1.200 4.600-3.400 5"/><path d="M12 13.500V17"/><path d="M8.500 20h7M9.500 17h5v3h-5z"/></svg>`,
  gift: `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><rect x="4" y="10" width="16" height="11" rx="2" fill="#dd737d" stroke="#a34658" stroke-width=".8"/><rect x="2.5" y="7.5" width="19" height="4.5" rx="1.3" fill="#ee9b91" stroke="#a34658" stroke-width=".8"/><path d="M10 7.5h4V21h-4z" fill="#f6d57f"/><path d="M12 7.5C8 7.5 5.3 5.9 6.8 3.9 8.3 1.9 11 5 12 7.5Zm0 0c4 0 6.7-1.6 5.2-3.6C15.7 1.9 13 5 12 7.5Z" stroke="#c79538" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.3 9h13.4" stroke="#fff" stroke-opacity=".35" stroke-linecap="round"/></svg>`,
};

export function initRouter() {
  byId('homeButton').addEventListener('click', () => {
    if (session.opening || session.batchOpening || session.chestBusy || session.screen === 'home') return;
    sfx('nav');
    session.onPrepareNext?.();
  });
  byId('soundButton').addEventListener('click', () => {
    save.sound = !save.sound;
    storeSave();
    updateSound();
    counters();
    if (save.sound) sfx('tick');
    else if (AC) AC.suspend().catch(() => {});
  });
  for (const el of document.querySelectorAll('[data-entry]')) {
    el.innerHTML = ENTRY_ICONS[el.dataset.entry];
  }
  updateSound();
  counters();
}
