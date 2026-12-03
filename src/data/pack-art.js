// 3D foil pack artwork palettes, emblems, nation icons, and WebGL GLSL shaders.

export const EARTH_LAND=[
 [[-168,66],[-156,71],[-140,70],[-125,70],[-110,68],[-95,72],[-82,73],[-78,68],[-64,60],[-55,52],[-66,45],[-70,42],[-75,36],[-81,31],[-80,25],[-84,30],[-90,29],[-97,26],[-97,20],[-91,18],[-87,21],[-87,15],[-83,10],[-78,8],[-80,7],[-86,11],[-92,14],[-97,16],[-105,20],[-110,24],[-112,30],[-117,33],[-123,38],[-124,46],[-130,55],[-140,60],[-152,59],[-162,55],[-165,62]],
 [[-55,60],[-44,60],[-22,70],[-20,78],[-35,83],[-58,82],[-70,77],[-55,70]],
 [[-78,8],[-72,12],[-62,10],[-52,5],[-50,0],[-35,-6],[-38,-14],[-41,-22],[-48,-27],[-54,-34],[-58,-38],[-65,-42],[-68,-52],[-72,-53],[-75,-46],[-72,-36],[-71,-20],[-76,-14],[-81,-5],[-80,1]],
 [[-17,21],[-10,30],[-6,35],[10,37],[20,32],[32,31],[35,28],[38,18],[43,12],[51,12],[48,4],[40,-3],[40,-15],[35,-22],[32,-28],[27,-34],[19,-35],[15,-28],[12,-17],[13,-8],[9,0],[9,4],[-4,5],[-10,5],[-16,12]],
 [[-9,37],[-9,43],[-1,44],[-4,48],[2,51],[8,54],[8,57],[12,56],[5,60],[8,63],[15,69],[28,71],[40,67],[45,68],[60,69],[70,73],[90,76],[105,78],[115,74],[140,73],[160,70],[180,69],[180,65],[172,61],[162,58],[156,51],[142,54],[140,48],[132,43],[128,36],[126,34],[122,31],[121,25],[115,22],[108,21],[109,12],[105,9],[102,13],[99,8],[103,2],[101,6],[98,10],[97,17],[92,22],[87,21],[80,15],[78,8],[73,16],[72,21],[66,25],[57,25],[52,28],[48,30],[56,26],[59,22],[52,17],[45,13],[43,17],[39,22],[35,28],[34,31],[36,36],[30,37],[27,37],[23,36],[22,40],[19,42],[14,45],[18,40],[16,38],[12,42],[8,44],[3,43],[0,39],[-5,36]],
 [[114,-22],[122,-17],[130,-12],[136,-12],[137,-16],[142,-11],[146,-19],[153,-26],[151,-34],[146,-39],[140,-38],[135,-35],[129,-32],[123,-34],[115,-34]],
 [[-5,50],[1,51],[0,54],[-2,57],[-5,58],[-6,55],[-3,53],[-5,52]],[[-10,52],[-6,52],[-6,55],[-10,54]],[[-24,65],[-14,66],[-14,64],[-22,63]],
 [[130,32],[135,34],[140,36],[142,40],[141,43],[145,44],[143,42],[140,40],[138,36],[133,34]],[[44,-16],[50,-15],[47,-25],[44,-23]],
 [[109,1],[117,7],[118,1],[114,-4],[110,-2]],[[95,5],[104,-3],[106,-6],[100,-1]],[[106,-7],[114,-7],[114,-8],[106,-8]],[[131,-1],[141,-3],[150,-6],[146,-9],[138,-8],[132,-4]],
 [[173,-35],[178,-38],[175,-41],[171,-44],[167,-46],[170,-42],[173,-40]],[[120,18],[124,14],[126,8],[122,7],[120,14]],[[80,9],[82,7],[81,6],[80,7]],[[-84,22],[-75,20],[-78,22]],[[-74,19],[-68,18],[-71,20]],
];

export const PACK_SKIES={
  base:[['#2a2f74','#1a1c52','#0e1136'],['#7b52d6','#2f7fc0','#c25aa6','#3a4fd0','#5ad0d0']],
  africa:[['#5a2e3a','#3a1d2c','#1c0f1c'],['#e07a3a','#c2462e','#f0b04a','#8a3a6a','#f6d08a']],
  asia:[['#4a1f3c','#2c1430','#140b1e'],['#d6405a','#2fa58a','#f08aa6','#6a3aa6','#7ad6b8']],
  europe:[['#1f3f66','#142a4a','#0a1530'],['#3a8ad6','#6a5ad6','#7ad0e6','#2f5fb0','#c0d8ff']],
  americas:[['#1f4a46','#12302e','#081a1c'],['#2fc28a','#7a4ad6','#e6c04a','#2f7fa6','#8af0c0']],
  oceania:[['#0f4a5e','#0a3044','#051a28'],['#2fd6d0','#3a7ae6','#8af0e6','#1f9ab0','#d6fff8']],
  rare:[['#3a2458','#24163e','#120b22'],['#f0b43a','#b45ae6','#ffd97a','#7a3ac2','#ffe9b0']],
  gold:[['#8a5a14','#5e3a0c','#2e1c06'],['#ffd060','#f0a020','#fff0b0','#c87a18','#ffe9a0']],
  namesake:[['#5e2a3c','#42182a','#220a14'],['#ff9ab0','#ffc890','#ffe8ec','#c84a70','#ffd0d8']],
  past:[['#1c4a5e','#123244','#081a26'],['#7ae0e8','#b0a0ff','#e0fbff','#4a8ac8','#c8f4ff']],
};

