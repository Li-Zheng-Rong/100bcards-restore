// Isometric pixel-art diorama palettes, sprites, figures, hats, items, and scenes.

export const SKIN_TONES=[['#f2d5bd','#dcb399'],['#eac4a4','#d0a184'],['#deb18b','#c18f70'],['#cf9e77','#b07d5e'],['#ba8865','#9c6b50'],['#a47556','#875a42'],['#8f5f47','#744939'],['#7a503d','#623d30'],['#6b4537','#55342c']];

export const SKIN_RANGE={'东非':[4,9],'西非':[4,9],'北非':[2,7],'欧洲':[0,5],'东亚':[0,5],'南亚':[2,8],'东南亚':[2,8],'美洲':[1,8],'西亚':[1,7],'大洋洲':[2,9]};

export const SCENES=[
  {sky:['#7f7fb4','#dfa39c','#f7d9b4'],disc:'#fff2d6',far:'#b58aa2',near:'#6f5b88'},
  {sky:['#7fadd0','#c4dde6','#f2ecd9'],disc:'#fffdf4',far:'#98b9bb',near:'#668d90'},
  {sky:['#6f5486','#dc8a5e','#f8d290'],disc:'#fff3c8',far:'#ae6552',near:'#66394f'},
  {sky:['#22244f','#7d5488','#eea588'],disc:'#ffdcc8',far:'#56467c',near:'#2c2a55'},
  {sky:['#0a0e2c','#1c2757','#465290'],disc:'#eef2ff',far:'#273063',near:'#131739',stars:true},
  {sky:['#96aaa8','#cbd4cb','#efe9da'],disc:'#ffffff',far:'#a3b3aa',near:'#788e87'},
  {sky:['#0d3945','#2c7b83','#c2e5d2'],disc:'#f4fff2',far:'#2a666d',near:'#143f49'},
];

export const CLOTH=[['#8e3b46','#6c2934','#e6c79a'],['#2f4f6f','#213a54','#d8c08a'],['#3f6b5a','#2c4f43','#e9d7a8'],['#b8763a','#905827','#f3e1b6'],['#5b4a86','#433568','#e2cfee'],['#c9b99a','#a69577','#7a5a3a'],['#7d8a5a','#5f6b42','#efe3b8'],['#a24f3a','#7d3929','#f0d2a0'],['#3a3e47','#25282f','#c9ccd6'],['#e6dfd0','#c7beab','#8a6a3c'],['#5f7f96','#466276','#f1e6c8'],['#8a5a6e','#6a4154','#f0d6c0']];

export const HAIR_DARK=['#1c1614','#2a1f1a','#231a18','#33241c','#161316'];

export const HAIR_LIGHT=['#5a4032','#7a5638','#a07a4c','#c2a06a','#8a4226'];

export const PX_W=84,PX_H=44,ISO_OX=42,ISO_OY=-8;

export const PX_BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5];

export const PX_GROUND={
  g:['#8fd36a','#89cd64','#7cc058'],j:['#6cba5a','#66b454','#58a648'],y:['#dcc474','#d6be6e','#c4ac5c'],s:['#ecd49c','#e8cf96','#d8be84'],
  d:['#c8a070','#c39b6b','#b08a5c'],p:['#d4d0c8','#cecac2','#b8b4ac'],a:['#8c90a0','#888c9c','#7a7e8e'],t:['#e8dec8','#e2d8c0','#cfc2a8'],
  w:['#4aa8d8','#46a4d4','#3f98c8'],f:['#e8c860','#dcbc54','#c4a444'],r:['#8ed0a4','#86c89c','#6cb488'],n:['#f4f6fa','#eceff6','#d8dde8'],
  m:['#a8b888','#a2b282','#909f72'],k:['#b8b0a8','#b2aaa2','#9c948c'],
};

