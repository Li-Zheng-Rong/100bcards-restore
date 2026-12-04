// Population math, rarities, attributes, abilities, historical profiles, and person simulation.

import { eraFor, originOf } from './geography.js';
import { NAME_LATIN, registerLatinName } from './names.js';
import { wishFor } from './wishes.js';
import { EXTRA_TRAITS, SKILLS, TRAITS } from '../data/abilities.js';
import { AGRARIAN_WORK, ATTRIBUTE_QUANTILES, BIRTH_ANCHORS, EARLY_MODERN_JOBS, EPOCHS, FAMOUS_MERIT_BY_NAME, MODERN_JOBS, NAME_POOLS, PROFILES, REGIONAL_WEIGHTS, REGIONS, SETTLED_JOBS, jobTable, tokens } from '../data/demographics.js';
import { HISTORICAL_FAME_ORDER_ALL, HISTORICAL_OCCUPATIONS, HISTORICAL_OCCUPATION_CODES_ALL, HISTORICAL_ROWS_ALL, RETIRED_HISTORICAL_IDS } from '../data/historical-bios.js';
import { BUFFETT_ID, HISTORICAL_EDITORIAL_TALENTS, HISTORICAL_PROFILES, HISTORICAL_WISH_FIXES, HISTORICAL_WISH_REPLACEMENTS } from '../data/historical-profiles.js';

export const TOTAL = 100_000_000_000;
export const TOTAL_BIG = BigInt(TOTAL);
const MOD_B = 32768, MOD_B2 = 1073741824;
export function mulAddMod(a, b, off) {
  const b2 = Math.floor(b / MOD_B2);
  const rem = b - b2 * MOD_B2;
  const b1 = rem >>> 15;
  const b0 = rem & 32767;
  let t = (a * b2) % TOTAL;
  t = (t * MOD_B + a * b1) % TOTAL;
  return (t * MOD_B + a * b0 + off) % TOTAL;
}
export const number = n => n.toLocaleString('zh-CN');
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const randomFor = (id, salt = 0) => {
  const mix = seed => {
    let x = Math.imul(seed ^ (seed >>> 16), 0x21f0aaad);
    x = Math.imul(x ^ (x >>> 15), 0x735a2d97);
    return x ^ (x >>> 15);
  };
  const high = Math.floor(id / 4294967296);
  let a=mix((id|0)^salt), b=mix(high^salt^0x85ebca6b);
  let c=mix((id|0)^0x9e3779b9), d=mix(high^0x6d2b79f5);
  return () => {
    const value=(a+b+d)|0;
    d=(d+1)|0;
    a=b^(b>>>9);
    b=(c+(c<<3))|0;
    c=(((c<<21)|(c>>>11))+value)|0;
    return (value>>>0)/4294967296;
  };
};
export const HISTORICAL_BONUS=99;
const PRESENT_MONTH=2026*12+10;
const HISTORICAL_CATEGORIES=['科学家','哲学家','国家或政府首脑','将领','大臣','宗教人物','其他历史名人'];
// Only people whose whole life is known: the living are left out.
export const CHIANG_ID=88202537867;
export const supportedPersonId=id=>id===BUFFETT_ID||(id>=1&&id<=TOTAL);
export const HISTORICAL_ROWS=HISTORICAL_ROWS_ALL.filter(row=>row[7]!==null);
HISTORICAL_ROWS.push([88202537867,"蒋介石",3,"统帅",22653,10,31,23703,4,"中国","东亚","CN",0,0,"Q16574",[[214,637,4],[203,873,4],[190,18427,3],[211,53681,3],[215,2137486,2],[217,3864219,2],[86,103728451,1],[78,257913682,1]],"Chiang Kai-shek",65,42]);
HISTORICAL_OCCUPATIONS.set(CHIANG_ID,'MILITARY PERSONNEL');
HISTORICAL_ROWS.push([BUFFETT_ID,"沃伦·巴菲特",6,"投资家",23167,8,30,24323,12,"美国","美洲","US",0,0,"Q47213",[],"Warren Buffett",52,75,1]);
HISTORICAL_OCCUPATIONS.set(BUFFETT_ID,'BUSINESSPERSON');
const HISTORICAL_OCCUPATION_CODES=HISTORICAL_OCCUPATION_CODES_ALL.filter((_,i)=>HISTORICAL_ROWS_ALL[i][7]!==null);
export const HISTORICAL_FAME_ORDER=HISTORICAL_FAME_ORDER_ALL.filter(id=>HISTORICAL_ROWS.some(row=>row[0]===id));
HISTORICAL_FAME_ORDER.push(CHIANG_ID);
export const historicalById=new Map(HISTORICAL_ROWS.map(row=>[row[0],row]));
export const retiredHistoricalIds=new Set(RETIRED_HISTORICAL_IDS);
export const DRAW_WEIGHT=TOTAL+HISTORICAL_BONUS*HISTORICAL_ROWS.length;
function idForTicket(ticket){
  if(ticket<TOTAL)return ticket+1;
  return HISTORICAL_ROWS[Math.floor((ticket-TOTAL)/HISTORICAL_BONUS)][0];
}
function drawId(){
  const sample = new Uint32Array(2);
  const space = 2 ** 53;
  const limit = space - space % DRAW_WEIGHT;
  let id;
  do {
    let raw;
    do {
      crypto.getRandomValues(sample);
      raw = (sample[0] & 0x1fffff) * 4294967296 + sample[1];
    } while(raw >= limit);
    id=idForTicket(raw % DRAW_WEIGHT);
  } while(retiredHistoricalIds.has(id));
  return id;
}
export const pick = (items, rng) => items[Math.floor(rng()*items.length)];
export function weighted(items, rng){
  let value = rng() * items.reduce((sum, item) => sum + item[0], 0);
  for(const [weight, item] of items){
    if((value -= weight) < 0) return item;
  }
  return items.at(-1)[1];
}
export const RARITIES = [
  {key:'N', threshold:TOTAL, label:'常见', rank:'常见分布', short:'普通'},
  {key:'R', threshold:1_000_000_000, label:'稀有', rank:'前100分之一', short:'前百分之一'},
  {key:'SR', threshold:10_000_000, label:'超稀有', rank:'前10000分之一', short:'前万分之一'},
  {key:'SSR', threshold:100_000, label:'极稀有', rank:'前1000000分之一', short:'前百万分之一'},
  {key:'UR', threshold:1_000, label:'至臻', rank:'前100000000分之一', short:'前亿分之一'},
];
// Card score from X, the geometric mean of the card's ranks: six attributes, lifespan (when known) and every R-or-better talent.
// Averaging in log space lets one outstanding rank make up for an ordinary one. Lower X is better.
const SCORE_A=3415230401.7532887,SCORE_Q=0.632747328071192,SCORE_B=SCORE_A*SCORE_Q;
const TIER_X=[Infinity,SCORE_A,SCORE_A*SCORE_Q**2,SCORE_A*SCORE_Q**4,SCORE_A*SCORE_Q**6];
const CARD_SCORE_THRESHOLDS=[0,100,120,140,160];
const lifeRankCache=new Map();
function lifeRank(months){
  if(!lifeRankCache.has(months))lifeRankCache.set(months,1+lifespanSurvival(months)*TOTAL);
  return lifeRankCache.get(months);
}
function cardX(attributes,tags,life,historical=false){
  let sum=0,count=0;
  for(const item of attributes){sum+=Math.log(item.scoreRank??item.rank);count++;}
  if(!historical&&life!==null&&life!==undefined){sum+=Math.log(lifeRank(life));count++;} // famous people: lifespan left out
  for(const tag of tags)if(tag.tier>=1){sum+=Math.log(tag.rank);count++;}
  return Math.exp(sum/count);
}
// Below the R line: share of ordinary draws whose X is larger (worse), as a percent; N_SCORE_X[s-1] is the X with s% of draws above it.
const N_SCORE_X=[66683898974,61448702458,57800361499,54844061924,52274890907,49946018858,47808022551,45770543144,43876621736,42080068673,40435216524,38920721356,37562504717,36324010145,35199444880,34191673115,33261581275,32400622958,31591105148,30833623083,30116973003,29433519546,28777203135,28150527446,27543249165,26963634783,26396400957,25856208165,25327242206,24812542517,24314760769,23829462221,23358472783,22902856489,22455409131,22020963972,21600954037,21191235083,20793412606,20402116403,20022835635,19653919206,19294175942,18945609291,18604016387,18271605255,17945989195,17627726231,17313159162,17007077081,16707804427,16409035425,16117743142,15826285544,15544277273,15263361417,14986692827,14715447878,14449224600,14184312816,13922562140,13667131766,13412063652,13160214874,12910755897,12665011812,12418470012,12174898257,11934171787,11696835548,11460171338,11224361983,10990379318,10757394230,10521876467,10289172455,10057106938,9825765016,9589988843,9356406685,9123689147,8887647895,8649671883,8410823949,8169621857,7924347329,7676217134,7420910167,7161396276,6895249810,6622495362,6336295009,6037428794,5722903550,5381852887,5011164566,4592747772,4088889539];
function scoreForX(x){
  // 10 points per order of magnitude above the R line, like the attributes: each rarity spans 20.
  if(x<=SCORE_A)return Math.floor(100+10*Math.log(x/SCORE_A)/Math.log(SCORE_Q)+1e-9);
  let score=0;
  while(score<98&&score<N_SCORE_X.length&&x<N_SCORE_X[score])score++;
  return score;
}
const tierForX=x=>TIER_X.findLastIndex(limit=>x<=limit);
function cardScore(attributes,tags,life){return scoreForX(cardX(attributes,tags,life));}
const cardTier=score=>CARD_SCORE_THRESHOLDS.findLastIndex(threshold=>score>=threshold);
// Whole-year lifetime bands, separate from the rank of an attribute or ability.
export function lifespanTier(months){
  if(months===null)return 0;
  return [94,115,120,122].filter(years=>months>=years*12).length;
}
export const ATTRIBUTES=['体质','智力','幸福','名气','相貌','运气'].map((name,i)=>{
  const rng=randomFor(18769+i*821,0x6b55193d);
  let multiplier=2*Math.floor(rng()*(TOTAL/2))+1;
  if(multiplier%5===0)multiplier+=2;
  return {name,multiplier,offset:Math.floor(rng()*TOTAL)};
});
/* Gifted people: fixed blocks of the population are born SR, SSR or (rarely) UR. A gifted person keeps every natural rank
   except a few standout ones, which is what lifts the whole card into that rarity. Who is gifted, and how, is fixed by the id. */
