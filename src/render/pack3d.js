// WebGL 3D foil pack renderer, procedural pack labels, mini packs, mouth light, and 3D pack swap.

import { motion, pad, tone } from '../audio/synth.js';
import { packCards, packKind, packTiers } from '../core/packs.js';
import { randomFor } from '../core/population.js';
import { family } from '../core/wishes.js';
import { EARTH_LAND, ERA_ART, FAMOUS_REGION_EMBLEMS, FOILS, JEWEL_PACKS, MOUTH_COLORS, NATION_ICONS, PACK_ART, PACK_CHIPS, PACK_FS, PACK_SKIES, PACK_VS, SWAP_SHADOW_BIG, SWAP_SHADOW_TRAY, SYMBOL_PACKS } from '../data/pack-art.js';
import { LANG, tr } from '../i18n/index.js';
import { frame, rays, ring } from './fx.js';
import { TAU, hexRgb, rgba, spacedText } from './portraits.js';
import { dialog, pouch, screen, stage } from '../ui/interface.js';
import { cancelChestFlights, chestBusy, chestFx } from '../ui/level-chest.js';
import { glowTier, grip, opening, progress } from '../ui/pack-opener.js';
import { swapping, tray } from '../ui/tray.js';
import { byId } from '../utils/dom.js';

let earthCanvas=null;
function paintEarth(){
  if(earthCanvas)return earthCanvas;
  const c=document.createElement('canvas');c.width=1024;c.height=512;
  const ctx=c.getContext('2d'),X=lon=>(lon+180)/360*1024,Y=lat=>(90-lat)/180*512,rng=randomFor(4543,0xea27);
  let g=ctx.createLinearGradient(0,0,0,512);
  g.addColorStop(0,'#0c3f8f');g.addColorStop(.3,'#0f58b8');g.addColorStop(.5,'#1668c9');g.addColorStop(.7,'#0f58b8');g.addColorStop(1,'#0c3f8f');
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  const land=()=>{ctx.beginPath();for(const poly of EARTH_LAND){poly.forEach(([lon,lat],i)=>i?ctx.lineTo(X(lon),Y(lat)):ctx.moveTo(X(lon),Y(lat)));ctx.closePath();}ctx.rect(0,Y(-70),1024,60);};
  ctx.save();ctx.shadowColor='#4fb3f0';ctx.shadowBlur=9;ctx.fillStyle='#2f8fd8';land();ctx.fill();ctx.restore();
  ctx.save();land();ctx.clip();
  g=ctx.createLinearGradient(0,0,0,512);
  for(const [lat,color] of [[90,'#f4f8fb'],[74,'#e3ecec'],[66,'#7f9a78'],[56,'#3f7d46'],[42,'#5f9650'],[33,'#a9a866'],[25,'#d1b77b'],[17,'#b3a862'],[10,'#4f9648'],[0,'#2a7a3c'],[-12,'#4f9648'],[-22,'#b9a765'],[-30,'#c5ad72'],[-38,'#5c9450'],[-55,'#6f8f6a'],[-66,'#e9f0f2'],[-90,'#ffffff']])g.addColorStop((90-lat)/180,color);
  ctx.fillStyle=g;ctx.fillRect(0,0,1024,512);
  for(let i=0;i<2600;i++){ctx.fillStyle=rng()<.5?'rgba(20,60,25,.16)':'rgba(240,230,170,.12)';ctx.beginPath();ctx.ellipse(rng()*1024,rng()*512,1+rng()*5,1+rng()*3,rng()*3,0,TAU);ctx.fill();}
  ctx.restore();
  ctx.fillStyle='#f6fafc';ctx.fillRect(0,0,1024,Y(82));
  const clouds=document.createElement('canvas');clouds.width=1024;clouds.height=512;
  const cctx=clouds.getContext('2d');
  for(let i=0;i<150;i++){
    const lat=(rng()*2-1)*72,x=rng()*1024,w=14+rng()*46,h=2+rng()*7;
    cctx.fillStyle=`rgba(255,255,255,${.16+rng()*.42})`;
    for(const dx of [-1024,0,1024]){cctx.beginPath();cctx.ellipse(x+dx,Y(lat),w,h,(rng()-.5)*.5,0,TAU);cctx.fill();}
  }
  ctx.save();ctx.filter='blur(3px)';ctx.drawImage(clouds,0,0);ctx.restore();
  return earthCanvas=c;
}
let earthPixels=null,globeScratch=null;
export function drawGlobe2D(ctx,cx,cy,R,spin=1.9){
  if(!earthPixels)earthPixels=paintEarth().getContext('2d').getImageData(0,0,1024,512).data;
  const src=earthPixels,size=Math.ceil(R*2);
  if(!globeScratch)globeScratch=document.createElement('canvas');
  if(globeScratch.width!==size||globeScratch.height!==size){globeScratch.width=globeScratch.height=size;}
  const tctx=globeScratch.getContext('2d'),img=tctx.createImageData(size,size),data=img.data;
  const invR=1/R,ct=Math.cos(.41),st=Math.sin(.41),ca=Math.cos(spin),sa=Math.sin(spin);
  for(let py=0;py<size;py++){
    const y=-(py+.5-R)*invR,yy=y*y;
    if(yy>1)continue;
    for(let px=0;px<size;px++){
      const x=(px+.5-R)*invR,r2=x*x+yy;
      if(r2>1)continue;
      const z=Math.sqrt(1-r2),tx=x*ct-y*st,ty=x*st+y*ct,qx=tx*ca+z*sa,qz=-tx*sa+z*ca;
      const u=((Math.atan2(qx,qz)/TAU+.5)*1024|0)&1023,v=Math.min(511,(.5-Math.asin(ty)/Math.PI)*512|0),k=(v*1024+u)*4,o=(py*size+px)*4;
      const day=.3+.85*Math.max(0,Math.min(1,(-x*.5+y*.62+z*.6+.25)/.8)),rim=Math.pow(1-z,2.4)*.7,dr=day*(1-rim);
      data[o]=Math.min(255,src[k]*dr+128*rim);data[o+1]=Math.min(255,src[k+1]*dr+190*rim);data[o+2]=Math.min(255,src[k+2]*dr+255*rim);
      data[o+3]=255*Math.min(1,(1-Math.sqrt(r2))*R);
    }
  }
  tctx.putImageData(img,0,0);
  ctx.drawImage(globeScratch,cx-R,cy-R);
}

export function paintSpace(ctx,w,h,seed,kind='base'){
  const u=w/104,r=randomFor(seed,0x57a2c3),[base,neb]=PACK_SKIES[kind]??PACK_SKIES.base;
  let g=ctx.createLinearGradient(0,0,w*.6,h);
  g.addColorStop(0,base[0]);g.addColorStop(.5,base[1]);g.addColorStop(1,base[2]);
  ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  for(const [x,y,rad,c,a] of [[.18,.22,.6,neb[0],.45],[.88,.72,.62,neb[1],.38],[.62,.12,.42,neb[2],.24],[.22,.88,.5,neb[3],.32],[.8,.35,.3,neb[4],.14]]){
    const n=ctx.createRadialGradient(x*w,y*h,0,x*w,y*h,rad*w);n.addColorStop(0,rgba(c,a));n.addColorStop(1,rgba(c,0));ctx.fillStyle=n;ctx.fillRect(0,0,w,h);
  }
  const count=Math.round((w/u)*(h/u)*.034);
  for(let i=0;i<count;i++){const big=r()>.92;ctx.fillStyle=`rgba(255,255,255,${.25+r()*.75})`;ctx.beginPath();ctx.arc(r()*w,r()*h,(big?.32+r()*.3:.1+r()*.2)*u,0,TAU);ctx.fill();}
  for(let i=0;i<7;i++){
    const x=r()*w,y=r()*h,k=(.7+r()*1.3)*u;
    const glow=ctx.createRadialGradient(x,y,0,x,y,k*3);glow.addColorStop(0,'rgba(200,215,255,.5)');glow.addColorStop(1,'rgba(200,215,255,0)');ctx.fillStyle=glow;ctx.fillRect(x-k*3,y-k*3,k*6,k*6);
    ctx.fillStyle='#ffffff';ctx.beginPath();ctx.moveTo(x,y-k*2);ctx.quadraticCurveTo(x,y,x+k*2,y);ctx.quadraticCurveTo(x,y,x,y+k*2);ctx.quadraticCurveTo(x,y,x-k*2,y);ctx.quadraticCurveTo(x,y,x,y-k*2);ctx.fill();
  }
}

function paintTierRow(ctx,cx,y,keys,scale=1){
  ctx.font=`750 ${3.3*scale}px Archive,sans-serif`;
  const pad=1.3*scale,gap=1.4*scale,h=4.8*scale,widths=keys.map(k=>ctx.measureText(k).width+pad*2);
  let x=cx-(widths.reduce((a,b)=>a+b,0)+gap*(keys.length-1))/2;
  keys.forEach((k,i)=>{
    const [a,b,ink]=PACK_CHIPS[k],w=widths[i];
    let g=ctx.createLinearGradient(x,0,x+w,0);
    if(k==='UR')['#ff3d7f','#ff9f0a','#f5c400','#18c98f','#2f9bff','#a855f7'].forEach((c,j,arr)=>g.addColorStop(j/(arr.length-1),c));
    else{g.addColorStop(0,a);g.addColorStop(.5,b);g.addColorStop(1,a);}
    ctx.fillStyle=g;ctx.beginPath();ctx.roundRect(x,y-h/2,w,h,1);ctx.fill();
    ctx.fillStyle=ink;ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(k,x+w/2,y+.2);
    x+=w+gap;
  });
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
}

