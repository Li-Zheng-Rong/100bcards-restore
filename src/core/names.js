// Ordinary-person name romanization and local-script formatting.

import { NAME_POOLS } from '../data/demographics.js';
import { NL_EARLY, NL_HAN, NL_LOCAL, NL_TOK } from '../data/name-romanization.js';
import { toHant } from '../i18n/index.js';

export const NAME_LATIN=new Map();
const NL_COMBO=(()=>{
  const m=new Map(),sp=s=>s.split('/');
  const add=(A,B)=>{const [za,la]=A.map(sp),[zb,lb]=B.map(sp);za.forEach((a,i)=>zb.forEach((b,j)=>{if(a!==b&&!m.has(a+b))m.set(a+b,la[i]+lb[j]);}));};
  add(NL_EARLY[0],NL_EARLY[1]);add(NL_EARLY[2],NL_EARLY[3]);add(NL_EARLY[4],NL_EARLY[5]);
  return m;
})();
const nlCap=s=>s[0].toUpperCase()+s.slice(1);
function nlPinyin(s){
  let out='';
  for(const ch of s){const p=NL_HAN[ch];if(!p)return null;out+=(out&&/^[aeo]/.test(p)?"'":'')+p;}
  return out?nlCap(out):null;
}
function nlPart(part,key){
  const own=NL_TOK[key];
  if(own&&own[part])return own[part];
  if(NL_COMBO.has(part))return NL_COMBO.get(part);
  if(part==='本')return 'ibn';
  if(part==='宾特')return 'bint';
  if(part.endsWith('娃')){const base=own?.[part.slice(0,-1)+'夫'];if(base)return base+'a';}
  for(const k in NL_TOK)if(NL_TOK[k][part])return NL_TOK[k][part];
  return nlPinyin(part);
}
function nlFamily(s,key){
  let best='';
  for(const f of NAME_POOLS[key]?.[2]??[])if(f.length>best.length&&f.length<s.length&&s.startsWith(f))best=f;
  return best;
}
function latinName(zh,key,look=nlPart,join=' '){
  if(zh.includes('·')){
    const raw=zh.split('·'),own=NL_TOK[key]??{},parts=[];
    for(let i=0;i<raw.length;i++){
      const two=raw[i]+'·'+raw[i+1];
      const dual=i+1<raw.length&&own[two]?(look===nlPart?own[two]:look(two,key)??own[two]):null;if(dual){parts.push(dual);i++;}else parts.push(look(raw[i],key));
    }
    return parts.every(Boolean)?parts.join(join):null;
  }
  if(key.startsWith('china')){const f=nlFamily(zh,key)||zh[0],a=nlPinyin(f),b=nlPinyin(zh.slice(f.length));return a&&b?a+' '+b:nlPinyin(zh);}
  const f=nlFamily(zh,key);
  if(f){const a=look(f,key),b=look(zh.slice(f.length),key);if(a&&b)return a+join+b;}
  return look(zh,key);
}
const NAME_KEY=new Map();
export function registerLatinName(zh,key){
  if(!NAME_LATIN.has(zh)){const latin=latinName(zh,key);if(latin){NAME_LATIN.set(zh,latin);NAME_KEY.set(zh,key);}}
  return zh;
}
// players see people from their own country in their own script: kanji in Japanese, Hangul in Korean, Cyrillic in Russian
const NAME_LOCAL_CACHE=new Map();
export function localName(zh,lang){
  const key=NAME_KEY.get(zh);if(!key)return null;
  if(lang==='ja'&&/^(china|korea|japan)/.test(key)){const n=toHant(zh);return key==='japan'?n.replace(/阿(?!部)/g,'お').replace(/·/g,'・'):n;}
  const own=NL_LOCAL[lang]?.[key];if(!own)return null;
  const id=lang+'|'+zh;if(NAME_LOCAL_CACHE.has(id))return NAME_LOCAL_CACHE.get(id);
  const look=(part,k)=>own[part]??(part.endsWith('娃')&&own[part.slice(0,-1)+'夫']?own[part.slice(0,-1)+'夫']+'а':null);
  const out=latinName(zh,key,look,lang==='ko'?'':' ');
  NAME_LOCAL_CACHE.set(id,out);return out;
}
