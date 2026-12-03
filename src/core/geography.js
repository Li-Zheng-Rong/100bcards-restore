// Country resolution, local historical timelines, and birth-geography sampling.

import { randomFor, weighted } from './population.js';
import { BIRTH_GEOGRAPHY_ACCEPT, BIRTH_GEOGRAPHY_MASS, BIRTH_GROUPS, LOCAL_TIMELINES, NATIONS, NATION_ALIAS, NATION_TL, PLACE_NATIONS, TIMELINE_BY_COUNTRY, TIMELINE_BY_PLACE } from '../data/geography.js';

const PREHISTORY=year=>year<-10000?'旧石器时代':'新石器时代';
const nationCache=new Map();
// which present-day country an ordinary person comes from: fixed for the person, settled by place, year and name culture
export function nationOf(identity){
  const key=identity.id;if(nationCache.has(key))return nationCache.get(key);
  let code=null;
  if(identity.historical)code=identity.historical.country||null;
  else{
    const list=(PLACE_NATIONS[identity.place]??[]).filter(([,,from,to])=>(from===undefined||identity.birth>=from)&&(to===undefined||identity.birth<to));
    const byName=list.find(entry=>entry[4]&&entry[4]===identity.profile);
    if(byName)code=byName[0];
    else{const pool=list.filter(entry=>!entry[4]),total=pool.reduce((s,e)=>s+e[1],0);let x=randomFor(identity.id,0x7a11e5)()*total;for(const e of pool){if((x-=e[1])<0){code=e[0];break;}}code??=pool[0]?.[0]??null;}
  }
  nationCache.set(key,code);return code;
}
// the label pair shown on a card: [country, period]
export function originOf(identity){
  if(identity.historical?.qid==='Q9312')return ['哥尼斯堡','普鲁士王国'];
  const code=nationOf(identity),year=identity.birth;
  if(!code)return [identity.place,year<-3000?PREHISTORY(year):'史前时期'];
  const nation=NATIONS[code],[name,tl,later,from]=nation??[identity.place,NATION_ALIAS[code]??code],rows=NATION_TL[tl];
  if(!rows)return [name,''];
  const entry=rows.findLast(([start])=>year>=start);
  return [later&&year>=from?later:name,entry?entry[1]:year<-3000?PREHISTORY(year):'史前时期'];
}

function centuryLabel(year){
  if(year<=-9999)return '史前时期';
  return ''; // a bare century or millennium only repeats the birth year
}
export function eraFor(person){const period=originOf(person)[1];return period||oldEraFor(person);}
function oldEraFor(person){
  const country=person.historical?.country;
  const timeline=country?TIMELINE_BY_COUNTRY[country]:
    person.profile.startsWith('china')?'china':TIMELINE_BY_PLACE[person.place];
  const rows=LOCAL_TIMELINES[timeline];
  const entry=rows?.findLast(([start])=>person.birth>=(start<0?start+1:start));
  return entry?.[1]??centuryLabel(person.birth);
}


export const BIRTH_GROUP_WEIGHTS=BIRTH_GROUPS.map((_,i)=>[BIRTH_GEOGRAPHY_MASS.reduce((sum,year)=>sum+year[i],0),i]);
export function birthGroup(person){
  if(person.region==='东亚')return person.profile.startsWith('china')?3:4;
  return BIRTH_GROUPS.indexOf(person.region);
}
export function acceptsBirthDate(person,group,rng=Math.random){
  return rng()<BIRTH_GEOGRAPHY_ACCEPT[person.birthPeriod][group];
}
export function rollBirthGroup(rng=Math.random){
  return weighted(BIRTH_GROUP_WEIGHTS,rng);
}