function paintPattern(ctx,w,h,kind){
  if(kind==='past'){ // 前世回忆: dusk teal and indigo, overlapping waves (seigaiha)
    let g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#16324f');g.addColorStop(.55,'#1d4b5e');g.addColorStop(1,'#0c1c30');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    const R=8;ctx.lineWidth=.32;
    for(let row=0,y=-R;y<h+R;row++,y+=R*.5)for(let x=(row%2?R:0)-R;x<w+R;x+=R*2)for(let k=0;k<3;k++){
      ctx.strokeStyle=`rgba(150,230,235,${.16-k*.035})`;ctx.beginPath();ctx.arc(x,y,R-k*2.4,Math.PI,TAU);ctx.stroke();}
    const fog=ctx.createRadialGradient(52,64,4,52,64,48);fog.addColorStop(0,'rgba(190,240,250,.32)');fog.addColorStop(1,'rgba(190,240,250,0)');ctx.fillStyle=fog;ctx.fillRect(0,0,w,h);
    return;
  }
  // 同名之缘: rose red, a lattice of small four-petal flowers
  let g=ctx.createLinearGradient(0,0,w*.5,h);g.addColorStop(0,'#7a1f3d');g.addColorStop(.5,'#9c2a48');g.addColorStop(1,'#4a0f24');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const S=9;ctx.strokeStyle='rgba(255,205,215,.13)';ctx.lineWidth=.3;
  for(let x=-h;x<w+h;x+=S){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+h,h);ctx.stroke();ctx.beginPath();ctx.moveTo(x+h,0);ctx.lineTo(x,h);ctx.stroke();}
  for(let y=0;y<h+S;y+=S)for(let x=((y/S)%2?S/2:0);x<w+S;x+=S){
    ctx.fillStyle='rgba(255,215,190,.22)';for(let a=0;a<4;a++){ctx.beginPath();ctx.ellipse(x+Math.cos(a*Math.PI/2)*1.1,y+Math.sin(a*Math.PI/2)*1.1,.9,.55,a*Math.PI/2,0,TAU);ctx.fill();}
    ctx.fillStyle='rgba(255,230,160,.5)';ctx.beginPath();ctx.arc(x,y,.35,0,TAU);ctx.fill();}
  const glow=ctx.createRadialGradient(52,64,4,52,64,46);glow.addColorStop(0,'rgba(255,200,170,.3)');glow.addColorStop(1,'rgba(255,200,170,0)');ctx.fillStyle=glow;ctx.fillRect(0,0,w,h);
}
function paintSymbol(ctx,kind){
  const cx=52,cy=64.6;
  if(kind==='past'){ // an hourglass inside a ring of twelve hours
    ctx.strokeStyle='rgba(210,245,250,.85)';ctx.lineWidth=.6;ctx.beginPath();ctx.arc(cx,cy,23,0,TAU);ctx.stroke();
    ctx.lineWidth=.25;ctx.beginPath();ctx.arc(cx,cy,20.6,0,TAU);ctx.stroke();
    for(let i=0;i<12;i++){const a=i*Math.PI/6,big=i%3===0;ctx.fillStyle=big?'#ffe7a6':'rgba(210,245,250,.8)';ctx.beginPath();ctx.arc(cx+Math.sin(a)*21.8,cy-Math.cos(a)*21.8,big?.85:.45,0,TAU);ctx.fill();}
    const gold=ctx.createLinearGradient(cx-8,0,cx+8,0);gold.addColorStop(0,'#c8913a');gold.addColorStop(.5,'#ffe7a6');gold.addColorStop(1,'#b07a2a');
    ctx.fillStyle=gold;ctx.fillRect(cx-9,cy-15.5,18,2);ctx.fillRect(cx-9,cy+13.5,18,2);
    ctx.fillStyle='rgba(200,240,250,.22)';ctx.strokeStyle='rgba(225,250,255,.9)';ctx.lineWidth=.45;
    ctx.beginPath();ctx.moveTo(cx-7,cy-13.5);ctx.bezierCurveTo(cx-7,cy-4,cx-1.2,cy-2,cx-1,cy);ctx.bezierCurveTo(cx-1.2,cy+2,cx-7,cy+4,cx-7,cy+13.5);
    ctx.lineTo(cx+7,cy+13.5);ctx.bezierCurveTo(cx+7,cy+4,cx+1.2,cy+2,cx+1,cy);ctx.bezierCurveTo(cx+1.2,cy-2,cx+7,cy-4,cx+7,cy-13.5);ctx.closePath();ctx.fill();ctx.stroke();
    const sand=ctx.createLinearGradient(0,cy-10,0,cy+13);sand.addColorStop(0,'#ffd27a');sand.addColorStop(1,'#e8a040');ctx.fillStyle=sand;
    ctx.beginPath();ctx.moveTo(cx-5.2,cy-7.5);ctx.quadraticCurveTo(cx,cy-6,cx+5.2,cy-7.5);ctx.bezierCurveTo(cx+4,cy-3.5,cx+1,cy-1.6,cx,cy);ctx.bezierCurveTo(cx-1,cy-1.6,cx-4,cy-3.5,cx-5.2,cy-7.5);ctx.fill();
    ctx.fillRect(cx-.25,cy,.5,9.5);
    ctx.beginPath();ctx.moveTo(cx-6.6,cy+13.4);ctx.quadraticCurveTo(cx,cy+6.5,cx+6.6,cy+13.4);ctx.fill();
    for(const [x,y,s] of [[cx-15,cy-24,1],[cx+17,cy-19,.7],[cx+21,cy+18,.9],[cx-20,cy+15,.6]]){ctx.fillStyle='#e8fbff';ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.quadraticCurveTo(x,y,x+s*2,y);ctx.quadraticCurveTo(x,y,x,y+s*2);ctx.quadraticCurveTo(x,y,x-s*2,y);ctx.quadraticCurveTo(x,y,x,y-s*2);ctx.fill();}
    return;
  }
  // two golden rings bound by one red thread
  const ring=(x,c1,c2)=>{const g=ctx.createLinearGradient(x-11,cy-11,x+11,cy+11);g.addColorStop(0,c1);g.addColorStop(.5,'#fff4c8');g.addColorStop(1,c2);ctx.strokeStyle=g;ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(x,cy,10.5,0,TAU);ctx.stroke();};
  ring(cx-6.5,'#e0a43a','#a8661c');ring(cx+6.5,'#f0b84a','#b87422');
  // re-draw the left ring over the right one at the top crossing so they interlock
  {const g=ctx.createLinearGradient(cx-17,cy-11,cx+4,cy+11);g.addColorStop(0,'#e0a43a');g.addColorStop(.5,'#fff4c8');g.addColorStop(1,'#a8661c');ctx.strokeStyle=g;ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(cx-6.5,cy,10.5,-.65,.05);ctx.stroke();}
  ctx.strokeStyle='#ff3a4a';ctx.lineWidth=.75;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(cx-30,cy+20);ctx.bezierCurveTo(cx-24,cy+4,cx-14,cy+24,cx-6.5,cy+10.5);ctx.bezierCurveTo(cx,cy-2,cx+2,cy+18,cx+6.5,cy+10.5);ctx.bezierCurveTo(cx+14,cy-4,cx+22,cy+22,cx+30,cy+14);ctx.stroke();
  ctx.lineCap='butt';
  for(const [x,y,s] of [[cx-20,cy-20,1],[cx+20,cy-17,.8],[cx+2,cy-24,.6]]){ctx.fillStyle='#ffe2ea';ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.quadraticCurveTo(x,y,x+s*2,y);ctx.quadraticCurveTo(x,y,x,y+s*2);ctx.quadraticCurveTo(x,y,x-s*2,y);ctx.quadraticCurveTo(x,y,x,y-s*2);ctx.fill();}
}

function packLook(key){
  const name=String(key).split(':')[0],kind=packKind(key),base=name!=='superRare'&&name.endsWith('Rare')?name.slice(0,-4):name;
  const family=kind.famous?'famous':SYMBOL_PACKS.has(name)?'symbol':PACK_ART[base]?'nation':ERA_ART[base]?'era':JEWEL_PACKS.has(name)?'jewel':'globe';
  const foil=kind.famous?kind.shelf:name==='gold'?'gold':name==='superRare'||name==='mega'?'purple':kind.shelf==='blue'?'blue':null;
  return {name,base,kind,family,foil};
}
export const packSpin=key=>{const look=packLook(key);return look.family==='symbol'?-999:look.family!=='globe'?-2000:look.kind.lon===null?-99:look.kind.lon*Math.PI/180;};
function paintFoil(ctx,w,h,tone,seed){
  const [stops]=FOILS[tone],r=randomFor(seed,0x51f0);
  const g=ctx.createLinearGradient(0,0,w,h);stops.forEach((c,i)=>g.addColorStop(i/(stops.length-1),c));ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  // prismatic bands
  const hues=['#ff7ad0','#7ad8ff','#fff3a0','#9dffd0','#c9a0ff'];
  ctx.save();ctx.globalCompositeOperation='soft-light';
  for(let i=0;i<14;i++){const x=-h+i*(w+h)/13,bw=3+r()*7;ctx.fillStyle=rgba(hues[i%hues.length],.5);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+bw,0);ctx.lineTo(x+bw+h*.6,h);ctx.lineTo(x+h*.6,h);ctx.closePath();ctx.fill();}
  ctx.restore();
  for(let i=0;i<5;i++){const x=-h*.4+i*(w+h)/4;const s=ctx.createLinearGradient(x,0,x+16,0);s.addColorStop(0,'rgba(255,255,255,0)');s.addColorStop(.5,'rgba(255,255,255,.32)');s.addColorStop(1,'rgba(255,255,255,0)');ctx.save();ctx.transform(1,0,.6,1,0,0);ctx.fillStyle=s;ctx.fillRect(x-h*.3,0,16,h);ctx.restore();}
  for(let i=0;i<26;i++){const x=r()*w,y=r()*h,k=.5+r()*1.1;ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();ctx.moveTo(x,y-k*2);ctx.quadraticCurveTo(x,y,x+k*2,y);ctx.quadraticCurveTo(x,y,x,y+k*2);ctx.quadraticCurveTo(x,y,x-k*2,y);ctx.quadraticCurveTo(x,y,x,y-k*2);ctx.fill();}
}
function paintGround(ctx,w,h,c1,c2){
  const g=ctx.createLinearGradient(0,0,w*.3,h);g.addColorStop(0,c1);g.addColorStop(1,c2);ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  const v=ctx.createRadialGradient(w/2,h*.42,10,w/2,h*.42,h*.7);v.addColorStop(0,'rgba(255,255,255,.14)');v.addColorStop(1,'rgba(0,0,0,.22)');ctx.fillStyle=v;ctx.fillRect(0,0,w,h);
}
export const shade=(hex,k)=>{const [r,g,b]=hexRgb(hex).map(v=>Math.round(k<0?v*(1+k):v+(255-v)*k));return `rgb(${r},${g},${b})`;};

