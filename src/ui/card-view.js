// Result card renderer, radar chart, adaptive text sizing, 3D tilt, swipe navigation, and detail sheets.

import { motion, sfx } from '../audio/synth.js';
import { historicalById } from '../core/historical.js';
import { lifespanPlacement } from '../core/packs.js';
import { ABILITIES, RARITIES, calendar, lifespanTier, personKey } from '../core/population.js';
import { TOTAL, clamp, number, randomFor } from '../core/prng.js';
import { isNamesakeCard, save, storeSave } from '../core/storage.js';
import { LANG, toHant, trNode } from '../i18n/index.js';
import { TAU, mobileRender } from '../render/canvas-utils.js';
import { DOT_COLORS, emit } from '../render/fx.js';
import { drawCardBack, portrait } from '../render/portraits.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { cardCenter, ceremony, ctaRow, endCeremony, setupTwinkles } from './card-ceremony.js';
import { dialog, openDialog } from './dialog.js';
import { counters, show, views } from './router.js';

export const card = byId('personCard');
export const cardStage = byId('cardStage');
const cardStack = byId('cardStack');

export const safeHtml = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const badge = tier => (tier ? `<span class="rarity ${RARITIES[tier].key}">${RARITIES[tier].key}</span>` : '');
export const serialMarkup = p => `<span class="serial">NO. ${String(p.id).padStart(11, '0')}</span>`;

export function birthplaceMarkup(p) {
  return `<bdi>出生于${safeHtml(p.nation || p.place)}</bdi>`;
}

export function cardGradeMarkup({ tier, score }, key = '') {
  const grade = RARITIES[tier].key;
  return `<button type="button" class="rarity card-grade ${grade}" data-score-rank="${key}" aria-label="${grade} ${score}，查看卡片排名">${grade}<strong>${score}</strong></button>`;
}

export function nameOf(p) {
  if ((LANG === 'zh' || LANG === 'zh-Hant') && p.profile === 'japan' && !p.historical && p.name !== save.nameOverrides?.[personKey(p)]) {
    const [given, familyName] = p.name.split('·');
    if (familyName) return familyName + given;
  }
  if (LANG === 'ja' && p.historical && /^(CN|JP|KR|KP|TW|HK|MO)$/.test(p.historical.country)) return toHant(p.name);
  return !LANG.startsWith('zh') && p.historical ? (historicalById.get(p.id)?.[16] ?? p.name) : p.name;
}

function formatAge(months) {
  if (months < 12) return `<strong>${months}</strong>个月`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return `<strong>${years}</strong>岁${rest ? rest + '个月' : ''}`;
}

function formatRemaining(months) {
  if (months < 12) return `<strong>${months}</strong>个月`;
  return `<strong>${Math.floor(months / 12)}</strong>年${months % 12 ? (months % 12) + '个月' : ''}`;
}

function birthLabel(p) {
  const hist = p.historical;
  if (!hist) return calendar(p.birth);
  return calendar(p.birth) + (hist.birthDetail ? hist.birthDetail + '月' + (hist.birthDay ? hist.birthDay + '日' : '') : '');
}

const exceededPercent = rank => (((TOTAL - rank) * 100) / TOTAL).toFixed(2);
const radarSlope = Math.sqrt(3) / 2;
const RADAR_DIRECTIONS = [[0, -1], [radarSlope, -0.5], [radarSlope, 0.5], [0, 1], [-radarSlope, 0.5], [-radarSlope, -0.5]];
const RADAR_LABELS = [[50, 5.5], [87, 31], [87, 69], [50, 94.5], [13, 69], [13, 31]];
const RADAR_ATTRIBUTE_ORDER = [0, 1, 2, 3, 5, 4];