export const PACK_CHIPS={N:['#d9d1c1','#f3ede1','#5a5046'],R:['#1d4590','#4a86e6','#eef6ff'],SR:['#4f2796','#9c6cf0','#f8efff'],SSR:['#a86c0d','#f6d470','#3a2500'],UR:['#ff3d7f','#f5c400','#ffffff']};

export const SYMBOL_PACKS=new Set(['past','namesake']);

export const PACK_ART={ // ground, emblem, ink, accent, shape
  cn:['#c4161c','#ffd84a','#b0121a','#ffd84a','disc'],jp:['#f3efe6','#d7263d','#ffffff','#d7263d','disc'],kr:['#f3efe6','#1f4fa3','#ffffff','#d7263d','disc'],
  in:['#f08a24','#ffffff','#138808','#1c3f94','disc'],pk:['#0b5d3b','#ffffff','#0b5d3b','#ffffff','diamond'],vn:['#d62a1e','#ffde3a','#c41f14','#ffde3a','diamond'],
  th:['#2d3a8c','#ffffff','#c8102e','#c8102e','band'],ph:['#1846a8','#ffd23f','#c8102e','#ffffff','disc'],id:['#d6202a','#ffffff','#d6202a','#ffffff','band'],
  tr:['#d81f2a','#ffffff','#d81f2a','#ffffff','disc'],ir:['#1f8a4c','#ffffff','#c8102e','#c8102e','band'],ar:['#0f6b4a','#f3ecd8','#0f6b4a','#1a1a1a','diamond'],
  eg:['#1c5fa8','#f0c860','#f0c860','#ffe9a0','disc'],ng:['#118a4e','#ffffff','#118a4e','#ffffff','band'],et:['#1c8a3c','#ffd23f','#d62a1e','#d62a1e','disc'],
  ke:['#1c6b3a','#c8102e','#ffffff','#1a1a1a','band'],gb:['#1c2f6e','#ffffff','#c8102e','#c8102e','diamond'],fr:['#1f3fa0','#ffffff','#e1343f','#e1343f','band'],
  de:['#1a1a1a','#ffce00','#1a1a1a','#c8102e','band'],it:['#128c4a','#ffffff','#cf2a36','#cf2a36','disc'],es:['#c8102e','#ffc400','#8a1020','#ffc400','band'],
  gr:['#1464b4','#ffffff','#1464b4','#ffffff','diamond'],ru:['#f1f1f1','#1c4fb0','#ffffff','#d62a1e','band'],us:['#1c2f6e','#ffffff','#c8102e','#c8102e','disc'],
  mx:['#e9d29c','#1c8a3c','#1c8a3c','#c8102e','diamond'],br:['#159a48','#ffd400','#1c3f94','#1c3f94','diamond'],pe:['#d62a1e','#ffffff','#d62a1e','#ffffff','disc'],
  au:['#14285a','#ffffff','#14285a','#c8102e','diamond'],
  kid:['#ffb53a','#ffffff','','#ff5f7a',''],youth:['#2f9bff','#ffffff','','#ffe066',''],elder:['#6b5a4a','#f3e6c8','','#c9a24a',''],women:['#e0558a','#ffffff','','#ffd0e0',''],men:['#2f6fd0','#ffffff','','#bfe0ff',''],
  genius:['#3a2a7a','#ffe066','','#c9c2e8',''],beauty:['#b03a6a','#ffe9f0','','#f6c84e',''],lucky:['#1c8a4c','#b9f27a','','#ffe066',''],strong:['#7a2a1a','#f0d9c0','','#c9a24a',''],happy:['#ff8a3a','#ffe066','','#7a3a08',''],warrior:['#3a3f4a','#e3e8f0','','#c8102e',''],
  africa:['#b5541e','#2a1408','#f6c56a','#f6c56a','disc'],asia:['#8c1f4a','#ffd0dc','#8c1f4a','#2fa58a','disc'],europe:['#234f8a','#e8f0ff','#234f8a','#f0c860','disc'],
  americas:['#1f6f8a','#ffd23f','#167a5c','#9bd45a','disc'],oceania:['#0e7f9a','#ffe9b0','#0e6a86','#bff6ff','disc'],
};

export const ERA_ART={ancient:['#6a4124','#2b170c','#f0c987'],antiquity:['#147078','#082e34','#f4ead0'],medieval:['#6e1d3a','#2a0a18','#efd2a6'],earlymodern:['#27497a','#0c1c36','#f3e3bd'],modern:['#1d4a5c','#08202a','#8fecf6']};

export const FOILS={
  blue:[['#bfe0ff','#5b93f0','#1f4db8','#7fb4ff','#cfe8ff','#3f73d8'],'#0f2a6e'],
  purple:[['#e2c8ff','#9a63ee','#4a1ba6','#b488fa','#ecd8ff','#7038d0'],'#2a0d5e'],
  gold:[['#ffe9a0','#eab53a','#a66a08','#f2cc5e','#ffefb8','#c98a18'],'#4a2c05'],
};

export const JEWEL_PACKS=new Set(['superRare','mega','gold']);

