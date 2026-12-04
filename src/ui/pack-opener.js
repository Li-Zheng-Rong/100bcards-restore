// Pack draw & pity engine, name packs (past/namesake), tear gesture, and batch opening.

import { audio, motion, sfx, tearDrive, tearStart, tearStop } from '../audio/synth.js';
import { nationOf } from '../core/geography.js';
import { NAME_PACK_WEIGHTS, advanceDrama, drawDramaticPack, drawFamousPack, drawPityUR, giftId, ownedHistoricalStages, packCards, packKind, rollCardTier } from '../core/packs.js';
import { GIFT_BLOCKS, HISTORICAL_ROWS, TOTAL, clamp, drawPerson, giftSlotAt, identityOf, loadPerson, personKey, randomFor, snapshot } from '../core/population.js';
import { BASIC_PACK, LEVEL_CELLS, LEVEL_CHARGE, LEVEL_REFERENCE, latinNameLanguage, save, storeSave } from '../core/storage.js';
import { applyWish, availableWish, family, rememberWish } from '../core/wishes.js';
import { NAME_POOLS } from '../data/demographics.js';
import { NAME_LANGS } from '../data/name-packs.js';
import { TIER_COLORS, burstFx, ctaRow, emit, endCeremony } from '../render/fx.js';
import { mobileRender, pack3d, wakePack } from '../render/pack3d.js';
import { baseBatchButton, canBatchOpen, card, counters, dialog, openDialog, packWrap, pouch, renderCardStack, renderPerson, resultSource, screen, show, stage, viewed } from './interface.js';
import { addCharge, cancelChestFlights, chestBusy, gainExp, levelDialog, levelFrom, levelShown, levelUpFx, playCharge, renderLevel, shownFromSave } from './level-chest.js';
import { updateMarketDot } from './market.js';
import { hasPack, ownedPacks, shownCount, swapping, syncCurrentPack } from './tray.js';
import { checkTrophies, dockToQueue, nextBanner, trophyDay, trophyOnPack, trophyReady } from './trophies.js';
import { byId } from '../utils/dom.js';

export let opening = false;
export let batchOpening = false, batchTimer = 0, batchCue = null;
export const savedPending = () => save.pending ? applyWish(loadPerson(save.pending.cards[0]), save.pending.wish) : null;
export let pending = null, revealQueue = [], revealTotal = 1;
export let progress = 0, tearFrame = 0;
export const dragThreshold = 6;
export let grip = null, clickBlocked = false;
export function initPendingState() { pending = savedPending(); }
export function setPending(v) { pending = v; }
export function clearRevealQueue() { revealQueue = []; }
export function resetClickBlocked() { clickBlocked = false; }