function radarMarkup(attributes) {
  const axesAttributes = RADAR_ATTRIBUTE_ORDER.map(index => attributes[index]);
  const peak = Math.max(...axesAttributes.map(item => item.score));
  const full = peak > 100 ? 45 : 58;
  const reach = score => (score <= 100 ? (full * Math.max(0, score)) / 100 : full + (58 - full) * Math.min(1, (score - 100) / 80));
  const point = (axis, score) => {
    const [x, y] = RADAR_DIRECTIONS[axis];
    const radius = reach(score);
    return [(120 + x * radius).toFixed(2), (80 + y * radius).toFixed(2)];
  };
  const ringPts = value => RADAR_DIRECTIONS.map((_, i) => point(i, value).join(',')).join(' ');
  const grids = [25, 50, 75, 100].map(value => `<polygon class="radar-grid${value === 100 ? ' radar-limit' : ''}" points="${ringPts(value)}"/>`).join('');
  const axes = RADAR_DIRECTIONS.map((_, i) => {
    const [x, y] = point(i, Math.max(100, axesAttributes[i].score));
    return `<line class="radar-axis" x1="120" y1="80" x2="${x}" y2="${y}"/>`;
  }).join('');
  const vertices = axesAttributes.map(({ score }, i) => point(i, score));
  const dots = vertices.map(([x, y], i) => `<circle class="radar-dot ${RARITIES[axesAttributes[i].tier].key}" cx="${x}" cy="${y}" r="${axesAttributes[i].tier ? 3.4 : 2.4}"/>`).join('');
  const buttons = axesAttributes.map(({ name, score, rank, tier }, i) => {
    const [x, y] = RADAR_LABELS[i];
    const rarity = RARITIES[tier].key;
    const level = tier ? `，${rarity}级` : '';
    return `<button type="button" class="radar-label ${rarity}" data-attribute="${RADAR_ATTRIBUTE_ORDER[i]}" style="--label-x:${x}%;--label-y:${y}%" aria-label="${name}，${score} 分${level}，超越了 ${exceededPercent(rank)}% 的人类，查看排名"><span>${name}</span><span class="radar-readout"><b>${score}</b>${badge(tier)}</span></button>`;
  }).join('');
  return `<div class="attributes"><div class="radar" role="group" aria-label="六项属性雷达图"><svg viewBox="0 0 240 160" aria-hidden="true">${grids}${axes}<polygon class="radar-shape" points="${vertices.map(v => v.join(',')).join(' ')}"/>${dots}</svg>${buttons}</div></div>`;
}

let fitCardSig = '';
function fitCardText(force = false) {
  const content = card.querySelector('.record-content');
  if (!content) return;
  const cw = content.clientWidth;
  const ch = content.clientHeight;
  if (!ch) return;
  const sig = `${session.viewed ? personKey(session.viewed) : ''}|${LANG}|${Math.round(cw)}x${Math.round(ch)}`;
  if (!force && sig === fitCardSig) return;
  fitCardSig = sig;
  const last = content.lastElementChild;
  if (!last) return;
  if (content.style.getPropertyValue('--card-font-scale')) content.style.removeProperty('--card-font-scale');
  if (content.scrollHeight <= ch + 2) return;
  const limit = ch - (parseFloat(getComputedStyle(content).paddingBottom) || 0);
  const bottom = () => last.offsetTop + last.offsetHeight;
  const setScale = step => content.style.setProperty('--card-font-scale', Math.max(0.66, step / 25));
  content.classList.add('measuring-text');
  const nat = bottom();
  if (nat <= limit + 2) {
    content.classList.remove('measuring-text');
    return;
  }
  // Analytical first estimate (most vertical spacing & type scales linearly with --card-font-scale).
  let step = Math.max(16, Math.min(24, Math.floor(25 * (limit / Math.max(1, nat)))));
  setScale(step);
  if (bottom() > limit + 2) {
    while (step > 16) {
      step -= 1;
      setScale(step);
      if (bottom() <= limit + 2) break;
    }
  } else if (step < 24) {
    setScale(step + 1);
    if (bottom() > limit + 2) setScale(step);
  }
  content.classList.remove('measuring-text');
}

