// Tiered card reveal choreography (R/SR/SSR/UR lights, foil dissolve, twinkles).

import { sfx } from '../audio/synth.js';
import { TAU } from '../render/canvas-utils.js';
import { TIER_COLORS, band, bubble, clearTransientFx, emit, flash, floatDots, ripples } from '../render/fx.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';

export const dim = byId('dim');
export const urSplash = byId('urSplash');
export const rays = byId('rays');
export const beat = byId('beat');
export const ctaRow = document.querySelector('.cta-row');

const cardEl = byId('personCard');
const cardStageEl = byId('cardStage');

const REVEAL_DONE = [650, 1250, 2600, 4700, 7000];
const SSR_EFFECT_END = 8400;
const UR_EFFECT_END = 10200;

let revealTimers = [];
export function pushRevealTimer(id) {
  revealTimers.push(id);
}

function dimTo(value) {
  dim.style.opacity = String(value);
}

export function cardCenter() {
  const r = cardEl.getBoundingClientRect();
  return [r.x + r.width / 2, r.y + r.height / 2, r];
}

export function endCeremony() {
  revealTimers.forEach(clearTimeout);
  revealTimers = [];
  ctaRow?.classList.remove('waiting');
  clearTransientFx();
  dimTo(0);
  urSplash.classList.remove('go');
  rays.classList.remove('go');
  beat.classList.remove('go');
  cardEl?.classList.remove('foil', 'dissolve');
}