export const GIFT_MULT=2654435761,GIFT_OFFSET=7919;
// tier, first slot, count. The last block puts back the UR places famous people gave up when their rarity came to follow merit.
export const GIFT_BLOCKS=[[4,0,2000],[3,2000,300000],[2,302000,20000000],[1,20302000,200000000],[4,220302000,1892]];
// a slot of the given tier, u in [0,1) spread over every block of that tier
export function giftSlotAt(tier,u){const blocks=GIFT_BLOCKS.filter(([t])=>t===tier),total=blocks.reduce((s,b)=>s+b[2],0);let k=Math.floor(u*total);for(const [,first,count] of blocks){if(k<count)return first+k;k-=count;}return blocks[0][1];}
const giftSlot=index=>mulAddMod(GIFT_MULT,index,GIFT_OFFSET);
function giftTierOf(index){const k=giftSlot(index);for(const [tier,first,count] of GIFT_BLOCKS)if(k>=first&&k<first+count)return tier;return 0;}
let giftIndex=-1,giftB2=0,giftB1=0,giftB0=0,giftOverrides=null;
const giftResolved=new Map();
function giftCandidates(){
  if(!giftCandidates.list){
    ATTRIBUTES.forEach((a,i)=>{a._g=i;});ABILITIES.forEach((a,i)=>{a._g=100+i;});
    giftCandidates.list={attrs:[0,1,2,4,5].map(i=>ATTRIBUTES[i]),talents:ABILITIES.filter(a=>!a.minAge)};
  }
  return giftCandidates.list;
}
// One build per attempt, weakest first: either a few standout ranks (most people) or an all-rounder (some SR/SSR, every UR).
function giftBuild(tier,attempt,id){
  const {attrs,talents}=giftCandidates(),style=randomFor(id,0x91f6)(),r=randomFor(id,0x91f70000+attempt),map=new Map();
  if(tier===4||style<.15){
    const centre=9.6-.3*attempt;
    for(const a of attrs)map.set(a._g,Math.max(1,Math.floor(10**(centre+(r()-.5)*1.2))));
    return map;
  }
  const n=1+attempt%3,top=Math.log10(RARITIES[tier].threshold)+1-Math.floor(attempt/3);
  const pool=attrs.concat(talents.slice().sort(()=>r()-.5).slice(0,6)).sort(()=>r()-.5);
  for(let k=0;k<n;k++)map.set(pool[k]._g,Math.max(1,Math.floor(10**(top-r()*1.5))));
  return map;
}
function giftFor(index){
  const tier=giftTierOf(index);if(!tier)return null;
  let found=giftResolved.get(index);
  if(found===undefined){
    const id=index+1;found=null;let fallback=null;
    for(let attempt=0;attempt<18&&!found;attempt++){
      giftIndex=index;giftOverrides=giftBuild(tier,attempt,id);
      const identity=identityOf(id);
      for(const f of [.3,.5,.7,.9]){const t=snapshot(identity,Math.floor(identity.maxAge*f)).tier;if(t===tier){found=giftOverrides;break;}if(t>tier&&!fallback)fallback=giftOverrides;}
    }
    found=found??fallback??giftOverrides;
    if(giftResolved.size>4000)giftResolved.delete(giftResolved.keys().next().value);
    giftResolved.set(index,found);
  }
  return found;
}
function setGiftIndex(index){
  giftIndex=index;
  giftB2=Math.floor(index/MOD_B2);
  const rem=index-giftB2*MOD_B2;
  giftB1=rem>>>15;
  giftB0=rem&32767;
  giftOverrides=null;
  const g=giftFor(index);
  giftIndex=index;giftOverrides=g;
}
function rankAt(attribute,index){
  if(index!==giftIndex)setGiftIndex(index);
  if(giftOverrides){const rank=giftOverrides.get(attribute._g);if(rank!==undefined)return rank;}
  const a=attribute.multiplier;
  let t=(a*giftB2)%TOTAL;
  t=(t*MOD_B+a*giftB1)%TOTAL;
  return (t*MOD_B+a*giftB0+attribute.offset)%TOTAL+1;
}
function scoreForRank(rank){
  const cutoff=RARITIES[1].threshold;
  if(rank>=cutoff)return Math.floor((TOTAL-rank)/cutoff);
  return Math.floor(99+10*Math.log10(cutoff/rank)+1e-10);
}

export const ABILITIES = TRAITS.map(([name,description,examples],seed)=>({seed,name,description,examples}))
  .concat(SKILLS,EXTRA_TRAITS)
  .map(ability=>{
    const rng=randomFor(7001+ability.seed*857,0xbb67ae85);
    let multiplier=2*Math.floor(rng()*(TOTAL/2))+1;
    if(multiplier%5===0)multiplier+=2;
    return {...ability,multiplier,offset:Math.floor(rng()*TOTAL)};
  });
const ABILITY_INDEX_BY_NAME=new Map(ABILITIES.map(({name},i)=>[name,i]));

export const historicalProfile = id => Object.hasOwn(HISTORICAL_PROFILES, id) ? HISTORICAL_PROFILES[id] : null;
export const historicalProfileWishes = new Map();
for (const [,,,wishes] of Object.values(HISTORICAL_PROFILES)) {
  for (const [,zh,en] of wishes) historicalProfileWishes.set(zh,en);
}

for(const phases of Object.values(HISTORICAL_WISH_FIXES)){
  for(const [,zh,en] of phases)historicalProfileWishes.set(zh,en);
}
const ELECTED_OFFICE_COUNTRIES=new Set(['US','GB','CA','AU','NZ','IN','JP','ZA','BR','AR','CL','MX','KR','PH','IS','IE','IL']);
const EAST_ASIAN_EXAM_COUNTRIES=new Set(['CN','TW','HK','MO','KR','KP','VN']);
const ZHANG_QIAN_ID=43617863174;
const DAVID_RICARDO_ID=83617642782; // Ricardo worked as a stockbroker before writing on economics.
export function correctedHistoricalWish(id,historical,age,year,wish){
  const personal=HISTORICAL_WISH_FIXES[id]?.findLast(([fromAge])=>age>=fromAge);
  if(personal)return {text:personal[1],kind:'famous',id:0};
  if(!wish)return wish;

  const {occupation,country,categoryIndex}=historical;
  const text=wish.text;
  const rawTitle=historicalById.get(id)?.[3]??historical.title;
  const rulerWithElection=categoryIndex===2&&/(总统|首相|总理)/.test(rawTitle)&&
    (ELECTED_OFFICE_COUNTRIES.has(country)||country==='FR'&&year>=1870||country==='DE'&&year>=1949);
  const mathematician=occupation==='MATHEMATICIAN'||/数学家/.test(rawTitle);
  const officeExam=categoryIndex===4&&(!EAST_ASIAN_EXAM_COUNTRIES.has(country)&&year<1800||country==='CN'&&year<605);

  let correction;
  if(occupation==='ASTRONAUT'&&age>=14*12)correction=age<18*12?'training':'flight';
  else if(occupation==='ECONOMIST'&&categoryIndex===6&&id!==DAVID_RICARDO_ID&&/小买卖|橱窗|生意|起步的钱|合伙人|大买卖|公司|账面|产业/.test(text)){
    correction=age<18*12?'economyYouth':age<55*12?'economy':'economyElder';
  }else if(rulerWithElection&&text==='希望儿孙们别为了这把椅子反目')correction='elected';
  else if(year<1200&&text==='想把家里的钟拆开看看')correction='clock';
  else if(year<1400&&text==='希望能有一间自己的小实验室'&&(mathematician||occupation==='LINGUIST'||occupation==='PHILOSOPHER'))correction='earlyStudy';
  else if(year<1450&&text==='希望研究的钱能批下来')correction='earlySupport';
  else if(text==='希望明天观测是个晴天'){
    if(mathematician||occupation==='COMPUTER SCIENTIST'||occupation==='LINGUIST')correction='computation';
    else if(occupation==='CHEMIST')correction='laboratory';
  }else if(year<1200&&mathematician&&text==='希望这个实验能成功')correction='proof';
  else if(year<1500&&text==='希望这次稿子别被退回来')correction='manuscript';
  else if(year<500&&text==='希望第一本书能出版')correction='scholarship';
  else if(officeExam&&text==='希望这次考试能中')correction='official';
  else if(officeExam&&text==='希望能考个好名次让家里高兴')correction='childhoodReading';
  else if(occupation==='DANCER'&&/练琴|嗓子|没写完的曲子|写出一首/.test(text))correction=age>=55*12?'danceLate':'dance';
  else if(occupation==='SCULPTOR'&&text==='希望能画出心里那种颜色')correction='marble';
  else if(id===ZHANG_QIAN_ID&&text==='想知道海的那边是什么')correction='overland';
  return correction?{text:HISTORICAL_WISH_REPLACEMENTS[correction][0],kind:'famous',id:0}:wish;
}

function curatedTalents(talents) {
  return talents.map(([name,rank,fromAge]) => ({
    i:ABILITY_INDEX_BY_NAME.get(name), rank, tier:tierForRank(rank), fromAge,
  }));
}
const ABILITY_ERAS=[...new Set(ABILITIES.flatMap(({since,until})=>[since,until]).filter(Number.isFinite))].sort((a,b)=>a-b);
const ABILITY_POOLS=ABILITY_ERAS.map(year=>ABILITIES.flatMap((ability,i)=>
  !ability.minAge||year>=ability.since&&year<ability.until?[i]:[],
));
function abilities(identity,age,year,aptitude){
  const index=identity.id-1,era=ABILITY_ERAS.findLastIndex(since=>since<=year);
  const pool=ABILITY_POOLS[Math.max(0,era)],cutoff=RARITIES[1].threshold,tags=[];
  for(let k=0;k<pool.length;k++){
    const i=pool[k],rank=rankAt(ABILITIES[i],index);
    if(rank<=cutoff)tags.push({i,rank,tier:tierForRank(rank)});
  }
  const early=earlyTalent(identity,age);
  if(early)tags.push(early);
  return tags.sort((a,b)=>a.rank-b.rank);
}
// A few people born long before a modern craft existed still carry a rare gift for it.
const MODERN_TALENTS=ABILITIES.flatMap((ability,i)=>ability.since>=1850&&ability.minAge?[i]:[]);
function earlyTalent(identity,age){
  if(identity.historical||age<96)return null;
  const index=identity.id-1,lucky=randomFor(identity.id,0x7e1a0c31)()<.02;
  let best=null;
  for(const i of MODERN_TALENTS){
    if(ABILITIES[i].since<=identity.birth+110)continue;
    const rank=rankAt(ABILITIES[i],index);
    if(rank<=RARITIES[2].threshold||lucky&&rank<=RARITIES[1].threshold)if(!best||rank<best.rank)best={i,rank,tier:tierForRank(rank),early:true};
  }
  return best;
}
// Careers that can put a rare talent to use; anyone else with that talent is working against it.
const CAREER_FIT=[
  ['足球',/足球|运动员|教练/,'足球运动员'],['篮球',/篮球|运动员|教练/,'篮球运动员'],['乒乓球',/乒乓|运动员|教练/,'乒乓球运动员'],
  ['拳击',/拳击|运动员|教练/,'拳击手'],['运动训练',/运动员|教练/,'教练'],['电子竞技',/电竞|主播/,'电竞选手'],
  ['编程',/程序|工程师|研究/,'程序员'],['软件架构',/程序|工程师/,'程序员'],['网页开发',/程序|工程师|设计/,'程序员'],['移动开发',/程序|工程师/,'程序员'],
  ['机器学习',/程序|工程师|研究|分析/,'算法工程师'],['数据分析',/分析|研究|会计|程序/,'数据分析师'],['信息安全',/程序|工程师/,'安全工程师'],
  ['云平台运维',/程序|工程师|运维/,'运维工程师'],['芯片设计',/工程师|研究/,'芯片工程师'],['电子设计',/工程师|研究|维修/,'电子工程师'],
  ['歌唱',/歌手|音乐|主播|演员/,'歌手'],['作曲',/音乐|歌手/,'音乐人'],['乐器演奏',/音乐|歌手/,'乐手'],['电影表演',/演员/,'演员'],
  ['绘画',/画|设计|艺术/,'画家'],['数字绘画',/画|设计/,'插画师'],['写作',/作家|作者|记者|编辑|创作者/,'作家'],['诗歌',/诗人|作家|编辑/,'诗人'],
  ['导演',/导演|摄影|创作者/,'导演'],['电影摄影',/摄影|导演/,'摄影师'],['短视频创作',/创作者|主播/,'网络创作者'],['飞行',/飞行员/,'飞行员'],
].map(([name,fits,job])=>({i:ABILITY_INDEX_BY_NAME.get(name),fits,job}));
export function careerTalent(tags,year,age){
  if(year<1950||age<216)return null;
  let best=null;
  for(const fit of CAREER_FIT){
    const tag=tags.find(tag=>tag.i===fit.i&&!tag.early&&tag.tier>=2);
    if(tag&&(!best||tag.rank<best.tag.rank))best={...fit,tag};
  }
  return best;
}

