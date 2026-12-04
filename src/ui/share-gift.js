// Card sharing (sealed code + 12x12 visual mark PNG) and daily gift redemption.

import { sfx } from '../audio/synth.js';
import { supportedPersonId } from '../core/historical.js';
import { ATTRIBUTES, RARITIES, identityOf, loadPerson, personKey } from '../core/population.js';
import { TOTAL } from '../core/prng.js';
import { isNamesakeCard, loadCollectedPerson, save, storeSave } from '../core/storage.js';
import { WISH_BY_ID, applyWish } from '../core/wishes.js';
import { PX_H, PX_W } from '../data/pixel-art.js';
import { tr } from '../i18n/index.js';
import { pxBuild, pxPaint } from '../render/portraits.js';
import { session } from '../state/session.js';
import { byId, dayKey } from '../utils/dom.js';
import { nameOf, renderPerson } from './card-view.js';
import { dialog, openDialog } from './dialog.js';
import { addCharge } from './level-bar.js';
import { counters } from './router.js';
import { trophyBump } from './trophies.js';

/* ---------- sharing: a card becomes a sealed code, and a picture that carries the same code ---------- */
const giftSeal = (() => {
  const mul = Math.imul;
  const rot = (x, r) => ((x << r) | (x >>> (32 - r))) >>> 0;
  const seed = [0x3c6ef372 ^ (PX_W * 0x01000193), 0xa54ff53a + PX_H, (TOTAL % 4294967291) >>> 0, 0x510e527f ^ (ATTRIBUTES.length << 19), 0x9b05688c - RARITIES.length * 40503, 0x1f83d9ab];
  const mix = (x, k) => {
    x = (x ^ k) >>> 0;
    x = mul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
    x = mul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
    return (x ^ (x >>> 16)) >>> 0;
  };
  const keys = [];
  {
    let a = seed[0];
    let b = seed[1];
    for (let i = 0; i < 40; i++) {
      a = mix((a + seed[i % 6]) >>> 0, b ^ (i * 0x9e3779b9));
      b = rot(mix(b ^ seed[(i + 3) % 6], a), 7);
      keys.push((a ^ b) >>> 0);
    }
  }
  const round = (x, i) => mix((mix(x, keys[i]) + rot(x, (i % 13) + 3)) >>> 0, keys[i + 16]);
  const crypt = (hi, lo, back) => {
    for (let n = 0; n < 16; n++) {
      const i = back ? 15 - n : n;
      if (back) { const t = hi; hi = (lo ^ round(hi, i)) >>> 0; lo = t; }
      else { const t = lo; lo = (hi ^ round(lo, i)) >>> 0; hi = t; }
    }
    return [hi, lo];
  };
  const tag = (hi, lo) => {
    let a = keys[32], b = keys[33], c = keys[34];
    for (let i = 0; i < 5; i++) {
      a = mix((a + hi) >>> 0, keys[35 + i]);
      b = mix(b ^ lo, a);
      c = mix((c + rot(a, 11)) >>> 0, b);
      hi = rot(hi, 9) ^ c;
      lo = (lo + b) >>> 0;
    }
    return [a ^ c, b];
  };
  const mask = (t0, t1) => [mix(t0, keys[20] ^ t1), mix(t1, (keys[21] + t0) >>> 0)];
  const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

  function encode(id, age, wish) {
    const v = BigInt(id - 1) | (BigInt(age) << 37n) | (BigInt(wish) << 48n) | (5n << 61n);
    let [hi, lo] = crypt(Number(v >> 32n), Number(v & 0xffffffffn), false);
    let [t0, t1] = tag(hi, lo);
    t0 = (t0 & 0x1fffffff) >>> 0;
    const [m0, m1] = mask(t0, t1);
    hi = (hi ^ m0) >>> 0;
    lo = (lo ^ m1) >>> 0;
    let all = (BigInt(hi) << 93n) | (BigInt(lo) << 61n) | (BigInt(t0) << 32n) | BigInt(t1);
    let out = '';
    for (let i = 0; i < 25; i++) { out = ALPHA[Number(all & 31n)] + out; all >>= 5n; }
    return out.replace(/(.{5})(?=.)/g, '$1-');
  }

  function decode(text) {
    const clean = String(text).toUpperCase().replace(/O/g, '0').replace(/[^0-9A-Z]/g, '').replace(/0/g, 'Q').replace(/1/g, 'J').replace(/I/g, 'J');
    if (clean.length !== 25) return null;
    let all = 0n;
    for (const ch of clean) {
      const k = ALPHA.indexOf(ch);
      if (k < 0) return null;
      all = (all << 5n) | BigInt(k);
    }
    const t1 = Number(all & 0xffffffffn);
    const t0 = Number((all >> 32n) & 0x1fffffffn);
    let lo = Number((all >> 61n) & 0xffffffffn);
    let hi = Number((all >> 93n) & 0xffffffffn);
    const [m0, m1] = mask(t0, t1);
    hi = (hi ^ m0) >>> 0;
    lo = (lo ^ m1) >>> 0;
    const [c0, c1] = tag(hi, lo);
    if (((c0 & 0x1fffffff) >>> 0) !== t0 || (c1 >>> 0) !== t1) return null;
    const [ph, pl] = crypt(hi, lo, true);
    const v = (BigInt(ph) << 32n) | BigInt(pl);
    if (v >> 61n !== 5n) return null;
    const id = Number(v & ((1n << 37n) - 1n)) + 1;
    const age = Number((v >> 37n) & 2047n);
    const wish = Number((v >> 48n) & 8191n);
    if (!supportedPersonId(id) || wish >= WISH_BY_ID.length) return null;
    return { id, age, wish };
  }

  const bits = code => {
    let all = 0n;
    for (const ch of code.replace(/-/g, '')) all = (all << 5n) | BigInt(ALPHA.indexOf(ch));
    const out = [];
    for (let i = 124; i >= 0; i--) out.push(Number((all >> BigInt(i)) & 1n));
    return out;
  };
  const fromBits = list => {
    let all = 0n;
    for (const b of list) all = (all << 1n) | BigInt(b);
    let out = '';
    for (let i = 0; i < 25; i++) { out = ALPHA[Number(all & 31n)] + out; all >>= 5n; }
    return out;
  };
  return { encode, decode, bits, fromBits };
})();

