// localStorage persistence, save migration, level odds curves, and name-pack language detection.

import { BASE_CARD_WEIGHTS, PACK_KINDS, dramaScore, dramaState, packCards, packKind, requiredDrama, validDramaQueue } from './packs.js';
import { loadPerson, validKey } from './population.js';
import { RECENT_WISH_LIMIT, WISH_BY_ID, applyWish, availableWish } from './wishes.js';
import { NAME_DICT, NAME_SUFFIXES } from '../data/name-packs.js';

const STORE='human-archive-pixel-2';
export let storageIssue=false;
export let hadArchiveSave=false;

function validPackKey(key){
  if(typeof key!=='string')return false;
  const [kind,cards,extra]=key.split(':');
  if(!Object.hasOwn(PACK_KINDS,kind))return false;
  return PACK_KINDS[kind].famous?cards==='1'&&extra===undefined:
    [1,3,5,10].includes(Number(cards));
}
function validPack(keys){
  return Array.isArray(keys)&&[1,5].includes(keys.length)&&keys.every(validKey);
}
export const BASIC_PACK='base:1',BASE_START=10;
// a pity that was never saved belongs to a player who started before it existed: off
const readPity=(p,cap,keys)=>p&&typeof p==='object'&&!p.off?{off:false,boost:Math.max(0,Math.min(cap,Number(p.boost)||0))}:{off:p?true:keys.length>0,boost:0};
function readUrPity(value,keys,gifted){
  if(value===-1||Number.isInteger(value)&&value>=0&&value<=500)return value;
  const gifts=new Set(gifted);
  return keys.some(key=>!gifts.has(key)&&loadPerson(key).tier===4)?-1:0;
}
function freshSave(){
  return {keys:[],favorites:[],pending:null,draws:0,sound:true,guideSeen:false,wishHistory:[],cardWishes:{},drama:dramaState(),packs:{'base:1':BASE_START},baseLimited:true,chests:0,pity:{off:false,boost:0},pitySR:{off:false,boost:0},urPity:0,currentPack:'base:1',market:null,gifted:[],pastLives:{},nameOverrides:{},freeUsed:[],giftDay:null,trophy:null,level:{lv:1,charge:0,tints:[]},parked:{}};
}
function normalizeSave(raw){
  const keys=Array.isArray(raw.keys)?[...new Set(raw.keys.filter(validKey))]:[];
  const present=new Set(keys);
  const favorites=Array.isArray(raw.favorites)?[...new Set(raw.favorites.filter(key=>present.has(key)))]:[];
  const validWish=id=>Number.isInteger(id)&&id>=0&&id<WISH_BY_ID.length;
  const cardWishes=Object.fromEntries(Object.entries(raw.cardWishes??{}).filter(([key,id])=>present.has(key)&&validWish(id)&&id>0));
  const wishHistory=Array.isArray(raw.wishHistory)?raw.wishHistory.slice(-RECENT_WISH_LIMIT).map(id=>validWish(id)?id:0):
    keys.slice(-RECENT_WISH_LIMIT).map(key=>applyWish(loadPerson(key),cardWishes[key]).wishId);
  const drama=dramaState(raw.drama);
  const packs=Object.fromEntries(Object.entries(raw.packs??{}).filter(([key,count])=>validPackKey(key)&&Number.isInteger(count)&&count>0));
  if(raw.baseLimited!==true)packs['base:1']=BASE_START; // the basic pack used to be endless: every player starts the limited version with ten
  const currentPack=validPackKey(raw.currentPack)&&packs[raw.currentPack]?raw.currentPack:(Object.keys(packs)[0]??'base:1');
  const rm=raw.market,str=v=>typeof v==='string'?v.slice(0,24):'';
  const market=rm&&Array.isArray(rm.offers)&&rm.offers.length===6&&rm.offers.every(validPackKey)?{slot:str(rm.slot),offers:rm.offers.slice(),claimed:Array.isArray(rm.claimed)?rm.claimed.filter(i=>Number.isInteger(i)&&i>=0&&i<6):[],goldClaimLevel:readGoldClaimLevel(rm),baseAt:Number.isFinite(rm.baseAt)?rm.baseAt:0}:null;
  const rt=raw.trophy,cnt=v=>Number.isSafeInteger(v)&&v>=0?v:0,cmap=(o,max)=>Object.fromEntries(Object.entries(o&&typeof o==='object'?o:{}).filter(([k,v])=>k.length<12&&Number.isSafeInteger(v)&&v>=0&&v<max).slice(0,80));
  const trophy=rt&&typeof rt==='object'?{seen:cmap(rt.seen,20),n:rt.n&&typeof rt.n==='object'?cmap(rt.n,1e9):null,legacy:rt.n?undefined:{market:cnt(rt.market),gifts:cnt(rt.gifts),ads:cnt(rt.ads),streak:cnt(rt.streak)},kinds:Array.isArray(rt.kinds)?rt.kinds.filter(k=>typeof k==='string'&&!!PACK_KINDS[k]).slice(0,200):[],day:typeof rt.day==='string'?rt.day.slice(0,12):''}:null;
  const level=raw.level&&Number.isSafeInteger(raw.level.lv)&&raw.level.lv>=1&&Number.isInteger(raw.level.charge)&&raw.level.charge>=0&&raw.level.charge<10?{lv:raw.level.lv,charge:raw.level.charge,tints:Array.isArray(raw.level.tints)?raw.level.tints.slice(0,raw.level.charge).map(t=>Math.max(0,Math.min(4,t|0))):[]}:{lv:1,charge:0,tints:[]};
  const freeUsed=Array.isArray(raw.freeUsed)?raw.freeUsed.filter(k=>typeof k==='string'&&k.length<20).slice(0,20):[];
  const giftDay=raw.giftDay&&typeof raw.giftDay.day==='string'&&Number.isInteger(raw.giftDay.count)?{day:raw.giftDay.day.slice(0,12),count:Math.max(0,raw.giftDay.count)}:null;
  const pastLives=Object.fromEntries(Object.entries(raw.pastLives??{}).filter(([key,name])=>present.has(key)&&typeof name==='string').map(([key,name])=>[key,name.slice(0,20)]));
  const nameOverrides=Object.fromEntries(Object.entries(raw.nameOverrides??{}).filter(([key,name])=>present.has(key)&&typeof name==='string').map(([key,name])=>[key,name.slice(0,20)]));
  const gifted=Array.isArray(raw.gifted)?raw.gifted.filter(key=>present.has(key)):[];
  const urPity=readUrPity(raw.urPity,keys,gifted);
  // a pre-drawn pack keeps all of its cards, so neither a reload nor a detour can redraw it
  const readPending=p=>validPack(p?.cards)?{cards:p.cards.slice(0,1),queue:validDramaQueue(p.queue),name:typeof p.name==='string'?p.name.slice(0,20):undefined,wishId:p.wishId,pack:validPackKey(p.pack)?p.pack:'base:1',
    rest:Array.isArray(p.rest)&&p.rest.length<10&&p.rest.every(c=>c&&validPack([c.key])&&Number.isInteger(c.tier))?p.rest.map(c=>({key:c.key,wishId:c.wishId,queue:validDramaQueue(c.queue),tier:c.tier})):undefined}:null;
  let pending=readPending(raw.pending);
  const parked=Object.fromEntries(Object.entries(raw.parked&&typeof raw.parked==='object'?raw.parked:{}).filter(([k])=>validPackKey(k)).map(([k,p])=>[k,readPending(p)]).filter(([,p])=>p).slice(0,80));
  if(pending){
    const person=availableWish(applyWish(loadPerson(pending.cards[0]),pending.wishId),new Set(wishHistory));
    pending.wishId=person.wishId;
    if(!pending.rest&&packCards(pending.pack)<=1)pending.rest=[];
    if(!packKind(pending.pack).famous&&dramaScore(person)<requiredDrama(drama)&&!pending.rest?.length){
      const carried=pending.queue.concat(person.historical?pending.cards:[]);
      drama.queue=[...new Set([...drama.queue,...carried])];
      pending=null;
    }
  }
  return {keys,favorites,wishHistory,cardWishes,pending,draws:Number.isSafeInteger(raw.draws)&&raw.draws>=0?raw.draws:0,sound:raw.sound!==false,guideSeen:raw.guideSeen===true,drama,packs,currentPack,market,gifted,pastLives,nameOverrides,freeUsed,giftDay,trophy,level,parked,baseLimited:true,chests:Number.isSafeInteger(raw.chests)&&raw.chests>=0?raw.chests:0,pity:readPity(raw.pity,.8,keys),pitySR:readPity(raw.pitySR,.5,keys),urPity};
}
function load(){
  try{
    const raw=JSON.parse(localStorage.getItem(STORE));
    if(!raw||typeof raw!=='object'||Array.isArray(raw))return freshSave();
    hadArchiveSave=true;
    return normalizeSave(raw);
  }catch{
    storageIssue=true;
    return freshSave();
  }
}
export const SAVE_EXPORT_FORMAT='100bcards-save',SAVE_EXPORT_VERSION=1;
export function exportSaveJson(){
  return JSON.stringify({format:SAVE_EXPORT_FORMAT,version:SAVE_EXPORT_VERSION,save});
}
export function parseSaveJson(text){
  if(typeof text!=='string'||!text.trim())return {ok:false,error:'empty'};
  let parsed;
  try{parsed=JSON.parse(text);}
  catch{return {ok:false,error:'invalid_json'};}
  if(!parsed||typeof parsed!=='object'||Array.isArray(parsed))return {ok:false,error:'invalid_format'};
  let raw=parsed;
  if(parsed.format!==undefined){
    if(parsed.format!==SAVE_EXPORT_FORMAT||parsed.version!==SAVE_EXPORT_VERSION||!parsed.save||typeof parsed.save!=='object'||Array.isArray(parsed.save)){
      return {ok:false,error:'invalid_format'};
    }
    raw=parsed.save;
  }
  const recognized=Array.isArray(raw.keys)||Number.isSafeInteger(raw.draws)||(raw.level&&Number.isSafeInteger(raw.level.lv));
  if(!recognized)return {ok:false,error:'invalid_format'};
  const data=normalizeSave(raw);
  return {
    ok:true,
    data,
    stats:{
      level:data.level.lv,
      draws:data.draws,
      cards:data.keys.length,
      favorites:data.favorites.length,
    },
  };
}
export function commitImportedSave(data){
  try{
    localStorage.setItem(STORE,JSON.stringify(data));
    storageIssue=false;
    return {ok:true};
  }catch{
    storageIssue=true;
    return {ok:false,error:'storage_failed'};
  }
}
export let save=load();
export const isNamesakeCard=key=>Object.hasOwn(save.nameOverrides,key);
export const loadCollectedPerson=key=>{const person=applyWish(loadPerson(key),save.cardWishes[key]),name=save.nameOverrides?.[key];return name?{...person,name}:person;};
const SUMMARY_ERAS=[-1000,500,1500,1900];
const cardSummaryCache=new Map();
export function cardSummary(key){
  let m=cardSummaryCache.get(key);
  if(!m){
    try{
      const p=loadPerson(key),scores=p.attributes.map(a=>a.score);
      let era=0;for(const y of SUMMARY_ERAS)if(p.birth>=y)era++;
      m={tier:p.tier,values:[...scores,p.life??-1],place:p.place,birth:p.birth,era,life:p.life,age:p.age,role:p.role,hist:!!p.historical,attr:p.attributes.map(a=>a.tier),low:Math.min(...scores),tags:p.tags.map(t=>[t.i,t.tier])};
    }catch{
      m={tier:0,values:[0,0,0,0,0,0,-1],place:'',birth:0,era:2,life:0,age:999,role:'',hist:false,attr:[0,0,0,0,0,0],low:0,tags:[]};
    }
    cardSummaryCache.set(key,m);
  }
  return m;
}
export function storeSave(){
  try{localStorage.setItem(STORE,JSON.stringify(save));storageIssue=false;}
  catch{storageIssue=true;}
}
export const LEVEL_START=[40000,10000,400,20,1],LEVEL_FULL=BASE_CARD_WEIGHTS.slice(),LEVEL_REFERENCE=100,LEVEL_CELLS=10,LEVEL_CHARGE=[1,2,4,8,16];
function originalLevelWeights(lv){
  const k=.045,t=(1-Math.exp(-k*(lv-1)))/(1-Math.exp(-k*(LEVEL_REFERENCE-1)));
  return LEVEL_START.map((a,i)=>a**(1-t)*LEVEL_FULL[i]**t);
}
function weightShares(weights){
  const total=weights.reduce((sum,w)=>sum+w,0);
  return weights.map(w=>w/total);
}
const LEVEL_REFERENCE_SHARES=weightShares(LEVEL_FULL);
const LEVEL_NEXT_SHARES=weightShares(originalLevelWeights(LEVEL_REFERENCE+1));
// Keep the original first step past 100, then taper toward each target.
const HIGH_LEVEL_CURVES=[.10,.01,.001].map((target,i)=>{
  const tier=i+2,start=LEVEL_REFERENCE_SHARES[tier],gap=target-start;
  const rate=Math.log1p(-(LEVEL_NEXT_SHARES[tier]-start)/gap);
  return {start,gap,rate};
});
export function levelWeights(lv){
  const weights=originalLevelWeights(lv),extra=lv-LEVEL_REFERENCE;
  if(extra<=0)return weights;
  const rare=weightShares(weights)[1];
  const high=HIGH_LEVEL_CURVES.map(({start,gap,rate})=>start-gap*Math.expm1(rate*extra));
  return [1-rare-high.reduce((sum,p)=>sum+p,0),rare,...high];
}
export function applyLevel(){BASE_CARD_WEIGHTS.splice(0,5,...levelWeights(save.level.lv));}
save.level??={lv:1,charge:0};
applyLevel();

