// Main home-stage 3D foil pack (#pack3d) and torn-mouth light/motes (#ribbons).

import { motion } from '../audio/synth.js';
import { MOUTH_COLORS } from '../data/pack-art.js';
import { LANG } from '../i18n/index.js';
import { glowTier, session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { TAU, mobileRender, rgba } from './canvas-utils.js';
import { createPackGl, isSoftwareGl, uploadPackTexture } from './pack-gl.js';
import { packLabelPair, packSpin, packThumb } from './pack-label.js';

export const pack3d = {
  packKey: 'base:1',
  ok: false,
  gl: null,
  sw: false,
  paintedSig: '',
  face: 0,
  spin: 1,
  fly: 0,
  flyStart: 0,
  glow: [0.5, 0.55, 0.8],
  last: 0,
  raf: 0,
  count: 0,
  sizeDirty: true,
  mouthDirty: false,
  canvas: null,
  fallback: null,
  u: null,
  tex: null,
  drawn: 0,
  active: 0,
};

let motes = [];
let moteLast = 0;
let moteBurst = 0;
let mouthRects = null;

export function markPackLayoutDirty() {
  pack3d.sizeDirty = true;
  mouthRects = null;
}

export function clearMouthFx() {
  motes.length = 0;
  pack3d.mouthDirty = false;
  mouthRects = null;
  const c = byId('ribbons');
  if (!c) return;
  if (c.width > 1 || c.height > 1) {
    const ctx = c.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, c.width, c.height);
    c.width = c.height = 1;
  }
  c.hidden = true;
}

export function showPackFallback() {
  const c = byId('pack3d');
  if (!pack3d.fallback) {
    const img = document.createElement('img');
    img.className = 'pack-fallback';
    img.alt = '';
    c.insertAdjacentElement('afterend', img);
    pack3d.fallback = img;
  }
  pack3d.canvas = c;
  pack3d.fallback.src = packThumb(pack3d.packKey);
  pack3d.fallback.hidden = false;
  c.style.visibility = 'hidden';
}

export function hidePackFallback() {
  if (pack3d.fallback) {
    pack3d.fallback.remove();
    pack3d.fallback = null;
  }
  byId('pack3d').style.visibility = '';
}

export function paintPackTextures(force = false) {
  if (!pack3d.ok) {
    if (pack3d.fallback) showPackFallback();
    return;
  }
  const sig = `${pack3d.packKey}|${LANG}`;
  if (!force && pack3d.paintedSig === sig) return;
  pack3d.paintedSig = sig;
  const gl = pack3d.gl;
  const pair = packLabelPair(pack3d.packKey, pack3d.sw);
  pair.forEach((c, i) => {
    gl.activeTexture(gl.TEXTURE0 + i);
    uploadPackTexture(gl, pack3d.tex[i], c, pack3d.sw);
  });
}

export function initPack3d() {
  const canvas = byId('pack3d');
  try {
    const ctx = createPackGl(canvas, { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!ctx) return false;
    const { gl, u, earthTex, indexCount } = ctx;
    pack3d.sw = isSoftwareGl(gl);
    pack3d.paintedSig = '';
    pack3d.count = indexCount;
    pack3d.u = u;
    pack3d.tex = [gl.createTexture(), gl.createTexture(), earthTex];
    pack3d.gl = gl;
    pack3d.canvas = canvas;
    pack3d.ok = true;
    pack3d.sizeDirty = true;
    paintPackTextures();
    if (!canvas._resizeBound && typeof ResizeObserver === 'function') {
      canvas._resizeBound = true;
      new ResizeObserver(() => markPackLayoutDirty()).observe(canvas);
    }
    if (!canvas._recoverBound) {
      canvas._recoverBound = true;
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        pack3d.ok = false;
        showPackFallback();
      });
      canvas.addEventListener('webglcontextrestored', () => {
        if (initPack3d()) {
          hidePackFallback();
          wakePack();
        }
      });
    }
    return true;
  } catch {
    pack3d.ok = false;
    return false;
  }
}

