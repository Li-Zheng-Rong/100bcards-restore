// Pack draw & pity engine, name packs (past/namesake), tear gesture, and batch opening.

import { audio, motion, sfx, tearDrive, tearStart, tearStop } from '../audio/synth.js';
import { nationOf } from '../core/geography.js';
import { HISTORICAL_ROWS } from '../core/historical.js';
import { NAME_PACK_WEIGHTS, advanceDrama, drawDramaticPack, drawFamousPack, drawPityUR, giftId, ownedHistoricalStages, packCards, packKind, rollCardTier } from '../core/packs.js';
import { GIFT_BLOCKS, drawPerson, giftSlotAt, identityOf, loadPerson, personKey, snapshot } from '../core/population.js';
import { TOTAL, clamp, randomFor } from '../core/prng.js';
import { BASIC_PACK, LEVEL_CELLS, LEVEL_CHARGE, LEVEL_REFERENCE, latinNameLanguage, save, storeSave } from '../core/storage.js';
import { applyWish, availableWish, rememberWish } from '../core/wishes.js';
import { NAME_POOLS } from '../data/demographics.js';
import { NAME_LANGS } from '../data/name-packs.js';
import { mobileRender } from '../render/canvas-utils.js';
import { TIER_COLORS, burstFx, emit } from '../render/fx.js';
import { clearMouthFx, markPackLayoutDirty, pack3d, paintPackTextures, wakePack } from '../render/pack-stage.js';
import { glowTier, session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { endCeremony } from './card-ceremony.js';
import { renderCardStack, renderPerson } from './card-view.js';
import { dialog, openDialog } from './dialog.js';
import { addCharge, gainExp, levelDialog, levelShown, levelUpFx, playCharge, renderLevel, shownFromSave } from './level-bar.js';
import { cancelChestFlights } from './level-chest.js';
import { updateMarketDot } from './market.js';
import { endMultiCeremony, showMultiResult } from './multi-pull.js';
import { baseBatchButton, canBatchOpen, counters, ownedPacks, packWrap, planMultiPull, pouch, show, shownCount, stage } from './router.js';
import { hasPack, renderTray, syncCurrentPack } from './tray.js';
import { checkTrophies, dockToQueue, nextBanner, trophyDay, trophyOnPack } from './trophies.js';

let tearFrame = 0;
let multiStartRaf = 0;
let clickBlocked = false;
let pendingMulti = null;
const dragThreshold = 6;
const PACK_GLOW = [[0.72, 0.78, 0.9], [0.25, 0.5, 1], [0.6, 0.35, 1], [1, 0.62, 0.15], [1, 0.55, 0.8]];

const savedPending = () => (save.pending ? applyWish(loadPerson(save.pending.cards[0]), save.pending.wish) : null);

export function initPendingState() {
  session.pending = savedPending();
  if (!save.draws && !save.keys.length && session.pending && session.pending.tier > 0 && !packKind(save.currentPack).famous) {
    session.pending = null;
    save.pending = null;
    createPending();
  }
}

export function setTear(value) {
  session.progress = clamp(value, 0, 1);
  const p = session.progress;
  packWrap.classList.toggle('torn', p > 0);
  packWrap.style.setProperty('--tear', (p * 100).toFixed(3) + '%');
  packWrap.style.setProperty('--tear-sx', (p * 0.833 + 0.167).toFixed(3));
  const tier = glowTier();
  const glow = Math.min(tier >= 2 ? 1 : 0.72, p * 3.2);
  packWrap.dataset.tier = String(tier);
  packWrap.style.setProperty('--shine', glow.toFixed(3));
  pack3d.glow = PACK_GLOW[tier];
  wakePack();
}

function tearPoint(rect = pouch.getBoundingClientRect()) {
  return [rect.x + rect.width * session.progress, rect.y + rect.height * 0.125];
}

// Country and era packs: anyone born there (or then), at the pack's odds.
function filterAccepts(f, identity) {
  if (f.from !== undefined && ((f.from !== null && identity.birth < f.from) || (f.to !== null && identity.birth >= f.to))) return false;
  if (f.countries && !identity.historical) {
    if (!f.countries.includes(nationOf(identity))) return false;
  } else {
    if (f.profiles && !f.profiles.includes(identity.profile)) return false;
    if (f.places && !f.places.includes(identity.place)) return false;
  }
  if (f.female !== undefined && identity.female !== f.female) return false;
  if (f.age && identity.maxAge < f.age[0]) return false;
  return true;
}

function filterAges(f, identity, many) {
  if (f.age) {
    const lo = f.age[0];
    const hi = Math.min(f.age[1], identity.maxAge);
    return Array.from({ length: many ? 4 : 1 }, () => lo + Math.floor(Math.random() * (hi - lo + 1)));
  }
  return many ? [0.3, 0.5, 0.7, 0.9].map(k => Math.floor(identity.maxAge * k)) : [Math.floor(Math.random() * (identity.maxAge + 1))];
}

function drawFiltered(kind, weights, lv, keepUR) {
  const f = kind.filter;
  const owned = ownedHistoricalStages(save.keys);
  const fits = p => !f.test || f.test(p);
  const tries = f.test || f.age ? 9000 : 60000;
  for (let tier = rollCardTier(weights); tier >= 0; tier--) {
    if (tier === 4 || (tier === 3 && Math.random() < 0.05)) {
      const pool = HISTORICAL_ROWS.filter(row => (f.countries ? f.countries.includes(row[11]) : filterAccepts({ ...f, profiles: null, places: null }, identityOf(row[0]))));
      for (let n = 0; n < 40 && pool.length; n++) {
        const identity = identityOf(pool[Math.floor(Math.random() * pool.length)][0]);
        const p = snapshot(identity, filterAges(f, identity, false)[0]);
        if (p.tier === tier && fits(p) && !owned.has(personKey(p))) return p;
      }
    }
    const block = GIFT_BLOCKS.find(([t]) => t === tier);
    for (let n = 0; n < tries; n++) {
      const id = block ? giftId(giftSlotAt(tier, Math.random())) : 1 + Math.floor(Math.random() * TOTAL);
      const identity = identityOf(id);
      if (identity.historical || !filterAccepts(f, identity)) continue;
      for (const age of filterAges(f, identity, Boolean(block))) {
        const p = snapshot(identity, age);
        if (p.tier === tier && fits(p) && !owned.has(personKey(p))) return p;
      }
    }
    if (tier === 4 && keepUR) return drawPityUR(owned, null, p => filterAccepts(f, p) && fits(p) && (!f.age || (p.age >= f.age[0] && p.age <= f.age[1])));
    if (!kind.weights.slice(0, tier).some(Boolean)) break;
  }
  return drawFromPack('base:1', save.drama, lv).person;
}

function pityWeights(w) {
  if (!w[0]) return w;
  const total = w.reduce((a, b) => a + b, 0);
  const out = w.slice();
  for (const [p, tier] of [[save.pity, 1], [save.pitySR, 2]]) {
    if (!p || p.off || !p.boost) continue;
    const move = Math.min(out[0], total * p.boost);
    out[0] -= move;
    out[tier] += move;
  }
  return out;
}

function urPityWeights(weights, lv) {
  if (lv < LEVEL_REFERENCE || save.urPity <= 0) return weights;
  const total = weights.reduce((sum, w) => sum + w, 0);
  const ur = weights[4];
  const other = total - ur;
  if (other <= 0) return weights;
  const move = Math.min(other, (total * save.urPity) / 500);
  const scale = (other - move) / other;
  return weights.map((weight, tier) => (tier === 4 ? ur + move : weight * scale));
}

function packPityProgress() {
  return { lv: save.level.lv, charge: save.level.charge };
}

function advancePackPity(prog, tier) {
  if (tier === 4) save.urPity = -1;
  else if (prog.lv >= LEVEL_REFERENCE && save.urPity >= 0) save.urPity = Math.min(500, save.urPity + 1);
  const charge = prog.charge + LEVEL_CHARGE[tier];
  prog.lv += Math.floor(charge / LEVEL_CELLS);
  prog.charge = charge % LEVEL_CELLS;
}

function pityAfterPack(people) {
  const best = Math.max(...people.map(who => who.tier));
  for (const [field, tier, step, cap] of [['pity', 1, 0.2, 0.8], ['pitySR', 2, 0.02, 0.5]]) {
    const p = save[field];
    if (!p || p.off) continue;
    if (best >= tier) { save[field] = { off: true, boost: 0 }; continue; }
    if (save.draws >= 2) p.boost = Math.min(cap, (p.boost ?? 0) + step);
  }
}

function drawFromPack(key, state = save.drama, lv = save.level.lv, drawCtx = null) {
  const kind = packKind(key);
  if (kind.famous) return { person: drawFamousPack(kind), queue: state.queue.slice() };
  const baseWeights = pityWeights(kind.weights);
  const weights = urPityWeights(baseWeights, lv);
  const keepUR = weights !== baseWeights;
  if (kind.filter) return { person: availableWish(drawFiltered(kind, weights, lv, keepUR), new Set(save.wishHistory)), queue: state.queue.slice() };
  const recentNames = drawCtx?.recentNames ?? new Set(save.keys.slice(-99).map(item => identityOf(Number(item.split(':')[0])).name));
  const owned = drawCtx?.owned ?? ownedHistoricalStages(save.keys);
  if (!save.draws && !save.keys.length) {
    for (let i = 0; i < 12; i++) {
      const first = drawDramaticPack(state, save.wishHistory, [1, 0, 0, 0, 0], recentNames, new Set(), kind.groups);
      if (first.person.tier === 0) return first;
    }
  }
  const got = drawDramaticPack(state, save.wishHistory, weights, recentNames, owned, kind.groups, keepUR);
  if (got.person.tier === 4 && Math.random() < 0.05) {
    const choices = [];
    for (const id of [1635859085, 4469487301]) {
      for (let n = 0; n < 8; n++) {
        const person = drawPerson(id);
        if (!owned.has(personKey(person))) { choices.push(person); break; }
      }
    }
    if (choices.length) return { ...got, person: choices[Math.floor(Math.random() * choices.length)] };
  }
  return got;
}

function collectCard(who, queue) {
  const key = personKey(who);
  if (!save.keys.includes(key)) save.keys.push(key);
  save.wishHistory = rememberWish(save.wishHistory, who.wishId);
  if (who.wishId && who.wishId !== loadPerson(key).wishId) save.cardWishes[key] = who.wishId;
  else delete save.cardWishes[key];
  save.drama = advanceDrama(save.drama, who, queue);
}

function drawPackRest(first, queue, packKey) {
  const total = packCards(packKey);
  if (total <= 1) return [];
  const keep = {
    keys: save.keys.slice(),
    wishHistory: save.wishHistory.slice(),
    cardWishes: { ...save.cardWishes },
    drama: JSON.parse(JSON.stringify(save.drama)),
    urPity: save.urPity,
  };
  const rest = [];
  const prog = packPityProgress();
  const drawCtx = {
    owned: ownedHistoricalStages(save.keys),
    recentNames: new Set(save.keys.slice(-99).map(item => identityOf(Number(item.split(':')[0])).name)),
  };
  try {
    collectCard(first, queue);
    drawCtx.owned.add(personKey(first));
    drawCtx.recentNames.add(first.name);
    advancePackPity(prog, first.tier);
    for (let n = 1; n < total; n++) {
      const next = drawFromPack(packKey, save.drama, prog.lv, drawCtx);
      const who = availableWish(next.person, new Set(save.wishHistory));
      collectCard(who, next.queue);
      drawCtx.owned.add(personKey(who));
      drawCtx.recentNames.add(who.name);
      advancePackPity(prog, who.tier);
      rest.push({ key: personKey(who), wishId: who.wishId, queue: next.queue, tier: who.tier });
    }
  } finally {
    Object.assign(save, keep);
  }
  return rest;
}

// Name packs: past-life (deterministic per name) and namesake (random person carrying the name).
const NAME_PACKS = {
  past: ['前世回忆包', '测一测你的前世是谁'],
  namesake: ['同名之缘包', '随机找到一个历史上和你同名同姓的人'],
};
const namePackKind = () => (k => (NAME_PACKS[k] ? k : null))(save.currentPack.split(':')[0]);
const isPastPack = () => namePackKind() === 'past';
let pastName = save.pending?.name ?? '';

function pastLife(name) {
  let a = 0x811c9dc5;
  let b = 0x9e3779b1;
  for (const ch of name.normalize('NFKC')) {
    const c = ch.codePointAt(0);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul((b + c) ^ (b >>> 15), 0x85ebca6b) >>> 0;
  }
  a = Math.imul(a ^ (a >>> 16), 0xc2b2ae35) >>> 0;
  b = Math.imul(b ^ (b >>> 13), 0x27d4eb2f) >>> 0;
  const r = randomFor(a, b);
  const tier = rollCardTier(NAME_PACK_WEIGHTS, r);
  if (tier === 4) {
    const row = HISTORICAL_ROWS[Math.floor(r() * HISTORICAL_ROWS.length)];
    const identity = identityOf(row[0]);
    return snapshot(identity, Math.floor(r() * (identity.maxAge + 1)));
  }
  const block = GIFT_BLOCKS.find(([t]) => t === tier);
  let last = null;
  for (let n = 0; n < 200; n++) {
    const id = block ? giftId(giftSlotAt(tier, r())) : 1 + Math.floor(r() * TOTAL);
    const identity = identityOf(id);
    if (identity.historical) continue;
    const ages = block ? [0.3, 0.5, 0.7, 0.9].map(f => Math.floor(identity.maxAge * f)) : [Math.floor(r() * (identity.maxAge + 1))];
    for (const age of ages) {
      last = snapshot(identity, age);
      if (last.tier === tier) return last;
    }
  }
  return last;
}

const CHINA_PROFILES = ['chinaEarly', 'chinaImperial', 'chinaModern'];
const nameParts = key => {
  const [m, w, f] = NAME_POOLS[key];
  return { given: new Set([...m, ...w]), family: new Set(f) };
};

function nameProfiles(name) {
  const has = re => re.test(name);
  if (has(/[\u3040-\u30ff]/)) return ['japan'];
  if (has(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/)) return ['korea'];
  if (has(/[\u0b80-\u0bff]/)) return ['tamil'];
  if (has(/[\u0980-\u09ff]/)) return ['india', 'southasiaMuslim'];
  if (has(/[\u0900-\u097f\u0a00-\u0b7f\u0c00-\u0dff]/)) return ['india', 'tamil'];
  if (has(/[\u0e00-\u0e7f]/)) return ['thai'];
  if (has(/[\u0e80-\u0eff\u1000-\u109f\u1780-\u17ff]/)) return ['southeast'];
  if (has(/[\u0590-\u05ff]/)) return ['west', 'westAncient'];
  if (has(/[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]/)) return ['southasiaMuslim'];
  if (has(/[\u0600-\u06ff\u0750-\u077f]/)) return has(/[\u067e\u0686\u0698\u06af\u06cc\u06a9]/) ? ['persian', 'iran'] : ['west'];
  if (has(/[\u0370-\u03ff]/)) return ['mediterranean', 'europe'];
  if (has(/[\u0400-\u04ff]/)) return ['russian'];
  if (has(/[\u1200-\u137f]/)) return ['eastafrica'];
  if (has(/[\u4e00-\u9fff\u3400-\u4dbf]/)) {
    const parts = name.split(/[·•・.\s]+/).filter(Boolean);
    if (parts.length > 1) {
      let best = [];
      let top = 0;
      for (const key of Object.keys(NAME_POOLS)) {
        if (key === 'early') continue;
        const { given, family } = nameParts(key);
        const hits = parts.filter(p => given.has(p) || family.has(p)).length;
        if (hits > top) { top = hits; best = [key]; }
        else if (hits && hits === top) best.push(key);
      }
      return best.length ? best : ['british', 'north', 'europe'];
    }
    for (const key of ['korea', 'vietnam', 'japan']) {
      const { given, family } = nameParts(key);
      for (let i = 1; i < name.length; i++) {
        if (family.has(name.slice(0, i)) && given.has(name.slice(i))) return [key];
      }
    }
    const lang = (navigator.language || '').toLowerCase();
    if (lang.startsWith('ja') && !CHINA_PROFILES.some(k => [...nameParts(k).family].some(f => name.startsWith(f)))) return ['japan'];
    if (lang.startsWith('ko')) return ['korea'];
    return CHINA_PROFILES;
  }
  if (has(/[a-z]/i)) return NAME_LANGS[latinNameLanguage(name)];
  return CHINA_PROFILES;
}

const FAMOUS_BY_NAME = (() => {
  let map = null;
  return key => {
    if (!map) {
      map = new Map();
      const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[\s·•・.\-]/g, '');
      for (const row of HISTORICAL_ROWS) {
        for (const n of [row[1], row[16]]) {
          if (n && !map.has(norm(n))) map.set(norm(n), row[0]);
        }
      }
      map.norm = norm;
    }
    return map.get(map.norm(key));
  };
})();