export function updateFavoriteButton(button, active) {
  const label = active ? '取消收藏' : '收藏档案';
  button.setAttribute('aria-pressed', String(active));
  button.setAttribute('aria-label', label);
  button.title = label;
}

function favoriteState() {
  const button = byId('favoriteButton');
  updateFavoriteButton(button, Boolean(session.viewed) && save.favorites.includes(personKey(session.viewed)));
}

export function toggleFavorite(key, button) {
  const index = save.favorites.indexOf(key);
  const active = index === -1;
  if (active) {
    save.favorites.push(key);
    sfx('fav');
    if (button) {
      button.classList.remove('pop');
      void button.offsetWidth;
      button.classList.add('pop');
      const r = button.getBoundingClientRect();
      emit(r.x + r.width / 2, r.y + r.height / 2, 12, { colors: ['#ff8fb4', '#ffd0e0', '#ffffff'], spread: TAU, speed: [40, 170], life: [0.35, 0.75], size: [0.8, 1.8], gravity: 120, drag: 2.4 });
    }
  } else {
    save.favorites.splice(index, 1);
    sfx('unfav');
  }
  storeSave();
  counters();
  return active;
}

let cardBackArtStarted = false;
export function prepareCardBackArt() {
  if (cardBackArtStarted) return;
  cardBackArtStarted = true;
  const texture = document.createElement('canvas');
  texture.width = mobileRender ? 512 : 720;
  texture.height = mobileRender ? 1024 : 1440;
  drawCardBack(texture);
  texture.toBlob(blob => {
    if (!blob) { cardBackArtStarted = false; return; }
    cardStage.style.setProperty('--card-back-art', `url(${URL.createObjectURL(blob)})`);
  });
}

export function renderCardStack(total, faceDown = false) {
  const hasStack = total > 1;
  const behind = hasStack ? session.revealQueue.length : 0;
  cardStage.classList.toggle('with-stack', hasStack);
  cardStage.classList.toggle('stack-pending', hasStack && faceDown);
  if (!hasStack) {
    cardStage.style.removeProperty('--stack-overhang');
    cardStack.replaceChildren();
    return;
  }
  prepareCardBackArt();
  const stepX = Math.min(8, 28 / (total - 1));
  const stepY = Math.min(12, 40 / (total - 1));
  cardStage.style.setProperty('--stack-step-x', `${stepX}px`);
  cardStage.style.setProperty('--stack-step-y', `${stepY}px`);
  cardStage.style.setProperty('--stack-overhang', `${behind * stepY}px`);
  const sheets = Array.from({ length: behind }, (_, i) => {
    const sheet = document.createElement('div');
    sheet.className = 'stack-sheet';
    sheet.style.setProperty('--stack-depth', behind - i);
    return sheet;
  });
  cardStack.replaceChildren(...sheets);
}

const tagMarkup = tag => {
  const rarity = RARITIES[tag.tier].key;
  return `<button class="ability-tag ${rarity}" data-ability="${tag.i}"><b>${rarity}</b><span>${ABILITIES[tag.i].name}</span></button>`;
};
const tagsPerRow = () => (['zh', 'zh-Hant', 'ja', 'ko'].includes(LANG) ? 3 : 2);

function allTags() {
  if (!session.viewed) return;
  openDialog('天赋', `<div class="tag-row all-tags${tagsPerRow() === 2 ? ' two' : ''}">${session.viewed.tags.map(tagMarkup).join('')}</div>`);
}

function rankPanel(tier, value, place) {
  const rarity = RARITIES[tier];
  const head = tier ? `<div class="rank-head">${badge(tier)}<span>全人类排名${rarity.rank}</span></div>` : '';
  return `<div class="rank-panel ${rarity.key}">${head}<strong>${value}</strong><small>${place}</small></div>`;
}

function placementDetails(title, tier, value, placement) {
  openDialog(title, rankPanel(tier, value, `第 ${number(1 + Math.round(placement.above))} 名 / ${number(placement.total)} 人`));
}

