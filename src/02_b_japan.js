/* ───── 日式場景：櫻花、松樹、竹林、鳥居、神社、町家與地標 ─────
   村莊與地標的位置、門口、寶箱、工作台、營火、田地與村民座標都和舊版相同，舊存檔可以直接使用。 */
/** 依生態系把部分樹木換成日式樹種；竹林成片出現 */
function altTree(tx,tz,x,z,b){if(b.grove&&noise(x*.034+41,z*.034-27)>b.grove)return'bamboo';if(b.alt){let r=rand2(tx,tz,1907);for(const [k,p] of b.alt){if(r<p)return k;r-=p;}}return b.tree[0];}
/** 樹下的落櫻 */
function petalCarpet(x,z,R,map){for(let dz=-R;dz<=R;dz++)for(let dx=-R;dx<=R;dx++){if(dx*dx+dz*dz>R*R||rand2(x+dx,z+dz,2301)>.42)continue;const h=heightBlock(x+dx,z+dz);if(T_OPAQUE[map.get(x+dx,h,z+dz)]&&!map.get(x+dx,h+1,z+dz))map.set(x+dx,h+1,z+dz,BLOCK.PETALS);}}
function growJapan(tr,map,soft,put,blob){
 const {x,z,top,kind,r,r2}=tr;
 if(kind==='bamboo'){const n=6+Math.floor(r*6);for(let i=0;i<n;i++){const X=x+Math.floor(rand2(x+i,z,2401)*7)-3,Z=z+Math.floor(rand2(x,z+i,2403)*7)-3,h=heightBlock(X,Z);if(Math.abs(h-top)>3||h<=SEA||!T_OPAQUE[map.get(X,h,Z)])continue;const H=6+Math.floor(rand2(X,Z,2405)*6);for(let j=1;j<=H;j++){const q=map.get(X,h+j,Z);if(q&&!isPlant(q)&&!isFoliage(q))break;put(X,h+j,Z,BLOCK.BAMBOO);}}return true;}
 if(kind==='matsu'){/* 日式松樹：彎曲樹幹與一層層的雲狀枝葉 */const h=5+Math.floor(r*4),s=r2>.5?1:-1,k=1+Math.floor(h*.45);let X=x,Z=z;for(let i=1;i<=h;i++){put(X,top+i,Z,BLOCK.LOG);if(i===k){X+=s;put(X,top+i,Z,BLOCK.LOG);}if(i===k+2&&r>.4){Z+=r2>.25&&r2<.75?1:-1;put(X,top+i,Z,BLOCK.LOG);}}
  put(X-s,top+h-2,Z,BLOCK.LOG);put(X-2*s,top+h-2,Z,BLOCK.LOG);put(X+s,top+h-1,Z,BLOCK.LOG);blob(X,top+h+1,Z,2.6,1.1,BLOCK.PINE_LEAF,.2);blob(X-3*s,top+h-1,Z,2.1,.9,BLOCK.PINE_LEAF,.2);blob(X+2*s,top+h,Z+1,2.1,.9,BLOCK.PINE_LEAF,.2);if(h>6)blob(x+s,top+k+1,z-2,1.7,.8,BLOCK.PINE_LEAF,.2);return true;}
 if(kind==='maple'){const h=4+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,top+i,z,BLOCK.LOG);blob(x,top+h,z,r2>.7?3.6:2.9,1.9,BLOCK.MAPLE_LEAF,.3);blob(x+(r2>.5?1:-1),top+h+1,z,2.2,1.3,BLOCK.MAPLE_LEAF,.3);return true;}
 return false;}