export const PX_SPR={
  tree:['...ggg...','.gGGgggd.','gGGggggdd','gGgggggdd','ggggggddd','.ggggddd.','..dddDd..','....o....','....o....'],
  pine:['...G...','..gGd..','.ggGdd.','..gGd..','.ggGdd.','gggGddd','.ggGdd.','ggggddd','...o...'],
  cypress:['..G..','.gGd.','.gGd.','.gGd.','ggGdd','ggGdd','ggGdd','.gGd.','..o..'],
  palm:['.gg...gg.','gGGg.gGGg','..gGgGg..','.gg.o.gg.','g...o...g','....o....','...o.....','...o.....','...o.....','...o.....'],
  bamboo:['.g..G.','gG.gG.','.G..Gg','.G.gG.','gG..G.','.G..Gg','.G..G.','.G..G.','.G..G.','.G..G.'],
  acacia:['..ggGGggg...','gGGGGGGGGgd.','.ggggGggddd.','...o..o.....','....oo......','....o.......','....o.......'],
  baobab:['g.gg.gg.g','.gGgGgGg.','..o.o.o..','..ooooo..','...oOo...','...oOo...','...oOo...','..ooOoo..'],
  cactus:['..gG..','..gG.g','g.gG.g','g.gGgg','gggG..','..gG..','..gG..'],
  bush:['.gGg.','gGggd','gggdd'],
  rock:['.lll.','llrrd','lrrdd'],
  torii:['kkkkkkkkkkk','.rrrrrrrrr.','..r.....r..','.rrrrrrrrr.','..r.....r..','..r.....r..','..r.....r..','..r.....r..'],
  lamp:['.k.','yYy','.k.','.k.','.k.','.k.','.k.','.k.'],
  pole:['.kkkkk.','...k...','.kkkkk.','...k...','...k...','...k...','...k...','...k...','...k...','...k...'],
  llama:['w....','ww...','.w...','.wwww','.wwww','.w..w'],
  lantern:['.k.','rYr','rYr','.k.','.k.','.k.'],
  column:['www','.w.','.w.','.w.','.w.','www'],
  cow:['....kk','bwwwwb','bwbwwb','b....b'],
};

export const PX_SPR_PAL={
  tree:{g:'#5fae4a',G:'#86d06a',d:'#3f8a3a',D:'#2f6a30',o:'#8a5a3a'},blossom:{g:'#ffa8c8',G:'#ffd0e0',d:'#e87aa8',D:'#c85a88',o:'#8a5a3a'},
  autumn:{g:'#e8923a',G:'#ffc054',d:'#c86a2a',D:'#a8501e',o:'#8a5a3a'},pine:{g:'#3f8a54',G:'#5aa86a',d:'#2a6a44',o:'#6a4a30'},
  cypress:{g:'#3f8a54',G:'#5aa86a',d:'#2a6a44',o:'#6a4a30'},palm:{g:'#3f9a4a',G:'#6cc45a',o:'#9a7a50'},bamboo:{g:'#7cc45a',G:'#5a9a44'},
  acacia:{g:'#6aa040',G:'#86ba4a',d:'#4a7a30',o:'#5a3a2a'},baobab:{g:'#5f9a3a',G:'#7cba4a',o:'#a88a68',O:'#8a6c4e'},cactus:{g:'#4a9a5a',G:'#6aba70'},
  bush:{g:'#5fae4a',G:'#86d06a',d:'#3f8a3a'},rock:{l:'#b4b4be',r:'#94949e',d:'#70707a'},torii:{k:'#3a2a2a',r:'#d8433a'},
  lamp:{k:'#3a3a44',y:'#3a3a44',Y:'#ffe08a'},pole:{k:'#5a4a40'},llama:{w:'#f4ecd8'},lantern:{k:'#5a4038',r:'#d8433a',Y:'#ffe08a'},column:{w:'#f4f0e6'},
  cow:{k:'#3a2a2a',b:'#6a4a3a',w:'#f4ecd8'},
};