function lifeDetails(person) {
  if (!person) return;
  if (person.life === null) { openDialog('寿命排名', '<p>暂无排名</p>'); return; }
  placementDetails('寿命排名', lifespanTier(person.life), formatAge(person.life).replace(/<\/?strong>/g, ''), lifespanPlacement(person.life));
}

function attributeDetails(index) {
  const item = session.viewed?.attributes[index];
  if (!item) return;
  const percentile = exceededPercent(item.rank);
  openDialog(item.name, rankPanel(item.tier, `${item.score} 分`, `第 ${number(item.rank)} 名 / ${number(TOTAL)} 人`) + `<p>超越了 ${percentile}% 的人类。</p>`);
}

function abilityDetails(i, back = null) {
  const tag = session.viewed?.tags.find(item => item.i === i);
  if (!tag) return;
  const ability = ABILITIES[i];
  openDialog(
    ability.name,
    rankPanel(tag.tier, `第 ${number(tag.rank)} 名`, `${number(TOTAL)} 人`)
      + `${tag.early ? `<p><b>生得太早</b>　${ability.name}要到 ${ability.since} 年前后才出现。</p>` : ''}`
      + `<p>${ability.description}</p>${ability.examples ? `<p><b>可体现于</b>　${ability.examples}</p>` : ''}`,
    back,
  );
}

const UR_MOTES = Array.from({ length: 16 }, (_, i) => {
  const r = randomFor(77 + i, 0x51);
  return `<i class="${r() < 0.35 ? 'star' : ''}" style="--x:${(4 + r() * 92).toFixed(1)}%;--d:${(5 + r() * 5).toFixed(2)}s;--t:${(-r() * 10).toFixed(2)}s;--s:${(0.6 + r() * 0.9).toFixed(2)};--h:${Math.floor(r() * 360)}deg;--w:${((r() - 0.5) * 24).toFixed(1)}px"></i>`;
}).join('');

function updateAgain(source) {
  const label = byId('againLabel');
  const dots = byId('againDots');
  byId('resultBack').style.visibility = source === 'home' || source === 'batch' ? 'hidden' : '';
  const multiCard = source === 'home' && session.revealTotal > 1;
  byId('againButton').classList.toggle('pack-progress', multiCard);
  const prog = byId('resultProgress');
  prog.hidden = !multiCard;
  if (multiCard) {
    const shown = session.revealTotal - session.revealQueue.length;
    prog.textContent = `${shown} / ${session.revealTotal}`;
    label.textContent = session.revealQueue.length ? '下一张' : '下一包';
    dots.innerHTML = Array.from({ length: session.revealTotal }, (_, i) => `<i class="${i < shown ? 'on' : ''}"></i>`).join('');
    return;
  }
  label.textContent = source === 'batch' ? '返回开包' : '下一包';
  dots.innerHTML = '';
}

function batchRarityParticles(tier) {
  if (!tier || motion.matches) return;
  const [, y, rect] = cardCenter();
  for (const [x, direction] of [[rect.left, Math.PI], [rect.right, 0]]) {
    emit(x, y, tier === 2 ? 14 : 6, { colors: DOT_COLORS[tier], angle: direction, spread: 1.8, speed: [25, 105], life: [0.21, 0.34], size: [1.4, 3.2], gravity: -28, drag: 2.2, jitter: rect.width * 0.5 });
  }
}

