const THREE=window.THREE;if(!THREE)return;
const worldEl=$('world'),B=4,CS=16,CHUNK=CS*B,MIN_Y=-12,WORLD_H=96,MAX_Y=MIN_Y+WORLD_H-1,SEA=2,EYE=6.4;
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});}catch(e){$('bootmsg').textContent='瀏覽器目前無法使用顯示卡。請把 Chrome／Edge 的視窗全部關閉再重新開啟，並確認「使用圖形加速」已開啟。';return;}
const gl=renderer.getContext();
if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')){
 $('start').innerHTML='<div class="menu"><h1>無法<em>啟動</em></h1><p>此版本需要 WebGL2 與浮點渲染目標。請更新 Chrome／Edge，並在瀏覽器設定開啟硬體加速。</p></div>';return;
}
renderer.extensions.get('OES_texture_float_linear');
renderer.autoClear=false;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.info.autoReset=false;
worldEl.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.matrixWorldAutoUpdate=true;
const transparentScene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,900);camera.rotation.order='YXZ';
const clamp=(v,a,b)=>v<a?a:v>b?b:v,clamp01=v=>clamp(v,0,1),smooth=(v,a,b)=>{const t=clamp01((v-a)/(b-a));return t*t*(3-2*t);};
const fade=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;

/* ───── 方塊定義 ───── */
const BLOCK={AIR:0,GRASS:1,DIRT:2,STONE:3,LOG:4,LEAF:5,WATER:6,SAND:7,PLANK:8,BERRY:9,TABLE:10,CAMPFIRE:11,GLASS:12,ROOF:13,SNOW:14,MUD:15,PATH:16,DOOR:17,CHEST:18,LAMP:19,PINE_LEAF:20,CACTUS:21,CROP:22,REED:23,COOKED_BERRY:24,
 IRON:27,GOLD:28,COPPER:29,CUT_COPPER:30,OXIDIZED_COPPER:31,NETHERITE:32,DIAMOND:33,EMERALD:34,REDSTONE:35,COAL:36,
 COBBLE:37,STONE_BRICKS:38,BRICKS:39,QUARTZ:40,SANDSTONE:41,OBSIDIAN:42,BASALT:43,GRAVEL:44,CLAY:45,TERRACOTTA:46,ICE:47,MOSS:48,
 BIRCH_PLANKS:49,SPRUCE_PLANKS:50,DARK_OAK_PLANKS:51,RED_WOOL:52,BLUE_WOOL:53,WHITE_WOOL:54,BOOKSHELF:55,GLOWSTONE:56,SEA_LANTERN:57,TORCH:58,SOUL_TORCH:59,
 LAPIS:60,IRON_ORE:61,GOLD_ORE:62,DIAMOND_ORE:63,DEEPSLATE:64,BLACKSTONE:65,
 BIRCH_LOG:69,BIRCH_LEAF:70,JUNGLE_LOG:71,JUNGLE_LEAF:72,CHERRY_LOG:73,CHERRY_LEAF:74,ACACIA_LOG:75,ACACIA_LEAF:76,RED_SAND:77,LAVA:78,MAGMA:79,
 SNOW_LEAF:81,PACKED_ICE:82,ORANGE_CLAY:83,MUSHROOM_CAP:84,MUSHROOM_STEM:85,GLOW_SHROOM:86,COAL_ORE:87,EMERALD_ORE:88,AMETHYST:89,
 POPPY:90,DANDELION:91,BLUEBELL:92,FERN:93,DEAD_BUSH:94,MUSHROOM:95,MYCELIUM:96,VINE:97,TNT:98};
const GRASS_EDGE=25,LOG_END=26,TORCH_FLAME=66,SOUL_FLAME=67,CAMPFIRE_FLAME=68,SNOW_EDGE=80,TILE_COUNT=98;
const names={1:'草地',2:'泥土',3:'石頭',4:'橡木原木',5:'橡樹葉',6:'水',7:'沙子',8:'橡木材',9:'野莓叢',10:'工作台',11:'營火',12:'玻璃',13:'屋瓦',14:'雪',15:'濕地泥',16:'村莊小徑',17:'門',18:'箱子',19:'提燈',20:'松針',21:'仙人掌',22:'作物',23:'蘆葦',24:'烤莓果',
 27:'鐵塊',28:'金塊',29:'銅塊',30:'切製銅塊',31:'氧化銅',32:'獄髓方塊',33:'鑽石方塊',34:'綠寶石方塊',35:'紅石方塊',36:'煤炭方塊',37:'鵝卵石',38:'石磚',39:'紅磚',40:'石英方塊',41:'砂岩',42:'黑曜石',43:'玄武岩',44:'礫石',45:'黏土',46:'陶土',47:'冰塊',48:'苔蘚方塊',49:'樺木材',50:'杉木材',51:'黑橡木材',52:'紅色羊毛',53:'藍色羊毛',54:'白色羊毛',55:'書櫃',56:'螢光石',57:'海燈籠',58:'火把',59:'靈魂火把',60:'青金石方塊',61:'鐵礦',62:'金礦',63:'鑽石礦',64:'深板岩',65:'黑石',
 69:'樺木原木',70:'樺樹葉',71:'叢林原木',72:'叢林樹葉',73:'櫻花原木',74:'櫻花樹葉',75:'相思木原木',76:'相思樹葉',77:'紅沙',78:'熔岩',79:'岩漿塊',81:'覆雪松針',82:'堅冰',83:'橙色陶土',84:'巨菇菌蓋',85:'巨菇菌柄',86:'螢光菇',87:'煤礦',88:'綠寶石礦',89:'紫水晶',90:'罌粟花',91:'蒲公英',92:'藍鈴花',93:'蕨類',94:'枯灌木',95:'紅蘑菇',96:'菌絲土',97:'藤蔓',98:'炸藥'};