const SURNAME_PROFILES=new Set(['turkish','russian','british','iberian','italian','french','brazil','thai','filipino','southasiaMuslim','eastafrica','europe','west','india','africa','indoModern','mediterranean','spanish','north','persian','swahili']);
export const calendar = year => year < 1 ? `公元前${1-year}年` : `公元${year}年`;
// Splits the broad cultures into the peoples who live there. Uses its own draw (extra), so nothing else about a person changes.
function nationalProfile(profile,region,year,extra){
  const {key,place}=profile,x=extra();
  if(key==='early')return region==='东非'&&year>=1000?{key:'eastafrica',place}:profile;
  if(region==='东亚'&&key.startsWith('china')&&year>-300&&x<.055)return {key:'korea',place:'朝鲜半岛'};
  if(key==='europe'){
    if(place==='不列颠群岛')return {key:'british',place};
    if(place==='伊比利亚半岛')return {key:'iberian',place};
    if(place==='东欧平原')return {key:'russian',place};
    if(x<.22)return {key:'italian',place:'意大利半岛'};
    if(x<.46)return {key:'french',place:'法兰西'};
    return profile;
  }
  if(key==='spanish'&&place==='南美大西洋沿岸')return {key:'brazil',place};
  if(key==='west'&&year>=1100&&x<.3)return {key:'turkish',place:'安纳托利亚'};
  if((key==='southeast'||key==='indoModern')&&year>=900){
    if(place==='中南半岛')return {key:'vietnam',place};
    if(place==='湄公河流域')return {key:'thai',place};
    if(year>=1600&&x<.4)return {key:'filipino',place:'菲律宾群岛'};
  }
  if(key==='india'&&year>=1200&&x<.32)return {key:'southasiaMuslim',place};
  return profile;
}
function culturalProfile(region, year, rng){
  if(year < -3199) return {key:'early', place:region};
  switch(region){
    case '东亚': {
      if(year > 600 && rng() < .09) return {key:'japan',place:'日本列岛'};
      const key = year < 500 ? 'chinaEarly' : year < 1949 ? 'chinaImperial' : 'chinaModern';
      return {key, place:pick(tokens('黄河流域/长江流域/关中/江淮/川盆地/珠江流域'),rng).replace('川盆地','四川盆地')};
    }
    case '南亚': {
      if(year < -1500) return {key:'early',place:pick(tokens('印度河流域/恒河平原/德干高原'),rng)};
      if(year >= -300 && rng()<.22) return {key:'tamil',place:pick(tokens('南印度沿岸/德干高原南缘'),rng)};
      return {key:'india',place:pick(tokens('恒河平原/印度河流域/德干高原'),rng)};
    }
    case '西亚': {
      if(year >= -750 && rng()<.28) return {key:year<650?'iran':'persian',place:'伊朗高原'};
      if(year < -200) return {key:'westAncient',place:'两河流域'};
      if(year < 650) return rng()<.42?{key:'iran',place:'两河流域'}:{key:'mediterranean',place:pick(tokens('安纳托利亚/黎凡特'),rng)};
      return {key:'west',place:pick(tokens('两河流域/阿拉伯半岛/黎凡特'),rng)};
    }
    case '欧洲': return {key:year < -900 ? 'early' : year < 500 ? 'mediterranean' : 'europe',place:pick(year < 500 ? tokens('地中海北岸/巴尔干半岛/意大利半岛') : tokens('莱茵河流域/伊比利亚半岛/中欧平原/多瑙河流域/不列颠群岛/东欧平原'),rng)};
    case '北非': return {key:year < -3100 ? 'early' : year < -300 ? 'egypt' : year < 640 ? 'nileLate' : 'west',place:year < 640 ? '尼罗河流域' : pick(tokens('尼罗河流域/马格里布'),rng)};
    case '东非': return year > 950 && rng()<.32 ? {key:'swahili',place:'东非沿岸'} : {key:'early',place:pick(tokens('东非大湖区/东非高原'),rng)};
    case '西非': return {key:year < 300 ? 'early' : 'africa',place:pick(tokens('尼日尔河流域/西非草原/几内亚湾沿岸'),rng)};
    case '东南亚': return {key:year < 500 ? 'early' : year < 1940 ? 'southeast' : 'indoModern',place:pick(tokens('中南半岛/湄公河流域/马来群岛'),rng)};
    case '美洲': {
      if(year < -1500) return {key:'early',place:pick(tokens('中美洲/安第斯山地/北美大陆'),rng)};
      if(year < 1500) return rng()<.54 ? {key:'americaEarly',place:year < 1300 ? '中美洲' : '墨西哥高原'} : {key:'andes',place:'安第斯山地'};
      if(year < 1620 || rng()<.74) return {key:'spanish',place:pick(tokens('墨西哥高原/中美洲/加勒比海沿岸/安第斯山地/南美大西洋沿岸'),rng)};
      return {key:'north',place:pick(tokens('北美东岸/北美内陆/北美西岸'),rng)};
    }
    default: return {key:year < 1000 ? 'early' : year < 1800 || rng()<.46 ? 'ocean' : 'north',place:year < 1000 ? '大洋洲' : pick(tokens('澳洲东岸/波利尼西亚群岛/南太平洋沿岸'),rng)};
  }
}
function profileName(profile,female,year,rng,id){return registerLatinName(profileNameBase(profile,female,year,rng,id),profile.key);}
function profileNameBase(profile,female,year,rng,id){
  const key=profile.key;
  const [male,woman,family]=NAME_POOLS[key],givenPool=female?woman:male;
  // Keep the same birth and lifespan random sequence as existing character IDs.
  const given=pick(givenPool,rng),suffix=pick(family,rng);
  const variant=randomFor(id,0x3c3ae271);
  if(key.startsWith('china')||key==='korea'||key==='vietnam')return suffix+given;
  if(key==='russian'&&female)return given+'·'+(suffix.endsWith('夫')?suffix.slice(0,-1)+'娃':suffix);
  if(key==='japan')return year<1875&&rng()<.8?given+'·'+suffix:suffix+given;
  if(key==='early'){
    const informal=year>=-3199||rng()<.55;
    return informal&&variant()<.08?given:suffix+'·'+given;
  }
  if(key==='west'&&year>650&&year<1860&&rng()<.57)return given+(female?'·宾特·':'·本·')+suffix.split('·').at(-1);
  const formal=SURNAME_PROFILES.has(key)&&(year>1500||rng()<.37);
  if(formal&&year>=1650&&['europe','spanish','north'].includes(key)&&variant()<.42){
    const second=pick(givenPool,variant);
    if(second!==given)return given+'·'+second+'·'+suffix;
  }
  return given+'·'+(key==='west'?suffix.split('·').at(-1):suffix);
}

const PROFILE_JOBS=Object.fromEntries(Object.entries(PROFILES).map(([key,profile])=>[key,tokens(profile[4]).map(role=>[AGRARIAN_WORK.test(role)?5:1,role])]));
function professionFor(key,year,age,rng){
  if(age<72)return '幼儿';
  if(age<168)return year>=1900&&rng()<.8?'学生':'孩童';
  if(age<216&&year>=1950&&rng()<.73)return '学生';
  const modern=MODERN_JOBS.find(([since])=>year>=since);
  if(modern)return weighted(modern[1],rng);
  const own=PROFILE_JOBS[key];
  if(key==='early'||year<-3000)return weighted(own,rng);
  const scale=own.reduce((sum,[weight])=>sum+weight,0)/16;
  const extra=(year>=1500?SETTLED_JOBS.concat(EARLY_MODERN_JOBS):SETTLED_JOBS).map(([weight,role])=>[weight*scale,role]);
  return weighted(own.concat(extra),rng);
}
// The ordinal is the position in the cumulative birth distribution, including the birth month.
// Cumulative birth ordinals at equally spaced calendar checkpoints.

