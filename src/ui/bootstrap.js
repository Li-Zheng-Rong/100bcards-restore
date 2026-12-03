// Touch/gesture guards, language switcher, about dialog, author note, and final UI startup.

import { icon, motion, sfx } from '../audio/synth.js';
import { hadArchiveSave } from '../core/storage.js';
import { LANG, LANGS, LANG_ICON, detectLang, setLang, tr } from '../i18n/index.js';
import { kickMini, miniCache, miniPack, packLabels, packThumbs, paintPackTextures, swap3d, wakePack } from '../render/pack3d.js';
import { dialog, openDialog, paintBinderSort, prepareCardBackArt, renderBinder, renderPerson, resultSource, screen, sharedDock, tabIds, updateSharedDock, viewed } from './interface.js';
import { chestBusy, chestResetTex, levelDialog, renderLevel } from './level-chest.js';
import { renderMarket } from './market.js';
import { batchOpening, presentBatchCard } from './pack-opener.js';
import { renderTray } from './tray.js';
import { renderTrophies } from './trophies.js';
import { SAVE_ICON, openSaveTransfer } from './save-transfer.js';
import { byId } from '../utils/dom.js';

/* ---------- the language button and switching ---------- */
const paintLangButton=()=>{byId('langButton').innerHTML=LANG_ICON+`<span>${LANGS.find(([c])=>c===LANG)?.[1]??''}</span>`;};
const paintAboutButton=()=>{
  const button=byId('aboutButton');
  button.innerHTML=icon('info');
  button.setAttribute('aria-label',tr('关于'));
};

function showAbout(){
  openDialog('关于',`<nav class="about-links">
    <button type="button" class="about-nav" data-save-transfer="open"><span class="about-nav-icon">${SAVE_ICON}</span><span>存档管理</span><span class="about-chevron" aria-hidden="true">›</span></button>
    <a class="about-nav" href="/privacy" target="_blank" rel="noopener"><span class="about-nav-icon">${icon('shield')}</span><span>隐私政策</span><span class="about-chevron" aria-hidden="true">›</span></a>
    <a class="about-nav" href="/contact" target="_blank" rel="noopener"><span class="about-nav-icon">${icon('mail')}</span><span>联系</span><span class="about-chevron" aria-hidden="true">›</span></a>
  </nav>`);
}

// the title keeps clear of the language button in long-word languages
function fitTitle(){
  const h=byId('gameTitle');h.style.fontSize='';
  const room=document.documentElement.clientWidth-32,r=document.createRange();r.selectNodeContents(h);
  let size=parseFloat(getComputedStyle(h).fontSize);
  for(let n=0;n<30&&r.getBoundingClientRect().width>room&&size>18;n++){size-=1;h.style.fontSize=size+'px';}
}

// dock labels shrink to stay inside their buttons, so long words never touch the screen edges
export function fitDock(){
  const entries=[...document.querySelectorAll('.home-entries .entry:not([hidden])')];
  entries.forEach(e=>e.style.fontSize='');
  if(!entries.length)return;
  let size=parseFloat(getComputedStyle(entries[0]).fontSize);
  const over=()=>entries.some(e=>e.scrollWidth>e.clientWidth+1);
  for(let n=0;n<14&&over()&&size>9;n++){size-=.5;entries.forEach(e=>e.style.fontSize=size+'px');}
}

export function initAuthorNote(){
  const note=byId('authorNote'),button=byId('authorNoteButton');
  const mark=note.querySelector('.author-note-mark');
  const key='archive-author-note-2026-12-03';
  const read=()=>{
    try{return localStorage.getItem(key);}catch{return null;}
  };
  const remember=value=>{
    try{localStorage.setItem(key,value);}catch{}
  };
  const previous=read();
  let returning=hadArchiveSave||previous==='visited';
  let seen=previous==='seen';
  let flight=null;
  // Record the first visit, even when no pack has been opened yet.
  if(!previous)remember('visited');

  function renderButton(){
    button.hidden=LANG!=='zh'||!seen||note.open;
  }
  function openNote(){
    flight?.cancel();
    note.showModal();
    note.scrollTop=0;
    seen=true;
    remember('seen');
    renderButton();
  }
  function refresh(){
    if(read()==='seen')seen=true;
    if(LANG!=='zh'&&note.open)note.close();
    renderButton();
    if(LANG==='zh'&&returning&&!seen&&!document.hidden&&!dialog.open&&levelDialog.hidden)openNote();
  }
  function dismiss(){
    const source=mark.getBoundingClientRect();
    note.close();
    renderButton();
    if(button.hidden||sharedDock.hidden)return;
    button.focus({preventScroll:true});
    if(motion.matches||typeof button.animate!=='function')return;
    const target=button.getBoundingClientRect();
    const x=source.x+source.width/2-target.x-target.width/2;
    const y=source.y+source.height/2-target.y-target.height/2;
    flight=button.animate([
      {transform:`translate(${x}px, ${y}px) rotate(-16deg) scale(1.3)`},
      {offset:.62,transform:`translate(${x*.38}px, ${y*.58-12}px) rotate(11deg) scale(1.08)`},
      {transform:'translate(0, 0) rotate(0) scale(1)'}
    ],{duration:570,easing:'cubic-bezier(.26,.65,.25,1)'});
  }

  button.addEventListener('click',()=>{if(LANG==='zh'&&!note.open)openNote();});
  byId('authorNoteClose').addEventListener('click',dismiss);
  note.addEventListener('cancel',event=>{event.preventDefault();dismiss();});
  document.addEventListener('langchange',refresh);
  document.addEventListener('visibilitychange',refresh);
  addEventListener('pageshow',event=>{if(event.persisted){returning=true;refresh();}});
  addEventListener('storage',event=>{if(event.key===key)refresh();});
  refresh();
}