const palette={1:0x78a84d,2:0x805a3a,3:0x85867d,4:0x805c37,5:0x4d873d,6:0x4a8fa1,7:0xd2bf86,8:0xb98a52,9:0xc95748,10:0x986f42,11:0xdb6a36,12:0x9bc6c1,13:0x414c49,14:0xe6edf0,15:0x5b4c3e,16:0x987b5b,17:0x6c4a2d,18:0x79502e,19:0xe2ad4e,20:0x315c42,21:0x538c47,22:0x8fae49,23:0x739c70,24:0xc88045,
 27:0xb7c0c5,28:0xeebd3f,29:0xc67a59,30:0xc18567,31:0x5fa18b,32:0x4d4549,33:0x64d2ce,34:0x36b96a,35:0xa32b2a,36:0x303039,37:0x777a70,38:0x8b8e80,39:0x9a5142,40:0xe3ded6,41:0xd3c38a,42:0x282033,43:0x514e53,44:0x8c8079,45:0xa8b0bd,46:0xa76e55,47:0x86bfd7,48:0x698540,49:0xd4b784,50:0x86633c,51:0x63492f,52:0xa83e3e,53:0x425aa3,54:0xd8d7ce,55:0x9e7247,56:0xd4a363,57:0x91cfcb,58:0xe4a253,59:0x63cddb,60:0x385b9e,61:0xba947c,62:0xe2ba53,63:0x62ccb9,64:0x5d5b62,65:0x444049,
 69:0xd6d2c4,70:0x7fa648,71:0x6d5a38,72:0x2f7a2c,73:0x5b3540,74:0xf0a9c4,75:0x7d6e62,76:0x8a9a3c,77:0xb8622f,78:0xff6a1c,79:0x5a2a1c,80:0x805a3a,81:0xdfe9ec,82:0x7fa9dc,83:0xb0632f,84:0xb43a34,85:0xd9cdb6,86:0x5fe0d8,87:0x3a3a3e,88:0x36b96a,89:0x9a68d0,90:0xd23a34,91:0xf0c932,92:0x6a7fe0,93:0x4f8a3c,94:0x8a6a42,95:0xc8413a,96:0x7f6c78,97:0x3f7d33,98:0xb8402e};
const STYLE={27:'metal',28:'metal',29:'metal',30:'metal',31:'patina',32:'metal',33:'gem',34:'gem',35:'gem',36:'stone',37:'cobble',38:'brick',39:'brick',40:'polished',41:'polished',42:'gem',43:'strata',44:'granular',45:'stone',46:'polished',47:'gem',48:'foliage',49:'wood',50:'wood',51:'wood',52:'wool',53:'wool',54:'wool',55:'books',56:'glow',57:'glow',58:'torch',59:'torch',60:'gem',61:'ore',62:'ore',63:'ore',64:'strata',65:'cobble',69:'strata',71:'strata',73:'strata',75:'strata',77:'granular',79:'cobble',82:'gem',83:'polished',84:'granular',85:'strata',87:'ore',88:'ore',89:'gem',96:'granular'};
const blockCatalog=Object.fromEntries(Object.entries(STYLE).map(([id,style])=>[id,[names[id],palette[id],style,names[id]]]));
const inSet=(...ids)=>{const t=new Uint8Array(256);for(const id of ids)t[id]=1;return t;};
const T_LEAF=inSet(5,20,70,72,74,76,81,9),T_PLANT=inSet(22,23,86,90,91,92,93,94,95,97),T_TORCH=inSet(58,59),T_LIQUID=inSet(6,78);
const T_LOG=inSet(4,69,71,73,75);
const isFoliage=id=>T_LEAF[id]===1,isPlant=id=>T_PLANT[id]===1,isTorch=id=>T_TORCH[id]===1;
/** 可穿越的方塊（不參與碰撞） */
const passable=id=>id===0||T_LIQUID[id]===1||T_TORCH[id]===1||T_PLANT[id]===1;
/** 完全遮住相鄰面的方塊 */
const T_OPAQUE=new Uint8Array(256);for(let i=1;i<=TILE_COUNT;i++)T_OPAQUE[i]=(names[i]&&!isFoliage(i)&&!isPlant(i)&&!isTorch(i)&&!T_LIQUID[i]&&i!==BLOCK.GLASS&&i!==BLOCK.CAMPFIRE&&i!==24)?1:0;
T_OPAQUE[BLOCK.LAVA]=0;T_OPAQUE[BLOCK.DOOR]=0;/* 門是薄門板，由 13_doors 繪製 */
const initialSlots=[BLOCK.GRASS,BLOCK.STONE,BLOCK.LOG,BLOCK.PLANK,BLOCK.GLASS,BLOCK.IRON,BLOCK.GOLD,BLOCK.COPPER,BLOCK.TORCH,BLOCK.WATER];
const slots=initialSlots.slice();let selected=0;
const creativeBlocks=Object.keys(names).map(Number).filter(id=>id!==BLOCK.COOKED_BERRY);
/* 發光方塊：[顏色, 強度, 高度] */
const luminousBlocks=new Map([
 [BLOCK.CAMPFIRE,[0xff8c46,97,.73]],[BLOCK.LAMP,[0xffc480,92,1.08]],[BLOCK.TORCH,[0xffa055,68,.72]],[BLOCK.SOUL_TORCH,[0x60cfff,48,.72]],
 [BLOCK.GLOWSTONE,[0xffd48a,135,1.13]],[BLOCK.SEA_LANTERN,[0x9be6ed,128,1.12]],[BLOCK.GLOW_SHROOM,[0x4fe8dc,26,.5]]]);
let seedText='MOSS-07',seed=hashSeed(seedText);
const chunks=new Map(),wanted=new Set(),queue=[],overrides=new Map(),chunkEdits=new Map(),chestStores=new Map(),openDoors=new Map(),villagers=new Map();
let currentChestKey=null,lastChunkX=999999,lastChunkZ=999999,day=1,dayClock=8*3600,gameStarted=false,packOpen=false,gameMode='creative';
const WATER_SOURCE=8,WATER_STEP=.10;
const waterFlows=new Map(),waterPending=new Map(),waterDirtyChunks=new Map(),torchMounts=new Map();
const savePrefix='blockwild-v2:';
let worldDirty=false,lastSave=0,waterStepTime=0;
const horizontalWaterNeighbors=[[1,0],[-1,0],[0,1],[0,-1]];
const startingInventory={[BLOCK.DIRT]:24,[BLOCK.STONE]:18,[BLOCK.LOG]:6,[BLOCK.PLANK]:12,[BLOCK.SAND]:8,[BLOCK.BERRY]:3};
const inventory={...startingInventory};

/* ───── 雜訊 ───── */
function hashSeed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
function rand2(x,z,salt=0){let n=(seed^Math.imul((x+salt)|0,374761393)^Math.imul((z-salt)|0,668265263))>>>0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;}
function rand3(x,y,z,salt=0){let n=(seed^Math.imul((x+salt)|0,374761393)^Math.imul((z-salt)|0,668265263)^Math.imul((y+salt*7)|0,2147483629))>>>0;n=Math.imul(n^(n>>>13),1274126177);return((n^(n>>>16))>>>0)/4294967295;}
function noise(x,z){const ix=Math.floor(x),iz=Math.floor(z),fx=fade(x-ix),fz=fade(z-iz);return mix(mix(rand2(ix,iz,131),rand2(ix+1,iz,131),fx),mix(rand2(ix,iz+1,131),rand2(ix+1,iz+1,131),fx),fz)*2-1;}
function fbm(x,z,n=4){let v=0,a=.5,f=1,total=0;for(let i=0;i<n;i++){v+=noise(x*f,z*f)*a;total+=a;f*=2.02;a*=.5;}return v/total;}
function noise3(x,y,z,s){const ix=Math.floor(x),iy=Math.floor(y),iz=Math.floor(z),fx=fade(x-ix),fy=fade(y-iy),fz=fade(z-iz);
 const a=mix(mix(rand3(ix,iy,iz,s),rand3(ix+1,iy,iz,s),fx),mix(rand3(ix,iy+1,iz,s),rand3(ix+1,iy+1,iz,s),fx),fy);
 const b=mix(mix(rand3(ix,iy,iz+1,s),rand3(ix+1,iy,iz+1,s),fx),mix(rand3(ix,iy+1,iz+1,s),rand3(ix+1,iy+1,iz+1,s),fx),fy);return mix(a,b,fz)*2-1;}