function namesake(name) {
  const fid = FAMOUS_BY_NAME(name);
  if (fid && Math.random() < 0.01) {
    const identity = identityOf(fid);
    const owned = ownedHistoricalStages(save.keys);
    for (let n = 0; n < 12; n++) {
      const p = snapshot(identity, Math.floor(Math.random() * (identity.maxAge + 1)));
      if (!owned.has(personKey(p))) return p;
    }
  }
  const want = new Set(nameProfiles(name));
  const ownedKeys = new Set(save.keys);
  const weights = urPityWeights(NAME_PACK_WEIGHTS, save.level.lv);
  for (let tier = rollCardTier(weights); tier >= 0; tier--) {
    const block = GIFT_BLOCKS.find(([t]) => t === tier);
    for (let n = 0; n < 40000; n++) {
      const id = block ? giftId(giftSlotAt(tier, Math.random())) : 1 + Math.floor(Math.random() * TOTAL);
      const identity = identityOf(id);
      if (identity.historical || !want.has(identity.profile)) continue;
      const ages = block ? [0.3, 0.5, 0.7, 0.9].map(f => Math.floor(identity.maxAge * f)) : [Math.floor(Math.random() * (identity.maxAge + 1))];
      for (const age of ages) {
        const p = snapshot(identity, age);
        if (p.tier === tier && !ownedKeys.has(personKey(p))) return p;
      }
    }
    if (tier === 4 && weights !== NAME_PACK_WEIGHTS) return drawPityUR(ownedHistoricalStages(save.keys), null, p => want.has(p.profile));
  }
  return drawFromPack('base:1').person;
}

