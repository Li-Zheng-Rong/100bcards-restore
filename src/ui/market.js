// Quarter-hour market shelf, free gold/base offers, and countdown timers.

import { sfx } from '../audio/synth.js';
import { SHELF_TIER, packKind, shelfKinds, shelfOf } from '../core/packs.js';
import { pick, weighted } from '../core/prng.js';
import { BASIC_PACK, save, storeSave } from '../core/storage.js';
import { floatDots } from '../render/fx.js';
import { mountMiniPack, unmountMiniPack } from '../render/pack-overlay.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { show } from './router.js';
import { trophyBump } from './trophies.js';

const SHELF_INTERVAL = 15 * 60 * 1000;
const shelfSlot = now => Math.floor(now / SHELF_INTERVAL);
const slotKey = now => '15m#' + shelfSlot(now);
const SHELF_WEIGHTS = [[30, 'normal'], [12, 'blue'], [6, 'purple'], [2, 'gold']];

function rollShelf() {
  const offers = [];
  const used = new Set();
  for (let i = 0; i < 6; i++) {
    const cat = weighted(SHELF_WEIGHTS, Math.random);
    const pool = shelfKinds(cat);
    const unused = pool.filter(k => !used.has(k));
    const kind = pick(unused.length ? unused : pool, Math.random);
    used.add(kind);
    offers.push(kind + ':' + (cat === 'normal' ? (Math.random() < 0.5 ? 3 : 5) : cat === 'blue' ? 3 : kind === 'mega' ? 10 : 1));
  }
  return offers;
}

function marketState(now = Date.now()) {
  const slot = slotKey(now);
  const m = (save.market ??= { slot: '', offers: [], claimed: [], goldClaimLevel: 0, baseAt: 0 });
  if (m.slot !== slot || m.offers.length !== 6) {
    m.slot = slot;
    m.offers = rollShelf();
    m.claimed = [];
    storeSave();
  }
  return m;
}

const goldNeed = m => (Math.floor((m.goldClaimLevel ?? 0) / 10) + 1) * 10;
const goldTaken = m => save.level.lv < goldNeed(m);

const BASE_GIFT = BASIC_PACK;
const BASE_GIFT_N = 5;
const BASE_CD = 5 * 60 * 1000;
const baseLeft = m => Math.max(0, (m.baseAt ?? 0) + BASE_CD - Date.now());

export function updateMarketDot() {
  const m = marketState();
  const free = (goldTaken(m) ? 0 : 1) + (baseLeft(m) ? 0 : 1) + m.offers.length - m.claimed.length;
  const button = byId('marketButton');
  let dot = button.querySelector('.entry-badge');
  if (!dot) {
    dot = document.createElement('i');
    dot.className = 'entry-badge';
    button.querySelector('.entry-icon').appendChild(dot);
  }
  dot.textContent = free;
  dot.hidden = !free;
  button.classList.toggle('nudge', free > 0);
}

let marketTimer = 0;
function formatClock(s) {
  return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(v => String(v).padStart(2, '0')).join(':');
}

function tickMarket() {
  const now = Date.now();
  const m = marketState(now);
  if (byId('marketGrid').dataset.slot !== m.slot) { renderMarket(m); return; }
  const shelfEnd = (shelfSlot(now) + 1) * SHELF_INTERVAL;
  byId('marketTimer').innerHTML = `货架重置 <b>${formatClock(Math.ceil((shelfEnd - now) / 1000))}</b>`;
  const left = baseLeft(m);
  const box = byId('baseOffer');
  if (box && box.classList.contains('taken') !== (left > 0)) renderBaseOffer();
  else if (left) byId('baseTimer').innerHTML = `重置 <b>${formatClock(Math.ceil(left / 1000))}</b>`;
}

const MARKET_FREE = 'goldFamous:1';
const FREE_CLAIM_LABEL = '免费领取<i class="entry-badge" aria-hidden="true">1</i>';

function renderBaseOffer() {
  const left = baseLeft(marketState());
  let box = byId('baseOffer');
  if (!box) {
    box = document.createElement('div');
    box.id = 'baseOffer';
    byId('marketFree').after(box);
  }
  const oldCanvas = box.querySelector('canvas');
  if (oldCanvas) unmountMiniPack(oldCanvas);
  box.className = 'offer free base' + (left ? ' taken' : '');
  box.innerHTML = `<div class="offer-pack"><canvas data-mini="${BASE_GIFT}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(BASE_GIFT).name}<span> ×${BASE_GIFT_N}</span></div><p class="market-timer free-timer" id="baseTimer">${left ? '' : '&nbsp;'}</p><button type="button" class="claim" data-base ${left ? 'disabled' : ''}>${left ? '已领取' : FREE_CLAIM_LABEL}</button></div>`;
  mountMiniPack(box.querySelector('canvas'), BASE_GIFT, 1.1, 0.05);
}