/* ───── 建築零件 ───── */
/** 以 (x,g,z) 為原點的建造工具 */
function kit(put,x,z,g){
 const P=(a,y,c,t)=>put(x+a,g+y,z+c,t),gh=(a,c)=>heightBlock(x+a,z+c)-g,K=BLOCK;
 const box=(x0,y0,z0,x1,y1,z1,t)=>{for(let y=y0;y<=y1;y++)for(let c=z0;c<=z1;c++)for(let a=x0;a<=x1;a++)P(a,y,c,typeof t==='function'?t(a,y,c):t);};
 /** 由 y 往下填到地面，避免懸空 */
 const fill=(a,c,y,t)=>{for(let i=y,e=Math.min(y,gh(a,c)-1);i>=e&&i>y-14;i--)P(a,i,c,t);};
 /** 把比 y 高的地形清掉 */
 const clear=(a,c,y,n=5)=>{for(let i=y+1;i<=y+n;i++)P(a,i,c,0);};
 /** 一圈斜屋頂，轉角會自動接成斜脊 */
 const ring=(x0,z0,x1,z1,y,b=K.KSLOPE)=>{for(let a=x0;a<=x1;a++){P(a,y,z0,b+2);P(a,y,z1,b);}for(let c=z0+1;c<z1;c++){P(x0,y,c,b+1);P(x1,y,c,b+3);}};
 /** 雙坡屋頂：屋脊沿 X 軸 */
 const gable=(x0,x1,zc,half,y,b=K.KSLOPE)=>{for(let a=x0;a<=x1;a++){for(let i=0;i<half;i++){P(a,y+i,zc-half+i,b+2);P(a,y+i,zc+half-i,b);}P(a,y+half,zc,K.KRIDGE);}};
 const lantern=(a,c)=>{const h=gh(a,c);P(a,h+1,c,K.TORO_BASE);P(a,h+2,c,K.TORO);};
 return{P,gh,box,fill,clear,ring,gable,lantern,K};}
/** 鳥居：兩柱、貫、額束、島木與笠木；w＝柱子到中央的距離，h＝柱高 */
function torii(put,x,z,w,h,rope=1){const K=BLOCK,a=heightBlock(x-w,z),b=heightBlock(x+w,z),g=Math.max(a,b,heightBlock(x,z));
 for(const s of [-1,1]){const X=x+s*w;for(let y=heightBlock(X,z)+1;y<=g+h;y++)put(X,y,z,K.POST_R);}
 for(let i=-w-1;i<=w+1;i++){if(Math.abs(i)!==w)put(x+i,g+h-1,z,K.NUKI);put(x+i,g+h+1,z,K.KASAGI);}put(x,g+h,z,K.GAKU);
 if(rope)for(let i=1-w;i<w;i++)put(x+i,g+h-2,z,K.SHIMENAWA);
 for(let i=1-w;i<w;i++)for(let y=heightBlock(x+i,z)+1;y<g+h-2;y++)put(x+i,y,z,0);}