const BIRTH_PERIODS=EPOCHS.map(([,epoch],i)=>{
  const end=epoch[1]===2027?2026*12+11:epoch[1]*12;
  const duration=end-epoch[0]*12;
  return {begin:epoch[0]*12,duration,last:BIRTH_ANCHORS[i].at(-1),epoch};
});
function monthOfBirth(id,epochIndex){
  const {begin,duration}=BIRTH_PERIODS[epochIndex];
  const edges=BIRTH_ANCHORS[epochIndex];
  let lo=0,hi=edges.length-1;
  while(lo<hi){
    const middle=(lo+hi)>>1;
    if(edges[middle]<id)lo=middle+1;
    else hi=middle;
  }
  const prior=lo?edges[lo-1]:(BIRTH_PERIODS[epochIndex-1]?.last??0);
  const firstMonth=Math.floor(duration*lo/edges.length);
  const span=Math.floor(duration*(lo+1)/edges.length)-firstMonth;
  return begin+firstMonth+Math.floor((id-prior-1)*span/(edges[lo]-prior));
}
// A post, not a description: "乾隆皇帝" is shown as 皇帝, "德国外交部长" as 外交部长, "唐朝将领" as 将领.
const TITLE_PREFIX=/^(美国|英国|法国|德国|苏联|苏俄|日本|印度|俄罗斯帝国|俄罗斯|俄国|奥斯曼|奥地利|意大利|伊拉克|土耳其|智利|加纳|肯尼亚|坦桑尼亚|新加坡|刚果|古巴|埃及|南非|沙特阿拉伯|巴基斯坦|朝鲜|越南|伊朗|莫卧儿|清朝|明朝|唐朝|唐代|北宋|南宋|西汉|东汉末年|东汉|蜀汉|曹魏|孙吴|东吴|武周|秦朝|秦国|齐国|战国赵国|战国|春秋|雅典|马其顿|罗马|东罗马|西罗马|迦太基|阿拉伯|倭马亚王朝|阿拔斯王朝|阿拔斯|塞尔柱|法蒂玛王朝|阿尤布王朝|蒙古帝国|蒙古|帖木儿帝国|萨法维王朝|卡扎尔王朝|孔雀王朝|托勒密王朝|阿卡德王国|古巴比伦|新巴比伦|古埃及|波斯|斯巴达|本都|伊庇鲁斯|英格兰与丹麦|英格兰|苏格兰|大不列颠|威塞克斯|丹麦|瑞典|普鲁士|哈布斯堡|神圣罗马帝国|神圣罗马|西班牙|卡斯蒂利亚|夏威夷|祖鲁|阿散蒂|马里帝国|印加|阿兹特克|蒲甘王朝|吴哥|东吁王朝|阮朝|越南陈朝|陈朝|南唐|后金|高句丽|吐蕃|匈人|德意志帝国|德川家|明郑|江户幕府|日本战国|战国|明治时期|美利坚联盟国|大哥伦比亚|南美独立战争|墨西哥革命|印度起义|古巴独立战争|海地革命|胡斯派|瓦拉几亚|波兰立陶宛|波兰|扎波罗热哥萨克|恩东戈与马坦巴|拉科塔部落|拉科塔战争|阿帕奇|迈索尔|马拉塔|伊斯兰教|基督教|天主教|唐代佛教|东晋佛教|陆军|海军|亚历山大麾下|切鲁西部族|国家或|苏联对外贸易|开国|早期|伊朗|英国陆军|法兰克|法兰克军队|蜀汉|奥斯曼海军|明朝水师|朝鲜水军|雅典海军)/;
function plainTitle(title){
  let t=String(title||'').split('、')[0];
  if(/皇帝$|^汉高祖$|^汉武帝$|^汉光武帝$|^隋文帝$|^唐太宗$|^唐玄宗$|^宋太祖$|^元世祖$|^明太祖$|^明成祖$/.test(t))return '皇帝';
  for(const [re,post] of [[/天皇$/,'天皇'],[/沙皇$/,'沙皇'],[/法老$/,'法老'],[/女王$/,'女王'],[/王后$/,'王后'],[/国王$/,'国王'],[/赞普$/,'赞普'],[/大汗$/,'大汗'],[/苏丹$/,'苏丹'],[/沙阿$/,'沙阿'],[/哈里发$/,'哈里发'],[/大公$/,'大公'],[/君主$/,'君主'],
    [/(创始人|创立者|开祖)$/,/王朝/.test(t)?'君主':'宗教领袖'],[/统治者$/,'君主'],[/核心人物$|宗教领袖$|圣徒运动领袖$/,'宗教领袖'],[/主席$/,'主席'],[/僧人$/,'僧人'],[/将领$/,'将领'],[/统帅$/,'统帅'],[/元帅$/,'元帅'],[/委员长$/,'委员长'],[/总督$/,'总督']])if(re.test(t))return post;
  for(let n=0;n<4;n++){const m=t.match(TITLE_PREFIX);if(!m||m[0].length>=t.length||t[m[0].length]==='教')break;t=t.slice(m[0].length);}
  return t;
}
function historicalIdentity(row){
  const [id,name,categoryIndex,title,birthMonth,birthDetail,birthDay,deathMonth,deathDetail,place,region,country,female,,qid,talents,originalName,looksEstimate,happyEstimate,deathDay]=row;
  const birth=Math.floor(birthMonth/12),month=birthMonth-birth*12;
  let profile=nationalProfile(culturalProfile(region,birth,randomFor(id,0x19ccfe83)),region,birth,randomFor(id,0x6e47a1c3)).key;
  if(['CN','TW','HK','MO'].includes(country))profile=birth<500?'chinaEarly':birth<1949?'chinaImperial':'chinaModern';
  if(country==='JP')profile='japan';
  if(['KR','KP'].includes(country))profile='korea';
  if(country==='MN')profile='chinaImperial';
  if(region==='欧洲')profile=birth<600?'mediterranean':'europe';
  if(country==='EG'&&birth<650)profile=birth<-330?'egypt':'nileLate';
  if(country==='US'||country==='CA'||country==='AU'||country==='NZ')profile='north';
  const life=deathMonth===null?null:Math.max(1,deathMonth-birthMonth-(deathDay!==undefined&&deathDay<birthDay?1:0));
  const maxAge=life===null?Math.max(0,Math.min(PRESENT_MONTH-birthMonth,59*12)):life-1;
  const historical={
    category:HISTORICAL_CATEGORIES[categoryIndex],categoryIndex,title:plainTitle(title),originalName,qid,country,birthDetail,birthDay,deathDetail,looksEstimate,happyEstimate,
    occupation:HISTORICAL_OCCUPATIONS.get(id),
  };
  historical.tags=curatedTalents(HISTORICAL_EDITORIAL_TALENTS[id])
    .sort((a,b)=>a.rank-b.rank);
  // The original estimates still feed the six-attribute model for legacy cards.
  historical.attributeTags=historicalProfile(id)?null:
    (id===CHIANG_ID?talents.map(([i,rank,tier])=>({i,rank,tier})):
      famousTalents(id,birth,categoryIndex,FAMOUS_CRAFT[name]??historical.occupation,talents.map(([i,rank,tier])=>({i,rank,tier}))))
      .sort((a,b)=>a.rank-b.rank);
  return {id,name,birth,month,birthMonth,maxAge,life,region,place,female:!!female,profile,historical};
}
// Extra talents for famous people, drawn from what their field calls for; the most famous get more, and some rank among history's top ten.
const FAMOUS_TALENT_POOLS={
  科学家:'逻辑推理/抽象思维/数量直觉/实验设计/好奇心/专注力/心算/工作记忆/测量/几何/图案辨识/空间推理/类比能力/毅力/细心/长期记忆',
  哲学家:'抽象思维/逻辑推理/类比能力/语言习得/写作/口才/好奇心/专注力/词汇量/想象力/长期记忆/冷静',
  国家或政府首脑:'领导力/谋略/说服力/口才/预判/冷静/抗压力/协商/感染力/面孔记忆/名字记忆/胆量/自律/适应力',
  将领:'谋略/领导力/预判/胆量/冷静/方向感/抗压力/耐力/驾驭/弓术/估距/好胜心/适应力/记路',
  大臣:'谋略/协商/条理性/说服力/文献整理/写作/口才/纠纷调解/会计/细心/耐心',
  宗教人物:'感染力/同理心/口才/毅力/讲故事/耐心/语言习得/自律/冷静/乐观',
};
// The first names are the person's signature talents.
const FAMOUS_OCCUPATION_POOLS=[
  [/^SOCCER/,'足球/身体协调/爆发力/反应速度/耐力/预判/好胜心/平衡感/运动模仿/弹跳力'],
  [/AMERICAN FOOTBALL/,'爆发力/身体协调/投掷准度/反应速度/耐力/好胜心/胆量'],
  [/BASKETBALL/,'篮球/弹跳力/身体协调/爆发力/反应速度/投掷准度/好胜心/耐力'],
  [/TABLE TENNIS/,'乒乓球/反应速度/手眼协调/预判/专注力/手稳/好胜心'],
  [/BOXER/,'拳击/爆发力/反应速度/耐力/耐痛/胆量/好胜心/身体协调'],
  [/MARTIAL/,'武术/身体协调/爆发力/反应速度/平衡感/自律/运动模仿/耐力'],
  [/SWIMMER/,'游泳/水性/耐力/爆发力/身体协调/自律'],
  [/CRICKETER/,'手眼协调/投掷准度/反应速度/身体协调/耐力/好胜心'],
  [/RACING/,'驾驶/反应速度/胆量/冷静/手眼协调/好胜心/预判'],
  [/ATHLETE/,'耐力/爆发力/身体协调/反应速度/好胜心/平衡感/自律'],
  [/CHESS/,'谋略/预判/工作记忆/专注力/逻辑推理/冷静/图案辨识'],
  [/COMPOSER/,'作曲/和声感/音高辨识/节奏感/乐器演奏/音色辨别/专注力/想象力'],
  [/MUSICIAN/,'乐器演奏/音高辨识/节奏感/和声感/音色辨别/手指灵活/感染力'],
  [/SINGER/,'歌唱/感染力/音高辨识/节奏感/音色辨别/舞蹈'],
  [/DANCER/,'舞蹈/节奏感/身体协调/平衡感/运动模仿/感染力'],
  [/PAINTER/,'绘画/色彩辨别/审美力/形状记忆/想象力/色彩记忆/手稳/空间推理'],
  [/CALLIGRAPHER/,'书法/审美力/手稳/形状记忆/专注力/写作'],
  [/COMIC ARTIST/,'绘画/讲故事/想象力/幽默感/形状记忆/审美力'],
  [/^ARTIST/,'绘画/审美力/想象力/创意联想/色彩辨别/雕刻'],
  [/SCULPTOR/,'雕刻/空间推理/手稳/审美力/形状记忆/毅力'],
  [/ARCHITECT/,'营造/空间推理/审美力/测量/几何/装饰设计/想象力'],
  [/FASHION DESIGNER/,'审美力/装饰设计/缝纫/色彩辨别/色彩记忆/想象力'],
  [/^DESIGNER/,'审美力/工业设计/装饰设计/平面设计/空间推理/想象力'],
  [/JOURNALIST/,'新闻采访/写作/口才/好奇心/词汇量/胆量'],
  [/WRITER/,'写作/讲故事/词汇量/想象力/语法感/诗歌/情绪感知/长期记忆'],
  [/FILM DIRECTOR|PRODUCER/,'导演/讲故事/审美力/想象力/领导力/电影摄影/剪辑/情绪感知'],
  [/COMEDIAN/,'幽默感/电影表演/口音模仿/感染力/运动模仿/情绪感知'],
  [/ACTOR/,'电影表演/感染力/口音模仿/情绪感知/运动模仿/幽默感'],
  [/MATHEMATICIAN/,'数量直觉/逻辑推理/抽象思维/心算/几何/图案辨识/工作记忆/专注力'],
  [/PHYSICIST/,'抽象思维/数量直觉/逻辑推理/实验设计/好奇心/心算/专注力'],
  [/ASTRONOMER/,'天文观测/数量直觉/几何/历法/测量/细心/好奇心'],
  [/CHEMIST/,'实验设计/细心/逻辑推理/好奇心/测量/嗅觉辨别'],
  [/BIOLOGIST/,'植物辨识/好奇心/细心/实验设计/图案辨识/耐心'],
  [/GEOLOGIST/,'测量/图案辨识/好奇心/细心/攀登/耐力'],
  [/COMPUTER/,'编程/逻辑推理/抽象思维/数据分析/数量直觉/软件架构'],
  [/INVENTOR/,'创意联想/机械维修/实验设计/空间推理/毅力/好奇心/电路维修'],
  [/ENGINEER/,'空间推理/测量/机械维修/数量直觉/营造/电路维修'],
  [/PSYCHOLOGIST/,'情绪感知/同理心/抽象思维/写作/逻辑推理/好奇心'],
  [/PHYSICIAN/,'护理/细心/同理心/草药辨识/逻辑推理/冷静'],
  [/LINGUIST/,'语言习得/语法感/词汇量/口音模仿/翻译/长期记忆'],
  [/HISTORIAN/,'文献整理/写作/长期记忆/语言习得/条理性/细心'],
  [/GEOGRAPHER/,'制图/方向感/测量/空间推理/好奇心/耐力'],
  [/ARCHAEOLOGIST|ANTHROPOLOGIST/,'好奇心/文献整理/细心/耐心/语言习得/图案辨识'],
  [/SOCIOLOGIST|POLITICAL SCIENTIST/,'抽象思维/写作/逻辑推理/数据分析/同理心/好奇心'],
  [/ECONOMIST/,'数量直觉/逻辑推理/抽象思维/数据分析/写作/预判'],
  [/BUSINESS/,'交易/谋略/预判/说服力/领导力/协商/会计'],
  [/LAWYER|JUDGE/,'口才/逻辑推理/说服力/纠纷调解/冷静/写作/长期记忆'],
  [/SOCIAL ACTIVIST/,'感染力/口才/说服力/毅力/同理心/领导力/胆量'],
  [/EXPLORER/,'方向感/胆量/航海/导航/耐力/适应力'],
  [/PILOT/,'飞行/飞行导航/冷静/反应速度/方向感/胆量'],
  [/ASTRONAUT/,'飞行/冷静/抗压力/耐力/反应速度/胆量'],
  [/PIRATE/,'航海/帆船操控/胆量/谋略/导航/领导力'],
  [/NOBLEMAN/,'驾驭/领导力/谋略/口才/审美力/弓术'],
  [/PUBLIC WORKER/,'条理性/协商/细心/耐心/文献整理/合作性'],
  [/POLITICIAN|DIPLOMAT/,'口才/说服力/协商/谋略/领导力/冷静/感染力'],
];
// What a few people are best known for, where the occupation on record points elsewhere.
const FAMOUS_CRAFT={'李小龙':'MARTIAL ARTS','迈克尔·杰克逊':'SINGER','弗雷迪·默丘里':'SINGER','鲍勃·马利':'SINGER','列奥纳多·达·芬奇':'PAINTER','玛丽·居里':'CHEMIST','王羲之':'CALLIGRAPHER','王献之':'CALLIGRAPHER','颜真卿':'CALLIGRAPHER','柳公权':'CALLIGRAPHER','欧阳询':'CALLIGRAPHER','怀素':'CALLIGRAPHER','米芾':'CALLIGRAPHER','赵孟頫':'CALLIGRAPHER','沃尔特·迪士尼':'COMIC ARTIST'};
const FAMOUS_CRAFT_NAMES=new Set(Object.values(FAMOUS_CRAFT));
// Occupations that are a role rather than a craft: their pool follows the person's category (ruler, general, minister...).
const FAMOUS_ROLE_OCCUPATIONS=/^(POLITICIAN|MILITARY PERSONNEL|NOBLEMAN|RELIGIOUS FIGURE|PHILOSOPHER|DIPLOMAT)$/;
const FAMOUS_FALLBACK='毅力/专注力/好奇心/冷静/适应力/想象力/口才/自律/长期记忆/细心';
const MIND_TALENTS=new Set('逻辑推理/抽象思维/数量直觉/心算/工作记忆/长期记忆/类比能力/谋略/预判/口才/说服力/语言习得/词汇量/语法感/空间推理/图案辨识/实验设计/几何/算术/专注力/规律学习/想象力/创意联想/写作/作曲/编程/领导力/协商/情景记忆/好奇心'.split('/').map(n=>ABILITY_INDEX_BY_NAME.get(n)).filter(i=>i!==undefined));
const BODY_TALENTS=new Set('耐力/爆发力/身体协调/反应速度/平衡感/握力/弹跳力/投掷准度/水性/耐痛/愈合力/耐寒/足球/篮球/乒乓球/拳击/武术/摔跤/游泳/舞蹈/攀登/运动模仿'.split('/').map(n=>ABILITY_INDEX_BY_NAME.get(n)).filter(i=>i!==undefined));
const famousOrder=id=>HISTORICAL_FAME_INDEX.get(id)??HISTORICAL_ROWS.length;
function famousPool(categoryIndex,occupation){
  // Rulers, generals, ministers, philosophers and religious figures are defined by their role; everyone else by their occupation.
  const occ=occupation||'',byRole=categoryIndex>=1&&categoryIndex<=5&&!FAMOUS_CRAFT_NAMES.has(occ)?FAMOUS_TALENT_POOLS[HISTORICAL_CATEGORIES[categoryIndex]]:null;
  return ((byRole??FAMOUS_OCCUPATION_POOLS.find(([re])=>re.test(occ))?.[1]??FAMOUS_TALENT_POOLS[HISTORICAL_CATEGORIES[categoryIndex]]??'')+'/'+FAMOUS_FALLBACK)
    .split('/').map(name=>ABILITY_INDEX_BY_NAME.get(name)).filter(i=>i!==undefined);
}
// Signature talent rank: the most famous are among history's best at it.
// Fame is not ability. Each famous person's card rarity follows what they could actually do:
// the all-time greats of their field are UR; most accomplished figures SSR; those famous mainly for a post, a birth or notoriety SR or R.

