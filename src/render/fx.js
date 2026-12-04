// Full-screen 2D Canvas particle, ripple, bubble, light-band, and hook effect engine (zero UI imports).

import { motion } from '../audio/synth.js';
import { RARITIES } from '../core/population.js';
import { MOUTH_COLORS } from '../data/pack-art.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { TAU, mobileRender, renderDpr, rgba } from './canvas-utils.js';

export const fx = byId('fx');
export const fxCtx = fx.getContext('2d');
export const flash = byId('flash');

export const DOT_COLORS = MOUTH_COLORS;
export const TIER_COLORS = [
  ['#a9b6cc', '#c9d3e3', '#8e9bb3'],
  ['#2f7bff', '#6fb0ff', '#1d5fe0'],
  ['#8b4dff', '#b98cff', '#ff6fd0', '#6a35e0'],
  ['#ff9f0a', '#ffc93c', '#ff7a1a', '#ffd978'],
  ['#ff3d7f', '#ff9f0a', '#ffd60a', '#22d39a', '#2f9bff', '#a855f7'],
];

let fxDpr = 1;
let particles = [];
let rings = [];
let bubbles = [];
let bands = [];
let flyers = [];
let fxRunning = false;
let fxLast = 0;
let fxRaf = 0;
let chestEffectOwner = null;
export let fxHooks = [];

export const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function sizeFx() {
  fxDpr = renderDpr();
  const w = Math.max(1, Math.round(innerWidth * fxDpr));
  const h = Math.max(1, Math.round(innerHeight * fxDpr));
  if (fx.width !== w || fx.height !== h) {
    fx.width = w;
    fx.height = h;
  }
}

function clearFxSurface() {
  fxCtx.setTransform(1, 0, 0, 1, 0, 0);
  fxCtx.globalAlpha = 1;
  fxCtx.globalCompositeOperation = 'source-over';
  fxCtx.clearRect(0, 0, fx.width, fx.height);
}

export function clearTransientFx() {
  particles.length = 0;
  rings.length = 0;
  bubbles.length = 0;
  bands.length = 0;
  flyers.length = 0;
  clearFxSurface();
  flash.classList.remove('go');
  if (!fxHooks.length) {
    if (fxRaf) cancelAnimationFrame(fxRaf);
    fxRaf = 0;
    fxRunning = false;
    fx.hidden = true;
  }
}

export function pauseFx() {
  if (fxRunning) {
    cancelAnimationFrame(fxRaf);
    fxRaf = 0;
    fxRunning = false;
  }
}

export function resumeFxIfActive() {
  if (fxRunning && !fxRaf) {
    fxRunning = false;
    startFx();
  }
}

export function clearOwnedFx(owner) {
  particles = particles.filter(p => p.owner !== owner);
  rings = rings.filter(r => r.owner !== owner);
}

export function withChestEffectOwner(owner, fn) {
  const previous = chestEffectOwner;
  chestEffectOwner = owner;
  try { return fn(); } finally { chestEffectOwner = previous; }
}

export function startFx() {
  if (!fxRunning) {
    fxRunning = true;
    fxLast = performance.now();
    sizeFx();
    fx.hidden = false;
    fxRaf = requestAnimationFrame(fxLoop);
  }
}

export function emit(x, y, count, { colors, angle = -Math.PI / 2, spread = Math.PI, speed = [80, 400], life = [0.5, 1.2], size = [1.5, 4], gravity = 420, drag = 2, delay = 0, jitter = 0, confetti = false }) {
  if (motion.matches || document.hidden) return;
  if (mobileRender) count = Math.ceil(count * 0.6);
  for (let i = 0; i < count; i++) {
    const a = angle + (Math.random() - 0.5) * spread;
    const v = speed[0] + Math.random() * (speed[1] - speed[0]);
    particles.push({
      x: x + (Math.random() - 0.5) * jitter,
      y: y + (Math.random() - 0.5) * jitter * 0.3,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: -delay - Math.random() * 0.08,
      life: life[0] + Math.random() * (life[1] - life[0]),
      size: size[0] + Math.random() * (size[1] - size[0]),
      gravity,
      drag,
      color: colors[Math.floor(Math.random() * colors.length)],
      spin: Math.random() * TAU,
      star: Math.random() < 0.22,
      confetti,
      owner: chestEffectOwner,
      turn: (Math.random() - 0.5) * 14,
      flip: 6 + Math.random() * 10,
    });
  }
  const cap = mobileRender ? 240 : 600;
  if (particles.length > cap) particles.splice(0, particles.length - cap);
  startFx();
}

