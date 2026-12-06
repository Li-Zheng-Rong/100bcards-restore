// Pack tray rendering, horizontal drag scroll, and 3D pack switching.

import { motion, sfx } from '../audio/synth.js';
import { packCards, packKind } from '../core/packs.js';
import { save, storeSave } from '../core/storage.js';
import { warmPackLabels } from '../render/pack-label.js';
import { isMiniInputBusy, kickMini, miniPack, mountMiniPack, prewarmVisibleMinis, runPackSwap, swap3d, unmountMiniPack } from '../render/pack-overlay.js';
import { pack3d, paintPackTextures, wakePack } from '../render/pack-stage.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { ownedPacks, packCountLabel, shownCount, stage, updateBaseBatchButton } from './router.js';

export const tray = byId('tray');
const trayWrap = byId('trayWrap');

let trayDrag = null;
let suppressTrayClick = false;

function finishTrayDrag(event) {
  if (!trayDrag || (event && event.pointerId !== trayDrag.id)) return;
  trayDrag = null;
  tray.classList.remove('is-dragging');
}

export const hasPack = () => save.packs[save.currentPack] > 0;

export function renderPile() {
  const key = save.currentPack;
  const total = shownCount(key);
  const chip = byId('pileCount');
  chip.hidden = false;
  if (chip.textContent !== '×' + total) chip.textContent = '×' + total;
  stage.classList.toggle('no-packs', total < 1);
  updateBaseBatchButton();
}

export function renderTray() {
  const others = ownedPacks().filter(key => key !== save.currentPack && (shownCount(key) > 0 || (session.chestFlying[key] ?? 0) > 0));
  const wanted = new Set(others);
  const existing = new Map([...tray.children].map(slot => [slot.dataset.pack, slot]));
  let added = false;
  trayWrap.hidden = false;
  trayWrap.classList.toggle('tray-none', !others.length);
  for (const [key, slot] of existing) {
    if (wanted.has(key)) continue;
    unmountMiniPack(slot.querySelector('canvas'));
    slot.remove();
    existing.delete(key);
  }
  for (let i = 0; i < others.length; i++) {
    const key = others[i];
    let slot = existing.get(key);
    if (!slot) {
      slot = document.createElement('button');
      slot.type = 'button';
      slot.className = shownCount(key) > 0 ? 'tray-pack tray-new' : 'tray-pack';
      slot.setAttribute('role', 'listitem');
      slot.dataset.pack = key;
      slot.setAttribute('aria-label', packKind(key).name + ' ' + packCards(key) + '张');
      slot.innerHTML = `<span class="tray-art"><canvas data-mini="${key}" aria-hidden="true"></canvas></span><b class="tray-count"></b>`;
      slot.addEventListener('animationend', e => { if (e.target === slot && e.animationName === 'tray-pack-in') slot.classList.remove('tray-new'); });
      slot.addEventListener('animationend', e => { if (e.target === slot && e.animationName === 'tray-landed') slot.classList.remove('landed'); });
      tray.insertBefore(slot, tray.children[i] || null);
      mountMiniPack(slot.querySelector('canvas'), key, i * 1.7, i % 2 ? 0.07 : -0.07);
      added = true;
    } else if (tray.children[i] !== slot) {
      tray.insertBefore(slot, tray.children[i] || null);
    }
    if (slot.style.getPropertyValue('--i') !== String(i)) slot.style.setProperty('--i', i);
    const count = slot.querySelector('.tray-count');
    const label = packCountLabel(key);
    const visibility = shownCount(key) ? '' : 'hidden';
    if (count.textContent !== label) count.textContent = label;
    if (slot.style.visibility !== visibility) slot.style.visibility = visibility;
  }
  if (added) warmPackLabels(pack3d.packKey, ownedPacks(), pack3d.sw, isMiniInputBusy);
  renderPile();
  kickMini();
}

export function syncCurrentPack() {
  if (!save.packs[save.currentPack]) {
    const next = ownedPacks()[0] ?? 'base:1';
    if (next !== save.currentPack) {
      save.currentPack = next;
      storeSave();
    }
  }
  if (pack3d.packKey !== save.currentPack) {
    pack3d.packKey = save.currentPack;
    paintPackTextures();
    wakePack();
  }
  renderTray();
}

export function initTray() {
  tray.addEventListener('pointerdown', event => {
    suppressTrayClick = false;
    if (event.pointerType !== 'mouse' || event.button !== 0 || tray.scrollWidth <= tray.clientWidth) return;
    trayDrag = { id: event.pointerId, x: event.clientX, left: tray.scrollLeft };
  });
  window.addEventListener('pointermove', event => {
    if (trayDrag?.id !== event.pointerId) return;
    if (!(event.buttons & 1)) { finishTrayDrag(); return; }
    const delta = event.clientX - trayDrag.x;
    if (!suppressTrayClick) {
      if (Math.abs(delta) < 6) return;
      suppressTrayClick = true;
      tray.setPointerCapture(event.pointerId);
      tray.classList.add('is-dragging');
    }
    event.preventDefault();
    tray.scrollLeft = trayDrag.left - delta;
  });
  window.addEventListener('pointerup', finishTrayDrag);
  window.addEventListener('pointercancel', finishTrayDrag);
  tray.addEventListener('lostpointercapture', finishTrayDrag);
  tray.addEventListener('scroll', () => prewarmVisibleMinis(tray), { passive: true });
  window.addEventListener('blur', () => finishTrayDrag());

  tray.addEventListener('click', event => {
    if (suppressTrayClick && event.detail > 0) { suppressTrayClick = false; return; }
    const item = event.target.closest('[data-pack]');
    if (!item || session.swapping || session.opening || session.batchOpening || session.chestBusy || session.grip || session.progress > 0) return;
    const key = item.dataset.pack;
    const old = save.currentPack;
    const trayCanvas = item.querySelector('canvas');
    session.swapping = true;
    sfx('flip');
    try {
      const fromMini = [...miniPack.items].find(m => m.canvas === trayCanvas) || { phase: 0, roll: 0 };
      const trayRect = trayCanvas.getBoundingClientRect();
      save.currentPack = key;
      storeSave();
      if (session.pending) { session.onParkPending?.(); storeSave(); }
      const reveal = () => {
        stage.classList.remove('swapping');
        trayCanvas.style.visibility = '';
        session.swapping = false;
      };
      item.dataset.pack = old;
      trayCanvas.dataset.mini = old;
      item.querySelector('.tray-count').textContent = packCountLabel(old);
      item.setAttribute('aria-label', packKind(old).name + ' ' + packCards(old) + '张');
      if (fromMini.canvas) { fromMini.key = old; fromMini.drawnAt = null; kickMini(); }
      pack3d.packKey = key;
      paintPackTextures();
      wakePack();
      renderPile();
      const toMini = fromMini;
      const ok = !motion.matches && pack3d.ok && runPackSwap({
        outKey: old,
        inKey: key,
        bigCanvas: pack3d.canvas,
        trayCanvas,
        trayRect,
        fromMini: { ...fromMini },
        toMini,
        onStart: () => { stage.classList.add('swapping'); trayCanvas.style.visibility = 'hidden'; },
        onEnd: reveal,
      });
      if (!ok) reveal();
    } catch (e) {
      console.warn('Pack selection interrupted', e);
      swap3d.finish?.();
      session.swapping = false;
      stage.classList.remove('swapping');
      trayCanvas.style.visibility = '';
      try { syncCurrentPack(); } catch {}
    }
  });

  syncCurrentPack();
}
