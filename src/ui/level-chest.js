// Level chest rewards: batch commit, multi-pack 3D flight choreography, and tray landing.

import { motion, sfx } from '../audio/synth.js';
import { SHELF_TIER, shelfKinds, shelfOf } from '../core/packs.js';
import { RARITIES } from '../core/population.js';
import { save, storeSave } from '../core/storage.js';
import { TAU } from '../render/canvas-utils.js';
import { DOT_COLORS, TIER_COLORS, clearOwnedFx, emit, flash, ripples, withChestEffectOwner } from '../render/fx.js';
import { packThumb } from '../render/pack-label.js';
import { acquireOverlayLayer, bigPose, clearOverlayLayer, drawOverlayPack, hideOverlayLayer, kickMini, miniPack, miniPose, prewarmMiniPack, prewarmVisibleMinis, swapShadow } from '../render/pack-overlay.js';
import { pack3d } from '../render/pack-stage.js';
import { session } from '../state/session.js';
import { dialog } from './dialog.js';
import { chestShown, levelChest, levelDialog, renderChest } from './level-bar.js';
import { baseBatchButton, packCountLabel } from './router.js';
import { renderPile, renderTray, syncCurrentPack, tray } from './tray.js';

const CHEST_ODDS = [['base', 60], ['normal', 20], ['blue', 10], ['purple', 5], ['gold', 5]];
const CHEST_T = 1700;
const CHEST_GAP = 500;

const chestFx = { layer: null, flights: [], raf: 0, queue: [], timer: 0, nextAt: 0, scrollVer: 0, scrolledFlight: null, scrolledSig: '' };
const chestTier = key => (key === 'base:1' ? 0 : SHELF_TIER[shelfOf(key)] ?? 0);
const lerpBox = (a, b, e) => ({ x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e, w: a.w + (b.w - a.w) * e, h: a.h + (b.h - a.h) * e });
const chestEase = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const chestOut = x => 1 - Math.pow(1 - x, 3);
function chestFly() {} // chestFly.forceP freezes every flight at one moment, for screenshots

function chestPack() {
  let x = Math.random() * 100;
  let cat = 'base';
  for (const [c, w] of CHEST_ODDS) {
    if ((x -= w) < 0) { cat = c; break; }
  }
  if (cat === 'base') return 'base:1';
  const pool = shelfKinds(cat);
  const kind = pool[Math.floor(Math.random() * pool.length)];
  return kind + ':' + (cat === 'normal' ? (Math.random() < 0.5 ? 3 : 5) : cat === 'blue' ? 3 : kind === 'mega' ? 10 : 1);
}

function chestLayer() {
  return (chestFx.layer = acquireOverlayLayer(swapShadow(1)));
}

function chestReleaseFlight(f) {
  f.halo?.remove();
  f.img?.remove();
  f.halo = f.img = null;
  clearOwnedFx(f);
}

function chestHideLayer() {
  if (chestFx.layer) {
    chestFx.layer = null;
    hideOverlayLayer();
  }
}

function slotTargetRect(slot, clampToTray = true) {
  const tr = tray.getBoundingClientRect();
  const art = slot.querySelector('.tray-art') || slot;
  const w = art.offsetWidth || 52;
  const h = art.offsetHeight || 70;
  let x = tr.x + slot.offsetLeft + art.offsetLeft - tray.scrollLeft;
  const y = tr.y + slot.offsetTop + art.offsetTop;
  if (clampToTray && tr.width > w) {
    const minX = tr.x + 8;
    const maxX = tr.x + tr.width - w - 8;
    if (maxX >= minX) x = Math.max(minX, Math.min(maxX, x));
  }
  return { x, y, w, h };
}

function isSlotInTrayView(slot) {
  if (!slot || tray.scrollWidth <= tray.clientWidth) return true;
  const margin = 14;
  const left = slot.offsetLeft;
  const right = left + slot.offsetWidth;
  return left >= tray.scrollLeft + margin && right <= tray.scrollLeft + tray.clientWidth - margin;
}