function paintNation(ctx,look){
  const [ground,c,,a]=PACK_ART[look.base],cx=52,cy=look.foil?68:62;
  const T={
    poly(p){ctx.beginPath();p.forEach(([px,py],i)=>i?ctx.lineTo(px,py):ctx.moveTo(px,py));ctx.closePath();ctx.fill();},
    dot(px,py,r){ctx.beginPath();ctx.arc(px,py,r,0,TAU);ctx.fill();},
    star(px,py,r){ctx.beginPath();for(let i=0;i<10;i++){const q=i*Math.PI/5-Math.PI/2,k=i%2?r*.42:r;ctx.lineTo(px+Math.cos(q)*k,py+Math.sin(q)*k);}ctx.closePath();ctx.fill();},
    crescent(px,py,R,dx,dy,r){ctx.save();ctx.beginPath();ctx.rect(-60,-60,120,120);ctx.arc(px+dx,py+dy,r,0,TAU,true);ctx.clip('evenodd');T.dot(px,py,R);ctx.restore();},
    onion(px,py,r){ctx.beginPath();ctx.moveTo(px,py-2.3*r);ctx.bezierCurveTo(px+.3*r,py-1.3*r,px+1.45*r,py-.8*r,px+.8*r,py+.4*r);ctx.lineTo(px-.8*r,py+.4*r);ctx.bezierCurveTo(px-1.45*r,py-.8*r,px-.3*r,py-1.3*r,px,py-2.3*r);ctx.fill();},
  };
  if(look.foil){ // on foil the picture sits in a medallion of the country's own colour
    ctx.save();ctx.shadowColor='rgba(0,0,30,.45)';ctx.shadowBlur=6;ctx.shadowOffsetY=2;const g=ctx.createRadialGradient(cx-8,cy-10,3,cx,cy,33);g.addColorStop(0,shade(ground,.14));g.addColorStop(1,shade(ground,-.22));ctx.fillStyle=g;ctx.beginPath();ctx.arc(cx,cy,31,0,TAU);ctx.fill();ctx.restore();
    ctx.strokeStyle='#ffffff';ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(cx,cy,31,0,TAU);ctx.stroke();
  }else{const glow=ctx.createRadialGradient(cx,cy,4,cx,cy,44);glow.addColorStop(0,'rgba(255,255,255,.2)');glow.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=glow;ctx.fillRect(0,14,104,100);}
  ctx.save();ctx.translate(cx,cy);const k=look.foil?.74:1.06;ctx.scale(k,k);
  if(!look.foil){ctx.shadowColor='rgba(0,0,0,.3)';ctx.shadowBlur=3;ctx.shadowOffsetY=1.5;}
  ctx.fillStyle=c;ctx.strokeStyle=c;ctx.lineJoin='round';
  NATION_ICONS[look.base](ctx,c,a,T);
  ctx.restore();
}
function paintEraIcon(ctx,era,c){
  const cx=52,cy=62;ctx.fillStyle=c;ctx.strokeStyle=c;ctx.lineWidth=2;ctx.lineJoin='round';ctx.lineCap='round';
  const glow=ctx.createRadialGradient(cx,cy,4,cx,cy,40);glow.addColorStop(0,rgba(c,.3));glow.addColorStop(1,rgba(c,0));ctx.fillStyle=glow;ctx.fillRect(0,18,104,90);ctx.fillStyle=c;
  if(era==='ancient'){ // a fire on crossed logs
    ctx.beginPath();ctx.moveTo(cx,cy-30);ctx.bezierCurveTo(cx+8,cy-18,cx+20,cy-10,cx+16,cy+6);ctx.bezierCurveTo(cx+14,cy+17,cx-14,cy+17,cx-16,cy+6);ctx.bezierCurveTo(cx-19,cy-4,cx-9,cy-8,cx-8,cy-18);ctx.bezierCurveTo(cx-4,cy-14,cx-2,cy-22,cx,cy-30);ctx.fill();
    ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.moveTo(cx,cy-10);ctx.bezierCurveTo(cx+9,cy-2,cx+8,cy+12,cx,cy+12);ctx.bezierCurveTo(cx-8,cy+12,cx-7,cy+2,cx,cy-10);ctx.fill();
    ctx.lineWidth=5;ctx.beginPath();ctx.moveTo(cx-24,cy+16);ctx.lineTo(cx+24,cy+28);ctx.moveTo(cx+24,cy+16);ctx.lineTo(cx-24,cy+28);ctx.stroke();
  }else if(era==='antiquity'){ // a temple front
    ctx.beginPath();ctx.moveTo(cx,cy-30);ctx.lineTo(cx+30,cy-12);ctx.lineTo(cx-30,cy-12);ctx.closePath();ctx.fill();
    ctx.fillRect(cx-28,cy-9,56,4);for(let i=0;i<5;i++)ctx.fillRect(cx-25+i*11.5,cy-3,5,24);
    ctx.fillRect(cx-29,cy+22,58,4);ctx.fillRect(cx-33,cy+27,66,4);
  }else if(era==='medieval'){ // a castle
    const tower=(x,w,top)=>{ctx.fillRect(x,top+5,w,cy+30-top-5);for(let i=0;i<3;i++)ctx.fillRect(x+i*(w-4)/2,top,4,6);};
    tower(cx-30,16,cy-26);tower(cx+14,16,cy-26);tower(cx-14,28,cy-8);
    ctx.fillStyle='rgba(0,0,0,.45)';ctx.beginPath();ctx.moveTo(cx-6,cy+30);ctx.lineTo(cx-6,cy+16);ctx.arc(cx,cy+16,6,Math.PI,0);ctx.lineTo(cx+6,cy+30);ctx.fill();
    ctx.fillRect(cx-24,cy-12,4,8);ctx.fillRect(cx+20,cy-12,4,8);
  }else if(era==='earlymodern'){ // a ship under sail
    ctx.beginPath();ctx.moveTo(cx-30,cy+12);ctx.lineTo(cx+32,cy+12);ctx.quadraticCurveTo(cx+24,cy+28,cx+10,cy+28);ctx.lineTo(cx-16,cy+28);ctx.quadraticCurveTo(cx-26,cy+26,cx-30,cy+12);ctx.fill();
    ctx.fillRect(cx-1.5,cy-32,3,44);
    ctx.beginPath();ctx.moveTo(cx+4,cy-30);ctx.quadraticCurveTo(cx+30,cy-12,cx+26,cy+7);ctx.lineTo(cx+4,cy+7);ctx.closePath();ctx.fill();
    ctx.beginPath();ctx.moveTo(cx-4,cy-22);ctx.quadraticCurveTo(cx-24,cy-8,cx-22,cy+7);ctx.lineTo(cx-4,cy+7);ctx.closePath();ctx.fill();
    ctx.lineWidth=1.6;ctx.beginPath();for(let i=0;i<3;i++){ctx.moveTo(cx-36+i*24,cy+34);ctx.quadraticCurveTo(cx-30+i*24,cy+30,cx-24+i*24,cy+34);}ctx.stroke();
  }else{ // a skyline
    const b=[[cx-32,cy-2,12],[cx-18,cy-22,13],[cx-3,cy-10,11],[cx+10,cy-30,12],[cx+24,cy+2,10]];
    for(const [x,top,w] of b)ctx.fillRect(x,top,w,cy+30-top);
    ctx.fillRect(cx+15.2,cy-38,1.6,9);
    ctx.fillStyle='rgba(0,0,0,.4)';for(const [x,top,w] of b)for(let y=top+4;y<cy+26;y+=6)for(let k=0;k<2;k++)ctx.fillRect(x+2.2+k*(w-6.4),y,2,3);
  }
}
function paintJewel(ctx,name){
  const cx=52,cy=62,dark=name==='gold'?'#3a2206':'#1e0b45',rim=name==='gold'?'#ffe9a0':'#e9d2ff';
  ctx.save();ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=6;ctx.shadowOffsetY=2;
  const d=ctx.createRadialGradient(cx-8,cy-10,2,cx,cy,30);d.addColorStop(0,shade(dark,.25));d.addColorStop(1,dark);ctx.fillStyle=d;ctx.beginPath();ctx.arc(cx,cy,29,0,TAU);ctx.fill();ctx.restore();
  ctx.strokeStyle=rim;ctx.lineWidth=1.6;ctx.beginPath();ctx.arc(cx,cy,29,0,TAU);ctx.stroke();ctx.lineWidth=.4;ctx.beginPath();ctx.arc(cx,cy,25.6,0,TAU);ctx.stroke();
  if(name==='gold'){ // crown
    const g=ctx.createLinearGradient(0,cy-18,0,cy+16);g.addColorStop(0,'#fff3b8');g.addColorStop(.5,'#f5c64e');g.addColorStop(1,'#c9891a');ctx.fillStyle=g;
    ctx.beginPath();ctx.moveTo(cx-19,cy+10);ctx.lineTo(cx-21,cy-10);ctx.lineTo(cx-10,cy);ctx.lineTo(cx,cy-17);ctx.lineTo(cx+10,cy);ctx.lineTo(cx+21,cy-10);ctx.lineTo(cx+19,cy+10);ctx.closePath();ctx.fill();
    ctx.fillRect(cx-19,cy+12,38,4.5);
    for(const [x,y] of [[cx-21,cy-11],[cx,cy-18],[cx+21,cy-11]]){ctx.beginPath();ctx.arc(x,y,2.6,0,TAU);ctx.fill();}
    ctx.fillStyle='#d7263d';ctx.beginPath();ctx.arc(cx,cy+3,2.6,0,TAU);ctx.fill();ctx.fillStyle='#2f7bff';for(const x of [cx-10,cx+10]){ctx.beginPath();ctx.arc(x,cy+5,1.8,0,TAU);ctx.fill();}
  }else if(name==='superRare'){ // a cut gem
    const P=[[cx-10,cy-16],[cx+10,cy-16],[cx+20,cy-5],[cx,cy+20],[cx-20,cy-5]],F=[['#ffffff','#d9b8ff',[0,1,5]],['#c79bff','#8a4df0',[1,2,5]],['#9a5cf5','#5a22c0',[2,3,5]],['#b98cff','#6a30d0',[3,4,5]],['#f1e2ff','#b98cff',[4,0,5]]],Q=[...P,[cx,cy-5]];
    for(const [a,b,idx] of F){const g=ctx.createLinearGradient(cx-20,cy-16,cx+20,cy+20);g.addColorStop(0,a);g.addColorStop(1,b);ctx.fillStyle=g;ctx.beginPath();idx.forEach((i,k)=>k?ctx.lineTo(...Q[i]):ctx.moveTo(...Q[i]));ctx.closePath();ctx.fill();}
    ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=.5;ctx.beginPath();P.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.stroke();
  }else{ // ten cards: a fan and the number
    for(const [a,c] of [[-.42,'#8a55e0'],[-.14,'#b888f8'],[.14,'#d9b8ff'],[.42,'#f7e8ff']]){ctx.save();ctx.translate(cx,cy+16);ctx.rotate(a);ctx.fillStyle=c;ctx.strokeStyle='#2a0d5e';ctx.lineWidth=.6;ctx.beginPath();ctx.roundRect(-7,-33,14,20,1.6);ctx.fill();ctx.stroke();ctx.restore();}
    ctx.font='750 17px Archive,sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineWidth=2.4;ctx.strokeStyle='#1e0b45';ctx.strokeText('×10',cx,cy+10);ctx.fillStyle='#ffe9a0';ctx.fillText('×10',cx,cy+10);ctx.textAlign='left';ctx.textBaseline='alphabetic';
  }
}