export function ring(x, y, color, radius, span, delay = 0) {
  if (motion.matches) return;
  rings.push({ x, y, color, radius, span, age: -delay, owner: chestEffectOwner });
  if (rings.length > (mobileRender ? 12 : 32)) rings.shift();
  startFx();
}

export function ripples(x, y, colors, count, radius, span = 1.6, gap = 0.28) {
  for (let i = 0; i < count; i++) ring(x, y, colors[i % colors.length], radius * (1 - i * 0.07), span, i * gap);
}

export function bubble(x, y, count, { colors, spreadX = 60, spreadY = 16, size = [3, 10], rise = [30, 90], life = [1.8, 3.2], window = 0.8 } = {}) {
  if (motion.matches) return;
  for (let i = 0; i < count; i++) {
    bubbles.push({
      x: x + (Math.random() - 0.5) * 2 * spreadX,
      y: y + (Math.random() - 0.5) * 2 * spreadY,
      r: size[0] + Math.random() * (size[1] - size[0]),
      vy: -(rise[0] + Math.random() * (rise[1] - rise[0])),
      amp: 3 + Math.random() * 9,
      freq: 0.8 + Math.random() * 1.4,
      phase: Math.random() * TAU,
      age: -Math.random() * window,
      life: life[0] + Math.random() * (life[1] - life[0]),
      color: colors[Math.floor(Math.random() * colors.length)],
    });
  }
  const cap = mobileRender ? 55 : 130;
  if (bubbles.length > cap) bubbles.splice(0, bubbles.length - cap);
  startFx();
}

export function band(colors, { duration = 1.4, thick = 0.5, amp = 16, alpha = 0.8, delay = 0 } = {}) {
  if (motion.matches) return;
  bands.push({ colors, duration, thick, amp, alpha, age: -delay, phase: Math.random() * TAU });
  if (bands.length > (mobileRender ? 2 : 4)) bands.shift();
  startFx();
}

export function mote(x, y, r, color, alpha, star) {
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(r) || !Number.isFinite(alpha) || r <= 0 || alpha <= 0) return;
  fxCtx.globalAlpha = Math.min(1, alpha);
  fxCtx.fillStyle = color;
  fxCtx.beginPath();
  if (star) {
    const k = r * 2.2;
    fxCtx.moveTo(x, y - k);
    fxCtx.quadraticCurveTo(x, y, x + k, y);
    fxCtx.quadraticCurveTo(x, y, x, y + k);
    fxCtx.quadraticCurveTo(x, y, x - k, y);
    fxCtx.quadraticCurveTo(x, y, x, y - k);
  } else {
    fxCtx.arc(x, y, r, 0, TAU);
  }
  fxCtx.fill();
}

export function floatDots(x, y, tier, count, spread) {
  emit(x, y, count, { colors: DOT_COLORS[tier], spread: TAU, speed: [20, 140], life: [1.4, 3], size: [1.4, 3.8], gravity: -34, drag: 1.4, jitter: spread });
}

export function burstFx(rect, tier) {
  const x = rect.x + rect.width * 0.5;
  const y = rect.y + rect.height * 0.14;
  flash.className = 'flash ' + RARITIES[tier].key;
  void flash.offsetWidth;
  flash.classList.add('go');
  ripples(x, y, TIER_COLORS[tier], 2 + Math.min(tier, 2), Math.max(innerWidth, innerHeight) * (0.3 + tier * 0.08), 1.4, 0.22);
  emit(x, y, 30 + tier * 22, { colors: DOT_COLORS[tier], spread: 2.2, speed: [90, 420 + tier * 60], life: [0.8, 1.6 + tier * 0.2], size: [1.2, 3.4], gravity: -40, drag: 2.2, jitter: rect.width * 0.6 });
}