/* ───── 生態系：tint=草色、fog=霧濃度倍率、mist=濕氣、tree=樹種與密度 ───── */
const BIOMES={
 ocean:{zh:'蔚藍海洋',en:'BLUE OCEAN',map:0x2f6f9a,tint:0x7cab58,top:BLOCK.SAND,under:BLOCK.SAND,fog:1},
 warm_ocean:{zh:'珊瑚暖海',en:'WARM OCEAN',map:0x35a0ab,tint:0x7cab58,top:BLOCK.SAND,under:BLOCK.SAND,fog:.8},
 frozen_ocean:{zh:'冰封海域',en:'FROZEN OCEAN',map:0x9cc6e0,tint:0x8aa88a,top:BLOCK.GRAVEL,under:BLOCK.GRAVEL,fog:1.5,cold:1},
 river:{zh:'蜿蜒河流',en:'RIVER',map:0x4a8fc0,tint:0x7cab58,top:BLOCK.SAND,under:BLOCK.CLAY,fog:1.3},
 shore:{zh:'碧水海岸',en:'BLUEWATER COAST',map:0xe4d59c,tint:0x86b05a,top:BLOCK.SAND,under:BLOCK.SAND,fog:.9},
 snow_shore:{zh:'雪岸',en:'SNOWY SHORE',map:0xdfe8ea,tint:0x8aa88a,top:BLOCK.SNOW,under:BLOCK.GRAVEL,fog:1.4,cold:1},
 meadow:{zh:'翠綠草原',en:'MEADOWLANDS',map:0x83b451,tint:0x86b84e,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.8,tree:['oak',.16],flower:.03,grass:1},
 flower:{zh:'繁花原野',en:'FLOWER FIELDS',map:0xc7b84d,tint:0x92bf55,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.8,tree:['oak',.1],flower:.17,grass:1.1},
 forest:{zh:'橡木林地',en:'OAK FOREST',map:0x4f8a3a,tint:0x74a544,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.3,tree:['oak',.8],flower:.02,fern:.02,grass:1},
 birch:{zh:'樺木林',en:'BIRCH WOODS',map:0x95b765,tint:0x8bb552,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.1,tree:['birch',.75],flower:.04,grass:1},
 cherry:{zh:'櫻花谷',en:'CHERRY GROVE',map:0xf0aec6,tint:0x93bd63,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.1,tree:['cherry',.62],flower:.06,grass:.9},
 pine:{zh:'松林',en:'PINEWOOD',map:0x3c6a4a,tint:0x6b9050,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.6,tree:['pine',.78],fern:.07,grass:.8},
 marsh:{zh:'蘆葦沼澤',en:'REEDFEN MARSH',map:0x5b6b43,tint:0x5f7a3a,top:BLOCK.MUD,under:BLOCK.MUD,fog:3.4,mist:1,tree:['swamp',.42],reed:.09,shroom:.02,grass:.6},
 rainforest:{zh:'熱帶雨林',en:'RAINFOREST',map:0x1f7a2a,tint:0x4fa52e,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:2.4,mist:1,tree:['jungle',.9],fern:.16,flower:.02,grass:1.4},
 savanna:{zh:'稀樹草原',en:'SAVANNA',map:0xb8a84e,tint:0xb5a950,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.7,tree:['acacia',.2],bush:.01,grass:1.2},
 desert:{zh:'烈日沙丘',en:'SUNSCORCHED DUNES',map:0xe2c377,tint:0xb5a950,top:BLOCK.SAND,under:BLOCK.SANDSTONE,fog:.6,hot:1,tree:['cactus',.22],bush:.012},
 badlands:{zh:'赤岩惡地',en:'BADLANDS',map:0xb8622f,tint:0xa99a4a,top:BLOCK.RED_SAND,under:BLOCK.TERRACOTTA,fog:.7,hot:1,tree:['cactus',.1],bush:.016},
 snowfield:{zh:'無垠雪原',en:'SNOWFIELDS',map:0xeef4f6,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.DIRT,fog:1.5,cold:1,tree:['snowpine',.09]},
 snowtaiga:{zh:'雪松針葉林',en:'SNOWY TAIGA',map:0xb9cfd2,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.DIRT,fog:1.9,cold:1,tree:['snowpine',.74]},
 icespikes:{zh:'冰刺荒原',en:'ICE SPIKES',map:0xa9d4f0,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.PACKED_ICE,fog:1.7,cold:1,tree:['spike',.5]},
 alpine:{zh:'霜峰',en:'FROSTPEAKS',map:0xffffff,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.STONE,fog:1.3,cold:1,tree:['snowpine',.06]},
 cliffs:{zh:'裸岩山地',en:'STONE CLIFFS',map:0x8d8d88,tint:0x82a052,top:BLOCK.STONE,under:BLOCK.STONE,fog:1,tree:['pine',.05]},
 volcanic:{zh:'火山荒原',en:'VOLCANIC WASTES',map:0x4a2c2a,tint:0x7a7440,top:BLOCK.BASALT,under:BLOCK.BLACKSTONE,fog:2.2,ash:1,hot:1,tree:['dead',.08]},
 mushroom:{zh:'巨菇秘境',en:'MUSHROOM VALE',map:0x8f6a86,tint:0x8a7f90,top:BLOCK.MYCELIUM,under:BLOCK.DIRT,fog:2.2,mist:1,tree:['shroom',.5],shroom:.07}
};
for(const [k,b] of Object.entries(BIOMES)){b.key=k;b.tintRGB=[(b.tint>>16)&255,(b.tint>>8)&255,b.tint&255];}
const colKey=(x,z)=>(x+1048576)*2097152+(z+1048576);
let columnCache=new Map(),columnOld=new Map();
/** 單一直行的氣候與高度；兩代快取避免逐筆淘汰的開銷 */
function column(x,z){
 const key=colKey(x,z);let c=columnCache.get(key);if(c)return c;
 c=columnOld.get(key);
 if(!c)c=computeColumn(x,z);
 if(columnCache.size>50000){columnOld=columnCache;columnCache=new Map();}
 columnCache.set(key,c);return c;
}
function computeColumn(x,z){
 const X=x+fbm(x*.021+18,z*.021-34,2)*7,Z=z+fbm(x*.021-61,z*.021+19,2)*7;
 const cont=fbm(X*.0062+3.7,Z*.0062-1.3,4)*2+.22;
 const temp=fbm(X*.0036+90,Z*.0036+17,2)*1.3+.03,moist=fbm(X*.0040-70,Z*.0040+51,2)*1.35+.07;
 const land=smooth(cont,-.62,-.22),mount=smooth(fbm(X*.0082-11,Z*.0082+8,3)*2,.12,.8)*land;
 const ridge=Math.max(0,1-Math.abs(fbm(X*.021+47,Z*.021-24,4)*1.9)),hill=fbm(X*.036,Z*.036,4);
 let h=mix(-7.5,5.2,land)+Math.max(0,cont)*2.6+hill*(2.4+land*1.7)+mount*(5+ridge*ridge*31);
 const special=fbm(X*.0050+310,Z*.0050-270,2)*2.1;
 const dune=smooth(temp,.22,.45)*smooth(-moist,.08,.35)*land*(1-mount);
 if(dune>0)h+=dune*(1-Math.abs(Math.sin(X*.085+fbm(X*.02,Z*.02,2)*4)))*4.2;
 const mesa=smooth(temp,.24,.4)*smooth(moist,-.2,-.08)*(1-smooth(moist,.12,.24))*land*(1-mount*.6);
 if(mesa>0){const m=smooth(fbm(X*.024+9,Z*.024-5,3)*2,-.05,.2);h+=mesa*Math.floor(m*3.99)*3.2;}
 const rv=Math.abs(fbm(X*.0052+200,Z*.0052-90,3)),riverMask=(1-smooth(rv,.012,.05))*land*(1-smooth(mount,.12,.4));
 h=mix(h,Math.min(h,SEA-2.4),riverMask);
 const volcano=special>.98&&land>.8;
 if(volcano)h+=smooth(special,.98,1.3)*7;
 h=clamp(Math.floor(h),MIN_Y+4,48);
 const ta=temp-Math.max(0,h-13)*.034;let b;
 if(h<=SEA-1)b=riverMask>.35?'river':temp<-.4?'frozen_ocean':temp>.35?'warm_ocean':'ocean';
 else if(h<=SEA+1&&riverMask<.2&&land<.9)b=temp<-.4?'snow_shore':'shore';
 else if(volcano)b='volcanic';
 else if(special<-1.02)b='mushroom';
 else if(h>=25)b=ta<.02?'alpine':'cliffs';
 else if(ta<-.36)b=moist<-.42?'icespikes':moist<.02?'snowfield':'snowtaiga';
 else if(ta<-.12)b=moist<-.3?'meadow':'pine';
 else if(ta<.24)b=special>.5?'cherry':moist<-.36?'flower':moist<-.08?'meadow':moist<.16?'birch':moist<.4||h>SEA+5?'forest':'marsh';
 else b=moist<-.16?'desert':moist<.06?'badlands':moist<.24?'savanna':'rainforest';
 return{h,b,t:temp,m:moist,r:riverMask};
}
function heightBlock(x,z){return column(x,z).h;}
function moisture(x,z){return clamp01(column(x,z).m*.5+.5);}
function biomeCode(x,z){return column(x,z).b;}
function biomeAt(x,z){return BIOMES[biomeCode(x,z)].zh;}
function surfaceBlock(x,z){return BIOMES[column(x,z).b].top;}
/** 洞穴：兩組 3D 雜訊的等值面交集（隧道）加上深層大空洞 */
function caveAt(x,y,z,top){
 if(y<=MIN_Y+1||y>top)return false;
 if(top<=SEA+2&&y>top-5)return false;
 const a=noise3(x*.085,y*.12,z*.085,17);if(Math.abs(a)<.13){const b=noise3(x*.085+40,y*.12,z*.085-9,91);if(Math.abs(b)<.13)return y<top-1||a>.02;}
 return y<top-7&&noise3(x*.05,y*.09,z*.05,53)>.56;
}
const strataColors=[BLOCK.TERRACOTTA,BLOCK.ORANGE_CLAY,BLOCK.TERRACOTTA,BLOCK.RED_SAND,BLOCK.ORANGE_CLAY,BLOCK.CLAY,BLOCK.TERRACOTTA,BLOCK.BRICKS];
function groundLayer(x,y,z,top,biome){
 const b=BIOMES[biome];
 if(y===top)return b.top;
 if(biome==='badlands'&&y>SEA-2)return strataColors[(y+64)%strataColors.length]===BLOCK.BRICKS?BLOCK.ORANGE_CLAY:strataColors[(y+64)%strataColors.length];
 if(y>top-4)return b.under;
 const v=rand3(x>>1,y>>1,z>>1,961);
 if(y<=-4&&v>.988)return BLOCK.DIAMOND_ORE;
 if(y<=0&&v>.97&&v<=.988)return BLOCK.GOLD_ORE;
 if(v>.945&&v<=.97)return BLOCK.IRON_ORE;
 if(v<.035)return BLOCK.COAL_ORE;
 if(top>24&&v>.935&&v<=.945)return BLOCK.EMERALD_ORE;
 if(biome==='volcanic')return v>.9?BLOCK.MAGMA:BLOCK.BASALT;
 if(y<2&&noise3(x*.11,y*.11,z*.11,777)>.7)return BLOCK.AMETHYST;
 return y<-3?BLOCK.DEEPSLATE:BLOCK.STONE;
}
function terrainBlockAt(x,y,z){
 if(y<MIN_Y)return BLOCK.AIR;
 const c=column(x,z);
 if(y===MIN_Y)return BLOCK.OBSIDIAN;
 if(y<=c.h){if(caveAt(x,y,z,c.h))return y<=MIN_Y+3?BLOCK.LAVA:BLOCK.AIR;return groundLayer(x,y,z,c.h,c.b);}
 return y<=SEA?(y===SEA&&(BIOMES[c.b].cold)?BLOCK.ICE:BLOCK.WATER):BLOCK.AIR;
}
function coordKey(x,y,z){return x+','+y+','+z;}
function chunkKey(cx,cz){return cx+','+cz;}
function blockCoordinates(key){const a=key.indexOf(','),b=key.indexOf(',',a+1);return[Number(key.slice(0,a)),Number(key.slice(a+1,b)),Number(key.slice(b+1))];}

