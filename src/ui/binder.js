// Collection binder grid, rarity/favorites filtering, attribute sorting, and pagination.

import { icon, sfx } from '../audio/synth.js';
import { RARITIES, personKey } from '../core/population.js';
import { number } from '../core/prng.js';
import { cardSummary, loadCollectedPerson, save } from '../core/storage.js';
import { LANG } from '../i18n/index.js';
import { portrait } from '../render/portraits.js';
import { session } from '../state/session.js';
import { byId } from '../utils/dom.js';
import { birthplaceMarkup, cardGradeMarkup, nameOf, renderPerson, safeHtml, serialMarkup, toggleFavorite, updateFavoriteButton } from './card-view.js';
import { mainViewport, show, tabScroll } from './router.js';

const BINDER_PAGE = 20;
const tierFilter = byId('tierFilter');
const binderSortSelect = byId('binderSort');

let binderFilter = false;
let binderTier = null;
let binderPage = 0;

const binderSortLabels = {
  zh: ['图鉴排序', '从高到低排序', '最新收录', '体质', '智力', '幸福', '名气', '相貌', '运气', '一生寿命'],
  en: ['Sort collection', 'Sort highest first', 'Newest', 'Physique', 'Intellect', 'Happiness', 'Fame', 'Looks', 'Luck', 'Lifespan'],
  'zh-Hant': ['圖鑑排序', '從高到低排序', '最新收錄', '體質', '智力', '幸福', '名氣', '相貌', '運氣', '一生壽命'],
  ja: ['図鑑の並べ替え', '数値が高い順', '入手が新しい順', '体力', '知力', '幸福', '名声', '容姿', '運', '寿命'],
  ko: ['도감 정렬', '높은 순으로 정렬', '최근 획득순', '체력', '지능', '행복', '명성', '외모', '운', '수명'],
  es: ['Ordenar colección', 'Ordenar de mayor a menor', 'Más recientes', 'Físico', 'Inteligencia', 'Felicidad', 'Fama', 'Aspecto', 'Suerte', 'Longevidad'],
  pt: ['Ordenar coleção', 'Ordenar do maior para o menor', 'Mais recentes', 'Condição física', 'Inteligência', 'Felicidade', 'Fama', 'Aparência', 'Sorte', 'Longevidade'],
  fr: ['Trier la collection', 'Trier par ordre décroissant', 'Les plus récentes', 'Condition physique', 'Intelligence', 'Bonheur', 'Renommée', 'Apparence', 'Chance', 'Longévité'],
  de: ['Sammlung sortieren', 'Absteigend sortieren', 'Neueste zuerst', 'Kondition', 'Intelligenz', 'Glücksempfinden', 'Ruhm', 'Aussehen', 'Fortune', 'Lebensdauer'],
  it: ['Ordina la collezione', 'Ordina dal valore più alto', 'Più recenti', 'Forma fisica', 'Intelligenza', 'Felicità', 'Fama', 'Aspetto', 'Fortuna', 'Longevità'],
  ru: ['Сортировка коллекции', 'По убыванию', 'Сначала новые', 'Физическая форма', 'Интеллект', 'Счастье', 'Известность', 'Внешность', 'Удача', 'Продолжительность жизни'],
  ar: ['ترتيب المجموعة', 'الترتيب من الأعلى إلى الأدنى', 'الأحدث أولًا', 'اللياقة', 'الذكاء', 'السعادة', 'الشهرة', 'المظهر', 'الحظ', 'العمر الكلي'],
  hi: ['संग्रह का क्रम', 'ऊँचे से नीचे क्रम में', 'सबसे नई पहले', 'शारीरिक क्षमता', 'बुद्धि', 'खुशी', 'प्रसिद्धि', 'रूप', 'किस्मत', 'जीवनकाल'],
  id: ['Urutkan koleksi', 'Urutkan dari yang tertinggi', 'Terbaru', 'Fisik', 'Kecerdasan', 'Kebahagiaan', 'Ketenaran', 'Penampilan', 'Keberuntungan', 'Usia hidup'],
  tr: ['Koleksiyonu sırala', 'Yüksekten düşüğe sırala', 'En yeniler', 'Fiziksel güç', 'Zekâ', 'Mutluluk', 'Şöhret', 'Görünüş', 'Şans', 'Yaşam süresi'],
  vi: ['Sắp xếp bộ sưu tập', 'Sắp xếp từ cao xuống thấp', 'Mới nhận nhất', 'Thể chất', 'Trí tuệ', 'Hạnh phúc', 'Danh tiếng', 'Ngoại hình', 'May mắn', 'Tuổi thọ'],
  th: ['จัดเรียงคอลเลกชัน', 'เรียงจากมากไปน้อย', 'ได้รับล่าสุด', 'สภาพร่างกาย', 'สติปัญญา', 'ความสุข', 'ชื่อเสียง', 'รูปลักษณ์', 'โชค', 'อายุขัย'],
};

export function paintBinderSort() {
  const selection = binderSortSelect.value || '0';
  const [label, hint, ...options] = binderSortLabels[LANG];
  binderSortSelect.setAttribute('aria-label', label);
  binderSortSelect.title = hint;
  binderSortSelect.replaceChildren(...options.map((name, i) => new Option(name, String(i))));
  binderSortSelect.value = selection;
}