export const PX_HEADS={
  short:['.....','..kkk','.khhh','khhHh','khhhh','khsss','ksses','kpsss','.ksss'],
  crop:['.....','..kkk','.khhh','khHhh','khsss','kssss','ksses','kpsss','.ksss'],
  bald:['.....','..kkk','.ksss','kssss','kssss','kssss','ksses','kpsss','.ksss'],
  topknot:['....k','...kh','..kkh','.khhh','khhHh','khsss','ksses','kpsss','.ksss'],
  bun:['...kk','..khh','.kkhh','.khhh','khhHh','khsss','ksses','kpsss','.ksss'],
  long:['.....','..kkk','.khhh','khHhh','khhhh','khhss','khses','khpss','khkss'],
  bob:['.....','..kkk','.khhh','khHhh','khhhh','khhss','khses','khpss','.kkss'],
  afro:['.kkkk','khhhh','khhhh','khhHh','khhhh','khsss','ksses','kpsss','.ksss'],
  tails:['.....','..kkk','kkhhh','khHhh','khhhh','khsss','kkses','khpss','khkss'],
  scarf:['.....','..kkk','.kaaa','kaaAa','kaaaa','kasss','kases','kapss','kakss'],
  turban:['..kkk','.kaaa','kaaAa','kaaaa','kkaaa','khsss','ksses','kpsss','.ksss'],
  helmet:['....k','..kka','.kaaa','kaaAa','kaaaa','kasss','kases','kpsss','.ksss'],
  hood:['.....','..kkk','.kaaa','kaaAa','kaass','kasss','kases','kapss','.kass'],
  nemes:['.....','..kkk','.kaaa','kaAaa','kaaaa','kasss','kAses','kapss','kAkss'],
};

export const PX_BODIES={
  robe:['kcccd','kcCcc','kcCcc','.kCcc','..kok'],
  sash:['kcccd','kcCcc','kdddd','.kCcc','..kok'],
  shirt:['.kccd','kccCc','kscCc','..ktt','..kok'],
  dress:['.kccd','kccCc','.kcCc','kccCc','..kok'],
  bare:['.ksss','kssss','kssss','..kcc','..ksk'],
  wrap:['.kscc','kscCc','ksccc','..kCc','..ksk'],
  toga:['kccds','kcCcd','kcCcc','.kCcc','..ksk'],
  armor:['kaaad','kaAaa','ksccc','..ktt','..kok'],
  suit:['.kccd','kccCd','kscCc','..ktt','..kok'],
  child:['.kccd','.kcCc','..kok'],
  childBare:['.kssc','.kscc','..ksk'],
  baby:['.kccc','.kkkk'],
};

export const PX_SKIN={'东亚':['#ffe0c4','#f8d0ac','#f0c49c'],'东南亚':['#e8b88c','#d8a478','#c8946a'],'南亚':['#d8a070','#c08a5c','#a8744c'],'西亚':['#f0c8a0','#e0b088','#d09c74'],
  '北非':['#e0b088','#c8946a','#b88058'],'东非':['#8a5a40','#74482f','#5f3a26'],'西非':['#7a4a32','#643a26','#52301f'],'欧洲':['#ffe4cc','#ffd8bc','#f4c8a8'],
  '美洲':['#d8a074','#c88c60','#e8b890'],'大洋洲':['#c08a5c','#a8744c','#d8a070']};

export const PX_CLOTH={
  plain:['#f4ecd8','#e0d4b8','#c8b890','#a89878','#d8c8a8'],earth:['#a8744a','#8a6a44','#c49a6a','#7a5a3a','#b8946a'],
  bright:['#e85a5a','#4a8ad8','#f0b83a','#5ab86a','#b86ad8','#f08a4a','#3ab8b8'],soft:['#f4a6b8','#a8c8ec','#f8d88a','#b8e0a8','#d8b8ec','#ffc8a0'],
  deep:['#3a4a7a','#7a2a3a','#2a5a4a','#4a3a6a','#5a4a3a'],dark:['#3a3a48','#4a4a5a','#5a4a44','#2a3a54'],white:['#fbf7ee','#f0ece0'],
  royal:['#b8283a','#6a3aa8','#e8b830','#2a4aa8'],
};