function paintFamousEmblem(ctx,kind){
  const gold=kind.shelf==='gold',rim=gold?'#fff0b1':'#ebd7ff',ink=gold?'#4a2c05':'#2a0d5e';
  ctx.save();ctx.translate(52,63);
  const field=ctx.createRadialGradient(-8,-11,3,0,0,30);
  field.addColorStop(0,gold?'#9b5815':'#6938a3');field.addColorStop(1,ink);
  ctx.fillStyle=field;ctx.strokeStyle=rim;ctx.lineWidth=1.5;
  ctx.beginPath();ctx.arc(0,0,29,0,TAU);ctx.fill();ctx.stroke();
  ctx.lineWidth=.55;ctx.beginPath();ctx.arc(0,0,25.8,0,TAU);ctx.stroke();
  const relief=ctx.createLinearGradient(-12,-19,13,20);
  relief.addColorStop(0,'#ffffff');relief.addColorStop(.44,rim);relief.addColorStop(1,gold?'#cd8c35':'#a171e8');
  ctx.fillStyle=relief;
  ctx.beginPath();
  ctx.moveTo(-16,18);ctx.quadraticCurveTo(-14,12,-6,9);ctx.lineTo(-5,3);
  ctx.bezierCurveTo(-12,0,-13,-12,-7,-17);ctx.bezierCurveTo(-2,-22,7,-19,9,-13);
  ctx.lineTo(10,-7);ctx.lineTo(14,-3);ctx.lineTo(11,-1);ctx.lineTo(10,3);
  ctx.quadraticCurveTo(9,5,5,4);ctx.lineTo(5,10);ctx.quadraticCurveTo(14,12,17,18);
  ctx.closePath();ctx.fill();
  ctx.fillStyle=ink;ctx.beginPath();ctx.arc(7,-8,1,0,TAU);ctx.fill();
  ctx.fillStyle=rim;
  if(kind.region){
    ctx.fillStyle=ink;ctx.beginPath();ctx.arc(22,16,12.5,0,TAU);ctx.fill();ctx.stroke();
    ctx.translate(22,16);ctx.scale(.82,.82);ctx.fillStyle=rim;
    ctx.fill(new Path2D(FAMOUS_REGION_EMBLEMS[kind.region]));
  }else if(gold){
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      for(let i=0;i<5;i++){
        const angle=.55+i*.25;
        const x=22*Math.sin(angle),y=22*Math.cos(angle);
        ctx.beginPath();ctx.ellipse(x,y,1.15,3.25,angle-.6,0,TAU);ctx.fill();
      }
      ctx.restore();
    }
  }else{
    for(const x of [-19,19]){
      ctx.beginPath();ctx.moveTo(x,-9);ctx.lineTo(x+3,-5);ctx.lineTo(x,-1);ctx.lineTo(x-3,-5);ctx.closePath();ctx.fill();
    }
  }
  ctx.restore();
}
function paintFamousTitle(ctx,title,ink,back){
  const words=title.split(/\s+/),lines=[title];
  let size=8.5;
  ctx.font=`750 ${size}px Archive,sans-serif`;
  if(ctx.measureText(title).width>84&&words.length>1){
    let best=Infinity;
    for(let split=1;split<words.length;split++){
      const first=words.slice(0,split).join(' '),second=words.slice(split).join(' ');
      const width=Math.max(ctx.measureText(first).width,ctx.measureText(second).width);
      if(width<best){best=width;lines.splice(0,lines.length,first,second);}
    }
  }
  const width=Math.max(...lines.map(line=>ctx.measureText(line).width));
  if(width>84){size*=84/width;ctx.font=`750 ${size}px Archive,sans-serif`;}
  const center=back?77:106;
  if(!back){
    const w=Math.min(width,84)+10;
    ctx.fillStyle=rgba(ink,.93);ctx.strokeStyle='#ffffffbf';ctx.lineWidth=.5;
    ctx.beginPath();ctx.roundRect(52-w/2,96,w,21,4);ctx.fill();ctx.stroke();
  }
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=back?ink:'#ffffff';
  lines.forEach((line,i)=>ctx.fillText(line,52,center+(i-(lines.length-1)/2)*10));
  ctx.textAlign='left';ctx.textBaseline='alphabetic';
}
function paintLabel(canvas,back,flatGlobe,packKey=pack3d.packKey){
  const ctx=canvas.getContext('2d'),s=canvas.width/104,look=packLook(packKey),{name:kindName,kind,family,foil}=look;
  ctx.setTransform(s,0,0,s,0,0);
  if(foil)paintFoil(ctx,104,150,foil,back?11:7);
  else if(family==='symbol')paintPattern(ctx,104,150,kindName);
  else if(family==='nation')paintGround(ctx,104,150,PACK_ART[look.base][0],shade(PACK_ART[look.base][0],-.32));
  else if(family==='era')paintGround(ctx,104,150,ERA_ART[look.base][0],ERA_ART[look.base][1]);
  else paintSpace(ctx,104,150,back?11:7,kind.sky??kindName);
  const edge=foil?rgba(FOILS[foil][1],.62):'rgba(4,5,24,.4)',line=foil?'rgba(255,255,255,.9)':'rgba(225,232,255,.7)';
  for(const y of [0,137]){ctx.fillStyle=edge;ctx.fillRect(0,y,104,13);}
  ctx.fillStyle=line;ctx.fillRect(0,13,104,.35);ctx.fillRect(0,136.65,104,.35);
  ctx.textBaseline='alphabetic';
  if(foil){ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=.9;ctx.strokeRect(4.5,17.5,95,115);ctx.strokeStyle=rgba(FOILS[foil][1],.5);ctx.lineWidth=.35;ctx.strokeRect(6.3,19.3,91.4,111.4);}
  if(back){
    ctx.strokeStyle=line;ctx.lineWidth=.35;if(!foil)ctx.strokeRect(8,24,88,104);
    if(kind.famous)paintFamousTitle(ctx,tr(kind.name),FOILS[foil][1],true);
    else{ctx.fillStyle=foil?FOILS[foil][1]:'#ffffff';ctx.font='750 7px Archive,sans-serif';spacedText(ctx,tr(kind.name),52,78,2);}
    return;
  }
  if(family==='symbol')paintSymbol(ctx,kindName);
  else if(family==='nation')paintNation(ctx,look);
  else if(family==='era')paintEraIcon(ctx,look.base,ERA_ART[look.base][2]);
  else if(family==='jewel')paintJewel(ctx,kindName);
  else if(family==='famous')paintFamousEmblem(ctx,kind);
  else{let g=ctx.createRadialGradient(52,64.6,22,52,64.6,32);g.addColorStop(0,'rgba(120,190,255,.6)');g.addColorStop(1,'rgba(120,190,255,0)');ctx.fillStyle=g;ctx.fillRect(0,20,104,100);
    if(foil){ctx.fillStyle='#0a1638';ctx.beginPath();ctx.arc(52,64.6,26.5,0,TAU);ctx.fill();ctx.strokeStyle='#ffffff';ctx.lineWidth=1.2;ctx.stroke();}}
  if(flatGlobe&&family==='globe'){ctx.save();ctx.setTransform(1,0,0,1,0,0);drawGlobe2D(ctx,52*s,64.6*s,23.9*s,kind.lon===null?1.9:kind.lon*Math.PI/180);ctx.restore();}
  // name plate
  const title=tr(kind.name),count=tr(packCards(packKey)+'张');
  if(kind.famous)paintFamousTitle(ctx,title,FOILS[foil][1],false);
  else{
    const n=[...title].length;let size=n<=3?12:n===4?10.5:n===5?9:7.6,sp=n<=3?1.4:.5;
    ctx.font=`750 ${size}px Archive,sans-serif`;let tw=ctx.measureText(title).width+(n-1)*sp;
    while(tw>86&&size>5){size*=.92;sp=0;ctx.font=`750 ${size}px Archive,sans-serif`;tw=ctx.measureText(title).width;} // longer names in other languages
    ctx.fillStyle=foil?rgba(FOILS[foil][1],.86):'rgba(6,6,26,.5)';ctx.beginPath();ctx.roundRect(52-tw/2-5,100,tw+10,15,3);ctx.fill();
    if(foil){ctx.strokeStyle='rgba(255,255,255,.75)';ctx.lineWidth=.4;ctx.stroke();}
    ctx.fillStyle='#ffffff';ctx.textAlign='left';{let x=52-tw/2;for(const ch of title){ctx.fillText(ch,x,107.5+size*.36);x+=ctx.measureText(ch).width+sp;}}
  }
  // how many cards
  ctx.font='750 7px Archive,sans-serif';const cw=ctx.measureText(count).width+6;
  ctx.fillStyle='#ffffff';ctx.beginPath();ctx.roundRect(98-cw,17,cw,10.5,2.4);ctx.fill();
  ctx.fillStyle=foil?FOILS[foil][1]:'#1a1830';ctx.fillText(count,101-cw,25);
  paintTierRow(ctx,52,123.5,packTiers(packKey),kind.famous?1.65:1);
}

