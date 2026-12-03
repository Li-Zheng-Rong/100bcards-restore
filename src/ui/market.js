// Quarter-hour market shelf, free gold/base offers, and countdown timers.

import { pad, sfx } from '../audio/synth.js';
import { PACK_KINDS, packKind } from '../core/packs.js';
import { pick, weighted } from '../core/population.js';
import { BASIC_PACK, save, storeSave } from '../core/storage.js';
import { floatDots } from '../render/fx.js';
import { mountMiniPack, unmountMiniPack } from '../render/pack3d.js';
import { badge, screen, show } from './interface.js';
import { chestBusy } from './level-chest.js';
import { opening } from './pack-opener.js';
import { trophyBump } from './trophies.js';
import { byId } from '../utils/dom.js';

/* ---------- market: the shelf resets on each quarter hour ---------- */
export const dayKey=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const SHELF_INTERVAL=15*60*1000;
const shelfSlot=now=>Math.floor(now/SHELF_INTERVAL);
const slotKey=now=>'15m#'+shelfSlot(now);
const SHELF_WEIGHTS=[[30,'normal'],[12,'blue'],[6,'purple'],[2,'gold']];
export const shelfKinds=shelf=>Object.keys(PACK_KINDS).filter(k=>PACK_KINDS[k].shelf===shelf);
export const SHELF_TIER={normal:0,blue:1,purple:2,gold:3};
export const shelfOf=key=>packKind(key).shelf??'normal';
function rollShelf(){
  const offers=[],used=new Set();
  for(let i=0;i<6;i++){
    const cat=weighted(SHELF_WEIGHTS,Math.random);
    const pool=shelfKinds(cat),unused=pool.filter(k=>!used.has(k));
    // Reuse a kind once this tier has run out of distinct packs.
    const kind=pick(unused.length?unused:pool,Math.random);
    used.add(kind);
    offers.push(kind+':'+(cat==='normal'?(Math.random()<.5?3:5):cat==='blue'?3:kind==='mega'?10:1));
  }
  return offers;
}
function restock(market){
  market.offers=rollShelf();market.claimed=[];
}
function marketState(now=Date.now()){
  const slot=slotKey(now);
  const m=save.market??={slot:'',offers:[],claimed:[],goldClaimLevel:0,baseAt:0};
  if(m.slot!==slot||m.offers.length!==6){m.slot=slot;restock(m);storeSave();}
  return m;
}
function goldNeed(m){
  // Continue above the last claimed milestone, including claims from the old schedule.
  return (Math.floor((m.goldClaimLevel??0)/10)+1)*10;
}
const goldTaken=m=>save.level.lv<goldNeed(m);
// five basic packs, taken again five minutes after each claim
const BASE_GIFT=BASIC_PACK,BASE_GIFT_N=5,BASE_CD=5*60*1000;
const baseLeft=m=>Math.max(0,(m.baseAt??0)+BASE_CD-Date.now());
export function updateMarketDot(){
  const m=marketState(),free=(goldTaken(m)?0:1)+(baseLeft(m)?0:1)+m.offers.length-m.claimed.length,button=byId('marketButton');
  let badge=button.querySelector('.entry-badge');
  if(!badge){badge=document.createElement('i');badge.className='entry-badge';button.querySelector('.entry-icon').appendChild(badge);}
  badge.textContent=free;badge.hidden=!free;button.classList.toggle('nudge',free>0);
}
setInterval(()=>{if(screen==='home')updateMarketDot();},60000);
let marketTimer=0;
function tickMarket(){
  const now=Date.now(),m=marketState(now);
  if(byId('marketGrid').dataset.slot!==m.slot){renderMarket(m);return;}
  const shelfEnd=(shelfSlot(now)+1)*SHELF_INTERVAL;
  const pad=s=>[Math.floor(s/3600),Math.floor(s%3600/60),s%60].map(v=>String(v).padStart(2,'0')).join(':');
  byId('marketTimer').innerHTML=`货架重置 <b>${pad(Math.ceil((shelfEnd-now)/1000))}</b>`;
  const left=baseLeft(m),box=byId('baseOffer');
  if(box&&box.classList.contains('taken')!==(left>0))renderBaseOffer();
  else if(left)byId('baseTimer').innerHTML=`重置 <b>${pad(Math.ceil(left/1000))}</b>`;
}
const MARKET_FREE='goldFamous:1';
const FREE_CLAIM_LABEL='免费领取<i class="entry-badge" aria-hidden="true">1</i>';
function renderBaseOffer(){
  const left=baseLeft(marketState());let box=byId('baseOffer');
  if(!box){box=document.createElement('div');box.id='baseOffer';byId('marketFree').after(box);}
  const oldCanvas=box.querySelector('canvas');
  if(oldCanvas)unmountMiniPack(oldCanvas);
  box.className='offer free base'+(left?' taken':'');
  box.innerHTML=`<div class="offer-pack"><canvas data-mini="${BASE_GIFT}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(BASE_GIFT).name}<span> ×${BASE_GIFT_N}</span></div><p class="market-timer free-timer" id="baseTimer">${left?'':'&nbsp;'}</p><button type="button" class="claim" data-base ${left?'disabled':''}>${left?'已领取':FREE_CLAIM_LABEL}</button></div>`;
  mountMiniPack(box.querySelector('canvas'),BASE_GIFT,1.1,.05);
}
export function renderMarket(state=marketState()){
  const gold=goldTaken(state),free=byId('marketFree'),grid=byId('marketGrid');
  free.querySelectorAll('canvas').forEach(unmountMiniPack);
  grid.querySelectorAll('canvas').forEach(unmountMiniPack);
  free.innerHTML=`<div class="offer free famous-offer${gold?' locked':''}"><div class="offer-pack"><canvas data-mini="${MARKET_FREE}" aria-hidden="true"></canvas></div><div class="free-side"><div class="offer-name">${packKind(MARKET_FREE).name}</div><p class="market-timer free-timer" id="freeTimer">${goldNeed(state)}级可免费领取</p><button type="button" class="claim" data-free ${gold?'disabled':''}>${FREE_CLAIM_LABEL}</button></div></div>`;
  mountMiniPack(free.querySelector('canvas'),MARKET_FREE,.4,-.05);
  renderBaseOffer();
  grid.dataset.slot=state.slot;
  grid.innerHTML=state.offers.map((key,i)=>{
    const taken=state.claimed.includes(i),kind=packKind(key);
    return `<div class="offer shelf-${shelfOf(key)}${kind.famous?' famous-offer':''}${taken?' taken':''}" style="--i:${i}"><div class="offer-pack"><canvas data-mini="${key}" aria-hidden="true"></canvas></div><div class="offer-name">${kind.name}</div><button type="button" class="claim" data-claim="${i}" ${taken?'disabled':''}>${taken?'已领取':'领取'}</button></div>`;
  }).join('');
  grid.querySelectorAll('[data-mini]').forEach((c,i)=>mountMiniPack(c,c.dataset.mini,i*1.3,i%2?.06:-.06));
  tickMarket();
  updateMarketDot();
}
function animateMarketClaim(button,tier){
  const offer=button.closest('.offer');
  offer.classList.add('claiming');
  const r=offer.querySelector('.offer-pack').getBoundingClientRect();
  floatDots(r.x+r.width/2,r.y+r.height/2,tier,26,r.width*.4);
  return offer;
}
function claimGoldPack(button,state){
  if(goldTaken(state))return;
  state.goldClaimLevel=goldNeed(state);
  save.packs[MARKET_FREE]=(save.packs[MARKET_FREE]??0)+1;
  storeSave();sfx('claim');trophyBump('market');
  const offer=animateMarketClaim(button,SHELF_TIER.gold);
  button.disabled=true;
  byId('freeTimer').textContent=goldNeed(state)+'级可免费领取';
  setTimeout(()=>{
    offer.classList.remove('claiming');
    const locked=goldTaken(state);
    offer.classList.toggle('locked',locked);
    button.disabled=locked;
  },520);
  updateMarketDot();
}
function showMarket(){
  if(opening||chestBusy||screen==='market')return;
  sfx('nav');renderMarket();show('market');
  clearInterval(marketTimer);marketTimer=setInterval(()=>{if(screen==='market')tickMarket();else clearInterval(marketTimer);},1000);
}
byId('marketButton').addEventListener('click',showMarket);
byId('marketView').addEventListener('click',event=>{
  const button=event.target.closest('[data-claim],[data-free],[data-base]');
  if(!button||button.disabled)return;
  const state=marketState();
  if('free' in button.dataset){claimGoldPack(button,state);return;}
  if('base' in button.dataset){
    if(baseLeft(state))return;
    state.baseAt=Date.now();save.packs[BASE_GIFT]=(save.packs[BASE_GIFT]??0)+BASE_GIFT_N;
    storeSave();sfx('claim');trophyBump('market');
    const offer=animateMarketClaim(button,0);
    button.disabled=true;button.textContent='已领取';
    setTimeout(()=>{offer.classList.add('taken');tickMarket();},520);
    updateMarketDot();return;
  }
  // The button may still represent the old shelf if a timer was delayed in the background.
  if(button.closest('#marketGrid').dataset.slot!==state.slot){renderMarket(state);return;}
  const i=Number(button.dataset.claim),key=state.offers[i];
  if(!key||state.claimed.includes(i))return;
  state.claimed.push(i);
  const k=key.split(':')[0];
  // Remember claimed name packs for saves carried back to the ad-supported build.
  if((k==='past'||k==='namesake')&&!save.freeUsed.includes(k))save.freeUsed.push(k);
  save.packs[key]=(save.packs[key]??0)+1;
  storeSave();sfx('claim');trophyBump('market');
  const offer=animateMarketClaim(button,SHELF_TIER[shelfOf(key)]??0);
  button.disabled=true;button.textContent='已领取';setTimeout(()=>offer.classList.add('taken'),520);
  if(packKind(key).ad==='first')byId('marketGrid').querySelectorAll('[data-claim]').forEach(b=>{if(!b.disabled&&state.offers[b.dataset.claim].split(':')[0]===k)b.innerHTML=claimLabel(state.offers[b.dataset.claim]);});
  updateMarketDot();
});
