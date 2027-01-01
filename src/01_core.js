const THREE=window.THREE;if(!THREE)return;
const worldEl=$('world'),B=4,CS=16,CHUNK=CS*B,/* 世界高度 256 格：Y -124～131。高度必須是 32 的倍數，距離場以 32 格為一組做位元運算 */MIN_Y=-124,WORLD_H=256,/* 舊版的基岩高度：地表高度的下限沿用它，舊存檔的地形才不會變 */OLD_Y=-12,MAX_Y=MIN_Y+WORLD_H-1,SEA=2,EYE=6.4;
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'high-performance',alpha:false,stencil:false});}catch(e){$('bootmsg').textContent='瀏覽器目前無法使用顯示卡。請把 Chrome／Edge 的視窗全部關閉再重新開啟，並確認「使用圖形加速」已開啟。';return;}
const gl=renderer.getContext();
if(!renderer.capabilities.isWebGL2||!renderer.extensions.has('EXT_color_buffer_float')){
 $('start').innerHTML='<div class="menu"><h1>無法<em>啟動</em></h1><p>此版本需要 WebGL2 與浮點渲染目標。請更新 Chrome／Edge，並在瀏覽器設定開啟硬體加速。</p></div>';return;
}
renderer.extensions.get('OES_texture_float_linear');
renderer.autoClear=false;renderer.outputColorSpace=THREE.LinearSRGBColorSpace;renderer.toneMapping=THREE.NoToneMapping;renderer.info.autoReset=false;
if(dx.on)dx.attach(renderer.domElement);else worldEl.appendChild(renderer.domElement);
const scene=new THREE.Scene();scene.matrixWorldAutoUpdate=true;
const transparentScene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(72,innerWidth/innerHeight,.1,2600);camera.rotation.order='YXZ';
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
 69:'樺木原木',70:'樺樹葉',71:'叢林原木',72:'叢林樹葉',73:'櫻花原木',74:'櫻花樹葉',75:'相思木原木',76:'相思樹葉',77:'紅沙',78:'岩漿',79:'岩漿塊',81:'覆雪松針',82:'堅冰',83:'橙色陶土',84:'巨菇菌蓋',85:'巨菇菌柄',86:'螢光菇',87:'煤礦',88:'綠寶石礦',89:'紫水晶',90:'罌粟花',91:'蒲公英',92:'藍鈴花',93:'蕨類',94:'枯灌木',95:'紅蘑菇',96:'菌絲土',97:'藤蔓',98:'炸藥'};
const palette={1:0x78a84d,2:0x805a3a,3:0x85867d,4:0x805c37,5:0x4d873d,6:0x4a8fa1,7:0xd2bf86,8:0xb98a52,9:0xc95748,10:0x986f42,11:0xdb6a36,12:0x9bc6c1,13:0x414c49,14:0xe6edf0,15:0x5b4c3e,16:0x987b5b,17:0x6c4a2d,18:0x79502e,19:0xe2ad4e,20:0x315c42,21:0x538c47,22:0x8fae49,23:0x739c70,24:0xc88045,
 27:0xb7c0c5,28:0xeebd3f,29:0xc67a59,30:0xc18567,31:0x5fa18b,32:0x4d4549,33:0x64d2ce,34:0x36b96a,35:0xa32b2a,36:0x303039,37:0x777a70,38:0x8b8e80,39:0x9a5142,40:0xe3ded6,41:0xd3c38a,42:0x282033,43:0x514e53,44:0x8c8079,45:0xa8b0bd,46:0xa76e55,47:0x86bfd7,48:0x698540,49:0xd4b784,50:0x86633c,51:0x63492f,52:0xa83e3e,53:0x425aa3,54:0xd8d7ce,55:0x9e7247,56:0xd4a363,57:0x91cfcb,58:0xe4a253,59:0x63cddb,60:0x385b9e,61:0xba947c,62:0xe2ba53,63:0x62ccb9,64:0x5d5b62,65:0x444049,
 69:0xd6d2c4,70:0x7fa648,71:0x6d5a38,72:0x2f7a2c,73:0x5b3540,74:0xf0a9c4,75:0x7d6e62,76:0x8a9a3c,77:0xb8622f,78:0xff6a1c,79:0x5a2a1c,80:0x805a3a,81:0xdfe9ec,82:0x7fa9dc,83:0xb0632f,84:0xb43a34,85:0xd9cdb6,86:0x5fe0d8,87:0x3a3a3e,88:0x36b96a,89:0x9a68d0,90:0xd23a34,91:0xf0c932,92:0x6a7fe0,93:0x4f8a3c,94:0x8a6a42,95:0xc8413a,96:0x7f6c78,97:0x3f7d33,98:0xb8402e};