const famousMeritCache=new Map();
function famousMerit(id){
  if(id===CHIANG_ID||id===BUFFETT_ID)return 4;
  if(famousMeritCache.has(id))return famousMeritCache.get(id);
  const row=historicalById.get(id),order=famousOrder(id);
  let m=row?FAMOUS_MERIT_BY_NAME[row[16]]:undefined;
  if(m===undefined&&row){const cat=row[2];m=/^Pope /.test(row[16])?2:cat===4?2:cat===2?(order<600?3:2):cat===3?(order<1000?3:2):3;}
  m??=3;famousMeritCache.set(id,m);return m;
}
// a person's two best talents sit inside their own rarity: a UR genius can be among history's top ten, an SR figure cannot
const signatureRank=(id,order,k)=>{
  const m=famousMerit(id),h=id+k*7919;
  if(m>=4)return 1+h%(order<10?10:order<200?100:1000);
  return [0,1e7,1e5,1e3][m]+1+h%([0,9e8,9.9e6,9.9e4][m]);
};
function famousTalents(id,birth,categoryIndex,occupation,existing){
  const order=famousOrder(id),merit=famousMerit(id),count=merit<4?[0,3,5,7][merit]:order<10?14:order<100?11:order<900?8:6;
  // below UR, only the two signature talents reach the card's own rarity; every other talent sits at least one rarity lower
  const below=merit<4?RARITIES[merit].threshold+1:0;
  const r=randomFor(id,0x7a1e57),out=[],taken=new Set();
  const pool=famousPool(categoryIndex,occupation).filter(i=>(ABILITIES[i].since??-1e9)<=birth+30&&(ABILITIES[i].until??1e9)>birth);
  // the first pool entry is always the person's best talent, the second their next best
  const sig=[signatureRank(id,order,0),signatureRank(id,order,1)].sort((a,b)=>a-b);if(sig[1]===sig[0])sig[1]++;
  pool.slice(0,2).forEach((i,k)=>{const rank=sig[k];out.push({i,rank,tier:tierForRank(rank)});taken.add(i);});
  for(const tag of existing)if(!taken.has(tag.i)&&out.length<count){const rank=Math.max(tag.rank,sig[1]+1+tag.i,below);out.push({...tag,rank,tier:tierForRank(rank)});taken.add(tag.i);}
  // the rest spread across every rarity, rarest least often
  for(const i of pool.slice(2)){
    if(out.length>=count)break;if(taken.has(i))continue;taken.add(i);
    const roll=r(),rank=roll<.08?1+Math.floor(r()*1000):roll<.3?1001+Math.floor(r()*99000):roll<.65?100001+Math.floor(r()*9.8e6):2e7+Math.floor(r()*9.7e8);
    const kept=Math.max(rank,sig[1]+1+i,below);out.push({i,rank:kept,tier:tierForRank(kept)});
  }
  return out;
}
// Adult deaths follow a Gompertz law (mortality doubling roughly every 7 years), conditioned on reaching 15.
const GOMPERTZ_B=.1,GOMPERTZ_MODE_SHIFT=5.5;
function gompertzAge(mean,u){
  const c=Math.exp(-GOMPERTZ_B*(mean+GOMPERTZ_MODE_SHIFT));
  return Math.log(Math.exp(15*GOMPERTZ_B)-Math.log(u)/c)/GOMPERTZ_B;
}
function gompertzSurvival(years,mean){
  if(years<=15)return 1;
  const c=Math.exp(-GOMPERTZ_B*(mean+GOMPERTZ_MODE_SHIFT));
  return Math.exp(-c*(Math.exp(GOMPERTZ_B*years)-Math.exp(15*GOMPERTZ_B)));
}
function baseIdentityOf(id){
  const row=historicalById.get(id);
  if(row)return historicalIdentity(row);
  const rng=randomFor(id,0x243f6a88);
  const i=BIRTH_PERIODS.findIndex(period=>id<=period.last);
  const {epoch}=BIRTH_PERIODS[i];
  const [,,,,,underFive,young,adultMean]=epoch;
  const birthMonth=monthOfBirth(id,i);
  const birth=Math.floor(birthMonth/12),month=birthMonth-birth*12;
  const region=weighted(REGIONAL_WEIGHTS[i].map((weight,index)=>[weight,REGIONS[index]]),rng);
  const profile=nationalProfile(culturalProfile(region,birth,rng),region,birth,randomFor(id,0x6e47a1c3));
  const female=rng()<.491;
  const name=profileName(profile,female,birth,rng,id);
  const roll=rng();
  let life;
  if(roll<underFive)life=1+Math.floor(59*rng()**2);
  else if(roll<underFive+young)life=60+Math.floor(120*rng()*(.8+.2*rng()));
  else life=clamp(Math.round(12*gompertzAge(adultMean+(female?1.8:-1.8),Math.max(1e-12,rng()))),180,122*12);
  const maxAge=Math.min(life-1,PRESENT_MONTH-birthMonth);
  return {id,name,birth,month,birthMonth,maxAge,life,region,place:profile.place,female,profile:profile.key,birthPeriod:i};
}
const CHIANG_ROLES=[[1906,'学生'],[1911,'军人'],[1924,'军校校长'],[1926,'统帅'],[1928,'国民政府主席'],[1937,'统帅'],[1943,'国民政府主席'],[1948,'总统']];
export const WU_ZETIAN_ROLES=[[637,'才人'],[649,'尼姑'],[652,'昭仪'],[655,'皇后'],[684,'皇太后'],[690,'皇帝']];
export function snapshot(identity,age){
  const {id,birth,month,profile,life}=identity;
  const year=birth+Math.floor((month+age)/12);
  const historical=identity.historical;
  const datedRole=id===CHIANG_ID?CHIANG_ROLES.findLast(([since])=>year>=since)?.[1]:historical?.qid==='Q9738'?WU_ZETIAN_ROLES.findLast(([since])=>year>=since)?.[1]:null;
  const role=datedRole??(historical&&age>=216?historical.title:
    historical&&age>=168?'青少年':professionFor(profile,year,age,randomFor(id,0xc3194a51)));
  const aptitude=historical?null:aptitudeFor(identity);
  const tags=historical?historical.tags:abilities(identity,age,year,aptitude);
  let career=professionContext(identity,year,age,role);
  const talent=historical?null:careerTalent(tags,year,age);
  if(talent&&!talent.fits.test(career.role)&&randomFor(id,0x2c1f6b3d)()<.4)career={...career,role:talent.job};
  const attributes=attributesFor(identity,age,year,career,tags,aptitude);
  const wish=wishFor(identity,age,year,attributes);
  const x=attributes.targetX??cardX(attributes,tags,life,!!historical),score=scoreForX(x),tier=tierForX(x);
  const art=year>=1950?'modern':PROFILES[profile][3];
  return specialSnapshot({...identity,nation:originOf(identity)[0],era:eraFor(identity),year,age,remaining:life===null?null:life-age,role:career.role,wish:wish?.text,wishKind:wish?.kind,wishId:wish?.id??0,attributes,tags,x,score,tier,art});
}
// A few hand-made cards: fixed age, rarity UR, chosen talents. Two of them are prehistoric people with oddly familiar names.
const SPECIAL_PEOPLE={
  11451419198:{age:288,life:61*12,role:'说书人',attr:[88,96,118,152,128,92],tags:[['讲故事',4],['舞蹈',4],['歌唱',3],['运动模仿',3],['感染力',3],['口音模仿',2],['情绪感知',2],['幽默感',2]]},
  1635859085:{name:'埃伦·里福·马斯可',latin:'Elun Reef Musko',female:false,age:480,life:83*12,role:'制石人',attr:[72,166,58,171,62,124],tags:[['好奇心',4],['创意联想',4],['胆量',3],['毅力',3],['投掷准度',3],['制器',3],['抽象思维',2],['好胜心',2],['工作记忆',2]]},
  4469487301:{name:'唐纳多·约翰·特朗朴',latin:'Donuld Jon Trumpp',female:false,age:840,life:96*12,role:'交换货物的行商',attr:[96,118,104,176,74,142],tags:[['口才',4],['说服力',4],['感染力',3],['交易',3],['协商',3],['营造',3],['好胜心',3],['胆量',2],['抗压力',2]]},
};
for(const sp of Object.values(SPECIAL_PEOPLE))if(sp.latin)NAME_LATIN.set(sp.name,sp.latin);
export function identityOf(id){
  const base=baseIdentityOf(id),sp=SPECIAL_PEOPLE[id];
  return sp?{...base,...(sp.name?{name:sp.name}:{}),...(sp.female!==undefined?{female:sp.female}:{}),life:sp.life,maxAge:sp.life}:base;
}
function specialSnapshot(p){
  const sp=SPECIAL_PEOPLE[p.id];if(!sp)return p;
  const attributes=p.attributes.map((a,i)=>{const rank=rankForScore(sp.attr[i]);return {...a,score:sp.attr[i],rank,scoreRank:rank,tier:tierForRank(rank)};});
  const tags=sp.tags.map(([name,tier],k)=>({i:ABILITY_INDEX_BY_NAME.get(name),rank:Math.max(1,Math.floor(RARITIES[tier].threshold*(.3-k*.02))),tier}));
  const x=TIER_X[4]*.4; // just inside UR, like a famous person's card
  return {...p,role:sp.role,attributes,tags,x,score:scoreForX(x),tier:4};
}
export function drawSnapshot(identity){
  const value=crypto.getRandomValues(new Uint32Array(1))[0]/4294967296;
  const fixed=SPECIAL_PEOPLE[identity.id]?.age;
  return snapshot(identity,fixed??Math.floor(value*(identity.maxAge+1)));
}
export function drawPerson(id=drawId()){return drawSnapshot(identityOf(id));}
export const personKey=p=>p.id+':'+p.age;
export function loadPerson(key){
  const [id,age]=key.split(':').map(Number);
  const identity=identityOf(id);
  return snapshot(identity,clamp(age,0,identity.maxAge));
}

