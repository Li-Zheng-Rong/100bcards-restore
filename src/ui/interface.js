// Core interface views, card & radar rendering, binder, shared dialogs, and card swipe.

import { AC, icon, motion, sfx } from '../audio/synth.js';
import { lifespanPlacement, scorePlacement } from '../core/packs.js';
import { ABILITIES, RARITIES, TOTAL, calendar, clamp, historicalById, lifespanTier, loadPerson, number, personKey, randomFor } from '../core/population.js';
import { BASIC_PACK, cardSummary, isNamesakeCard, loadCollectedPerson, save, storageIssue, storeSave } from '../core/storage.js';
import { family } from '../core/wishes.js';
import { LANG, toHant, trNode } from '../i18n/index.js';
import { DOT_COLORS, cardCenter, ceremony, clearMouthFx, clearTransientFx, ctaRow, emit, endCeremony, fx, ring, setupTwinkles, sizeFx } from '../render/fx.js';
import { hidePackFallback, initPack3d, kickMini, labelWarmTimer, markPackLayoutDirty, mobileRender, pack3d, packLabels, paintPackTextures, showPackFallback, swap3d, wakePack } from '../render/pack3d.js';
import { TAU, drawCardBack, paperTexture, portrait } from '../render/portraits.js';
import { cancelChestFlights, chestBusy, clearTrophyText } from './level-chest.js';
import { batchOpening, batchVisualFinished, opening, prepareNext, progress, revealQueue, revealTotal, setTear, waitForBatchCue } from './pack-opener.js';
import { shownCount, tray } from './tray.js';
import { checkTrophies } from './trophies.js';
import { byId } from '../utils/dom.js';

/* ---------- interface ---------- */
function formatAge(months){
  if(months<12)return `<strong>${months}</strong>个月`;
  const years=Math.floor(months/12),rest=months%12;
  return `<strong>${years}</strong>岁${rest?rest+'个月':''}`;
}
function formatRemaining(months){
  if(months<12)return `<strong>${months}</strong>个月`;
  return `<strong>${Math.floor(months/12)}</strong>年${months%12?months%12+'个月':''}`;
}
const safe=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

function birthplaceMarkup(p){
  return `<bdi>出生于${safe(p.nation||p.place)}</bdi>`;
}
function birthLabel(p){
  const hist=p.historical;
  if(!hist)return calendar(p.birth);
  return calendar(p.birth)+(hist.birthDetail?hist.birthDetail+'月'+(hist.birthDay?hist.birthDay+'日':''):'');
}
export const badge=tier=>tier?`<span class="rarity ${RARITIES[tier].key}">${RARITIES[tier].key}</span>`:'';
function cardGrade({tier,score},key=''){
  const grade=RARITIES[tier].key;
  return `<button type="button" class="rarity card-grade ${grade}" data-score-rank="${key}" aria-label="${grade} ${score}，查看卡片排名">${grade}<strong>${score}</strong></button>`;
}
const serial=p=>`<span class="serial">NO. ${String(p.id).padStart(11,'0')}</span>`;
const views={home:byId('homeView'),result:byId('resultView'),binder:byId('binderView'),market:byId('marketView'),trophy:byId('trophyView')};
export const stage=byId('stage'),pouch=byId('pouch'),card=byId('personCard'),cardStage=byId('cardStage'),dialog=byId('dialog'),packWrap=byId('packWrap');
export let screen='home',viewed=null,resultSource='home',binderReturn=null,binderFilter=false,binderTier=null,binderPage=0,returnFocus=null;
const BINDER_PAGE=20;
export const baseBatchButton=byId('baseBatchButton'),BATCH_UNLOCK_LEVEL=20;
export const canBatchOpen=()=>save.level.lv>=BATCH_UNLOCK_LEVEL&&save.currentPack===BASIC_PACK&&shownCount(BASIC_PACK)>0;
export function updateBaseBatchButton(){baseBatchButton.hidden=!canBatchOpen();}
const tierFilter=byId('tierFilter'),binderSortSelect=byId('binderSort');
const binderSortLabels={
  zh:['图鉴排序','从高到低排序','最新收录','体质','智力','幸福','名气','相貌','运气','一生寿命'],
  "en":["Sort collection", "Sort highest first", "Newest", "Physique", "Intellect", "Happiness", "Fame", "Looks", "Luck", "Lifespan"],
  "zh-Hant":["圖鑑排序", "從高到低排序", "最新收錄", "體質", "智力", "幸福", "名氣", "相貌", "運氣", "一生壽命"],
  "ja":["図鑑の並べ替え", "数値が高い順", "入手が新しい順", "体力", "知力", "幸福", "名声", "容姿", "運", "寿命"],
  "ko":["도감 정렬", "높은 순으로 정렬", "최근 획득순", "체력", "지능", "행복", "명성", "외모", "운", "수명"],
  "es":["Ordenar colección", "Ordenar de mayor a menor", "Más recientes", "Físico", "Inteligencia", "Felicidad", "Fama", "Aspecto", "Suerte", "Longevidad"],
  "pt":["Ordenar coleção", "Ordenar do maior para o menor", "Mais recentes", "Condição física", "Inteligência", "Felicidade", "Fama", "Aparência", "Sorte", "Longevidade"],
  "fr":["Trier la collection", "Trier par ordre décroissant", "Les plus récentes", "Condition physique", "Intelligence", "Bonheur", "Renommée", "Apparence", "Chance", "Longévité"],
  "de":["Sammlung sortieren", "Absteigend sortieren", "Neueste zuerst", "Kondition", "Intelligenz", "Glücksempfinden", "Ruhm", "Aussehen", "Fortune", "Lebensdauer"],
  "it":["Ordina la collezione", "Ordina dal valore più alto", "Più recenti", "Forma fisica", "Intelligenza", "Felicità", "Fama", "Aspetto", "Fortuna", "Longevità"],
  "ru":["Сортировка коллекции", "По убыванию", "Сначала новые", "Физическая форма", "Интеллект", "Счастье", "Известность", "Внешность", "Удача", "Продолжительность жизни"],
  "ar":["ترتيب المجموعة", "الترتيب من الأعلى إلى الأدنى", "الأحدث أولًا", "اللياقة", "الذكاء", "السعادة", "الشهرة", "المظهر", "الحظ", "العمر الكلي"],
  "hi":["संग्रह का क्रम", "ऊँचे से नीचे क्रम में", "सबसे नई पहले", "शारीरिक क्षमता", "बुद्धि", "खुशी", "प्रसिद्धि", "रूप", "किस्मत", "जीवनकाल"],
  "id":["Urutkan koleksi", "Urutkan dari yang tertinggi", "Terbaru", "Fisik", "Kecerdasan", "Kebahagiaan", "Ketenaran", "Penampilan", "Keberuntungan", "Usia hidup"],
  "tr":["Koleksiyonu sırala", "Yüksekten düşüğe sırala", "En yeniler", "Fiziksel güç", "Zekâ", "Mutluluk", "Şöhret", "Görünüş", "Şans", "Yaşam süresi"],
  "vi":["Sắp xếp bộ sưu tập", "Sắp xếp từ cao xuống thấp", "Mới nhận nhất", "Thể chất", "Trí tuệ", "Hạnh phúc", "Danh tiếng", "Ngoại hình", "May mắn", "Tuổi thọ"],
  "th":["จัดเรียงคอลเลกชัน", "เรียงจากมากไปน้อย", "ได้รับล่าสุด", "สภาพร่างกาย", "สติปัญญา", "ความสุข", "ชื่อเสียง", "รูปลักษณ์", "โชค", "อายุขัย"],
};
export function paintBinderSort(){
  const selection=binderSortSelect.value||'0';
  const [label,hint,...options]=binderSortLabels[LANG];
  binderSortSelect.setAttribute('aria-label',label);
  binderSortSelect.title=hint;
  // The option nodes are already localized; they are not part of the shared translation dictionary.
  binderSortSelect.replaceChildren(...options.map((name,i)=>new Option(name,String(i))));
  binderSortSelect.value=selection;
}
document.addEventListener('langchange',paintBinderSort);
tierFilter.innerHTML=RARITIES.map((rarity,tier)=>`<button type="button" class="rarity ${rarity.key}" data-tier="${tier}" aria-pressed="false">${rarity.key}</button>`).join('');
function collectionStats(key){return cardSummary(key);}
function keyTier(key){return collectionStats(key).tier;}