function scrollTrayToSlot(slot) {
  if (!slot || tray.scrollWidth <= tray.clientWidth) return;
  const margin = 20;
  const left = slot.offsetLeft;
  const right = left + slot.offsetWidth;
  const viewLeft = tray.scrollLeft + margin;
  const viewRight = tray.scrollLeft + tray.clientWidth - margin;
  let nextLeft = tray.scrollLeft;
  if (left < viewLeft) {
    nextLeft = Math.max(0, left - margin);
  } else if (right > viewRight) {
    nextLeft = Math.min(tray.scrollWidth - tray.clientWidth, right + margin - tray.clientWidth);
  }
  if (nextLeft !== tray.scrollLeft) {
    tray.scrollLeft = nextLeft;
    chestFx.scrollVer++;
    prewarmVisibleMinis(tray);
  }
}

function chestTarget(key) {
  if (key !== save.currentPack) {
    const slot = tray.querySelector(`[data-pack="${CSS.escape(key)}"]`);
    const canvas = slot?.querySelector('canvas');
    if (slot && canvas) {
      const mini = [...miniPack.items].find(m => m.canvas === canvas) || { phase: 0, roll: 0 };
      return { rect: slotTargetRect(slot, true), pose: t => miniPose(t, mini, 0), slot };
    }
  }
  const r = pack3d.canvas.getBoundingClientRect();
  return { rect: { x: r.x, y: r.y, w: r.width, h: r.height }, pose: t => bigPose(t), big: true };
}

function chestBurst(x, y, tier, big) {
  const colors = DOT_COLORS[tier];
  if (!tier) {
    emit(x, y, big ? 18 : 14, { colors, spread: TAU, speed: [30, 150], life: [0.4, 0.9], size: [1, 2.6], gravity: 120, drag: 2 });
    return;
  }
  const k = big ? 1 : 0.7;
  emit(x, y, Math.round((30 + tier * 28) * k), { colors, spread: TAU, speed: [60, 220 + tier * 90], life: [0.6, 1.1 + tier * 0.25], size: [1.2, 3 + tier * 0.5], gravity: 60, drag: 1.8 });
  ripples(x, y, TIER_COLORS[tier], 1 + tier, (70 + tier * 40) * k, 1 + tier * 0.15, 0.12);
  if (tier >= 3) {
    emit(x, y, Math.round(40 * k), { colors: ['#fff6d0', '#ffe9a6', '#ffffff'], spread: TAU, speed: [160, 420], life: [0.4, 0.8], size: [0.8, 2], gravity: 0, drag: 2.6 });
  }
}

function setChestLock(on) {
  session.chestBusy = on;
  document.body.classList.toggle('chest-collecting', on);
  if (on) levelChest.setAttribute('aria-busy', 'true');
  else levelChest.removeAttribute('aria-busy');
}

function chestIdle() {
  session.chestFlightsCount = chestFx.flights.length;
  if (chestFx.flights.length || chestFx.queue.length || chestFx.timer) return;
  chestFx.nextAt = 0;
  chestFx.scrolledFlight = null;
  chestFx.scrolledSig = '';
  session.chestUnlaunched = 0;
  session.chestFlying = {};
  chestHideLayer();
  if (session.chestBusy) {
    setChestLock(false);
    renderPile();
    renderChest();
    kickMini();
  }
}

function chestLand(key, to, tier) {
  session.chestIncoming[key] = Math.max(0, (session.chestIncoming[key] ?? 0) - 1);
  session.chestFlying[key] = Math.max(0, (session.chestFlying[key] ?? 0) - 1);
  let burstRect = to.rect;
  if (to.slot && to.slot.isConnected) {
    burstRect = slotTargetRect(to.slot, true);
    const c = to.slot.querySelector('.tray-count');
    c.textContent = packCountLabel(key);
    to.slot.style.visibility = '';
    to.slot.classList.remove('tray-new', 'landed');
    void to.slot.offsetWidth;
    to.slot.classList.add('landed');
  } else if (pack3d.packKey !== save.currentPack) {
    syncCurrentPack();
  } else {
    renderPile();
  }
  chestBurst(burstRect.x + burstRect.w / 2, burstRect.y + burstRect.h / 2, tier, Boolean(to.big));
  sfx('flip');
}