export function renderPerson(p, source, animate = false, cue = null) {
  session.viewed = p;
  session.resultSource = source;
  const owner = save.pastLives?.[personKey(p)];
  const line = byId('pastLine');
  line.hidden = !owner;
  line.textContent = owner ? owner + '的前世是：' : '';

  endCeremony();
  const batch = source === 'batch';
  const quick = batch && p.tier < 3;
  const reveal = animate && !quick && !motion.matches;
  const shown = tagsPerRow();
  const tags = p.tags.slice(0, shown).map(tagMarkup).join('') + (p.tags.length > shown ? `<button class="ability-more" data-more-tags>查看更多<b>${p.tags.length}</b></button>` : '');
  const lifeKnown = p.life !== null;
  const lifeTier = lifespanTier(p.life);
  const lifeRarity = RARITIES[lifeTier].key;
  const origin = birthplaceMarkup(p) + (p.era ? ` · <span>${safeHtml(p.era)}</span>` : '');
  const role = p.role ? ' · ' + safeHtml(p.role) : '';
  const grade = RARITIES[p.tier].key;

  cardStage.className = 'card-stage ' + grade + (reveal ? '' : ' lit') + (quick ? ' batch-rarity' : '');
  card.className = `card rarity-frame ${grade}${reveal ? ' hold' : ''}${quick ? ' batch-flip' : ''}`;
  renderCardStack(source === 'home' && session.revealTotal > 1 ? session.revealTotal : 0, reveal);
  card.innerHTML = `<div class="card-body">${[1, 2, 3].map(z => `<i class="edge" style="--z:-${z}px"></i>`).join('')}${reveal && p.tier ? '<div class="card-back" aria-hidden="true"></div>' : ''}<div class="card-inner">${reveal && p.tier === 4 ? '<div class="foil-skin" aria-hidden="true"><i></i></div>' : ''}${p.tier === 3 ? `<div class="twinkles" aria-hidden="true">${'<i></i>'.repeat(11)}</div>` : ''}${p.tier === 4 ? `<div class="ur-motes" aria-hidden="true">${UR_MOTES}</div>` : ''}<div class="portrait"><canvas width="672" height="352" aria-hidden="true"></canvas><div class="portrait-meta">${serialMarkup(p)}</div></div>
    <div class="record"><div class="record-content"><div class="name-row"><span class="rarity name-grade ${grade}">${grade}</span><h2 id="personName" tabindex="-1">${safeHtml(nameOf(p))}</h2><span class="card-score" aria-label="${p.score} 分">${p.score}</span></div><p class="origin"><span>${birthLabel(p)}出生</span> · ${origin}<br>${calendar(p.year)} · ${p.female ? '女' : '男'}${role}</p>
    <dl class="life"><div><dt>抽到时</dt><dd>${formatAge(p.age)}</dd></div><div><dt>还能活</dt><dd>${lifeKnown ? formatRemaining(p.remaining) : '—'}</dd></div><div class="life-span ${lifeTier ? 'rare-life ' + lifeRarity : ''}"><dt><button type="button" class="life-rank-trigger" data-life-rank aria-label="一生寿命，查看寿命排名">一生寿命${badge(lifeTier)}</button></dt><dd>${lifeKnown ? formatAge(p.life) : '未详'}</dd></div></dl>
    ${lifeKnown ? `<div class="life-line ${lifeTier ? lifeRarity : ''}" role="progressbar" aria-label="已度过的寿命" aria-valuenow="${Math.round((100 * p.age) / p.life)}"><i style="width:${((100 * p.age) / p.life).toFixed(2)}%"></i></div>` : ''}
    ${p.wish ? `<p class="wish"><b>此时的愿望</b>「${safeHtml(p.wish)}」</p>` : ''}
    ${radarMarkup(p.attributes)}
    <div class="tags-heading"><strong>天赋</strong></div>${tags ? `<div class="tag-row${shown === 2 ? ' two' : ''}">${tags}</div>` : '<p class="no-rare">无</p>'}</div></div></div></div>`;

  if (LANG !== 'zh') trNode(card);
  if (reveal && p.tier) prepareCardBackArt();
  portrait(card.querySelector('.portrait canvas'), p);
  byId('resultBackLabel').textContent = source === 'binder' ? '返回图鉴' : source === 'gift' ? '返回' : '返回开包';
  updateAgain(source);
  ctaRow.hidden = source === 'binder' || source === 'gift' || session.batchOpening;
  card.inert = session.batchOpening;
  byId('favoriteButton').disabled = session.batchOpening;
  byId('shareRow').hidden = source !== 'binder' || isNamesakeCard(personKey(p));
  fitCardSig = '';
  favoriteState();
  counters();
  show('result');
  fitCardText(true);
  if (!session.batchOpening && !reveal) byId('personName').focus({ preventScroll: true });
  setupTwinkles();
  ctaRow.classList.toggle('waiting', reveal);
  if (reveal) {
    ceremony(p, cue);
  } else if (batch && cue) {
    if (quick) batchRarityParticles(p.tier);
    sfx('reveal', p.tier, cue);
    session.onBatchWaitCue?.(cue);
    session.onBatchVisualFinished?.(cue, true);
  } else if (quick) {
    batchRarityParticles(p.tier);
  } else if (source === 'home' && !session.revealQueue.length) {
    session.onCheckTrophies?.();
  }
}