export const NATION_ICONS={
  kid(x,c,a,T){x.fillRect(-1.3,0,2.6,30);for(let i=0;i<4;i++){x.save();x.rotate(i*Math.PI/2);x.fillStyle=i%2?a:c;T.poly([[0,0],[0,-24],[15,-13]]);x.restore();}x.fillStyle=a;T.dot(0,0,3);},
  youth(x,c,a,T){T.poly([[-28,0],[29,-20],[4,26],[-2,8]]);x.fillStyle='rgba(0,0,0,.22)';T.poly([[29,-20],[4,26],[-2,8]]);x.strokeStyle=a;x.lineWidth=1.4;x.lineCap='round';x.setLineDash([3,4]);x.beginPath();x.moveTo(-30,24);x.quadraticCurveTo(-22,12,-10,14);x.stroke();x.setLineDash([]);},
  elder(x,c,a,T){x.beginPath();x.ellipse(-2,8,19,14,0,0,TAU);x.fill();T.poly([[14,2],[30,-8],[29,-2],[16,12]]);x.beginPath();x.ellipse(-2,-7,9,3,0,0,TAU);x.fill();T.dot(-2,-11,2.6);x.strokeStyle=c;x.lineWidth=3;x.beginPath();x.arc(-22,7,8,.7,TAU-.9);x.stroke();x.fillStyle=a;x.fillRect(-17,3,30,2.4);x.strokeStyle=a;x.lineWidth=1.6;x.lineCap='round';for(const k of [-8,3]){x.beginPath();x.moveTo(k,-18);x.bezierCurveTo(k+5,-23,k-5,-27,k,-32);x.stroke();}},
  women(x,c,a,T){x.strokeStyle=c;x.lineWidth=6;x.lineCap='round';x.beginPath();x.arc(0,-10,14,0,TAU);x.stroke();x.beginPath();x.moveTo(0,4);x.lineTo(0,29);x.moveTo(-11,17);x.lineTo(11,17);x.stroke();},
  men(x,c,a,T){x.strokeStyle=c;x.lineWidth=6;x.lineCap='round';x.lineJoin='round';x.beginPath();x.arc(-6,8,14,0,TAU);x.stroke();x.beginPath();x.moveTo(4,-2);x.lineTo(23,-21);x.moveTo(9,-22);x.lineTo(23.5,-21.5);x.lineTo(23,-7);x.stroke();},
  genius(x,c,a,T){for(let i=0;i<7;i++){const q=Math.PI+i*Math.PI/6;x.strokeStyle=c;x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(Math.cos(q)*23,-8+Math.sin(q)*23);x.lineTo(Math.cos(q)*29,-8+Math.sin(q)*29);x.stroke();}T.dot(0,-8,16);T.poly([[-9,4],[9,4],[7,12],[-7,12]]);x.fillStyle=a;x.fillRect(-7,13,14,4);x.fillRect(-5,18.500,10,3.500);T.dot(0,24,3);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=1.5;x.beginPath();x.moveTo(-5,2);x.lineTo(-3,-8);x.lineTo(0,-3);x.lineTo(3,-8);x.lineTo(5,2);x.stroke();},
  beauty(x,c,a,T){x.fillStyle=a;x.beginPath();x.roundRect(-3.500,6,7,24,3.500);x.fill();x.beginPath();x.ellipse(0,-9,17,20,0,0,TAU);x.fill();x.fillStyle=c;x.beginPath();x.ellipse(0,-9,13,16,0,0,TAU);x.fill();x.strokeStyle='rgba(255,255,255,.9)';x.lineWidth=2;x.lineCap='round';x.beginPath();x.moveTo(-7,-14);x.lineTo(-1,-20);x.moveTo(-6,-6);x.lineTo(3,-15);x.stroke();},
  lucky(x,c,a,T){x.strokeStyle=c;x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(0,4);x.quadraticCurveTo(4,20,-6,30);x.stroke();for(let i=0;i<4;i++){x.save();x.translate(0,-4);x.rotate(i*Math.PI/2+Math.PI/4);x.fillStyle=c;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-16,-6,-12,-24,0,-15);x.bezierCurveTo(12,-24,16,-6,0,0);x.fill();x.restore();}x.fillStyle=a;T.dot(0,-4,2.6);},
  strong(x,c,a,T){x.fillRect(-18,-2.800,36,5.600);for(const s of [-1,1]){x.fillStyle=c;x.beginPath();x.roundRect(s<0?-29:21,-15,8,30,2.500);x.fill();x.fillStyle=a;x.beginPath();x.roundRect(s<0?-21:16,-10.500,5,21,2);x.fill();}},
  happy(x,c,a,T){T.dot(0,0,25);x.fillStyle=a;T.dot(-9,-6,3.200);T.dot(9,-6,3.200);x.strokeStyle=a;x.lineWidth=3.200;x.lineCap='round';x.beginPath();x.arc(0,1,14,.25,Math.PI-.25);x.stroke();},
  warrior(x,c,a,T){for(const s of [-1,1]){x.save();x.rotate(s*.72);x.fillStyle=c;T.poly([[-3,-26],[0,-33],[3,-26],[3,10],[-3,10]]);x.fillStyle=a;x.fillRect(-10,10,20,3.600);x.fillStyle=c;x.fillRect(-2.200,13.600,4.400,10);T.dot(0,25.500,3);x.restore();}},
  cn(x,c,a,T){for(let i=0;i<3;i++){const w=22+i*13,y=-19+i*11;T.poly([[-w/2-4,y+5],[-w/2+3,y],[w/2-3,y],[w/2+4,y+5]]);x.fillRect(-w/2+2,y+5,w-4,6);}T.dot(0,-22,2.6);x.fillRect(-27,16,54,4);x.fillRect(-31,21,62,4);x.fillStyle=a;x.fillRect(-3,7,6,9);},
  jp(x,c,a,T){T.dot(0,-7,20);x.fillStyle='#1a1a1a';T.poly([[-29,-8],[29,-8],[25,-2],[-25,-2]]);x.fillRect(-21,3,42,4);x.fillRect(-17,-2,5,30);x.fillRect(12,-2,5,30);},
  kr(x,c,a,T){x.rotate(-.55);T.dot(0,0,23);x.fillStyle=a;x.beginPath();x.arc(0,0,23,Math.PI,TAU);x.arc(11.5,0,11.5,0,Math.PI);x.arc(-11.5,0,11.5,0,Math.PI,true);x.fill();},
  in(x,c,a,T){x.fillRect(-28,-12,4,30);x.fillRect(24,-12,4,30);T.dot(-26,-13,3);T.dot(26,-13,3);x.fillRect(-17,-3,34,21);T.dot(0,-8,11);T.dot(-12,-5,4.5);T.dot(12,-5,4.5);x.fillRect(-.8,-27,1.6,9);x.fillRect(-31,18,62,4);x.fillStyle=a;x.beginPath();x.moveTo(-5,18);x.lineTo(-5,8);x.quadraticCurveTo(0,0,5,8);x.lineTo(5,18);x.fill();},
  pk(x,c,a,T){T.crescent(-3,0,22,9,-4,18);T.star(11,-4,8);},
  vn(x,c,a,T){x.beginPath();x.moveTo(0,-18);x.lineTo(30,10);x.quadraticCurveTo(0,20,-30,10);x.closePath();x.fill();x.strokeStyle='rgba(0,0,0,.28)';x.lineWidth=.8;for(const k of [-.6,-.2,.2,.6]){x.beginPath();x.moveTo(0,-18);x.lineTo(k*30,13.5-Math.abs(k)*4);x.stroke();}x.strokeStyle=c;x.lineWidth=1.6;x.beginPath();x.moveTo(-14,14);x.quadraticCurveTo(0,34,14,14);x.stroke();},
  th(x,c,a,T){x.fillRect(-25,19,50,5);x.fillRect(-20,13,40,6);x.beginPath();x.moveTo(-15,13);x.quadraticCurveTo(-15,-6,-4,-8);x.lineTo(4,-8);x.quadraticCurveTo(15,-6,15,13);x.fill();T.poly([[-3.5,-8],[0,-32],[3.5,-8]]);x.fillStyle=a;x.fillRect(-15,8,30,2);x.fillRect(-5,-12,10,2);},
  ph(x,c,a,T){T.dot(0,0,11);for(let i=0;i<8;i++){x.save();x.rotate(i*Math.PI/4);T.poly([[-4,-14],[0,-28],[4,-14]]);x.restore();}},
  id(x,c,a,T){for(let i=0;i<4;i++)x.fillRect(-29+i*6.5,16-i*8,58-i*13,7);x.beginPath();x.moveTo(-7,-8);x.quadraticCurveTo(-7,-20,0,-22);x.quadraticCurveTo(7,-20,7,-8);x.fill();x.fillRect(-1,-30,2,9);},
  tr(x,c,a,T){x.beginPath();x.moveTo(-6,14);x.bezierCurveTo(-30,-2,-22,-30,0,-30);x.bezierCurveTo(22,-30,30,-2,6,14);x.closePath();x.fill();x.fillStyle=a;x.beginPath();x.moveTo(-3,13);x.bezierCurveTo(-13,-2,-10,-28,0,-30);x.bezierCurveTo(10,-28,13,-2,3,13);x.closePath();x.globalAlpha=.35;x.fill();x.globalAlpha=1;x.fillStyle=c;x.fillRect(-5,20,10,8);x.strokeStyle=c;x.lineWidth=.9;x.beginPath();x.moveTo(-6,14);x.lineTo(-5,20);x.moveTo(6,14);x.lineTo(5,20);x.stroke();},
  ir(x,c,a,T){x.beginPath();x.moveTo(-12,-26);x.lineTo(12,-26);x.quadraticCurveTo(14,6,28,26);x.lineTo(-28,26);x.quadraticCurveTo(-14,6,-12,-26);x.moveTo(-9,26);x.lineTo(-9,6);x.quadraticCurveTo(-9,-8,0,-14);x.quadraticCurveTo(9,-8,9,6);x.lineTo(9,26);x.closePath();x.fill('evenodd');x.fillStyle=a;x.fillRect(-12,-22,24,2.5);},
  ar(x,c,a,T){x.beginPath();x.ellipse(-2,8,18,9,0,0,TAU);x.fill();T.poly([[12,3],[31,-9],[30,-3],[15,13]]);T.poly([[-9,0],[-2,-11],[5,0]]);T.dot(-2,-12,2.2);T.poly([[-10,16],[6,16],[10,22],[-14,22]]);x.strokeStyle=c;x.lineWidth=2.4;x.beginPath();x.arc(-22,6,7,.6,TAU-.9);x.stroke();x.strokeStyle=a;x.lineWidth=1.2;x.beginPath();x.moveTo(30,-12);x.bezierCurveTo(36,-20,22,-22,28,-30);x.stroke();},
  eg(x,c,a,T){x.fillStyle=a;T.dot(19,-19,6.5);x.fillStyle=c;T.poly([[-6,-22],[25,20],[-31,20]]);T.poly([[16,-2],[31,20],[1,20]]);x.fillStyle='rgba(0,0,0,.25)';T.poly([[-6,-22],[25,20],[4,20]]);T.poly([[16,-2],[31,20],[21,20]]);},
  ng(x,c,a,T){T.poly([[-17,-15],[17,-15],[6,6],[11,26],[-11,26],[-6,6]]);x.fillStyle=a;x.beginPath();x.ellipse(0,-15,17,5.5,0,0,TAU);x.fill();x.strokeStyle='rgba(0,0,0,.4)';x.lineWidth=1;x.beginPath();for(let i=0;i<5;i++){x.moveTo(-15+i*7.5,-11);x.lineTo(-5+i*2.5,6);x.lineTo(-11+i*7.5,-11);}x.stroke();x.fillStyle='rgba(0,0,0,.4)';x.fillRect(-7,4.5,14,2.4);},
  et(x,c,a,T){x.beginPath();x.moveTo(-17,-4);x.lineTo(17,-4);x.quadraticCurveTo(17,20,0,20);x.quadraticCurveTo(-17,20,-17,-4);x.fill();x.beginPath();x.ellipse(0,24,23,3,0,0,TAU);x.fill();x.strokeStyle=c;x.lineWidth=3;x.beginPath();x.arc(19,5,6.5,-1.2,1.4);x.stroke();x.strokeStyle=a;x.lineWidth=2;x.lineCap='round';for(const k of [-7,2,11]){x.beginPath();x.moveTo(k-2,-10);x.bezierCurveTo(k+4,-16,k-6,-20,k,-28);x.stroke();}},
  ke(x,c,a,T){x.strokeStyle='#f3efe6';x.lineWidth=2.2;x.lineCap='round';for(const s of [-1,1]){x.beginPath();x.moveTo(-26*s,26);x.lineTo(24*s,-24);x.stroke();x.fillStyle='#f3efe6';T.poly([[24*s,-24],[29*s,-31],[20*s,-27]]);T.poly([[24*s,-24],[29*s,-31],[27*s,-20]]);}x.fillStyle=c;x.beginPath();x.moveTo(0,-28);x.quadraticCurveTo(19,-8,0,28);x.quadraticCurveTo(-19,-8,0,-28);x.moveTo(0,-28);x.bezierCurveTo(20,-14,20,14,0,28);x.bezierCurveTo(-20,14,-20,-14,0,-28);x.fill();x.fillStyle='#f3efe6';x.beginPath();x.ellipse(0,0,3.6,13,0,0,TAU);x.fill();x.fillStyle=a;T.dot(0,-19,2.4);T.dot(0,19,2.4);},
  gb(x,c,a,T){x.fillRect(-8,-10,16,36);x.fillRect(-10.5,-24,21,15);T.poly([[-10,-24],[10,-24],[1.2,-38],[-1.2,-38]]);x.fillRect(-13,26,26,3.5);x.fillStyle=a;T.dot(0,-16.5,5.6);x.fillStyle=c;T.dot(0,-16.5,4);x.strokeStyle=a;x.lineWidth=1;x.beginPath();x.moveTo(0,-16.5);x.lineTo(0,-19.5);x.moveTo(0,-16.5);x.lineTo(2.4,-15.6);x.stroke();x.fillStyle='rgba(0,0,0,.3)';for(let i=0;i<4;i++)x.fillRect(-5.5+i*3,-4,1.4,26);},
  fr(x,c,a,T){x.beginPath();x.moveTo(-1.8,-32);x.lineTo(1.8,-32);x.quadraticCurveTo(4,2,20,28);x.lineTo(11,28);x.quadraticCurveTo(0,6,-11,28);x.lineTo(-20,28);x.quadraticCurveTo(-4,2,-1.8,-32);x.fill();x.fillRect(-7,-9,14,2.6);x.fillRect(-11.5,7,23,3.2);x.fillRect(-.6,-38,1.2,7);},
  de(x,c,a,T){x.fillRect(-29,-12,58,7);x.fillRect(-25,-16,50,4);x.fillRect(-7,-25,14,9);T.poly([[-4,-25],[0,-31],[4,-25]]);for(let i=0;i<6;i++)x.fillRect(-27+i*9.9,-5,4.5,25);x.fillRect(-31,20,62,4.5);},
  it(x,c,a,T){x.rotate(.1);x.fillRect(-10,-20,20,44);x.fillRect(-8,-28,16,8);x.fillStyle='rgba(0,0,0,.3)';for(let j=0;j<6;j++)for(let i=0;i<4;i++){x.beginPath();x.moveTo(-8.4+i*4.4,-13+j*7+4.6);x.lineTo(-8.4+i*4.4,-13+j*7+1.6);x.arc(-7+i*4.4,-13+j*7+1.6,1.4,Math.PI,0);x.lineTo(-5.6+i*4.4,-13+j*7+4.6);x.fill();}x.rotate(-.1);x.fillStyle=a;x.fillRect(-28,24,56,3);},
  es(x,c,a,T){x.rotate(.62);T.dot(0,13,13);T.dot(0,-2,9.5);x.fillRect(-2.4,-30,4.8,24);x.fillRect(-4,-37,8,8);x.fillStyle='rgba(0,0,0,.45)';T.dot(0,5,4);x.fillRect(-5,17,10,2.2);x.strokeStyle='rgba(0,0,0,.35)';x.lineWidth=.5;for(const k of [-1.2,0,1.2]){x.beginPath();x.moveTo(k,-30);x.lineTo(k,18);x.stroke();}},
  gr(x,c,a,T){x.strokeStyle=c;x.lineWidth=2.6;for(const s of [-1,1]){x.beginPath();x.moveTo(4*s,-21);x.quadraticCurveTo(17*s,-22,11*s,-6);x.stroke();}x.beginPath();x.moveTo(-6,-27);x.lineTo(6,-27);x.lineTo(4.5,-17);x.bezierCurveTo(19,-10,16,14,4,22);x.lineTo(7,28);x.lineTo(-7,28);x.lineTo(-4,22);x.bezierCurveTo(-16,14,-19,-10,-4.5,-17);x.closePath();x.fill();x.fillStyle=a;x.globalAlpha=.55;x.fillRect(-13,-3,26,2);x.fillRect(-13,3,26,2);x.globalAlpha=1;},
  ru(x,c,a,T){x.fillRect(-5.5,-6,11,30);x.fillRect(-20,4,8,20);x.fillRect(12,4,8,20);x.fillRect(-27,24,54,4);T.onion(0,-10,8.5);x.fillRect(-.7,-34,1.4,7);x.fillStyle=a;T.onion(-16,1,6);T.onion(16,1,6);},
  us(x,c,a,T){T.poly([[-4,6],[4,6],[2.6,30],[-2.6,30]]);T.poly([[-13,-3],[13,-3],[7,7],[-7,7]]);x.fillRect(-14,-6,28,3.4);x.fillStyle=a;x.beginPath();x.moveTo(0,-34);x.bezierCurveTo(4,-24,13,-20,9,-9);x.bezierCurveTo(8,-6,-8,-6,-9,-9);x.bezierCurveTo(-12,-17,-4,-18,-4,-25);x.bezierCurveTo(-2,-23,-1,-28,0,-34);x.fill();},
  mx(x,c,a,T){x.beginPath();x.roundRect(-5.5,-28,11,54,5.5);x.fill();x.strokeStyle=c;x.lineWidth=8;x.lineCap='round';x.lineJoin='round';x.beginPath();x.moveTo(-5,8);x.lineTo(-18,8);x.lineTo(-18,-8);x.moveTo(5,0);x.lineTo(18,0);x.lineTo(18,-17);x.stroke();x.fillStyle=a;T.dot(0,-29,3);T.dot(18,-21,2.4);x.fillStyle='rgba(0,0,0,.3)';x.beginPath();x.ellipse(0,27,24,2.6,0,0,TAU);x.fill();},
  br(x,c,a,T){x.fillStyle=a;x.beginPath();x.moveTo(-31,30);x.quadraticCurveTo(0,6,31,30);x.fill();x.fillStyle=c;T.dot(0,-24,4.2);x.fillRect(-29,-17,58,5.6);T.poly([[-6,-17],[6,-17],[8.5,19],[-8.5,19]]);},
  pe(x,c,a,T){x.beginPath();x.roundRect(-18,0,28,13,5);x.fill();x.fillRect(-16,10,4,17);x.fillRect(-9,10,3.6,16);x.fillRect(0,10,3.6,16);x.fillRect(5.5,10,4,17);x.beginPath();x.roundRect(4,-22,7.5,28,3);x.fill();x.beginPath();x.roundRect(4,-28,15,8,3.4);x.fill();T.poly([[5,-27],[6.5,-35],[9.5,-27]]);T.dot(-18.5,3,3);x.fillStyle=a;x.fillRect(-12,0,15,7.5);x.fillStyle='rgba(0,0,0,.4)';T.dot(14.5,-25,1);},
  au(x,c,a,T){const sail=(px,h)=>{x.beginPath();x.moveTo(px,18);x.quadraticCurveTo(px-3,18-h*.95,px+h*.6,18-h);x.quadraticCurveTo(px+h*.42,18-h*.35,px+h*.8,18);x.closePath();x.fill();};sail(-30,22);sail(-17,34);sail(2,25);sail(14,15);x.fillRect(-31,18,62,4);x.strokeStyle=a;x.lineWidth=1.5;x.lineCap='round';x.beginPath();for(let i=0;i<4;i++){x.moveTo(-28+i*15,28);x.quadraticCurveTo(-24+i*15,24.5,-20+i*15,28);}x.stroke();},
  africa(x,c,a,T){x.fillStyle=a;T.dot(13,-13,11);x.fillStyle=c;T.poly([[-2.5,26],[2.5,26],[3.5,-2],[-3.5,-2]]);x.strokeStyle=c;x.lineWidth=2.4;x.lineCap='round';x.beginPath();x.moveTo(0,6);x.lineTo(-14,-8);x.moveTo(0,4);x.lineTo(14,-6);x.stroke();x.beginPath();x.ellipse(0,-9,28,7,0,0,TAU);x.fill();x.beginPath();x.ellipse(-9,-15,13,5,0,0,TAU);x.fill();x.fillRect(-31,26,62,2.4);},
  asia(x,c,a,T){x.fillStyle=a;x.beginPath();x.ellipse(0,20,29,6,0,0,TAU);x.fill();const petal=(r,l,w,col)=>{x.save();x.rotate(r);x.fillStyle=col;x.beginPath();x.moveTo(0,0);x.bezierCurveTo(-w,-l*.4,-w*.7,-l*.8,0,-l);x.bezierCurveTo(w*.7,-l*.8,w,-l*.4,0,0);x.fill();x.strokeStyle='rgba(0,0,0,.18)';x.lineWidth=.6;x.stroke();x.restore();};x.translate(0,19);for(const r of [-1.25,1.25])petal(r,27,9,c);for(const r of [-.7,.7])petal(r,33,10,c);petal(0,38,11,c);},
  europe(x,c,a,T){T.poly([[-9,28],[9,28],[5,-6],[-5,-6]]);T.dot(0,-8,6);x.fillStyle='rgba(0,0,0,.4)';x.fillRect(-2.5,18,5,10);x.fillStyle=a;x.translate(0,-8);x.rotate(.42);for(let i=0;i<4;i++){x.rotate(Math.PI/2);T.poly([[2,-1.2],[27,-1.2],[27,5.5],[6,5.5]]);x.fillRect(0,-1.2,27,1.6);}T.dot(0,0,2.4);},
  americas(x,c,a,T){x.beginPath();x.ellipse(0,-5,9.5,24,0,0,TAU);x.fill();x.fillStyle='rgba(0,0,0,.2)';for(let j=0;j<9;j++)for(let i=0;i<3;i++)T.dot(-5+i*5+(j%2?2.2:0)*.4,-24+j*5,.9);x.fillStyle=a;for(const s of [-1,1]){x.beginPath();x.moveTo(0,30);x.quadraticCurveTo(-25*s,16,-15*s,-12);x.quadraticCurveTo(-9*s,10,0,30);x.fill();}},
  oceania(x,c,a,T){x.beginPath();x.moveTo(-26,22);x.quadraticCurveTo(-2,6,24,22);x.fill();x.strokeStyle=c;x.lineWidth=3;x.lineCap='round';x.beginPath();x.moveTo(-4,14);x.quadraticCurveTo(-6,-6,4,-16);x.stroke();x.lineWidth=2.6;for(const [ex,ey,cx2,cy2] of [[24,-12,16,-26],[-16,-12,-8,-26],[22,-24,12,-30],[-8,-28,0,-26],[10,-2,14,-14]]){x.beginPath();x.moveTo(4,-16);x.quadraticCurveTo(cx2,cy2,ex,ey);x.stroke();}x.strokeStyle=a;x.lineWidth=1.6;x.beginPath();for(let i=0;i<4;i++){x.moveTo(-30+i*16,28);x.quadraticCurveTo(-26+i*16,24.5,-22+i*16,28);}x.stroke();},
};