/* 區塊資料：24×24×96 的位元組陣列（四周各留 4 格），取代原本以字串為鍵的 Map */
const PAD=4,GW=CS+PAD*2;
class Grid{
 constructor(cx,cz){this.x0=cx*CS-PAD;this.z0=cz*CS-PAD;this.d=new Uint8Array(GW*GW*WORLD_H);}
 get(x,y,z){y-=MIN_Y;x-=this.x0;z-=this.z0;return y<0||y>=WORLD_H||x<0||z<0||x>=GW||z>=GW?0:this.d[(z*GW+x)*WORLD_H+y];}
 set(x,y,z,t){y-=MIN_Y;x-=this.x0;z-=this.z0;if(y>=0&&y<WORLD_H&&x>=0&&z>=0&&x<GW&&z<GW)this.d[(z*GW+x)*WORLD_H+y]=t;}
}

/* ───── 樹木與植被 ───── */
const TREE_CELL=6;
function treeCell(tx,tz){
 const x=tx*TREE_CELL+Math.floor(rand2(tx,tz,921)*TREE_CELL),z=tz*TREE_CELL+Math.floor(rand2(tx,tz,411)*TREE_CELL),c=column(x,z),spec=BIOMES[c.b].tree;
 if(!spec||c.h<=SEA||rand2(tx,tz,740)>spec[1]*.86)return null;
 if(caveAt(x,c.h,z,c.h))return null;
 for(const s of structuresNear(x,z))if(Math.hypot(s.x-x,s.z-z)<s.clear)return null;
 return{x,z,top:c.h,kind:spec[0],r:rand2(tx,tz,1601),r2:rand2(tx,tz,1701)};
}
function growTree(tr,map){
 const {x,z,top,kind,r,r2}=tr,soft=(px,py,pz,t)=>{if(!map.get(px,py,pz))map.set(px,py,pz,t);},put=(px,py,pz,t)=>map.set(px,py,pz,t);
 const blob=(bx,by,bz,rad,ry,leaf,cut=.35)=>{const n=Math.ceil(rad);for(let dy=-Math.ceil(ry);dy<=Math.ceil(ry);dy++)for(let dz=-n;dz<=n;dz++)for(let dx=-n;dx<=n;dx++){const d=(dx*dx+dz*dz)/(rad*rad)+dy*dy/(ry*ry);if(d<=1&&(d<.62||rand3(bx+dx,by+dy,bz+dz,271)>cut))soft(bx+dx,by+dy,bz+dz,leaf);}};
 if(kind==='cactus'){const h=2+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.CACTUS);if(h>3&&r2>.4)put(x+1,top+3,z,BLOCK.CACTUS);return;}
 if(kind==='spike'){const h=4+Math.floor(r*r*14),rad=1+Math.floor(r*1.7);for(let i=0;i<=h;i++){const w=Math.round(rad*(1-i/h));for(let dz=-w;dz<=w;dz++)for(let dx=-w;dx<=w;dx++)if(Math.abs(dx)+Math.abs(dz)<=w+.5)put(x+dx,top+i,z+dz,rand3(x+dx,i,z+dz,5)>.3?BLOCK.PACKED_ICE:BLOCK.ICE);}return;}
 if(kind==='dead'){const h=3+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.ACACIA_LOG);if(r2>.5)put(x+1,top+h-1,z,BLOCK.ACACIA_LOG);else put(x,top+h-1,z-1,BLOCK.ACACIA_LOG);return;}
 if(kind==='shroom'){const h=4+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.MUSHROOM_STEM);const rad=2+Math.floor(r2*2);for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++){const edge=Math.max(Math.abs(dx),Math.abs(dz))===rad,corner=Math.abs(dx)===rad&&Math.abs(dz)===rad;if(!corner)put(x+dx,top+h+(edge?0:1),z+dz,(rand2(x+dx,z+dz,88)>.9)?BLOCK.GLOWSTONE:BLOCK.MUSHROOM_CAP);}return;}
 if(kind==='pine'||kind==='snowpine'){
  const h=7+Math.floor(r*6),leaf=kind==='pine'?BLOCK.PINE_LEAF:BLOCK.SNOW_LEAF;for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);
  for(let i=2;i<=h+1;i++){const t=(h+1-i)/(h-1),w=clamp(Math.round(t*2.6+(Math.abs(h-i)%2)*.7),0,3);for(let dz=-w;dz<=w;dz++)for(let dx=-w;dx<=w;dx++)if(dx*dx+dz*dz<=w*w+.6)soft(x+dx,top+i,z+dz,leaf);}
  soft(x,top+h+2,z,leaf);return;}
 if(kind==='jungle'){
  const giant=r2>.72,h=giant?13+Math.floor(r*7):7+Math.floor(r*5),w=giant?1:0;
  for(let i=1;i<=h;i++)for(let dz=0;dz<=w;dz++)for(let dx=0;dx<=w;dx++)put(x+dx,top+i,z+dz,BLOCK.JUNGLE_LOG);
  if(giant){for(const [dx,dz] of [[-1,0],[2,1],[0,2],[1,-1]])for(let i=0;i<=1+Math.floor(rand2(x+dx,z+dz,9)*2);i++)put(x+dx,top+i,z+dz,BLOCK.JUNGLE_LOG);
   blob(x-2,top+Math.floor(h*.62),z+1,2.3,1.2,BLOCK.JUNGLE_LEAF);blob(x+3,top+Math.floor(h*.74),z-1,2.2,1.2,BLOCK.JUNGLE_LEAF);}
  const rad=giant?4.4:3.3;blob(x,top+h,z,rad,giant?2.3:1.9,BLOCK.JUNGLE_LEAF,.25);
  for(let k=0;k<(giant?9:4);k++){const a=rand2(x+k,z,33)*6.283,d=rad-.6,vx=x+Math.round(Math.cos(a)*d),vz=z+Math.round(Math.sin(a)*d),len=2+Math.floor(rand2(x,z+k,34)*5);let on=false;
   for(let y=top+h+1;y>top+h-len-2&&y>top+1;y--){const b=map.get(vx,y,vz);if(b===BLOCK.JUNGLE_LEAF)on=true;else if(on&&b===0)map.set(vx,y,vz,BLOCK.VINE);else if(b)break;}}
  return;}
 if(kind==='acacia'){const h=4+Math.floor(r*3),dx=r2>.5?1:-1,dz=r>.5?1:0;for(let i=1;i<=h-2;i++)put(x,top+i,z,BLOCK.ACACIA_LOG);put(x+dx,top+h-1,z+dz,BLOCK.ACACIA_LOG);put(x+dx*2,top+h,z+dz,BLOCK.ACACIA_LOG);put(x,top+h-1,z,BLOCK.ACACIA_LOG);
  blob(x+dx*2,top+h+1,z+dz,3.6,.9,BLOCK.ACACIA_LEAF,.1);blob(x-dx,top+h,z-dz,2.1,.7,BLOCK.ACACIA_LEAF,.1);return;}
 if(kind==='birch'){const h=6+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.BIRCH_LOG);blob(x,top+h-1,z,2.4,2.6,BLOCK.BIRCH_LEAF);return;}
 if(kind==='cherry'){const h=5+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.CHERRY_LOG);const s=r2>.5?1:-1;put(x+s,top+h-1,z,BLOCK.CHERRY_LOG);put(x+s*2,top+h,z,BLOCK.CHERRY_LOG);put(x,top+h-2,z-s,BLOCK.CHERRY_LOG);
  blob(x+s,top+h+1,z,4,1.9,BLOCK.CHERRY_LEAF,.3);blob(x-s,top+h,z-s,2.6,1.4,BLOCK.CHERRY_LEAF,.3);return;}
 if(kind==='swamp'){const h=5+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);blob(x,top+h,z,3.4,1.4,BLOCK.LEAF,.2);for(let k=0;k<5;k++){const a=rand2(x+k,z,35)*6.283,vx=x+Math.round(Math.cos(a)*3),vz=z+Math.round(Math.sin(a)*3);for(let i=0;i<3;i++)if(map.get(vx,top+h+1-i,vz)===BLOCK.LEAF||map.get(vx,top+h+1-i,vz)===BLOCK.VINE)soft(vx,top+h-i,vz,BLOCK.VINE);}return;}
 /* 橡樹 */
 const h=4+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);blob(x,top+h,z,r2>.8?3.4:2.7,2.1,BLOCK.LEAF);
 if(r2<.13)for(let k=0;k<5;k++){const vx=x+Math.round(rand2(x+k,z,36)*4-2),vz=z+Math.round(rand2(x,z+k,37)*4-2);if(map.get(vx,top+h,vz)===BLOCK.LEAF)put(vx,top+h,vz,BLOCK.BERRY);}
}
function plantAt(x,z,b){
 const r=rand2(x,z,2203),k=rand2(x,z,2207);let a=0;
 if(b.flower&&r<(a+=b.flower)&&noise(x*.13,z*.13)>-.35)return[BLOCK.POPPY,BLOCK.DANDELION,BLOCK.BLUEBELL][Math.floor(clamp01(noise(x*.06+5,z*.06)*.9+.5+(k-.5)*.4)*2.99)];
 if(b.fern&&r<(a+=b.fern))return BLOCK.FERN;
 if(b.reed&&r<(a+=b.reed))return BLOCK.REED;
 if(b.bush&&r<(a+=b.bush))return BLOCK.DEAD_BUSH;
 if(b.shroom&&r<(a+=b.shroom))return k>.55?BLOCK.GLOW_SHROOM:BLOCK.MUSHROOM;
 return 0;
}