let restTimer = 0;
function tiltCard(event) {
  const bounds = card.getBoundingClientRect();
  const x = clamp((event.clientX - bounds.x) / bounds.width, 0, 1);
  const y = clamp((event.clientY - bounds.y) / bounds.height, 0, 1);
  clearTimeout(restTimer);
  card.classList.remove('rest');
  card.classList.add('tilting');
  card.style.setProperty('--ry', ((x - 0.5) * 13).toFixed(2) + 'deg');
  card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
  card.style.setProperty('--sheen-x', (42 - x * 76).toFixed(1) + '%');
}

function resetTilt() {
  if (!card.classList.contains('tilting')) return;
  card.classList.remove('tilting');
  card.classList.add('rest');
  for (const name of ['--rx', '--ry', '--sheen-x']) card.style.removeProperty(name);
  clearTimeout(restTimer);
  restTimer = setTimeout(() => card.classList.remove('rest'), 460);
}

function canAdvanceResult() {
  return session.screen === 'result' && session.resultSource !== 'binder' && !session.batchOpening && !dialog.open
    && !ctaRow.classList.contains('waiting') && !cardStage.classList.contains('advancing');
}

function resetCardSwipe(settle = false) {
  card.classList.toggle('swipe-reset', settle);
  card.classList.remove('swiping');
  for (const property of ['--swipe-x', '--swipe-y', '--swipe-angle']) card.style.removeProperty(property);
}

async function advanceResult(direction = -1) {
  if (!canAdvanceResult()) return;
  if (!session.revealQueue.length && session.resultSource !== 'home') {
    sfx('tick');
    session.onPrepareNext?.();
    return;
  }
  const animateExit = !motion.matches && typeof card.animate === 'function';
  const start = animateExit ? getComputedStyle(card).transform : '';
  const exit = animateExit ? (direction * (innerWidth + card.offsetWidth)) / 2 : 0;
  cardStage.classList.add('advancing');
  sfx(session.revealQueue.length ? 'flip' : 'tick');
  try {
    if (animateExit) {
      const slide = card.animate(
        [{ transform: start, opacity: 1 }, { transform: `translate3d(${exit}px,16px,0) rotate(${direction * 13}deg)`, opacity: 0 }],
        { duration: 220, easing: 'cubic-bezier(.18,.65,.37,1)', fill: 'forwards' },
      );
      try { await slide.finished; } catch {} finally { slide.cancel(); }
    }
  } finally {
    resetCardSwipe();
    cardStage.classList.remove('advancing');
    if (session.screen === 'result') {
      if (session.revealQueue.length) renderPerson(session.revealQueue.shift(), 'home', true);
      else session.onPrepareNext?.();
    }
  }
}

function cardTarget(event) {
  if (event.target.closest('button')) return event.target;
  const x = event.clientX;
  const y = event.clientY;
  let best = null;
  let area = Infinity;
  for (const button of card.querySelectorAll('button')) {
    const r = button.getBoundingClientRect();
    if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3 && r.width * r.height < area) {
      best = button;
      area = r.width * r.height;
    }
  }
  return best ?? event.target;
}

