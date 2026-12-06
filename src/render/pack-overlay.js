// Shared secondary WebGL overlay for tray/market mini packs, 3D pack swap, and level chest flights.

import { motion } from '../audio/synth.js';
import { SWAP_SHADOW_BIG, SWAP_SHADOW_TRAY } from '../data/pack-art.js';
import { session } from '../state/session.js';
import { cacheGet, cachePut, mobileRender } from './canvas-utils.js';
import { createPackGl, uploadPackTexture } from './pack-gl.js';
import { packLabelPair, packLabels, packSpin, packThumb, packThumbs, paintLabelSquare } from './pack-label.js';
import { pack3d } from './pack-stage.js';

export const miniPack = { items: new Set(), raf: 0, W: 300, H: 400 };
const miniCache = new Map();
export const swap3d = { busy: false, finish: null };

const overlayGl = { tried: false, ok: false, canvas: null, gl: null, u: null, indexCount: 0, texCache: new Map(), sizeDirty: true, frameBox: null };
const overlayBusy = () => swap3d.busy || session.chestBusy || session.chestFlightsCount > 0;

let miniInputUntil = 0;
let miniInputTimer = 0;
if (mobileRender) {
  for (const event of ['touchstart', 'touchend']) {
    document.addEventListener(event, () => { miniInputUntil = performance.now() + 120; }, { capture: true, passive: true });
  }
}
export function isMiniInputBusy() {
  return performance.now() < miniInputUntil;
}

function ensureOverlayGl() {
  if (overlayGl.ok && overlayGl.gl && !overlayGl.gl.isContextLost()) return overlayGl;
  if (overlayGl.tried && !overlayGl.ok) return null;
  overlayGl.tried = true;
  let canvas = overlayGl.canvas;
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'swap-layer';
    canvas.hidden = true;
    document.body.appendChild(canvas);
    overlayGl.canvas = canvas;
  }
  try {
    const ctx = createPackGl(canvas, { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!ctx) { overlayGl.ok = false; return null; }
    Object.assign(overlayGl, { ok: true, gl: ctx.gl, u: ctx.u, indexCount: ctx.indexCount, sizeDirty: true });
    if (!canvas._resizeBound && typeof ResizeObserver === 'function') {
      canvas._resizeBound = true;
      new ResizeObserver(() => { overlayGl.sizeDirty = true; }).observe(canvas);
    }
    if (!canvas._recoverBound) {
      canvas._recoverBound = true;
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        overlayGl.ok = false;
        overlayGl.texCache.clear();
        swap3d.finish?.();
        session.onCancelChestFlights?.();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        overlayGl.tried = false;
        overlayGl.ok = false;
        overlayGl.texCache.clear();
        if (ensureOverlayGl()) {
          for (const item of miniPack.items) if (item.fallback || !item.drawnAt) item.drawnAt = 0;
          kickMini();
        }
      });
    }
    return overlayGl;
  } catch {
    overlayGl.ok = false;
    return null;
  }
}

function overlayTexFor(L, key, hiRes = false) {
  const cached = cacheGet(L.texCache, key);
  if (cached) return cached;
  const gl = L.gl;
  let sources = packLabels.get(key);
  if (!sources) {
    if (hiRes) {
      sources = packLabelPair(key, pack3d.sw);
    } else {
      const sz = pack3d.sw ? 256 : 512;
      sources = [false, true].map(back => {
        const c = document.createElement('canvas');
        c.width = c.height = sz;
        paintLabelSquare(c, back, key);
        return c;
      });
    }
  }
  const pair = [];
  try {
    sources.forEach((c, i) => {
      const t = gl.createTexture();
      if (!t) throw new Error('Overlay texture unavailable');
      pair.push(t);
      gl.activeTexture(gl.TEXTURE0 + i);
      uploadPackTexture(gl, t, c, pack3d.sw);
    });
  } catch (e) {
    pair.forEach(t => gl.deleteTexture(t));
    throw e;
  }
  return cachePut(L.texCache, key, pair, mobileRender ? 8 : 16, old => old.forEach(t => gl.deleteTexture(t)));
}