// Bounded rendering caches and mobile GPU budget; no changes to card or reward generation.
export const mobileRender=matchMedia('(pointer:coarse)').matches||/iPhone|iPad|iPod|Android/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
export const renderDpr=()=>Math.min(devicePixelRatio||1,mobileRender?1.25:2,Math.sqrt((mobileRender?1100000:3500000)/Math.max(1,innerWidth*innerHeight)));
export function cachePut(map,key,value,limit,dispose){if(map.has(key))map.delete(key);map.set(key,value);while(map.size>limit){const k=map.keys().next().value;const old=map.get(k);map.delete(k);if(dispose)dispose(old);}return value;}
function cacheGet(map,key){if(!map.has(key))return undefined;const v=map.get(key);map.delete(key);map.set(key,v);return v;}
export const pack3d={packKey:'base:1',ok:false,gl:null,sw:false,paintedSig:'',face:0,spin:1,fly:0,flyStart:0,glow:[.5,.55,.8],last:0,raf:0,count:0};
function isSoftwareGl(gl){
  try{
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const r=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER);
    return /swiftshader|llvmpipe|software|mesa offscreen|basic render/i.test(String(r||''));
  }catch{return false;}
}
const PACK_NU=44,PACK_NV=72,NORMAL_W=512,NORMAL_H=256,NORMAL_SX=1.3,NORMAL_SY=.7;
const PACK_UNIFORMS=['uM','uTear','uPass','uFly','uAspect','uKappa','uScale','uTime','uAlpha','uGlow','uTex','uTexB','uTexE','uTexN','uSpin'];
let packMeshCache=null,normalDataCache=null;
function packMesh(){
  if(packMeshCache)return packMeshCache;
  const cols=PACK_NU+1,rows=PACK_NV+1,stride=cols*rows;
  const verts=new Float32Array(stride*2*3);
  let vo=0;
  for(const side of [1,-1])for(let j=0;j<=PACK_NV;j++){
    const v=j/PACK_NV;
    for(let i=0;i<=PACK_NU;i++){verts[vo++]=i/PACK_NU;verts[vo++]=v;verts[vo++]=side;}
  }
  const indices=new Uint16Array(PACK_NU*PACK_NV*2*6);
  let io=0;
  for(let s=0;s<2;s++){
    const base=s*stride;
    for(let j=0;j<PACK_NV;j++){
      const r0=base+j*cols,r1=r0+cols;
      for(let i=0;i<PACK_NU;i++){
        const a=r0+i,b=a+1,c=r1+i+1,d=r1+i;
        indices[io++]=a;indices[io++]=b;indices[io++]=c;
        indices[io++]=a;indices[io++]=c;indices[io++]=d;
      }
    }
  }
  return packMeshCache={verts,indices,indexCount:indices.length};
}
function smoothstepVal(e0,e1,x){
  const t=Math.max(0,Math.min(1,(x-e0)/(e1-e0)));
  return t*t*(3-2*t);
}
function packNormalData(){
  if(normalDataCache)return normalDataCache;
  const HH=1.4423,e=.0022,inv4e=1/(4*e),inv4eH=1/(4*e*HH);
  const pillowX=u=>smoothstepVal(0,.14,u)*smoothstepVal(0,.14,1-u)*Math.pow(Math.max(0,Math.sin(u*Math.PI)),.42);
  const pillowY=v=>smoothstepVal(.08,.22,v)*smoothstepVal(.08,.22,1-v)*Math.pow(Math.max(0,Math.sin(Math.max(0,Math.min(1,(v-.08)/.84))*Math.PI)),.32);
  const crimpY=v=>smoothstepVal(.095,.055,v)+smoothstepVal(.905,.945,v);
  const Xu=new Float32Array(NORMAL_W),dXu=new Float32Array(NORMAL_W),Su=new Float32Array(NORMAL_W),dSu=new Float32Array(NORMAL_W);
  for(let x=0;x<NORMAL_W;x++){
    const u=(x+.5)/NORMAL_W;
    Xu[x]=pillowX(u);dXu[x]=(pillowX(u+e)-pillowX(u-e))*inv4e;
    Su[x]=Math.sin(u*185);dSu[x]=(Math.sin((u+e)*185)-Math.sin((u-e)*185))*inv4e;
  }
  const Yv=new Float32Array(NORMAL_H),dYv=new Float32Array(NORMAL_H),Cv=new Float32Array(NORMAL_H),dCv=new Float32Array(NORMAL_H);
  for(let y=0;y<NORMAL_H;y++){
    const v=(y+.5)/NORMAL_H;
    Yv[y]=pillowY(v);dYv[y]=-(pillowY(v+e)-pillowY(v-e))*inv4eH;
    Cv[y]=crimpY(v);dCv[y]=-(crimpY(v+e)-crimpY(v-e))*inv4eH;
  }
  const data=new Uint8Array(NORMAL_W*NORMAL_H*4);
  let o=0;
  for(let y=0;y<NORMAL_H;y++){
    const v=(y+.5)/NORMAL_H,yv=Yv[y],dyv=dYv[y],cv=Cv[y],dcv=dCv[y],v9=v*9,v16=v*16,vp=v+e,vm=v-e;
    for(let x=0;x<NORMAL_W;x++){
      const u=(x+.5)/NORMAL_W,up=u+e,um=u-e;
      const rx=(Math.sin(up*22+v9)*Math.sin(v16-up*7)-Math.sin(um*22+v9)*Math.sin(v16-um*7))*inv4e;
      const ry=-(Math.sin(u*22+vp*9)*Math.sin(vp*16-u*7)-Math.sin(u*22+vm*9)*Math.sin(vm*16-u*7))*inv4eH;
      const hx=.27*dXu[x]*yv+.018*cv*dSu[x]+.007*rx;
      const hy=.27*Xu[x]*dyv+.018*dcv*Su[x]+.007*ry;
      data[o++]=Math.max(0,Math.min(255,Math.round((hx/NORMAL_SX*.5+.5)*255)));
      data[o++]=Math.max(0,Math.min(255,Math.round((hy/NORMAL_SY*.5+.5)*255)));
      data[o++]=128;
      data[o++]=255;
    }
  }
  return normalDataCache=data;
}
function createPackGl(canvas,contextOpts){
  const gl=canvas.getContext('webgl',contextOpts);
  if(!gl)return null;
  const compile=(type,src)=>{const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);return sh;};
  const vs=compile(gl.VERTEX_SHADER,PACK_VS),fs=compile(gl.FRAGMENT_SHADER,PACK_FS);
  const prog=gl.createProgram();
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);
  gl.bindAttribLocation(prog,0,'aP');gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS)){
    throw new Error(gl.getProgramInfoLog(prog)||gl.getShaderInfoLog(vs)||gl.getShaderInfoLog(fs));
  }
  gl.useProgram(prog);
  const mesh=packMesh();
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,mesh.verts,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW);
  const u={};
  for(const name of PACK_UNIFORMS)u[name]=gl.getUniformLocation(prog,name);
  gl.uniform1i(u.uTex,0);gl.uniform1i(u.uTexB,1);gl.uniform1i(u.uTexE,2);gl.uniform1i(u.uTexN,3);
  const earthTex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,earthTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,paintEarth());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const normalTex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,normalTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,NORMAL_W,NORMAL_H,0,gl.RGBA,gl.UNSIGNED_BYTE,packNormalData());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.clearColor(0,0,0,0);
  return {canvas,gl,u,earthTex,normalTex,indexCount:mesh.indexCount};
}
export function initPack3d(){
  const canvas=byId('pack3d');
  try{
    const ctx=createPackGl(canvas,{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!ctx)return false;
    const {gl,u,earthTex,indexCount}=ctx;
    pack3d.sw=isSoftwareGl(gl);
    pack3d.paintedSig='';
    pack3d.count=indexCount;
    pack3d.u=u;
    pack3d.tex=[gl.createTexture(),gl.createTexture(),earthTex];
    pack3d.gl=gl;pack3d.canvas=canvas;pack3d.ok=true;pack3d.sizeDirty=true;
    paintPackTextures();
    if(!canvas._resizeBound&&typeof ResizeObserver==='function'){canvas._resizeBound=true;new ResizeObserver(()=>markPackLayoutDirty()).observe(canvas);}
    if(!canvas._recoverBound){canvas._recoverBound=true;canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();pack3d.ok=false;showPackFallback();});canvas.addEventListener('webglcontextrestored',()=>{if(initPack3d()){hidePackFallback();wakePack();}});}
    return true;
  }catch(error){pack3d.ok=false;return false;}
}
// Painted pack labels (front, back), kept for the packs the player owns so a swap never has to paint mid-animation.
export const packLabels=new Map();
export function packLabelPair(key){
  let pair=cacheGet(packLabels,key);
  const sz=pack3d.sw?512:1024;
  if(!pair){pair=[false,true].map(back=>{const c=document.createElement('canvas');c.width=c.height=sz;paintLabelSquare(c,back,key);return c;});cachePut(packLabels,key,pair,mobileRender?4:6);}
  return pair;
}
export let labelWarmTimer=0;
export function warmPackLabels(keys){
  clearTimeout(labelWarmTimer);
  if(document.hidden)return;
  const warm=[pack3d.packKey,...keys.filter(k=>k!==pack3d.packKey)].slice(0,4);
  const next=()=>{
    if(document.hidden||screen!=='home')return;
    if(opening||grip||swapping||chestBusy||dialog.open||performance.now()<miniInputUntil){labelWarmTimer=setTimeout(next,300);return;}
    const key=warm.find(k=>!packLabels.has(k));
    if(key){packLabelPair(key);labelWarmTimer=setTimeout(next,220);return;}
  };
  labelWarmTimer=setTimeout(next,1000);
}
export function uploadPackTexture(gl,tex,source){
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
  const sw=pack3d.sw;
  if(!sw)gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,sw?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
}
export function paintPackTextures(force=false){
  if(!pack3d.ok){if(pack3d.fallback)showPackFallback();return;}
  const sig=`${pack3d.packKey}|${LANG}`;
  if(!force&&pack3d.paintedSig===sig)return;
  pack3d.paintedSig=sig;
  const gl=pack3d.gl,pair=packLabelPair(pack3d.packKey);
  pair.forEach((c,i)=>{gl.activeTexture(gl.TEXTURE0+i);uploadPackTexture(gl,pack3d.tex[i],c);});
}
function paintLabelSquare(square,back,key=pack3d.packKey){
  const label=document.createElement('canvas');label.width=Math.round(square.width*.8125);label.height=Math.round(square.width*1.171875);
  paintLabel(label,back,false,key);
  square.getContext('2d').drawImage(label,0,0,square.width,square.height);
}
export function showPackFallback(){const c=byId('pack3d');if(!pack3d.fallback){const img=document.createElement('img');img.className='pack-fallback';img.alt='';c.insertAdjacentElement('afterend',img);pack3d.fallback=img;}pack3d.canvas=c;pack3d.fallback.src=packThumb(pack3d.packKey);pack3d.fallback.hidden=false;c.style.visibility='hidden';}
export function hidePackFallback(){if(pack3d.fallback){pack3d.fallback.remove();pack3d.fallback=null;}byId('pack3d').style.visibility='';}
function sizePack3d(force=false){
  if(!pack3d.ok)return;
  const c=pack3d.canvas;
  if(!force&&!pack3d.sizeDirty&&c.width&&c.height)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  const w=Math.round(c.clientWidth*dpr),h=Math.round(c.clientHeight*dpr);
  if(!w||!h)return;
  pack3d.sizeDirty=false;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
}
export function markPackLayoutDirty(){pack3d.sizeDirty=true;mouthRects=null;}
function drawPack3d(now){
  const gl=pack3d.gl,u=pack3d.u,c=pack3d.canvas;
  sizePack3d();
  if(!c.width||!c.height)return;
  const t=now/1000,dt=Math.min(.05,Math.max(0,(now-pack3d.last)/1000));pack3d.last=now;
  const still=motion.matches;
  const target=grip||progress>0||opening?1:0;
  pack3d.face+=(target-pack3d.face)*(still?1:1-Math.exp(-dt*11));
  pack3d.spin*=still?0:Math.exp(-dt*3.4);
  if(pack3d.spin<.001)pack3d.spin=0;
  const loose=1-pack3d.face;
  const yaw=(still?0:.44*Math.sin(t*.85))*loose-6.2*pack3d.spin*pack3d.spin;
  const pitch=(still?0:.09*Math.sin(t*.6+1)-.05)*loose,roll=-.07*loose;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  // M = Ry * Rx * Rz, column-major
  const m=[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz, -cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz, sy*cx,-sx,cy*cx];
  pack3d.fly=pack3d.flyStart?Math.min(1,Math.pow((now-pack3d.flyStart)/430,1.4)):0;
  gl.viewport(0,0,c.width,c.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM,false,m);
  gl.uniform1f(u.uAspect,c.width/c.height);gl.uniform1f(u.uTear,progress);gl.uniform1f(u.uKappa,.55+1.25*progress);
  gl.uniform1f(u.uScale,1-.45*pack3d.spin);gl.uniform1f(u.uTime,t);
  gl.uniform1f(u.uSpin,packSpin(pack3d.packKey));
  const shine=Math.min(1,progress*3);
  gl.uniform3f(u.uGlow,pack3d.glow[0]*shine,pack3d.glow[1]*shine,pack3d.glow[2]*shine);
  gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.drawElements(gl.TRIANGLES,pack3d.count,gl.UNSIGNED_SHORT,0);
  if(progress>0&&pack3d.fly<1){
    gl.uniform1f(u.uPass,1);gl.uniform1f(u.uFly,pack3d.fly);gl.uniform1f(u.uAlpha,1-pack3d.fly);
    gl.drawElements(gl.TRIANGLES,pack3d.count,gl.UNSIGNED_SHORT,0);
  }
}
/* light and motes pouring out of the torn mouth, drawn behind the pack */