const STYLE={27:'metal',28:'metal',29:'metal',30:'metal',31:'patina',32:'metal',33:'gem',34:'gem',35:'gem',36:'stone',37:'cobble',38:'brick',39:'brick',40:'polished',41:'polished',42:'gem',43:'strata',44:'granular',45:'stone',46:'polished',47:'gem',48:'foliage',49:'wood',50:'wood',51:'wood',52:'wool',53:'wool',54:'wool',55:'books',56:'glow',57:'glow',58:'torch',59:'torch',60:'gem',61:'ore',62:'ore',63:'ore',64:'strata',65:'cobble',69:'strata',71:'strata',73:'strata',75:'strata',77:'granular',79:'cobble',82:'gem',83:'polished',84:'granular',85:'strata',87:'ore',88:'ore',89:'gem',96:'granular'};
const blockCatalog=Object.fromEntries(Object.entries(STYLE).map(([id,style])=>[id,[names[id],palette[id],style,names[id]]]));
const inSet=(...ids)=>{const t=new Uint8Array(512);for(const id of ids)t[id]=1;return t;};
const T_LEAF=inSet(5,20,70,72,74,76,81,9),T_PLANT=inSet(22,23,86,90,91,92,93,94,95,97),T_TORCH=inSet(58,59),T_LIQUID=inSet(6,78);
const T_LOG=inSet(4,69,71,73,75);
const isFoliage=id=>T_LEAF[id]===1,isPlant=id=>T_PLANT[id]===1,isTorch=id=>T_TORCH[id]===1;
/** 可穿越的方塊（不參與碰撞） */
const passable=id=>id===0||T_LIQUID[id]===1||T_TORCH[id]===1||T_PLANT[id]===1||SOFT_B[id]===1;
const SOFT_B=new Uint8Array(512);/* 02_a_blocks 填入：暖簾、提燈等可穿過的方塊 */
/** 完全遮住相鄰面的方塊 */
const T_OPAQUE=new Uint8Array(512);for(let i=1;i<=TILE_COUNT;i++)T_OPAQUE[i]=(names[i]&&!isFoliage(i)&&!isPlant(i)&&!isTorch(i)&&!T_LIQUID[i]&&i!==BLOCK.GLASS&&i!==BLOCK.CAMPFIRE&&i!==24)?1:0;
T_OPAQUE[BLOCK.LAVA]=0;T_OPAQUE[BLOCK.DOOR]=0;/* 門是薄門板，由 13_doors 繪製 */
const initialSlots=[BLOCK.GRASS,BLOCK.STONE,BLOCK.LOG,BLOCK.PLANK,BLOCK.GLASS,BLOCK.IRON,BLOCK.GOLD,BLOCK.COPPER,BLOCK.TORCH,BLOCK.WATER];
const SURV_MODEL={},META_M=new Uint8Array(512),/* 有方向或階段的方塊：值存在這裡，鍵與 overrides 相同 */blockMeta=new Map();
let selected=0;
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
const inventory=makeInvProxy(startingInventory),slots=makeSlotProxy(initialSlots);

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
 meadow:{zh:'翠綠草原',en:'MEADOWLANDS',map:0x83b451,tint:0x86b84e,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.8,tree:['oak',.16],alt:[['cherry',.38],['matsu',.2]],pampas:.02,flower:.03,grass:1},
 flower:{zh:'繁花原野',en:'FLOWER FIELDS',map:0xc7b84d,tint:0x92bf55,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.8,tree:['oak',.12],alt:[['cherry',.7]],flower:.17,grass:1.1},
 forest:{zh:'橡木林地',en:'OAK FOREST',map:0x4f8a3a,tint:0x74a544,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.3,tree:['oak',.8],alt:[['maple',.24],['matsu',.12],['cherry',.06]],grove:.30,flower:.02,fern:.02,grass:1},
 birch:{zh:'樺木林',en:'BIRCH WOODS',map:0x95b765,tint:0x8bb552,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.1,tree:['birch',.75],alt:[['cherry',.22],['maple',.18]],grove:.42,flower:.04,grass:1},
 cherry:{zh:'櫻花谷',en:'CHERRY GROVE',map:0xf0aec6,tint:0x93bd63,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.1,tree:['cherry',.62],alt:[['matsu',.10]],grove:.46,flower:.06,grass:.9},
 pine:{zh:'松林',en:'PINEWOOD',map:0x3c6a4a,tint:0x6b9050,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:1.6,tree:['pine',.78],alt:[['matsu',.42],['maple',.08]],fern:.07,grass:.8},
 marsh:{zh:'蘆葦沼澤',en:'REEDFEN MARSH',map:0x5b6b43,tint:0x5f7a3a,top:BLOCK.MUD,under:BLOCK.MUD,fog:3.4,mist:1,tree:['swamp',.42],alt:[['maple',.14]],reed:.09,shroom:.02,grass:.6},
 rainforest:{zh:'熱帶雨林',en:'RAINFOREST',map:0x1f7a2a,tint:0x4fa52e,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:2.4,mist:1,tree:['jungle',.9],grove:.34,fern:.16,flower:.02,grass:1.4},
 savanna:{zh:'稀樹草原',en:'SAVANNA',map:0xb8a84e,tint:0xb5a950,top:BLOCK.GRASS,under:BLOCK.DIRT,fog:.7,tree:['acacia',.2],alt:[['matsu',.3]],pampas:.05,bush:.01,grass:1.2},
 desert:{zh:'烈日沙丘',en:'SUNSCORCHED DUNES',map:0xe2c377,tint:0xb5a950,top:BLOCK.SAND,under:BLOCK.SANDSTONE,fog:.6,hot:1,tree:['cactus',.22],bush:.012},
 badlands:{zh:'赤岩惡地',en:'BADLANDS',map:0xb8622f,tint:0xa99a4a,top:BLOCK.RED_SAND,under:BLOCK.TERRACOTTA,fog:.7,hot:1,tree:['cactus',.1],bush:.016},
 snowfield:{zh:'無垠雪原',en:'SNOWFIELDS',map:0xeef4f6,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.DIRT,fog:1.5,cold:1,tree:['snowpine',.09]},
 snowtaiga:{zh:'雪松針葉林',en:'SNOWY TAIGA',map:0xb9cfd2,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.DIRT,fog:1.9,cold:1,tree:['snowpine',.74]},
 icespikes:{zh:'冰刺荒原',en:'ICE SPIKES',map:0xa9d4f0,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.PACKED_ICE,fog:1.7,cold:1,tree:['spike',.5]},
 alpine:{zh:'霜峰',en:'FROSTPEAKS',map:0xffffff,tint:0x9cb4a4,top:BLOCK.SNOW,under:BLOCK.STONE,fog:1.3,cold:1,tree:['snowpine',.06]},
 cliffs:{zh:'裸岩山地',en:'STONE CLIFFS',map:0x8d8d88,tint:0x82a052,top:BLOCK.STONE,under:BLOCK.STONE,fog:1,tree:['matsu',.12]},
 volcanic:{zh:'火山荒原',en:'VOLCANIC WASTES',map:0x4a2c2a,tint:0x7a7440,top:BLOCK.BASALT,under:BLOCK.BLACKSTONE,fog:2.2,ash:1,hot:1,tree:['dead',.08]},
 mushroom:{zh:'巨菇秘境',en:'MUSHROOM VALE',map:0x8f6a86,tint:0x8a7f90,top:BLOCK.MYCELIUM,under:BLOCK.DIRT,fog:2.2,mist:1,tree:['shroom',.5],shroom:.07}
};
for(const [k,b] of Object.entries(BIOMES)){b.key=k;b.tintRGB=[(b.tint>>16)&255,(b.tint>>8)&255,b.tint&255];}
/* 地形版本：1＝1.0 版的世界（舊存檔照原樣），2＝火山、湖泊、岩柱、梯田、峽谷與高原，3＝再加上通往地下世界的入口 */let worldGen=4,chunkRev=0,dim=0;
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
function computeColumn(x,z){if(dim)return dimColumn(x,z);const c=baseColumn(x,z);return worldGen>1?volcanoShape(x,z,c):c;}
function baseColumn(x,z){const G2=worldGen>1,q=G2?1.45:1;
 const X=x+fbm(x*.021+18,z*.021-34,2)*7,Z=z+fbm(x*.021-61,z*.021+19,2)*7;
 const cont=fbm(X*.0062+3.7,Z*.0062-1.3,4)*2+.22;
 const temp=fbm(X*.0036*q+90,Z*.0036*q+17,2)*1.3+.03,moist=fbm(X*.0040*q-70,Z*.0040*q+51,2)*1.35+.07;
 const land=smooth(cont,-.62,-.22),mount=smooth(fbm(X*.0082-11,Z*.0082+8,3)*2,.12,.8)*land;
 const ridge=Math.max(0,1-Math.abs(fbm(X*.021+47,Z*.021-24,4)*1.9)),hill=fbm(X*.036,Z*.036,4);
 let h=mix(-7.5,5.2,land)+Math.max(0,cont)*2.6+hill*(2.4+land*1.7)+mount*(5+ridge*ridge*31);
 const special=fbm(X*.0050+310,Z*.0050-270,2)*2.1;
 const dune=smooth(temp,.22,.45)*smooth(-moist,.08,.35)*land*(1-mount);
 if(dune>0)h+=dune*(1-Math.abs(Math.sin(X*.085+fbm(X*.02,Z*.02,2)*4)))*4.2;
 const mesa=smooth(temp,.24,.4)*smooth(moist,-.2,-.08)*(1-smooth(moist,.12,.24))*land*(1-mount*.6);
 if(mesa>0){const m=smooth(fbm(X*.024+9,Z*.024-5,3)*2,-.05,.2);h+=mesa*Math.floor(m*3.99)*3.2;}
 if(G2){h=richTerrain(X,Z,h,land,mount,temp,moist,hill);if(land<.75)h=seaFloor(X,Z,h,land,temp);}
 const rv=Math.abs(fbm(X*.0052+200,Z*.0052-90,3)),riverMask=(1-smooth(rv,.012,.05))*land*(1-smooth(mount,.12,.4));
 h=mix(h,Math.min(h,SEA-2.4),riverMask);
 const volcano=special>.98&&land>.8;
 if(volcano)h+=smooth(special,.98,1.3)*7;
 h=clamp(Math.floor(h),OLD_Y+(G2?2:4),48);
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
/** 新世界的地形變化：每一種都只出現在自己的區域，邊緣平順接回原地形 */
function richTerrain(X,Z,h,land,mount,temp,moist,hill){const flat=land*(1-mount);if(flat<.02)return h;
 /* 高原：陡邊、平頂 */const pn=fbm(X*.0105+610,Z*.0105-430,3)*2;h+=smooth(pn,.42,.56)*flat*(8+hill*3);
 /* 梯田狀山坡 */const tn=smooth(fbm(X*.0068-820,Z*.0068+90,2)*2,.18,.42)*land;if(tn>0&&h>SEA+3){const st=3,b=Math.floor(h/st),f=h/st-b;h=mix(h,(b+smooth(f,.62,.95))*st,tn);}
 /* 岩柱群：溫暖潮濕處像石林一樣拔起 */const kg=smooth(fbm(X*.0072+500,Z*.0072-150,2)*2,.10,.34)*flat*smooth(temp,-.1,.12)*smooth(moist,-.12,.08);if(kg>0){const k=fbm(X*.052+33,Z*.052-71,2);h+=smooth(k,.20,.31)*kg*(15+hill*9+fbm(X*.02,Z*.02,2)*8);}
 /* 峽谷：乾燥地帶被切開的深溝 */const dry=smooth(temp,.16,.34)*smooth(-moist,-.14,.02)*flat;if(dry>0){const c=Math.abs(fbm(X*.0098+900,Z*.0098+120,3));h=mix(h,Math.min(h,SEA+1.4),(1-smooth(c,.022,.05))*dry);h+=smooth(c,.045,.085)*dry*5;}
 /* 湖泊：岸邊緩降 */const ln=fbm(X*.0135-260,Z*.0135+740,3)*2,lk=smooth(-ln,.52,.86)*flat*(1-smooth(h,15,22));if(lk>0)h=mix(h,Math.min(h,SEA-4.5),lk);
 return h;}
/** 海底：海溝、沙脊、海山與淺礁 */
function seaFloor(X,Z,h,land,temp){const k=1-smooth(land,.2,.75),n=fbm(X*.017+400,Z*.017-88,3)*2,tr=1-smooth(Math.abs(fbm(X*.0105-52,Z*.0105+610,2)),.015,.07);h-=k*(1.6+tr*5);h+=k*smooth(n,.25,.7)*(temp>.2?6.5:4.5);h+=k*Math.sin(X*.33+Z*.12+n*4)*.45;return Math.min(h,mix(SEA+30,SEA-2.2,smooth(k,.55,.85)));}
/* ───── 火山：火口湖、沿山坡蜿蜒而下的岩漿河、山腳的岩漿池 ───── */
const VC=224,volcCache=new Map();
function volcanoSpec(cx,cz){const k=chunkKey(cx,cz);if(volcCache.has(k))return volcCache.get(k);let o=null;volcCache.set(k,null);
 if(rand2(cx,cz,6101)<.62)for(let i=0;i<7;i++){const x=cx*VC+56+Math.floor(rand2(cx*9+i,cz,6111)*112),z=cz*VC+56+Math.floor(rand2(cx,cz*9+i,6113)*112),c=baseColumn(x,z);if(c.h<=SEA+1||c.h>20||Math.hypot(x,z)<90)continue;
  const R=32+Math.floor(rand2(cx,cz,6121)*13),H=30+Math.floor(rand2(cx,cz,6131)*13),rc=5.2+rand2(cx,cz,6141)*2.4,b=Math.max(SEA+1,Math.min(c.h,9)),n=2+Math.floor(rand2(cx,cz,6151)*2.2),s={x,z,R,H,rc,b,rv:[],lake:0};s.lake=Math.floor(volcH(s,rc))-3;
  for(let j=0;j<n;j++)s.rv.push({a:(j+rand2(cx+j,cz,6161)*.6)/n*6.2832,f:rand2(cx,cz+j,6171)*6.28,w:1.05+rand2(cx+j,cz,6181)*.75});o=s;break;}
 volcCache.set(k,o);return o;}
const volcH=(s,d)=>s.b+s.H*Math.pow(Math.max(0,1-d/s.R),1.75);
/** 附近（格）的火山 */
function volcanoNear(x,z,m=0){if(worldGen<2)return null;const e=46+m;for(let cz=Math.floor((z-e)/VC);cz<=Math.floor((z+e)/VC);cz++)for(let cx=Math.floor((x-e)/VC);cx<=Math.floor((x+e)/VC);cx++){const s=volcanoSpec(cx,cz);if(s&&Math.hypot(s.x-x,s.z-z)<s.R+m)return s;}return null;}
function ventIn(cx,cz){const s=volcanoNear(cx*CS+8,cz*CS+8);return s&&Math.floor(s.x/CS)===cx&&Math.floor(s.z/CS)===cz?[s.x,s.z]:null;}
/** l＝表面岩漿深度、v＝在火山體內（不挖洞穴，免得湖水漏光）、k＝靠近岩漿 */
function volcanoShape(x,z,c){const s=volcanoNear(x,z,18);if(!s)return c;const dx=x-s.x,dz=z-s.z,d=Math.hypot(dx,dz);if(d<s.R*1.1+noise(x*.11,z*.11)*9&&c.h>SEA)c.b='volcanic';if(d>s.R+7)return c;
 let q=99,w=1,near=0;const th=Math.atan2(dz,dx),end=s.R*.9;if(d>s.rc-1)for(const r of s.rv){const a=r.a+.30*Math.sin(d*.13+r.f)*Math.min(1,d/14);let e=th-a;e-=Math.PI*2*Math.round(e/(Math.PI*2));const l=Math.abs(e)<1.4?Math.abs(Math.sin(e))*d:99,g=d<=end?l-r.w:Math.hypot(dx-Math.cos(a)*end,dz-Math.sin(a)*end)-3.2;const pool=Math.hypot(dx-Math.cos(r.a+.30*Math.sin(end*.13+r.f))*end,dz-Math.sin(r.a+.30*Math.sin(end*.13+r.f))*end)-3.3,m=Math.min(d<=end?g:99,pool);if(m<q){q=m;w=pool<=0?2:1;}}
 if(d<s.rc){c.h=s.lake;c.l=d<2.4?40:4;c.v=1;c.b='volcanic';return c;}
 if(q<=0){c.h=w===2?Math.floor(volcH(s,end))-1:Math.min(s.lake,Math.floor(volcH(s,d))-1);c.l=w===2?3:1;c.v=1;c.b='volcanic';return c;}
 const rough=smooth(q,1.2,5)*(noise(x*.19+4,z*.19)*1.9+noise(x*.07,z*.07+8)*2.6),y=volcH(s,Math.max(d,s.rc+.6))+(q<2.4?0:rough);near=q<2.6||d<s.rc+2?1:0;
 if(d<s.R&&(y>c.h||q<2.6)){c.h=clamp(Math.floor(q<2.6?Math.max(y,volcH(s,d)):y),OLD_Y+4,70);c.b='volcanic';}c.v=d<s.R*.96?1:0;c.k=near;return c;}
/** 地表方塊：火山灰、玄武岩與冷卻中的岩漿塊交錯 */
function topBlock(x,z,c){const t=BIOMES[c.b].top;if(worldGen<2)return t;if(c.b==='volcanic'){const r=rand2(x,z,6201);if(c.k&&r<.42)return r<.24?BLOCK.MAGMA:BLOCK.OBSIDIAN;const n=noise(x*.13+9,z*.13);return n>.34?BLOCK.BLACKSTONE:n<-.52?BLOCK.GRAVEL:t;}
 if(c.h<SEA-1){const n=noise(x*.09+61,z*.09-23);return c.b==='frozen_ocean'?n>.3?BLOCK.STONE:BLOCK.GRAVEL:n>.52?BLOCK.GRAVEL:n>.42?BLOCK.STONE:n<-.62?BLOCK.CLAY:t;}
 /* 山坡露出岩石、岸邊有砂礫 */if(t===BLOCK.GRASS){const n=noise(x*.17-3,z*.17+5);if(c.h===SEA+1&&n>.25)return n>.55?BLOCK.GRAVEL:BLOCK.SAND;if(c.h>13&&n>.38)return n>.62?BLOCK.MOSS:BLOCK.STONE;}return t;}
function heightBlock(x,z){return column(x,z).h;}
function moisture(x,z){return clamp01(column(x,z).m*.5+.5);}
function biomeCode(x,z){return column(x,z).b;}
function biomeAt(x,z){return BIOMES[biomeCode(x,z)].zh;}
function surfaceBlock(x,z){return BIOMES[column(x,z).b].top;}
/** 洞穴：兩組 3D 雜訊的等值面交集（隧道）加上深層大空洞 */
function caveAt(x,y,z,top){
 if(y>top)return false;
 if(top<=SEA+2&&y>top-5)return false;
 const a=noise3(x*.085,y*.12,z*.085,17);if(Math.abs(a)<.13){const b=noise3(x*.085+40,y*.12,z*.085-9,91);if(Math.abs(b)<.13)return y<top-1||a>.02;}
 return y<top-7&&noise3(x*.05,y*.09,z*.05,53)>.56;
}
/* ───── 深層地下（Y -13 以下）─────
   沿用同一組洞穴雜訊，所以和上層的隧道接得起來；但只在每 4 格的格點取樣再線性內插，
   每格成本約為逐格計算的十分之一。越深空洞越大，最底部是岩漿海。 */
const DQ=4,DEEP_LAVA=MIN_Y+9;
const deepN=(k,i,j,l)=>k===0?noise3(i*DQ*.085,j*DQ*.12,l*DQ*.085,17):k===1?noise3(i*DQ*.085+40,j*DQ*.12,l*DQ*.085-9,91):k===2?noise3(i*DQ*.05,j*DQ*.09,l*DQ*.05,53):noise3(i*DQ*.024+7,j*DQ*.034,l*DQ*.024-3,137);
const deepTri=(g,u,v,w)=>{const a=g[0]+(g[1]-g[0])*u,b=g[2]+(g[3]-g[2])*u,c=g[4]+(g[5]-g[4])*u,d=g[6]+(g[7]-g[6])*u,p=a+(c-a)*w,q=b+(d-b)*w;return p+(q-p)*v;};
const _dg=new Float32Array(8);
function deepField(k,x,y,z){const i=Math.floor(x/DQ),j=Math.floor(y/DQ),l=Math.floor(z/DQ);for(let n=0;n<8;n++)_dg[n]=deepN(k,i+(n&1),j+(n>>1&1),l+(n>>2));return deepTri(_dg,x/DQ-i,y/DQ-j,z/DQ-l);}
/** a、b 隧道，c 空洞，e 大型洞窟（愈深愈多） */
function deepBlock(x,y,z,a,b,c,e,o){if(y===MIN_Y)return BLOCK.OBSIDIAN;if(o){const t=y<o.c+3&&y>o.f-4?underBlock(x,y,z,o):undefined;if(t!==undefined)return t;}
 const g=Math.min(1,(-24-y)*.016);if(y>MIN_Y+2&&(Math.abs(a)<.12&&Math.abs(b)<.12||c>.57||g>0&&e>.60-.20*g))return y<=DEEP_LAVA?BLOCK.LAVA:0;
 const v=rand3(x>>1,y>>1,z>>1,961);if(v>(y<-60?.980:.986))return BLOCK.DIAMOND_ORE;if(v>.964)return BLOCK.GOLD_ORE;if(v>.945)return BLOCK.IRON_ORE;if(y<-40&&v>.938)return BLOCK.EMERALD_ORE;if(v<.030)return BLOCK.COAL_ORE;
 if(c<-.62)return BLOCK.AMETHYST;if(y<=DEEP_LAVA+4&&v>.72)return BLOCK.MAGMA;if(y<DEEP_LAVA+8&&v<.14)return BLOCK.OBSIDIAN;return y<-64&&e<-.12+.3*g?e<-.30?BLOCK.BASALT:BLOCK.BLACKSTONE:BLOCK.DEEPSLATE;}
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
 if(y<MIN_Y)return BLOCK.AIR;if(dim)return dimBlock(x,y,z);
 const c=column(x,z);
 if(y<OLD_Y)return deepBlock(x,y,z,deepField(0,x,y,z),deepField(1,x,y,z),deepField(2,x,y,z),deepField(3,x,y,z),underCol(x,z))||0;
 if(y<=c.h){if(c.l&&y>c.h-c.l)return BLOCK.LAVA;if(y===c.h&&worldGen>1&&!caveAt(x,y,z,c.h))return topBlock(x,z,c);if(!(c.v&&y>c.h-10)&&caveAt(x,y,z,c.h))return BLOCK.AIR;return groundLayer(x,y,z,c.h,c.b);}
 return y<=SEA?(y===SEA&&(BIOMES[c.b].cold)?BLOCK.ICE:BLOCK.WATER):BLOCK.AIR;
}
function coordKey(x,y,z){return x+','+y+','+z;}
function chunkKey(cx,cz){return cx+','+cz;}
function blockCoordinates(key){const a=key.indexOf(','),b=key.indexOf(',',a+1);return[Number(key.slice(0,a)),Number(key.slice(a+1,b)),Number(key.slice(b+1))];}

