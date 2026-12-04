// App coordinator: 3D pack boot, viewport resize, touch/gesture guards, language switcher, about dialog, and author note.

import { icon, motion, sfx } from '../audio/synth.js';
import { ensureHistoricalPools } from '../core/packs.js';
import { hadArchiveSave, save } from '../core/storage.js';
import { LANG, LANGS, LANG_ICON, setLang, tr } from '../i18n/index.js';
import { paperTexture } from '../render/canvas-utils.js';
import { fx, sizeFx } from '../render/fx.js';
import { packLabels } from '../render/pack-label.js';
import { invalidateOverlayTextures, kickMini } from '../render/pack-overlay.js';
import { hidePackFallback, initPack3d, markPackLayoutDirty, pack3d, paintPackTextures, showPackFallback, wakePack } from '../render/pack-stage.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { paintBinderSort, renderBinder } from './binder.js';
import { prepareCardBackArt, renderPerson } from './card-view.js';
import { dialog, openDialog } from './dialog.js';
import { levelDialog, renderLevel } from './level-bar.js';
import { renderMarket } from './market.js';
import { presentBatchCard, setTear } from './pack-opener.js';
import { fitDock, fitTitle, packWrap, sharedDock, stage, tabIds, updateSharedDock } from './router.js';
import { SAVE_ICON, openSaveTransfer } from './save-transfer.js';
import { renderTray } from './tray.js';
import { renderTrophies } from './trophies.js';

const paintLangButton = () => {
  byId('langButton').innerHTML = LANG_ICON + `<span>${LANGS.find(([c]) => c === LANG)?.[1] ?? ''}</span>`;
};

const paintAboutButton = () => {
  const button = byId('aboutButton');
  button.innerHTML = icon('info');
  button.setAttribute('aria-label', tr('关于'));
};

function showAbout() {
  openDialog('关于', `<nav class="about-links">
    <button type="button" class="about-nav" data-save-transfer="open"><span class="about-nav-icon">${SAVE_ICON}</span><span>存档管理</span><span class="about-chevron" aria-hidden="true">›</span></button>
    <a class="about-nav" href="/privacy" target="_blank" rel="noopener"><span class="about-nav-icon">${icon('shield')}</span><span>隐私政策</span><span class="about-chevron" aria-hidden="true">›</span></a>
    <a class="about-nav" href="/contact" target="_blank" rel="noopener"><span class="about-nav-icon">${icon('mail')}</span><span>联系</span><span class="about-chevron" aria-hidden="true">›</span></a>
  </nav>`);
}

export function initAuthorNote() {
  const note = byId('authorNote');
  const button = byId('authorNoteButton');
  const mark = note.querySelector('.author-note-mark');
  const key = 'archive-author-note-2026-12-03';
  const read = () => { try { return localStorage.getItem(key); } catch { return null; } };
  const remember = value => { try { localStorage.setItem(key, value); } catch {} };
  const previous = read();
  let returning = hadArchiveSave || previous === 'visited';
  let seen = previous === 'seen';
  let flight = null;
  if (!previous) remember('visited');

  function renderButton() {
    button.hidden = LANG !== 'zh' || !seen || note.open;
  }
  function openNote() {
    flight?.cancel();
    note.showModal();
    note.scrollTop = 0;
    seen = true;
    remember('seen');
    renderButton();
  }
  function refresh() {
    if (read() === 'seen') seen = true;
    if (LANG !== 'zh' && note.open) note.close();
    renderButton();
    if (LANG === 'zh' && returning && !seen && !document.hidden && !dialog.open && levelDialog.hidden) openNote();
  }
  function dismiss() {
    const source = mark.getBoundingClientRect();
    note.close();
    renderButton();
    if (button.hidden || sharedDock.hidden) return;
    button.focus({ preventScroll: true });
    if (motion.matches || typeof button.animate !== 'function') return;
    const target = button.getBoundingClientRect();
    const x = source.x + source.width / 2 - target.x - target.width / 2;
    const y = source.y + source.height / 2 - target.y - target.height / 2;
    flight = button.animate([
      { transform: `translate(${x}px, ${y}px) rotate(-16deg) scale(1.3)` },
      { offset: 0.62, transform: `translate(${x * 0.38}px, ${y * 0.58 - 12}px) rotate(11deg) scale(1.08)` },
      { transform: 'translate(0, 0) rotate(0) scale(1)' },
    ], { duration: 570, easing: 'cubic-bezier(.26,.65,.25,1)' });
  }

  button.addEventListener('click', () => { if (LANG === 'zh' && !note.open) openNote(); });
  byId('authorNoteClose').addEventListener('click', dismiss);
  note.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
  document.addEventListener('langchange', refresh);
  document.addEventListener('visibilitychange', refresh);
  addEventListener('pageshow', event => { if (event.persisted) { returning = true; refresh(); } });
  addEventListener('storage', event => { if (event.key === key) refresh(); });
  refresh();
}