function needsPastName() {
  const kind = namePackKind();
  if (!kind || (session.pending && save.pending?.name)) return false;
  if (pastName && !session.pending) return false;
  openDialog(NAME_PACKS[kind][0], `<p class="gift-lead">${NAME_PACKS[kind][1]}</p><input class="gift-input" id="pastInput" maxlength="20" autocomplete="off" placeholder="你的名字"><div class="share-actions"><button type="button" class="claim" data-past>确定</button></div>`);
  return true;
}

function parkPending() {
  if (!session.pending || !save.pending) return;
  (save.parked ??= {})[save.pending.pack ?? 'base:1'] = save.pending;
  session.pending = null;
  save.pending = null;
}

function createPending() {
  if (session.pending && (save.pending?.pack ?? 'base:1') !== save.currentPack) parkPending();
  if (session.pending) return;
  const parked = save.parked?.[save.currentPack];
  if (parked) {
    delete save.parked[save.currentPack];
    save.pending = parked;
    session.pending = savedPending();
    if (parked.name) pastName = parked.name;
    storeSave();
    counters();
    return;
  }
  if (isPastPack()) {
    session.pending = pastLife(pastName);
    save.pending = { cards: [personKey(session.pending)], queue: save.drama.queue.slice(), wishId: session.pending.wishId, pack: save.currentPack, name: pastName, rest: [] };
    storeSave();
    counters();
    return;
  }
  if (namePackKind() === 'namesake') {
    session.pending = namesake(pastName);
    save.pending = { cards: [personKey(session.pending)], queue: save.drama.queue.slice(), wishId: session.pending.wishId, pack: save.currentPack, name: pastName, rest: [] };
    storeSave();
    counters();
    return;
  }
  const next = drawFromPack(save.currentPack);
  session.pending = next.person;
  save.pending = { cards: [personKey(session.pending)], queue: next.queue, wishId: session.pending.wishId, pack: save.currentPack };
  if (namePackKind() === 'namesake') save.pending.name = pastName;
  save.pending.rest = drawPackRest(session.pending, next.queue, save.currentPack);
  storeSave();
  counters();
}