export const mainViewport=document.querySelector('#frame>main'),sharedDock=byId('sharedDock');
export const tabIds={home:'homeButton',binder:'binderButton',trophy:'trophyButton',market:'marketButton'};
const tabScroll={home:0,binder:0,trophy:0,market:0};
export function updateSharedDock(target){
  const isTab=Object.prototype.hasOwnProperty.call(tabIds,target);
  document.documentElement.classList.toggle('tab-layout',isTab);
  sharedDock.hidden=!isTab;
  for(const [key,id] of Object.entries(tabIds)){
    const button=byId(id),active=key===target;
    button.classList.toggle('selected',active);
    if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');
  }
}
export function show(target){
  const previous=screen;
  if(target!==previous&&Object.prototype.hasOwnProperty.call(tabIds,previous))tabScroll[previous]=mainViewport.scrollTop;
  if(target!==screen){clearTransientFx();if(screen==='home'){clearTrophyText();swap3d.finish?.();clearMouthFx();if(typeof cancelChestFlights==='function')cancelChestFlights();}if(screen==='result')endCeremony();}
  if(screen==='home'&&target!=='home'){
    views.home.classList.add('home-entered');
    for(const slot of tray.children)slot.classList.remove('tray-new','landed');
    clearTimeout(labelWarmTimer);
  }
  if(target==='home'&&screen!=='home'){pack3d.spin=1;pack3d.flyStart=0;}
  screen=target;document.body.dataset.screen=target;
  for(const key of Object.keys(views))views[key].hidden=key!==target;
  updateSharedDock(target);
  if(target!==previous){if(window.scrollY)window.scrollTo(0,0);const nextScroll=tabScroll[target]??0;if(mainViewport.scrollTop!==nextScroll)mainViewport.scrollTop=nextScroll;}
  if(target==='home')wakePack();
  kickMini();
}
function updateSound(){
  const button=byId('soundButton');
  const label=save.sound?'关闭音效':'开启音效';
  button.innerHTML=icon(save.sound?'sound':'mute');
  button.setAttribute('aria-label',label);button.title=label;
}
let freshTimer=0;
export function counters(){
  const count=`已开启 <strong>${number(save.draws)}</strong> 包`;
  const suffix=storageIssue?' · 当前浏览器未能保存进度':'';
  byId('homeCount').innerHTML=count+suffix;
  {const fresh=!save.draws&&!save.keys.length,body=document.body.classList; // a new player's home fills in two seconds after the first pack opens
    if(fresh)body.add('fresh');else if(body.contains('fresh')&&!freshTimer)freshTimer=setTimeout(()=>body.remove('fresh'),2000);}
}
function updateFavoriteButton(button,active){
  const label=active?'取消收藏':'收藏档案';
  button.setAttribute('aria-pressed',String(active));
  button.setAttribute('aria-label',label);
  button.title=label;
}
function favoriteState(){
  const button=byId('favoriteButton');
  updateFavoriteButton(button,!!viewed&&save.favorites.includes(personKey(viewed)));
}
function toggleFavorite(key,button){
  const index=save.favorites.indexOf(key);
  const active=index===-1;
  if(active){
    save.favorites.push(key);sfx('fav');
    if(button){
      button.classList.remove('pop');void button.offsetWidth;button.classList.add('pop');
      const r=button.getBoundingClientRect();
      emit(r.x+r.width/2,r.y+r.height/2,12,{colors:['#ff8fb4','#ffd0e0','#ffffff'],spread:TAU,speed:[40,170],life:[.35,.75],size:[.8,1.8],gravity:120,drag:2.4});
    }
  }else{save.favorites.splice(index,1);sfx('unfav');}
  storeSave();counters();
  return active;
}
const exceededPercent=rank=>((TOTAL-rank)*100/TOTAL).toFixed(2);
const radarSlope=Math.sqrt(3)/2;
const RADAR_DIRECTIONS=[[0,-1],[radarSlope,-.5],[radarSlope,.5],[0,1],[-radarSlope,.5],[-radarSlope,-.5]];
const RADAR_LABELS=[[50,5.5],[87,31],[87,69],[50,94.5],[13,69],[13,31]];
const RADAR_ATTRIBUTE_ORDER=[0,1,2,3,5,4];
function radarMarkup(attributes){
  const axesAttributes=RADAR_ATTRIBUTE_ORDER.map(index=>attributes[index]);
  const peak=Math.max(...axesAttributes.map(item=>item.score));
  const full=peak>100?45:58;
  const reach=score=>score<=100?full*Math.max(0,score)/100:full+(58-full)*Math.min(1,(score-100)/80);
  const point=(axis,score)=>{
    const [x,y]=RADAR_DIRECTIONS[axis],radius=reach(score);
    return [(120+x*radius).toFixed(2),(80+y*radius).toFixed(2)];
  };
  const ring=value=>RADAR_DIRECTIONS.map((_,i)=>point(i,value).join(',')).join(' ');
  const grids=[25,50,75,100].map(value=>`<polygon class="radar-grid${value===100?' radar-limit':''}" points="${ring(value)}"/>`).join('');
  const axes=RADAR_DIRECTIONS.map((_,i)=>{
    const [x,y]=point(i,Math.max(100,axesAttributes[i].score));
    return `<line class="radar-axis" x1="120" y1="80" x2="${x}" y2="${y}"/>`;
  }).join('');
  const vertices=axesAttributes.map(({score},i)=>point(i,score));
  const dots=vertices.map(([x,y],i)=>`<circle class="radar-dot ${RARITIES[axesAttributes[i].tier].key}" cx="${x}" cy="${y}" r="${axesAttributes[i].tier?3.4:2.4}"/>`).join('');
  const buttons=axesAttributes.map(({name,score,rank,tier},i)=>{
    const [x,y]=RADAR_LABELS[i];
    const rarity=RARITIES[tier].key,level=tier?`，${rarity}级`:'';
    return `<button type="button" class="radar-label ${rarity}" data-attribute="${RADAR_ATTRIBUTE_ORDER[i]}" style="--label-x:${x}%;--label-y:${y}%" aria-label="${name}，${score} 分${level}，超越了 ${exceededPercent(rank)}% 的人类，查看排名"><span>${name}</span><span class="radar-readout"><b>${score}</b>${badge(tier)}</span></button>`;
  }).join('');
  return `<div class="attributes"><div class="radar" role="group" aria-label="六项属性雷达图"><svg viewBox="0 0 240 160" aria-hidden="true">${grids}${axes}<polygon class="radar-shape" points="${vertices.map(vertex=>vertex.join(',')).join(' ')}"/>${dots}</svg>${buttons}</div></div>`;
}
let fitCardSig='';
function fitCardText(force=false){
  const content=card.querySelector('.record-content');
  if(!content)return;
  const cw=content.clientWidth,ch=content.clientHeight;
  if(!ch)return;
  const sig=`${viewed?personKey(viewed):''}|${LANG}|${Math.round(cw)}x${Math.round(ch)}`;
  if(!force&&sig===fitCardSig)return;
  fitCardSig=sig;
  const last=content.lastElementChild;
  if(!last)return;
  const limit=ch-(parseFloat(getComputedStyle(content).paddingBottom)||0);
  const bottom=()=>last.offsetTop+last.offsetHeight;
  const setScale=step=>card.style.setProperty('--card-font-scale',Math.max(.66,step/25));
  if(card.style.getPropertyValue('--card-font-scale'))card.style.removeProperty('--card-font-scale');
  if(bottom()<=limit+2)return;
  // Measure the content's natural height without the radar row taking up unused space.
  card.classList.add('measuring-text');
  const nat=bottom();
  if(nat<=limit+2){
    card.classList.remove('measuring-text');
    return;
  }
  let low=16,high=25;
  const guess=Math.max(17,Math.min(24,Math.floor(25*Math.sqrt(limit/Math.max(1,nat)))));
  setScale(guess);
  if(bottom()<=limit+2)low=guess;
  else high=guess;
  while(high-low>1){
    const step=Math.floor((low+high)/2);
    setScale(step);
    if(bottom()<=limit+2)low=step;
    else high=step;
  }
  setScale(low);
  card.classList.remove('measuring-text');
}
const tagMarkup=tag=>{const rarity=RARITIES[tag.tier].key;return `<button class="ability-tag ${rarity}" data-ability="${tag.i}"><b>${rarity}</b><span>${ABILITIES[tag.i].name}</span></button>`;};
// long-word languages fit two talents to a row
const tagsPerRow=()=>['zh','zh-Hant','ja','ko'].includes(LANG)?3:2;
function allTags(){
  if(!viewed)return;
  openDialog('天赋',`<div class="tag-row all-tags${tagsPerRow()===2?' two':''}">${viewed.tags.map(tagMarkup).join('')}</div>`);
}
const UR_MOTES=Array.from({length:16},(_,i)=>{const r=randomFor(77+i,0x51);return `<i class="${r()<.35?'star':''}" style="--x:${(4+r()*92).toFixed(1)}%;--d:${(5+r()*5).toFixed(2)}s;--t:${(-r()*10).toFixed(2)}s;--s:${(.6+r()*.9).toFixed(2)};--h:${Math.floor(r()*360)}deg;--w:${((r()-.5)*24).toFixed(1)}px"></i>`;}).join('');
// famous people keep their own name outside Chinese
export function nameOf(p){
  if((LANG==='zh'||LANG==='zh-Hant')&&p.profile==='japan'&&!p.historical&&p.name!==save.nameOverrides?.[personKey(p)]){
    const [given,family]=p.name.split('·');
    if(family)return family+given;
  }
  if(LANG==='ja'&&p.historical&&/^(CN|JP|KR|KP|TW|HK|MO)$/.test(p.historical.country))return toHant(p.name);
  return !LANG.startsWith('zh')&&p.historical?historicalById.get(p.id)?.[16]??p.name:p.name;
}
export function renderPerson(p,source,animate=false,cue=null){
  viewed=p;resultSource=source;
  {const owner=save.pastLives?.[personKey(p)],line=byId('pastLine');line.hidden=!owner;line.textContent=owner?owner+'的前世是：':'';}
  endCeremony();
  const batch=source==='batch',quick=batch&&p.tier<3;
  const reveal=animate&&!quick&&!motion.matches;
  const shown=tagsPerRow();
  const tags=p.tags.slice(0,shown).map(tagMarkup).join('')+(p.tags.length>shown?`<button class="ability-more" data-more-tags>查看更多<b>${p.tags.length}</b></button>`:'');
  const historical=p.historical;
  const lifeKnown=p.life!==null;
  const lifeTier=lifespanTier(p.life);
  const lifeRarity=RARITIES[lifeTier].key;
  const ageApprox='';
  const origin=birthplaceMarkup(p)+(p.era?` · <span>${safe(p.era)}</span>`:'');
  const role=p.role?' · '+safe(p.role):'';
  const grade=RARITIES[p.tier].key;
  cardStage.className='card-stage '+grade+(reveal?'':' lit')+(quick?' batch-rarity':'');
  card.className=`card rarity-frame ${grade}${reveal?' hold':''}${quick?' batch-flip':''}`;
  renderCardStack(source==='home'&&revealTotal>1?revealTotal:0,reveal);
  card.innerHTML=`<div class="card-body">${[1,2,3].map(z=>`<i class="edge" style="--z:-${z}px"></i>`).join('')}${reveal&&p.tier?'<div class="card-back" aria-hidden="true"></div>':''}<div class="card-inner">${reveal&&p.tier===4?'<div class="foil-skin" aria-hidden="true"><i></i></div>':''}${p.tier===3?`<div class="twinkles" aria-hidden="true">${'<i></i>'.repeat(11)}</div>`:''}${p.tier===4?`<div class="ur-motes" aria-hidden="true">${UR_MOTES}</div>`:''}<div class="portrait"><canvas width="672" height="352" aria-hidden="true"></canvas><div class="portrait-meta">${serial(p)}</div></div>
    <div class="record"><div class="record-content"><div class="name-row"><span class="rarity name-grade ${grade}">${grade}</span><h2 id="personName" tabindex="-1">${safe(nameOf(p))}</h2><span class="card-score" aria-label="${p.score} 分">${p.score}</span></div><p class="origin"><span>${birthLabel(p)}出生</span> · ${origin}<br>${calendar(p.year)} · ${p.female?'女':'男'}${role}</p>
    <dl class="life"><div><dt>抽到时</dt><dd>${formatAge(p.age)}</dd></div><div><dt>还能活</dt><dd>${lifeKnown?ageApprox+formatRemaining(p.remaining):'—'}</dd></div><div class="life-span ${lifeTier?'rare-life '+lifeRarity:''}"><dt><button type="button" class="life-rank-trigger" data-life-rank aria-label="一生寿命，查看寿命排名">一生寿命${badge(lifeTier)}</button></dt><dd>${lifeKnown?ageApprox+formatAge(p.life):'未详'}</dd></div></dl>
    ${lifeKnown?`<div class="life-line ${lifeTier?lifeRarity:''}" role="progressbar" aria-label="已度过的寿命" aria-valuenow="${Math.round(100*p.age/p.life)}"><i style="width:${(100*p.age/p.life).toFixed(2)}%"></i></div>`: ''}
    ${p.wish?`<p class="wish"><b>此时的愿望</b>「${safe(p.wish)}」</p>`:''}
    ${radarMarkup(p.attributes)}
    <div class="tags-heading"><strong>天赋</strong></div>${tags?`<div class="tag-row${shown===2?' two':''}">${tags}</div>`:`<p class="no-rare">无</p>`}</div></div></div></div>`;
  if(LANG!=='zh')trNode(card);
  if(reveal&&p.tier)prepareCardBackArt();
  const portraitBox=card.querySelector('.portrait'),baseCanvas=portraitBox.querySelector('canvas');
  portrait(baseCanvas,p);
  byId('resultBackLabel').textContent=source==='binder'?'返回图鉴':source==='gift'?'返回':'返回开包';
  updateAgain(source);
  ctaRow.hidden=source==='binder'||source==='gift'||batchOpening;
  card.inert=batchOpening;
  byId('favoriteButton').disabled=batchOpening;
  byId('shareRow').hidden=source!=='binder'||isNamesakeCard(personKey(p));
  if(card.style.getPropertyValue('--card-font-scale'))card.style.removeProperty('--card-font-scale');
  fitCardSig='';
  favoriteState();counters();show('result');
  fitCardText(true);
  if(!batchOpening)byId('personName').focus({preventScroll:true});
  setupTwinkles();
  ctaRow.classList.toggle('waiting',reveal);
  if(reveal)ceremony(p,cue);
  else if(batch&&cue){
    if(quick)batchRarityParticles(p.tier);
    sfx('reveal',p.tier,cue);
    waitForBatchCue(cue);
    batchVisualFinished(cue,true);
  }else if(quick)batchRarityParticles(p.tier);
  else if(source==='home'&&!revealQueue.length)checkTrophies();
}
function batchRarityParticles(tier){
  if(!tier||motion.matches)return;
  const [,y,rect]=cardCenter();
  // Small, short-lived sparks flank the card while the text stays readable.
  for(const [x,direction] of [[rect.left,Math.PI],[rect.right,0]]){
    emit(x,y,tier===2?14:6,{colors:DOT_COLORS[tier],angle:direction,spread:1.8,
      speed:[25,105],life:[.21,.34],size:[1.4,3.2],gravity:-28,drag:2.2,jitter:rect.width*.5});
  }
}
if(typeof ResizeObserver==='function')new ResizeObserver(()=>fitCardText(false)).observe(card);
else addEventListener('resize',()=>fitCardText(false));
document.fonts?.addEventListener('loadingdone',()=>fitCardText(true));
// Lenticular frame follows the card's turn (--mx runs from 130% at rest to below 0% fully turned).
let lentBox=null;
function startLenticular(box){
  const first=!lentBox;lentBox=box;
  if(!first)return;
  const step=()=>{
    if(!lentBox?.isConnected||screen!=='result'){lentBox=null;return;}
    const body=lentBox.closest('.card-body');
    const mx=parseFloat(getComputedStyle(body).getPropertyValue('--mx'));
    const t=Number.isFinite(mx)?clamp((105-mx)/85,0,1):0;
    lentBox.style.setProperty('--lt',t.toFixed(3));
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
function tiltCard(event){
  const bounds=card.getBoundingClientRect();
  const x=clamp((event.clientX-bounds.x)/bounds.width,0,1),y=clamp((event.clientY-bounds.y)/bounds.height,0,1);
  clearTimeout(restTimer);card.classList.remove('rest');card.classList.add('tilting');
  card.style.setProperty('--ry',((x-.5)*13).toFixed(2)+'deg');
  card.style.setProperty('--rx',((.5-y)*8).toFixed(2)+'deg');
  card.style.setProperty('--mx',(120-x*150).toFixed(1)+'%');
}
let restTimer=0;
function resetTilt(){
  if(!card.classList.contains('tilting'))return;
  card.classList.remove('tilting');card.classList.add('rest');
  for(const name of ['--rx','--ry','--mx'])card.style.removeProperty(name);
  clearTimeout(restTimer);restTimer=setTimeout(()=>card.classList.remove('rest'),460);
}
card.addEventListener('pointermove',event=>{if(!mobileRender&&!motion.matches&&screen==='result'&&!event.buttons&&!cardStage.classList.contains('advancing'))tiltCard(event);});
for(const type of ['pointerleave','pointerup','pointercancel'])card.addEventListener(type,resetTilt);


function updateBinderCount(){
  byId('binderCount').textContent=`已收录 ${number(save.keys.length)} 张卡 · ${number(save.favorites.length)} 张已收藏`;
}
export function renderBinder(){
  const list=byId('binderList');
  const favored=new Set(save.favorites);
  let keys=binderFilter?save.keys.filter(key=>favored.has(key)):save.keys;
  if(binderTier!==null)keys=keys.filter(key=>keyTier(key)===binderTier);
  const sortIndex=Number(binderSortSelect.value)-1;
  const ordered=keys.slice().reverse();
  if(sortIndex>=0){
    ordered.sort((a,b)=>collectionStats(b).values[sortIndex]-collectionStats(a).values[sortIndex]);
  }
  tierFilter.classList.toggle('active',binderTier!==null);
  tierFilter.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(Number(button.dataset.tier)===binderTier)));
  byId('allTab').setAttribute('aria-pressed',String(!binderFilter));
  byId('favoritesTab').setAttribute('aria-pressed',String(binderFilter));
  updateBinderCount();
  const pages=Math.max(1,Math.ceil(keys.length/BINDER_PAGE));binderPage=Math.min(binderPage,pages-1);
  const pager=byId('binderPager');pager.hidden=pages<=1;
  pager.innerHTML=`<button type="button" data-page="-1" aria-label="上一页" ${binderPage?'':'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><span><b>${binderPage+1}</b> / ${pages}</span><button type="button" data-page="1" aria-label="下一页" ${binderPage<pages-1?'':'disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  if(keys.length===0){
    list.innerHTML=`<p class="empty">${binderFilter?'暂无收藏':'暂无卡片'}</p>`;
    return;
  }
  const start=binderPage*BINDER_PAGE,people=ordered.slice(start,start+BINDER_PAGE).map(loadCollectedPerson);
  list.innerHTML=people.map((p,i)=>{
    const key=personKey(p),active=favored.has(key);
    const label=active?'取消收藏':'收藏档案';
    return `<article class="binder-card rarity-frame ${RARITIES[p.tier].key}" style="--i:${Math.min(i,12)}">
      <button type="button" class="binder-open" data-person="${key}">
        <span class="thumb"><canvas width="336" height="176" aria-hidden="true"></canvas></span>
        <span class="binder-meta"><strong>${safe(nameOf(p))}</strong><small>${birthplaceMarkup(p)} · <span>${Math.floor(p.age/12)||p.age}${p.age>=12?'岁':'个月'}</span></small></span>
      </button>
      <div class="portrait-meta binder-portrait-meta">${serial(p)}${cardGrade(p,key)}</div>
      <button type="button" class="binder-favorite favorite" data-favorite="${key}" aria-pressed="${active}" aria-label="${label}" title="${label}">${icon('heart')}</button>
    </article>`;
  }).join('');
  list.querySelectorAll('canvas').forEach((canvas,i)=>portrait(canvas,people[i]));
}
function showBinder(){
  renderBinder();show('binder');
}
let dialogBack=null;
export function openDialog(title,html,back=null){
  dialogBack=back;
  const heading=byId('dialogTitle');
  heading.textContent=title;
  byId('dialogBody').innerHTML=html;
  if(!dialog.open){
    returnFocus=document.activeElement;
    dialog.showModal();
    heading.focus({preventScroll:true});
    sfx('sheet');
  }
  dialog.scrollTop=0;
}
function rankPanel(tier,value,place){
  const rarity=RARITIES[tier];
  const head=tier?`<div class="rank-head">${badge(tier)}<span>全人类排名${rarity.rank}</span></div>`:'';
  return `<div class="rank-panel ${rarity.key}">${head}<strong>${value}</strong><small>${place}</small></div>`;
}
function placementDetails(title,tier,value,placement){
  openDialog(title,rankPanel(tier,value,`第 ${number(1+Math.round(placement.above))} 名 / ${number(placement.total)} 人`));
}
function cardScoreDetails(person){
  if(!person)return;
  placementDetails('卡片排名',person.tier,`${person.score} 分`,scorePlacement(person.score));
}
function lifeDetails(person){
  if(!person)return;
  if(person.life===null){
    openDialog('寿命排名','<p>暂无排名</p>');
    return;
  }
  const approximate='';
  placementDetails('寿命排名',lifespanTier(person.life),approximate+formatAge(person.life).replace(/<\/?strong>/g,''),lifespanPlacement(person.life));
}
function rules(){
  openDialog('开包说明','<p>每包一张。点击卡包，或向右拖动封口即可撕开。撕到一半松手会回弹。</p><p>相同编号代表同一人，年龄可不同。</p>');
}
function attributeDetails(index){
  const item=viewed?.attributes[index];
  if(!item)return;
  const rarity=RARITIES[item.tier];
  const percentile=exceededPercent(item.rank);
  openDialog(item.name,rankPanel(item.tier,`${item.score} 分`,`第 ${number(item.rank)} 名 / ${number(TOTAL)} 人`)+`<p>超越了 ${percentile}% 的人类。</p>`);
}
function abilityDetails(i,back=null){
  const tag=viewed?.tags.find(item=>item.i===i);
  if(!tag)return;
  const ability=ABILITIES[i],rarity=RARITIES[tag.tier];
  openDialog(ability.name,rankPanel(tag.tier,`第 ${number(tag.rank)} 名`,`${number(TOTAL)} 人`)+`${tag.early?`<p><b>生得太早</b>　${ability.name}要到 ${ability.since} 年前后才出现。</p>`:''}<p>${ability.description}</p>${ability.examples?`<p><b>可体现于</b>　${ability.examples}</p>`:''}`,back);
}
const cardStack=byId('cardStack');
let cardBackArtStarted=false;
export function prepareCardBackArt(){
  if(cardBackArtStarted)return;
  cardBackArtStarted=true;
  const texture=document.createElement('canvas');
  texture.width=mobileRender?512:720;
  texture.height=mobileRender?1024:1440;
  drawCardBack(texture);
  texture.toBlob(blob=>{
    if(!blob){cardBackArtStarted=false;return;}
    cardStage.style.setProperty('--card-back-art',`url(${URL.createObjectURL(blob)})`);
  });
}
export function renderCardStack(total,faceDown=false){
  const hasStack=total>1,behind=hasStack?revealQueue.length:0;
  cardStage.classList.toggle('with-stack',hasStack);
  cardStage.classList.toggle('stack-pending',hasStack&&faceDown);
  if(!hasStack){
    cardStage.style.removeProperty('--stack-overhang');
    cardStack.replaceChildren();
    return;
  }
  prepareCardBackArt();
  const stepX=Math.min(8,28/(total-1)),stepY=Math.min(12,40/(total-1));
  cardStage.style.setProperty('--stack-step-x',`${stepX}px`);
  cardStage.style.setProperty('--stack-step-y',`${stepY}px`);
  cardStage.style.setProperty('--stack-overhang',`${behind*stepY}px`);
  const sheets=Array.from({length:behind},(_,i)=>{
    const sheet=document.createElement('div');
    sheet.className='stack-sheet';
    sheet.style.setProperty('--stack-depth',behind-i);
    return sheet;
  });
  cardStack.replaceChildren(...sheets);
}

function canAdvanceResult(){
  return screen==='result'&&resultSource!=='binder'&&!batchOpening&&!dialog.open&&
    !ctaRow.classList.contains('waiting')&&!cardStage.classList.contains('advancing');
}
function resetCardSwipe(settle=false){
  card.classList.toggle('swipe-reset',settle);
  card.classList.remove('swiping');
  for(const property of ['--swipe-x','--swipe-y','--swipe-angle'])card.style.removeProperty(property);
}
async function advanceResult(direction=-1){
  if(!canAdvanceResult())return;
  if(!revealQueue.length&&resultSource!=='home'){sfx('tick');prepareNext();return;}
  cardStage.classList.add('advancing');
  sfx(revealQueue.length?'flip':'tick');
  try{
    if(!motion.matches&&typeof card.animate==='function'){
      const start=getComputedStyle(card).transform;
      const exit=direction*(innerWidth+card.offsetWidth)/2;
      const slide=card.animate([
        {transform:start,opacity:1},
        {transform:`translate3d(${exit}px,16px,0) rotate(${direction*13}deg)`,opacity:0},
      ],{duration:220,easing:'cubic-bezier(.18,.65,.37,1)',fill:'forwards'});
      try{await slide.finished;}catch{}finally{slide.cancel();}
    }
  }finally{
    resetCardSwipe();
    cardStage.classList.remove('advancing');
    if(screen==='result'){
      if(revealQueue.length)renderPerson(revealQueue.shift(),'home',true);
      else prepareNext();
    }
  }
}
byId('againButton').addEventListener('click',()=>advanceResult());
{
  const view=views.result;
  let gesture=null,blockClickUntil=0;
  view.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||!canAdvanceResult())return;
    blockClickUntil=0;
    resetCardSwipe();
    gesture={id:e.pointerId,x:e.clientX,y:e.clientY,horizontal:false};
  },{passive:true});
  window.addEventListener('pointermove',e=>{
    if(gesture?.id!==e.pointerId)return;
    const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;
    if(!gesture.horizontal){
      if(Math.max(Math.abs(dx),Math.abs(dy))<9)return;
      if(Math.abs(dx)<=Math.abs(dy)*1.25){gesture=null;return;}
      gesture.horizontal=true;
    }
    if(motion.matches)return;
    card.classList.add('swiping');
    card.style.setProperty('--swipe-x',`${dx}px`);
    card.style.setProperty('--swipe-y',`${dy*.25}px`);
    card.style.setProperty('--swipe-angle',`${clamp(dx*.075,-12,12)}deg`);
  },{passive:true});
  const endSwipe=e=>{
    if(gesture?.id!==e.pointerId)return;
    const {x,y,horizontal}=gesture,dx=e.clientX-x,dy=e.clientY-y;
    gesture=null;
    const horizontalRelease=e.type==='pointerup'&&Math.abs(dx)>Math.abs(dy)*1.5;
    if(horizontal||horizontalRelease&&Math.abs(dx)>50)blockClickUntil=performance.now()+400;
    if(horizontalRelease&&Math.abs(dx)>50&&canAdvanceResult())advanceResult(Math.sign(dx));
    else resetCardSwipe(horizontal);
  };
  window.addEventListener('pointerup',endSwipe,{passive:true});
  window.addEventListener('pointercancel',endSwipe,{passive:true});
  view.addEventListener('click',e=>{
    if(e.detail&&performance.now()<blockClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  },true);
}
byId('resultBack').addEventListener('click',()=>{sfx('nav');resultSource==='binder'?showBinder():prepareNext();});
byId('homeButton').addEventListener('click',()=>{if(opening||chestBusy||screen==='home')return;sfx('nav');prepareNext();});
byId('binderButton').addEventListener('click',()=>{
  if(opening||chestBusy||screen==='binder')return;
  sfx('nav');showBinder();
});
byId('allTab').addEventListener('click',()=>{sfx('tick');binderFilter=false;binderPage=0;renderBinder();});
byId('favoritesTab').addEventListener('click',()=>{sfx('tick');binderFilter=true;binderPage=0;renderBinder();});
tierFilter.addEventListener('click',event=>{
  const button=event.target.closest('[data-tier]');
  if(!button)return;
  const tier=Number(button.dataset.tier);
  sfx('tick');binderTier=binderTier===tier?null:tier;binderPage=0;renderBinder();
});
binderSortSelect.addEventListener('change',()=>{
  sfx('tick');binderPage=0;
  binderSortSelect.toggleAttribute('data-sorted',binderSortSelect.value!=='0');
  renderBinder();mainViewport.scrollTop=0;tabScroll.binder=0;
});
byId('binderPager').addEventListener('click',event=>{const b=event.target.closest('[data-page]');if(!b||b.disabled)return;sfx('tick');binderPage+=Number(b.dataset.page);renderBinder();mainViewport.scrollTop=0;tabScroll.binder=0;});
byId('binderList').addEventListener('click',event=>{
  const favorite=event.target.closest('[data-favorite]');
  if(favorite){
    const active=toggleFavorite(favorite.dataset.favorite,favorite);
    if(binderFilter&&!active){
      renderBinder();
      byId('favoritesTab').focus({preventScroll:true});
    }else{
      updateFavoriteButton(favorite,active);
      updateBinderCount();
    }
    return;
  }
  const entry=event.target.closest('[data-person]');
  if(entry){sfx('flip');renderPerson(loadCollectedPerson(entry.dataset.person),'binder');}
});
byId('favoriteButton').addEventListener('click',event=>{
  if(!viewed||batchOpening)return;
  toggleFavorite(personKey(viewed),event.currentTarget);
  favoriteState();
});
byId('soundButton').addEventListener('click',()=>{
  save.sound=!save.sound;storeSave();updateSound();counters();
  if(save.sound)sfx('tick');
  else if(AC)AC.suspend().catch(()=>{});
});
function cardTarget(event){
  if(event.target.closest('button'))return event.target;
  const x=event.clientX,y=event.clientY;
  let best=null,area=Infinity;
  for(const button of card.querySelectorAll('button')){
    const r=button.getBoundingClientRect();
    if(x>=r.left-3&&x<=r.right+3&&y>=r.top-3&&y<=r.bottom+3&&r.width*r.height<area){best=button;area=r.width*r.height;}
  }
  return best??event.target;
}
card.addEventListener('click',event=>{
  if(batchOpening)return;
  const target=cardTarget(event);
  if(target.closest('[data-more-tags]')){allTags();return;}
  if(target.closest('[data-life-rank]')){lifeDetails(viewed);return;}
  const tag=target.closest('[data-ability]');
  if(tag)abilityDetails(Number(tag.dataset.ability));
  const attribute=target.closest('[data-attribute]');
  if(attribute)attributeDetails(Number(attribute.dataset.attribute));
});
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const bounds=dialog.getBoundingClientRect();
  if(event.clientX<bounds.left||event.clientX>bounds.right||event.clientY<bounds.top||event.clientY>bounds.bottom){if(dialogBack){const back=dialogBack;dialogBack=null;back();}else dialog.close();}
});
dialog.addEventListener('click',event=>{const tag=event.target.closest('#dialogBody [data-ability]');if(tag){const fromList=!!event.target.closest('.all-tags');abilityDetails(Number(tag.dataset.ability),fromList?allTags:null);}});
// A detail opened from the full talent list steps back to the list instead of closing.
dialog.addEventListener('cancel',event=>{if(dialogBack){event.preventDefault();const back=dialogBack;dialogBack=null;back();}});
dialog.addEventListener('close',()=>{if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});



/* ---------- next / next card button ---------- */
function updateAgain(source){
  const label=byId('againLabel'),dots=byId('againDots');
  byId('resultBack').style.visibility=source==='home'||source==='batch'?'hidden':''; // cards from a pack move on with the button below or a swipe
  const multiCard=source==='home'&&revealTotal>1;
  byId('againButton').classList.toggle('pack-progress',multiCard);
  const progress=byId('resultProgress');
  progress.hidden=!multiCard;
  if(multiCard){
    const shown=revealTotal-revealQueue.length;
    progress.textContent=`${shown} / ${revealTotal}`;
    label.textContent=revealQueue.length?'下一张':'下一包';
    dots.innerHTML=Array.from({length:revealTotal},(_,i)=>`<i class="${i<shown?'on':''}"></i>`).join('');
    return;
  }
  label.textContent=source==='batch'?'返回开包':'下一包';dots.innerHTML='';
}

/* ---------- entries ---------- */
const ENTRY_ICONS={
  home:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="m3 10 9-7 9 7M5.5 9v11h13V9M9.5 20v-6h5v6"/></svg>`,
  binder:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="6.5" width="11" height="14" rx="1.8" transform="rotate(-8 9 13.5)"/><rect x="9.5" y="4" width="11" height="14" rx="1.8" transform="rotate(8 15 11)" fill="#1c1630"/><path d="M15.2 8.2l.9 1.9 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" stroke-width="1.1"/></svg>`,
  market:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5l1.6-5h12.8l1.6 5"/><path d="M4 9.5a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0 2.67 2.67 0 0 0 5.33 0"/><path d="M5.5 12.5V20h13v-7.5"/><path d="M10 20v-4.5h4V20"/></svg>`,
  trophy:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 4h9v5a4.500 4.500 0 0 1-9 0z"/><path d="M7.500 5.500H4.500c0 3 1.200 4.600 3.400 5M16.500 5.500h3c0 3-1.200 4.600-3.400 5"/><path d="M12 13.500V17"/><path d="M8.500 20h7M9.500 17h5v3h-5z"/></svg>`,
  gift:`<svg viewBox="0 0 24 24" aria-hidden="true" fill="none"><rect x="4" y="10" width="16" height="11" rx="2" fill="#dd737d" stroke="#a34658" stroke-width=".8"/><rect x="2.5" y="7.5" width="19" height="4.5" rx="1.3" fill="#ee9b91" stroke="#a34658" stroke-width=".8"/><path d="M10 7.5h4V21h-4z" fill="#f6d57f"/><path d="M12 7.5C8 7.5 5.3 5.9 6.8 3.9 8.3 1.9 11 5 12 7.5Zm0 0c4 0 6.7-1.6 5.2-3.6C15.7 1.9 13 5 12 7.5Z" stroke="#c79538" stroke-width="1.6" stroke-linejoin="round"/><path d="M5.3 9h13.4" stroke="#fff" stroke-opacity=".35" stroke-linecap="round"/></svg>`,
};

export function initInterface() {
pack3d.packKey=save.currentPack;
showPackFallback();
const bootPack3d=()=>{
  const fontReady=document.fonts?.check?.('750 16px Archive','1000亿分之一');
  if(initPack3d()){hidePackFallback();wakePack();}
  if(!fontReady)document.fonts?.load('750 16px Archive','1000亿分之一').then(()=>{packLabels.clear();paintPackTextures(true);wakePack();}).catch(()=>{});
};
requestAnimationFrame(()=>setTimeout(bootPack3d,0));
document.documentElement.style.setProperty('--paper-tex',`url(${paperTexture(1)})`);
document.documentElement.style.setProperty('--desk-tex',`url(${paperTexture(.55)})`);
sizeFx();fx.hidden=true;
addEventListener('resize',()=>{sizeFx();markPackLayoutDirty();wakePack();});
stage.addEventListener('pointerdown',wakePack,{capture:true});stage.addEventListener('pointerenter',wakePack);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)wakePack();});
packWrap.classList.toggle('has-interacted',save.guideSeen);
setTear(progress);updateSound();counters();
for(const el of document.querySelectorAll('[data-entry]'))el.innerHTML=ENTRY_ICONS[el.dataset.entry];
}
