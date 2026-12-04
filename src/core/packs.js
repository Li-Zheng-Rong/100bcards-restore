// Pack definitions, historical tier pools, drama scoring, reserves, and card drawing.

import { BIRTH_GROUP_WEIGHTS, acceptsBirthDate, birthGroup, rollBirthGroup } from './geography.js';
import { ABILITIES, ATTRIBUTES, DRAW_WEIGHT, GIFT_BLOCKS, GIFT_MULT, GIFT_OFFSET, HISTORICAL_BONUS, HISTORICAL_FAME_ORDER, HISTORICAL_ROWS, RARITIES, TOTAL, TOTAL_BIG, careerTalent, clamp, drawPerson, drawSnapshot, giftSlotAt, historicalAgeBoundaries, historicalById, identityOf, lifespanSurvival, loadPerson, mulAddMod, personKey, pick, retiredHistoricalIds, snapshot, validKey, weighted } from './population.js';
import { RECENT_WISH_LIMIT, availableWish } from './wishes.js';
import { TRAITS } from '../data/abilities.js';
import { DRAMA_RESERVE_LEVELS, DRAMA_WINDOWS, LONGEVITY_IDS, REGIONAL_RESERVES, SCORE_HISTOGRAM } from '../data/demographics.js';

export const BASE_CARD_WEIGHTS=[1000,500,100,10,1];
// Pack kinds: continent packs only hold people born there; the rare pack never holds N.
// two thirds N; the rest keep their usual proportions
export const NAME_PACK_WEIGHTS=[2*BASE_CARD_WEIGHTS.slice(1).reduce((a,b)=>a+b,0),...BASE_CARD_WEIGHTS.slice(1)];
export const PACK_KINDS={
  base:{name:'基础包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null},
  africa:{name:'非洲包',groups:[0,6,10],weights:BASE_CARD_WEIGHTS,lon:20},
  asia:{name:'亚洲包',groups:[1,2,3,4,8],weights:BASE_CARD_WEIGHTS,lon:95},
  europe:{name:'欧洲包',groups:[5],weights:BASE_CARD_WEIGHTS,lon:15},
  americas:{name:'美洲包',groups:[7],weights:BASE_CARD_WEIGHTS,lon:-75},
  oceania:{name:'大洋洲包',groups:[9],weights:BASE_CARD_WEIGHTS,lon:145},
  rare:{name:'稀有包',groups:null,weights:[0,500,100,10,1],lon:null},
  gold:{name:'黄金包',groups:null,weights:[0,0,0,1,0],lon:null},
  past:{name:'前世回忆包',groups:null,weights:NAME_PACK_WEIGHTS,lon:null},
  namesake:{name:'同名之缘包',groups:null,weights:NAME_PACK_WEIGHTS,lon:null},
};
// Country and era packs: a filter on who can be inside, and a rare twin for each country.
PACK_KINDS.cn={name:'中国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:105,sky:'asia',filter:{profiles:["chinaEarly", "chinaImperial", "chinaModern"],places:null,countries:["CN", "TW", "HK", "MO"]},shelf:'normal'};
PACK_KINDS.cnRare={name:'稀有中国包',groups:null,weights:[0,500,100,10,1],lon:105,sky:'rare',filter:{profiles:["chinaEarly", "chinaImperial", "chinaModern"],places:null,countries:["CN", "TW", "HK", "MO"]},shelf:'blue'};
PACK_KINDS.jp={name:'日本包',groups:null,weights:BASE_CARD_WEIGHTS,lon:138,sky:'asia',filter:{profiles:["japan"],places:null,countries:["JP"]},shelf:'normal'};
PACK_KINDS.jpRare={name:'稀有日本包',groups:null,weights:[0,500,100,10,1],lon:138,sky:'rare',filter:{profiles:["japan"],places:null,countries:["JP"]},shelf:'blue'};
PACK_KINDS.kr={name:'韩国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:127,sky:'asia',filter:{profiles:["korea"],places:null,countries:["KR"]},shelf:'normal'};
PACK_KINDS.krRare={name:'稀有韩国包',groups:null,weights:[0,500,100,10,1],lon:127,sky:'rare',filter:{profiles:["korea"],places:null,countries:["KR"]},shelf:'blue'};
PACK_KINDS.in={name:'印度包',groups:null,weights:BASE_CARD_WEIGHTS,lon:78,sky:'asia',filter:{profiles:["india", "tamil"],places:null,countries:["IN"]},shelf:'normal'};
PACK_KINDS.inRare={name:'稀有印度包',groups:null,weights:[0,500,100,10,1],lon:78,sky:'rare',filter:{profiles:["india", "tamil"],places:null,countries:["IN"]},shelf:'blue'};
PACK_KINDS.pk={name:'巴基斯坦包',groups:null,weights:BASE_CARD_WEIGHTS,lon:70,sky:'asia',filter:{profiles:["southasiaMuslim"],places:null,countries:["PK"]},shelf:'normal'};
PACK_KINDS.pkRare={name:'稀有巴基斯坦包',groups:null,weights:[0,500,100,10,1],lon:70,sky:'rare',filter:{profiles:["southasiaMuslim"],places:null,countries:["PK"]},shelf:'blue'};
PACK_KINDS.vn={name:'越南包',groups:null,weights:BASE_CARD_WEIGHTS,lon:106,sky:'oceania',filter:{profiles:["vietnam"],places:null,countries:["VN"]},shelf:'normal'};
PACK_KINDS.vnRare={name:'稀有越南包',groups:null,weights:[0,500,100,10,1],lon:106,sky:'rare',filter:{profiles:["vietnam"],places:null,countries:["VN"]},shelf:'blue'};
PACK_KINDS.th={name:'泰国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:101,sky:'oceania',filter:{profiles:["thai"],places:null,countries:["TH"]},shelf:'normal'};
PACK_KINDS.thRare={name:'稀有泰国包',groups:null,weights:[0,500,100,10,1],lon:101,sky:'rare',filter:{profiles:["thai"],places:null,countries:["TH"]},shelf:'blue'};
PACK_KINDS.ph={name:'菲律宾包',groups:null,weights:BASE_CARD_WEIGHTS,lon:122,sky:'oceania',filter:{profiles:["filipino"],places:null,countries:["PH"]},shelf:'normal'};
PACK_KINDS.phRare={name:'稀有菲律宾包',groups:null,weights:[0,500,100,10,1],lon:122,sky:'rare',filter:{profiles:["filipino"],places:null,countries:["PH"]},shelf:'blue'};
PACK_KINDS.id={name:'印尼包',groups:null,weights:BASE_CARD_WEIGHTS,lon:113,sky:'oceania',filter:{profiles:["indoModern", "southeast"],places:["马来群岛"],countries:["ID"]},shelf:'normal'};
PACK_KINDS.idRare={name:'稀有印尼包',groups:null,weights:[0,500,100,10,1],lon:113,sky:'rare',filter:{profiles:["indoModern", "southeast"],places:["马来群岛"],countries:["ID"]},shelf:'blue'};
PACK_KINDS.tr={name:'土耳其包',groups:null,weights:BASE_CARD_WEIGHTS,lon:35,sky:'africa',filter:{profiles:["turkish"],places:null,countries:["TR"]},shelf:'normal'};
PACK_KINDS.trRare={name:'稀有土耳其包',groups:null,weights:[0,500,100,10,1],lon:35,sky:'rare',filter:{profiles:["turkish"],places:null,countries:["TR"]},shelf:'blue'};
PACK_KINDS.ir={name:'伊朗包',groups:null,weights:BASE_CARD_WEIGHTS,lon:53,sky:'africa',filter:{profiles:["iran", "persian"],places:null,countries:["IR"]},shelf:'normal'};
PACK_KINDS.irRare={name:'稀有伊朗包',groups:null,weights:[0,500,100,10,1],lon:53,sky:'rare',filter:{profiles:["iran", "persian"],places:null,countries:["IR"]},shelf:'blue'};
PACK_KINDS.ar={name:'阿拉伯包',groups:null,weights:BASE_CARD_WEIGHTS,lon:45,sky:'africa',filter:{profiles:["west"],places:["阿拉伯半岛", "两河流域", "黎凡特", "马格里布"],countries:["SA", "IQ", "SY", "LB", "PS", "JO", "DZ", "TN", "MA", "LY"]},shelf:'normal'};
PACK_KINDS.arRare={name:'稀有阿拉伯包',groups:null,weights:[0,500,100,10,1],lon:45,sky:'rare',filter:{profiles:["west"],places:["阿拉伯半岛", "两河流域", "黎凡特", "马格里布"],countries:["SA", "IQ", "SY", "LB", "PS", "JO", "DZ", "TN", "MA", "LY"]},shelf:'blue'};
PACK_KINDS.eg={name:'埃及包',groups:null,weights:BASE_CARD_WEIGHTS,lon:31,sky:'africa',filter:{profiles:["egypt", "nileLate", "west"],places:["尼罗河流域"],countries:["EG"]},shelf:'normal'};
PACK_KINDS.egRare={name:'稀有埃及包',groups:null,weights:[0,500,100,10,1],lon:31,sky:'rare',filter:{profiles:["egypt", "nileLate", "west"],places:["尼罗河流域"],countries:["EG"]},shelf:'blue'};
PACK_KINDS.ng={name:'尼日利亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:8,sky:'africa',filter:{profiles:["africa"],places:["尼日尔河流域", "几内亚湾沿岸"],countries:["NG"]},shelf:'normal'};
PACK_KINDS.ngRare={name:'稀有尼日利亚包',groups:null,weights:[0,500,100,10,1],lon:8,sky:'rare',filter:{profiles:["africa"],places:["尼日尔河流域", "几内亚湾沿岸"],countries:["NG"]},shelf:'blue'};
PACK_KINDS.et={name:'埃塞俄比亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:39,sky:'africa',filter:{profiles:["eastafrica"],places:["东非高原"],countries:["ET"]},shelf:'normal'};
PACK_KINDS.etRare={name:'稀有埃塞俄比亚包',groups:null,weights:[0,500,100,10,1],lon:39,sky:'rare',filter:{profiles:["eastafrica"],places:["东非高原"],countries:["ET"]},shelf:'blue'};
PACK_KINDS.ke={name:'肯尼亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:37,sky:'africa',filter:{profiles:["eastafrica", "swahili"],places:["东非大湖区", "东非沿岸"],countries:["KE"]},shelf:'normal'};
PACK_KINDS.keRare={name:'稀有肯尼亚包',groups:null,weights:[0,500,100,10,1],lon:37,sky:'rare',filter:{profiles:["eastafrica", "swahili"],places:["东非大湖区", "东非沿岸"],countries:["KE"]},shelf:'blue'};
PACK_KINDS.gb={name:'英国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-2,sky:'europe',filter:{profiles:["british"],places:null,countries:["GB"]},shelf:'normal'};
PACK_KINDS.gbRare={name:'稀有英国包',groups:null,weights:[0,500,100,10,1],lon:-2,sky:'rare',filter:{profiles:["british"],places:null,countries:["GB"]},shelf:'blue'};
PACK_KINDS.fr={name:'法国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:2,sky:'europe',filter:{profiles:["french"],places:null,countries:["FR"]},shelf:'normal'};
PACK_KINDS.frRare={name:'稀有法国包',groups:null,weights:[0,500,100,10,1],lon:2,sky:'rare',filter:{profiles:["french"],places:null,countries:["FR"]},shelf:'blue'};
PACK_KINDS.de={name:'德国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:10,sky:'europe',filter:{profiles:["europe"],places:["莱茵河流域", "中欧平原", "多瑙河流域"],countries:["DE"]},shelf:'normal'};
PACK_KINDS.deRare={name:'稀有德国包',groups:null,weights:[0,500,100,10,1],lon:10,sky:'rare',filter:{profiles:["europe"],places:["莱茵河流域", "中欧平原", "多瑙河流域"],countries:["DE"]},shelf:'blue'};
PACK_KINDS.it={name:'意大利包',groups:null,weights:BASE_CARD_WEIGHTS,lon:12,sky:'europe',filter:{profiles:["italian", "mediterranean"],places:["意大利半岛"],countries:["IT"]},shelf:'normal'};
PACK_KINDS.itRare={name:'稀有意大利包',groups:null,weights:[0,500,100,10,1],lon:12,sky:'rare',filter:{profiles:["italian", "mediterranean"],places:["意大利半岛"],countries:["IT"]},shelf:'blue'};
PACK_KINDS.es={name:'西班牙包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-4,sky:'europe',filter:{profiles:["iberian"],places:null,countries:["ES"]},shelf:'normal'};
PACK_KINDS.esRare={name:'稀有西班牙包',groups:null,weights:[0,500,100,10,1],lon:-4,sky:'rare',filter:{profiles:["iberian"],places:null,countries:["ES"]},shelf:'blue'};
PACK_KINDS.gr={name:'希腊包',groups:null,weights:BASE_CARD_WEIGHTS,lon:22,sky:'europe',filter:{profiles:["mediterranean"],places:["地中海北岸", "巴尔干半岛"],countries:["GR"]},shelf:'normal'};
PACK_KINDS.grRare={name:'稀有希腊包',groups:null,weights:[0,500,100,10,1],lon:22,sky:'rare',filter:{profiles:["mediterranean"],places:["地中海北岸", "巴尔干半岛"],countries:["GR"]},shelf:'blue'};
PACK_KINDS.ru={name:'俄罗斯包',groups:null,weights:BASE_CARD_WEIGHTS,lon:60,sky:'europe',filter:{profiles:["russian"],places:null,countries:["RU"]},shelf:'normal'};
PACK_KINDS.ruRare={name:'稀有俄罗斯包',groups:null,weights:[0,500,100,10,1],lon:60,sky:'rare',filter:{profiles:["russian"],places:null,countries:["RU"]},shelf:'blue'};
PACK_KINDS.us={name:'美国包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-98,sky:'americas',filter:{profiles:["north"],places:["北美东岸", "北美内陆", "北美西岸"],countries:["US"]},shelf:'normal'};
PACK_KINDS.usRare={name:'稀有美国包',groups:null,weights:[0,500,100,10,1],lon:-98,sky:'rare',filter:{profiles:["north"],places:["北美东岸", "北美内陆", "北美西岸"],countries:["US"]},shelf:'blue'};
PACK_KINDS.mx={name:'墨西哥包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-102,sky:'americas',filter:{profiles:["spanish", "americaEarly"],places:["墨西哥高原", "中美洲", "加勒比海沿岸"],countries:["MX"]},shelf:'normal'};
PACK_KINDS.mxRare={name:'稀有墨西哥包',groups:null,weights:[0,500,100,10,1],lon:-102,sky:'rare',filter:{profiles:["spanish", "americaEarly"],places:["墨西哥高原", "中美洲", "加勒比海沿岸"],countries:["MX"]},shelf:'blue'};
PACK_KINDS.br={name:'巴西包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-50,sky:'americas',filter:{profiles:["brazil"],places:null,countries:["BR"]},shelf:'normal'};
PACK_KINDS.brRare={name:'稀有巴西包',groups:null,weights:[0,500,100,10,1],lon:-50,sky:'rare',filter:{profiles:["brazil"],places:null,countries:["BR"]},shelf:'blue'};
PACK_KINDS.pe={name:'秘鲁包',groups:null,weights:BASE_CARD_WEIGHTS,lon:-75,sky:'americas',filter:{profiles:["andes", "spanish"],places:["安第斯山地"],countries:["PE"]},shelf:'normal'};
PACK_KINDS.peRare={name:'稀有秘鲁包',groups:null,weights:[0,500,100,10,1],lon:-75,sky:'rare',filter:{profiles:["andes", "spanish"],places:["安第斯山地"],countries:["PE"]},shelf:'blue'};
PACK_KINDS.au={name:'澳大利亚包',groups:null,weights:BASE_CARD_WEIGHTS,lon:135,sky:'oceania',filter:{profiles:["north", "ocean"],places:["澳洲东岸", "波利尼西亚群岛", "南太平洋沿岸"],countries:["AU"]},shelf:'normal'};
PACK_KINDS.auRare={name:'稀有澳大利亚包',groups:null,weights:[0,500,100,10,1],lon:135,sky:'rare',filter:{profiles:["north", "ocean"],places:["澳洲东岸", "波利尼西亚群岛", "南太平洋沿岸"],countries:["AU"]},shelf:'blue'};
PACK_KINDS.ancient={name:'远古包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'africa',filter:{from:null,to:-1000},shelf:'normal'};
PACK_KINDS.antiquity={name:'古代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'asia',filter:{from:-1000,to:500},shelf:'normal'};
PACK_KINDS.medieval={name:'中世纪包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'europe',filter:{from:500,to:1500},shelf:'normal'};
PACK_KINDS.earlymodern={name:'近代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'americas',filter:{from:1500,to:1900},shelf:'normal'};
PACK_KINDS.modern={name:'现代包',groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'oceania',filter:{from:1900,to:null},shelf:'normal'};
PACK_KINDS.superRare={name:'超稀有包',groups:null,weights:[0,0,100,10,1],lon:null,sky:'rare',shelf:'purple'};
PACK_KINDS.mega={name:'超大稀有包',groups:null,weights:[0,500,100,10,1],lon:null,sky:'rare',shelf:'purple'};
// Themed packs: a filter on the person as they are on the card (age, sex, an attribute, a trade).
{const themed=(key,name,filter)=>{PACK_KINDS[key]={name,groups:null,weights:BASE_CARD_WEIGHTS,lon:null,sky:'base',filter,shelf:'normal'};},attr=i=>p=>p.attributes[i].score>=85;
  themed('kid','儿童包',{age:[36,143]});themed('youth','青年包',{age:[216,419]});themed('elder','老人包',{age:[780,1500]});
  themed('women','女性包',{female:true});themed('men','男性包',{female:false});
  themed('genius','天才包',{test:attr(1)});themed('beauty','美人包',{test:attr(4)});themed('lucky','幸运包',{test:attr(5)});themed('strong','强壮包',{test:attr(0)});themed('happy','幸福包',{test:attr(2)});
  themed('warrior','战士包',{age:[192,1500],test:p=>/兵|武士|战士|骑士|卫士|弓手|军/.test(p.role)});}
// country packs: India and the US include their earlier codes, the Arab pack its whole region
{const extra={in:['INS','IND'],ar:['YE','OM'],us:['USN']}; // a country pack only holds its own country (older names of it included)
  for(const [k,codes] of Object.entries(extra))for(const key of [k,k+'Rare'])PACK_KINDS[key].filter.countries.push(...codes);}
for(const k of ['africa','asia','europe','americas','oceania'])PACK_KINDS[k].shelf='normal';
PACK_KINDS.rare.shelf='blue';PACK_KINDS.gold.shelf='gold';PACK_KINDS.past.shelf='purple';PACK_KINDS.namesake.shelf='purple';
const FAMOUS_PACK_ODDS={regularTiers:[1,2,3],urChance:.01};
for(const [key,name,region] of [
  ['goldFamous','黄金名人包',null],
  ['europeFamous','欧洲名人包','europe'],
  ['asiaFamous','亚洲名人包','asia'],
  ['americasFamous','美洲名人包','americas'],
  ['famous','名人包',null],
]){
  const gold=key==='goldFamous';
  PACK_KINDS[key]={name,region,groups:region?PACK_KINDS[region].groups:null,
    shelf:gold?'gold':'purple',famous:gold?{regularTiers:[3],urChance:.05}:FAMOUS_PACK_ODDS};
}
export const packKind=key=>PACK_KINDS[String(key).split(':')[0]]??PACK_KINDS.base;
export const packCards=key=>Number(String(key).split(':')[1])||1;
export function packTiers(key){
  const kind=packKind(key);
  return kind.famous?[...kind.famous.regularTiers,4].map(tier=>RARITIES[tier].key):
    kind.weights.flatMap((weight,tier)=>weight?[RARITIES[tier].key]:[]);
}
export function rollCardTier(weights=BASE_CARD_WEIGHTS,rng=Math.random){
  return weighted(weights.map((weight,tier)=>[weight,tier]),rng);
}
function inverseRankMultiplier(value){
  let coefficient=0n,nextCoefficient=1n,divisor=TOTAL_BIG,nextDivisor=BigInt(value);
  while(nextDivisor){
    const quotient=divisor/nextDivisor;
    [divisor,nextDivisor]=[nextDivisor,divisor-quotient*nextDivisor];
    [coefficient,nextCoefficient]=[nextCoefficient,coefficient-quotient*nextCoefficient];
  }
  return Number((coefficient+TOTAL_BIG)%TOTAL_BIG);
}
const RANK_SOURCES=ABILITIES.concat(ATTRIBUTES).map(entry=>({
  offset:entry.offset,inverse:inverseRankMultiplier(entry.multiplier),
}));
const INNATE_RANK_SOURCES=RANK_SOURCES.slice(0,TRAITS.length);
const HISTORICAL_TIERS=Array.from({length:RARITIES.length},()=>[]);
let HISTORICAL_TIER_MASS=null,FAMOUS_UR_SHARE=0,historicalPoolsReady=false;
const HISTORICAL_SCORE_HISTOGRAM=[];
export function ensureHistoricalPools(){
  if(historicalPoolsReady)return;
  historicalPoolsReady=true;
  for(const [id] of HISTORICAL_ROWS){
    const identity=identityOf(id),ages=historicalAgeBoundaries(identity);
    for(let i=1;i<ages.length;i++){
      const start=ages[i-1],span=ages[i]-start;
      const {tier,score}=snapshot(identity,start);
      HISTORICAL_TIERS[tier].push([span/(identity.maxAge+1),{identity,start,span,score}]);
    }
  }
  HISTORICAL_TIER_MASS=HISTORICAL_TIERS.map(pool=>pool.reduce((sum,[weight])=>sum+weight,0));
  const famous=new Set(HISTORICAL_TIERS[4].map(([,e])=>e.identity.id)).size;
  const ordinary=GIFT_BLOCKS.filter(([t])=>t===4).reduce((s,b)=>s+b[2],0);
  FAMOUS_UR_SHARE=famous/(famous+ordinary);
  for(const [weight,{score}] of HISTORICAL_TIERS.flat()){
    HISTORICAL_SCORE_HISTOGRAM[score]=(HISTORICAL_SCORE_HISTOGRAM[score]??0)+weight;
  }
}
function famousPackPool(tiers,groups){
  ensureHistoricalPools();
  const people=new Map();
  for(const tier of tiers)for(const [,{identity,start,span}] of HISTORICAL_TIERS[tier]){
    if(retiredHistoricalIds.has(identity.id)||groups&&!groups.includes(birthGroup(identity)))continue;
    if(!people.has(identity.id))people.set(identity.id,{identity,ages:[],months:0});
    const entry=people.get(identity.id);
    entry.ages.push({start,span});entry.months+=span;
  }
  return [...people.values()];
}
const FAMOUS_PACK_POOLS=new Map();
export function drawFamousPack(kind,rng=Math.random){
  if(!FAMOUS_PACK_POOLS.has(kind)){
    FAMOUS_PACK_POOLS.set(kind,{
      ur:famousPackPool([4],kind.groups),
      regular:famousPackPool(kind.famous.regularTiers,kind.groups),
    });
  }
  const {ur,regular}=FAMOUS_PACK_POOLS.get(kind);
  const pool=rng()<kind.famous.urChance?ur:regular;
  // Choose a person first, then an age from that person's eligible age ranges.
  const {identity,ages,months}=pool[Math.floor(rng()*pool.length)];
  let offset=Math.floor(rng()*months);
  const stage=ages.find(({span})=>{
    if(offset<span)return true;
    offset-=span;return false;
  });
  return snapshot(identity,stage.start+offset);
}
function historicalStage(identity,age){
  let start=0;
  for(const boundary of historicalAgeBoundaries(identity))if(boundary<=age)start=boundary;
  return identity.id+':'+start;
}
// Collection rules: the exact same person at the exact same age counts as a duplicate.
// The same person at a different age is a different card and can be collected again.
export function ownedHistoricalStages(keys){
  return new Set(Array.isArray(keys)?keys.filter(validKey):[]);
}
function drawNamedCandidate(tier,weights,owned=new Set(),groups=null){
  ensureHistoricalPools();
  if(!weights[tier]||!HISTORICAL_TIER_MASS[tier])return null;
  const totalWeight=weights.reduce((sum,weight)=>sum+weight,0);
  // Adjust the conditional chance so each historical ID keeps its absolute ticket weight.
  const chance=HISTORICAL_TIER_MASS[tier]*(HISTORICAL_BONUS+1)*totalWeight/((DRAW_WEIGHT-retiredHistoricalIds.size)*weights[tier]);
  // A UR draw is famous in proportion to how many of all UR people are famous.
  // Famous people of lesser merit turn up in the lower rarities too: 5% of SSR, 0.2% of SR, 0.002% of R.
  if(Math.random()>=(tier<4?[0,.00002,.002,.05][tier]:Math.min(1,FAMOUS_UR_SHARE*10)))return null;
  const pool=HISTORICAL_TIERS[tier].filter(([,entry])=>!groups||groups.includes(birthGroup(entry.identity)));
  if(!pool.length)return null;
  for(let n=0;n<60;n++){
    const {identity,start,span}=weighted(pool,Math.random);
    const person=snapshot(identity,start+Math.floor(Math.random()*span));
    if(!owned.has(personKey(person)))return person;
  }
  return null;
}

function drawTierId(tier){
  if(tier<2||Math.random()<.18)return 1+Math.floor(Math.random()*TOTAL);
  const longLife=LONGEVITY_IDS[tier];
  if(longLife.length&&Math.random()<.17)return pick(longLife,Math.random);
  const source=pick(Math.random()<.64?INNATE_RANK_SOURCES:RANK_SOURCES,Math.random);
  const minimum=RARITIES[tier+1]?.threshold??0;
  const rank=minimum+1+Math.floor(Math.random()*(RARITIES[tier].threshold-minimum));
  const rankIndex=(rank-1-source.offset+TOTAL)%TOTAL;
  return mulAddMod(source.inverse,rankIndex,0)+1;
}
// SR and above come from the gifted blocks: hundreds of thousands of SSR, tens of millions of SR, each a fixed person.
const GIFT_INVERSE=inverseRankMultiplier(GIFT_MULT);
export const giftId=slot=>mulAddMod(GIFT_INVERSE,(slot-GIFT_OFFSET+TOTAL)%TOTAL,0)+1;
function drawGifted(tier,group,owned){
  const block=GIFT_BLOCKS.find(([t])=>t===tier);if(!block)return null;
  const id=giftId(giftSlotAt(tier,Math.random()));
  const identity=identityOf(id);
  if(identity.historical||group!==undefined&&(birthGroup(identity)!==group||!acceptsBirthDate(identity,group)))return null;
  for(let n=0;n<10;n++){
    const p=drawSnapshot(identity);
    if(p.tier===tier&&!owned?.has(personKey(p)))return p;
  }
  for(const f of [.3,.5,.7,.9]){
    const p=snapshot(identity,Math.floor(identity.maxAge*f));
    if(p.tier===tier&&!owned?.has(personKey(p)))return p;
  }
  return null;
}
function drawTierCandidate(tier,group,owned){
  if(tier>=2||tier===1&&group!==undefined&&Math.random()<.7)return drawGifted(tier,group,owned);
  const id=drawTierId(tier);
  if(retiredHistoricalIds.has(id))return null;
  const identity=identityOf(id);
  if(group!==undefined&&(identity.historical||birthGroup(identity)!==group||!acceptsBirthDate(identity,group)))return null;
  const person=drawSnapshot(identity);
  return owned?.has(personKey(person))?null:person;
}


const ORDINARY_POPULATION=TOTAL-HISTORICAL_FAME_ORDER.length;
const HISTORICAL_LIFETIMES=HISTORICAL_ROWS.flatMap(row=>row[7]===null?[]:[Math.max(1,row[7]-row[4])]);

export function scorePlacement(score){
  ensureHistoricalPools();
  let above=0,below=0,tied=0;
  const length=Math.max(SCORE_HISTOGRAM.length,HISTORICAL_SCORE_HISTOGRAM.length);
  for(let i=0;i<length;i++){
    const people=(SCORE_HISTOGRAM[i]??0)*ORDINARY_POPULATION+(HISTORICAL_SCORE_HISTOGRAM[i]??0);
    if(i>score)above+=people;
    else if(i<score)below+=people;
    else tied=people;
  }
  return {above,below,tied,total:TOTAL};
}

// Distribution of the sum of the twelve uniform draws in the lifespan model.
const UNIFORM_12_COEFFICIENTS=[1,-12,66,-220,495,-792,924];
function uniformSumCdf(x){
  if(x<=0)return 0;
  if(x>=12)return 1;
  if(x>6)return 1-uniformSumCdf(12-x);
  let sum=0;
  for(let k=0;k<=Math.floor(x);k++)sum+=UNIFORM_12_COEFFICIENTS[k]*(x-k)**12;
  return clamp(sum/479001600,0,1);
}

export function lifespanPlacement(months){
  const longer=lifespanSurvival(months);
  const asLong=lifespanSurvival(months-1);
  let above=longer*ORDINARY_POPULATION;
  let below=(1-asLong)*ORDINARY_POPULATION;
  let tied=(asLong-longer)*ORDINARY_POPULATION;
  for(const life of HISTORICAL_LIFETIMES){
    if(life>months)above++;
    else if(life<months)below++;
    else tied++;
  }
  return {above,below:TOTAL-above-tied,tied,total:TOTAL};
}


const reserveLevel=drama=>Math.max(0,DRAMA_RESERVE_LEVELS.findIndex(level=>level>=drama));
const normalizeName=name=>name.normalize('NFKC').replace(/[\s·・.'’\-]/g,'').toLowerCase();
const famousNames=new Set(HISTORICAL_ROWS.map(row=>normalizeName(row[1])));
const vividBynames=new Set(['岩雀','赤石','小鹿','北风','芦苇','细雨','白羽','星火','稻香','雨季','白鹭','河湾','木棉','玉米','雨水','白云','山谷','白石']);
function nameDrama(person){
  if(person.historical)return 0;
  const full=normalizeName(person.name);
  if(famousNames.has(full))return 3;
  const parts=person.name.split('·');
  if(new Set(parts).size<parts.length)return 3;
  if(/(.{2,})\1/u.test(full))return 2;
  if(parts.length>1&&parts.some(part=>vividBynames.has(part)))return 1;
  return 0;
}
function serialDrama(id){
  const digits=String(id);
  let score=0;
  for(const match of digits.matchAll(/(\d)\1{3,}/g))score=Math.max(score,Math.min(3,match[0].length-3));
  for(let i=0;i<digits.length-3;i++){
    for(let length=4;length<=7&&i+length<=digits.length;length++){
      const run=digits.slice(i,i+length);
      if('0123456789'.includes(run)||'9876543210'.includes(run))score=Math.max(score,Math.min(3,length-3));
      if(length>=5&&run===[...run].reverse().join(''))score=Math.max(score,length>=7?2:1);
    }
  }
  if(/(\d{2})\1\1\1|(\d{3})\2\2|123321|314159|5201314/.test(digits))score=Math.max(score,3);
  else if(/(\d{2})\1\1|(\d{3})\2|12121|89898|24680|13579|8888|6666/.test(digits))score=Math.max(score,2);
  else if(/(\d{2})\1|1314|520520|250250|6767/.test(digits))score=Math.max(score,1);
  return score;
}
function wishDrama(person){
  const [body,intellect,happiness,fame]=person.attributes.map(item=>item.score);
  const {remaining,life,wishKind,age}=person;
  if(!wishKind)return 0;
  const future=['longLife','familyLives','stayTogether','seeFuture','returnHome','growUp'].includes(wishKind);
  if(remaining!==null){
    if(remaining<=12&&future)return remaining<=1?9:remaining<=3?8:5;
    if(remaining<=36&&['longLife','growUp','stayTogether'].includes(wishKind))return 3;
    if(remaining<=6&&['heal','care'].includes(wishKind))return body<=20?5:3;
    if(remaining<=6&&['money','recognition'].includes(wishKind))return 3;
    if(life>=1128&&age>=1080&&wishKind==='longLife')return 2;
  }
  if(wishKind==='quiet'&&fame>=95)return fame>=119?4:3;
  if(wishKind==='strength'&&body<=12)return body<=4?3:2;
  if(wishKind==='recognition'&&fame<=12&&intellect>=80)return 3;
  if(wishKind==='learn'&&intellect<=9)return 2;
  if(wishKind==='food'&&happiness<=20)return 1;
  return 0;
}
function talentDrama(person){
  if(person.historical)return 0;
  let score=0;
  for(const tag of person.tags)if(tag.early)score=Math.max(score,Math.min(6,3+tag.tier));
  const talent=careerTalent(person.tags,person.year,person.age);
  if(talent&&!talent.fits.test(person.role))score=Math.max(score,Math.min(6,2+talent.tag.tier));
  return score;
}
export function dramaScore(person){
  const [body,intellect,happiness,fame,looks,luck]=person.attributes.map(attribute=>attribute.score);
  const high=Math.max(body,intellect,happiness,fame,looks,luck),low=Math.min(body,intellect,happiness,fame,looks,luck);
  const {life,remaining,age,wishKind,tags}=person;
  let score=nameDrama(person)+serialDrama(person.id)+wishDrama(person)+talentDrama(person);
  if(high>=99&&low<=4)score+=3;
  else if(high>=95&&low<=8)score+=2;
  else if(high>=88&&low<=14||happiness>=78&&body<=28||intellect>=84&&fame<=22)score+=1;
  else if(looks>=93&&luck<=10||luck>=96&&happiness<=8)score+=1;

  if(life!==null){
    if(life<=24&&age<12&&tags.length>=2){
      score+=3+Math.min(2,tags.length-2);
    }
    if(happiness>=99&&remaining<=12){
      score+=remaining<=3?(age<360?5:4):3;
    }
    if(life>=984&&body<=38)score+=body<=10?3:body<=23?2:1;
    if(life>=72&&life<=360&&body>=70)score+=body>=91?2:1;
    if(remaining<=3&&age>=72)score++;
  }
  if(happiness<=26&&['stayTogether','familyLives','returnHome','quiet','play'].includes(wishKind))score++;
  if(age>=768&&happiness>=78)score+=1;
  return Math.min(score,10);
}
function dramaRoll(low,high){
  return low+Math.floor(Math.random()*(high-low+1));
}
export function dramaState(raw){
  const left=DRAMA_WINDOWS.map((window,i)=>{
    const value=raw?.left?.[i];
    return Number.isInteger(value)&&value>0&&value<=window.maximum?value:dramaRoll(window.minimum,window.maximum);
  });
  const targets=DRAMA_WINDOWS.map(({low,high},i)=>{
    const value=raw?.targets?.[i];
    return Number.isInteger(value)&&value>=low&&value<=high?value:dramaRoll(low,high);
  });
  return {left,targets,queue:validDramaQueue(raw?.queue)};
}
export function validDramaQueue(keys){
  return Array.isArray(keys)?keys.filter(key=>validKey(key)&&historicalById.has(Number(key.split(':')[0]))):[];
}
export function requiredDrama(state){
  return Math.max(0,...state.targets.map((target,i)=>state.left[i]===1?target:0));
}
export function drawDramaticPack(state,seenWishes,weights=BASE_CARD_WEIGHTS,recentNames=new Set(),owned=new Set(),groups=null,keepUR=false){
  if(!weights.some(w=>w>0))weights=[1,0,0,0,0];
  const tier=rollCardTier(weights);
  const minimum=requiredDrama(state);
  const group=groups?weighted(BIRTH_GROUP_WEIGHTS.filter(([,g])=>groups.includes(g)),Math.random):rollBirthGroup();
  const named=drawNamedCandidate(tier,weights,owned,groups);
  const queue=state.queue.slice();
  if(named)queue.push(personKey(named));
  for(const [i,key] of queue.entries()){
    const person=loadPerson(key);
    if(person.tier!==tier||owned.has(personKey(person))||groups&&!groups.includes(birthGroup(person)))continue;
    if(dramaScore(person)<minimum){
      const nearEnd=snapshot(person,person.maxAge);
      if(nearEnd.tier!==tier||dramaScore(nearEnd)<minimum)continue;
      queue.splice(i,1);
      return {person:nearEnd,queue};
    }
    queue.splice(i,1);
    return {person,queue};
  }
  if(named&&tier===4){queue.splice(queue.indexOf(personKey(named)),1);return {person:named,queue};}
  const seen=new Set(seenWishes.slice(-RECENT_WISH_LIMIT));
  const preferred=minimum||(Math.random()<.48?2:0);
  // candidates from another birthplace are rejected cheaply, so a small region gets many more of them
  for(let i=0,tried=0;i<8000&&tried<480;i++){
    const person=drawTierCandidate(tier,group,owned);
    if(person)tried++;
    if(!person||person.tier!==tier||recentNames.has(person.name)||owned.has(personKey(person)))continue;
    if(dramaScore(person)<preferred){
      if(preferred<6||person.life===null)continue;
      const late=snapshot(person,person.maxAge);
      if(late.tier!==tier||dramaScore(late)<preferred)continue;
      return {person:availableWish(late,seen),queue};
    }
    return {person:availableWish(person,seen),queue};
  }
  const fresh=list=>list.filter(key=>!owned.has(key));
  let reserve=fresh(REGIONAL_RESERVES[tier][group][reserveLevel(preferred)]);
  if(!reserve.length)reserve=REGIONAL_RESERVES[tier][group].map(fresh).find(list=>list.length)??[];
  // Thin pools: any allowed birthplace, then any famous person of the tier, then the tier below.
  if(!reserve.length)reserve=fresh(REGIONAL_RESERVES[tier].flatMap((lists,g)=>!groups||groups.includes(g)?lists.flat():[]));
  if(!reserve.length){ensureHistoricalPools();}
  if(!reserve.length&&HISTORICAL_TIERS[tier].length){
    const pool=HISTORICAL_TIERS[tier].filter(([,e])=>!groups||groups.includes(birthGroup(e.identity)));
    if(pool.length){
      for(let n=0;n<80;n++){
        const {identity,start,span}=weighted(pool,Math.random);
        const person=snapshot(identity,start+Math.floor(Math.random()*span));
        if(!owned.has(personKey(person)))return {person,queue};
      }
    }
  }
  if(!reserve.length){
    if(tier===4&&keepUR)return {person:drawPityUR(owned,groups),queue};
    return drawDramaticPack(state,seenWishes,weights.map((w,i)=>i<tier?w:0),recentNames,owned,groups);
  }
  if(minimum>0){ // rare tiers have few people: look through every allowed birthplace, also near the end of each life
    const pool=fresh(REGIONAL_RESERVES[tier].flatMap((lists,g)=>!groups||groups.includes(g)?lists.flat():[]));
    const offset=Math.floor(Math.random()*pool.length);
    for(let n=0;n<Math.min(pool.length,240);n++){
      const p=loadPerson(pool[(offset+n)%pool.length]);
      if(recentNames.has(p.name))continue;
      if(dramaScore(p)>=minimum)return {person:availableWish(p,seen),queue};
      if(p.life!==null){const late=snapshot(p,p.maxAge);if(late.tier===tier&&dramaScore(late)>=minimum&&!owned.has(personKey(late)))return {person:availableWish(late,seen),queue};}
    }
    // A small region may hold no such card at this tier; the promised drama comes first, from the tier below.
    if(tier>1&&!(tier===4&&keepUR))return drawDramaticPack(state,seenWishes,weights.map((w,i)=>i<tier?w:0),recentNames,owned,groups);
  }
  const start=Math.floor(Math.random()*reserve.length);
  const first=loadPerson(reserve[start]);
  if(!recentNames.has(first.name))return {person:availableWish(first,seen),queue};
  for(let i=1;i<reserve.length;i++){
    const person=loadPerson(reserve[(start+i)%reserve.length]);
    if(!recentNames.has(person.name))return {person:availableWish(person,seen),queue};
  }
  return {person:availableWish(first,seen),queue};
}
export function advanceDrama(state,person,queue){
  const score=dramaScore(person);
  const completed=state.left.map((left,i)=>score>=(left===1?state.targets[i]:DRAMA_WINDOWS[i].low));
  const left=DRAMA_WINDOWS.map((window,i)=>completed[i]?dramaRoll(window.minimum,window.maximum):Math.max(1,state.left[i]-1));
  const targets=DRAMA_WINDOWS.map(({low,high},i)=>completed[i]?dramaRoll(low,high):state.targets[i]);
  return {left,targets,queue};
}

// Keep a rolled UR when the pack's usual candidate search would downgrade it.
export function drawPityUR(owned,groups=null,accepts=()=>true){
  ensureHistoricalPools();
  const pool=HISTORICAL_TIERS[4],offset=Math.floor(Math.random()*pool.length);
  let fallback=null;
  for(let n=0;n<pool.length;n++){
    const {identity,start,span}=pool[(offset+n)%pool.length][1];
    const person=snapshot(identity,start+Math.floor(Math.random()*span));
    if(owned.has(personKey(person)))continue;
    if(person.tier!==4)continue;
    if((!groups||groups.includes(birthGroup(person)))&&accepts(person))return person;
    fallback??=person;
  }
  return fallback??drawPerson(11451419198);
}

export const SHELF_TIER = { normal: 0, blue: 1, purple: 2, gold: 3 };
export const shelfOf = key => packKind(key).shelf ?? 'normal';
export const shelfKinds = shelf => Object.keys(PACK_KINDS).filter(k => PACK_KINDS[k].shelf === shelf);