export const FAMOUS_REGION_EMBLEMS={
  europe:'M-7 2L-5-2-2-4-3-7 1-11 4-9 3-5 6-7 10-5 9 0 6 1 5 4 2 3 1 8-2 5-4 7-8 5Z M-8-5L-7-9-5-6-6-3Z',
  asia:'M-11-4L-7-7-2-6 1-9 7-8 11-5 8-2 7 2 4 5 2 3 4 8 2 9-2 3-4 7-8 4-11 1Z M8 3L10 0 11 2 9 5Z',
  americas:'M-10-9L-4-11 3-9 6-11 9-8 5-6 3-2-1 0 2 2 2 4-2 2-6-2-8-5Z M2 3L7 3 10 6 7 9 5 11 3 10 3 7 1 5Z',
};

export const PACK_VS=`
attribute vec3 aP;
uniform mat3 uM;uniform float uTear,uPass,uFly,uAspect,uKappa,uScale;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
void main(){
  vec2 uv=aP.xy;
  vec3 p=vec3(uv.x*2.-1.,(1.-2.*uv.y)*HH,aP.z*pillow(uv));
  float th=0.;
  if(uPass>.5){
    float px=uTear*2.-1.,yl=(1.-2.*V0)*HH,d=max(0.,px-p.x),k=max(uKappa,.001),h=p.y-yl;
    th=k*d;
    if(d>0.){p.xy=vec2(px,yl)+vec2(-sin(th)/k,(1.-cos(th))/k)+h*vec2(sin(th),cos(th));p.z+=d*.24;}
    p.xy+=uFly*vec2(1.5,2.4);p.z+=uFly*.9;
  }
  vTheta=th;vUV=uv;vSide=aP.z;
  vec3 q=uM*(p*uScale);
  float w=9.-q.z;
  gl_Position=vec4(q.x*4.333/uAspect,q.y*4.333,-q.z*.3,w);
}`;