const isGifted = key => (save.gifted ?? []).includes(key);
const GIFT_W = 600, GIFT_H = 800, MARK = { x: 186, y: 470, cell: 19, n: 12 };

function giftPicture(person, code, displayName = tr(nameOf(person))) {
  const c = document.createElement('canvas');
  c.width = GIFT_W;
  c.height = GIFT_H;
  const g = c.getContext('2d');
  const tier = person.tier;
  const F = 'system-ui,-apple-system,"PingFang SC","Noto Sans CJK SC",sans-serif';
  const TINT = [['#eef1f6', '#c7cfdc', '#5d6678'], ['#8cc4ff', '#2f6fe0', '#163f99'], ['#d2b0ff', '#7a3fe0', '#3f1a8f'], ['#ffe08a', '#f39a1c', '#9a4e05'], null][tier];
  let bg;
  if (TINT) {
    bg = g.createLinearGradient(0, 0, GIFT_W * 0.4, GIFT_H);
    bg.addColorStop(0, TINT[0]);
    bg.addColorStop(1, TINT[1]);
  } else {
    bg = g.createLinearGradient(0, 0, GIFT_W, GIFT_H);
    ['#ff4f8b', '#ffa02e', '#ffe03a', '#3ddc97', '#38a8ff', '#a35cff', '#ff4f8b'].forEach((col, i, a) => bg.addColorStop(i / (a.length - 1), col));
  }
  g.fillStyle = bg;
  g.fillRect(0, 0, GIFT_W, GIFT_H);
  if (tier > 0) {
    g.save();
    g.globalAlpha = tier === 4 ? 0.28 : 0.18;
    g.fillStyle = '#ffffff';
    for (let i = -3; i < 8; i++) {
      g.beginPath();
      const x = i * 120;
      g.moveTo(x, 0);
      g.lineTo(x + 46, 0);
      g.lineTo(x + 46 - 260, GIFT_H);
      g.lineTo(x - 260, GIFT_H);
      g.closePath();
      g.fill();
    }
    g.restore();
  }
  const dark = TINT ? TINT[2] : '#2a1450';
  const light = tier > 0;
  g.fillStyle = dark;
  g.fillRect(0, 0, GIFT_W, 14);
  g.fillRect(0, GIFT_H - 14, GIFT_W, 14);
  const art = document.createElement('canvas');
  pxPaint(art, pxBuild(person), 0);
  g.fillStyle = '#ffffff';
  g.fillRect(40, 36, 520, 280);
  g.imageSmoothingEnabled = false;
  g.drawImage(art, 48, 44, 504, 264);
  g.strokeStyle = dark;
  g.lineWidth = 4;
  g.strokeRect(46, 42, 508, 268);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = light ? '#00000055' : 'transparent';
  g.shadowBlur = light ? 6 : 0;
  g.shadowOffsetY = light ? 2 : 0;
  g.fillStyle = light ? '#ffffff' : '#231c3a';
  g.font = `800 40px ${F}`;
  g.fillText(displayName, GIFT_W / 2, 358, 500);
  g.font = `900 30px ${F}`;
  g.fillText(`${RARITIES[tier].key} · ${person.score}`, GIFT_W / 2, 408);
  g.shadowColor = 'transparent';
  g.shadowBlur = 0;
  g.shadowOffsetY = 0;
  const { x, y, cell, n } = MARK;
  const size = cell * n;
  g.fillStyle = '#ffffff';
  g.fillRect(x - cell * 2, y - cell * 2, size + cell * 4, size + cell * 4);
  g.fillStyle = '#000000';
  g.fillRect(x - cell, y - cell, size + cell * 2, size + cell * 2);
  g.fillStyle = '#ffffff';
  g.fillRect(x, y, size, size);
  const data = giftSeal.bits(code);
  g.fillStyle = '#000000';
  for (let i = 0; i < n * n; i++) {
    const bit = i < 125 ? data[i] : i % 2;
    if (bit) g.fillRect(x + (i % n) * cell, y + Math.floor(i / n) * cell, cell, cell);
  }
  g.fillStyle = light ? '#ffffff' : '#231c3a';
  g.font = '700 21px ui-monospace,Menlo,Consolas,monospace';
  g.fillText(code, GIFT_W / 2, 748);
  return c;
}