function sizePack3d(force = false) {
  if (!pack3d.ok) return;
  const c = pack3d.canvas;
  if (!force && !pack3d.sizeDirty && c.width && c.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.round(c.clientWidth * dpr);
  const h = Math.round(c.clientHeight * dpr);
  if (!w || !h) return;
  pack3d.sizeDirty = false;
  c.parentElement?.style.setProperty('--pack-w', Math.round(c.clientWidth / 1.7) + 'px');
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
}

function drawPack3d(now) {
  const gl = pack3d.gl;
  const u = pack3d.u;
  const c = pack3d.canvas;
  sizePack3d();
  if (!c.width || !c.height) return;
  const t = now / 1000;
  const dt = Math.min(0.05, Math.max(0, (now - pack3d.last) / 1000));
  pack3d.last = now;
  const still = motion.matches;
  const target = session.grip || session.progress > 0 || session.opening || session.batchOpening ? 1 : 0;
  pack3d.face += (target - pack3d.face) * (still ? 1 : 1 - Math.exp(-dt * 11));
  const spinRate = session.opening || session.batchOpening ? 5.6 : 3.4;
  pack3d.spin *= still ? 0 : Math.exp(-dt * spinRate);
  if (pack3d.spin < 0.001) pack3d.spin = 0;
  const loose = 1 - pack3d.face;
  const yaw = (still ? 0 : 0.44 * Math.sin(t * 0.85)) * loose - 6.2 * pack3d.spin * pack3d.spin;
  const pitch = (still ? 0 : 0.09 * Math.sin(t * 0.6 + 1) - 0.05) * loose;
  const roll = -0.07 * loose;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cx = Math.cos(pitch), sx = Math.sin(pitch);
  const cz = Math.cos(roll), sz = Math.sin(roll);
  // M = Ry * Rx * Rz, column-major
  const m = [
    cy * cz + sy * sx * sz, cx * sz, -sy * cz + cy * sx * sz,
    -cy * sz + sy * sx * cz, cx * cz, sy * sz + cy * sx * cz,
    sy * cx, -sx, cy * cx,
  ];
  pack3d.fly = pack3d.flyStart ? Math.min(1, Math.pow((now - pack3d.flyStart) / 430, 1.4)) : 0;
  gl.viewport(0, 0, c.width, c.height);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM, false, m);
  gl.uniform1f(u.uAspect, c.width / c.height);
  gl.uniform1f(u.uTear, session.progress);
  gl.uniform1f(u.uKappa, 0.55 + 1.25 * session.progress);
  gl.uniform1f(u.uScale, 1 - 0.45 * pack3d.spin);
  gl.uniform1f(u.uTime, t);
  gl.uniform1f(u.uSpin, packSpin(pack3d.packKey));
  const shine = Math.min(1, session.progress * 3);
  gl.uniform3f(u.uGlow, pack3d.glow[0] * shine, pack3d.glow[1] * shine, pack3d.glow[2] * shine);
  gl.uniform1f(u.uPass, 0);
  gl.uniform1f(u.uFly, 0);
  gl.uniform1f(u.uAlpha, 1);
  gl.drawElements(gl.TRIANGLES, pack3d.count, gl.UNSIGNED_SHORT, 0);
  if (session.progress > 0 && pack3d.fly < 1) {
    gl.uniform1f(u.uPass, 1);
    gl.uniform1f(u.uFly, pack3d.fly);
    gl.uniform1f(u.uAlpha, 1 - pack3d.fly);
    gl.drawElements(gl.TRIANGLES, pack3d.count, gl.UNSIGNED_SHORT, 0);
  }
}