function chestLoop(now) {
  try { chestLoopFrame(now); }
  catch (e) { console.warn('Chest animation interrupted', e); cancelChestFlights(); }
}

function chestLoopFrame(now) {
  chestFx.raf = 0;
  const L = chestFx.layer || null;
  const t = now / 1000;
  if (document.hidden || session.screen !== 'home' || (L && L.gl.isContextLost())) {
    cancelChestFlights();
    return;
  }
  if (L) clearOverlayLayer(L);
  const trayCount = tray.children.length;
  const scrollCheckSig = `${trayCount}|${innerWidth}x${innerHeight}`;
  const nextTrayFlight = chestFx.flights.find(f => f.key !== save.currentPack) || null;
  if (nextTrayFlight && (chestFx.scrolledFlight !== nextTrayFlight || chestFx.scrolledSig !== scrollCheckSig)) {
    chestFx.scrolledFlight = nextTrayFlight;
    chestFx.scrolledSig = scrollCheckSig;
    const nextSlot = tray.querySelector(`[data-pack="${CSS.escape(nextTrayFlight.key)}"]`);
    if (nextSlot && !isSlotInTrayView(nextSlot)) scrollTrayToSlot(nextSlot);
  }
  const layoutSig = `${chestFx.scrollVer}|${trayCount}|${save.currentPack}|${baseBatchButton?.hidden ? 1 : 0}|${innerWidth}x${innerHeight}`;
  for (const f of chestFx.flights) {
    if (!f.targetCache || f.targetSig !== layoutSig) {
      f.targetCache = chestTarget(f.key);
      f.targetSig = layoutSig;
    }
  }
  for (const f of chestFx.flights.slice()) {
    const p = chestFly.forceP ?? Math.min(1, Math.max(0, (now - f.start) / CHEST_T));
    const to = f.targetCache;
    const goal = to.pose(t);
    if (p >= 1) {
      chestFx.flights.splice(chestFx.flights.indexOf(f), 1);
      session.chestFlightsCount = chestFx.flights.length;
      chestReleaseFlight(f);
      chestLand(f.key, to, f.tier);
      continue;
    }
    let r;
    let aspect = 0.75;
    if (p < 0.32) {
      r = lerpBox(f.from, f.mid, chestOut(p / 0.32));
    } else if (p < 0.5) {
      r = { ...f.mid, y: f.mid.y - Math.sin(((p - 0.32) / 0.18) * Math.PI) * 6 };
      if (!f.peak) {
        f.peak = true;
        if (f.tier) {
          withChestEffectOwner(f, () => chestBurst(r.x + r.w / 2, r.y + r.h / 2, f.tier, true));
          sfx('reveal', Math.min(4, f.tier + 1));
          if (f.tier >= 3) {
            flash.className = 'flash ' + RARITIES[3].key;
            void flash.offsetWidth;
            flash.classList.add('go');
          }
        }
      }
    } else {
      const e = chestEase((p - 0.5) / 0.5);
      r = lerpBox(f.mid, to.rect, e);
      r.x += Math.sin(Math.PI * e) * Math.min(70, innerWidth * 0.15) * f.side;
      aspect = 0.75 + (to.rect.w / to.rect.h - 0.75) * e;
    }
    const k = Math.max(0, (p - 0.5) / 0.5);
    if (f.halo) {
      const s = r.w * (1.9 + f.tier * 0.25) * (p < 0.5 ? Math.min(1, p / 0.3) : 1 - 0.55 * k);
      const scale = s / 100;
      f.halo.style.transform = `translate3d(${(r.x + r.w / 2 - 50).toFixed(1)}px,${(r.y + r.h / 2 - 50).toFixed(1)}px,0) scale(${scale.toFixed(3)})`;
    }
    if (f.img) {
      const scale = 0.82 + 0.18 * Math.abs(Math.cos(TAU * chestOut(p)));
      f.img.style.width = r.w + 'px';
      f.img.style.height = r.h + 'px';
      f.img.style.transform = `translate(${r.x}px,${r.y}px) scaleX(${scale}) rotate(${Math.sin(p * Math.PI) * 10 * f.side}deg)`;
    } else if (L) {
      try {
        drawOverlayPack(L, r, aspect, { yaw: goal.yaw * p + TAU * 3 * chestOut(p), pitch: goal.pitch * k, roll: goal.roll * k, scale: 1.32 + (goal.scale - 1.32) * k, time: goal.time }, f.key, true);
      } catch {
        const img = document.createElement('img');
        img.className = 'chest-flight';
        img.alt = '';
        img.src = packThumb(f.key);
        document.body.appendChild(img);
        f.img = img;
      }
    }
    if (f.tier && Math.random() < 0.35 + f.tier * 0.2) {
      withChestEffectOwner(f, () => emit(r.x + r.w / 2, r.y + r.h * 0.5, 1 + f.tier, { colors: DOT_COLORS[f.tier], spread: TAU, speed: [10, 60], life: [0.4, 0.9], size: [1, 2.4 + f.tier * 0.4], gravity: -20, drag: 2, jitter: r.w * 0.3 }));
    }
  }
  if (L) {
    if (chestFx.flights.length) L.canvas.hidden = false;
    else chestHideLayer();
  }
  if (chestFx.flights.length) chestFx.raf = requestAnimationFrame(chestLoop);
  else chestIdle();
}