const PHYSICAL_TRAITS=new Set(['耐力','爆发力','身体协调','反应速度','运动模仿']);
const COGNITIVE_TRAITS=new Set(['空间推理','数量直觉','情景记忆','语言习得','图案辨识','创意联想','专注力']);
const PHYSICAL_SKILLS=new Set(['攀登','游泳','舞蹈','驾驭','弓术','摔跤','武术','篮球','乒乓球','足球','拳击','运动训练']);
const COGNITIVE_SKILLS=new Set(['算术','几何','天文观测','实验设计','编程','数据分析','会计','制图','翻译','导航','软件架构','芯片设计','计算机图形','飞行导航','数据可视化','机器学习','自动化','网页开发']);
const PHYSICAL_INNATE=ABILITIES.filter(ability=>PHYSICAL_TRAITS.has(ability.name));
const COGNITIVE_INNATE=ABILITIES.filter(ability=>COGNITIVE_TRAITS.has(ability.name));
const PHYSICAL_ABILITY_INDICES=ABILITIES.flatMap(({name},i)=>PHYSICAL_TRAITS.has(name)||PHYSICAL_SKILLS.has(name)?[i]:[]);
const HISTORICAL_FAME_UR=900;
const HISTORICAL_FAME_INDEX=new Map(HISTORICAL_FAME_ORDER.map((id,i)=>[id,i]));
const historicalFame=new Map(HISTORICAL_FAME_ORDER.map((id,i)=>[
  id,i<HISTORICAL_FAME_UR?i+1:RARITIES[4].threshold+i-HISTORICAL_FAME_UR+1,
]));
historicalFame.set(BUFFETT_ID,937);
const percentileOfRank=rank=>(TOTAL-rank)*100/TOTAL;
const rankForPercentile=pct=>clamp(Math.round(TOTAL*(1-pct/100)),1,TOTAL);
const tierForRank=rank=>RARITIES.findLastIndex(rarity=>rank<=rarity.threshold);
function rankForScore(score){
  if(score<99)return rankForPercentile(score+.25);
  return Math.max(1,Math.floor(RARITIES[1].threshold*10**((99-score)/10)));
}
function aptitudeInputs(identity){
  const index=identity.id-1;
  const ranks=ATTRIBUTES.map(attribute=>rankAt(attribute,index));
  const means=[PHYSICAL_INNATE,COGNITIVE_INNATE].map(group=>
    group.reduce((sum,ability)=>sum+percentileOfRank(rankAt(ability,index)),0)/group.length,
  );
  const lifeYears=identity.life===null?null:identity.life/12;
  const adultMean=identity.birthPeriod===undefined?63:BIRTH_PERIODS[identity.birthPeriod].epoch[7];
  const physicalLife=lifeYears===null?0:lifeYears<15?-7:clamp((lifeYears-adultMean)*.62,-12,19);
  const longevityFloor=lifeYears===null?0:
    lifeYears>=120?92:lifeYears>=110?79:lifeYears>=100?60:lifeYears>=90?43:lifeYears>=80?23:0;
  return {
    ranks,longevityFloor,
    physical:percentileOfRank(ranks[0])+physicalLife+(means[0]-50)*.38,
    cognitive:percentileOfRank(ranks[1])+(means[1]-50)*.62,
  };
}
function aptitudeFor(identity){
  const inputs=aptitudeInputs(identity);
  return {
    ranks:inputs.ranks,
    fitness:Math.max(inputs.longevityFloor,Math.min(98.8,attributePercentile(0,inputs.physical))),
    thinking:Math.min(98.8,attributePercentile(1,inputs.cognitive)),
  };
}
function traitFloor(tags,traits,skills,physical,seedRank=TOTAL/2){
  let pct=0;
  for(const tag of tags){
    const {name}=ABILITIES[tag.i],innate=traits.has(name);
    if(!innate&&!skills.has(name))continue;
    const direct=physical&&['耐力','爆发力','身体协调'].includes(name);
    const floor=(direct?[0,76,90,97,99.2]:innate?[0,69,84,94,97.5]:[0,62,77,88,95])[tag.tier];
    const variation=(Math.min(98.8,Math.max(0,99.6-floor)))*percentileOfRank(seedRank)*.003;
    pct=Math.max(pct,floor+variation);
  }
  return pct;
}