/* ───── 村莊與地標 ───── */
const VILLAGE_BIOMES=new Set(['meadow','pine','flower','savanna','snowfield','cherry','birch']);
const villageCache=new Map(),landmarkCache=new Map();
function flatness(x,z,r){let lo=99,hi=-99;for(let dz=-r;dz<=r;dz+=r)for(let dx=-r;dx<=r;dx+=r){const h=heightBlock(x+dx,z+dz);if(h<lo)lo=h;if(h>hi)hi=h;}return[hi-lo,lo];}
function villageSpec(cx,cz){
 const key=chunkKey(cx,cz);if(villageCache.has(key))return villageCache.get(key);
 let out=null;
 if(rand2(cx,cz,3271)<.42||(cx===-1&&cz===-1))for(let i=0;i<10;i++){
  const x=cx*72+20+Math.floor(rand2(cx*7+i,cz,4411+i)*33),z=cz*72+20+Math.floor(rand2(cx,cz*7+i,5521+i)*33),c=column(x,z);
  if(c.h<=SEA+1||!VILLAGE_BIOMES.has(c.b))continue;
  const [spread,lo]=flatness(x,z,12);if(spread<=4&&lo>SEA){out={x,z,base:c.h,biome:c.b,clear:18};break;}
 }
 villageCache.set(key,out);return out;
}
const LANDMARKS={desert:'pyramid',badlands:'pyramid',rainforest:'temple',snowfield:'igloo',snowtaiga:'igloo',icespikes:'igloo',alpine:'tower',cliffs:'tower',forest:'ruin',birch:'ruin',meadow:'tower',cherry:'shrine',pine:'ruin',flower:'shrine',marsh:'ruin',savanna:'tower',volcanic:'obelisk',mushroom:'ruin'};
const landmarkNames={pyramid:'沙漠金字塔',temple:'雨林神殿',igloo:'冰屋營地',tower:'瞭望塔',ruin:'苔蘚遺跡',shrine:'櫻花神社',obelisk:'黑曜方尖碑'};
function landmarkSpec(cx,cz){
 const key=chunkKey(cx,cz);if(landmarkCache.has(key))return landmarkCache.get(key);
 let out=null;
 if(rand2(cx,cz,8123)<.72)for(let i=0;i<5;i++){
  const x=cx*88+14+Math.floor(rand2(cx*5+i,cz,8200+i)*60),z=cz*88+14+Math.floor(rand2(cx,cz*5+i,8300+i)*60),c=column(x,z),kind=LANDMARKS[c.b];
  if(!kind||c.h<=SEA+1)continue;const [spread,lo]=flatness(x,z,5);if(spread>(kind==='tower'||kind==='obelisk'?9:4)||lo<=SEA)continue;
  let near=false;for(let vz=Math.floor((z-34)/72);vz<=Math.floor((z+34)/72);vz++)for(let vx=Math.floor((x-34)/72);vx<=Math.floor((x+34)/72);vx++){const v=villageSpec(vx,vz);if(v&&Math.hypot(v.x-x,v.z-z)<34)near=true;}
  if(near)continue;out={x,z,base:c.h,kind,biome:c.b,clear:kind==='pyramid'?12:9,id:key};break;
 }
 landmarkCache.set(key,out);return out;
}
function structuresNear(x,z){
 const out=[];
 for(let vz=Math.floor((z-20)/72);vz<=Math.floor((z+20)/72);vz++)for(let vx=Math.floor((x-20)/72);vx<=Math.floor((x+20)/72);vx++){const v=villageSpec(vx,vz);if(v)out.push(v);}
 for(let vz=Math.floor((z-14)/88);vz<=Math.floor((z+14)/88);vz++)for(let vx=Math.floor((x-14)/88);vx<=Math.floor((x+14)/88);vx++){const v=landmarkSpec(vx,vz);if(v)out.push(v);}
 return out;
}
function buildLandmark(s,put){
 const {x,z,base:g,kind}=s,box=(x0,y0,z0,x1,y1,z1,t)=>{for(let y=y0;y<=y1;y++)for(let c=z0;c<=z1;c++)for(let a=x0;a<=x1;a++)put(x+a,g+y,z+c,typeof t==='function'?t(a,y,c):t);};
 const mossy=(a,b,c)=>rand3(x+a,b,z+c,61)>.62?BLOCK.MOSS:rand3(x+a,b,z+c,62)>.5?BLOCK.COBBLE:BLOCK.STONE_BRICKS;
 if(kind==='pyramid'){for(let i=0;i<=8;i++)box(-9+i,i,-9+i,9-i,i,9-i,(a,b,c)=>(i%3===2&&(Math.abs(a)===9-i||Math.abs(c)===9-i))?BLOCK.CUT_COPPER:BLOCK.SANDSTONE);box(-3,1,-3,3,4,3,0);box(-1,1,4,1,3,9,0);put(x,g+1,z-2,BLOCK.CHEST);put(x-2,g+1,z-2,BLOCK.LAMP);put(x+2,g+1,z-2,BLOCK.LAMP);put(x,g+9,z,BLOCK.GOLD);}
 else if(kind==='temple'){for(let i=0;i<4;i++)box(-7+i,i*2-2,-7+i,7-i,i*2+1,7-i,mossy);box(-3,3,-3,3,6,3,0);box(-1,3,3,1,5,7,0);for(let i=0;i<6;i++)box(-1,i-1,9-i,1,i-1,9-i,BLOCK.STONE_BRICKS);put(x,g+3,z-3,BLOCK.CHEST);put(x-3,g+3,z-3,BLOCK.GLOWSTONE);put(x+3,g+3,z-3,BLOCK.GLOWSTONE);put(x,g+8,z,BLOCK.EMERALD);}
 else if(kind==='igloo'){for(let dy=0;dy<=4;dy++)for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){const d=Math.hypot(dx,dy*1.05,dz);if(d<4.4)put(x+dx,g+1+dy,z+dz,d>3.3?(dy===2&&Math.abs(dz)<1?BLOCK.ICE:BLOCK.SNOW):0);}box(-1,1,3,1,3,6,BLOCK.SNOW);box(0,1,3,0,2,6,0);put(x,g+1,z,BLOCK.CAMPFIRE);put(x-2,g+1,z-1,BLOCK.CHEST);put(x+2,g+1,z-1,BLOCK.LAMP);}
 else if(kind==='tower'){box(-3,-3,-3,3,0,3,BLOCK.COBBLE);box(-3,1,-3,3,11,3,(a,b,c)=>Math.abs(a)===3||Math.abs(c)===3?(Math.abs(a)===3&&Math.abs(c)===3?BLOCK.LOG:b%4===3&&(a===0||c===0)?0:BLOCK.STONE_BRICKS):0);box(0,1,3,0,2,3,0);box(-4,12,-4,4,12,4,BLOCK.PLANK);box(-4,13,-4,4,13,4,(a,b,c)=>(Math.abs(a)===4||Math.abs(c)===4)&&(a+c)%2===0?BLOCK.STONE_BRICKS:0);
  const ring=[[-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],[2,-1],[2,0],[2,1],[2,2],[1,2],[0,2],[-1,2],[-2,2],[-2,1],[-2,0],[-2,-1]];for(let i=0;i<13;i++){const [a,c]=ring[(i+9)%16];put(x+a,g+i,z+c,i?BLOCK.PLANK:BLOCK.COBBLE);if(i===12)for(const [q,w] of [ring[(i+8)%16],ring[(i+7)%16],ring[(i+9)%16]])put(x+q,g+12,z+w,0);}
  put(x+a0(ring,12)[0],g+11,z+a0(ring,12)[1],BLOCK.PLANK);put(x+3,g+13,z+3,BLOCK.CHEST);put(x-3,g+13,z-3,BLOCK.LAMP);put(x+3,g+13,z-3,BLOCK.LAMP);}
 else if(kind==='shrine'){box(-4,0,-4,4,0,4,BLOCK.STONE_BRICKS);for(const a of [-3,3]){for(let y=1;y<=5;y++)put(x+a,g+y,z+4,BLOCK.RED_WOOL);}box(-5,6,4,5,6,4,BLOCK.RED_WOOL);box(-4,5,4,4,5,4,BLOCK.DARK_OAK_PLANKS);box(-2,1,-3,2,3,0,(a,b,c)=>Math.abs(a)===2||c===-3?BLOCK.DARK_OAK_PLANKS:0);box(-3,4,-4,3,4,1,BLOCK.ROOF);box(-2,5,-3,2,5,0,BLOCK.ROOF);put(x,g+1,z-2,BLOCK.CHEST);put(x-1,g+1,z-2,BLOCK.LAMP);put(x-4,g+1,z+2,BLOCK.LAMP);put(x+4,g+1,z+2,BLOCK.LAMP);}
 else if(kind==='obelisk'){box(-4,-2,-4,4,0,4,BLOCK.BLACKSTONE);box(-1,1,-1,1,12,1,(a,b)=>b%4===0?BLOCK.MAGMA:BLOCK.OBSIDIAN);put(x,g+13,z,BLOCK.REDSTONE);for(const [a,c] of [[-4,-4],[4,-4],[-4,4],[4,4]]){put(x+a,g+1,z+c,BLOCK.BLACKSTONE);put(x+a,g+2,z+c,BLOCK.SOUL_TORCH);}put(x,g+1,z+3,BLOCK.CHEST);}
 else{box(-5,-1,-4,5,0,4,mossy);for(let c=-4;c<=4;c++)for(let a=-5;a<=5;a++)if(Math.abs(a)===5||Math.abs(c)===4){const h=Math.floor(rand2(x+a,z+c,63)*5);for(let y=1;y<=h;y++)put(x+a,g+y,z+c,mossy(a,y,c));}for(const [a,c] of [[-2,-1],[2,-1],[-2,2],[2,2]])for(let y=1;y<=4;y++)if(rand3(x+a,y,z+c,64)>.18)put(x+a,g+y,z+c,BLOCK.QUARTZ);put(x,g+1,z-2,BLOCK.CHEST);put(x+3,g+1,z-2,BLOCK.GLOW_SHROOM);}
}
function a0(r,i){return r[(i+8)%16];}
function buildVillage(v,put,map){
 const {x,z,biome}=v,snow=biome==='snowfield',sav=biome==='savanna';
 const wall=snow?BLOCK.SPRUCE_PLANKS:sav?BLOCK.TERRACOTTA:biome==='birch'?BLOCK.BIRCH_PLANKS:BLOCK.PLANK,post=sav?BLOCK.ACACIA_LOG:biome==='cherry'?BLOCK.CHERRY_LOG:BLOCK.LOG,roof=sav?BLOCK.BRICKS:biome==='cherry'?BLOCK.OXIDIZED_COPPER:BLOCK.ROOF;
 const homes=[[0,0,'home'],[-11,3,'store'],[11,3,'barn'],[0,-12,'inn']];
 for(const [ox,oz,role] of homes){const hx=x+ox,hz=z+oz,base=heightBlock(hx,hz);
  for(let dz=-3;dz<=3;dz++)for(let dx=-3;dx<=3;dx++){for(let y=base-3;y<base;y++)put(hx+dx,y,hz+dz,BLOCK.COBBLE);put(hx+dx,base,hz+dz,wall);
   for(let y=base+1;y<=base+3;y++){const front=dz===3,door=front&&dx===0&&y<=base+2,win=(front&&Math.abs(dx)===2&&y===base+2)||(Math.abs(dx)===3&&dz===0&&y===base+2),w=Math.abs(dx)===3||Math.abs(dz)===3,corner=Math.abs(dx)===3&&Math.abs(dz)===3;put(hx+dx,y,hz+dz,door?BLOCK.DOOR:win?BLOCK.GLASS:corner?post:w?(y===base+1&&!sav?BLOCK.COBBLE:wall):0);}
   for(let y=base+4;y<=base+7;y++)put(hx+dx,y,hz+dz,0);}
  for(let dx=-4;dx<=4;dx++){const ry=base+4+(3-Math.abs(dx));for(let dz=-4;dz<=4;dz++)put(hx+dx,ry,hz+dz,roof);if(Math.abs(dx)<3)for(let y=base+4;y<ry;y++){put(hx+dx,y,hz-3,wall);put(hx+dx,y,hz+3,wall);}}
  for(let y=base+4;y<=base+8;y++)put(hx+2,y,hz-2,BLOCK.BRICKS);
  put(hx+2,base+1,hz-2,BLOCK.LAMP);
  if(role==='home')put(hx-1,base+1,hz-2,BLOCK.CHEST);if(role==='store')put(hx+1,base+1,hz-1,BLOCK.TABLE);if(role==='inn'){put(hx-2,base+1,hz-2,BLOCK.BOOKSHELF);put(hx-1,base+1,hz-2,BLOCK.BOOKSHELF);}}
 const pathTo=(ax,az,bx,bz)=>{const dX=bx-ax,dZ=bz-az,n=Math.max(Math.abs(dX),Math.abs(dZ));for(let i=0;i<=n;i++){const px=Math.round(ax+dX*i/Math.max(1,n)),pz=Math.round(az+dZ*i/Math.max(1,n));for(const o of [0,1])put(px+o,heightBlock(px+o,pz),pz,BLOCK.PATH);}};
 for(const [ox,oz] of homes)pathTo(x,z+5,x+ox,z+oz+4);
 const wx=x+5,wz=z+8,wb=heightBlock(wx,wz);for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)if(Math.abs(dx)===2||Math.abs(dz)===2)put(wx+dx,wb+1,wz+dz,BLOCK.COBBLE);else put(wx+dx,wb+1,wz+dz,BLOCK.WATER);
 for(const [dx,dz] of [[-2,-2],[2,-2],[-2,2],[2,2]]){put(wx+dx,wb+2,wz+dz,post);put(wx+dx,wb+3,wz+dz,post);}for(let dz=-2;dz<=2;dz++)for(let dx=-2;dx<=2;dx++)put(wx+dx,wb+4,wz+dz,roof);
 const fx=x+15,fz=z-5;if(!snow)for(let dz=0;dz<7;dz++)for(let dx=0;dx<4;dx++){const fb=heightBlock(fx+dx,fz+dz);put(fx+dx,fb,fz+dz,BLOCK.MUD);put(fx+dx,fb+1,fz+dz,BLOCK.CROP);}
 for(const [lx,lz] of [[x+5,z+4],[x-5,z-4]]){const g=heightBlock(lx,lz);put(lx,g+1,lz,post);put(lx,g+2,lz,post);put(lx,g+3,lz,BLOCK.LAMP);}
 const cf=heightBlock(x-3,z+8);put(x-3,cf+1,z+8,BLOCK.CAMPFIRE);
}
function populateMap(cx,cz){
 const map=new Grid(cx,cz),d=map.d,minX=map.x0,minZ=map.z0,maxX=minX+GW-1,maxZ=minZ+GW-1;
 for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
  const c=column(x,z),b=BIOMES[c.b],top=c.h,o=((z-minZ)*GW+(x-minX))*WORLD_H-MIN_Y;
  d[o+MIN_Y]=BLOCK.OBSIDIAN;
  for(let y=MIN_Y+1;y<=top;y++)d[o+y]=caveAt(x,y,z,top)?(y<=MIN_Y+3?BLOCK.LAVA:0):groundLayer(x,y,z,top,c.b);
  for(let y=top+1;y<=SEA;y++)d[o+y]=y===SEA&&b.cold?BLOCK.ICE:BLOCK.WATER;
  if(top>SEA&&d[o+top]===b.top){const p=plantAt(x,z,b);if(p)d[o+top+1]=p;}
  /* 洞穴地面的螢光菇 */
  for(let y=MIN_Y+5;y<top-5;y++)if(d[o+y]===0&&d[o+y-1]&&d[o+y-1]!==BLOCK.LAVA&&rand3(x,y,z,404)>.986){d[o+y]=BLOCK.GLOW_SHROOM;}
  /* 火山熔岩池 */
  if(c.b==='volcanic'&&top>SEA+1&&noise(x*.09+7,z*.09)>.52&&d[o+top])d[o+top]=BLOCK.LAVA;
 }
 const lo=v=>Math.floor((v-6)/TREE_CELL),hi=v=>Math.floor((v+6)/TREE_CELL),X0=cx*CS,Z0=cz*CS;
 for(let tz=lo(Z0);tz<=hi(Z0+CS-1);tz++)for(let tx=lo(X0);tx<=hi(X0+CS-1);tx++){const tr=treeCell(tx,tz);if(tr)growTree(tr,map);}
 const put=(px,py,pz,t)=>map.set(px,py,pz,t);
 for(let vz=Math.floor((minZ-20)/72);vz<=Math.floor((maxZ+20)/72);vz++)for(let vx=Math.floor((minX-20)/72);vx<=Math.floor((maxX+20)/72);vx++){const v=villageSpec(vx,vz);if(v)buildVillage(v,put,map);}
 for(let vz=Math.floor((minZ-12)/88);vz<=Math.floor((maxZ+12)/88);vz++)for(let vx=Math.floor((minX-12)/88);vx<=Math.floor((maxX+12)/88);vx++){const v=landmarkSpec(vx,vz);if(v)buildLandmark(v,put);}
 for(let oz=-1;oz<=1;oz++)for(let ox=-1;ox<=1;ox++){const edits=chunkEdits.get(chunkKey(cx+ox,cz+oz));if(edits)for(const [key,t] of edits){const [x,y,z]=blockCoordinates(key);map.set(x,y,z,t);}}
 return map;
}