export let motes=[],moteLast=0,moteBurst=0;
let mouthRects=null;
function drawMouthLight(now){
  const c=byId('ribbons'),ctx=c.getContext('2d');
  if(!mouthRects||c.width<=1||c.height<=1){
    const w=Math.max(1,Math.round(c.clientWidth)),h=Math.max(1,Math.round(c.clientHeight));
    if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    const box=c.getBoundingClientRect(),pr=pouch.getBoundingClientRect();
    mouthRects={w,h,x:pr.x-box.x,y:pr.y-box.y,pw:pr.width,ph:pr.height};
  }
  const {w,h,x:px,y:py,pw,ph}=mouthRects;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,w,h);
  const dt=Math.min(.05,Math.max(0,(now-moteLast)/1000));moteLast=now;
  if(motion.matches||(progress<=0&&!motes.length)){mouthRects=null;return;}
  const colors=MOUTH_COLORS[glowTier()],burst=pack3d.flyStart?Math.min(1,(now-pack3d.flyStart)/420):0,eb=1-Math.pow(1-burst,3);
  const x0=px+pw*.04,x1=px+pw*Math.max(.1,progress*.97),y=py+ph*.135;
  if(progress>0){
    const shine=Math.min(1,progress*3)*(1-burst*.5),rays=11,span=x1-x0;
    for(let i=0;i<rays;i++){
      const f=(i+.5)/rays,bx=x0+span*f,color=colors[i%colors.length];
      const angle=-Math.PI/2+(f-.5)*(.55+eb*1.5)+Math.sin(now*.0014+i*2.1)*.07;
      const length=ph*(.3+.55*progress)*(1+.25*Math.sin(now*.003+i*1.7))+eb*innerHeight*.9;
      const dx=Math.cos(angle),dy=Math.sin(angle),near=span/rays*.6,far=near+length*(.07+eb*.05);
      const g=ctx.createLinearGradient(bx,y,bx+dx*length,y+dy*length);
      g.addColorStop(0,rgba(color,.62*shine));g.addColorStop(.35,rgba(color,.3*shine));g.addColorStop(1,rgba(color,0));
      ctx.fillStyle=g;ctx.beginPath();
      ctx.moveTo(bx+dy*near,y-dx*near);ctx.lineTo(bx+dx*length+dy*far,y+dy*length-dx*far);ctx.lineTo(bx+dx*length-dy*far,y+dy*length+dx*far);ctx.lineTo(bx-dy*near,y+dx*near);
      ctx.closePath();ctx.fill();
    }
    const cxm=(x0+x1)/2,glow=ctx.createRadialGradient(cxm,y,0,cxm,y,span*.7+20);
    glow.addColorStop(0,`rgba(255,255,255,${.9*shine})`);glow.addColorStop(.3,rgba(colors[0],.5*shine));glow.addColorStop(1,rgba(colors[0],0));
    ctx.fillStyle=glow;ctx.fillRect(x0-60,y-70,span+120,110);
    let spawn=dt*(30+90*progress)*(grip||opening?1:.4);
    if(pack3d.flyStart&&moteBurst!==pack3d.flyStart){moteBurst=pack3d.flyStart;spawn+=110;}
    for(let n=Math.floor(spawn)+(Math.random()<spawn%1?1:0);n>0;n--){
      const fast=!!pack3d.flyStart,a=-Math.PI/2+(Math.random()-.5)*(fast?2.2:1),v=(fast?260:70)+Math.random()*(fast?620:170);
      motes.push({x:x0+Math.random()*span,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,age:0,life:.5+Math.random()*.9,size:1.2+Math.random()*3.4,color:colors[Math.floor(Math.random()*colors.length)],star:Math.random()<.22});
    }
  }
  motes=motes.filter(m=>(m.age+=dt)<m.life);if(motes.length>(mobileRender?110:230))motes.splice(0,motes.length-(mobileRender?110:230));
  for(const m of motes){
    m.vx*=Math.exp(-1.6*dt);m.vy=m.vy*Math.exp(-1.6*dt)+60*dt;m.x+=m.vx*dt;m.y+=m.vy*dt;
    const t=m.age/m.life,alpha=t<.15?t/.15:1-(t-.15)/.85,r=m.size*(1.2-.5*t);
    ctx.globalAlpha=alpha;ctx.fillStyle=m.color;ctx.beginPath();
    if(m.star){const k=r*2.4;ctx.moveTo(m.x,m.y-k);ctx.quadraticCurveTo(m.x,m.y,m.x+k,m.y);ctx.quadraticCurveTo(m.x,m.y,m.x,m.y+k);ctx.quadraticCurveTo(m.x,m.y,m.x-k,m.y);ctx.quadraticCurveTo(m.x,m.y,m.x,m.y-k);}
    else ctx.arc(m.x,m.y,r,0,TAU);
    ctx.fill();
  }
  ctx.globalAlpha=1;
}
function packFrame(now){
  pack3d.raf=0;
  if(screen!=='home'||document.hidden)return;
  // while nobody touches the pack it only sways, so it is drawn at 30 frames a second to keep the phone cool
  const idle=progress<=0&&!grip&&!motes.length&&!stage.classList.contains('opening')&&!stage.classList.contains('swapping');
  if(!idle||!pack3d.active)pack3d.active=now;
  if(idle&&now-(pack3d.drawn??0)<40){pack3d.raf=requestAnimationFrame(packFrame);return;}
  pack3d.drawn=now;
  if(pack3d.ok&&!stage.classList.contains('swapping'))drawPack3d(now);
  if(progress>0||motes.length||pack3d.mouthDirty){drawMouthLight(now);pack3d.mouthDirty=progress>0||motes.length>0;}
  if(!motion.matches||progress>0||motes.length||pack3d.face>.01&&pack3d.face<.99)pack3d.raf=requestAnimationFrame(packFrame);
}
export function wakePack(){pack3d.active=performance.now();stage?.classList.remove('resting');if(!pack3d.raf)pack3d.raf=requestAnimationFrame(packFrame);}