/** 神社：石造基壇、石階、入母屋屋頂、賽錢箱、鈴緒與注連繩；ph＝基壇高度 */
function shrineHall(put,x,z,g,ph,chest){
 const {P,gh,box,fill,clear,ring,gable,K}=kit(put,x,z,g),f=ph;
 for(let c=-6;c<=4+ph;c++)for(let a=-5;a<=5;a++)clear(a,c,c>3?Math.max(0,ph-(c-3)):Math.abs(a)>4||c<-5?0:ph,c>3?6:10);
 for(let c=-5;c<=3;c++)for(let a=-4;a<=4;a++)fill(a,c,ph,Math.abs(a)===4||c===-5||c===3?K.GRANITE:K.PAVE);
 for(let s=0;s<ph;s++)for(let a=-2;a<=2;a++){const y=ph-s;fill(a,4+s,y-1,K.GRANITE);P(a,y,4+s,Math.abs(a)===2?K.GRANITE:K.STAIR);}
 box(-3,f,-4,3,f,0,K.BEAM);
 for(let y=f+1;y<=f+4;y++)for(let c=-4;c<=0;c++)for(let a=-3;a<=3;a++){const e=y-f,cor=Math.abs(a)===3&&(c===-4||c===0),side=Math.abs(a)===3,back=c===-4;P(a,y,c,cor?K.VERMILION:side?(e===1||e===4?K.VERMILION:c===-2?K.ASANOHA:K.PLASTER):back?(e===4||e===1?K.VERMILION:Math.abs(a)===1?K.PLASTER:a?K.ASANOHA:K.FUSUMA):0);}
 /* 向拜：前方兩柱、橫樑與注連繩 */for(const a of [-3,3])for(let y=f+1;y<=f+4;y++)P(a,y,2,K.POST_R);for(let a=-2;a<=2;a++){P(a,f+4,2,K.NUKI);P(a,f+3,2,K.SHIMENAWA);}
 for(let y=f+2;y<=f+4;y++)P(0,y,1,K.SUZU);P(0,f+1,1,K.SAISEN);
 if(chest)P(0,f+1,-3,K.CHEST);else{P(0,f+1,-3,K.BLACK_LACQUER);P(0,f+2,-3,K.CAT);}
 P(-2,f+1,-3,K.SAKE);P(2,f+1,-3,K.SAKE);P(-2,f+4,-2,K.CHOCHIN_W);P(2,f+4,-2,K.CHOCHIN_W);P(-2,f+4,1,K.CHOCHIN_R);P(2,f+4,1,K.CHOCHIN_R);
 /* 入母屋：下層四面斜簷，上層雙坡 */box(-4,f+5,-5,4,f+5,1,K.BEAM);ring(-5,-6,5,2,f+5);box(-3,f+6,-4,3,f+6,0,K.BEAM);ring(-4,-5,4,1,f+6);
 box(-2,f+7,-3,2,f+7,-1,K.VERMILION);box(-2,f+8,-2,2,f+8,-2,K.BEAM);gable(-3,3,-2,2,f+7);}