export function invalidateOverlayTextures() {
  packThumbs.clear();
  miniCache.clear();
  packLabels.clear();
  if (overlayGl.gl && !overlayGl.gl.isContextLost()) {
    for (const pair of overlayGl.texCache.values()) {
      for (const t of pair) overlayGl.gl.deleteTexture(t);
    }
  }
  overlayGl.texCache.clear();
  for (const item of miniPack.items) item.drawnAt = 0;
}

function syncOverlaySize(L, force = false) {
  if (!force && !L.sizeDirty && L.frameBox && L.canvas.width >= miniPack.W && L.canvas.height >= miniPack.H) return;
  const c = L.canvas;
  const cr = c.hidden ? null : c.getBoundingClientRect();
  const hasRect = Boolean(cr && cr.width > 0 && cr.height > 0);
  const vw = innerWidth || document.documentElement.clientWidth;
  const vh = innerHeight || document.documentElement.clientHeight;
  const cw = hasRect ? cr.width : Math.min(vw, 760);
  const ch = hasRect ? cr.height : vh;
  const cx = hasRect ? cr.x : (vw - cw) / 2;
  const cy = hasRect ? cr.y : 0;
  const dpr = Math.min(mobileRender ? 1.25 : 1.5, devicePixelRatio || 1);
  const w = Math.max(miniPack.W, Math.round(cw * dpr));
  const h = Math.max(miniPack.H, Math.round(ch * dpr));
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  L.frameBox = { x: cx, y: cy, w: cw, h: ch };
  L.sizeDirty = !hasRect;
}

export function acquireOverlayLayer(filter = '') {
  const L = ensureOverlayGl();
  if (!L) return null;
  syncOverlaySize(L, true);
  L.canvas.style.filter = filter;
  return L;
}

export function clearOverlayLayer(L) {
  if (L.sizeDirty || !L.frameBox) syncOverlaySize(L);
  const gl = L.gl;
  gl.viewport(0, 0, gl.drawingBufferWidth || L.canvas.width, gl.drawingBufferHeight || L.canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
}

export function drawOverlayPack(L, rect, aspect, pose, key, hiRes = true) {
  const { gl, u, canvas } = L;
  const box = L.frameBox || { x: 0, y: 0, w: document.documentElement.clientWidth || innerWidth, h: document.documentElement.clientHeight || innerHeight };
  const bw = gl.drawingBufferWidth || canvas.width;
  const bh = gl.drawingBufferHeight || canvas.height;
  const sx = bw / Math.max(1, box.w);
  const sy = bh / Math.max(1, box.h);
  const [front, back] = overlayTexFor(L, key, hiRes);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, front);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, back);
  const { yaw, pitch, roll } = pose;
  const cy = Math.cos(yaw), sy2 = Math.sin(yaw);
  const cx = Math.cos(pitch), sx2 = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.viewport(
    Math.round((rect.x - box.x) * sx),
    Math.round(bh - (rect.y + rect.h - box.y) * sy),
    Math.max(1, Math.round(rect.w * sx)),
    Math.max(1, Math.round(rect.h * sy)),
  );
  gl.uniformMatrix3fv(u.uM, false, [
    cy * cz + sy2 * sx2 * sz, cx * sz, -sy2 * cz + cy * sx2 * sz,
    -cy * sz + sy2 * sx2 * cz, cx * cz, sy2 * sz + cy * sx2 * cz,
    sy2 * cx, -sx2, cy * cx,
  ]);
  gl.uniform1f(u.uAspect, aspect);
  gl.uniform1f(u.uTear, 0);
  gl.uniform1f(u.uKappa, 0.55);
  gl.uniform1f(u.uScale, pose.scale);
  gl.uniform1f(u.uTime, pose.time);
  gl.uniform3f(u.uGlow, 0, 0, 0);
  gl.uniform1f(u.uPass, 0);
  gl.uniform1f(u.uFly, 0);
  gl.uniform1f(u.uAlpha, 1);
  gl.uniform1f(u.uSpin, packSpin(key));
  gl.drawElements(gl.TRIANGLES, L.indexCount, gl.UNSIGNED_SHORT, 0);
}

export function hideOverlayLayer() {
  if (overlayGl.canvas) {
    overlayGl.canvas.hidden = true;
    overlayGl.canvas.style.filter = '';
  }
  kickMini();
}