export const PX_DRESS={
  stone:[['short','crop','long'],['long','tails'],['bare','wrap'],['wrap'],['earth'],[]],
  china:[['topknot'],['bun','long'],['robe','sash'],['robe','sash'],['plain','soft','deep'],[['conical',.25,'farm']]],
  qing:[['crop','bald'],['bun'],['robe','sash'],['robe','sash'],['deep','plain','soft'],[['conical',.25,'farm'],['skullcap',.3]]],
  republic:[['short','crop'],['bob','bun'],['robe','suit'],['dress','robe'],['deep','dark','plain','soft'],[]],
  korea:[['topknot'],['bun','long'],['robe'],['robe','dress'],['white','soft'],[['gat',.35]]],
  japan:[['topknot','crop'],['bun','long'],['sash'],['sash'],['deep','plain','soft'],[['conical',.2,'farm']]],
  india:[['short','turban'],['long','scarf'],['wrap','robe'],['robe','dress'],['bright','white'],[]],
  seasia:[['short','crop'],['long','bun'],['wrap','bare'],['dress','robe'],['bright','earth'],[['conical',.3,'farm']]],
  mesopotamia:[['short','long'],['long','scarf'],['wrap','toga'],['robe'],['plain','earth'],[]],
  persia:[['turban','short'],['scarf','long'],['robe','sash'],['robe'],['bright','deep'],[]],
  arab:[['turban','hood'],['scarf'],['robe'],['robe'],['white','plain','deep'],[]],
  ottoman:[['turban','short'],['scarf'],['robe','sash'],['robe'],['bright','deep'],[['fez',.3]]],
  swahili:[['crop','turban'],['scarf','bun'],['robe','wrap'],['dress','robe'],['white','bright'],[]],
  eastafrica:[['crop','bald'],['crop','bun'],['wrap','toga'],['dress','wrap'],['bright','earth'],[]],
  westafrica:[['crop','afro'],['afro','scarf'],['robe','wrap'],['dress'],['bright'],[]],
  egypt:[['short','crop','bald'],['long','bob'],['bare','wrap'],['dress'],['white'],[]],
  classical:[['short','crop'],['bun','long'],['toga'],['robe','toga'],['white','plain'],[]],
  medieval:[['short','bob','hood'],['long','scarf','hood'],['shirt','robe'],['dress'],['earth','deep','plain'],[]],
  renaissance:[['bob','short'],['bun','long'],['shirt','suit'],['dress'],['deep','royal','earth'],[['beret',.3]]],
  georgian:[['bob','short'],['bun','long'],['suit'],['dress'],['deep','soft','royal'],[['tricorn',.3]]],
  victorian:[['short','crop'],['bun'],['suit','shirt'],['dress'],['dark','deep'],[['tophat',.3],['flatcap',.25]]],
  interwar:[['short','crop'],['bob','bun'],['suit','shirt'],['dress'],['dark','deep','earth'],[['flatcap',.25],['fedora',.2]]],
  modern:[['short','crop'],['long','bob','tails','bun'],['shirt'],['shirt','dress'],['bright','soft','dark','white'],[['cap',.12]]],
  modernRural:[['short','crop'],['long','bob','scarf'],['shirt'],['shirt','dress'],['earth','bright','plain'],[['straw',.4]]],
  mesoamerica:[['short','long'],['long','tails'],['bare','wrap'],['dress'],['white','bright'],[['feather',.2]]],
  andes:[['short','bob'],['tails','long'],['robe','shirt'],['dress'],['bright','earth'],[['chullo',.4]]],
  oceania:[['afro','short','long'],['long','afro'],['bare','wrap'],['wrap','dress'],['earth','bright'],[['flower',.3]]],
};

export const PX_HATS={ // drawn over the head; x offset from figure left, y offset from head top
  conical:[['....yy....','..yyyyyy..','yyyYYYYyyy'],0,2,{y:'#e8c878',Y:'#c8a458'}],
  straw:[['...yyyy...','...yYYy...','yyyyyyyyyy'],0,1,{y:'#f0d078',Y:'#b8433a'}],
  skullcap:[['...kkkk...','..kaaaak..'],0,1,{k:'#2a2430',a:'#3a3448'}],
  gat:[['...kkkk...','...kkkk...','kkkkkkkkkk'],0,0,{k:'#2a2430'}],
  fez:[['...rrrr...','...rrrr...'],0,0,{r:'#c8343a'}],
  beret:[['..aaaaa...','.aaaaaaa..'],0,1,{a:'#7a2a3a'}],
  tricorn:[['..kkkkkk..','kkkkkkkkkk'],0,1,{k:'#2a2430'}],
  tophat:[['...kkkk...','...kkkk...','...kkkk...','.kkkkkkkk.'],0,-1,{k:'#2a2430'}],
  flatcap:[['..aaaaaa..','.aaaaaaaaa'],0,1,{a:'#6a5a4a'}],
  fedora:[['...aaaa...','...AAAA...','.aaaaaaaa.'],0,0,{a:'#5a4a44',A:'#2a2430'}],
  cap:[['..aaaaaa..','.aaaaaaaaa'],0,1,{a:'#e85a5a'}],
  feather:[['.g.r.y.r.g','.g.r.y.r.g','..gggggg..'],0,-1,{g:'#3ab86a',r:'#e85a5a',y:'#f0b83a'}],
  chullo:[['...rrrr...','..ryyyyr..','.rrrrrrrr.'],0,1,{r:'#d8433a',y:'#f0b83a'}],
  flower:[['.t........','tyt.......','.t........'],1,3,{t:'#ff7aa8',y:'#ffe066'}],
  crown:[['..g.gg.g..','..gggggg..'],0,0,{g:'#f0c040'}],
  laurel:[['..g....g..','.g......g.'],0,2,{g:'#5ab86a'}],
  wig:[['..wwwwww..','.wwwwwwww.','wwww..wwww','ww......ww','ww......ww'],0,1,{w:'#f0ece4'}],
};