export const PACK_FS=`
precision highp float;
uniform sampler2D uTex,uTexB,uTexE;uniform mat3 uM;uniform float uTear,uPass,uTime,uAlpha,uSpin;uniform vec3 uGlow;
varying vec2 vUV;varying float vSide,vTheta;
const float HH=1.4423;const float V0=.118;
float tri(float x){return abs(fract(x)-.5)*2.;}
float pillow(vec2 uv){float x=abs(uv.x*2.-1.);float fu=pow(max(1.-x*x*x,0.),.7);float gv=smoothstep(.085,.22,uv.y)*smoothstep(.915,.78,uv.y);return .17*fu*gv+.004;}
vec2 globe(vec2 uv){return (vec2(uv.x*2.-1.,(1.-2.*uv.y)*HH)-vec2(0.,.2))/.46;}
float height(vec2 uv,float side){
  float h=pillow(uv);
  float seal=1.-smoothstep(.083,.092,uv.y)*smoothstep(.917,.908,uv.y);
  h+=seal*.0055*sin(uv.x*276.46);
  float dS=min(abs(uv.y-.09),abs(uv.y-.91));
  h+=(1.-seal)*.0024*sin(uv.x*58.+sin(uv.y*9.)*1.6)*exp(-dS*11.);
  h+=.0035*sin(uv.x*7.+uv.y*5.+sin(uv.y*11.)*2.);
  if(side>0.&&uSpin>-1500.){float r2=dot(globe(uv),globe(uv));if(r2<1.)h+=.21*sqrt(1.-r2);}
  return h;
}
void main(){
  vec2 uv=vUV;
  float zz=.011*tri(uv.x*26.);
  if(uv.y<zz||uv.y>1.-zz)discard;
  float jag=V0+.008*(tri(uv.x*23.7)-.5)+.005*(tri(uv.x*61.3+.3)-.5);
  bool strip=uv.y<jag;
  if(uPass<.5){if(strip&&uv.x<uTear)discard;}else{if(!strip||uv.x>uTear)discard;}
  float e=.0022;
  float hx=(height(uv+vec2(e,0.),vSide)-height(uv-vec2(e,0.),vSide))/(4.*e);
  float hy=-(height(uv+vec2(0.,e),vSide)-height(uv-vec2(0.,e),vSide))/(4.*e*HH);
  vec3 N=normalize(vec3(-hx,-hy,1.));
  if(uPass>.5){float c=cos(vTheta),s=sin(vTheta);N.xy=vec2(N.x*c+N.y*s,-N.x*s+N.y*c);}
  if(vSide<0.)N=-N;
  vec3 Nw=normalize(uM*N);
  bool inner=Nw.z<0.;
  if(inner)Nw=-Nw;
  vec3 alb=vSide>0.?texture2D(uTex,uv).rgb:texture2D(uTexB,vec2(1.-uv.x,uv.y)).rgb;
  vec3 L1=normalize(vec3(-.5,.75,.8)),L2=normalize(vec3(.75,.15,.5)),V=vec3(0.,0.,1.);
  float diff=.5+.5*max(dot(Nw,L1),0.)+.12*max(dot(Nw,L2),0.);
  float sp=pow(max(dot(Nw,normalize(L1+V)),0.),70.)*1.1+pow(max(dot(Nw,normalize(L2+V)),0.),22.)*.22;
  vec3 R=reflect(-V,Nw);
  float env=pow(.5+.5*sin(R.y*7.+R.x*3.5+1.2),7.)*.27+pow(.5+.5*sin(R.x*5.-R.y*2.+3.),10.)*.12;
  float fres=pow(1.-Nw.z,3.);
  vec3 col=alb*diff+(sp+env)*vec3(1.,.97,.92)+fres*vec3(.62,.68,1.)*.38;
  if(vSide>0.){
    vec2 e=globe(uv);float r=length(e);
    if(r<1.&&uSpin>-500.){
      vec3 n=vec3(e,sqrt(1.-r*r));
      vec3 t=vec3(n.x*.917-n.y*.399,n.x*.399+n.y*.917,n.z);
      float a=uSpin<-9.?uTime*.2+1.9:uSpin+.32*sin(uTime*.35);
      vec3 q=vec3(t.x*cos(a)+t.z*sin(a),t.y,-t.x*sin(a)+t.z*cos(a));
      vec3 tex=texture2D(uTexE,vec2(atan(q.x,q.z)/6.2832+.5,.5-asin(clamp(q.y,-1.,1.))/3.1416)).rgb;
      vec3 Ns=normalize(uM*n);if(Ns.z<0.)Ns=-Ns;
      float day=smoothstep(-.3,.55,dot(Ns,L1));
      float sea=step(tex.r*1.45,tex.b)*step(tex.g,tex.b);
      vec3 ec=tex*(.26+.9*day)+sea*pow(max(dot(Ns,normalize(L1+V)),0.),34.)*.7+pow(max(dot(Ns,normalize(L1+V)),0.),120.)*.5;
      ec=mix(ec,vec3(.5,.76,1.),pow(1.-Ns.z,2.3)*.8);
      col=mix(col,ec,smoothstep(1.,.965,r));
    }
  }
  if(inner)col=vec3(.74,.76,.9)*(.3+.45*diff)+uGlow*.75+sp*.3;
  float edge=smoothstep(.0055,.0,abs(uv.y-jag))*step(uv.x,uTear+.004);
  col=mix(col,vec3(.96,.95,1.),edge*.85);
  gl_FragColor=vec4(col*uAlpha,uAlpha);
}`;

export const MOUTH_COLORS=[['#c9d3e6','#e6ecf6','#a9b7d0'],['#2f7bff','#6fb0ff','#9ccbff'],['#8b4dff','#b98cff','#ff6fd0'],['#ff9f0a','#ffc93c','#ff7a1a'],['#ff3d7f','#ff9f0a','#ffd60a','#22d39a','#2f9bff','#a855f7']];

export const SWAP_SHADOW_BIG=[0,16,14,.24,'58,42,26'],SWAP_SHADOW_TRAY=[0,6,5,.33,'42,26,58'];