function readGiftPicture(image) {
  const w0 = image.naturalWidth || image.width;
  const h0 = image.naturalHeight || image.height;
  if (!w0 || !h0) return null;
  for (const limit of [1400, 2400, 800]) {
    const k = Math.min(1, limit / Math.max(w0, h0));
    const w = Math.round(w0 * k);
    const h = Math.round(h0 * k);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data;
    const lum = new Uint8Array(w * h);
    const seen = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) lum[i] = px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11;
    const stack = new Int32Array(w * h);
    for (let start = 0; start < w * h; start++) {
      if (seen[start] || lum[start] >= 70) continue;
      let top = 0, x0 = w, x1 = 0, y0 = h, y1 = 0, count = 0;
      stack[top++] = start;
      seen[start] = 1;
      while (top) {
        const p = stack[--top];
        const x = p % w;
        const y = (p - x) / w;
        count++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x > 0 && !seen[p - 1] && lum[p - 1] < 70) { seen[p - 1] = 1; stack[top++] = p - 1; }
        if (x < w - 1 && !seen[p + 1] && lum[p + 1] < 70) { seen[p + 1] = 1; stack[top++] = p + 1; }
        if (y > 0 && !seen[p - w] && lum[p - w] < 70) { seen[p - w] = 1; stack[top++] = p - w; }
        if (y < h - 1 && !seen[p + w] && lum[p + w] < 70) { seen[p + w] = 1; stack[top++] = p + w; }
      }
      const bw = x1 - x0 + 1;
      const bh = y1 - y0 + 1;
      if (bw < 56 || Math.abs(bw - bh) > bw * 0.06 || count < bw * bh * 0.2) continue;
      const cw = bw / 14;
      const ch = bh / 14;
      const at = (cx, cy) => {
        let s = 0, n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const X = Math.round(cx + dx * cw * 0.18);
            const Y = Math.round(cy + dy * ch * 0.18);
            if (X >= 0 && Y >= 0 && X < w && Y < h) { s += lum[Y * w + X]; n++; }
          }
        }
        return n ? s / n : 255;
      };
      let ringCount = 0;
      for (let i = 0; i < 14; i++) {
        ringCount += at(x0 + (i + 0.5) * cw, y0 + ch / 2) < 110;
        ringCount += at(x0 + (i + 0.5) * cw, y1 + 1 - ch / 2) < 110;
        ringCount += at(x0 + cw / 2, y0 + (i + 0.5) * ch) < 110;
        ringCount += at(x1 + 1 - cw / 2, y0 + (i + 0.5) * ch) < 110;
      }
      if (ringCount < 52) continue;
      const list = [];
      for (let i = 0; i < 125; i++) list.push(at(x0 + (1.5 + (i % 12)) * cw, y0 + (1.5 + Math.floor(i / 12)) * ch) < 128 ? 1 : 0);
      const code = giftSeal.fromBits(list);
      if (giftSeal.decode(code)) return code;
    }
  }
  return null;
}