function drawMini(L, item, now) {
  const { gl, u, canvas } = L;
  const t = now / 1000;
  const ph = item.phase;
  const still = motion.matches;
  canvas.hidden = true;
  if (canvas.width < miniPack.W || canvas.height < miniPack.H) {
    canvas.width = miniPack.W;
    canvas.height = miniPack.H;
    L.sizeDirty = true;
  }
  const [front, back] = overlayTexFor(L, item.key, false);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, front);
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, back);
  const lift = item.canvas.matches?.(':hover') ? 1 : 0;
  const yaw = still ? 0 : 0.38 * Math.sin(t * 0.8 + ph);
  const pitch = still ? 0 : 0.08 * Math.sin(t * 0.55 + ph * 1.7) - 0.05;
  const roll = item.roll;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, miniPack.W, miniPack.H);
  gl.viewport(0, 0, miniPack.W, miniPack.H);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM, false, [
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
    sy * cx, -sx, cy * cx,
  ]);
  gl.uniform1f(u.uAspect, miniPack.W / miniPack.H);
  gl.uniform1f(u.uTear, 0);
  gl.uniform1f(u.uKappa, 0.55);
  gl.uniform1f(u.uScale, 1.32 + lift * 0.05);
  gl.uniform1f(u.uTime, t + ph * 3);
  gl.uniform3f(u.uGlow, 0, 0, 0);
  gl.uniform1f(u.uPass, 0);
  gl.uniform1f(u.uFly, 0);
  gl.uniform1f(u.uAlpha, 1);
  gl.uniform1f(u.uSpin, packSpin(item.key));
  gl.drawElements(gl.TRIANGLES, L.indexCount, gl.UNSIGNED_SHORT, 0);
  gl.disable(gl.SCISSOR_TEST);

  const c = item.canvas;
  const ctx = item.ctx;
  if (c.width !== Math.round(c.clientWidth * 2)) {
    c.width = Math.round(c.clientWidth * 2);
    c.height = Math.round(c.clientHeight * 2);
  }
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(canvas, 0, canvas.height - miniPack.H, miniPack.W, miniPack.H, 0, 0, c.width, c.height);
  const keep = document.createElement('canvas');
  keep.width = c.width;
  keep.height = c.height;
  keep.getContext('2d').drawImage(c, 0, 0);
  cachePut(miniCache, `${item.key}|${item.phase}|${c.width}`, keep, mobileRender ? 48 : 96);
}

function drawMiniThumb(item, w, h) {
  const c = item.canvas;
  const key = item.key;
  const sig = `${key}|${w}`;
  item.fallback = true;
  if (item.thumbSig === sig) return;
  item.thumbSig = sig;
  const img = new Image();
  img.onload = () => {
    if (c.isConnected && item.key === key && key === c.dataset.mini && item.fallback) {
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      item.ctx.clearRect(0, 0, c.width, c.height);
      item.ctx.drawImage(img, c.width * 0.10, c.height * 0.05, c.width * 0.8, c.height * 0.9);
    }
  };
  img.src = packThumb(key);
}

export function prewarmMiniPack(canvas, allowWebgl = false) {
  if (!canvas) return;
  const item = [...miniPack.items].find(m => m.canvas === canvas);
  if (!item) return;
  const w = Math.round(canvas.clientWidth * 2);
  const h = Math.round(canvas.clientHeight * 2);
  if (!w || !h || (item.drawnAt === w && !item.fallback)) return;
  const kept = cacheGet(miniCache, `${item.key}|${item.phase}|${w}`);
  if (kept) {
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    item.ctx.clearRect(0, 0, canvas.width, canvas.height);
    item.ctx.drawImage(kept, 0, 0);
    item.fallback = false;
    item.thumbSig = '';
    item.drawnAt = w;
    return;
  }
  if (allowWebgl) {
    const L = ensureOverlayGl();
    if (L) {
      drawMini(L, item, (item.phase * 1.3 + 0.6) * 1000);
      item.fallback = false;
      item.thumbSig = '';
      item.drawnAt = w;
      return;
    }
  }
  item.drawnAt = 0;
  drawMiniThumb(item, w, h);
}