function updateBinderCount() {
  byId('binderCount').textContent = `已收录 ${number(save.keys.length)} 张卡 · ${number(save.favorites.length)} 张已收藏`;
}

export function renderBinder() {
  const list = byId('binderList');
  const favored = new Set(save.favorites);
  let keys = binderFilter ? save.keys.filter(key => favored.has(key)) : save.keys;
  if (binderTier !== null) keys = keys.filter(key => cardSummary(key).tier === binderTier);
  const sortIndex = Number(binderSortSelect.value) - 1;
  const ordered = keys.slice().reverse();
  if (sortIndex >= 0) {
    ordered.sort((a, b) => cardSummary(b).values[sortIndex] - cardSummary(a).values[sortIndex]);
  }
  tierFilter.classList.toggle('active', binderTier !== null);
  tierFilter.querySelectorAll('button').forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.tier) === binderTier)));
  byId('allTab').setAttribute('aria-pressed', String(!binderFilter));
  byId('favoritesTab').setAttribute('aria-pressed', String(binderFilter));
  updateBinderCount();

  const pages = Math.max(1, Math.ceil(keys.length / BINDER_PAGE));
  binderPage = Math.min(binderPage, pages - 1);
  const pager = byId('binderPager');
  pager.hidden = pages <= 1;
  pager.innerHTML = `<button type="button" data-page="-1" aria-label="上一页" ${binderPage ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span><b>${binderPage + 1}</b> / ${pages}</span><button type="button" data-page="1" aria-label="下一页" ${binderPage < pages - 1 ? '' : 'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;

  if (keys.length === 0) {
    list.innerHTML = `<p class="empty">${binderFilter ? '暂无收藏' : '暂无卡片'}</p>`;
    return;
  }
  const start = binderPage * BINDER_PAGE;
  const people = ordered.slice(start, start + BINDER_PAGE).map(loadCollectedPerson);
  list.innerHTML = people.map((p, i) => {
    const key = personKey(p);
    const active = favored.has(key);
    const label = active ? '取消收藏' : '收藏档案';
    return `<article class="binder-card rarity-frame ${RARITIES[p.tier].key}" style="--i:${Math.min(i, 12)}">
      <button type="button" class="binder-open" data-person="${key}">
        <span class="thumb"><canvas width="336" height="176" aria-hidden="true"></canvas></span>
        <span class="binder-meta"><strong>${safeHtml(nameOf(p))}</strong><small>${birthplaceMarkup(p)} · <span>${Math.floor(p.age / 12) || p.age}${p.age >= 12 ? '岁' : '个月'}</span></small></span>
      </button>
      <div class="portrait-meta binder-portrait-meta">${serialMarkup(p)}${cardGradeMarkup(p, key)}</div>
      <button type="button" class="binder-favorite favorite" data-favorite="${key}" aria-pressed="${active}" aria-label="${label}" title="${label}">${icon('heart')}</button>
    </article>`;
  }).join('');
  list.querySelectorAll('canvas').forEach((canvas, i) => portrait(canvas, people[i]));
}

function showBinder() {
  renderBinder();
  show('binder');
}

export function initBinder() {
  session.onShowBinder = showBinder;
  tierFilter.innerHTML = RARITIES.map((rarity, tier) => `<button type="button" class="rarity ${rarity.key}" data-tier="${tier}" aria-pressed="false">${rarity.key}</button>`).join('');
  document.addEventListener('langchange', paintBinderSort);

  byId('binderButton').addEventListener('click', () => {
    if (session.opening || session.batchOpening || session.chestBusy || session.screen === 'binder') return;
    sfx('nav');
    showBinder();
  });
  byId('allTab').addEventListener('click', () => { sfx('tick'); binderFilter = false; binderPage = 0; renderBinder(); });
  byId('favoritesTab').addEventListener('click', () => { sfx('tick'); binderFilter = true; binderPage = 0; renderBinder(); });
  tierFilter.addEventListener('click', event => {
    const button = event.target.closest('[data-tier]');
    if (!button) return;
    const tier = Number(button.dataset.tier);
    sfx('tick');
    binderTier = binderTier === tier ? null : tier;
    binderPage = 0;
    renderBinder();
  });
  binderSortSelect.addEventListener('change', () => {
    sfx('tick');
    binderPage = 0;
    binderSortSelect.toggleAttribute('data-sorted', binderSortSelect.value !== '0');
    renderBinder();
    mainViewport.scrollTop = 0;
    tabScroll.binder = 0;
  });
  byId('binderPager').addEventListener('click', event => {
    const b = event.target.closest('[data-page]');
    if (!b || b.disabled) return;
    sfx('tick');
    binderPage += Number(b.dataset.page);
    renderBinder();
    mainViewport.scrollTop = 0;
    tabScroll.binder = 0;
  });
  byId('binderList').addEventListener('click', event => {
    const favorite = event.target.closest('[data-favorite]');
    if (favorite) {
      const active = toggleFavorite(favorite.dataset.favorite, favorite);
      if (binderFilter && !active) {
        renderBinder();
        byId('favoritesTab').focus({ preventScroll: true });
      } else {
        updateFavoriteButton(favorite, active);
        updateBinderCount();
      }
      return;
    }
    const entry = event.target.closest('[data-person]');
    if (entry) {
      sfx('flip');
      renderPerson(loadCollectedPerson(entry.dataset.person), 'binder');
    }
  });
}