/* 區塊資料：24×24×96 的位元組陣列（四周各留 4 格），取代原本以字串為鍵的 Map */
const PAD=4,GW=CS+PAD*2;
class Grid{
 constructor(cx,cz){this.x0=cx*CS-PAD;this.z0=cz*CS-PAD;this.d=new Uint16Array(GW*GW*WORLD_H);}
 get(x,y,z){y-=MIN_Y;x-=this.x0;z-=this.z0;return y<0||y>=WORLD_H||x<0||z<0||x>=GW||z>=GW?0:this.d[(z*GW+x)*WORLD_H+y];}
 set(x,y,z,t){y-=MIN_Y;x-=this.x0;z-=this.z0;if(y>=0&&y<WORLD_H&&x>=0&&z>=0&&x<GW&&z<GW)this.d[(z*GW+x)*WORLD_H+y]=t;}
}

/* ───── 樹木與植被 ───── */
const TREE_CELL=6;
function treeCell(tx,tz){
 const x=tx*TREE_CELL+Math.floor(rand2(tx,tz,921)*TREE_CELL),z=tz*TREE_CELL+Math.floor(rand2(tx,tz,411)*TREE_CELL),c=column(x,z),spec=BIOMES[c.b].tree;
 if(!spec||c.l||c.k||c.h<=SEA||rand2(tx,tz,740)>spec[1]*.86)return null;
 if(caveAt(x,c.h,z,c.h))return null;
 for(const s of structuresNear(x,z))if(Math.hypot(s.x-x,s.z-z)<s.clear)return null;
 return{x,z,top:c.h,kind:altTree(tx,tz,x,z,BIOMES[c.b]),r:rand2(tx,tz,1601),r2:rand2(tx,tz,1701)};
}
function growTree(tr,map){
 const {x,z,top,kind,r,r2}=tr,soft=(px,py,pz,t)=>{if(!map.get(px,py,pz))map.set(px,py,pz,t);},put=(px,py,pz,t)=>map.set(px,py,pz,t);
 const blob=(bx,by,bz,rad,ry,leaf,cut=.35)=>{const n=Math.ceil(rad);for(let dy=-Math.ceil(ry);dy<=Math.ceil(ry);dy++)for(let dz=-n;dz<=n;dz++)for(let dx=-n;dx<=n;dx++){const d=(dx*dx+dz*dz)/(rad*rad)+dy*dy/(ry*ry);if(d<=1&&(d<.62||rand3(bx+dx,by+dy,bz+dz,271)>cut))soft(bx+dx,by+dy,bz+dz,leaf);}};
 if(kind==='cactus'){const h=2+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.CACTUS);if(h>3&&r2>.4)put(x+1,top+3,z,BLOCK.CACTUS);return;}
 if(kind==='spike'){const h=4+Math.floor(r*r*14),rad=1+Math.floor(r*1.7);for(let i=0;i<=h;i++){const w=Math.round(rad*(1-i/h));for(let dz=-w;dz<=w;dz++)for(let dx=-w;dx<=w;dx++)if(Math.abs(dx)+Math.abs(dz)<=w+.5)put(x+dx,top+i,z+dz,rand3(x+dx,i,z+dz,5)>.3?BLOCK.PACKED_ICE:BLOCK.ICE);}return;}
 if(kind==='dead'){const h=3+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.ACACIA_LOG);if(r2>.5)put(x+1,top+h-1,z,BLOCK.ACACIA_LOG);else put(x,top+h-1,z-1,BLOCK.ACACIA_LOG);return;}
 if(kind==='shroom'){const h=4+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.MUSHROOM_STEM);const rad=2+Math.floor(r2*2);for(let dz=-rad;dz<=rad;dz++)for(let dx=-rad;dx<=rad;dx++){const edge=Math.max(Math.abs(dx),Math.abs(dz))===rad,corner=Math.abs(dx)===rad&&Math.abs(dz)===rad;if(!corner)put(x+dx,top+h+(edge?0:1),z+dz,(rand2(x+dx,z+dz,88)>.9)?BLOCK.GLOWSTONE:BLOCK.MUSHROOM_CAP);}return;}
 if(growJapan(tr,map,soft,put,blob))return;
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
  blob(x+s,top+h+1,z,4,1.9,BLOCK.CHERRY_LEAF,.3);blob(x-s,top+h,z-s,2.6,1.4,BLOCK.CHERRY_LEAF,.3);petalCarpet(x,z,5,map);return;}
 if(kind==='swamp'){const h=5+Math.floor(r*3);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);blob(x,top+h,z,3.4,1.4,BLOCK.LEAF,.2);for(let k=0;k<5;k++){const a=rand2(x+k,z,35)*6.283,vx=x+Math.round(Math.cos(a)*3),vz=z+Math.round(Math.sin(a)*3);for(let i=0;i<3;i++)if(map.get(vx,top+h+1-i,vz)===BLOCK.LEAF||map.get(vx,top+h+1-i,vz)===BLOCK.VINE)soft(vx,top+h-i,vz,BLOCK.VINE);}return;}
 /* 橡樹 */
 const h=4+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);blob(x,top+h,z,r2>.8?3.4:2.7,2.1,BLOCK.LEAF);
 if(r2<.13)for(let k=0;k<5;k++){const vx=x+Math.round(rand2(x+k,z,36)*4-2),vz=z+Math.round(rand2(x,z+k,37)*4-2);if(map.get(vx,top+h,vz)===BLOCK.LEAF)put(vx,top+h,vz,BLOCK.BERRY);}
}
function plantAt(x,z,b){
 let r=rand2(x,z,2203);const k=rand2(x,z,2207);let a=0;if(worldGen>1){/* 花草成片生長：密的地方更密 */r/=noise(x*.045+17,z*.045-9)>.08?2.3:1.25;if(b.top===BLOCK.GRASS&&k<.34&&rand2(x,z,2209)<.035)return b.cold?0:BLOCK.FERN;}
 if(b.pampas&&r<(a+=b.pampas)&&noise(x*.07+3,z*.07)>.05)return BLOCK.PAMPAS;
 if(b.flower&&r<(a+=b.flower)&&noise(x*.13,z*.13)>-.35)return k>.86?BLOCK.HYDRANGEA:k<.10?BLOCK.LILY:[BLOCK.POPPY,BLOCK.DANDELION,BLOCK.BLUEBELL][Math.floor(clamp01(noise(x*.06+5,z*.06)*.9+.5+(k-.5)*.4)*2.99)];
 if(b.fern&&r<(a+=b.fern))return BLOCK.FERN;
 if(b.reed&&r<(a+=b.reed))return BLOCK.REED;
 if(b.bush&&r<(a+=b.bush))return BLOCK.DEAD_BUSH;
 if(b.shroom&&r<(a+=b.shroom))return k>.55?BLOCK.GLOW_SHROOM:BLOCK.MUSHROOM;
 return 0;
}