/** 手水舍：四柱小亭與手水缽 */
function temizuya(put,x,z){const g=heightBlock(x,z),{P,box,fill,clear,gable,K}=kit(put,x,z,g);for(let c=-1;c<=1;c++)for(let a=-1;a<=1;a++){clear(a,c,0,5);fill(a,c,0,K.PAVE);}for(const a of [-1,1])for(const c of [-1,1])for(let y=1;y<=3;y++)P(a,y,c,K.POST_W);P(0,1,0,K.CHOZU);box(-2,4,-1,2,4,1,K.BEAM);gable(-2,2,0,2,4);box(-2,5,0,2,5,0,K.BEAM);P(0,3,1,K.SHIMENAWA);}
/** 村莊建築：燒杉腰板、白灰泥牆、障子、緣側與瓦（或茅草）屋頂 */
function machiya(put,x,z,role,o){
 const g=heightBlock(x,z),{P,gh,box,fill,clear,gable,K}=kit(put,x,z,g),low=o.sav?K.MUD_BRICKS:K.CEDAR,up=K.PLASTER,roof=role==='barn'||o.thatch?K.TSLOPE:K.KSLOPE;
 for(let c=-3;c<=5;c++)for(let a=-4;a<=4;a++)if(c>3||Math.abs(a)<4)clear(a,c,0,c>3?4:8);
 for(let c=-3;c<=3;c++)for(let a=-3;a<=3;a++){fill(a,c,-1,K.COBBLE);const w=Math.abs(a)===3||Math.abs(c)===3;P(a,0,c,w?K.GRANITE:K.TATAMI);
  for(let y=1;y<=4;y++){let t=0;if(w){const fr=c===3,cor=Math.abs(a)===3&&Math.abs(c)===3;t=cor||y===4?K.BEAM:fr?(a===0?(y<3?K.SHOJI_DOOR:K.SHOJI):y===1?low:K.SHOJI):y===1?low:Math.abs(a)===3&&c===0?K.SHOJI:up;}P(a,y,c,t);}}
 /* 屋頂、天花板與山牆 */box(-2,5,-2,2,5,2,K.WOVEN);for(const a of [-3,3]){for(let c=-2;c<=2;c++)P(a,5,c,c%2?up:K.BEAM);for(let c=-1;c<=1;c++)P(a,6,c,c?up:K.BEAM);}box(-3,7,0,3,7,0,K.BEAM);gable(-4,4,0,4,4,roof);
 /* 緣側與門前石階 */for(let a=-4;a<=4;a++){if(a===0){fill(0,4,0,K.PAVE);const h=gh(0,5);if(h<0){fill(0,5,-1,K.COBBLE);P(0,0,5,K.STAIR);}else P(0,0,5,K.PAVE);continue;}fill(a,4,0,K.COBBLE);P(a,1,4,K.ENGAWA);}
 P(2,1,-2,K.LAMP);
 if(role==='home'){P(-1,1,-2,K.CHEST);P(0,2,-3,K.FUSUMA);P(0,3,-3,K.FUSUMA);P(-4,3,4,K.CHOCHIN_W);P(4,3,4,K.CHOCHIN_W);}
 if(role==='store'){P(1,1,-1,K.TABLE);for(let a=-1;a<=1;a++)P(a,3,4,K.NOREN_B);fill(4,4,0,K.COBBLE);P(4,1,4,K.SAKE);P(3,1,4,K.SAKE);P(4,2,4,K.SAKE);P(-4,1,4,K.BUCKET);P(-4,3,4,K.CHOCHIN_W);P(2,3,4,K.CHOCHIN_W);}
 if(role==='barn'){P(-2,1,-2,K.HAY);P(-2,2,-2,K.HAY);P(-1,1,-2,K.HAY);P(-4,1,4,K.MILL);P(-3,1,4,K.HAY);P(4,1,4,K.BUCKET);P(2,3,4,K.CHOCHIN_W);}
 if(role==='inn'){P(-2,1,-2,K.BOOKSHELF);P(-1,1,-2,K.BOOKSHELF);for(let a=-1;a<=1;a++)P(a,3,4,K.NOREN_R);P(-3,3,4,K.CHOCHIN_R);P(3,3,4,K.CHOCHIN_R);P(-4,1,4,K.SAKE);P(4,1,4,K.SAKE);P(4,2,4,K.SAKE);}
}
function buildVillage(v,put,map){
 const {x,z,biome}=v,snow=biome==='snowfield'||biome==='snowtaiga',sav=biome==='savanna'||biome==='desert'||biome==='badlands',K=BLOCK,H=(a,c)=>heightBlock(x+a,z+c),on=(a,c,...t)=>t.forEach((q,i)=>put(x+a,H(a,c)+1+i,z+c,q)),o={sav,thatch:snow||biome==='pine'};
 const path=(ax,az,bx,bz,t=K.PATH,w=[0,1])=>{const dX=bx-ax,dZ=bz-az,n=Math.max(Math.abs(dX),Math.abs(dZ));for(let i=0;i<=n;i++){const px=Math.round(ax+dX*i/Math.max(1,n)),pz=Math.round(az+dZ*i/Math.max(1,n));for(const q of w){const X=px+(dX||!dZ?0:q)+(w.length<3&&dX?q:0),Z=pz+(dX&&w.length>2?q:0);put(x+X,H(X,Z),z+Z,t);if(isPlant(map.get(x+X,H(X,Z)+1,z+Z)))put(x+X,H(X,Z)+1,z+Z,0);}}};
 for(const [a,c] of [[0,0],[-11,3],[11,3],[0,-12]])path(0,5,a,c+5);path(0,5,0,18,K.PAVE,[-1,0,1]);
 /* 神社：村莊東北側，地勢起伏太大或臨水時省略 */
 let lo=99,hi=-99;for(const [a,c] of [[5,-18],[15,-18],[5,-8],[15,-8],[10,-13],[10,-5]]){const h=H(a,c);lo=Math.min(lo,h);hi=Math.max(hi,h);}
 if(lo>SEA&&hi-lo<=6){const g=H(10,-13);path(6,4,6,-2);path(6,-2,10,-3);path(10,-3,10,-7,K.PAVE,[-1,0,1]);path(10,-8,16,-8);shrineHall(put,x+10,z-13,g,2,false);
  for(const [a,c] of [[8,-3],[12,-3]])on(a,c,K.TORO_BASE,K.TORO);torii(put,x+10,z-5,3,6);for(const a of [5,6])on(a,-7,K.EMA,K.EMA);if(H(17,-9)>SEA)temizuya(put,x+17,z-9);}
 machiya(put,x,z,'home',o);machiya(put,x-11,z+3,'store',o);machiya(put,x+11,z+3,'barn',o);machiya(put,x,z-12,'inn',o);
 /* 入口鳥居、竹籬、告示牌與石燈籠 */
 if(H(-3,14)>SEA&&H(3,14)>SEA){torii(put,x,z+14,3,6);for(let i=5;i<=9;i++){on(-i,14,K.FENCE);on(i,14,K.FENCE);}for(const [a,c] of [[-3,17],[3,17],[-3,11]])on(a,c,K.TORO_BASE,K.TORO);on(5,12,K.SIGN);on(6,12,K.SIGN);}
 on(5,4,K.TORO_BASE,K.TORO);on(-5,-4,K.TORO_BASE,K.TORO);
 /* 水井 */{const {P,box,gable}=kit(put,x+5,z+8,H(5,8));for(let c=-2;c<=2;c++)for(let a=-2;a<=2;a++){for(let y=2;y<=4;y++)P(a,y,c,0);P(a,1,c,Math.abs(a)===2||Math.abs(c)===2?K.GRANITE:K.WATER);}for(const a of [-2,2]){for(const c of [-2,2])for(let y=2;y<=3;y++)P(a,y,c,K.POST_W);for(let c=-1;c<=1;c++)P(a,4,c,K.BEAM);}box(-2,5,0,2,5,0,K.BEAM);gable(-2,2,0,2,4);P(0,2,2,K.BUCKET);}
 /* 田地與竹籬 */if(!snow){for(let c=0;c<7;c++)for(let a=0;a<4;a++){const fb=H(15+a,c-5);put(x+15+a,fb,z-5+c,K.MUD);put(x+15+a,fb+1,z-5+c,K.CROP);}for(let c=-6;c<=2;c++)for(let a=14;a<=19;a++)if((a===14||a===19||c===-6||c===2)&&!(a===14&&c===-2))on(a,c,K.FENCE);}
 on(-3,8,K.CAMPFIRE);
 /* 村內的樹與竹叢 */const kind=snow?'snowpine':sav?'matsu':'cherry';for(const [a,c,k] of [[-9,-7],[-9,13],[10,14],[18,8,'matsu'],[-17,-9,snow?'snowpine':'bamboo']]){const h=H(a,c);if(h>SEA&&!map.get(x+a,h+1,z+c)||isPlant(map.get(x+a,h+1,z+c)))growTree({x:x+a,z:z+c,top:h,kind:k??kind,r:rand2(x+a,z+c,61),r2:rand2(x+a,z+c,62)},map);}
}
function buildLandmark(s,put,map){
 const {x,z,base:g,kind}=s,{P,gh,box,fill,clear,ring,gable,lantern,K}=kit(put,x,z,g);
 const mossy=(a,b,c)=>rand3(x+a,b,z+c,61)>.66?K.MOSS:rand3(x+a,b,z+c,62)>.6?K.COBBLE:K.MOSSY;
 if(kind==='shrine'){/* 大社：參道、三座鳥居、石燈籠、手水舍與繪馬架 */
  for(let c=6;c<=15;c++)for(let a=-1;a<=1;a++){const h=gh(a,c);P(a,h,c,K.PAVE);P(a,h+1,c,0);}
  shrineHall(put,x,z,g,2,true);for(const [c,w,h] of [[8,3,6],[11,3,6],[14,4,7]])if(heightBlock(x-w,z+c)>SEA&&heightBlock(x+w,z+c)>SEA)torii(put,x,z+c,w,h,c===14);
  for(const c of [7,10,13])for(const a of [-2,2])if(gh(a,c)+g>SEA)lantern(a,c);temizuya(put,x+8,z+7);for(let a=-7;a<=-5;a++){const h=gh(a,7);P(a,h+1,7,K.EMA);P(a,h+2,7,K.EMA);}
  for(let c=-7;c<=5;c++)for(const a of [-7,7]){const h=gh(a,c);P(a,h+1,c,K.FENCE);}for(let a=-7;a<=7;a++){const h=gh(a,-8);P(a,h+1,-8,K.FENCE);}
  for(let c=-1;c<=4;c++)for(const a of [-6,-5,5,6]){const h=gh(a,c);if(h<=2)P(a,h,c,K.RAKED);}
  for(const [a,c] of [[-9,2],[9,-3],[-8,12]]){const h=heightBlock(x+a,z+c);if(h>SEA)growTree({x:x+a,z:z+c,top:h,kind:'cherry',r:rand2(x+a,z+c,61),r2:rand2(x+a,z+c,62)},map);}}
 else if(kind==='tower'){/* 五重塔：沿用原本的旋轉階梯 */
  for(let c=-4;c<=4;c++)for(let a=-4;a<=4;a++)fill(a,c,0,Math.max(Math.abs(a),Math.abs(c))===4?K.GRANITE:K.COBBLE);
  box(-3,1,-3,3,11,3,(a,b,c)=>{const A=Math.abs(a),C=Math.abs(c);if(A!==3&&C!==3)return 0;if(A===3&&C===3)return K.VERMILION;const e=b%3;return e===0?K.VERMILION:(A===0||C===0)&&e===2?K.SHOJI:K.PLASTER;});
  box(0,1,3,0,2,3,0);for(const y of [3,6,9]){ring(-5,-5,5,5,y);ring(-4,-4,4,4,y+1);}
  box(-4,12,-4,4,12,4,K.BEAM);ring(-5,-5,5,5,12);box(-4,13,-4,4,16,4,0);box(-4,13,-4,4,13,4,(a,b,c)=>{const A=Math.abs(a),C=Math.abs(c);return A===4&&C===4?K.POST_R:A===4||C===4?K.NUKI:0;});
  const st=[[-2,-2],[-1,-2],[0,-2],[1,-2],[2,-2],[2,-1],[2,0],[2,1],[2,2],[1,2],[0,2],[-1,2],[-2,2],[-2,1],[-2,0],[-2,-1]];for(let i=0;i<13;i++){const [a,c]=st[(i+9)%16];P(a,i,c,i?K.PLANK:K.COBBLE);if(i===12)for(const [q,w] of [st[(i+8)%16],st[(i+7)%16],st[(i+9)%16]])P(q,12,w,0);}
  P(st[4][0],11,st[4][1],K.PLANK);
  for(const a of [-3,3])for(const c of [-3,3])for(let y=13;y<=16;y++)P(a,y,c,K.VERMILION);box(-4,17,-4,4,17,4,K.BEAM);ring(-5,-5,5,5,17);ring(-4,-4,4,4,18);box(-3,18,-3,3,18,3,K.BEAM);ring(-3,-3,3,3,19);box(-2,19,-2,2,19,2,K.BEAM);ring(-2,-2,2,2,20);box(-1,20,-1,1,20,1,K.BEAM);ring(-1,-1,1,1,21);P(0,21,0,K.GOLD);for(let y=22;y<=25;y++)P(0,y,0,y===25?K.GOLD:K.POST_W);
  P(3,13,2,K.CHEST);put(x+3,g+13,z+3,K.CHEST);P(3,13,2,0);P(-2,16,-2,K.CHOCHIN_W);P(2,16,-2,K.CHOCHIN_W);P(-2,16,2,K.CHOCHIN_W);for(const a of [-2,2])lantern(a,7);torii(put,x,z+9,3,5);}
 else if(kind==='pyramid'){/* 天守閣：斜面石垣與三層城樓，下方密室與通道位置不變 */
  for(let i=0;i<=4;i++)box(-9+i,i,-9+i,9-i,i,9-i,(a,b,c)=>Math.max(Math.abs(a),Math.abs(c))===9-i?K.GRANITE:K.SAND_BRICKS);for(let c=-9;c<=9;c++)for(let a=-9;a<=9;a++)if(Math.max(Math.abs(a),Math.abs(c))===9)fill(a,c,0,K.GRANITE);
  const tier=(w,y,h)=>{box(-w,y,-w,w,y+h-1,w,(a,b,c)=>{const A=Math.abs(a),C=Math.abs(c),e=b-y;if(A!==w&&C!==w)return 0;return A===w&&C===w||e===h-1?K.BEAM:e===0?K.CEDAR:(A+C-w)%2===0?K.PLASTER:K.SHOJI;});box(-w,y+h,-w,w,y+h,w,K.BEAM);ring(-w-1,-w-1,w+1,w+1,y+h-1);ring(-w,-w,w,w,y+h);};
  tier(4,5,4);tier(3,10,3);box(-2,14,-2,2,16,2,(a,b,c)=>Math.abs(a)===2&&Math.abs(c)===2?K.BLACK_LACQUER:Math.abs(a)===2||Math.abs(c)===2?(b===14?K.CEDAR:b===16?K.BLACK_LACQUER:K.SHOJI):0);box(-2,17,-2,2,17,2,K.BEAM);box(-2,18,0,2,18,0,K.BEAM);box(-2,19,0,2,19,0,K.BEAM);gable(-3,3,0,3,17);P(-3,21,0,K.GOLD);P(3,21,0,K.GOLD);
  box(0,6,4,0,7,4,0);for(let i=0;i<5;i++)P(0,i+1,9-i,K.STAIR);
  box(-3,1,-3,3,4,3,0);box(-1,1,4,1,3,9,0);for(let i=0;i<4;i++)P(-3,1+i,2-i,K.STAIR);for(let i=0;i<4;i++)for(let q=1;q<=i;q++)P(-3,q,2-i,K.GRANITE);box(-3,5,-2,-3,5,1,0);P(0,1,-2,K.CHEST);for(const a of [-2,2]){P(a,1,-2,K.TORO_BASE);P(a,2,-2,K.TORO);}for(const a of [-2,2])lantern(a,11);torii(put,x,z+12,3,6);}
 else if(kind==='temple'){/* 雨林古寺：長滿青苔的石壇與茅草大屋頂 */
  for(let i=0;i<4;i++)box(-7+i,i*2-2,-7+i,7-i,i*2+1,7-i,mossy);box(-3,3,-3,3,6,3,0);box(-1,3,3,1,5,7,0);for(let i=0;i<6;i++)box(-1,i-1,9-i,1,i-1,9-i,mossy);for(let i=0;i<4;i++){box(-1,i,8-i,1,i,8-i,K.STAIR);}
  for(const a of [-3,3])for(const c of [-3,3])for(let y=3;y<=6;y++)P(a,y,c,K.BEAM);box(-4,7,-4,4,7,4,K.BEAM);ring(-6,-6,6,6,7,K.TSLOPE);box(-5,7,-5,5,7,5,K.BEAM);ring(-5,-5,5,5,8,K.TSLOPE);box(-4,8,-4,4,8,4,K.BEAM);ring(-4,-4,4,4,9,K.TSLOPE);box(-3,9,-3,3,9,3,K.THATCH);ring(-3,-3,3,3,10,K.TSLOPE);box(-2,10,-2,2,10,2,K.THATCH);gable(-2,2,0,2,11,K.TSLOPE);box(-2,11,-1,2,11,1,K.THATCH);box(-2,12,0,2,12,0,K.THATCH);P(0,14,0,K.EMERALD);
  P(0,3,-3,K.CHEST);for(const a of [-3,3]){P(a,3,-2,K.TORO_BASE);P(a,4,-2,K.TORO);}for(const a of [-2,2])lantern(a,10);torii(put,x,z+11,3,6);}
 else if(kind==='igloo'){for(let dy=0;dy<=4;dy++)for(let dz=-4;dz<=4;dz++)for(let dx=-4;dx<=4;dx++){const d=Math.hypot(dx,dy*1.05,dz);if(d<4.4)P(dx,1+dy,dz,d>3.3?(dy===2&&Math.abs(dz)<1?K.ICE:K.SNOW):0);}box(-1,1,3,1,3,6,K.SNOW);box(0,1,3,0,2,6,0);P(0,1,0,K.CAMPFIRE);P(-2,1,-1,K.CHEST);P(2,1,-1,K.TATAMI);P(2,2,-1,K.CAT);P(0,3,-2,K.CHOCHIN_W);for(const a of [-2,2])lantern(a,8);torii(put,x,z+9,3,5);}
 else if(kind==='obelisk'){/* 磐座：圍著注連繩的黑曜石御神體 */
  box(-4,-2,-4,4,0,4,K.BLACKSTONE);box(-1,1,-1,1,12,1,(a,b,c)=>{const t=Math.abs(a)+Math.abs(c);return b>11-t*3?0:b%4===0?K.MAGMA:K.OBSIDIAN;});P(0,12,0,K.REDSTONE);for(let a=-1;a<=1;a++){P(a,3,2,K.SHIMENAWA);P(a,3,-2,K.SHIMENAWA);P(2,3,a,K.SHIMENAWA);P(-2,3,a,K.SHIMENAWA);}
  for(const [a,c] of [[-4,-4],[4,-4],[-4,4],[4,4]]){P(a,1,c,K.BLACKSTONE);P(a,2,c,K.SOUL_TORCH);}P(0,1,3,K.CHEST);torii(put,x,z+7,3,6);}
 else{/* 苔庭遺跡：半塌的石牆、枯山水與傾頹的鳥居 */
  box(-5,-1,-4,5,0,4,mossy);box(-3,0,0,3,0,3,K.RAKED);for(let c=-4;c<=4;c++)for(let a=-5;a<=5;a++)if(Math.abs(a)===5||Math.abs(c)===4){const h=Math.floor(rand2(x+a,z+c,63)*5);for(let y=1;y<=h;y++)P(a,y,c,mossy(a,y,c));}
  for(const [a,c] of [[-2,-1],[2,-1],[-2,2],[2,2]])for(let y=1;y<=4;y++){if(rand3(x+a,y,z+c,64)<=.18)break;P(a,y,c,K.POST_R);}
  P(0,1,-2,K.CHEST);P(3,1,-2,K.GLOW_SHROOM);P(-1,1,1,K.GRANITE);P(1,1,2,K.MOSS);P(-4,1,1,K.TORO);P(4,1,2,K.TORO_BASE);P(-4,1,-3,K.LILY);P(4,1,-3,K.LILY);
  {const c=7,h=gh(-3,c),k=gh(3,c),t=Math.max(h,k)+5;for(let y=h+1;y<=t;y++)P(-3,y,c,K.POST_R);for(let y=k+1;y<=t-3;y++)P(3,y,c,K.POST_R);for(let a=-4;a<=0;a++){P(a,t+1,c,K.KASAGI);if(a!==-3)P(a,t-1,c,K.NUKI);}}}
}