function cancelTearFrame() {
  if (tearFrame) cancelAnimationFrame(tearFrame);
  tearFrame = 0;
}

function cancelMultiStart() {
  if (multiStartRaf) cancelAnimationFrame(multiStartRaf);
  multiStartRaf = 0;
}

function springBack() {
  cancelTearFrame();
  if (session.progress === 0 || motion.matches) { setTear(0); return; }
  const start = performance.now();
  const distance = session.progress;
  const frequency = 16;
  function tick(now) {
    const time = Math.max(0, (now - start) / 1000);
    const left = distance * (1 + frequency * time) * Math.exp(-frequency * time);
    if (left < 0.0015 || time > 0.56) {
      tearFrame = 0;
      setTear(0);
      return;
    }
    setTear(left);
    tearFrame = requestAnimationFrame(tick);
  }
  tearFrame = requestAnimationFrame(tick);
}

function dismissGuide() {
  if (save.guideSeen) return;
  save.guideSeen = true;
  packWrap.classList.add('has-interacted');
  storeSave();
}

function beginGrip(event) {
  if (session.opening || session.batchOpening || session.swapping || dialog.open || session.screen !== 'home' || session.grip || event.button !== 0 || !event.isPrimary) return;
  if (!hasPack()) return;
  if (session.chestBusy && shownCount(save.currentPack) < 1) cancelChestFlights();
  if (needsPastName()) { clickBlocked = true; return; }
  cancelTearFrame();
  clickBlocked = false;
  dismissGuide();
  const control = event.currentTarget;
  const rect = control.getBoundingClientRect();
  session.grip = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    start: session.progress,
    control,
    rect,
    active: false,
    travel: clamp(rect.width * 0.72, 92, 170),
  };
  control.setPointerCapture(event.pointerId);
  control.classList.add('dragging');
  packWrap.classList.add('gripped');
  wakePack();
  audio();
}