let chestLidTimer = 0;
function chestLaunch(key) {
  if (session.screen !== 'home') {
    session.chestIncoming[key] = Math.max(0, (session.chestIncoming[key] ?? 0) - 1);
    renderTray();
    renderPile();
    chestIdle();
    return;
  }
  const tier = chestTier(key);
  const cr = levelChest.getBoundingClientRect();
  const cx = cr.x + cr.width / 2;
  const from = { x: cx - 11, y: cr.y + 2, w: 22, h: 29 };
  levelChest.classList.remove('pop');
  void levelChest.offsetWidth;
  levelChest.classList.add('pop');
  clearTimeout(chestLidTimer);
  chestLidTimer = setTimeout(() => levelChest.classList.remove('pop'), 500);
  sfx('claim');
  const flight = { key, tier, halo: null, img: null, start: performance.now(), from };
  withChestEffectOwner(flight, () => {
    emit(cx, cr.y + cr.height * 0.4, 20 + tier * 14, { colors: DOT_COLORS[tier], angle: -Math.PI / 2, spread: 1.6, speed: [60, 240 + tier * 60], life: [0.5, 1.1], size: [1.2, 3.2], gravity: 260, drag: 1.8 });
    if (tier) ripples(cx, cr.y + cr.height / 2, TIER_COLORS[tier], tier, 30 + tier * 12, 0.6, 0.1);
  });
  session.chestFlying[key] = (session.chestFlying[key] ?? 0) + 1;
  if (key !== save.currentPack) {
    if (!tray.querySelector(`[data-pack="${CSS.escape(key)}"]`)) renderTray();
    const slot = tray.querySelector(`[data-pack="${CSS.escape(key)}"]`);
    if (slot) {
      if (!chestFx.flights.some(f => f.key !== save.currentPack)) scrollTrayToSlot(slot);
      prewarmMiniPack(slot.querySelector('canvas'), !chestFx.flights.length);
    }
  }
  const L = motion.matches ? null : chestLayer();
  if (motion.matches) {
    chestReleaseFlight(flight);
    chestLand(key, chestTarget(key), tier);
    chestIdle();
    return;
  }
  if (L) L.canvas.hidden = false;
  let img = null;
  if (!L) {
    img = document.createElement('img');
    img.className = 'chest-flight';
    img.alt = '';
    img.src = packThumb(key);
    document.body.appendChild(img);
  }
  const n = chestFx.flights.length;
  const mw = Math.min(170, innerWidth * 0.44);
  const off = [0, -1, 1][n % 3] * mw * 0.35;
  let halo = null;
  if (tier) {
    halo = document.createElement('i');
    halo.className = 'chest-halo t' + tier;
    document.body.appendChild(halo);
  }
  Object.assign(flight, { halo, img, start: performance.now(), mid: { x: innerWidth / 2 - mw / 2 + off, y: from.y + from.h + 18 + (n % 2) * 12, w: mw, h: mw / 0.75 }, side: n % 2 ? -1 : 1 });
  chestFx.flights.push(flight);
  session.chestFlightsCount = chestFx.flights.length;
  if (!chestFx.raf) chestFx.raf = requestAnimationFrame(chestLoop);
}