const NAME_INDEX=(()=>{const map=new Map();for(const [lang,list] of Object.entries(NAME_DICT))for(const word of new Set(list.split(' ')))if(word){(map.get(word)??map.set(word,[]).get(word)).push(lang);}return map;})();
const deaccent=t=>t.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ß/g,'ss').replace(/[đĐ]/g,'d').replace(/ı/g,'i').replace(/ł/g,'l').toLowerCase();
// Scores every language by how likely its people are to carry this Latin-letter name; the phone language only tips close calls.
export function latinNameLanguage(name){
  const score={};const add=(lang,w)=>{score[lang]=(score[lang]??0)+w;};
  const letters=[[/[ñ]/i,'es',2.5],[/[ãõ]/i,'pt',3],[/[ç]/i,'pt',.8],[/[ç]/i,'fr',.8],[/[ç]/i,'tr',.6],[/[ğşı]/i,'tr',4],[/[äöüß]/i,'de',1.6],[/[öü]/i,'tr',.8],[/[éèêëàâîôûùœ]/i,'fr',1.6],[/[ìòù]/i,'it',1.2],[/[ąęłżźśćń]/i,'de',3],[/[őű]/i,'de',3],[/[åæø]/i,'de',3],[/[ăâđêôơư]|[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i,'vi',5]];
  for(const [re,lang,w] of letters)if(re.test(name))add(lang,w);
  const words=deaccent(name).split(/[^a-z]+/).filter(Boolean);
  for(const [i,word] of words.entries()){
    const known=NAME_INDEX.get(word)??NAME_INDEX.get(word.replace(/-/g,''));
    if(known)for(const lang of known)add(lang,3/known.length);
    else for(const [end,lang,w] of NAME_SUFFIXES)if(word.length>end.length+1&&word.endsWith(end)){add(lang,w);break;}
    if(i===0&&words.length>1&&NAME_INDEX.get(words.slice(0,2).join(''))){for(const lang of NAME_INDEX.get(words.slice(0,2).join('')))add(lang,1);}
  }
  // two Chinese syllables or a Korean/Japanese structure tell more than single words
  if(words.length&&words.every(w=>/^(zh|ch|sh|[bpmfdtnlgkhjqxrzcsyw])?(i|u|v|a|o|e|ai|ei|ao|ou|an|en|ang|eng|ong|ia|ie|iao|iu|ian|in|iang|ing|iong|ua|uo|uai|ui|uan|un|uang|ueng|ve|van|vn|er)+$/.test(w)&&w.length<=12))add('zh',1.2);
  const langs=(navigator.languages?.length?navigator.languages:[navigator.language||'']).map(l=>l.toLowerCase().slice(0,2));
  const phone={en:'en',es:'es',pt:'pt',fr:'fr',it:'it',de:'de',nl:'de',pl:'de',sv:'de',da:'de',nb:'de',fi:'de',cs:'de',hu:'de',ro:'de',ru:'ru',uk:'ru',tr:'tr',vi:'vi',th:'th',tl:'tl',fil:'tl',id:'id',ms:'id',ko:'ko',ja:'ja',zh:'zh',ar:'ar',fa:'fa',hi:'hi',ur:'ur',bn:'hi',sw:'ea',am:'ea',yo:'wa',ig:'wa',ha:'wa'};
  const prior=phone[langs[0]];if(prior)add(prior,.7);
  const best=Object.entries(score).sort((a,b)=>b[1]-a[1]);
  if(!best.length||best[0][1]<=.7&&!prior)return 'en';
  return best[0][0];
}

// Legacy saves claimed one gold pack per ten levels, so recover the last milestone earned.
function readGoldClaimLevel(m){
  if(Number.isSafeInteger(m.goldClaimLevel)&&m.goldClaimLevel>=0)return m.goldClaimLevel;
  return Number.isSafeInteger(m.goldClaims)&&m.goldClaims>=0?m.goldClaims*10:0;
}