function clearGrip() {
  const { control, id } = session.grip;
  session.grip = null;
  tearStop();
  control.classList.remove('dragging');
  packWrap.classList.remove('gripped');
  if (control.hasPointerCapture(id)) control.releasePointerCapture(id);
}

function gripProgress(clientX) {
  const distance = session.grip.start * session.grip.travel + clientX - session.grip.x;
  return distance >= session.grip.travel - 3 ? 1 : clamp(distance / session.grip.travel, 0, 1);
}

function moveGrip(event) {
  if (session.grip?.id !== event.pointerId || session.opening) return;
  const dx = event.clientX - session.grip.x;
  const dy = event.clientY - session.grip.y;
  if (Math.hypot(dx, dy) >= dragThreshold) clickBlocked = true;
  if (!session.grip.active) {
    if (Math.abs(dx) < dragThreshold || Math.abs(dx) < Math.abs(dy) * 0.58) return;
    if (dx < 0 && session.grip.start === 0) return;
    session.grip.active = true;
    createPending();
    tearStart();
  }
  const value = gripProgress(event.clientX);
  const delta = value - session.progress;
  tearDrive(Math.abs(delta), value);
  if (delta > 0.004) {
    const [x, y] = tearPoint(session.grip.rect);
    emit(x, y, delta > 0.03 ? 3 : 1, { colors: TIER_COLORS[glowTier()], angle: -Math.PI / 2.4, spread: 1.9, speed: [40, 220], life: [0.3, 0.7], size: [0.7, 1.9], gravity: 380, drag: 2.2 });
  }
  if (value >= 1) {
    cancelTearFrame();
    setTear(1);
    clearGrip();
    finishPack();
    return;
  }
  cancelTearFrame();
  tearFrame = requestAnimationFrame(() => {
    tearFrame = 0;
    setTear(value);
  });
}