export const PX_ITEMS={ // right-hand side
  hoe:[['.mm','.n.','.n.','.n.','.n.','.n.'],10,7,{m:'#9aa3a8',n:'#8a6a44'}],
  spear:[['.m.','.m.','.n.','.n.','.n.','.n.','.n.','.n.','.n.'],10,4,{m:'#c8d0d8',n:'#8a6a44'}],
  rod:[['...n','..n.','.n..','.n..','.n..','.n..'],9,7,{n:'#8a6a44'}],
  staff:[['.n.','.n.','.n.','.n.','.n.','.n.','.n.'],10,6,{n:'#8a6a44'}],
  book:[['kkk','kbk','kkk'],9,10,{k:'#3b2433',b:'#c8443a'}],
  fan:[['.kkk.','kfffk','kfFfk','.kfk.','..n..'],8,8,{k:'#3b2433',f:'#ffffff',F:'#dcd8e8',n:'#a0703f'}],
  brush:[['.k.','.n.','.n.'],10,9,{k:'#3b2433',n:'#a0703f'}],
  cane:[['kk.','.k.','.k.','.k.','.k.'],9,9,{k:'#6a4a30'}],
  sword:[['.m.','.m.','.m.','.m.','ggg','.n.'],10,6,{m:'#d8e0e8',g:'#e8b830',n:'#6a4a30'}],
  lyre:[['g.g','ggg','.g.'],9,9,{g:'#e8b830'}],
  ball:[['.w.','wkw','.w.'],9,11,{w:'#ffffff',k:'#3a3a44'}],
  flask:[['.w.','.w.','gGg','ggg'],9,9,{w:'#e4f0f8',g:'#6ad0a8',G:'#a8f0d0'}],
  slate:[['nnnn','nkwn','nwkn','nnnn'],9,10,{n:'#a0703f',k:'#2f3a34',w:'#f4f0e6'}], // a small chalk slate
  scroll:[['www','wkw','www'],9,10,{w:'#f4ecd8',k:'#8a6a44'}],
  palette:[['.nn','nrb','nny'],9,10,{n:'#c49a6a',r:'#e85a5a',b:'#4a8ad8',y:'#f0b83a'}],
  note:[['.kk','.k.','kk.'],10,8,{k:'#3b2433'}],
};