const PACK_GLOW=[[.72,.78,.9],[.25,.5,1],[.6,.35,1],[1,.62,.15],[1,.55,.8]];
export function setTear(value){
  progress=clamp(value,0,1);
  const p=progress;
  packWrap.classList.toggle('torn',p>0);
  packWrap.style.setProperty('--tear',(p*100).toFixed(3)+'%');
  packWrap.style.setProperty('--tear-sx',(p*.833+.167).toFixed(3));
  const tier=glowTier();
  const glow=Math.min(tier>=2?1:.72,p*3.2);
  packWrap.dataset.tier=String(tier);
  packWrap.style.setProperty('--shine',glow.toFixed(3));
  pack3d.glow=PACK_GLOW[tier];
  wakePack();
}
function tearPoint(rect=pouch.getBoundingClientRect()){
  return [rect.x+rect.width*progress,rect.y+rect.height*.125];
}
// Country and era packs: anyone born there (or then), at the pack's odds.
// Exact duplicates are skipped, but the same person at a different age can still appear.
function filterAccepts(f,identity){
  if(f.from!==undefined&&(f.from!==null&&identity.birth<f.from||f.to!==null&&identity.birth>=f.to))return false;
  if(f.countries&&!identity.historical){if(!f.countries.includes(nationOf(identity)))return false;} // ordinary people belong to the country on their card
  else{
    if(f.profiles&&!f.profiles.includes(identity.profile))return false;
    if(f.places&&!f.places.includes(identity.place))return false;
  }
  if(f.female!==undefined&&identity.female!==f.female)return false;
  if(f.age&&identity.maxAge<f.age[0])return false;
  return true;
}
// the ages worth trying for one person: inside the pack's age range when it has one
function filterAges(f,identity,many){
  if(f.age){const lo=f.age[0],hi=Math.min(f.age[1],identity.maxAge);return Array.from({length:many?4:1},()=>lo+Math.floor(Math.random()*(hi-lo+1)));}
  return many?[.3,.5,.7,.9].map(k=>Math.floor(identity.maxAge*k)):[Math.floor(Math.random()*(identity.maxAge+1))];
}
function drawFiltered(kind,weights,lv,keepUR){
  const f=kind.filter,owned=ownedHistoricalStages(save.keys),fits=p=>!f.test||f.test(p),tries=f.test||f.age?9000:60000;
  for(let tier=rollCardTier(weights);tier>=0;tier--){
    if(tier===4||tier===3&&Math.random()<.05){ // famous people who fit the pack
      const pool=HISTORICAL_ROWS.filter(row=>f.countries?f.countries.includes(row[11]):filterAccepts({...f,profiles:null,places:null},identityOf(row[0])));
      for(let n=0;n<40&&pool.length;n++){
        const identity=identityOf(pool[Math.floor(Math.random()*pool.length)][0]);
        const p=snapshot(identity,filterAges(f,identity,false)[0]);
        if(p.tier===tier&&fits(p)&&!owned.has(personKey(p)))return p;
      }
    }
    const block=GIFT_BLOCKS.find(([t])=>t===tier);
    for(let n=0;n<tries;n++){
      const id=block?giftId(giftSlotAt(tier,Math.random())):1+Math.floor(Math.random()*TOTAL),identity=identityOf(id);
      if(identity.historical||!filterAccepts(f,identity))continue;
      for(const age of filterAges(f,identity,!!block)){
        const p=snapshot(identity,age);
        if(p.tier===tier&&fits(p)&&!owned.has(personKey(p)))return p;
      }
    }
    if(tier===4&&keepUR)return drawPityUR(owned,null,p=>filterAccepts(f,p)&&fits(p)&&(!f.age||p.age>=f.age[0]&&p.age<=f.age[1]));
    if(!kind.weights.slice(0,tier).some(Boolean))break; // no lower tier is allowed in this pack
  }
  return drawFromPack('base:1',save.drama,lv).person;
}
// a new player who still has no R after the second pack quietly gets +20% R per pack, until the first R or better;
// the same for SR, +2% per pack, until the first SR or better
function pityWeights(w){
  if(!w[0])return w;
  const total=w.reduce((a,b)=>a+b,0),out=w.slice();
  for(const [p,tier] of [[save.pity,1],[save.pitySR,2]]){
    if(!p||p.off||!p.boost)continue;
    const move=Math.min(out[0],total*p.boost);out[0]-=move;out[tier]+=move;
  }
  return out;
}
// Store misses as an integer. -1 permanently closes the first-UR bonus.
function urPityWeights(weights,lv){
  if(lv<LEVEL_REFERENCE||save.urPity<=0)return weights;
  const total=weights.reduce((sum,w)=>sum+w,0),ur=weights[4],other=total-ur;
  if(other<=0)return weights;
  const move=Math.min(other,total*save.urPity/500),scale=(other-move)/other;
  return weights.map((weight,tier)=>tier===4?ur+move:weight*scale);
}
function packPityProgress(){
  return {lv:save.level.lv,charge:save.level.charge};
}
function advancePackPity(progress,tier){
  if(tier===4)save.urPity=-1;
  else if(progress.lv>=LEVEL_REFERENCE&&save.urPity>=0)save.urPity=Math.min(500,save.urPity+1);
  const charge=progress.charge+LEVEL_CHARGE[tier];
  progress.lv+=Math.floor(charge/LEVEL_CELLS);
  progress.charge=charge%LEVEL_CELLS;
}
function pityAfterPack(people){
  const best=Math.max(...people.map(who=>who.tier));
  for(const [field,tier,step,cap] of [['pity',1,.2,.8],['pitySR',2,.02,.5]]){
    const p=save[field];if(!p||p.off)continue;
    if(best>=tier){save[field]={off:true,boost:0};continue;}
    if(save.draws>=2)p.boost=Math.min(cap,(p.boost??0)+step);
  }
}
function drawFromPack(key,state=save.drama,lv=save.level.lv){
  const kind=packKind(key);
  if(kind.famous)return {person:drawFamousPack(kind),queue:state.queue.slice()};
  const baseWeights=pityWeights(kind.weights),weights=urPityWeights(baseWeights,lv);
  const keepUR=weights!==baseWeights;
  if(kind.filter)return {person:availableWish(drawFiltered(kind,weights,lv,keepUR),new Set(save.wishHistory)),queue:state.queue.slice()};
  const recentNames=new Set(save.keys.slice(-99).map(item=>identityOf(Number(item.split(':')[0])).name));
  if(!save.draws&&!save.keys.length){ // a new player's very first card is always an N
    for(let i=0;i<12;i++){const first=drawDramaticPack(state,save.wishHistory,[1,0,0,0,0],recentNames,new Set(),kind.groups);if(first.person.tier===0)return first;}
  }
  const got=drawDramaticPack(state,save.wishHistory,weights,recentNames,ownedHistoricalStages(save.keys),kind.groups,keepUR);
  if(got.person.tier===4&&Math.random()<.05){ // now and then a UR is one of the two prehistoric look-alikes
    const choices=[];
    for(const id of [1635859085,4469487301]){
      for(let n=0;n<8;n++){
        const person=drawPerson(id);
        if(!save.keys.includes(personKey(person))){choices.push(person);break;}
      }
    }
    if(choices.length)return {...got,person:choices[Math.floor(Math.random()*choices.length)]};
  }
  return got;
}
// Bookkeeping for one collected card; finishPack replays exactly what createPending simulated.
function collectCard(who,queue){
  const key=personKey(who);
  if(!save.keys.includes(key))save.keys.push(key);
  save.wishHistory=rememberWish(save.wishHistory,who.wishId);
  if(who.wishId&&who.wishId!==loadPerson(key).wishId)save.cardWishes[key]=who.wishId;
  else delete save.cardWishes[key];
  save.drama=advanceDrama(save.drama,who,queue);
}
// Every card of a multi-card pack is decided before tearing, so the tear can glow with the pack's best card.
function drawPackRest(first,queue,packKey){
  const total=packCards(packKey);if(total<=1)return [];
  const keep={keys:save.keys.slice(),wishHistory:save.wishHistory.slice(),cardWishes:{...save.cardWishes},drama:JSON.parse(JSON.stringify(save.drama)),urPity:save.urPity};
  const rest=[],progress=packPityProgress();
  try{
    collectCard(first,queue);
    advancePackPity(progress,first.tier);
    for(let n=1;n<total;n++){
      const next=drawFromPack(packKey,save.drama,progress.lv);
      const who=availableWish(next.person,new Set(save.wishHistory));
      collectCard(who,next.queue);
      advancePackPity(progress,who.tier);
      rest.push({key:personKey(who),wishId:who.wishId,queue:next.queue,tier:who.tier});
    }
  }finally{Object.assign(save,keep);}
  return rest;
}
const pendingTier=()=>Math.max(pending?.tier??0,...(save.pending?.rest??[]).map(card=>card.tier??0));
// Every light shown while a pack opens follows its best card.
export const glowTier=pendingTier;
// Name packs. Past-life: the same name always leads to the same person, for every player. Namesake: a random person who carries the name.
const NAME_PACKS={past:['前世回忆包','测一测你的前世是谁'],namesake:['同名之缘包','随机找到一个历史上和你同名同姓的人']};
const namePackKind=()=>(k=>NAME_PACKS[k]?k:null)(save.currentPack.split(':')[0]);
const isPastPack=()=>namePackKind()==='past';
let pastName=save.pending?.name??'';
function pastLife(name){
  let a=0x811c9dc5,b=0x9e3779b1;
  for(const ch of name.normalize('NFKC')){const c=ch.codePointAt(0);a=Math.imul(a^c,0x01000193)>>>0;b=Math.imul(b+c^b>>>15,0x85ebca6b)>>>0;}
  a=Math.imul(a^a>>>16,0xc2b2ae35)>>>0;b=Math.imul(b^b>>>13,0x27d4eb2f)>>>0;
  const r=randomFor(a,b),tier=rollCardTier(NAME_PACK_WEIGHTS,r);
  if(tier===4){const row=HISTORICAL_ROWS[Math.floor(r()*HISTORICAL_ROWS.length)],identity=identityOf(row[0]);return snapshot(identity,Math.floor(r()*(identity.maxAge+1)));}
  const block=GIFT_BLOCKS.find(([t])=>t===tier);
  let last=null;
  for(let n=0;n<200;n++){
    const id=block?giftId(giftSlotAt(tier,r())):1+Math.floor(r()*TOTAL),identity=identityOf(id);
    if(identity.historical)continue;
    const ages=block?[.3,.5,.7,.9].map(f=>Math.floor(identity.maxAge*f)):[Math.floor(r()*(identity.maxAge+1))];
    for(const age of ages){last=snapshot(identity,age);if(last.tier===tier)return last;}
  }
  return last;
}
// Which name cultures a typed name belongs to: its script first, then the game's own name lists, then the device language.
const CHINA_PROFILES=['chinaEarly','chinaImperial','chinaModern'];
const nameParts=key=>{const [m,w,f]=NAME_POOLS[key];return {given:new Set([...m,...w]),family:new Set(f)};};
function nameProfiles(name){
  const has=re=>re.test(name);
  if(has(/[\u3040-\u30ff]/))return ['japan'];
  if(has(/[\uac00-\ud7af\u1100-\u11ff\u3130-\u318f]/))return ['korea'];
  if(has(/[\u0b80-\u0bff]/))return ['tamil'];
  if(has(/[\u0980-\u09ff]/))return ['india','southasiaMuslim'];
  if(has(/[\u0900-\u097f\u0a00-\u0b7f\u0c00-\u0dff]/))return ['india','tamil'];
  if(has(/[\u0e00-\u0e7f]/))return ['thai'];
  if(has(/[\u0e80-\u0eff\u1000-\u109f\u1780-\u17ff]/))return ['southeast'];
  if(has(/[\u0590-\u05ff]/))return ['west','westAncient'];
  if(has(/[\u0679\u0688\u0691\u06ba\u06be\u06c1\u06d2]/))return ['southasiaMuslim'];
  if(has(/[\u0600-\u06ff\u0750-\u077f]/))return has(/[\u067e\u0686\u0698\u06af\u06cc\u06a9]/)?['persian','iran']:['west'];
  if(has(/[\u0370-\u03ff]/))return ['mediterranean','europe'];
  if(has(/[\u0400-\u04ff]/))return ['russian'];
  if(has(/[\u1200-\u137f]/))return ['eastafrica'];
  if(has(/[\u4e00-\u9fff\u3400-\u4dbf]/)){
    const parts=name.split(/[·•・.\s]+/).filter(Boolean);
    if(parts.length>1){ // a transliterated foreign name: whichever name list knows the most of its parts
      let best=[],top=0;
      for(const key of Object.keys(NAME_POOLS)){if(key==='early')continue;const {given,family}=nameParts(key);const hits=parts.filter(p=>given.has(p)||family.has(p)).length;if(hits>top){top=hits;best=[key];}else if(hits&&hits===top)best.push(key);}
      return best.length?best:['british','north','europe'];
    }
    // family name first, then a given name that only that people uses
    for(const key of ['korea','vietnam','japan']){const {given,family}=nameParts(key);for(let i=1;i<name.length;i++)if(family.has(name.slice(0,i))&&given.has(name.slice(i)))return [key];}
    const lang=(navigator.language||'').toLowerCase();
    if(lang.startsWith('ja')&&!CHINA_PROFILES.some(k=>[...nameParts(k).family].some(f=>name.startsWith(f))))return ['japan'];
    if(lang.startsWith('ko'))return ['korea'];
    return CHINA_PROFILES;
  }
  if(has(/[a-z]/i))return NAME_LANGS[latinNameLanguage(name)];
  return CHINA_PROFILES;
}
// A random ordinary person from those cultures, at the pack's odds, who will carry the typed name.
const FAMOUS_BY_NAME=(()=>{let map=null;return key=>{if(!map){map=new Map();const norm=t=>String(t||'').normalize('NFKC').toLowerCase().replace(/[\s·•・.\-]/g,'');for(const row of HISTORICAL_ROWS){for(const n of [row[1],row[16]])if(n&&!map.has(norm(n)))map.set(norm(n),row[0]);}map.norm=norm;}return map.get(map.norm(key));};})();
function namesake(name){
  { // the person themselves, once in a while
    const id=FAMOUS_BY_NAME(name);
    if(id&&Math.random()<.01){const identity=identityOf(id),owned=ownedHistoricalStages(save.keys);
      for(let n=0;n<12;n++){
        const p=snapshot(identity,Math.floor(Math.random()*(identity.maxAge+1)));
        if(!owned.has(personKey(p)))return p;
      }}
  }
  const want=new Set(nameProfiles(name)),ownedKeys=new Set(save.keys);
  const weights=urPityWeights(NAME_PACK_WEIGHTS,save.level.lv);
  for(let tier=rollCardTier(weights);tier>=0;tier--){
    const block=GIFT_BLOCKS.find(([t])=>t===tier);
    for(let n=0;n<40000;n++){
      const id=block?giftId(giftSlotAt(tier,Math.random())):1+Math.floor(Math.random()*TOTAL),identity=identityOf(id);
      if(identity.historical||!want.has(identity.profile))continue;
      const ages=block?[.3,.5,.7,.9].map(f=>Math.floor(identity.maxAge*f)):[Math.floor(Math.random()*(identity.maxAge+1))];
      for(const age of ages){
        const p=snapshot(identity,age);
        if(p.tier===tier&&!ownedKeys.has(personKey(p)))return p;
      }
    }
    if(tier===4&&weights!==NAME_PACK_WEIGHTS)return drawPityUR(ownedHistoricalStages(save.keys),null,p=>want.has(p.profile));
  }
  return drawFromPack('base:1').person;
}
// Asks for the name before the pack can be torn. Returns true while the pack is still waiting for it.
function needsPastName(){
  const kind=namePackKind();
  if(!kind||pending&&save.pending?.name)return false;
  if(pastName&&!pending)return false;
  openDialog(NAME_PACKS[kind][0],`<p class="gift-lead">${NAME_PACKS[kind][1]}</p><input class="gift-input" id="pastInput" maxlength="20" autocomplete="off" placeholder="你的名字"><div class="share-actions"><button type="button" class="claim" data-past>确定</button></div>`);
  return true;
}
dialog.addEventListener('click',event=>{
  if(!event.target.closest('[data-past]'))return;
  const name=byId('pastInput').value.trim();if(!name)return;
  pastName=name;pending=null;save.pending=null;dialog.close();
});
export function parkPending(){ // set the pre-drawn pack aside, untouched, until the player comes back to it
  if(!pending||!save.pending)return;
  (save.parked??={})[save.pending.pack??'base:1']=save.pending;pending=null;save.pending=null;
}
export function createPending(){
  if(pending&&(save.pending?.pack??'base:1')!==save.currentPack)parkPending();
  if(pending)return;
  const parked=save.parked?.[save.currentPack];
  if(parked){
    delete save.parked[save.currentPack];
    save.pending=parked;pending=savedPending();if(parked.name)pastName=parked.name;storeSave();counters();return;
  }
  if(isPastPack()){
    pending=pastLife(pastName);
    save.pending={cards:[personKey(pending)],queue:save.drama.queue.slice(),wishId:pending.wishId,pack:save.currentPack,name:pastName,rest:[]};
    storeSave();counters();return;
  }
  if(namePackKind()==='namesake'){
    pending=namesake(pastName);
    save.pending={cards:[personKey(pending)],queue:save.drama.queue.slice(),wishId:pending.wishId,pack:save.currentPack,name:pastName,rest:[]};
    storeSave();counters();return;
  }
  let next=drawFromPack(save.currentPack);
  pending=next.person;
  save.pending={cards:[personKey(pending)],queue:next.queue,wishId:pending.wishId,pack:save.currentPack};
  if(namePackKind()==='namesake')save.pending.name=pastName;
  save.pending.rest=drawPackRest(pending,next.queue,save.currentPack);
  storeSave();
  counters();
}
export function cancelTearFrame(){
  if(tearFrame)cancelAnimationFrame(tearFrame);
  tearFrame=0;
}
function springBack(){
  cancelTearFrame();
  if(progress===0||motion.matches){setTear(0);return;}
  const start=performance.now();
  const distance=progress;
  const frequency=16;
  function tick(now){
    const time=Math.max(0,(now-start)/1000);
    const left=distance*(1+frequency*time)*Math.exp(-frequency*time);
    if(left<.0015||time>.56){
      tearFrame=0;
      setTear(0);
      return;
    }
    setTear(left);
    tearFrame=requestAnimationFrame(tick);
  }
  tearFrame=requestAnimationFrame(tick);
}
function dismissGuide(){
  if(save.guideSeen)return;
  save.guideSeen=true;
  packWrap.classList.add('has-interacted');
  storeSave();
}
function beginGrip(event){
  if(opening||swapping||dialog.open||screen!=='home'||grip||event.button!==0||!event.isPrimary)return;
  if(!hasPack())return; // nothing left to open
  if(chestBusy&&shownCount(save.currentPack)<1)cancelChestFlights();
  if(needsPastName()){clickBlocked=true;return;}
  cancelTearFrame();
  clickBlocked=false;
  dismissGuide();
  const control=event.currentTarget;
  const width=control.getBoundingClientRect().width;
  grip={id:event.pointerId,x:event.clientX,y:event.clientY,start:progress,control,active:false,
    travel:clamp(width*.72,92,170)};
  control.setPointerCapture(event.pointerId);
  control.classList.add('dragging');
  packWrap.classList.add('gripped');
  wakePack();
  audio();
}
export function clearGrip(){
  const {control,id}=grip;
  grip=null;
  tearStop();
  control.classList.remove('dragging');
  packWrap.classList.remove('gripped');
  if(control.hasPointerCapture(id))control.releasePointerCapture(id);
}
function gripProgress(clientX){
  const distance=grip.start*grip.travel+clientX-grip.x;
  return distance>=grip.travel-3?1:clamp(distance/grip.travel,0,1);
}
function moveGrip(event){
  if(grip?.id!==event.pointerId||opening)return;
  const dx=event.clientX-grip.x,dy=event.clientY-grip.y;
  if(Math.hypot(dx,dy)>=dragThreshold)clickBlocked=true;
  if(!grip.active){
    if(Math.abs(dx)<dragThreshold||Math.abs(dx)<Math.abs(dy)*.58)return;
    if(dx<0&&grip.start===0)return;
    grip.active=true;
    createPending();
    tearStart();
  }
  const value=gripProgress(event.clientX);
  const delta=value-progress;
  tearDrive(Math.abs(delta),value);
  if(delta>.004){
    const [x,y]=tearPoint();
    emit(x,y,delta>.03?3:1,{colors:TIER_COLORS[glowTier()],angle:-Math.PI/2.4,spread:1.9,speed:[40,220],life:[.3,.7],size:[.7,1.9],gravity:380,drag:2.2});
  }
  if(value>=1){
    cancelTearFrame();
    setTear(1);
    clearGrip();
    finishPack();
    return;
  }
  cancelTearFrame();
  tearFrame=requestAnimationFrame(()=>{
    tearFrame=0;
    setTear(value);
  });
}
function endGrip(event){
  if(grip?.id!==event.pointerId)return;
  const released=event.type==='pointerup';
  const tap=released&&!grip.active&&Math.hypot(event.clientX-grip.x,event.clientY-grip.y)<10;
  if(!tap)clickBlocked=true;
  if(released&&grip.active)setTear(gripProgress(event.clientX));
  clearGrip();
  if(progress>=1){cancelTearFrame();finishPack();}
  else if(tap){clickBlocked=false;autoTear(event);}
  else springBack();
}
function autoTear(event){
  if(opening||swapping||grip||dialog.open||screen!=='home'||(event.detail>0&&clickBlocked))return;
  if(!hasPack())return;
  if(needsPastName())return;
  dismissGuide();
  cancelTearFrame();
  createPending();
  animateTear();
}
function animateTear(){
  sfx('tear');
  opening=true;
  pouch.setAttribute('aria-busy','true');
  const from=progress;
  const started=performance.now();
  const duration=(motion.matches?240:760)*(1-from);
  const pouchRect=pouch.getBoundingClientRect();
  let sparkAt=0;
  function animate(now){
    try{
    const linear=duration>0?clamp((now-started)/duration,0,1):1;
    const step=linear<.5?2*linear*linear:1-Math.pow(-2*linear+2,2)/2;
    setTear(from+(1-from)*step);
    if(now-sparkAt>28){
      sparkAt=now;
      const [x,y]=tearPoint(pouchRect);
      emit(x,y,2,{colors:TIER_COLORS[glowTier()],angle:-Math.PI/2.4,spread:1.9,speed:[50,240],life:[.3,.7],size:[.7,1.9],gravity:380,drag:2.2});
    }
    if(linear<1){
      tearFrame=requestAnimationFrame(animate);
      return;
    }
    tearFrame=0;
    opening=false;
    finishPack();
    }catch(e){console.warn('Pack animation interrupted',e);recoverPackInput();}
  }
  tearFrame=requestAnimationFrame(animate);
}
pouch.addEventListener('click',autoTear);
pouch.addEventListener('pointerdown',beginGrip);
pouch.addEventListener('pointermove',moveGrip);
pouch.addEventListener('pointerup',endGrip);
pouch.addEventListener('pointercancel',endGrip);
pouch.addEventListener('lostpointercapture',endGrip);
export function prepareNext(){
  if(opening||batchOpening)return;
  const fromBatch=screen==='result'&&resultSource==='batch';
  if(fromBatch)clearBatchPlayback();
  endCeremony();
  revealQueue=[];
  renderCardStack(0);
  show('home');
  if(fromBatch){
    // Batch experience is earned per card and displayed together on returning home.
    const before=levelShown.lv;
    shownFromSave();renderLevel();
    if(levelShown.lv>before){levelFrom??=before;levelUpFx();}
    nextBanner();
  }
  syncCurrentPack();checkTrophies();if(trophyReady){dockToQueue();updateMarketDot();}setTimeout(playCharge,350);
  cancelTearFrame();
  setTear(0);
  if(!mobileRender)pouch.focus({preventScroll:true});
}
export function recoverPackInput(){
  stopBaseBatch();
  cancelTearFrame();opening=false;clickBlocked=false;
  if(grip){try{clearGrip();}catch{grip=null;}}
  stage.classList.remove('opening');pack3d.flyStart=0;pouch.removeAttribute('aria-busy');
  try{setTear(0);}catch(e){console.warn('Pack visual recovery interrupted',e);}
}
function collectPendingPack(batch=false){
  let person=pending;
  revealQueue=[];
  const packKey=save.pending?.pack??save.currentPack,total=packCards(packKey);
  const pityProgress=packPityProgress(),rest=save.pending?.rest;
  const collect=(who,queue)=>{
    collectCard(who,queue);
    advancePackPity(pityProgress,who.tier);
  };
  if(save.pending?.name&&packKey.split(':')[0]==='past'){(save.pastLives??={})[personKey(person)]=save.pending.name;pastName='';}
  if(save.pending?.name&&packKey.split(':')[0]==='namesake'){(save.nameOverrides??={})[personKey(person)]=save.pending.name;person={...person,name:save.pending.name};pastName='';}
  save.draws++;trophyDay();
  collect(person,save.pending?.queue??save.drama.queue);
  if(rest)for(const card of rest){const who=applyWish(loadPerson(card.key),card.wishId);collect(who,card.queue);revealQueue.push(who);}
  else for(let n=1;n<total;n++){const next=drawFromPack(packKey,save.drama,pityProgress.lv);const who=availableWish(next.person,new Set(save.wishHistory));collect(who,next.queue);revealQueue.push(who);}
  revealTotal=total;
  if(save.packs[packKey]){save.packs[packKey]--;if(!save.packs[packKey]){delete save.packs[packKey];save.currentPack=ownedPacks()[0]??'base:1';}}
  save.pending=null;
  const people=[person,...revealQueue],tiers=people.map(p=>p.tier);
  trophyOnPack(packKey,people);pityAfterPack(people);
  if(batch)tiers.forEach(gainExp);else addCharge(tiers);
  storeSave();counters();
  return person;
}
function finishPack(){
  if(opening||progress<1||!pending||!hasPack())return;
  opening=true;
  pouch.setAttribute('aria-busy','true');
  const person=collectPendingPack(batchOpening);
  const rect=pouch.getBoundingClientRect();
  stage.classList.add('opening');
  pack3d.flyStart=performance.now();wakePack();
  const best=Math.max(person.tier,...revealQueue.map(who=>who.tier));
  window.setTimeout(()=>{
    stage.classList.remove('opening');
    pack3d.flyStart=0;
    pending=null;
    opening=false;
    pouch.removeAttribute('aria-busy');
    try{setTear(0);}catch(e){console.warn('Pack reset interrupted',e);}
    try{
      if(batchOpening)showBatchCard(person);else renderPerson(person,'home',true);
    }catch(e){console.warn('Card presentation interrupted',e);recoverPackInput();}
  },motion.matches?45:470);
  try{burstFx(rect,best);sfx('burst',best);}catch(e){console.warn('Pack burst interrupted',e);}
}
function clearBatchPlayback(){
  const cue=batchCue;
  batchCue=null;
  clearTimeout(batchTimer);batchTimer=0;
  if(!cue)return;
  cue.unlisten?.();
  for(const source of cue.sources){try{source.stop();}catch{}}
}
function stopBaseBatch(){
  clearBatchPlayback();
  batchOpening=false;
  baseBatchButton.disabled=false;
  card.inert=false;
  byId('favoriteButton').disabled=false;
  if(screen==='result'&&resultSource==='batch'){
    ctaRow.hidden=false;
    ctaRow.classList.remove('waiting');
  }
}
export function batchVisualFinished(cue,quick=false){
  if(batchCue!==cue||!batchOpening)return;
  cue.visualFinished=true;
  cue.quick=quick;
  if(!cue.waiting&&!document.hidden){
    // Give a muted card time to read when there is no audio clock to follow.
    batchTimer=setTimeout(advanceBaseBatch,quick?520:0);
  }
}
export function waitForBatchCue(cue){
  if(batchCue!==cue||!batchOpening||!cue.finished||cue.context.state!=='running')return;
  const {context}=cue;
  cue.waiting=true;
  const stopWatching=()=>{
    context.removeEventListener('statechange',onState);
    cue.unlisten=null;
  };
  const onState=()=>{
    if(document.hidden||context.state==='running')return;
    stopWatching();
    cue.waiting=false;
    if(cue.visualFinished)batchVisualFinished(cue,cue.quick);
  };
  cue.unlisten=stopWatching;
  context.addEventListener('statechange',onState);
  cue.finished.then(()=>{
    if(batchCue!==cue||!cue.waiting)return;
    stopWatching();cue.waiting=false;
    advanceBaseBatch();
  });
}
export function presentBatchCard(person){
  clearBatchPlayback();
  batchCue={sources:[],end:0,finished:null,visualFinished:false,waiting:false};
  renderPerson(person,'batch',true,batchCue);
}
function showBatchCard(person){
  checkTrophies();
  batchOpening=(save.packs[BASIC_PACK]??0)>0;
  presentBatchCard(person);
  if(!batchOpening)baseBatchButton.disabled=false;
}
function advanceBaseBatch(){
  batchTimer=0;
  if(!batchOpening||screen!=='result'||document.hidden)return;
  if(save.currentPack!==BASIC_PACK||!hasPack()){stopBaseBatch();return;}
  try{
    createPending();
    if(!pending||save.pending?.pack!==BASIC_PACK){stopBaseBatch();return;}
    const person=collectPendingPack(true);
    pending=null;
    showBatchCard(person);
  }catch(e){
    console.warn('Batch draw interrupted',e);
    pending=savedPending();
    recoverPackInput();
  }
}
baseBatchButton.addEventListener('click',()=>{
  if(batchOpening||opening||swapping||grip||chestBusy||dialog.open||
      !levelDialog.hidden||screen!=='home'||!canBatchOpen())return;
  batchOpening=true;baseBatchButton.disabled=true;
  try{dismissGuide();cancelTearFrame();createPending();animateTear();}
  catch(e){console.warn('Batch opening interrupted',e);recoverPackInput();}
});
document.addEventListener('visibilitychange',()=>{
  if(!batchOpening||screen!=='result'||resultSource!=='batch'||!viewed)return;
  if(document.hidden){clearBatchPlayback();endCeremony();return;}
  presentBatchCard(viewed);
});