export function renderMarket(state = marketState()) {
  const gold = goldTaken(state);
  const free = byId('marketFree');
  const grid = byId('marketGrid');
  free.querySelectorAll('canvas').forEach(unmountMiniPack);
  grid.querySelectorAll('canvas').forEach(unmountMiniPack);
  free.innerHTML = `<div class="offer free famous-offer${gold ? ' locked' : ''}"><div class="offer-pack"><canvas data-mini="${MARKET_FREE}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(MARKET_FREE).name}</div><p class="market-timer free-timer" id="freeTimer">${goldNeed(state)}级可免费领取</p><button type="button" class="claim" data-free ${gold ? 'disabled' : ''}>${FREE_CLAIM_LABEL}</button></div></div>`;
  mountMiniPack(free.querySelector('canvas'), MARKET_FREE, 0.4, -0.05);
  renderBaseOffer();
  grid.dataset.slot = state.slot;
  grid.innerHTML = state.offers.map((key, i) => {
    const taken = state.claimed.includes(i);
    const kind = packKind(key);
    return `<div class="offer shelf-${shelfOf(key)}${kind.famous ? ' famous-offer' : ''}${taken ? ' taken' : ''}" style="--i:${i}"><div class="offer-pack"><canvas data-mini="${key}" aria-hidden="true"></canvas></div><div class="offer-name">${kind.name}</div><button type="button" class="claim" data-claim="${i}" ${taken ? 'disabled' : ''}>${taken ? '已领取' : '领取'}</button></div>`;
  }).join('');
  grid.querySelectorAll('[data-mini]').forEach((c, i) => mountMiniPack(c, c.dataset.mini, i * 1.3, i % 2 ? 0.06 : -0.06));
  tickMarket();
  updateMarketDot();
}

function animateMarketClaim(button, tier) {
  const offer = button.closest('.offer');
  offer.classList.add('claiming');
  const r = offer.querySelector('.offer-pack').getBoundingClientRect();
  floatDots(r.x + r.width / 2, r.y + r.height / 2, tier, 26, r.width * 0.4);
  return offer;
}

function claimGoldPack(button, state) {
  if (goldTaken(state)) return;
  state.goldClaimLevel = goldNeed(state);
  save.packs[MARKET_FREE] = (save.packs[MARKET_FREE] ?? 0) + 1;
  storeSave();
  sfx('claim');
  trophyBump('market');
  const offer = animateMarketClaim(button, SHELF_TIER.gold);
  button.disabled = true;
  byId('freeTimer').textContent = goldNeed(state) + '级可免费领取';
  setTimeout(() => {
    offer.classList.remove('claiming');
    const locked = goldTaken(state);
    offer.classList.toggle('locked', locked);
    button.disabled = locked;
  }, 520);
  updateMarketDot();
}

function showMarket() {
  if (session.opening || session.batchOpening || session.chestBusy || session.screen === 'market') return;
  sfx('nav');
  renderMarket();
  show('market');
  clearInterval(marketTimer);
  marketTimer = setInterval(() => {
    if (session.screen === 'market') tickMarket();
    else clearInterval(marketTimer);
  }, 1000);
}

export function initMarket() {
  setInterval(() => { if (session.screen === 'home') updateMarketDot(); }, 60000);
  byId('marketButton').addEventListener('click', showMarket);
  byId('marketView').addEventListener('click', event => {
    const button = event.target.closest('[data-claim],[data-free],[data-base]');
    if (!button || button.disabled) return;
    const state = marketState();
    if ('free' in button.dataset) { claimGoldPack(button, state); return; }
    if ('base' in button.dataset) {
      if (baseLeft(state)) return;
      state.baseAt = Date.now();
      save.packs[BASE_GIFT] = (save.packs[BASE_GIFT] ?? 0) + BASE_GIFT_N;
      storeSave();
      sfx('claim');
      trophyBump('market');
      const offer = animateMarketClaim(button, 0);
      button.disabled = true;
      button.textContent = '已领取';
      setTimeout(() => { offer.classList.add('taken'); tickMarket(); }, 520);
      updateMarketDot();
      return;
    }
    if (button.closest('#marketGrid').dataset.slot !== state.slot) { renderMarket(state); return; }
    const i = Number(button.dataset.claim);
    const key = state.offers[i];
    if (!key || state.claimed.includes(i)) return;
    state.claimed.push(i);
    const k = key.split(':')[0];
    if ((k === 'past' || k === 'namesake') && !save.freeUsed.includes(k)) save.freeUsed.push(k);
    save.packs[key] = (save.packs[key] ?? 0) + 1;
    storeSave();
    sfx('claim');
    trophyBump('market');
    const offer = animateMarketClaim(button, SHELF_TIER[shelfOf(key)] ?? 0);
    button.disabled = true;
    button.textContent = '已领取';
    setTimeout(() => offer.classList.add('taken'), 520);
    updateMarketDot();
  });
  updateMarketDot();
}