// Flat pictures of a pack's front, for the tray and the market shelf.
export const packThumbs=new Map();
export function packThumb(key){
  if(!packThumbs.has(key)){const c=document.createElement('canvas');c.width=312;c.height=450;paintLabel(c,false,true,key);cachePut(packThumbs,key,c.toDataURL(),mobileRender?18:36);}
  return packThumbs.get(key);
}

/* Shared secondary WebGL context for tray/market thumbnails, 3D pack swap, and level chest flights. */
export const miniPack={items:new Set(),raf:0,W:300,H:400};
export const swap3d={busy:false,finish:null};
const overlayGl={tried:false,ok:false,canvas:null,gl:null,u:null,indexCount:0,texCache:new Map(),sizeDirty:true,frameBox:null};
const overlayBusy=()=>swap3d.busy||chestBusy||chestFx.flights.length>0;
function ensureOverlayGl(){
  if(overlayGl.ok&&overlayGl.gl&&!overlayGl.gl.isContextLost())return overlayGl;
  if(overlayGl.tried&&!overlayGl.ok)return null;
  overlayGl.tried=true;
  let canvas=overlayGl.canvas;
  if(!canvas){
    canvas=document.createElement('canvas');canvas.className='swap-layer';canvas.hidden=true;
    document.body.appendChild(canvas);
    overlayGl.canvas=canvas;
  }
  try{
    const ctx=createPackGl(canvas,{alpha:true,antialias:true,premultipliedAlpha:true});
    if(!ctx){overlayGl.ok=false;return null;}
    Object.assign(overlayGl,{ok:true,gl:ctx.gl,u:ctx.u,indexCount:ctx.indexCount,sizeDirty:true});
    if(!canvas._resizeBound&&typeof ResizeObserver==='function'){canvas._resizeBound=true;new ResizeObserver(()=>{overlayGl.sizeDirty=true;}).observe(canvas);}
    if(!canvas._recoverBound){
      canvas._recoverBound=true;
      canvas.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        overlayGl.ok=false;
        overlayGl.texCache.clear();
        swap3d.finish?.();
        cancelChestFlights();
      });
      canvas.addEventListener('webglcontextrestored',()=>{
        overlayGl.tried=false;overlayGl.ok=false;overlayGl.texCache.clear();
        if(ensureOverlayGl()){
          for(const item of miniPack.items)if(item.fallback||!item.drawnAt)item.drawnAt=0;
          kickMini();
        }
      });
    }
    return overlayGl;
  }catch{overlayGl.ok=false;return null;}
}
function overlayTexFor(L,key,hiRes=false){
  const cached=cacheGet(L.texCache,key);
  if(cached)return cached;
  const gl=L.gl;
  let sources=packLabels.get(key);
  if(!sources){
    if(hiRes)sources=packLabelPair(key);
    else{
      const sz=pack3d.sw?256:512;
      sources=[false,true].map(back=>{const c=document.createElement('canvas');c.width=c.height=sz;paintLabelSquare(c,back,key);return c;});
    }
  }
  const pair=[];
  try{
    sources.forEach((c,i)=>{
      const t=gl.createTexture();if(!t)throw new Error('Overlay texture unavailable');
      pair.push(t);gl.activeTexture(gl.TEXTURE0+i);uploadPackTexture(gl,t,c);
    });
  }catch(e){pair.forEach(t=>gl.deleteTexture(t));throw e;}
  return cachePut(L.texCache,key,pair,mobileRender?8:16,old=>old.forEach(t=>gl.deleteTexture(t)));
}
export function invalidateOverlayTextures(){
  packThumbs.clear();miniCache.clear();packLabels.clear();
  if(overlayGl.gl&&!overlayGl.gl.isContextLost()){
    for(const pair of overlayGl.texCache.values())for(const t of pair)overlayGl.gl.deleteTexture(t);
  }
  overlayGl.texCache.clear();
  for(const item of miniPack.items)item.drawnAt=0;
}
function syncOverlaySize(L,force=false){
  if(!force&&!L.sizeDirty&&L.frameBox&&L.canvas.width>=miniPack.W&&L.canvas.height>=miniPack.H)return;
  const c=L.canvas;
  const cr=c.hidden?null:c.getBoundingClientRect();
  const vw=document.documentElement.clientWidth||innerWidth;
  const vh=document.documentElement.clientHeight||innerHeight;
  const cw=cr&&cr.width>0?cr.width:Math.min(vw,760);
  const ch=cr&&cr.height>0?cr.height:vh;
  const cx=cr&&cr.width>0?cr.x:(vw-cw)/2;
  const cy=cr&&cr.width>0?cr.y:0;
  const dpr=Math.min(mobileRender?1.25:1.5,devicePixelRatio||1);
  const w=Math.max(miniPack.W,Math.round(cw*dpr)),h=Math.max(miniPack.H,Math.round(ch*dpr));
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  L.frameBox={x:cx,y:cy,w:cw,h:ch};
  L.sizeDirty=false;
}
export function acquireOverlayLayer(filter=''){
  const L=ensureOverlayGl();
  if(!L)return null;
  syncOverlaySize(L,true);
  L.canvas.style.filter=filter;
  return L;
}
export function clearOverlayLayer(L){
  if(L.sizeDirty||!L.frameBox)syncOverlaySize(L);
  const gl=L.gl;
  gl.viewport(0,0,gl.drawingBufferWidth||L.canvas.width,gl.drawingBufferHeight||L.canvas.height);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
}
export function drawOverlayPack(L,rect,aspect,pose,key,hiRes=true){
  const {gl,u,canvas}=L;
  const box=L.frameBox||{x:0,y:0,w:document.documentElement.clientWidth||innerWidth,h:document.documentElement.clientHeight||innerHeight};
  const bw=gl.drawingBufferWidth||canvas.width,bh=gl.drawingBufferHeight||canvas.height;
  const sx=bw/Math.max(1,box.w),sy=bh/Math.max(1,box.h);
  const [front,back]=overlayTexFor(L,key,hiRes);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back);
  const {yaw,pitch,roll}=pose,cy=Math.cos(yaw),sy2=Math.sin(yaw),cx=Math.cos(pitch),sx2=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.viewport(Math.round((rect.x-box.x)*sx),Math.round(bh-(rect.y+rect.h-box.y)*sy),Math.max(1,Math.round(rect.w*sx)),Math.max(1,Math.round(rect.h*sy)));
  gl.uniformMatrix3fv(u.uM,false,[cy*cz+sy2*sx2*sz,cx*sz,-sy2*cz+cy*sx2*sz,-cy*sz+sy2*sx2*cz,cx*cz,sy2*sz+cy*sx2*cz,sy2*cx,-sx2,cy*cx]);
  gl.uniform1f(u.uAspect,aspect);gl.uniform1f(u.uTear,0);gl.uniform1f(u.uKappa,.55);gl.uniform1f(u.uScale,pose.scale);gl.uniform1f(u.uTime,pose.time);
  gl.uniform3f(u.uGlow,0,0,0);gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.uniform1f(u.uSpin,packSpin(key));
  gl.drawElements(gl.TRIANGLES,L.indexCount,gl.UNSIGNED_SHORT,0);
}
export function prewarmMiniPack(canvas,allowWebgl=false){
  if(!canvas)return;
  const item=[...miniPack.items].find(m=>m.canvas===canvas);
  if(!item)return;
  const w=Math.round(canvas.clientWidth*2),h=Math.round(canvas.clientHeight*2);
  if(!w||!h||(item.drawnAt===w&&!item.fallback))return;
  const kept=cacheGet(miniCache,item.key+'|'+item.phase+'|'+w);
  if(kept){
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    item.ctx.clearRect(0,0,canvas.width,canvas.height);item.ctx.drawImage(kept,0,0);
    item.fallback=false;item.drawnAt=w;return;
  }
  if(allowWebgl){
    const L=ensureOverlayGl();
    if(L){drawMini(L,item,(item.phase*1.3+.6)*1000);item.fallback=false;item.drawnAt=w;return;}
  }
  const img=new Image(),key=item.key;
  item.fallback=true;item.drawnAt=0;
  img.onload=()=>{if(canvas.isConnected&&item.key===key&&key===canvas.dataset.mini&&item.fallback){if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}item.ctx.clearRect(0,0,canvas.width,canvas.height);item.ctx.drawImage(img,canvas.width*.10,canvas.height*.05,canvas.width*.8,canvas.height*.9);}};
  img.src=packThumb(key);
}
export function hideOverlayLayer(){
  if(overlayGl.canvas){overlayGl.canvas.hidden=true;overlayGl.canvas.style.filter='';}
  kickMini();
}
function drawMini(L,item,now){
  const {gl,u,canvas}=L,t=now/1000,ph=item.phase,still=motion.matches;
  canvas.hidden=true;
  if(canvas.width<miniPack.W||canvas.height<miniPack.H){canvas.width=miniPack.W;canvas.height=miniPack.H;L.sizeDirty=true;}
  const [front,back]=overlayTexFor(L,item.key,false);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,front);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,back);
  const lift=item.canvas.matches?.(':hover')?1:0;
  const yaw=still?0:.38*Math.sin(t*.8+ph),pitch=still?0:.08*Math.sin(t*.55+ph*1.7)-.05,roll=item.roll;
  const cy=Math.cos(yaw),sy=Math.sin(yaw),cx=Math.cos(pitch),sx=Math.sin(pitch),cz=Math.cos(roll),sz=Math.sin(roll);
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,miniPack.W,miniPack.H);
  gl.viewport(0,0,miniPack.W,miniPack.H);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix3fv(u.uM,false,[cy*cz+sy*sx*sz,cx*sz,-sy*cz+cy*sx*sz,-cy*sz+sy*sx*cz,cx*cz,sy*sz+cy*sx*cz,sy*cx,-sx,cy*cx]);
  gl.uniform1f(u.uAspect,miniPack.W/miniPack.H);gl.uniform1f(u.uTear,0);gl.uniform1f(u.uKappa,.55);gl.uniform1f(u.uScale,1.32+lift*.05);gl.uniform1f(u.uTime,t+ph*3);
  gl.uniform3f(u.uGlow,0,0,0);gl.uniform1f(u.uPass,0);gl.uniform1f(u.uFly,0);gl.uniform1f(u.uAlpha,1);
  gl.uniform1f(u.uSpin,packSpin(item.key));
  gl.drawElements(gl.TRIANGLES,L.indexCount,gl.UNSIGNED_SHORT,0);
  gl.disable(gl.SCISSOR_TEST);
  const c=item.canvas,ctx=item.ctx;
  if(c.width!==Math.round(c.clientWidth*2)){c.width=Math.round(c.clientWidth*2);c.height=Math.round(c.clientHeight*2);}
  ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(canvas,0,canvas.height-miniPack.H,miniPack.W,miniPack.H,0,0,c.width,c.height);
  // keep the finished picture, so the tray can be rebuilt without reading the GPU again
  const keep=document.createElement('canvas');keep.width=c.width;keep.height=c.height;keep.getContext('2d').drawImage(c,0,0);cachePut(miniCache,item.key+'|'+item.phase+'|'+c.width,keep,mobileRender?24:48);
}
// Small packs are rendered once each (a 3D render copied off the GPU every frame was what made phones hot);
// their gentle sway is a CSS animation on the finished picture. A pack is redrawn only when it first shows or changes size.
const miniSeen=new WeakMap(),miniWatch='IntersectionObserver' in window?new IntersectionObserver(entries=>{for(const e of entries)miniSeen.set(e.target,e.isIntersecting);kickMini();}):null;
export const miniCache=new Map();
// Let touch processing run before optional thumbnail work on mobile. This is independent of the chest lock.
let miniInputUntil=0,miniInputTimer=0;
if(mobileRender)for(const event of ['touchstart','touchend'])document.addEventListener(event,()=>{miniInputUntil=performance.now()+120;},{capture:true,passive:true});
export function kickMini(){if(!miniPack.raf&&miniPack.items.size&&!document.hidden)miniPack.raf=requestAnimationFrame(miniLoop);}
function miniLoop(now){
  miniPack.raf=0;let left=false,rendered=0,more=false;
  const start=performance.now(),budget=mobileRender?6:12;
  for(const item of [...miniPack.items]){
    if(!item.canvas.isConnected){miniPack.items.delete(item);miniWatch?.unobserve(item.canvas);continue;}
    const c=item.canvas;
    // Hidden views are not measured, painted, or used to invalidate a previously drawn canvas.
    if(c.closest('[hidden]'))continue;
    if(miniSeen.get(c)===false){left=true;continue;}
    const w=Math.round(c.clientWidth*2);
    if(item.drawnAt===w&&w)continue;
    if(c.offsetParent===null||!w){left=true;continue;}
    const kept=cacheGet(miniCache,item.key+'|'+item.phase+'|'+w);
    if(kept){if(c.width!==w){c.width=w;c.height=Math.round(c.clientHeight*2);}item.ctx.clearRect(0,0,c.width,c.height);item.ctx.drawImage(kept,0,0);item.fallback=false;}
    else if(performance.now()<miniInputUntil){clearTimeout(miniInputTimer);miniInputTimer=setTimeout(kickMini,Math.ceil(miniInputUntil-performance.now())+1);continue;}
    else if(overlayBusy()){continue;}
    else if(rendered>0&&performance.now()-start>=budget){more=true;continue;}
    else{
      rendered++;
      const L=ensureOverlayGl();
      if(L){drawMini(L,item,(item.phase*1.3+.6)*1000);item.fallback=false;}
      else{const img=new Image(),key=item.key,h=Math.round(c.clientHeight*2);item.fallback=true;img.onload=()=>{if(c.isConnected&&item.key===key&&key===c.dataset.mini&&item.fallback){if(c.width!==w){c.width=w;c.height=h;}item.ctx.clearRect(0,0,c.width,c.height);item.ctx.drawImage(img,c.width*.10,c.height*.05,c.width*.8,c.height*.9);}};img.src=packThumb(key);}
    }
    item.drawnAt=w;
  }
  if(more)kickMini();
  if(left&&!miniWatch&&!document.hidden){clearTimeout(miniPack.retry);miniPack.retry=setTimeout(kickMini,400);} // IntersectionObserver wakes visible items
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(overlayGl.canvas&&overlayGl.canvas.hidden){overlayGl.canvas.width=overlayGl.canvas.height=1;overlayGl.sizeDirty=true;}}else kickMini();});
addEventListener('resize',()=>{overlayGl.sizeDirty=true;kickMini();});
export function unmountMiniPack(canvas){
  if(!canvas)return;
  for(const item of miniPack.items)if(item.canvas===canvas){miniPack.items.delete(item);miniWatch?.unobserve(canvas);break;}
}
export function mountMiniPack(canvas,key,phase=0,roll=0){
  miniPack.items.add({canvas,ctx:canvas.getContext('2d'),key,phase,roll});miniWatch?.observe(canvas);
  canvas.classList.add('mini-sway');canvas.style.setProperty('--ph',(-phase*1.7%5).toFixed(2)+'s');
  if(!miniPack.raf)miniPack.raf=requestAnimationFrame(miniLoop);
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&miniPack.items.size&&!miniPack.raf)miniPack.raf=requestAnimationFrame(miniLoop);});