/* ───── 村莊與地標 ───── */
const VILLAGE_MORE=new Set(['forest','rainforest','snowtaiga','desert','badlands','shore']);
const VILLAGE_BIOMES=new Set(['meadow','pine','flower','savanna','snowfield','cherry','birch']);
const villageCache=new Map(),landmarkCache=new Map();
function flatness(x,z,r){let lo=99,hi=-99;for(let dz=-r;dz<=r;dz+=r)for(let dx=-r;dx<=r;dx+=r){const h=heightBlock(x+dx,z+dz);if(h<lo)lo=h;if(h>hi)hi=h;}return[hi-lo,lo];}
function villageSpec(cx,cz){
 const key=chunkKey(cx,cz);if(villageCache.has(key))return villageCache.get(key);
 let out=null;const g2=worldGen>1;
 if(rand2(cx,cz,3271)<(g2?.92:.42)||(cx===-1&&cz===-1))for(let i=0;i<(g2?18:10);i++){
  const x=cx*72+20+Math.floor(rand2(cx*7+i,cz,4411+i)*33),z=cz*72+20+Math.floor(rand2(cx,cz*7+i,5521+i)*33),c=column(x,z);
  if(c.h<=SEA+1||!VILLAGE_BIOMES.has(c.b)&&!(g2&&VILLAGE_MORE.has(c.b))||g2&&volcanoNear(x,z,26))continue;
  const [spread,lo]=flatness(x,z,12);if(spread<=(g2?5:4)&&lo>SEA){out={x,z,base:c.h,biome:c.b,clear:22};break;}
 }
 villageCache.set(key,out);return out;
}
const LANDMARKS={desert:'pyramid',badlands:'pyramid',rainforest:'temple',snowfield:'igloo',snowtaiga:'igloo',icespikes:'igloo',alpine:'tower',cliffs:'tower',forest:'ruin',birch:'ruin',meadow:'tower',cherry:'shrine',pine:'ruin',flower:'shrine',marsh:'ruin',savanna:'tower',volcanic:'obelisk',mushroom:'ruin'};
const landmarkNames={pyramid:'沙丘天守閣',temple:'雨林古寺',igloo:'雪洞神祠',tower:'五重塔',ruin:'苔庭遺跡',shrine:'貓神大社',obelisk:'火山磐座',pit:'黃泉坂',yomi:'黃泉神社'};
function landmarkSpec(cx,cz){
 const key=chunkKey(cx,cz);if(landmarkCache.has(key))return landmarkCache.get(key);
 let out=null;
 if(rand2(cx,cz,8123)<.72)for(let i=0;i<5;i++){
  const x=cx*88+14+Math.floor(rand2(cx*5+i,cz,8200+i)*60),z=cz*88+14+Math.floor(rand2(cx,cz*5+i,8300+i)*60),c=column(x,z),kind=LANDMARKS[c.b];
  if(!kind||c.h<=SEA+1||c.v||volcanoNear(x,z,kind==='obelisk'?6:16))continue;const [spread,lo]=flatness(x,z,5);if(spread>(kind==='tower'||kind==='obelisk'?9:4)||lo<=SEA)continue;
  let near=false;for(let vz=Math.floor((z-34)/72);vz<=Math.floor((z+34)/72);vz++)for(let vx=Math.floor((x-34)/72);vx<=Math.floor((x+34)/72);vx++){const v=villageSpec(vx,vz);if(v&&Math.hypot(v.x-x,v.z-z)<34)near=true;}
  if(near)continue;out={x,z,base:c.h,kind,biome:c.b,clear:kind==='pyramid'?13:kind==='shrine'?15:11,id:key};break;
 }
 landmarkCache.set(key,out);return out;
}
function structuresNear(x,z){
 const out=[];
 for(let vz=Math.floor((z-20)/72);vz<=Math.floor((z+20)/72);vz++)for(let vx=Math.floor((x-20)/72);vx<=Math.floor((x+20)/72);vx++){const v=villageSpec(vx,vz);if(v)out.push(v);}
 for(let vz=Math.floor((z-14)/88);vz<=Math.floor((z+14)/88);vz++)for(let vx=Math.floor((x-14)/88);vx<=Math.floor((x+14)/88);vx++){const v=landmarkSpec(vx,vz);if(v)out.push(v);}
 if(worldGen>2)for(const s of pitsNear(x,z,x,z,16))out.push(s);
 return out;
}
/** 整個區塊的深層一次算好：格點雜訊先存成表，再逐格內插（結果與 deepField 相同） */
const DGX=GW/DQ+2,DGY=Math.ceil((OLD_Y-MIN_Y)/DQ)+2;let deepBuf=null;
function* deepGen(d,x0,z0){const i0=Math.floor(x0/DQ),l0=Math.floor(z0/DQ),j0=Math.floor(MIN_Y/DQ),G=deepBuf??[0,1,2,3].map(()=>new Float32Array(DGX*DGX*DGY));deepBuf=null;
 for(let l=0;l<DGX;l++){for(let i=0;i<DGX;i++)for(let j=0;j<DGY;j++){const o=(l*DGX+i)*DGY+j;for(let k=0;k<4;k++)G[k][o]=deepN(k,i0+i,j0+j,l0+l);}yield;}
 const g=[0,1,2,3].map(()=>new Float32Array(8)),p=new Float32Array(4),q=new Float32Array(4);
 for(let z=z0;z<z0+GW;z++){for(let x=x0;x<x0+GW;x++){const i=Math.floor(x/DQ),l=Math.floor(z/DQ),u=x/DQ-i,w=z/DQ-l,U=underCol(x,z),r=((l-l0)*DGX+i-i0)*DGY,o=((z-z0)*GW+(x-x0))*WORLD_H-MIN_Y;let J=-1;
   for(let y=MIN_Y;y<OLD_Y;y++){const j=Math.floor(y/DQ)-j0;if(j!==J){J=j;for(let k=0;k<4;k++){const F=G[k],f=n=>{const t=r+j+n,a=F[t]+(F[t+DGY]-F[t])*u,b=F[t+DGX*DGY]+(F[t+DGX*DGY+DGY]-F[t+DGX*DGY])*u;return a+(b-a)*w;};p[k]=f(0);q[k]=f(1);}}
    const v=y/DQ-j-j0;const t=deepBlock(x,y,z,p[0]+(q[0]-p[0])*v,p[1]+(q[1]-p[1])*v,p[2]+(q[2]-p[2])*v,p[3]+(q[3]-p[3])*v,U);d[o+y]=t||(U&&y>U.f&&y<U.c?0:y>MIN_Y+3&&d[o+y-1]&&d[o+y-1]!==BLOCK.LAVA&&rand3(x,y,z,404)>.982?BLOCK.GLOW_SHROOM:0);}
  }if(z&1)yield;}deepBuf=G;}