function drawMouthLight(now) {
  const c = byId('ribbons');
  const dt = Math.min(0.05, Math.max(0, (now - moteLast) / 1000));
  moteLast = now;
  if (motion.matches || (session.progress <= 0 && !motes.length)) {
    if (mouthRects) {
      c.getContext('2d').clearRect(0, 0, mouthRects.w, mouthRects.h);
      mouthRects = null;
    }
    if (!c.hidden) c.hidden = true;
    return;
  }
  if (c.hidden) c.hidden = false;
  const ctx = c.getContext('2d');
  const pouchEl = byId('pouch');
  if (!mouthRects || c.width <= 1 || c.height <= 1) {
    const w = Math.max(1, Math.round(c.clientWidth));
    const h = Math.max(1, Math.round(c.clientHeight));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const box = c.getBoundingClientRect();
    const pr = pouchEl.getBoundingClientRect();
    mouthRects = { w, h, x: pr.x - box.x, y: pr.y - box.y, pw: pr.width, ph: pr.height };
  }
  const { w, h, x: px, y: py, pw, ph } = mouthRects;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const colors = MOUTH_COLORS[glowTier()];
  const burst = pack3d.flyStart ? Math.min(1, (now - pack3d.flyStart) / 420) : 0;
  const eb = 1 - Math.pow(1 - burst, 3);
  const x0 = px + pw * 0.04;
  const x1 = px + pw * Math.max(0.1, session.progress * 0.97);
  const y = py + ph * 0.135;
  if (session.progress > 0) {
    const shine = Math.min(1, session.progress * 3) * (1 - burst * 0.5);
    const rays = 11;
    const span = x1 - x0;
    for (let i = 0; i < rays; i++) {
      const f = (i + 0.5) / rays;
      const bx = x0 + span * f;
      const color = colors[i % colors.length];
      const angle = -Math.PI / 2 + (f - 0.5) * (0.55 + eb * 1.5) + Math.sin(now * 0.0014 + i * 2.1) * 0.07;
      const length = ph * (0.3 + 0.55 * session.progress) * (1 + 0.25 * Math.sin(now * 0.003 + i * 1.7)) + eb * innerHeight * 0.9;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const near = (span / rays) * 0.6;
      const far = near + length * (0.07 + eb * 0.05);
      const g = ctx.createLinearGradient(bx, y, bx + dx * length, y + dy * length);
      g.addColorStop(0, rgba(color, 0.62 * shine));
      g.addColorStop(0.35, rgba(color, 0.3 * shine));
      g.addColorStop(1, rgba(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx + dy * near, y - dx * near);
      ctx.lineTo(bx + dx * length + dy * far, y + dy * length - dx * far);
      ctx.lineTo(bx + dx * length - dy * far, y + dy * length + dx * far);
      ctx.lineTo(bx - dy * near, y + dx * near);
      ctx.closePath();
      ctx.fill();
    }
    const cxm = (x0 + x1) / 2;
    const glow = ctx.createRadialGradient(cxm, y, 0, cxm, y, span * 0.7 + 20);
    glow.addColorStop(0, `rgba(255,255,255,${0.9 * shine})`);
    glow.addColorStop(0.3, rgba(colors[0], 0.5 * shine));
    glow.addColorStop(1, rgba(colors[0], 0));
    ctx.fillStyle = glow;
    ctx.fillRect(x0 - 60, y - 70, span + 120, 110);
    let spawn = dt * (30 + 90 * session.progress) * (session.grip || session.opening ? 1 : 0.4);
    if (pack3d.flyStart && moteBurst !== pack3d.flyStart) {
      moteBurst = pack3d.flyStart;
      spawn += 110;
    }
    for (let n = Math.floor(spawn) + (Math.random() < (spawn % 1) ? 1 : 0); n > 0; n--) {
      const fast = Boolean(pack3d.flyStart);
      const a = -Math.PI / 2 + (Math.random() - 0.5) * (fast ? 2.2 : 1);
      const v = (fast ? 260 : 70) + Math.random() * (fast ? 620 : 170);
      motes.push({
        x: x0 + Math.random() * span,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        age: 0,
        life: 0.5 + Math.random() * 0.9,
        size: 1.2 + Math.random() * 3.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        star: Math.random() < 0.22,
      });
    }
  }
  motes = motes.filter(m => (m.age += dt) < m.life);
  const cap = mobileRender ? 110 : 230;
  if (motes.length > cap) motes.splice(0, motes.length - cap);
  for (const m of motes) {
    m.vx *= Math.exp(-1.6 * dt);
    m.vy = m.vy * Math.exp(-1.6 * dt) + 60 * dt;
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    const t = m.age / m.life;
    const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
    const r = m.size * (1.2 - 0.5 * t);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = m.color;
    ctx.beginPath();
    if (m.star) {
      const k = r * 2.4;
      ctx.moveTo(m.x, m.y - k);
      ctx.quadraticCurveTo(m.x, m.y, m.x + k, m.y);
      ctx.quadraticCurveTo(m.x, m.y, m.x, m.y + k);
      ctx.quadraticCurveTo(m.x, m.y, m.x - k, m.y);
      ctx.quadraticCurveTo(m.x, m.y, m.x, m.y - k);
    } else {
      ctx.arc(m.x, m.y, r, 0, TAU);
    }
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function packFrame(now) {
  pack3d.raf = 0;
  if (session.screen !== 'home' || document.hidden) return;
  const stageEl = byId('stage');
  const idle = session.progress <= 0 && !session.grip && !session.opening && !session.batchOpening && !motes.length && !stageEl.classList.contains('opening') && !stageEl.classList.contains('swapping') && pack3d.spin <= 0;
  if (!idle || !pack3d.active) pack3d.active = now;
  if (idle && now - (pack3d.drawn ?? 0) < 40) {
    pack3d.raf = requestAnimationFrame(packFrame);
    return;
  }
  pack3d.drawn = now;
  if (pack3d.ok && !stageEl.classList.contains('swapping')) drawPack3d(now);
  if (session.progress > 0 || motes.length || pack3d.mouthDirty) {
    drawMouthLight(now);
    pack3d.mouthDirty = session.progress > 0 || motes.length > 0;
  }
  if (!motion.matches || session.progress > 0 || motes.length || (pack3d.face > 0.01 && pack3d.face < 0.99)) {
    pack3d.raf = requestAnimationFrame(packFrame);
  }
}

export function wakePack() {
  pack3d.active = performance.now();
  byId('stage')?.classList.remove('resting');
  if (!pack3d.raf) pack3d.raf = requestAnimationFrame(packFrame);
}