function endGrip(event) {
  if (session.grip?.id !== event.pointerId) return;
  const released = event.type === 'pointerup';
  const tap = released && !session.grip.active && Math.hypot(event.clientX - session.grip.x, event.clientY - session.grip.y) < 10;
  if (!tap) clickBlocked = true;
  if (released && session.grip.active) setTear(gripProgress(event.clientX));
  clearGrip();
  if (session.progress >= 1) { cancelTearFrame(); finishPack(); }
  else if (tap) { clickBlocked = false; autoTear(event); }
  else springBack();
}

function waitForPackSettle({ minFrames = 1, isStillActive, onReady }) {
  cancelMultiStart();
  if (!pack3d.ok || motion.matches) pack3d.spin = 0;
  pack3d.face = 1;
  pack3d.flyStart = 0;
  pack3d.fly = 0;
  pack3d.last = performance.now();
  markPackLayoutDirty();
  clearMouthFx();
  setTear(0);
  wakePack();
  const startedAt = performance.now();
  let frames = 0;
  let snapped = false;
  const step = () => {
    multiStartRaf = 0;
    if (!isStillActive()) {
      recoverPackInput();
      return;
    }
    frames++;
    const timedOut = performance.now() - startedAt > 1100;
    if (frames < minFrames || (!timedOut && pack3d.ok && !motion.matches && pack3d.spin > 0.025)) {
      multiStartRaf = requestAnimationFrame(step);
      return;
    }
    if (!snapped && pack3d.spin > 0) {
      pack3d.spin = 0;
      snapped = true;
      wakePack();
      multiStartRaf = requestAnimationFrame(step);
      return;
    }
    onReady();
  };
  multiStartRaf = requestAnimationFrame(step);
}

function autoTear(event) {
  if (session.opening || session.batchOpening || session.swapping || session.grip || dialog.open || session.screen !== 'home' || (event.detail > 0 && clickBlocked)) return;
  if (!hasPack()) return;
  if (needsPastName()) return;
  dismissGuide();
  cancelTearFrame();
  createPending();
  if (pack3d.ok && !motion.matches && pack3d.spin > 0.025) {
    session.opening = true;
    pouch.setAttribute('aria-busy', 'true');
    waitForPackSettle({
      minFrames: 1,
      isStillActive: () => session.screen === 'home' && session.opening,
      onReady: animateTear,
    });
    return;
  }
  animateTear();
}

function animateTear() {
  sfx('tear');
  session.opening = true;
  pouch.setAttribute('aria-busy', 'true');
  const from = session.progress;
  const started = performance.now();
  const duration = (motion.matches ? 240 : 760) * (1 - from);
  const pouchRect = pouch.getBoundingClientRect();
  let sparkAt = 0;
  function animate(now) {
    try {
      const linear = duration > 0 ? clamp((now - started) / duration, 0, 1) : 1;
      const step = linear < 0.5 ? 2 * linear * linear : 1 - Math.pow(-2 * linear + 2, 2) / 2;
      setTear(from + (1 - from) * step);
      if (now - sparkAt > 28) {
        sparkAt = now;
        const [x, y] = tearPoint(pouchRect);
        emit(x, y, 2, { colors: TIER_COLORS[glowTier()], angle: -Math.PI / 2.4, spread: 1.9, speed: [50, 240], life: [0.3, 0.7], size: [0.7, 1.9], gravity: 380, drag: 2.2 });
      }
      if (linear < 1) {
        tearFrame = requestAnimationFrame(animate);
        return;
      }
      tearFrame = 0;
      session.opening = false;
      finishPack();
    } catch (e) {
      console.warn('Pack animation interrupted', e);
      recoverPackInput();
    }
  }
  tearFrame = requestAnimationFrame(animate);
}

function prepareNext() {
  if (session.opening || session.batchOpening) return;
  const fromMulti = session.screen === 'multi' || (session.screen === 'result' && session.resultSource === 'multi');
  endCeremony();
  endMultiCeremony();
  session.revealQueue = [];
  renderCardStack(0);
  show('home');
  if (fromMulti) {
    const before = levelShown.lv;
    shownFromSave();
    renderLevel();
    if (levelShown.lv > before) {
      session.levelFrom ??= before;
      levelUpFx();
    }
    nextBanner();
  }
  syncCurrentPack();
  checkTrophies();
  if (session.trophyReady) {
    dockToQueue();
    updateMarketDot();
  }
  setTimeout(playCharge, 350);
  cancelTearFrame();
  setTear(0);
  if (!mobileRender) pouch.focus({ preventScroll: true });
}