function* populateGen(cx,cz){
 const map=new Grid(cx,cz),d=map.d,minX=map.x0,minZ=map.z0,maxX=minX+GW-1,maxZ=minZ+GW-1;
 if(dim)yield* dimGen(cx,cz,map);else{
 yield* deepGen(d,minX,minZ);
 for(let z=minZ;z<=maxZ;z++){yield;for(let x=minX;x<=maxX;x++){
  const c=column(x,z),b=BIOMES[c.b],top=c.h,tb=topBlock(x,z,c),o=((z-minZ)*GW+(x-minX))*WORLD_H-MIN_Y;
  for(let y=OLD_Y;y<=top;y++)d[o+y]=c.l&&y>top-c.l?BLOCK.LAVA:!(c.v&&y>top-10)&&caveAt(x,y,z,top)?0:groundLayer(x,y,z,top,c.b);
  if(worldGen>1&&d[o+top]===b.top)d[o+top]=tb;
  for(let y=top+1;y<=SEA;y++)d[o+y]=y===SEA&&b.cold?BLOCK.ICE:BLOCK.WATER;
  if(top>SEA&&d[o+top]===b.top){const p=plantAt(x,z,b);if(p)d[o+top+1]=p;}
  /* 洞穴地面的螢光菇 */
  for(let y=OLD_Y;y<top-5;y++)if(d[o+y]===0&&d[o+y-1]&&d[o+y-1]!==BLOCK.LAVA&&rand3(x,y,z,404)>.986){d[o+y]=BLOCK.GLOW_SHROOM;}
  /* 火山熔岩池 */
  if(c.b==='volcanic'&&!c.v&&top>SEA+1&&noise(x*.09+7,z*.09)>.52&&d[o+top])d[o+top]=BLOCK.LAVA;
 }}yield;
 const lo=v=>Math.floor((v-6)/TREE_CELL),hi=v=>Math.floor((v+6)/TREE_CELL),X0=cx*CS,Z0=cz*CS;
 for(let tz=lo(Z0);tz<=hi(Z0+CS-1);tz++)for(let tx=lo(X0);tx<=hi(X0+CS-1);tx++){const tr=treeCell(tx,tz);if(tr)growTree(tr,map);}yield;
 const put=(px,py,pz,t)=>map.set(px,py,pz,t);
 for(let vz=Math.floor((minZ-20)/72);vz<=Math.floor((maxZ+20)/72);vz++)for(let vx=Math.floor((minX-20)/72);vx<=Math.floor((maxX+20)/72);vx++){const v=villageSpec(vx,vz);if(v)buildVillage(v,put,map);}yield;
 for(let vz=Math.floor((minZ-20)/88);vz<=Math.floor((maxZ+20)/88);vz++)for(let vx=Math.floor((minX-20)/88);vx<=Math.floor((maxX+20)/88);vx++){const v=landmarkSpec(vx,vz);if(v)buildLandmark(v,put,map);}
 if(worldGen>1){buildSites(minX,minZ,maxX,maxZ,put,map);yield;}
 for(const s of pitsNear(minX,minZ,maxX,maxZ,13))buildPit(s,put,map);
 buildUnder(map,put);yield;survGen(map,put);yield;}
 for(let oz=-1;oz<=1;oz++)for(let ox=-1;ox<=1;ox++){const edits=chunkEdits.get(chunkKey(cx+ox,cz+oz));if(edits)for(const [key,t] of edits){const [x,y,z]=blockCoordinates(key);map.set(x,y,z,t);}}
 return map;
}