export function prewarmVisibleMinis(container) {
  if (!container) return;
  const left = container.scrollLeft - 64;
  const right = container.scrollLeft + container.clientWidth + 64;
  for (const slot of container.children) {
    const sl = slot.offsetLeft;
    const sr = sl + slot.offsetWidth;
    if (sr < left || sl > right) continue;
    const canvas = slot.querySelector('canvas');
    if (canvas) prewarmMiniPack(canvas, false);
  }
}

const miniSeen = new WeakMap();
const miniWatch = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
    for (const e of entries) miniSeen.set(e.target, e.isIntersecting);
    kickMini();
  }, { rootMargin: '240px' })
  : null;

export function kickMini() {
  if (!miniPack.raf && miniPack.items.size && !document.hidden) {
    miniPack.raf = requestAnimationFrame(miniLoop);
  }
}

function miniLoop() {
  miniPack.raf = 0;
  let left = false;
  let rendered = 0;
  let more = false;
  const start = performance.now();
  const budget = mobileRender ? 6 : 12;
  for (const item of [...miniPack.items]) {
    if (!item.canvas.isConnected) {
      miniPack.items.delete(item);
      miniWatch?.unobserve(item.canvas);
      continue;
    }
    const c = item.canvas;
    if (c.closest('[hidden]')) continue;
    if (miniSeen.get(c) === false) { left = true; continue; }
    const w = Math.round(c.clientWidth * 2);
    if (item.drawnAt === w && w) continue;
    if (c.offsetParent === null || !w) { left = true; continue; }
    const kept = cacheGet(miniCache, `${item.key}|${item.phase}|${w}`);
    const h = Math.round(c.clientHeight * 2);
    if (kept) {
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      item.ctx.clearRect(0, 0, c.width, c.height);
      item.ctx.drawImage(kept, 0, 0);
      item.fallback = false;
      item.thumbSig = '';
    } else if (performance.now() < miniInputUntil) {
      drawMiniThumb(item, w, h);
      clearTimeout(miniInputTimer);
      miniInputTimer = setTimeout(kickMini, Math.ceil(miniInputUntil - performance.now()) + 1);
      continue;
    } else if (overlayBusy()) {
      drawMiniThumb(item, w, h);
      continue;
    } else if (rendered > 0 && performance.now() - start >= budget) {
      drawMiniThumb(item, w, h);
      more = true;
      continue;
    } else {
      rendered++;
      const L = ensureOverlayGl();
      if (L) {
        drawMini(L, item, (item.phase * 1.3 + 0.6) * 1000);
        item.fallback = false;
        item.thumbSig = '';
      } else {
        drawMiniThumb(item, w, h);
      }
    }
    item.drawnAt = w;
  }
  if (more) kickMini();
  if (left && !miniWatch && !document.hidden) {
    clearTimeout(miniPack.retry);
    miniPack.retry = setTimeout(kickMini, 400);
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (overlayGl.canvas && overlayGl.canvas.hidden) {
      overlayGl.canvas.width = overlayGl.canvas.height = 1;
      overlayGl.sizeDirty = true;
    }
  } else {
    kickMini();
  }
});
addEventListener('resize', () => {
  overlayGl.sizeDirty = true;
  kickMini();
});

export function unmountMiniPack(canvas) {
  if (!canvas) return;
  for (const item of miniPack.items) {
    if (item.canvas === canvas) {
      miniPack.items.delete(item);
      miniWatch?.unobserve(canvas);
      break;
    }
  }
}

export function mountMiniPack(canvas, key, phase = 0, roll = 0) {
  miniPack.items.add({ canvas, ctx: canvas.getContext('2d'), key, phase, roll });
  miniWatch?.observe(canvas);
  canvas.classList.add('mini-sway');
  canvas.style.setProperty('--ph', ((-phase * 1.7) % 5).toFixed(2) + 's');
  if (!miniPack.raf) miniPack.raf = requestAnimationFrame(miniLoop);
}

export const bigPose = t => ({ yaw: 0.44 * Math.sin(t * 0.85), pitch: 0.09 * Math.sin(t * 0.6 + 1) - 0.05, roll: -0.07, scale: 1, time: t });
export const miniPose = (t, mini, lift) => ({ yaw: 0.38 * Math.sin(t * 0.8 + mini.phase), pitch: 0.08 * Math.sin(t * 0.55 + mini.phase * 1.7) - 0.05, roll: mini.roll, scale: 1.32 + lift * 0.05, time: t + mini.phase * 3 });