function recoverPackInput() {
  cancelMultiStart();
  pendingMulti = null;
  session.multiBestTier = null;
  session.batchOpening = false;
  baseBatchButton.disabled = false;
  cancelTearFrame();
  session.opening = false;
  clickBlocked = false;
  if (session.grip) { try { clearGrip(); } catch { session.grip = null; } }
  stage.classList.remove('opening');
  pack3d.flyStart = 0;
  pouch.removeAttribute('aria-busy');
  try { setTear(0); } catch (e) { console.warn('Pack visual recovery interrupted', e); }
}

function collectPendingPack(batch = false) {
  let person = session.pending;
  session.revealQueue = [];
  const packKey = save.pending?.pack ?? save.currentPack;
  const total = packCards(packKey);
  const pityProgress = packPityProgress();
  const rest = save.pending?.rest;
  const collect = (who, queue) => {
    collectCard(who, queue);
    advancePackPity(pityProgress, who.tier);
  };
  if (save.pending?.name && packKey.split(':')[0] === 'past') {
    (save.pastLives ??= {})[personKey(person)] = save.pending.name;
    pastName = '';
  }
  if (save.pending?.name && packKey.split(':')[0] === 'namesake') {
    (save.nameOverrides ??= {})[personKey(person)] = save.pending.name;
    person = { ...person, name: save.pending.name };
    pastName = '';
  }
  save.draws++;
  trophyDay();
  collect(person, save.pending?.queue ?? save.drama.queue);
  if (rest) {
    for (const item of rest) {
      const who = applyWish(loadPerson(item.key), item.wishId);
      collect(who, item.queue);
      session.revealQueue.push(who);
    }
  } else {
    for (let n = 1; n < total; n++) {
      const next = drawFromPack(packKey, save.drama, pityProgress.lv);
      const who = availableWish(next.person, new Set(save.wishHistory));
      collect(who, next.queue);
      session.revealQueue.push(who);
    }
  }
  session.revealTotal = total;
  if (save.packs[packKey]) {
    save.packs[packKey]--;
    if (!save.packs[packKey]) {
      delete save.packs[packKey];
      save.currentPack = ownedPacks()[0] ?? 'base:1';
    }
  }
  save.pending = null;
  const people = [person, ...session.revealQueue];
  const tiers = people.map(p => p.tier);
  trophyOnPack(packKey, people);
  pityAfterPack(people);
  if (batch) tiers.forEach(gainExp);
  else addCharge(tiers);
  storeSave();
  counters();
  return person;
}

function executeMultiPull(plan) {
  const entries = [];
  const pityProgress = packPityProgress();
  const drawCtx = {
    owned: ownedHistoricalStages(save.keys),
    recentNames: new Set(save.keys.slice(-99).map(item => identityOf(Number(item.split(':')[0])).name)),
  };
  const collectOne = (who, queue) => {
    collectCard(who, queue);
    drawCtx.owned.add(personKey(who));
    drawCtx.recentNames.add(who.name);
    advancePackPity(pityProgress, who.tier);
  };

  trophyDay();

  for (const run of plan.packs) {
    const packKey = run.key;
    const cardsPerPack = packCards(packKey);
    for (let p = 0; p < run.count; p++) {
      if (!(save.packs[packKey] > 0)) break;
      const packPeople = [];
      // Consume any pre-drawn pending cards for this exact pack first.
      if (session.pending && (save.pending?.pack ?? BASIC_PACK) === packKey) {
        const first = session.pending;
        const rest = save.pending?.rest;
        session.pending = null;
        collectOne(first, save.pending?.queue ?? save.drama.queue);
        packPeople.push(first);
        if (rest) {
          for (const item of rest) {
            const who = applyWish(loadPerson(item.key), item.wishId);
            collectOne(who, item.queue);
            packPeople.push(who);
          }
        } else {
          for (let n = 1; n < cardsPerPack; n++) {
            const next = drawFromPack(packKey, save.drama, pityProgress.lv, drawCtx);
            const who = availableWish(next.person, new Set(save.wishHistory));
            collectOne(who, next.queue);
            packPeople.push(who);
          }
        }
        save.pending = null;
      } else {
        for (let n = 0; n < cardsPerPack; n++) {
          const next = drawFromPack(packKey, save.drama, pityProgress.lv, drawCtx);
          const who = availableWish(next.person, new Set(save.wishHistory));
          collectOne(who, next.queue);
          packPeople.push(who);
        }
      }

      save.draws++;
      save.packs[packKey]--;
      if (!save.packs[packKey]) delete save.packs[packKey];

      const tiers = packPeople.map(who => who.tier);
      trophyOnPack(packKey, packPeople);
      pityAfterPack(packPeople);
      tiers.forEach(gainExp);

      for (const who of packPeople) entries.push({ person: who, packKey });
    }
  }

  if (session.pending && !save.packs[save.pending?.pack ?? BASIC_PACK]) {
    session.pending = null;
    save.pending = null;
  }
  if (!save.packs[save.currentPack]) {
    save.currentPack = ownedPacks()[0] ?? BASIC_PACK;
  }
  storeSave();
  counters();

  const bestTier = entries.reduce((best, e) => Math.max(best, e.person.tier), 0);
  return { entries, packRuns: plan.packs, bestTier };
}

