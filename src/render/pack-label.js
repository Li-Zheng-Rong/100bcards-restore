// Procedural 2D Earth map, 2D globe renderer, pack label painting, and thumbnail/label caches.

import { packCards, packKind, packTiers } from '../core/packs.js';
import { randomFor } from '../core/prng.js';
import { EARTH_LAND, ERA_ART, FAMOUS_REGION_EMBLEMS, FOILS, JEWEL_PACKS, NATION_ICONS, PACK_ART, PACK_CHIPS, PACK_SKIES, SYMBOL_PACKS } from '../data/pack-art.js';
import { tr } from '../i18n/index.js';
import { isDialogOpen, session } from '../state/session.js';
import { TAU, cacheGet, cachePut, mobileRender, rgba, shade, spacedText } from './canvas-utils.js';

let earthCanvas = null;
export function paintEarth() {
  if (earthCanvas) return earthCanvas;
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  const X = lon => ((lon + 180) / 360) * 1024;
  const Y = lat => ((90 - lat) / 180) * 512;
  const rng = randomFor(4543, 0xea27);

  let g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#0c3f8f');
  g.addColorStop(0.3, '#0f58b8');
  g.addColorStop(0.5, '#1668c9');
  g.addColorStop(0.7, '#0f58b8');
  g.addColorStop(1, '#0c3f8f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  const land = () => {
    ctx.beginPath();
    for (const poly of EARTH_LAND) {
      poly.forEach(([lon, lat], i) => (i ? ctx.lineTo(X(lon), Y(lat)) : ctx.moveTo(X(lon), Y(lat))));
      ctx.closePath();
    }
    ctx.rect(0, Y(-70), 1024, 60);
  };
  ctx.save();
  ctx.shadowColor = '#4fb3f0';
  ctx.shadowBlur = 9;
  ctx.fillStyle = '#2f8fd8';
  land();
  ctx.fill();
  ctx.restore();

  ctx.save();
  land();
  ctx.clip();
  g = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [lat, color] of [
    [90, '#f4f8fb'], [74, '#e3ecec'], [66, '#7f9a78'], [56, '#3f7d46'], [42, '#5f9650'],
    [33, '#a9a866'], [25, '#d1b77b'], [17, '#b3a862'], [10, '#4f9648'], [0, '#2a7a3c'],
    [-12, '#4f9648'], [-22, '#b9a765'], [-30, '#c5ad72'], [-38, '#5c9450'], [-55, '#6f8f6a'],
    [-66, '#e9f0f2'], [-90, '#ffffff'],
  ]) {
    g.addColorStop((90 - lat) / 180, color);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = rng() < 0.5 ? 'rgba(20,60,25,.16)' : 'rgba(240,230,170,.12)';
    ctx.beginPath();
    ctx.ellipse(rng() * 1024, rng() * 512, 1 + rng() * 5, 1 + rng() * 3, rng() * 3, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = '#f6fafc';
  ctx.fillRect(0, 0, 1024, Y(82));
  const clouds = document.createElement('canvas');
  clouds.width = 1024;
  clouds.height = 512;
  const cctx = clouds.getContext('2d');
  for (let i = 0; i < 150; i++) {
    const lat = (rng() * 2 - 1) * 72;
    const x = rng() * 1024;
    const w = 14 + rng() * 46;
    const h = 2 + rng() * 7;
    cctx.fillStyle = `rgba(255,255,255,${0.16 + rng() * 0.42})`;
    for (const dx of [-1024, 0, 1024]) {
      cctx.beginPath();
      cctx.ellipse(x + dx, Y(lat), w, h, (rng() - 0.5) * 0.5, 0, TAU);
      cctx.fill();
    }
  }
  ctx.save();
  ctx.filter = 'blur(3px)';
  ctx.drawImage(clouds, 0, 0);
  ctx.restore();
  return (earthCanvas = c);
}

let earthPixels = null;
let globeScratch = null;
export function drawGlobe2D(ctx, cx, cy, R, spin = 1.9) {
  if (!earthPixels) earthPixels = paintEarth().getContext('2d').getImageData(0, 0, 1024, 512).data;
  const src = earthPixels;
  const size = Math.ceil(R * 2);
  if (!globeScratch) globeScratch = document.createElement('canvas');
  if (globeScratch.width !== size || globeScratch.height !== size) {
    globeScratch.width = globeScratch.height = size;
  }
  const tctx = globeScratch.getContext('2d');
  const img = tctx.createImageData(size, size);
  const data = img.data;
  const invR = 1 / R;
  const ct = Math.cos(0.41), st = Math.sin(0.41);
  const ca = Math.cos(spin), sa = Math.sin(spin);
  for (let py = 0; py < size; py++) {
    const y = -(py + 0.5 - R) * invR;
    const yy = y * y;
    if (yy > 1) continue;
    for (let px = 0; px < size; px++) {
      const x = (px + 0.5 - R) * invR;
      const r2 = x * x + yy;
      if (r2 > 1) continue;
      const z = Math.sqrt(1 - r2);
      const tx = x * ct - y * st;
      const ty = x * st + y * ct;
      const qx = tx * ca + z * sa;
      const qz = -tx * sa + z * ca;
      const u = (((Math.atan2(qx, qz) / TAU + 0.5) * 1024) | 0) & 1023;
      const v = Math.min(511, ((0.5 - Math.asin(ty) / Math.PI) * 512) | 0);
      const k = (v * 1024 + u) * 4;
      const o = (py * size + px) * 4;
      const day = 0.3 + 0.85 * Math.max(0, Math.min(1, (-x * 0.5 + y * 0.62 + z * 0.6 + 0.25) / 0.8));
      const rim = Math.pow(1 - z, 2.4) * 0.7;
      const dr = day * (1 - rim);
      data[o] = Math.min(255, src[k] * dr + 128 * rim);
      data[o + 1] = Math.min(255, src[k + 1] * dr + 190 * rim);
      data[o + 2] = Math.min(255, src[k + 2] * dr + 255 * rim);
      data[o + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * R);
    }
  }
  tctx.putImageData(img, 0, 0);
  ctx.drawImage(globeScratch, cx - R, cy - R);
}

export function paintSpace(ctx, w, h, seed, kind = 'base') {
  const u = w / 104;
  const r = randomFor(seed, 0x57a2c3);
  const [base, neb] = PACK_SKIES[kind] ?? PACK_SKIES.base;
  const g = ctx.createLinearGradient(0, 0, w * 0.6, h);
  g.addColorStop(0, base[0]);
  g.addColorStop(0.5, base[1]);
  g.addColorStop(1, base[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (const [x, y, rad, c, a] of [
    [0.18, 0.22, 0.6, neb[0], 0.45],
    [0.88, 0.72, 0.62, neb[1], 0.38],
    [0.62, 0.12, 0.42, neb[2], 0.24],
    [0.22, 0.88, 0.5, neb[3], 0.32],
    [0.8, 0.35, 0.3, neb[4], 0.14],
  ]) {
    const n = ctx.createRadialGradient(x * w, y * h, 0, x * w, y * h, rad * w);
    n.addColorStop(0, rgba(c, a));
    n.addColorStop(1, rgba(c, 0));
    ctx.fillStyle = n;
    ctx.fillRect(0, 0, w, h);
  }
  const count = Math.round((w / u) * (h / u) * 0.034);
  for (let i = 0; i < count; i++) {
    const big = r() > 0.92;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.75})`;
    ctx.beginPath();
    ctx.arc(r() * w, r() * h, (big ? 0.32 + r() * 0.3 : 0.1 + r() * 0.2) * u, 0, TAU);
    ctx.fill();
  }
  for (let i = 0; i < 7; i++) {
    const x = r() * w;
    const y = r() * h;
    const k = (0.7 + r() * 1.3) * u;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, k * 3);
    glow.addColorStop(0, 'rgba(200,215,255,.5)');
    glow.addColorStop(1, 'rgba(200,215,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(x - k * 3, y - k * 3, k * 6, k * 6);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(x, y - k * 2);
    ctx.quadraticCurveTo(x, y, x + k * 2, y);
    ctx.quadraticCurveTo(x, y, x, y + k * 2);
    ctx.quadraticCurveTo(x, y, x - k * 2, y);
    ctx.quadraticCurveTo(x, y, x, y - k * 2);
    ctx.fill();
  }
}

function paintTierRow(ctx, cx, y, keys, scale = 1) {
  ctx.font = `750 ${3.3 * scale}px Archive,sans-serif`;
  const pad = 1.3 * scale;
  const gap = 1.4 * scale;
  const h = 4.8 * scale;
  const widths = keys.map(k => ctx.measureText(k).width + pad * 2);
  let x = cx - (widths.reduce((a, b) => a + b, 0) + gap * (keys.length - 1)) / 2;
  keys.forEach((k, i) => {
    const [a, b, ink] = PACK_CHIPS[k];
    const w = widths[i];
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    if (k === 'UR') {
      ['#ff3d7f', '#ff9f0a', '#f5c400', '#18c98f', '#2f9bff', '#a855f7'].forEach((c, j, arr) => g.addColorStop(j / (arr.length - 1), c));
    } else {
      g.addColorStop(0, a);
      g.addColorStop(0.5, b);
      g.addColorStop(1, a);
    }
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.roundRect(x, y - h / 2, w, h, 1);
    ctx.fill();
    ctx.fillStyle = ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(k, x + w / 2, y + 0.2);
    x += w + gap;
  });
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function paintPattern(ctx, w, h, kind) {
  if (kind === 'past') {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#16324f');
    g.addColorStop(0.55, '#1d4b5e');
    g.addColorStop(1, '#0c1c30');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const R = 8;
    ctx.lineWidth = 0.32;
    for (let row = 0, y = -R; y < h + R; row++, y += R * 0.5) {
      for (let x = (row % 2 ? R : 0) - R; x < w + R; x += R * 2) {
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = `rgba(150,230,235,${0.16 - k * 0.035})`;
          ctx.beginPath();
          ctx.arc(x, y, R - k * 2.4, Math.PI, TAU);
          ctx.stroke();
        }
      }
    }
    const fog = ctx.createRadialGradient(52, 64, 4, 52, 64, 48);
    fog.addColorStop(0, 'rgba(190,240,250,.32)');
    fog.addColorStop(1, 'rgba(190,240,250,0)');
    ctx.fillStyle = fog;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const g = ctx.createLinearGradient(0, 0, w * 0.5, h);
  g.addColorStop(0, '#7a1f3d');
  g.addColorStop(0.5, '#9c2a48');
  g.addColorStop(1, '#4a0f24');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const S = 9;
  ctx.strokeStyle = 'rgba(255,205,215,.13)';
  ctx.lineWidth = 0.3;
  for (let x = -h; x < w + h; x += S) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + h, h);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 0; y < h + S; y += S) {
    for (let x = (y / S) % 2 ? S / 2 : 0; x < w + S; x += S) {
      ctx.fillStyle = 'rgba(255,215,190,.22)';
      for (let a = 0; a < 4; a++) {
        ctx.beginPath();
        ctx.ellipse(x + Math.cos((a * Math.PI) / 2) * 1.1, y + Math.sin((a * Math.PI) / 2) * 1.1, 0.9, 0.55, (a * Math.PI) / 2, 0, TAU);
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,230,160,.5)';
      ctx.beginPath();
      ctx.arc(x, y, 0.35, 0, TAU);
      ctx.fill();
    }
  }
  const glow = ctx.createRadialGradient(52, 64, 4, 52, 64, 46);
  glow.addColorStop(0, 'rgba(255,200,170,.3)');
  glow.addColorStop(1, 'rgba(255,200,170,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
}

function paintSymbol(ctx, kind) {
  const cx = 52;
  const cy = 64.6;
  if (kind === 'past') {
    ctx.strokeStyle = 'rgba(210,245,250,.85)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 23, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 0.25;
    ctx.beginPath();
    ctx.arc(cx, cy, 20.6, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const big = i % 3 === 0;
      ctx.fillStyle = big ? '#ffe7a6' : 'rgba(210,245,250,.8)';
      ctx.beginPath();
      ctx.arc(cx + Math.sin(a) * 21.8, cy - Math.cos(a) * 21.8, big ? 0.85 : 0.45, 0, TAU);
      ctx.fill();
    }
    const gold = ctx.createLinearGradient(cx - 8, 0, cx + 8, 0);
    gold.addColorStop(0, '#c8913a');
    gold.addColorStop(0.5, '#ffe7a6');
    gold.addColorStop(1, '#b07a2a');
    ctx.fillStyle = gold;
    ctx.fillRect(cx - 9, cy - 15.5, 18, 2);
    ctx.fillRect(cx - 9, cy + 13.5, 18, 2);
    ctx.fillStyle = 'rgba(200,240,250,.22)';
    ctx.strokeStyle = 'rgba(225,250,255,.9)';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(cx - 7, cy - 13.5);
    ctx.bezierCurveTo(cx - 7, cy - 4, cx - 1.2, cy - 2, cx - 1, cy);
    ctx.bezierCurveTo(cx - 1.2, cy + 2, cx - 7, cy + 4, cx - 7, cy + 13.5);
    ctx.lineTo(cx + 7, cy + 13.5);
    ctx.bezierCurveTo(cx + 7, cy + 4, cx + 1.2, cy + 2, cx + 1, cy);
    ctx.bezierCurveTo(cx + 1.2, cy - 2, cx + 7, cy - 4, cx + 7, cy - 13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const sand = ctx.createLinearGradient(0, cy - 10, 0, cy + 13);
    sand.addColorStop(0, '#ffd27a');
    sand.addColorStop(1, '#e8a040');
    ctx.fillStyle = sand;
    ctx.beginPath();
    ctx.moveTo(cx - 5.2, cy - 7.5);
    ctx.quadraticCurveTo(cx, cy - 6, cx + 5.2, cy - 7.5);
    ctx.bezierCurveTo(cx + 4, cy - 3.5, cx + 1, cy - 1.6, cx, cy);
    ctx.bezierCurveTo(cx - 1, cy - 1.6, cx - 4, cy - 3.5, cx - 5.2, cy - 7.5);
    ctx.fill();
    ctx.fillRect(cx - 0.25, cy, 0.5, 9.5);
    ctx.beginPath();
    ctx.moveTo(cx - 6.6, cy + 13.4);
    ctx.quadraticCurveTo(cx, cy + 6.5, cx + 6.6, cy + 13.4);
    ctx.fill();
    for (const [x, y, s] of [[cx - 15, cy - 24, 1], [cx + 17, cy - 19, 0.7], [cx + 21, cy + 18, 0.9], [cx - 20, cy + 15, 0.6]]) {
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath();
      ctx.moveTo(x, y - s * 2);
      ctx.quadraticCurveTo(x, y, x + s * 2, y);
      ctx.quadraticCurveTo(x, y, x, y + s * 2);
      ctx.quadraticCurveTo(x, y, x - s * 2, y);
      ctx.quadraticCurveTo(x, y, x, y - s * 2);
      ctx.fill();
    }
    return;
  }
  const drawBand = (x, c1, c2) => {
    const g = ctx.createLinearGradient(x - 11, cy - 11, x + 11, cy + 11);
    g.addColorStop(0, c1);
    g.addColorStop(0.5, '#fff4c8');
    g.addColorStop(1, c2);
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(x, cy, 10.5, 0, TAU);
    ctx.stroke();
  };
  drawBand(cx - 6.5, '#e0a43a', '#a8661c');
  drawBand(cx + 6.5, '#f0b84a', '#b87422');
  {
    const g = ctx.createLinearGradient(cx - 17, cy - 11, cx + 4, cy + 11);
    g.addColorStop(0, '#e0a43a');
    g.addColorStop(0.5, '#fff4c8');
    g.addColorStop(1, '#a8661c');
    ctx.strokeStyle = g;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx - 6.5, cy, 10.5, -0.65, 0.05);
    ctx.stroke();
  }
  ctx.strokeStyle = '#ff3a4a';
  ctx.lineWidth = 0.75;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy + 20);
  ctx.bezierCurveTo(cx - 24, cy + 4, cx - 14, cy + 24, cx - 6.5, cy + 10.5);
  ctx.bezierCurveTo(cx, cy - 2, cx + 2, cy + 18, cx + 6.5, cy + 10.5);
  ctx.bezierCurveTo(cx + 14, cy - 4, cx + 22, cy + 22, cx + 30, cy + 14);
  ctx.stroke();
  ctx.lineCap = 'butt';
  for (const [x, y, s] of [[cx - 20, cy - 20, 1], [cx + 20, cy - 17, 0.8], [cx + 2, cy - 24, 0.6]]) {
    ctx.fillStyle = '#ffe2ea';
    ctx.beginPath();
    ctx.moveTo(x, y - s * 2);
    ctx.quadraticCurveTo(x, y, x + s * 2, y);
    ctx.quadraticCurveTo(x, y, x, y + s * 2);
    ctx.quadraticCurveTo(x, y, x - s * 2, y);
    ctx.quadraticCurveTo(x, y, x, y - s * 2);
    ctx.fill();
  }
}

function packLook(key) {
  const name = String(key).split(':')[0];
  const kind = packKind(key);
  const base = name !== 'superRare' && name.endsWith('Rare') ? name.slice(0, -4) : name;
  const familyName = kind.famous ? 'famous' : SYMBOL_PACKS.has(name) ? 'symbol' : PACK_ART[base] ? 'nation' : ERA_ART[base] ? 'era' : JEWEL_PACKS.has(name) ? 'jewel' : 'globe';
  const foil = kind.famous ? kind.shelf : name === 'gold' ? 'gold' : name === 'superRare' || name === 'mega' ? 'purple' : kind.shelf === 'blue' ? 'blue' : null;
  return { name, base, kind, family: familyName, foil };
}

export const packSpin = key => {
  const look = packLook(key);
  return look.family === 'symbol' ? -999 : look.family !== 'globe' ? -2000 : look.kind.lon === null ? -99 : (look.kind.lon * Math.PI) / 180;
};

function paintFoil(ctx, w, h, tone, seed) {
  const [stops] = FOILS[tone];
  const r = randomFor(seed, 0x51f0);
  const g = ctx.createLinearGradient(0, 0, w, h);
  stops.forEach((c, i) => g.addColorStop(i / (stops.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const hues = ['#ff7ad0', '#7ad8ff', '#fff3a0', '#9dffd0', '#c9a0ff'];
  ctx.save();
  ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 14; i++) {
    const x = -h + (i * (w + h)) / 13;
    const bw = 3 + r() * 7;
    ctx.fillStyle = rgba(hues[i % hues.length], 0.5);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + bw, 0);
    ctx.lineTo(x + bw + h * 0.6, h);
    ctx.lineTo(x + h * 0.6, h);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  for (let i = 0; i < 5; i++) {
    const x = -h * 0.4 + (i * (w + h)) / 4;
    const s = ctx.createLinearGradient(x, 0, x + 16, 0);
    s.addColorStop(0, 'rgba(255,255,255,0)');
    s.addColorStop(0.5, 'rgba(255,255,255,.32)');
    s.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.save();
    ctx.transform(1, 0, 0.6, 1, 0, 0);
    ctx.fillStyle = s;
    ctx.fillRect(x - h * 0.3, 0, 16, h);
    ctx.restore();
  }
  for (let i = 0; i < 26; i++) {
    const x = r() * w;
    const y = r() * h;
    const k = 0.5 + r() * 1.1;
    ctx.fillStyle = 'rgba(255,255,255,.95)';
    ctx.beginPath();
    ctx.moveTo(x, y - k * 2);
    ctx.quadraticCurveTo(x, y, x + k * 2, y);
    ctx.quadraticCurveTo(x, y, x, y + k * 2);
    ctx.quadraticCurveTo(x, y, x - k * 2, y);
    ctx.quadraticCurveTo(x, y, x, y - k * 2);
    ctx.fill();
  }
}

function paintGround(ctx, w, h, c1, c2) {
  const g = ctx.createLinearGradient(0, 0, w * 0.3, h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const v = ctx.createRadialGradient(w / 2, h * 0.42, 10, w / 2, h * 0.42, h * 0.7);
  v.addColorStop(0, 'rgba(255,255,255,.14)');
  v.addColorStop(1, 'rgba(0,0,0,.22)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, w, h);
}

function paintNation(ctx, look) {
  const [ground, c, , a] = PACK_ART[look.base];
  const cx = 52;
  const cy = look.foil ? 68 : 62;
  const T = {
    poly(p) { ctx.beginPath(); p.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.closePath(); ctx.fill(); },
    dot(px, py, r) { ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fill(); },
    star(px, py, r) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = (i * Math.PI) / 5 - Math.PI / 2, k = i % 2 ? r * 0.42 : r; ctx.lineTo(px + Math.cos(q) * k, py + Math.sin(q) * k); } ctx.closePath(); ctx.fill(); },
    crescent(px, py, R, dx, dy, r) { ctx.save(); ctx.beginPath(); ctx.rect(-60, -60, 120, 120); ctx.arc(px + dx, py + dy, r, 0, TAU, true); ctx.clip('evenodd'); T.dot(px, py, R); ctx.restore(); },
    onion(px, py, r) { ctx.beginPath(); ctx.moveTo(px, py - 2.3 * r); ctx.bezierCurveTo(px + 0.3 * r, py - 1.3 * r, px + 1.45 * r, py - 0.8 * r, px + 0.8 * r, py + 0.4 * r); ctx.lineTo(px - 0.8 * r, py + 0.4 * r); ctx.bezierCurveTo(px - 1.45 * r, py - 0.8 * r, px - 0.3 * r, py - 1.3 * r, px, py - 2.3 * r); ctx.fill(); },
  };
  if (look.foil) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,30,.45)';
    ctx.shadowBlur = 6;
    ctx.shadowOffsetY = 2;
    const g = ctx.createRadialGradient(cx - 8, cy - 10, 3, cx, cy, 33);
    g.addColorStop(0, shade(ground, 0.14));
    g.addColorStop(1, shade(ground, -0.22));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 31, 0, TAU);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 31, 0, TAU);
    ctx.stroke();
  } else {
    const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 44);
    glow.addColorStop(0, 'rgba(255,255,255,.2)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 14, 104, 100);
  }
  ctx.save();
  ctx.translate(cx, cy);
  const k = look.foil ? 0.74 : 1.06;
  ctx.scale(k, k);
  if (!look.foil) { ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1.5; }
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineJoin = 'round';
  NATION_ICONS[look.base](ctx, c, a, T);
  ctx.restore();
}

function paintEraIcon(ctx, era, c) {
  const cx = 52;
  const cy = 62;
  ctx.fillStyle = c;
  ctx.strokeStyle = c;
  ctx.lineWidth = 2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
  glow.addColorStop(0, rgba(c, 0.3));
  glow.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 18, 104, 90);
  ctx.fillStyle = c;
  if (era === 'ancient') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.bezierCurveTo(cx + 8, cy - 18, cx + 20, cy - 10, cx + 16, cy + 6);
    ctx.bezierCurveTo(cx + 14, cy + 17, cx - 14, cy + 17, cx - 16, cy + 6);
    ctx.bezierCurveTo(cx - 19, cy - 4, cx - 9, cy - 8, cx - 8, cy - 18);
    ctx.bezierCurveTo(cx - 4, cy - 14, cx - 2, cy - 22, cx, cy - 30);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 10);
    ctx.bezierCurveTo(cx + 9, cy - 2, cx + 8, cy + 12, cx, cy + 12);
    ctx.bezierCurveTo(cx - 8, cy + 12, cx - 7, cy + 2, cx, cy - 10);
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 16);
    ctx.lineTo(cx + 24, cy + 28);
    ctx.moveTo(cx + 24, cy + 16);
    ctx.lineTo(cx - 24, cy + 28);
    ctx.stroke();
  } else if (era === 'antiquity') {
    ctx.beginPath();
    ctx.moveTo(cx, cy - 30);
    ctx.lineTo(cx + 30, cy - 12);
    ctx.lineTo(cx - 30, cy - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 28, cy - 9, 56, 4);
    for (let i = 0; i < 5; i++) ctx.fillRect(cx - 25 + i * 11.5, cy - 3, 5, 24);
    ctx.fillRect(cx - 29, cy + 22, 58, 4);
    ctx.fillRect(cx - 33, cy + 27, 66, 4);
  } else if (era === 'medieval') {
    const tower = (x, w, top) => {
      ctx.fillRect(x, top + 5, w, cy + 30 - top - 5);
      for (let i = 0; i < 3; i++) ctx.fillRect(x + (i * (w - 4)) / 2, top, 4, 6);
    };
    tower(cx - 30, 16, cy - 26);
    tower(cx + 14, 16, cy - 26);
    tower(cx - 14, 28, cy - 8);
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy + 30);
    ctx.lineTo(cx - 6, cy + 16);
    ctx.arc(cx, cy + 16, 6, Math.PI, 0);
    ctx.lineTo(cx + 6, cy + 30);
    ctx.fill();
    ctx.fillRect(cx - 24, cy - 12, 4, 8);
    ctx.fillRect(cx + 20, cy - 12, 4, 8);
  } else if (era === 'earlymodern') {
    ctx.beginPath();
    ctx.moveTo(cx - 30, cy + 12);
    ctx.lineTo(cx + 32, cy + 12);
    ctx.quadraticCurveTo(cx + 24, cy + 28, cx + 10, cy + 28);
    ctx.lineTo(cx - 16, cy + 28);
    ctx.quadraticCurveTo(cx - 26, cy + 26, cx - 30, cy + 12);
    ctx.fill();
    ctx.fillRect(cx - 1.5, cy - 32, 3, 44);
    ctx.beginPath();
    ctx.moveTo(cx + 4, cy - 30);
    ctx.quadraticCurveTo(cx + 30, cy - 12, cx + 26, cy + 7);
    ctx.lineTo(cx + 4, cy + 7);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 4, cy - 22);
    ctx.quadraticCurveTo(cx - 24, cy - 8, cx - 22, cy + 7);
    ctx.lineTo(cx - 4, cy + 7);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      ctx.moveTo(cx - 36 + i * 24, cy + 34);
      ctx.quadraticCurveTo(cx - 30 + i * 24, cy + 30, cx - 24 + i * 24, cy + 34);
    }
    ctx.stroke();
  } else {
    const b = [[cx - 32, cy - 2, 12], [cx - 18, cy - 22, 13], [cx - 3, cy - 10, 11], [cx + 10, cy - 30, 12], [cx + 24, cy + 2, 10]];
    for (const [x, top, w] of b) ctx.fillRect(x, top, w, cy + 30 - top);
    ctx.fillRect(cx + 15.2, cy - 38, 1.6, 9);
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    for (const [x, top, w] of b) {
      for (let y = top + 4; y < cy + 26; y += 6) {
        for (let k = 0; k < 2; k++) ctx.fillRect(x + 2.2 + k * (w - 6.4), y, 2, 3);
      }
    }
  }
}

function paintJewel(ctx, name) {
  const cx = 52;
  const cy = 62;
  const dark = name === 'gold' ? '#3a2206' : '#1e0b45';
  const rim = name === 'gold' ? '#ffe9a0' : '#e9d2ff';
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.45)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 2;
  const d = ctx.createRadialGradient(cx - 8, cy - 10, 2, cx, cy, 30);
  d.addColorStop(0, shade(dark, 0.25));
  d.addColorStop(1, dark);
  ctx.fillStyle = d;
  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 29, 0, TAU);
  ctx.stroke();
  ctx.lineWidth = 0.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 25.6, 0, TAU);
  ctx.stroke();
  if (name === 'gold') {
    const g = ctx.createLinearGradient(0, cy - 18, 0, cy + 16);
    g.addColorStop(0, '#fff3b8');
    g.addColorStop(0.5, '#f5c64e');
    g.addColorStop(1, '#c9891a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx - 19, cy + 10);
    ctx.lineTo(cx - 21, cy - 10);
    ctx.lineTo(cx - 10, cy);
    ctx.lineTo(cx, cy - 17);
    ctx.lineTo(cx + 10, cy);
    ctx.lineTo(cx + 21, cy - 10);
    ctx.lineTo(cx + 19, cy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(cx - 19, cy + 12, 38, 4.5);
    for (const [x, y] of [[cx - 21, cy - 11], [cx, cy - 18], [cx + 21, cy - 11]]) {
      ctx.beginPath();
      ctx.arc(x, y, 2.6, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#d7263d';
    ctx.beginPath();
    ctx.arc(cx, cy + 3, 2.6, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2f7bff';
    for (const x of [cx - 10, cx + 10]) {
      ctx.beginPath();
      ctx.arc(x, cy + 5, 1.8, 0, TAU);
      ctx.fill();
    }
  } else if (name === 'superRare') {
    const P = [[cx - 10, cy - 16], [cx + 10, cy - 16], [cx + 20, cy - 5], [cx, cy + 20], [cx - 20, cy - 5]];
    const F = [
      ['#ffffff', '#d9b8ff', [0, 1, 5]],
      ['#c79bff', '#8a4df0', [1, 2, 5]],
      ['#9a5cf5', '#5a22c0', [2, 3, 5]],
      ['#b98cff', '#6a30d0', [3, 4, 5]],
      ['#f1e2ff', '#b98cff', [4, 0, 5]],
    ];
    const Q = [...P, [cx, cy - 5]];
    for (const [a, b, idx] of F) {
      const g = ctx.createLinearGradient(cx - 20, cy - 16, cx + 20, cy + 20);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      ctx.fillStyle = g;
      ctx.beginPath();
      idx.forEach((i, k) => (k ? ctx.lineTo(...Q[i]) : ctx.moveTo(...Q[i])));
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    P.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.closePath();
    ctx.stroke();
  } else {
    for (const [a, c] of [[-0.42, '#8a55e0'], [-0.14, '#b888f8'], [0.14, '#d9b8ff'], [0.42, '#f7e8ff']]) {
      ctx.save();
      ctx.translate(cx, cy + 16);
      ctx.rotate(a);
      ctx.fillStyle = c;
      ctx.strokeStyle = '#2a0d5e';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.roundRect(-7, -33, 14, 20, 1.6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
    ctx.font = '750 17px Archive,sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#1e0b45';
    ctx.strokeText('×10', cx, cy + 10);
    ctx.fillStyle = '#ffe9a0';
    ctx.fillText('×10', cx, cy + 10);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }
}

function paintFamousEmblem(ctx, kind) {
  const gold = kind.shelf === 'gold';
  const rim = gold ? '#fff0b1' : '#ebd7ff';
  const ink = gold ? '#4a2c05' : '#2a0d5e';
  ctx.save();
  ctx.translate(52, 63);
  const field = ctx.createRadialGradient(-8, -11, 3, 0, 0, 30);
  field.addColorStop(0, gold ? '#9b5815' : '#6938a3');
  field.addColorStop(1, ink);
  ctx.fillStyle = field;
  ctx.strokeStyle = rim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 29, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.arc(0, 0, 25.8, 0, TAU);
  ctx.stroke();
  const relief = ctx.createLinearGradient(-12, -19, 13, 20);
  relief.addColorStop(0, '#ffffff');
  relief.addColorStop(0.44, rim);
  relief.addColorStop(1, gold ? '#cd8c35' : '#a171e8');
  ctx.fillStyle = relief;
  ctx.beginPath();
  ctx.moveTo(-16, 18);
  ctx.quadraticCurveTo(-14, 12, -6, 9);
  ctx.lineTo(-5, 3);
  ctx.bezierCurveTo(-12, 0, -13, -12, -7, -17);
  ctx.bezierCurveTo(-2, -22, 7, -19, 9, -13);
  ctx.lineTo(10, -7);
  ctx.lineTo(14, -3);
  ctx.lineTo(11, -1);
  ctx.lineTo(10, 3);
  ctx.quadraticCurveTo(9, 5, 5, 4);
  ctx.lineTo(5, 10);
  ctx.quadraticCurveTo(14, 12, 17, 18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.arc(7, -8, 1, 0, TAU);
  ctx.fill();
  ctx.fillStyle = rim;
  if (kind.region) {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(22, 16, 12.5, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.translate(22, 16);
    ctx.scale(0.82, 0.82);
    ctx.fillStyle = rim;
    ctx.fill(new Path2D(FAMOUS_REGION_EMBLEMS[kind.region]));
  } else if (gold) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      for (let i = 0; i < 5; i++) {
        const angle = 0.55 + i * 0.25;
        ctx.beginPath();
        ctx.ellipse(22 * Math.sin(angle), 22 * Math.cos(angle), 1.15, 3.25, angle - 0.6, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  } else {
    for (const x of [-19, 19]) {
      ctx.beginPath();
      ctx.moveTo(x, -9);
      ctx.lineTo(x + 3, -5);
      ctx.lineTo(x, -1);
      ctx.lineTo(x - 3, -5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function paintFamousTitle(ctx, title, ink, back) {
  const words = title.split(/\s+/);
  const lines = [title];
  let size = 8.5;
  ctx.font = `750 ${size}px Archive,sans-serif`;
  if (ctx.measureText(title).width > 84 && words.length > 1) {
    let best = Infinity;
    for (let split = 1; split < words.length; split++) {
      const first = words.slice(0, split).join(' ');
      const second = words.slice(split).join(' ');
      const width = Math.max(ctx.measureText(first).width, ctx.measureText(second).width);
      if (width < best) { best = width; lines.splice(0, lines.length, first, second); }
    }
  }
  const width = Math.max(...lines.map(line => ctx.measureText(line).width));
  if (width > 84) { size *= 84 / width; ctx.font = `750 ${size}px Archive,sans-serif`; }
  const center = back ? 77 : 106;
  if (!back) {
    const w = Math.min(width, 84) + 10;
    ctx.fillStyle = rgba(ink, 0.93);
    ctx.strokeStyle = '#ffffffbf';
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.roundRect(52 - w / 2, 96, w, 21, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = back ? ink : '#ffffff';
  lines.forEach((line, i) => ctx.fillText(line, 52, center + (i - (lines.length - 1) / 2) * 10));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

function paintLabel(canvas, back, flatGlobe, packKey) {
  const ctx = canvas.getContext('2d');
  const s = canvas.width / 104;
  const look = packLook(packKey);
  const { name: kindName, kind, family: familyName, foil } = look;
  ctx.setTransform(s, 0, 0, s, 0, 0);
  if (foil) paintFoil(ctx, 104, 150, foil, back ? 11 : 7);
  else if (familyName === 'symbol') paintPattern(ctx, 104, 150, kindName);
  else if (familyName === 'nation') paintGround(ctx, 104, 150, PACK_ART[look.base][0], shade(PACK_ART[look.base][0], -0.32));
  else if (familyName === 'era') paintGround(ctx, 104, 150, ERA_ART[look.base][0], ERA_ART[look.base][1]);
  else paintSpace(ctx, 104, 150, back ? 11 : 7, kind.sky ?? kindName);

  const edge = foil ? rgba(FOILS[foil][1], 0.62) : 'rgba(4,5,24,.4)';
  const line = foil ? 'rgba(255,255,255,.9)' : 'rgba(225,232,255,.7)';
  for (const y of [0, 137]) { ctx.fillStyle = edge; ctx.fillRect(0, y, 104, 13); }
  ctx.fillStyle = line;
  ctx.fillRect(0, 13, 104, 0.35);
  ctx.fillRect(0, 136.65, 104, 0.35);
  ctx.textBaseline = 'alphabetic';
  if (foil) {
    ctx.strokeStyle = 'rgba(255,255,255,.85)';
    ctx.lineWidth = 0.9;
    ctx.strokeRect(4.5, 17.5, 95, 115);
    ctx.strokeStyle = rgba(FOILS[foil][1], 0.5);
    ctx.lineWidth = 0.35;
    ctx.strokeRect(6.3, 19.3, 91.4, 111.4);
  }
  if (back) {
    ctx.strokeStyle = line;
    ctx.lineWidth = 0.35;
    if (!foil) ctx.strokeRect(8, 24, 88, 104);
    if (kind.famous) paintFamousTitle(ctx, tr(kind.name), FOILS[foil][1], true);
    else { ctx.fillStyle = foil ? FOILS[foil][1] : '#ffffff'; ctx.font = '750 7px Archive,sans-serif'; spacedText(ctx, tr(kind.name), 52, 78, 2); }
    return;
  }
  if (familyName === 'symbol') paintSymbol(ctx, kindName);
  else if (familyName === 'nation') paintNation(ctx, look);
  else if (familyName === 'era') paintEraIcon(ctx, look.base, ERA_ART[look.base][2]);
  else if (familyName === 'jewel') paintJewel(ctx, kindName);
  else if (familyName === 'famous') paintFamousEmblem(ctx, kind);
  else {
    const g = ctx.createRadialGradient(52, 64.6, 22, 52, 64.6, 32);
    g.addColorStop(0, 'rgba(120,190,255,.6)');
    g.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 20, 104, 100);
    if (foil) {
      ctx.fillStyle = '#0a1638';
      ctx.beginPath();
      ctx.arc(52, 64.6, 26.5, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  if (flatGlobe && familyName === 'globe') {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawGlobe2D(ctx, 52 * s, 64.6 * s, 23.9 * s, kind.lon === null ? 1.9 : (kind.lon * Math.PI) / 180);
    ctx.restore();
  }
  const title = tr(kind.name);
  const count = tr(packCards(packKey) + '张');
  if (kind.famous) {
    paintFamousTitle(ctx, title, FOILS[foil][1], false);
  } else {
    const n = [...title].length;
    let size = n <= 3 ? 12 : n === 4 ? 10.5 : n === 5 ? 9 : 7.6;
    let sp = n <= 3 ? 1.4 : 0.5;
    ctx.font = `750 ${size}px Archive,sans-serif`;
    let tw = ctx.measureText(title).width + (n - 1) * sp;
    while (tw > 86 && size > 5) {
      size *= 0.92;
      sp = 0;
      ctx.font = `750 ${size}px Archive,sans-serif`;
      tw = ctx.measureText(title).width;
    }
    ctx.fillStyle = foil ? rgba(FOILS[foil][1], 0.86) : 'rgba(6,6,26,.5)';
    ctx.beginPath();
    ctx.roundRect(52 - tw / 2 - 5, 100, tw + 10, 15, 3);
    ctx.fill();
    if (foil) { ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 0.4; ctx.stroke(); }
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    let x = 52 - tw / 2;
    for (const ch of title) {
      ctx.fillText(ch, x, 107.5 + size * 0.36);
      x += ctx.measureText(ch).width + sp;
    }
  }
  ctx.font = '750 7px Archive,sans-serif';
  const cw = ctx.measureText(count).width + 6;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(98 - cw, 17, cw, 10.5, 2.4);
  ctx.fill();
  ctx.fillStyle = foil ? FOILS[foil][1] : '#1a1830';
  ctx.fillText(count, 101 - cw, 25);
  paintTierRow(ctx, 52, 123.5, packTiers(packKey), kind.famous ? 1.65 : 1);
}

export function paintLabelSquare(square, back, key) {
  const label = document.createElement('canvas');
  label.width = Math.round(square.width * 0.8125);
  label.height = Math.round(square.width * 1.171875);
  paintLabel(label, back, false, key);
  square.getContext('2d').drawImage(label, 0, 0, square.width, square.height);
}

export const packLabels = new Map();
export const packThumbs = new Map();

export function packLabelPair(key, softwareGl = false) {
  let pair = cacheGet(packLabels, key);
  const sz = softwareGl ? 512 : 1024;
  if (!pair) {
    pair = [false, true].map(back => {
      const c = document.createElement('canvas');
      c.width = c.height = sz;
      paintLabelSquare(c, back, key);
      return c;
    });
    cachePut(packLabels, key, pair, mobileRender ? 4 : 6);
  }
  return pair;
}

export function packThumb(key) {
  if (!packThumbs.has(key)) {
    const c = document.createElement('canvas');
    c.width = 312;
    c.height = 450;
    paintLabel(c, false, true, key);
    cachePut(packThumbs, key, c.toDataURL(), mobileRender ? 18 : 36);
  }
  return packThumbs.get(key);
}

let labelWarmTimer = 0;
export function cancelLabelWarm() {
  clearTimeout(labelWarmTimer);
  labelWarmTimer = 0;
}

export function warmPackLabels(currentKey, keys, softwareGl = false, isInputBusy = () => false) {
  clearTimeout(labelWarmTimer);
  if (document.hidden) return;
  const warm = [currentKey, ...keys.filter(k => k !== currentKey)].slice(0, 4);
  const next = () => {
    if (document.hidden || session.screen !== 'home') return;
    if (session.opening || session.batchOpening || session.grip || session.swapping || session.chestBusy || isDialogOpen() || isInputBusy()) {
      labelWarmTimer = setTimeout(next, 300);
      return;
    }
    const key = warm.find(k => !packLabels.has(k));
    if (key) {
      packLabelPair(key, softwareGl);
      labelWarmTimer = setTimeout(next, 220);
    }
  };
  labelWarmTimer = setTimeout(next, 1000);
}