let sharePicture = null;
let hostDownloads = null;
try { window.claude?.use?.('downloads').then(d => { hostDownloads = d; }, () => {}); } catch {}

async function copyText(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch {}
  const area = document.createElement('textarea');
  area.value = text;
  area.style.cssText = 'position:fixed;opacity:0';
  dialog.appendChild(area);
  area.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch {}
  area.remove();
  return ok;
}

function savePicture(canvas, button) {
  const failed = () => { button.textContent = '长按图片保存'; };
  canvas.toBlob(async blob => {
    if (hostDownloads) {
      for (const data of [blob, canvas.toDataURL('image/png')]) {
        try { await hostDownloads.save({ filename: 'card.png', data }); return; }
        catch (e) { if (/declin|cancel|abort/i.test(String(e?.code ?? e?.name ?? e?.message))) return; }
      }
    }
    const file = new File([blob], 'card.png', { type: 'image/png' });
    try { if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; } }
    catch (e) { if (e?.name === 'AbortError') return; }
    if (hostDownloads || window.self !== window.top) { failed(); return; }
    try {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'card.png';
      dialog.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    } catch { failed(); }
  }, 'image/png');
}

const GIFT_DAILY_LIMIT = 3;
const giftToday = () => {
  const day = dayKey();
  if (save.giftDay?.day !== day) save.giftDay = { day, count: 0 };
  return save.giftDay;
};
const giftQuota = today => `今日已领取 ${Math.min(today.count, GIFT_DAILY_LIMIT)} / ${GIFT_DAILY_LIMIT} 份礼物`;
let giftPending = null;

function openGift() {
  giftPending = null;
  openDialog('礼物', `<p class="gift-lead">领取其他人分享给你的卡！</p><textarea class="gift-input" id="giftInput" rows="2" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="粘贴代码"></textarea><div class="share-actions"><button type="button" class="claim" data-gift="photo">从相册导入</button><button type="button" class="claim" data-gift="claim">领取</button></div><p class="gift-quota" id="giftQuota">${giftQuota(giftToday())}</p><p class="gift-message" id="giftMessage" role="status"></p><input type="file" id="giftFile" accept="image/*" hidden>`);
}

function redeemGift(text) {
  const say = t => { byId('giftMessage').textContent = t; };
  const today = giftToday();
  byId('giftQuota').textContent = giftQuota(today);
  if (today.count >= GIFT_DAILY_LIMIT) { say('今日礼物已领完'); return; }
  const decoded = giftSeal.decode(text);
  let identity = null;
  try { identity = decoded && identityOf(decoded.id); } catch {}
  if (!identity || decoded.age > identity.maxAge) { say('无法识别'); return; }
  const key = decoded.id + ':' + decoded.age;
  if (save.keys.includes(key)) { say('已拥有这张卡'); return; }
  const person = applyWish(loadPerson(key), decoded.wish);
  giftPending = { key, wish: decoded.wish, code: giftSeal.encode(decoded.id, decoded.age, decoded.wish) };
  sfx('flip');
  openDialog('礼物', `<img class="share-picture" alt="" src="${giftPicture(person, giftPending.code).toDataURL('image/png')}"><div class="share-actions"><button type="button" class="claim" data-gift="confirm">确认领取</button></div><p class="gift-quota">${giftQuota(today)}</p><p class="gift-message" id="giftMessage" role="status"></p>`);
}