export function swapShadow(k) {
  const a = SWAP_SHADOW_BIG;
  const b = SWAP_SHADOW_TRAY;
  const l = i => a[i] + (b[i] - a[i]) * k;
  const rgb = a[4].split(',').map((v, i) => Math.round(+v + (+b[4].split(',')[i] - v) * k));
  return `drop-shadow(0 ${l(1).toFixed(1)}px ${l(2).toFixed(1)}px rgba(${rgb},${l(3).toFixed(3)}))`;
}

export function runPackSwap({ outKey, inKey, bigCanvas, trayCanvas, trayRect, fromMini, toMini, onStart, onEnd }) {
  if (session.chestBusy || session.chestFlightsCount > 0) return false;
  const L = acquireOverlayLayer();
  if (!L) return false;
  swap3d.busy = true;
  const finish = () => {
    if (!swap3d.busy) return;
    swap3d.busy = false;
    swap3d.finish = null;
    onEnd();
    hideOverlayLayer();
  };
  swap3d.finish = finish;
  try {
    overlayTexFor(L, outKey, true);
    overlayTexFor(L, inKey, true);
  } catch {
    finish();
    return false;
  }
  const start = performance.now();
  const total = swap3d.total || 760;
  const ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const box = r => ({ x: r.x, y: r.y, w: r.width, h: r.height });
  const lerpRect = (a, b, e, arc) => ({
    x: a.x + (b.x - a.x) * e + Math.sin(Math.PI * e) * arc,
    y: a.y + (b.y - a.y) * e,
    w: a.w + (b.w - a.w) * e,
    h: a.h + (b.h - a.h) * e,
  });
  const lerpPose = (a, b, e, spin) => ({
    yaw: a.yaw + (b.yaw - a.yaw) * e + spin * Math.PI * 2 * e,
    pitch: a.pitch + (b.pitch - a.pitch) * e,
    roll: a.roll + (b.roll - a.roll) * e,
    scale: a.scale + (b.scale - a.scale) * e,
    time: a.time + (b.time - a.time) * e,
  });
  let started = false;
  const trayEl = trayCanvas.closest('#tray');
  let big = box(bigCanvas.getBoundingClientRect());
  let trayBox = box(trayCanvas.getBoundingClientRect());
  let lastScroll = trayEl ? trayEl.scrollLeft : 0;
  let lastVw = innerWidth;
  let lastVh = innerHeight;
  const fromRect = box(trayRect);
  const frame = now => {
    if (swap3d.finish !== finish) return;
    if (session.screen !== 'home' || document.hidden || L.gl.isContextLost()) { finish(); return; }
    try {
      const T = swap3d.forceT ?? Math.min(1, (performance.now() - start) / total);
      const e = ease(T);
      const t = now / 1000;
      const curScroll = trayEl ? trayEl.scrollLeft : 0;
      if (curScroll !== lastScroll || innerWidth !== lastVw || innerHeight !== lastVh) {
        lastScroll = curScroll;
        lastVw = innerWidth;
        lastVh = innerHeight;
        big = box(bigCanvas.getBoundingClientRect());
        trayBox = box(trayCanvas.getBoundingClientRect());
      }
      const bigAspect = big.w / big.h;
      const lift = trayCanvas.matches(':hover') ? 1 : 0;
      const side = Math.min(90, innerWidth * 0.18);
      clearOverlayLayer(L);
      drawOverlayPack(L, lerpRect(big, trayBox, e, -side), bigAspect + (0.75 - bigAspect) * e, lerpPose(bigPose(t), miniPose(t, toMini, lift), e, -1), outKey, true);
      drawOverlayPack(L, lerpRect(fromRect, big, e, side), 0.75 + (bigAspect - 0.75) * e, lerpPose(miniPose(t, fromMini, 0), bigPose(t), e, 1), inKey, true);
      L.canvas.style.filter = swapShadow(1 - e);
      if (!started) { started = true; L.canvas.hidden = false; onStart(); }
      if (T < 1) { requestAnimationFrame(frame); return; }
      finish();
    } catch (err) {
      console.warn('Pack swap interrupted', err);
      finish();
    }
  };
  requestAnimationFrame(frame);
  return true;
}