function finishPack() {
  if (pendingMulti) {
    if (session.opening || session.progress < 1) return;
    session.opening = true;
    pouch.setAttribute('aria-busy', 'true');
    const batch = pendingMulti;
    pendingMulti = null;
    const rect = pouch.getBoundingClientRect();
    stage.classList.add('opening');
    pack3d.flyStart = performance.now();
    wakePack();
    const best = batch.bestTier;
    window.setTimeout(() => {
      stage.classList.remove('opening');
      pack3d.flyStart = 0;
      session.multiBestTier = null;
      session.opening = false;
      session.batchOpening = false;
      pouch.removeAttribute('aria-busy');
      baseBatchButton.disabled = false;
      try { setTear(0); } catch (e) { console.warn('Pack reset interrupted', e); }
      try {
        showMultiResult(batch.entries, batch.packRuns, batch.bestTier);
      } catch (e) {
        console.warn('Multi result presentation interrupted', e);
        recoverPackInput();
      }
    }, motion.matches ? 45 : 470);
    try { burstFx(rect, best); sfx('burst', best); } catch (e) { console.warn('Pack burst interrupted', e); }
    return;
  }

  if (session.opening || session.progress < 1 || !session.pending || !hasPack()) return;
  session.opening = true;
  pouch.setAttribute('aria-busy', 'true');
  const person = collectPendingPack(false);
  const rect = pouch.getBoundingClientRect();
  stage.classList.add('opening');
  pack3d.flyStart = performance.now();
  wakePack();
  const best = Math.max(person.tier, ...session.revealQueue.map(who => who.tier));
  window.setTimeout(() => {
    stage.classList.remove('opening');
    pack3d.flyStart = 0;
    session.pending = null;
    session.opening = false;
    pouch.removeAttribute('aria-busy');
    try { setTear(0); } catch (e) { console.warn('Pack reset interrupted', e); }
    try {
      renderPerson(person, 'home', true);
    } catch (e) {
      console.warn('Card presentation interrupted', e);
      recoverPackInput();
    }
  }, motion.matches ? 45 : 470);
  try { burstFx(rect, best); sfx('burst', best); } catch (e) { console.warn('Pack burst interrupted', e); }
}

function startMultiPull() {
  if (session.batchOpening || session.opening || session.swapping || session.grip || session.chestBusy || dialog.open || !levelDialog.hidden) return;
  const plan = planMultiPull(10);
  if (plan.totalCards < 2 || !plan.packs.length) return;
  const fromOtherScreen = session.screen !== 'home';
  if (fromOtherScreen) {
    endMultiCeremony();
    show('home');
    syncCurrentPack();
  }
  const leadKey = plan.packs[0].key;
  if (leadKey !== save.currentPack) {
    if (session.pending) parkPending();
    save.currentPack = leadKey;
    pack3d.packKey = leadKey;
    paintPackTextures();
    renderTray();
  }
  session.batchOpening = true;
  baseBatchButton.disabled = true;
  dismissGuide();
  cancelTearFrame();
  cancelMultiStart();

  const beginTear = () => {
    if (session.screen !== 'home' || !session.batchOpening) {
      recoverPackInput();
      return;
    }
    try {
      pendingMulti = executeMultiPull(plan);
      session.multiBestTier = pendingMulti.bestTier;
      animateTear();
    } catch (e) {
      console.warn('Multi pull interrupted', e);
      recoverPackInput();
    }
  };

  if (fromOtherScreen || (pack3d.ok && !motion.matches && pack3d.spin > 0.025)) {
    waitForPackSettle({
      minFrames: fromOtherScreen ? 2 : 1,
      isStillActive: () => session.screen === 'home' && session.batchOpening,
      onReady: beginTear,
    });
    return;
  }

  beginTear();
}

export function initPackOpener() {
  session.onParkPending = parkPending;
  session.onPrepareNext = prepareNext;
  session.onMultiAgain = startMultiPull;

  dialog.addEventListener('click', event => {
    if (!event.target.closest('[data-past]')) return;
    const name = byId('pastInput').value.trim();
    if (!name) return;
    pastName = name;
    session.pending = null;
    save.pending = null;
    dialog.close();
  });

  pouch.addEventListener('click', autoTear);
  pouch.addEventListener('pointerdown', beginGrip);
  pouch.addEventListener('pointermove', moveGrip);
  pouch.addEventListener('pointerup', endGrip);
  pouch.addEventListener('pointercancel', endGrip);
  pouch.addEventListener('lostpointercapture', endGrip);

  baseBatchButton.addEventListener('click', () => {
    if (session.screen !== 'home' || !canBatchOpen()) return;
    startMultiPull();
  });
}