function confirmGift(button) {
  const item = giftPending;
  if (!item || button.disabled) return;
  const today = giftToday();
  button.disabled = true;
  if (today.count >= GIFT_DAILY_LIMIT) { byId('giftMessage').textContent = '今日礼物已领完'; return; }
  giftPending = null;
  const { key, wish } = item;
  if (save.keys.includes(key)) { byId('giftMessage').textContent = '已拥有这张卡'; return; }
  const base = loadPerson(key);
  const person = applyWish(base, wish);
  save.keys.push(key);
  if (wish && wish !== base.wishId) save.cardWishes[key] = wish;
  (save.gifted ??= []).push(key);
  today.count++;
  save.trophy.n.gifts = (save.trophy.n.gifts ?? 0) + 1;
  addCharge([person.tier]);
  storeSave();
  counters();
  dialog.close();
  session.revealQueue = [];
  renderPerson(loadCollectedPerson(key), 'gift', true);
}

export function initShareGift() {
  const shareButton = byId('shareButton');
  shareButton.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8.5" y="3.5" width="11" height="15" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M5.5 7.5v11a2 2 0 0 0 2 2h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><span>分享</span>`;
  shareButton.addEventListener('click', () => {
    if (!session.viewed) return;
    const key = personKey(session.viewed);
    if (isNamesakeCard(key)) return;
    if (isGifted(key)) { openDialog('分享', '<p>只能分享自己打开卡包获得的卡片</p>'); return; }
    const code = giftSeal.encode(session.viewed.id, session.viewed.age, save.cardWishes[key] ?? 0);
    sharePicture = giftPicture(session.viewed, code, byId('personName').textContent);
    openDialog('分享', `<p class="share-sub">让其他人也拥有这张卡！</p><img class="share-picture" alt="" src="${sharePicture.toDataURL('image/png')}"><p class="share-code">${code}</p><div class="share-actions"><button type="button" class="claim" data-share="save">保存图片</button><button type="button" class="claim" data-share="copy" data-code="${code}">复制代码</button></div><p class="share-note">分享不会使你失去这张卡，其他人可以通过首页的礼物入口领取</p>`);
    trophyBump('shares');
  });

  byId('giftButton').addEventListener('click', () => { sfx('nav'); openGift(); });

  dialog.addEventListener('click', event => {
    const share = event.target.closest('[data-share]');
    const gift = event.target.closest('[data-gift]');
    if (share?.dataset.share === 'copy') copyText(share.dataset.code).then(ok => { share.textContent = ok ? '已复制' : '复制失败'; });
    if (share?.dataset.share === 'save' && sharePicture) savePicture(sharePicture, share);
    if (gift?.dataset.gift === 'claim') redeemGift(byId('giftInput').value);
    if (gift?.dataset.gift === 'photo') {
      const today = giftToday();
      byId('giftQuota').textContent = giftQuota(today);
      if (today.count >= GIFT_DAILY_LIMIT) { byId('giftMessage').textContent = '今日礼物已领完'; return; }
      byId('giftFile').click();
    }
    if (gift?.dataset.gift === 'confirm') confirmGift(gift);
  });

  dialog.addEventListener('change', event => {
    if (event.target.id !== 'giftFile') return;
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    const image = new Image();
    const url = URL.createObjectURL(file);
    input.value = '';
    const active = () => dialog.open && byId('giftFile') === input;
    image.onload = () => {
      URL.revokeObjectURL(url);
      if (!active()) return;
      const code = readGiftPicture(image);
      if (code) redeemGift(code);
      else byId('giftMessage').textContent = '无法识别';
    };
    image.onerror = () => { URL.revokeObjectURL(url); if (active()) byId('giftMessage').textContent = '无法识别'; };
    image.src = url;
  });
}