export const PX_SCENES={
  stone:{g:'g',mods:['pondL'],M:[['peak'],['hill',{tree:'pine'}]],L:['cave','tent'],R:['tent',['hill',{tree:'tree'}]],near:'fire',props:['rock','pine','tree','bush','flowers','rock'],amb:['bird','butterfly']},
  china:{g:'g',mods:['path','pondR','paddyL'],M:[['hill',{top:'#9ad0a0',tree:'pine'}],['wall',{n:9}],null],L:['eastHouse','pagoda'],R:['eastHouse','pagoda'],near:'lantern',props:['bamboo','pine','blossom','bamboo','rock','flowers'],water:['lotus'],amb:['petal','bird']},
  qing:{g:'g',mods:['plaza','path'],M:[null,['wall',{n:9}]],L:['eastHouse'],R:['pagoda','eastHouse'],near:'lantern',props:['pine','blossom','rock','lantern','tree'],amb:['bird'],house:{roof:'#c8a040',post:'#b8433a',wall:'#c8443a'}},
  republic:{g:'p',mods:['road'],M:[null],L:['brickHouse','eastHouse'],R:['rowHouse','eastHouse'],near:'lamp',props:['tree','lamp','pole','bush'],amb:['bird'],house:{roof:'#4a4a58',post:'#6a4a3a',wall:'#e0d8c8'}},
  korea:{g:'g',mods:['path','pondR'],M:[['hill',{tree:'pine'}],['peak',{c:'#8a9cb0',h:16}]],L:['eastHouse'],R:['pagoda','eastHouse'],near:'lantern',props:['pine','autumn','rock','pine','flowers'],water:['lotus'],amb:['leaf','bird'],house:{wall:'#f4ecd8',roof:'#5a5a64',post:'#7a4a34'}},
  japan:{g:'g',mods:['path','pondL'],M:[['peak',{c:'#8a9ac8',h:20}]],L:['eastHouse','torii'],R:['pagoda','eastHouse'],near:'lantern',props:['blossom','pine','blossom','bamboo','rock','flowers'],water:['lotus'],amb:['petal','bird'],house:{wall:'#f4ecd8',roof:'#4a4a5a',post:'#6a4a34'}},
  india:{g:'d',mods:['plaza','pondR'],M:[null],L:['shikhara','stupa'],R:['mudHouse','stupa'],near:'cow',props:['palm','tree','palm','bush','stall'],water:['lotus'],amb:['bird','butterfly'],mud:{wall:'#e8c8a0',awning:'#e85a5a'}},
  seasia:{g:'j',mods:['river','paddyR'],M:[['hill',{top:'#6cba5a',tree:'tree'}],null],L:['stilt','stupa'],R:['stilt'],near:'bush',props:['palm','palm','tree','bush','palm','flowers'],water:['reeds','lotus'],amb:['bird','butterfly']},
  mesopotamia:{g:'s',mods:['river','fieldR'],M:['ziggurat'],L:['mudHouse'],R:['mudHouse'],near:'well',props:['palm','palm','bush','rock','stall'],water:['reeds','boat'],amb:['bird','sand'],mud:{wall:'#dcc098'}},
  persia:{g:'s',mods:['plaza','pondR'],M:[['peak',{c:'#c8a888',h:15}],null],L:[['mosque',{minaret:false,dome:'#3ab0c0'}]],R:['ruins','mudHouse'],near:'well',props:['cypress','cypress','palm','bush','stall'],amb:['bird'],mud:{wall:'#e4cca0',awning:'#4a8ad8'}},
  arab:{g:'s',mods:['pondR'],M:[['pyramid',{s:2.6,c:'#e8cc90'}],null],L:[['tent',{c:'#e8e0d0',stripe:'#b8433a'}],'mudHouse'],R:['mosque','mudHouse'],near:'well',props:['palm','palm','rock','palm','stall'],water:['reeds'],amb:['sand','bird'],mud:{wall:'#e8d4a8',crenel:true}},
  ottoman:{g:'p',mods:['plaza'],M:[null],L:[['mosque',{wall:'#f0e8dc',dome:'#6a8ac8'}]],R:['mudHouse','brickHouse'],near:'stall',props:['cypress','tree','cypress','stall','lamp'],amb:['bird'],mud:{wall:'#f0e4d0',awning:'#d8433a'}},
  swahili:{g:'s',mods:['sea'],M:[null],L:['mudHouse'],R:['hut'],near:'stall',props:['palm','palm','palm','bush','rock'],amb:['bird'],mud:{wall:'#f4f0e4',crenel:true},boats:'#f4ecd8'},
  eastafrica:{g:'y',mods:['pondL'],M:[['hill',{top:'#dcc474',side:'#b08a5c'}],null],L:['hut'],R:['hut'],near:'cow',props:['acacia','acacia','bush','rock','baobab','cow'],amb:['bird'],hut:{wall:'#b8845a',roof:'#d8b060'}},
  westafrica:{g:'d',mods:['fieldL'],M:[null],L:['hut','mudHouse'],R:['hut'],near:'stall',props:['baobab','palm','bush','hut','tree'],amb:['bird','butterfly'],hut:{wall:'#c88a54',roof:'#e0b85a'},mud:{wall:'#c89868',crenel:true}},
  egypt:{g:'s',mods:['river','fieldR'],M:['pyramid'],L:['mudHouse','sphinx'],R:[['pyramid',{s:2.8}],'obelisk'],near:'obelisk',props:['palm','palm','bush','palm','rock'],water:['reeds','boat'],amb:['sand','bird'],mud:{wall:'#e8d4a8'}},
  classical:{g:'m',mods:['sea','plaza'],M:[null],L:['temple'],R:[['cottage',{wall:'#f8f4ec',roof:'#d8744a',timber:false,chimney:false}],'ruins'],near:'column',props:['cypress','tree','cypress','bush','rock'],amb:['bird'],boats:'#f4f0e6'},
  medieval:{g:'g',mods:['path','fieldR'],M:[['hill',{tree:'tree'}],null],L:['castle','church'],R:['cottage','windmill'],near:'haystack',props:['tree','tree','bush','haystack','well','flowers','cow'],amb:['bird','butterfly']},
  renaissance:{g:'g',mods:['plaza','path'],M:[['hill',{tree:'tree'}],null],L:['church'],R:[['cottage',{wall:'#f0e0c4',roof:'#c8644a'}],'windmill'],near:'well',props:['cypress','tree','bush','stall','flowers'],amb:['bird','butterfly']},
  georgian:{g:'g',mods:['path','fieldL'],M:[null],L:['church',['brickHouse',{wall:'#e8dcc8',roof:'#6a5a5a'}]],R:[['cottage',{wall:'#e8dcc8',roof:'#6a5a5a'}],'windmill'],near:'well',props:['tree','autumn','bush','haystack','flowers','cow'],amb:['bird','leaf']},
  victorian:{g:'k',mods:['road'],M:[null],L:['factory'],R:['rowHouse'],near:'lamp',props:['lamp','tree','lamp','pole'],amb:['bird']},
  interwar:{g:'k',mods:['road'],M:[null],L:['factory',['apartment',{h:11,wall:'#d8c8b0'}]],R:['rowHouse','brickHouse'],near:'lamp',props:['lamp','pole','tree','tree'],amb:['bird']},
  modern:{g:'p',mods:['road'],M:[['tower',{h:26,c:'#8a9ac8'}]],L:[['tower',{h:18}],'apartment'],R:[['tower',{h:21,c:'#6ab0b8'}],'apartment'],near:'lamp',props:['tree','lamp','bush','tree'],amb:['bird']},
  modernRural:{g:'g',mods:['fieldR','path'],M:[['hill',{tree:'tree'}],null],L:['farmhouse'],R:['barn'],near:'haystack',props:['pole','tree','haystack','cow','bush','flowers'],amb:['bird','butterfly']},
  mesoamerica:{g:'j',mods:['fieldL','pondR'],M:['stepPyramid'],L:['hut'],R:['hut'],near:'stall',props:['palm','cactus','palm','bush','tree'],amb:['bird','butterfly'],hut:{wall:'#e8dcc0',roof:'#c8a050'}},
  andes:{g:'m',mods:['path'],M:[['peak',{h:21}]],L:[['hut',{wall:'#a89a8a',roof:'#c8a868'}]],R:[['hill',{top:'#a8b888',side:'#8a7a64',cap:'#f4f6fa'}]],near:'llama',props:['cactus','llama','rock','bush','rock','llama'],amb:['bird']},
  oceania:{g:'s',mods:['sea'],M:[null],L:['hut'],R:['moai','hut'],near:'fire',props:['palm','palm','palm','bush','rock'],amb:['bird'],boats:'#e8c890',hut:{wall:'#c8a070',roof:'#d8b868'}},
};

export const PX_SKIES=[[['#7ec8ff','#c9ecff'],6,'day'],[['#8fd3ff','#e4f6ff'],3,'day'],[['#5a4a98','#e87a7a','#ffcf8a'],3,'dusk'],[['#ffb8c8','#ffe4b8'],2,'dawn'],[['#141a44','#34407e'],2,'night']];

export const PX_SLOTS=[[1,7],[7,1],[2,6],[6,2],[0,9],[9,0],[12,5],[5,12],[12,7],[7,12],[14,6],[6,14],[13,10],[10,13],[15,9],[9,15],[16,8],[8,16]];