/* Pack swap: both packs stay real 3D the whole way on the shared overlay WebGL layer,
   starting from exactly the pose each had and ending on exactly the pose it will have. */
// Poses, matching drawPack3d (big) and drawMini (tray) exactly.
export const bigPose=t=>({yaw:.44*Math.sin(t*.85),pitch:.09*Math.sin(t*.6+1)-.05,roll:-.07,scale:1,time:t});
export const miniPose=(t,mini,lift)=>({yaw:.38*Math.sin(t*.8+mini.phase),pitch:.08*Math.sin(t*.55+mini.phase*1.7)-.05,roll:mini.roll,scale:1.32+lift*.05,time:t+mini.phase*3});

export function swapShadow(k){
  const a=SWAP_SHADOW_BIG,b=SWAP_SHADOW_TRAY,l=i=>a[i]+(b[i]-a[i])*k,rgb=a[4].split(',').map((v,i)=>Math.round(+v+(+b[4].split(',')[i]-v)*k));
  return `drop-shadow(0 ${l(1).toFixed(1)}px ${l(2).toFixed(1)}px rgba(${rgb},${l(3).toFixed(3)}))`;
}
/* outKey leaves the big spot for trayCanvas; inKey leaves trayRect for the big spot. bigCanvas is #pack3d. */
export function runPackSwap({outKey,inKey,bigCanvas,trayCanvas,trayRect,fromMini,toMini,onStart,onEnd}){
  if(chestBusy||chestFx.flights.length)return false;
  const L=acquireOverlayLayer();if(!L)return false;
  swap3d.busy=true;
  const finish=()=>{if(!swap3d.busy)return;swap3d.busy=false;swap3d.finish=null;onEnd();hideOverlayLayer();};
  swap3d.finish=finish;
  try{overlayTexFor(L,outKey,true);overlayTexFor(L,inKey,true);}catch(e){finish();return false;}
  const start=performance.now(),total=swap3d.total||760;
  const ease=x=>x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
  const box=r=>({x:r.x,y:r.y,w:r.width,h:r.height});
  const lerpRect=(a,b,e,side)=>{const x=a.x+(b.x-a.x)*e,y=a.y+(b.y-a.y)*e,w=a.w+(b.w-a.w)*e,h=a.h+(b.h-a.h)*e,arc=Math.sin(Math.PI*e)*side;return {x:x+arc,y,w,h};};
  const lerpPose=(a,b,e,turn)=>({yaw:a.yaw+(b.yaw-a.yaw)*e+turn*Math.PI*2*e,pitch:a.pitch+(b.pitch-a.pitch)*e,roll:a.roll+(b.roll-a.roll)*e,scale:a.scale+(b.scale-a.scale)*e,time:a.time+(b.time-a.time)*e});
  let started=false;
  const frame=now=>{
    if(swap3d.finish!==finish)return;
    if(screen!=='home'||document.hidden||L.gl.isContextLost()){finish();return;}
    try{
    const T=swap3d.forceT??Math.min(1,(performance.now()-start)/total),e=ease(T),t=now/1000;
    const big=box(bigCanvas.getBoundingClientRect()),bigAspect=big.w/big.h,trayBox=box(trayCanvas.getBoundingClientRect()),lift=trayCanvas.matches(':hover')?1:0;
    const side=Math.min(90,innerWidth*.18);
    clearOverlayLayer(L);
    // outgoing: big -> tray
    drawOverlayPack(L,lerpRect(big,trayBox,e,-side),bigAspect+(.75-bigAspect)*e,lerpPose(bigPose(t),miniPose(t,toMini,lift),e,-1),outKey,true);
    // incoming: tray slot -> big
    drawOverlayPack(L,lerpRect(box(trayRect),big,e,side),.75+(bigAspect-.75)*e,lerpPose(miniPose(t,fromMini,0),bigPose(t),e,1),inKey,true);
    L.canvas.style.filter=swapShadow(1-e);
    if(!started){started=true;L.canvas.hidden=false;onStart();}
    if(T<1){requestAnimationFrame(frame);return;}
    // the real packs take over on this same frame
    finish();
    }catch(e){console.warn('Pack swap interrupted',e);finish();}
  };
  requestAnimationFrame(frame);
  return true;
}