function chestSchedule() {
  if (chestFx.timer || !chestFx.queue.length) return;
  const next = chestFx.queue[0];
  const at = Math.max(next.earliest, chestFx.nextAt);
  const wait = at - performance.now();
  if (wait > 0) {
    chestFx.timer = setTimeout(() => { chestFx.timer = 0; chestSchedule(); }, Math.ceil(wait));
    return;
  }
  chestFx.queue.shift();
  session.chestUnlaunched = Math.max(0, session.chestUnlaunched - 1);
  try {
    renderChest();
    chestLaunch(next.key);
  } catch (e) {
    console.warn('Chest launch interrupted', e);
    cancelChestFlights();
    return;
  }
  chestFx.nextAt = performance.now() + CHEST_GAP;
  chestSchedule();
  chestIdle();
}

export function cancelChestFlights() {
  if (!session.chestBusy && !chestFx.flights.length && !chestFx.queue.length) return;
  if (chestFx.raf) cancelAnimationFrame(chestFx.raf);
  chestFx.raf = 0;
  clearTimeout(chestFx.timer);
  chestFx.timer = 0;
  chestFx.nextAt = 0;
  chestFx.scrolledFlight = null;
  chestFx.scrolledSig = '';
  for (const f of chestFx.flights) chestReleaseFlight(f);
  chestFx.flights.length = 0;
  chestFx.queue.length = 0;
  session.chestFlightsCount = 0;
  chestHideLayer();
  clearTimeout(chestLidTimer);
  levelChest.classList.remove('pop');
  session.chestIncoming = {};
  session.chestFlying = {};
  session.chestUnlaunched = 0;
  setChestLock(false);
  renderTray();
  renderPile();
  renderChest();
}

function openChest() {
  if (session.chestBusy || chestShown() < 1 || session.screen !== 'home' || session.opening || session.batchOpening || session.grip || session.swapping || dialog.open || !levelDialog.hidden) return;
  const count = chestShown();
  const requestedAt = performance.now();
  setChestLock(true);
  session.chestUnlaunched = count;
  for (let i = 0; i < count; i++) {
    const key = chestPack();
    save.chests--;
    save.packs[key] = (save.packs[key] ?? 0) + 1;
    session.chestIncoming[key] = (session.chestIncoming[key] ?? 0) + 1;
    chestFx.queue.push({ key, earliest: requestedAt });
  }
  storeSave();
  try {
    renderChest();
    if (pack3d.packKey !== save.currentPack || !save.packs[save.currentPack]) syncCurrentPack();
    else renderPile();
    chestSchedule();
  } catch (e) {
    console.warn('Chest batch interrupted', e);
    cancelChestFlights();
  }
}

export function initLevelChest() {
  session.onCancelChestFlights = cancelChestFlights;
  levelChest.addEventListener('click', openChest);
  renderChest();
}