export function initBootstrap() {
  // 3D hero pack bootstrap & paper textures
  pack3d.packKey = save.currentPack;
  showPackFallback();
  const bootPack3d = () => {
    const fontReady = document.fonts?.check?.('750 16px Archive', '1000亿分之一');
    if (initPack3d()) { hidePackFallback(); wakePack(); }
    if (!fontReady) {
      document.fonts?.load('750 16px Archive', '1000亿分之一').then(() => {
        packLabels.clear();
        paintPackTextures(true);
        wakePack();
      }).catch(() => {});
    }
  };
  requestAnimationFrame(() => setTimeout(bootPack3d, 0));

  document.documentElement.style.setProperty('--paper-tex', `url(${paperTexture(1)})`);
  document.documentElement.style.setProperty('--desk-tex', `url(${paperTexture(0.55)})`);
  sizeFx();
  fx.hidden = true;
  addEventListener('resize', () => { sizeFx(); markPackLayoutDirty(); wakePack(); });
  stage.addEventListener('pointerdown', wakePack, { capture: true });
  stage.addEventListener('pointerenter', wakePack);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakePack(); });
  packWrap.classList.toggle('has-interacted', save.guideSeen);
  setTear(session.progress);

  // Batch lock is active only during chest collection sequence.
  {
    const stop = e => {
      if (session.chestBusy && e.isTrusted) {
        if (e.cancelable) e.preventDefault();
        e.stopImmediatePropagation();
      }
    };
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'contextmenu', 'wheel', 'keydown', 'keyup']) {
      document.addEventListener(type, stop, { capture: true, passive: false });
    }
  }

  // Mobile home buttons: dispatch click at touch-end so Safari never suppresses/delays taps.
  {
    const selector = '#homeView button:not(#pouch),#soundButton,#sharedDock button';
    let tap = null;
    let lastTap = null;
    const eligible = b => b instanceof HTMLButtonElement && !b.disabled && !b.closest('[hidden]') && getComputedStyle(b).visibility === 'visible';
    document.addEventListener('touchstart', e => {
      tap = null;
      if (session.chestBusy || !Object.prototype.hasOwnProperty.call(tabIds, session.screen) || dialog.open || !levelDialog.hidden || e.touches.length !== 1) return;
      const b = e.target.closest?.(selector);
      if (!eligible(b)) return;
      const t = e.changedTouches[0];
      if (t) tap = { b, id: t.identifier, x: t.clientX, y: t.clientY };
    }, { capture: true, passive: true });
    document.addEventListener('touchmove', e => {
      if (!tap) return;
      const t = [...e.touches].find(item => item.identifier === tap.id);
      if (e.touches.length !== 1 || !t || Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 14) tap = null;
    }, { capture: true, passive: true });
    document.addEventListener('touchcancel', () => { tap = null; }, { capture: true, passive: true });
    document.addEventListener('touchend', e => {
      const a = tap;
      tap = null;
      if (!a || session.chestBusy || !Object.prototype.hasOwnProperty.call(tabIds, session.screen) || dialog.open || !levelDialog.hidden || e.touches.length || !eligible(a.b)) return;
      const t = [...e.changedTouches].find(item => item.identifier === a.id);
      if (!t || Math.hypot(t.clientX - a.x, t.clientY - a.y) > 14) return;
      const r = a.b.getBoundingClientRect();
      if (t.clientX < r.left - 8 || t.clientX > r.right + 8 || t.clientY < r.top - 8 || t.clientY > r.bottom + 8) return;
      if (e.cancelable) e.preventDefault();
      lastTap = { b: a.b, at: performance.now() };
      a.b.click();
    }, { capture: true, passive: false });
    document.addEventListener('click', e => {
      if (e.isTrusted && lastTap && performance.now() - lastTap.at < 750 && e.target.closest?.(selector) === lastTap.b) {
        lastTap = null;
        if (e.cancelable) e.preventDefault();
        e.stopImmediatePropagation();
      }
    }, { capture: true });
  }

  // Multi-touch gesture guard
  {
    const stopDefault = e => { if (e.cancelable) e.preventDefault(); };
    for (const event of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(event, stopDefault, { capture: true, passive: false });
    for (const event of ['touchstart', 'touchmove']) document.addEventListener(event, e => { if (e.touches.length > 1) stopDefault(e); }, { capture: true, passive: false });
  }

  document.addEventListener('langchange', paintLangButton);
  document.addEventListener('langchange', paintAboutButton);
  byId('aboutButton').addEventListener('click', () => { sfx('nav'); showAbout(); });
  byId('langButton').addEventListener('click', () => {
    sfx('nav');
    openDialog('语言', `<div class="lang-list">${LANGS.map(([code, name]) => `<button type="button" class="lang-item${code === LANG ? ' on' : ''}" data-lang="${code}" lang="${code}">${name}</button>`).join('')}</div>`);
  });
  byId('dialogBody').addEventListener('click', event => {
    const saveBtn = event.target.closest('[data-save-transfer="open"]');
    if (saveBtn) { sfx('nav'); openSaveTransfer(showAbout); return; }
    const b = event.target.closest('[data-lang]');
    if (!b) return;
    sfx('tick');
    dialog.close();
    setLang(b.dataset.lang);
  });

  document.addEventListener('langchange', () => {
    invalidateOverlayTextures();
    try { paintPackTextures(true); wakePack(); } catch {}
    kickMini();
    renderTray();
    renderLevel();
    if (session.screen === 'market') renderMarket();
    if (session.screen === 'trophy') renderTrophies();
    if (session.screen === 'binder') renderBinder();
    if (session.screen === 'result' && session.viewed) {
      if (session.resultSource === 'batch' && session.batchOpening) presentBatchCard(session.viewed);
      else renderPerson(session.viewed, session.resultSource);
    }
  });

  paintAboutButton();
  document.addEventListener('langchange', () => requestAnimationFrame(fitTitle));
  addEventListener('resize', fitTitle);
  document.addEventListener('langchange', () => requestAnimationFrame(fitDock));
  addEventListener('resize', fitDock);
  updateSharedDock(session.screen);
  paintLangButton();
  paintBinderSort();
  initAuthorNote();
  fitTitle();
  fitDock();
  window.requestIdleCallback?.(() => { ensureHistoricalPools(); prepareCardBackArt(); });
}