export function ceremony(person, cue = null) {
  const play = (effect, tier) => sfx(effect, tier, cue);
  const tier = person.tier;
  const colors = TIER_COLORS[tier];
  const at = (ms, run) => revealTimers.push(setTimeout(run, ms));

  at(REVEAL_DONE[tier], () => {
    ctaRow.classList.remove('waiting');
    if (session.resultSource !== 'batch' && !session.revealQueue.length) {
      session.onCheckTrophies?.();
    }
  });

  const present = () => {
    cardStageEl.classList.remove('stack-pending');
    cardStageEl.classList.add('lit');
    cardEl.classList.remove('hold');
    cardEl.classList.add('reveal-' + tier);
  };

  const big = Math.max(innerWidth, innerHeight);
  if (tier === 0) {
    present();
    play('reveal', 0);
    return;
  }
  if (tier === 1) {
    present();
    play('flip');
    at(620, () => {
      play('reveal', 1);
      const [x, y, r] = cardCenter();
      ripples(x, y, colors, 2, big * 0.55, 1.7, 0.32);
      floatDots(x, y, 1, 24, r.width * 0.8);
    });
    return;
  }

  const rise = (bandColors, soft) => {
    dimTo(0.5);
    play('swell', tier);
    band(bandColors[0], { duration: 1.7, thick: 0.45, amp: 18, alpha: 0.55 });
    band(bandColors[1], { duration: 1.9, thick: 0.28, amp: 12, alpha: 0.42, delay: 0.2 });
    bubble(innerWidth / 2, innerHeight + 10, 30, { colors, spreadX: innerWidth * 0.5, size: [3, 12], rise: [120, 260], life: [2, 3.2], window: 1.2 });
    at(700, () => { present(); play('flip'); });
    at(2000, () => {
      play('reveal', soft ? 2 : 3);
      const [x, y, r] = cardCenter();
      ripples(x, y, colors, 4, big * 0.85, 2.1, 0.3);
      bubble(x, r.bottom - 10, 22, { colors, spreadX: r.width * 0.7, size: [2, 6], rise: [40, 130], window: 1.6 });
      floatDots(x, y, tier, 70, r.width * 1.2);
    });
    for (const d of [2100, 2300, 2520, 2800, 3080]) at(d, () => play('bloop', tier));
    at(5400, () => dimTo(0));
  };

  if (tier === 2) {
    rise([['#efe4ff', '#b98cff', '#8b4dff', '#efe4ff'], ['#fbf6ff', '#d9c2ff', '#fbf6ff']], true);
    return;
  }

  const splash = (text, cls) => {
    urSplash.querySelector('b').textContent = text;
    urSplash.className = 'ur-splash ' + cls;
    void urSplash.offsetWidth;
    at(380, () => urSplash.classList.add('go'));
  };

  if (tier === 3) {
    dimTo(0.7);
    play('urIntro');
    const gold = ['#fff1cc', '#ffd36b', '#f5a623', '#ff7a1a', '#ffd36b', '#fff1cc'];
    band(gold, { duration: 2.7, thick: 1.35, amp: 26, alpha: 0.86 });
    band(gold.slice().reverse(), { duration: 2.9, thick: 0.6, amp: 18, alpha: 0.45, delay: 0.25 });
    bubble(innerWidth / 2, innerHeight + 10, 60, { colors, spreadX: innerWidth * 0.55, size: [4, 16], rise: [140, 320], life: [2.2, 3.4], window: 2 });
    splash('SSR', 'ssr');
    at(2600, () => { present(); play('flip'); });
    at(4100, () => {
      play('reveal', 4);
      const [x, y, r] = cardCenter();
      ripples(x, y, colors, 6, big, 2.5, 0.26);
      bubble(x, r.bottom, 22, { colors, spreadX: r.width * 0.8, size: [2, 6], rise: [40, 150], window: 2 });
      floatDots(x, y, 3, 80, r.width * 1.4);
    });
    for (const d of [4200, 4380, 4560, 4820, 5100]) at(d, () => play('bloop', 3));
    at(5440, () => { play('bloop', 3); if (cue) session.onBatchWaitCue?.(cue); });
    at(5600, () => {
      const end = performance.now() + 2400;
      const drift = () => {
        if (performance.now() > end || session.screen !== 'result') return;
        floatDots(Math.random() * innerWidth, innerHeight * (0.3 + Math.random() * 0.6), 3, 2, 40);
        revealTimers.push(setTimeout(drift, 140));
      };
      drift();
    });
    at(SSR_EFFECT_END, () => { dimTo(0); if (cue) session.onBatchVisualFinished?.(cue); });
    return;
  }

  // UR ceremony
  dimTo(0.9);
  play('urBuild');
  const holo = ['#e8437f', '#f08a2c', '#e8c22a', '#2fc08c', '#3b82f6', '#8b5cf6', '#e8437f'];
  rays.classList.remove('go');
  void rays.offsetWidth;
  rays.classList.add('go');
  const cx = innerWidth / 2;
  const cy = innerHeight * 0.45;
  const pulse = (k, scale) => {
    ripples(cx, cy, [holo[k % 6]], 1, big * scale, 0.9, 0);
    beat.classList.remove('go');
    void beat.offsetWidth;
    beat.classList.add('go');
  };
  [0, 750, 1350, 1800].forEach((d, i) => at(d + 450, () => pulse(i, 0.35 + i * 0.1)));
  for (let i = 0; i < 8; i++) {
    at(1000 + Math.pow(i / 8, 0.7) * 1000, () =>
      floatDots(cx + (Math.random() - 0.5) * innerWidth * 0.6, cy + (Math.random() - 0.5) * innerHeight * 0.4, 4, 3, 30),
    );
  }
  at(2000, () => {
    play('urDrop');
    splash('UR', 'ur');
    flash.className = 'flash UR';
    void flash.offsetWidth;
    flash.classList.add('go');
    band(holo, { duration: 3, thick: 1.5, amp: 28, alpha: 0.9 });
    band(holo.slice().reverse(), { duration: 3.2, thick: 0.7, amp: 20, alpha: 0.5, delay: 0.3 });
    bubble(innerWidth / 2, innerHeight + 10, 50, { colors, spreadX: innerWidth * 0.55, size: [4, 16], rise: [140, 320], life: [2.2, 3.4], window: 2 });
  });
  for (let i = 0; i < 4; i++) at(2900 + i * 950 + 420, () => pulse(i + 4, 0.3));
  at(4000, () => { cardEl.classList.add('foil'); present(); });
  at(5100, () => {
    play('urShimmer');
    cardEl.classList.add('dissolve');
    const r = cardEl.getBoundingClientRect();
    const start = performance.now();
    const dur = 1300;
    const shed = () => {
      const k = (performance.now() - start) / dur;
      if (k > 1 || session.screen !== 'result') return;
      const y = r.top + r.height * k;
      for (let i = 0; i < 7; i++) {
        emit(r.left + r.width * Math.random(), y, 1, { colors: holo, angle: -Math.PI / 2, spread: 1.4, speed: [40, 160], life: [0.7, 1.4], size: [1.2, 3], gravity: -60, drag: 1.6 });
      }
      revealTimers.push(setTimeout(shed, 30));
    };
    shed();
  });
  at(6400, () => {
    play('urLand');
    if (cue) session.onBatchWaitCue?.(cue);
    cardEl.classList.remove('foil', 'dissolve');
    const [x, y, r] = cardCenter();
    ripples(x, y, colors, 6, big * 1.1, 2.4, 0.24);
    floatDots(x, y, 4, 80, r.width * 1.4);
    for (let k = 0; k < 3; k++) {
      at(k * 240, () => emit(innerWidth / 2, -12, 30, { colors: holo, spread: TAU, speed: [30, 150], life: [2.6, 3.8], size: [2, 4.2], gravity: 150, drag: 1.1, jitter: innerWidth * 0.55 }));
    }
  });
  at(7200, () => {
    const end = performance.now() + 2600;
    const drift = () => {
      if (performance.now() > end || session.screen !== 'result') return;
      floatDots(Math.random() * innerWidth, innerHeight * (0.3 + Math.random() * 0.6), 4, 2, 40);
      revealTimers.push(setTimeout(drift, 140));
    };
    drift();
  });
  at(UR_EFFECT_END, () => { dimTo(0); rays.classList.remove('go'); if (cue) session.onBatchVisualFinished?.(cue); });
}

export function setupTwinkles() {
  cardEl.querySelectorAll('.twinkles i').forEach(star => {
    const place = () => {
      star.style.left = (6 + Math.random() * 88).toFixed(1) + '%';
      star.style.top = (4 + Math.random() * 92).toFixed(1) + '%';
      star.style.setProperty('--s', (9 + Math.random() * 13).toFixed(1) + 'px');
      star.style.setProperty('--d', (1.5 + Math.random() * 1.9).toFixed(2) + 's');
    };
    place();
    star.style.setProperty('--delay', (-Math.random() * 3).toFixed(2) + 's');
    star.addEventListener('animationiteration', place);
  });
}