const AGRARIAN=AGRARIAN_WORK;
const PUBLIC_ROLE=/作者|学者|官员|说书|艺人|演员|歌手|音乐|记者|编辑|运动员|创作者|教师|研究|医者|商人|商贩|行商|掌柜|店主|书吏|抄写/;
const LARGE_AUDIENCE=/作者|记者|艺人|演员|歌手|音乐|运动员|创作者|官员/;
const WRITTEN_CULTURES=new Set(['korea','eastafrica','turkish','russian','british','iberian','italian','french','brazil','vietnam','thai','filipino','southasiaMuslim','chinaEarly','chinaImperial','chinaModern','japan','india','tamil','iran','persian','west','westAncient','mediterranean','egypt','nileLate','europe','north','spanish','swahili','indoModern','southeast']);
function professionContext(identity,year,age,originalRole){
  if(identity.historical)return {role:originalRole,urban:false};
  const rng=randomFor(identity.id,0x5279d8ef);
  const farming=AGRARIAN.test(originalRole);
  const urbanChance=year>=2000?.59:year>=1950?.44:year>=1850?.28:year>=1500?.17:year>=0?.10:year>=-3000?.065:0;
  const urban=rng()<urbanChance*(farming?.34:1);
  if(age<216||!urban||rng()>.43)return {role:originalRole,urban};
  const choices=year>=2005?jobTable('教师*5/小店店主*5/商人*4/工程师*3/公务员*3/会计*2/程序员*2/医师*1.5/研究人员*1.5/设计师*1.5/律师*1/记者*1/编辑*1/网络创作者*.8/音乐人*.5/演员*.4/运动员*.4'):
    year>=1920?jobTable('教师*5/店主*5/商人*4/职员*4/工程师*2/会计*2/医师*1.5/律师*1/记者*1/编辑*1/音乐人*.5/演员*.4/运动员*.4'):
    year>=1500?jobTable('商贩*5/商人*3/掌柜*3/医者*1.5/书吏*1.5/说书人*.6/学者*.8/印刷工*.6'):
    year>=-3000&&WRITTEN_CULTURES.has(identity.profile)?jobTable('市集商贩*5/手艺人*5/书吏*1.2/医者*1/抄写员*.8/行商*2/学者*.5'):
    jobTable('交换货物的行商/手艺人/搬运工');
  return {role:weighted(choices,rng),urban};
}
function fameExposure(year,age,{role,urban},rank,looks=50){
  const time=year>=2005?40:year>=1995?33:year>=1950?23+(year-1950)*.19:
    year>=1800?10+(year-1800)*.08:year>=1450?6+(year-1450)*.01:year>=0?2+(year/1450)*4:year>=-3500?1:0;
  const publicRole=PUBLIC_ROLE.test(role),largeAudience=LARGE_AUDIENCE.test(role);
  const isolated=!urban&&AGRARIAN.test(role);
  const career=age<72?-11:age<216?-6:Math.min(9,(age-216)/75);
  const reach=urban?9:isolated?-9:0;
  const imageReach=year>=1920&&/演员|歌手|创作者/.test(role)?(looks-50)*.11:0;
  const occupation=(largeAudience?19:publicRole?12:0)+imageReach;
  return {score:percentileOfRank(rank)*.72+time+career+reach+occupation,publicRole,largeAudience,isolated};
}
function ordinaryFameRank(rank,year,age,exposure){
  const historicalSSR=HISTORICAL_FAME_ORDER.length-HISTORICAL_FAME_UR;
  const urbanCareer=exposure.publicRole||exposure.score>=92;
  if(age>=180&&!(year<1450&&exposure.isolated)){
    const penalty=year>=1995?(urbanCareer?1:4):year>=1800?(urbanCareer?2:12):(urbanCareer?3:35);
    const tail=rank*penalty;
    if(tail<=RARITIES[1].threshold){
      return tail+HISTORICAL_FAME_UR+(tail>RARITIES[4].threshold-HISTORICAL_FAME_UR?historicalSSR:0);
    }
  }
  return rankForPercentile(Math.min(98.95,attributePercentile(2,exposure.score)));
}
const SPORTS_OCCUPATIONS=new Set(['AMERICAN FOOTBALL PLAYER','ATHLETE','BASEBALL PLAYER','BASKETBALL PLAYER','BOXER','CRICKETER','CYCLIST','DANCER','GYMNAST','MARTIAL ARTS','SOCCER PLAYER','SWIMMER','TABLE TENNIS PLAYER','TENNIS PLAYER','WRESTLER']);
const RESEARCH_OCCUPATIONS=new Set(['ANTHROPOLOGIST','ARCHAEOLOGIST','ASTRONOMER','BIOLOGIST','CHEMIST','COMPUTER SCIENTIST','ECONOMIST','LINGUIST','MATHEMATICIAN','PHYSICIST','POLITICAL SCIENTIST','PSYCHOLOGIST','SOCIOLOGIST']);
const HISTORICAL_SKILLS={
  'ACTOR':'电影表演','ARCHITECT':'营造','BASKETBALL PLAYER':'篮球','BIOLOGIST':'实验设计','BOXER':'拳击','CHEMIST':'实验设计',
  'COMPOSER':'作曲','COMPUTER SCIENTIST':'编程','DANCER':'舞蹈','DIPLOMAT':'协商','FILM DIRECTOR':'导演',
  'HISTORIAN':'文献整理','JOURNALIST':'新闻采访','MARTIAL ARTS':'武术','MUSICIAN':'乐器演奏','PAINTER':'绘画','PILOT':'飞行',
  'SCULPTOR':'雕刻','SINGER':'歌唱','SOCCER PLAYER':'足球','SWIMMER':'游泳','TABLE TENNIS PLAYER':'乒乓球','WRITER':'写作','WRESTLER':'摔跤',
};
const ABILITY_INDEX=new Map(ABILITIES.map(({name},i)=>[name,i]));
function historicalSkillIndex(historical){
  const name=historical.title.includes('武术家')?'武术':HISTORICAL_SKILLS[historical.occupation];
  return ABILITY_INDEX.get(name);
}
function legacyHistoricalAbilities({id,historical},age,year){
  if(id===CHIANG_ID)return historical.attributeTags;
  const i=historicalSkillIndex(historical),ability=ABILITIES[i];
  if(!ability||year<ability.since||year>=ability.until||age<ability.minAge+72||historical.attributeTags.some(tag=>tag.i===i))return historical.attributeTags;
  const order=famousOrder(id),rank=signatureRank(id,order,2)+(order<10?10:order<200?100:order<900?1000:5000);
  return historical.attributeTags.concat({i,rank,tier:tierForRank(rank)}).sort((a,b)=>a.rank-b.rank);
}
const HISTORICAL_MIND=[97,95,82,86,85,77,68];
const HISTORICAL_CASES={
  Q859:{body:122},Q913:{body:108},Q91:{body:112},Q8479:{body:124},Q3044:{body:112},Q720:{body:118},Q8409:{body:118}, // known for size, strength or a soldier's life
  Q5588:{body:[18,24]},Q8007:{body:[39,28]}, // an accident at 18; polio at 39
  Q762:{body:108,looks:115},Q42786:{looks:142},Q106529:{looks:140},Q34851:{looks:142},X89299638955:{looks:138},Q5679:{looks:122},Q36107:{body:146}, // famous looks and build
  Q4604:{body:118,why:{0:'身材高大，精通射箭和驾车，活到七十多岁。'},source:'https://en.wikipedia.org/wiki/Confucius'},
  Q937:{mind:154,why:{1:'创立相对论，并因光电效应定律获诺贝尔物理学奖。'},source:'https://www.nobelprize.org/prizes/physics/1921/einstein/facts/'},
  Q7186:{mind:151,why:{1:'研究放射性，分别获得诺贝尔物理学奖和化学奖。'},source:'https://www.nobelprize.org/prizes/chemistry/1911/marie-curie/facts/'},
  Q17714:{mind:147,body:[21,20],luck:86,why:{0:'成年后患运动神经元病，行动能力逐步受限。',1:'在黑洞物理与宇宙学研究中取得重要成果。',5:'确诊后仍继续生活和研究数十年。'},source:'https://www.cai.cam.ac.uk/stephen-hawking-caius-speech'},
  Q16397:{body:143,why:{0:'少年时代开始习武，成年后从事武术教学和动作电影。'},source:'https://brucelee.com/bruce-lee/'},
  Q4616:{looks:146,luck:36,why:{4:'她的银幕形象成为二十世纪流行文化的一部分。',5:'获得广泛的事业机会，36 岁时去世。'},source:'https://www.smithsonianmag.com/arts-culture/just-the-right-touch-73544002/'},
  Q38203:{mind:109,luck:39,why:{1:'幼年失去视听能力后，学会多种沟通方式并从事写作。',5:'幼年失去视听能力，后来得到安妮·沙利文长期指导。'},source:'https://www.afb.org/about-afb/history/online-museums/helen-keller-museum/childhood'},
  Q8023:{luck:46,why:{5:'生平有超过 27 年在狱中度过，获释后出任南非总统。'},source:'https://www.nelsonmandela.org/trials-and-prison-chronology'},
  Q5582:{luck:32,why:{5:'生前经历健康困扰，艺术声誉主要在身后扩大。'},source:'https://www.vangoghmuseum.nl/en/art-and-stories/stories/vincents-illness-and-the-healing-power-of-art'},
};
export function historicalAgeBoundaries({id,historical,birthMonth,maxAge}){
  const profile=historicalProfile(id);
  if(profile){
    const [,changes,talents,wishes]=profile;
    const points=[...changes.map(change=>change[0]),...talents.map(tag=>tag[2]),...wishes.map(wish=>wish[0])];
    return [0,...new Set(points.filter(age=>age>0&&age<=maxAge)),maxAge+1].sort((a,b)=>a-b);
  }
  const skill=ABILITIES[historicalSkillIndex(historical)];
  const biography=HISTORICAL_CASES[historical.qid];
  const milestones=[];
  if(skill)milestones.push(Math.max(skill.minAge+72,skill.since*12-birthMonth),skill.until*12-birthMonth);
  if(Array.isArray(biography?.body))milestones.push(biography.body[0]*12);
  if(biography?.looks!==undefined)milestones.push(16*12);
  return [0,...new Set(milestones.filter(age=>age>0&&age<=maxAge).sort((a,b)=>a-b)),maxAge+1];
}
const HISTORICAL_ATTRIBUTE_BASIS=[
  '参考生平寿命、职业的身体要求与相关专长。',
  '参考本人职业、公开成就与相关专长。',
  '参考生平记载中的际遇与心境。',
  '参考 Pantheon 历史知名度及在人物卡名单中的次序。',
  '参考画像、照片与同时代人的描述。',
  '参考所处年代、寿命及有记录的重要际遇。',
];
const FAMOUS_WARRIORS=new Set(['项羽','吕布','关羽','张飞','赵云','马超','典韦','许褚','李存孝','霍去病','李广','薛仁贵','尉迟恭','秦琼','岳飞','常遇春','斯巴达克斯','列奥尼达一世','阿喀琉斯','亚历山大大帝','理查一世','汉尼拔','冉闵','高长恭','罗成','杨再兴','戚继光','宫本武藏','本多忠胜','真田幸村','源义经','乙支文德','西莫·海耶','萨拉丁','贝尔特朗·杜·盖克兰','威廉·华莱士','罗伯特一世','贞德','圣女贞德','图帕克·阿马鲁']);
function historicalCardTarget(id,merit){
  if(id===CHIANG_ID)return SCORE_A*SCORE_Q**6.2;
  if(id===BUFFETT_ID)return SCORE_A*SCORE_Q**6.9;
  if(id===88284372141||id===87801627524)return SCORE_A*SCORE_Q**6.2; // Adolf Hitler and Joseph Stalin, card score only.
  const count=HISTORICAL_FAME_ORDER.length,order=HISTORICAL_FAME_INDEX.get(id)??count;
  const [lo,hi]=[[0,0],[104,118],[121,138],[141,158],[161,174]][merit];
  const score=Math.min(hi,lo+(hi-lo)*(1-Math.log(order+1)/Math.log(count))+randomFor(id,0x5c0e)()*3);
  return SCORE_A*SCORE_Q**((score-100)/10);
}
function historicalAttributes(identity,age){
  const profile=historicalProfile(identity.id);
  if(profile){
    const [base,changes,,,basis,source]=profile;
    const scores=base.slice();
    for(const [fromAge,axis,score] of changes){
      if(fromAge>age)break;
      if(axis!==0)scores[axis]=score;
    }
    const list=ATTRIBUTES.map(({name},i)=>{
      if(i===3){
        // Historically curated profiles share the original fame rankings.
        const rank=identity.id===CHIANG_ID?rankForScore(169):historicalFame.get(identity.id);
        return {name,rank,scoreRank:rank,score:scoreForRank(rank),tier:tierForRank(rank),
          basis:HISTORICAL_ATTRIBUTE_BASIS[i],source:null};
      }
      const rank=rankForScore(scores[i]);
      return {name,rank,scoreRank:rank,score:scores[i],tier:tierForRank(rank),basis,source};
    });
    list.targetX=historicalCardTarget(identity.id,famousMerit(identity.id));
    return list;
  }
  if(identity.id===CHIANG_ID){
    const values=[87,126,42,169,65,91];
    const notes=['参考军事训练与较长寿命，未设定为顶尖体能。','参考军政组织与权力协调能力，同时考虑重大决策的局限。','游戏估值：长期政治与战争压力，无法直接测量个人幸福。','参考其在二十世纪中国近现代史中的广泛知名度。','游戏估值，依据历史照片。','游戏估值：较长寿命与政治际遇，亦经历重大挫折。'];
    const list=ATTRIBUTES.map(({name},i)=>{const rank=rankForScore(values[i]);return {name,rank,scoreRank:rank,score:values[i],tier:tierForRank(rank),basis:notes[i],source:null};});
    list.targetX=SCORE_A*SCORE_Q**6.2;
    return list;
  }
  const {id,historical:{qid,occupation,categoryIndex,looksEstimate,happyEstimate},life,birth,birthMonth}=identity;
  const year=Math.floor((birthMonth+age)/12);
  const tags=legacyHistoricalAbilities(identity,age,year);
  const referenceAge=Math.min(30*12,identity.maxAge);
  const bodyTags=legacyHistoricalAbilities(identity,referenceAge,Math.floor((birthMonth+referenceAge)/12));
  const custom=HISTORICAL_CASES[qid]??{};
  const years=life===null?null:life/12;
  const sports=SPORTS_OCCUPATIONS.has(occupation);
  const active=sports||categoryIndex===3||['ASTRONAUT','EXPLORER','PILOT'].includes(occupation);
  const baselineBody=years===null?56:clamp(57+(years-60)*.49,42,96);
  // Commanders before the modern era rode and fought with their troops; the famous fighters among them were exceptional.
  const generalBody=categoryIndex!==3?0:FAMOUS_WARRIORS.has(identity.name)?128+randomFor(id,0x6b0d)()*12:birth<1800?100+randomFor(id,0x6b0d)()*14:84+randomFor(id,0x6b0d)()*10;
  const sportsBody=!sports?0:/RACING/.test(occupation)?96+randomFor(id,0x5b1d)()*8:(famousMerit(id)>=3?128:114)+randomFor(id,0x5b1d)()*12; // champions are among the fittest people who ever lived
  const trainedBody=Math.max(baselineBody,sports?sportsBody:active?76:0,generalBody,traitFloor(bodyTags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true));
  const body=typeof custom.body==='number'?custom.body:trainedBody;
  const merit=famousMerit(id),mindFloor=merit>=4?HISTORICAL_MIND[categoryIndex]:merit===3?HISTORICAL_MIND[categoryIndex]-8:merit===2?Math.min(HISTORICAL_MIND[categoryIndex]-18,70):56;
  const mind=Math.max(mindFloor,RESEARCH_OCCUPATIONS.has(occupation)?(merit>=3?101:84):0,
    ['CHESS PLAYER','INVENTOR','ENGINEER','PHILOSOPHER'].includes(occupation)?103:0,
    ['ARCHITECT','COMPOSER','WRITER','HISTORIAN','LAWYER','DIPLOMAT'].includes(occupation)?87:0,
    traitFloor(tags,COGNITIVE_TRAITS,COGNITIVE_SKILLS,false));
  const contemporaryLife=birth>=1900?69:birth>=1750?62:55;
  const luck=years===null?50:clamp(50+(years-contemporaryLife)*.52,22,90);
  // Looks and happiness come from recorded descriptions where they exist; otherwise from the life itself plus individual variation.
  const jitter=(salt,span)=>(randomFor(id,salt)()-.5)*span;
  const happy=happyEstimate??clamp(50+(years===null?0:(years-contemporaryLife)*.25)-(years!==null&&years<35?10:0)+jitter(0x4a17,24),15,85);
  const looks=looksEstimate??clamp(52+jitter(0x10c5,28)+(birth>=1900&&['ACTOR','SINGER','DANCER'].includes(occupation)?16:0),25,88);
  const scores=[body,custom.mind??mind,happy,0,age>=16*12?(custom.looks??looks):clamp(looks,30,70),Math.min(custom.luck??luck,luckCap(life))];
  const raw=scores.map((score,i)=>i===3?historicalFame.get(id):rankForScore(Math.floor(score)));
  // Intellect and physique cannot sit far below the talents that depend on them.
  for(const [slot,set,material] of [[1,MIND_TALENTS,tags],[0,BODY_TALENTS,bodyTags]]){
    const ranks=material.filter(tag=>set.has(tag.i)&&tag.tier===4).map(tag=>tag.rank).sort((a,b)=>a-b);
    if(ranks.length>=2)raw[slot]=Math.min(raw[slot],ranks[1]*30);
    else if(ranks.length===1)raw[slot]=Math.min(raw[slot],ranks[0]*400);
  }
  const target=historicalCardTarget(id,merit);
  // The rarity is set by merit alone; the numbers shown are the person's own estimates, unscaled.
  const list=ATTRIBUTES.map(({name},i)=>{
    // Shown values are the historical estimates; the card score uses the pulled-up ranks so every famous card stays UR.
    // when the card is pulled down, what is shown comes down with it: no more brilliant numbers on a modest card
    const rank=raw[i],scoreRank=rank;
    const note=(i===4&&age<16*12)||(i===0&&Array.isArray(custom.body))?null:custom.why?.[i];
    return {name,rank,scoreRank,score:scoreForRank(rank),tier:tierForRank(rank),
      basis:note??HISTORICAL_ATTRIBUTE_BASIS[i],source:note?custom.source:null};
  });
  list.targetX=target;
  return list;
}
// Luck has to fit the whole life: above 50 nobody dies before 3, above 90 everyone passes 10, above 99 everyone passes 20.
const luckCap=life=>life===null||life===undefined?Infinity:life<36?50:life<120?90:life<240?99:Infinity;
const cappedLuck=(id,pct,cap)=>pct<=cap?pct:cap-randomFor(id,0x1ac7)()*cap*.3;
function attributesFor(identity,age,year,career,tags,aptitude){
  if(identity.historical)return historicalAttributes(identity,age);
  const {ranks,fitness,thinking}=aptitude;
  // Base the physique bonuses on the person's birth era, independent of the drawn age.
  const index=identity.id-1,bodyTags=[];
  for(const i of PHYSICAL_ABILITY_INDICES){
    const {minAge,since,until}=ABILITIES[i];
    if(minAge&&(identity.birth<since||identity.birth>=until))continue;
    const rank=rankAt(ABILITIES[i],index);
    if(rank<=RARITIES[1].threshold)bodyTags.push({i,tier:tierForRank(rank)});
  }
  const baseBodyPct=Math.max(fitness,traitFloor(bodyTags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true,ranks[0]));
  const bodyPct=Math.max(fitness,traitFloor(tags,PHYSICAL_TRAITS,PHYSICAL_SKILLS,true,ranks[0]));
  const mindPct=Math.max(thinking,traitFloor(tags,COGNITIVE_TRAITS,COGNITIVE_SKILLS,false,ranks[1]));
  const ageYears=age/12;
  const relativeLife=identity.life/12-BIRTH_PERIODS[identity.birthPeriod].epoch[7];
  const cap=luckCap(identity.life);
  const luckPct=cappedLuck(identity.id,clamp(percentileOfRank(ranks[5])+clamp(relativeLife*.17,-9,9),0,98.8),cap);
  const looksPct=clamp(percentileOfRank(ranks[4])+(bodyPct-50)*.075-clamp((ageYears-66)*.19,0,7),0,98.8);
  const happyBase=percentileOfRank(ranks[2]);
  const happyPct=clamp(happyBase+(bodyPct-50)*.13+(luckPct-50)*.10,0,98.8);
  const fame=ordinaryFameRank(ranks[3],year,age,fameExposure(year,age,career,ranks[3],looksPct));
  // A percentile clamped to zero would put everyone on the very last rank; spread them over the bottom 1% instead.
  const spread=(rank,axis)=>rank<TOTAL?rank:TOTAL-Math.floor(randomFor(identity.id,0x5b10+axis)()*(RARITIES[1].threshold-1));
  const preserveRare=(axis,pct)=>ranks[axis]<=RARITIES[1].threshold?ranks[axis]:rankForPercentile(pct);
  const linked=[
    Math.min(ranks[0]<=RARITIES[1].threshold?ranks[0]:TOTAL,rankForPercentile(baseBodyPct)),
    Math.min(ranks[1]<=RARITIES[1].threshold?ranks[1]:TOTAL,rankForPercentile(mindPct)),
    preserveRare(2,happyPct),fame,preserveRare(4,looksPct),cap<=99?rankForPercentile(luckPct):preserveRare(5,luckPct),
  ].map(spread);
  return ATTRIBUTES.map(({name},i)=>{
    const rank=linked[i];
    return {name,rank,score:scoreForRank(rank),tier:tierForRank(rank)};
  });
}
function trainingAdjustment(ability,aptitude){
  const score=PHYSICAL_SKILLS.has(ability.name)?aptitude.fitness:
    COGNITIVE_SKILLS.has(ability.name)?aptitude.thinking:50;
  return Math.round((50-score)*.46);
}