function fxLoop(now) {
  fxRaf = 0;
  if (mobileRender && now - fxLast < 30 && !document.hidden) {
    fxRaf = requestAnimationFrame(fxLoop);
    return;
  }
  const ageDt = Math.max(0, (now - fxLast) / 1000);
  const dt = Math.min(0.05, ageDt);
  fxLast = now;
  const w = innerWidth;
  const h = innerHeight;
  const t = now / 1000;
  clearFxSurface();
  fxCtx.setTransform(fxDpr, 0, 0, fxDpr, 0, 0);

  bands = bands.filter(b => (b.age += ageDt) < b.duration);
  for (const b of bands) {
    if (b.age < 0) continue;
    const u = easeInOut(b.age / b.duration);
    const th = b.thick * h;
    const lead = h + b.amp * 2 - u * (h + th + b.amp * 4);
    const leadY = x => lead + b.amp * Math.sin(x * 0.012 + t * 2.2 + b.phase) + b.amp * 0.45 * Math.sin(x * 0.031 - t * 3.1 + b.phase * 2);
    const trailY = x => lead + th + b.amp * Math.sin(x * 0.014 - t * 2 + b.phase + 1.3) + b.amp * 0.4 * Math.sin(x * 0.027 + t * 2.6);
    const g = fxCtx.createLinearGradient(0, lead, 0, lead + th);
    g.addColorStop(0, rgba(b.colors[0], 0));
    b.colors.forEach((c, i) => g.addColorStop(0.2 + (0.6 * i) / Math.max(1, b.colors.length - 1), c));
    g.addColorStop(1, rgba(b.colors[b.colors.length - 1], 0));
    fxCtx.globalAlpha = b.alpha;
    fxCtx.fillStyle = g;
    fxCtx.beginPath();
    for (let x = 0; x <= w + 8; x += 8) fxCtx.lineTo(x, leadY(x));
    for (let x = Math.ceil((w + 8) / 8) * 8; x >= 0; x -= 8) fxCtx.lineTo(x, trailY(x));
    fxCtx.closePath();
    fxCtx.fill();
  }

  rings = rings.filter(r => (r.age += ageDt) < r.span);
  for (const r of rings) {
    if (r.age < 0) continue;
    const p = r.age / r.span;
    const e = 1 - Math.pow(1 - p, 4);
    const a = Math.pow(1 - p, 1.5);
    fxCtx.strokeStyle = r.color;
    fxCtx.globalAlpha = a * 0.5;
    fxCtx.lineWidth = 1.2;
    fxCtx.beginPath();
    fxCtx.arc(r.x, r.y, r.radius * e, 0, TAU);
    fxCtx.stroke();
  }

  bubbles = bubbles.filter(b => (b.age += ageDt) < b.life);
  for (const b of bubbles) {
    if (b.age < 0) continue;
    const q = b.age / b.life;
    const y = b.y + b.vy * b.age;
    const x = b.x + Math.sin(b.age * b.freq * Math.PI + b.phase) * b.amp;
    const pop = q > 0.86 ? (q - 0.86) / 0.14 : 0;
    const r = b.r * Math.min(1, b.age * 3) * (1 + pop * 0.45);
    const a = (q < 0.12 ? q / 0.12 : 1) * (1 - pop);
    if (r <= 0.2) continue;
    mote(x, y, Math.min(r, 4.2), b.color, a * 0.9, b.r > 7.5);
  }

  particles = particles.filter(p => (p.age += ageDt) < p.life);
  for (const p of particles) {
    if (p.age < 0) continue;
    const damp = Math.exp(-p.drag * dt);
    p.vx *= damp;
    p.vy = p.vy * damp + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const t2 = p.age / p.life;
    const fade = t2 < 0.15 ? t2 / 0.15 : Math.pow(1 - t2, 1.3);
    const flicker = 0.8 + 0.2 * Math.sin(p.age * 9 + p.spin);
    mote(p.x, p.y, p.size * (1.15 - 0.45 * t2), p.color, fade * flicker, p.star);
  }

  flyers = flyers.filter(f => (f.age += ageDt) < f.life);
  for (const f of flyers) {
    if (f.age < 0) continue;
    const k = f.age / f.life;
    const e = k * k * (3 - 2 * k);
    const r = f.rad * Math.sin(Math.PI * k) * (1 - k * 0.4);
    const a = f.phase + f.turn * TAU * e;
    mote(f.sx * (1 - e) + f.tx * e + Math.cos(a) * r, f.sy * (1 - e) + f.ty * e + Math.sin(a) * r * 0.7, f.size * (1.2 - 0.45 * k), f.color, Math.min(1, k * 6) * (k > 0.9 ? (1 - k) * 10 : 1) * (0.8 + 0.2 * Math.sin(f.age * 9 + f.phase)), f.star);
  }

  fxHooks = fxHooks.filter(hook => {
    try { return hook(dt) !== false; }
    catch (err) {
      console.warn('Effect interrupted', err);
      session.onRecoverChargeFx?.();
      return false;
    }
  });
  fxCtx.globalAlpha = 1;
  if (particles.length || rings.length || bubbles.length || bands.length || flyers.length || fxHooks.length) {
    fxRaf = requestAnimationFrame(fxLoop);
  } else {
    fxRunning = false;
    clearFxSurface();
    fx.hidden = true;
  }
}