export function initCardView() {
  if (typeof ResizeObserver === 'function') new ResizeObserver(() => fitCardText(false)).observe(card);
  else addEventListener('resize', () => fitCardText(false));
  document.fonts?.addEventListener('loadingdone', () => fitCardText(true));

  card.addEventListener('pointermove', event => {
    if (!mobileRender && !motion.matches && session.screen === 'result' && !event.buttons && !cardStage.classList.contains('advancing')) {
      tiltCard(event);
    }
  });
  for (const type of ['pointerleave', 'pointerup', 'pointercancel']) card.addEventListener(type, resetTilt);

  byId('againButton').addEventListener('click', () => advanceResult());
  byId('resultBack').addEventListener('click', () => {
    sfx('nav');
    if (session.resultSource === 'binder') session.onShowBinder?.();
    else session.onPrepareNext?.();
  });
  byId('favoriteButton').addEventListener('click', event => {
    if (!session.viewed || session.batchOpening) return;
    toggleFavorite(personKey(session.viewed), event.currentTarget);
    favoriteState();
  });

  // Horizontal swipe-to-advance on result view
  const view = views.result;
  let gesture = null;
  let blockClickUntil = 0;
  view.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button !== 0 || !canAdvanceResult()) return;
    blockClickUntil = 0;
    resetCardSwipe();
    gesture = { id: e.pointerId, x: e.clientX, y: e.clientY, horizontal: false };
  }, { passive: true });
  window.addEventListener('pointermove', e => {
    if (gesture?.id !== e.pointerId) return;
    const dx = e.clientX - gesture.x;
    const dy = e.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 9) return;
      if (Math.abs(dx) <= Math.abs(dy) * 1.25) { gesture = null; return; }
      gesture.horizontal = true;
    }
    if (motion.matches) return;
    card.classList.add('swiping');
    card.style.setProperty('--swipe-x', `${dx}px`);
    card.style.setProperty('--swipe-y', `${dy * 0.25}px`);
    card.style.setProperty('--swipe-angle', `${clamp(dx * 0.075, -12, 12)}deg`);
  }, { passive: true });
  const endSwipe = e => {
    if (gesture?.id !== e.pointerId) return;
    const { x, y, horizontal } = gesture;
    const dx = e.clientX - x;
    const dy = e.clientY - y;
    gesture = null;
    const horizontalRelease = e.type === 'pointerup' && Math.abs(dx) > Math.abs(dy) * 1.5;
    if (horizontal || (horizontalRelease && Math.abs(dx) > 50)) blockClickUntil = performance.now() + 400;
    if (horizontalRelease && Math.abs(dx) > 50 && canAdvanceResult()) advanceResult(Math.sign(dx));
    else resetCardSwipe(horizontal);
  };
  window.addEventListener('pointerup', endSwipe, { passive: true });
  window.addEventListener('pointercancel', endSwipe, { passive: true });
  view.addEventListener('click', e => {
    if (e.detail && performance.now() < blockClickUntil) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);

  card.addEventListener('click', event => {
    if (session.batchOpening) return;
    const target = cardTarget(event);
    if (target.closest('[data-more-tags]')) { allTags(); return; }
    if (target.closest('[data-life-rank]')) { lifeDetails(session.viewed); return; }
    const tag = target.closest('[data-ability]');
    if (tag) abilityDetails(Number(tag.dataset.ability));
    const attribute = target.closest('[data-attribute]');
    if (attribute) attributeDetails(Number(attribute.dataset.attribute));
  });

  dialog.addEventListener('click', event => {
    const tag = event.target.closest('#dialogBody [data-ability]');
    if (tag) {
      const fromList = Boolean(event.target.closest('.all-tags'));
      abilityDetails(Number(tag.dataset.ability), fromList ? allTags : null);
    }
  });
}