function attributePercentile(axis,score){
  const quantiles=ATTRIBUTE_QUANTILES[axis];
  if(!quantiles.length)return clamp(score,0,98.9);
  let low=0,high=quantiles.length-1;
  if(score<=quantiles[low])return 0;
  if(score>=quantiles[high])return 100;
  while(high-low>1){
    const middle=(low+high)>>1;
    if(quantiles[middle]<=score)low=middle;
    else high=middle;
  }
  const start=quantiles[low],end=quantiles[high];
  return 100*(low+(score-start)/Math.max(.000001,end-start))/(quantiles.length-1);
}

export function lifespanSurvival(months){
  if(months<1)return 1;
  if(months>=122*12)return 0;
  const underFive=1-Math.sqrt(Math.min(1,months/59));
  const youth=(clamp((months-59)/120,0,1));
  const young=1-(Math.sqrt(.64+.8*youth)-.8)/.4;
  const years=(months+.5)/12;
  let last=0,survival=0;
  for(const {epoch,last:end} of BIRTH_PERIODS){
    const [start,,,,,infantRate,youngRate,mean]=epoch;
    const spread=start>=1951?13:16;
    const adult=months<180?1:.491*gompertzSurvival(years,mean+1.8)+.509*gompertzSurvival(years,mean-1.8);
    survival+=(end-last)/TOTAL*(infantRate*underFive+youngRate*young+(1-infantRate-youngRate)*adult);
    last=end;
  }
  return clamp(survival,0,1);
}

export function validKey(key){
  if(typeof key!=='string'||!/^\d{1,12}:\d{1,4}$/.test(key))return false;
  const [id,age]=key.split(':').map(Number);
  return supportedPersonId(id)&&age<122*12&&!retiredHistoricalIds.has(id);
}