export function initBootstrap() {
/* Batch lock is intentionally active only for the chest collection sequence. */
{
  const stop=e=>{if(chestBusy&&e.isTrusted){if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}};
  for(const type of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','click','dblclick','contextmenu','wheel','keydown','keyup'])
    document.addEventListener(type,stop,{capture:true,passive:false});
}
/* Mobile home buttons: dispatch one click at touch-end, instead of depending on Safari's delayed/suppressed compatibility click. */
{
  const selector='#homeView button:not(#pouch),#soundButton,#sharedDock button';
  let tap=null,lastTap=null;
  const eligible=b=>b instanceof HTMLButtonElement&&!b.disabled&&!b.closest('[hidden]')&&getComputedStyle(b).visibility==='visible';
  document.addEventListener('touchstart',e=>{
    tap=null;if(chestBusy||!Object.prototype.hasOwnProperty.call(tabIds,screen)||dialog.open||!levelDialog.hidden||e.touches.length!==1)return;
    const b=e.target.closest?.(selector);if(!eligible(b))return;
    const t=e.changedTouches[0];if(t)tap={b,id:t.identifier,x:t.clientX,y:t.clientY};
  },{capture:true,passive:true});
  document.addEventListener('touchmove',e=>{
    if(!tap)return;const t=[...e.touches].find(t=>t.identifier===tap.id);
    if(e.touches.length!==1||!t||Math.hypot(t.clientX-tap.x,t.clientY-tap.y)>14)tap=null;
  },{capture:true,passive:true});
  document.addEventListener('touchcancel',()=>{tap=null;},{capture:true,passive:true});
  document.addEventListener('touchend',e=>{
    const a=tap;tap=null;if(!a||chestBusy||!Object.prototype.hasOwnProperty.call(tabIds,screen)||dialog.open||!levelDialog.hidden||e.touches.length||!eligible(a.b))return;
    const t=[...e.changedTouches].find(t=>t.identifier===a.id);if(!t||Math.hypot(t.clientX-a.x,t.clientY-a.y)>14)return;
    const r=a.b.getBoundingClientRect();if(t.clientX<r.left-8||t.clientX>r.right+8||t.clientY<r.top-8||t.clientY>r.bottom+8)return;
    if(e.cancelable)e.preventDefault();
    lastTap={b:a.b,at:performance.now()};a.b.click();
  },{capture:true,passive:false});
  document.addEventListener('click',e=>{
    if(e.isTrusted&&lastTap&&performance.now()-lastTap.at<750&&e.target.closest?.(selector)===lastTap.b){lastTap=null;if(e.cancelable)e.preventDefault();e.stopImmediatePropagation();}
  },{capture:true});
}
/* Game-only gesture guard: native single-finger taps/scroll remain untouched. */
{
  const stopDefault=e=>{if(e.cancelable)e.preventDefault();};
  for(const event of ['gesturestart','gesturechange','gestureend'])document.addEventListener(event,stopDefault,{capture:true,passive:false});
  for(const event of ['touchstart','touchmove'])document.addEventListener(event,e=>{if(e.touches.length>1)stopDefault(e);},{capture:true,passive:false});
}
document.addEventListener('langchange',paintLangButton);
document.addEventListener('langchange',paintAboutButton);
byId('aboutButton').addEventListener('click',()=>{
  sfx('nav');
  showAbout();
});
byId('langButton').addEventListener('click',()=>{
  sfx('nav');
  openDialog('语言',`<div class="lang-list">${LANGS.map(([code,name])=>`<button type="button" class="lang-item${code===LANG?' on':''}" data-lang="${code}" lang="${code}">${name}</button>`).join('')}</div>`);
});
byId('dialogBody').addEventListener('click',event=>{
  const saveBtn=event.target.closest('[data-save-transfer="open"]');
  if(saveBtn){sfx('nav');openSaveTransfer(showAbout);return;}
  const b=event.target.closest('[data-lang]');if(!b)return;
  sfx('tick');dialog.close();setLang(b.dataset.lang);
});
document.addEventListener('langchange',()=>{ // pictures with words in them are painted again
  packThumbs.clear();miniCache.clear();packLabels.clear();
  if(miniPack.gl)for(const pair of miniPack.tex.values())for(const t of pair)miniPack.gl.deleteTexture(t);
  miniPack.tex.clear();if(typeof chestResetTex==='function')chestResetTex();
  if(swap3d.layers)for(const layer of swap3d.layers)layer.key=null;
  try{paintPackTextures(true);wakePack();}catch{}
  for(const item of miniPack.items)item.drawnAt=0;kickMini();
  renderTray();renderLevel();
  if(screen==='market')renderMarket();
  if(screen==='trophy')renderTrophies();
  if(screen==='binder')renderBinder();
  if(screen==='result'&&viewed){
    if(resultSource==='batch'&&batchOpening)presentBatchCard(viewed);
    else renderPerson(viewed,resultSource);
  }
});
paintAboutButton();
document.addEventListener('langchange',()=>requestAnimationFrame(fitTitle));
addEventListener('resize',fitTitle);
document.addEventListener('langchange',()=>requestAnimationFrame(fitDock));
addEventListener('resize',fitDock);
updateSharedDock(screen);
paintLangButton();
paintBinderSort();
initAuthorNote();
fitTitle();
fitDock();
window.requestIdleCallback?.(prepareCardBackArt);
}
