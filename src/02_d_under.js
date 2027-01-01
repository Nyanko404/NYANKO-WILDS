/* ───── 地下世界：離地面五十格以下的巨大空洞 ─────
   空洞的地板、頂板與生態只由 (x,z) 決定，每直行算一次並快取，不必逐格取樣 3D 雜訊；
   和原本的隧道、岩漿海共用同一層，所以挖得到、走得到。入口是地表的「黃泉坂」螺旋石階。 */
const U_LAKE=-88,UNDER={
 u_glow:{zh:'螢菇深林',en:'GLOWCAP HOLLOW',map:0x4fb8b0,top:BLOCK.MYCELIUM,under:BLOCK.DIRT,roof:BLOCK.DEEPSLATE,amb:[.030,.105,.110],fauna:['frog','rabbit','cat']},
 u_lush:{zh:'苔庭秘境',en:'MOSSLIGHT GARDEN',map:0x6fa04a,top:BLOCK.MOSS,under:BLOCK.DIRT,roof:BLOCK.MOSS,amb:[.062,.095,.040],fauna:['capy','frog','tanuki']},
 u_crystal:{zh:'紫晶聖域',en:'AMETHYST SANCTUM',map:0x9a68d0,top:BLOCK.DEEPSLATE,under:BLOCK.QUARTZ,roof:BLOCK.DEEPSLATE,amb:[.078,.048,.125],fauna:['rabbit','cat']},
 u_ice:{zh:'永凍冰宮',en:'FROZEN DEEP',map:0x8fc4e8,top:BLOCK.SNOW,under:BLOCK.PACKED_ICE,roof:BLOCK.PACKED_ICE,amb:[.050,.090,.135],cold:1,fauna:['fox','rabbit']},
 u_inferno:{zh:'熔岩煉獄',en:'MOLTEN ABYSS',map:0xc8452a,top:BLOCK.BASALT,under:BLOCK.BLACKSTONE,roof:BLOCK.BASALT,amb:[.150,.048,.018],hot:1,fauna:['magma']}};
const underCache=new Map();
/** 空洞的直行資料：f 地板、c 頂板（最後一格空氣的上方）、b 生態、w 液面；沒有空洞時為 null */
function underCol(x,z){
 const k=x*4194304+z;let o=underCache.get(k);if(o!==undefined)return o;if(underCache.size>90000)underCache.clear();
 let m=clamp((noise(x*.0083+31,z*.0083-17)+.16)*2.9,0,1);o=null;
 if(m>0){
  /* 石柱：頂和底往中間長，連在一起時就是整根柱子 */
  const p=noise(x*.055+9,z*.055+4),n=noise(x*.021-6,z*.021+13),pl=clamp((p-.50)*5.5,0,1);m=Math.sqrt(m)*(1-pl*pl);
  let f=Math.round(-85+n*8+noise(x*.09,z*.09-8)*1.5+(1-m)*7),h=m*(23+13*noise(x*.017+50,z*.017))+noise(x*.13,z*.13+60)*1.8;
  if(h>=4){
   const u=noise(x*.0046+70,z*.0046+5)+noise(x*.05,z*.05)*.05,v=noise(x*.0046-30,z*.0046+44)+noise(x*.05+9,z*.05)*.05;
   const b=u>.24?'u_inferno':u<-.28?'u_ice':v>.14?'u_crystal':v<-.16?'u_glow':'u_lush';
   let c=Math.min(-34,f+1+Math.round(h));const r=rand2(x,z,9101);
   /* 鐘乳石與石筍 */if(h>9){if(r>.976)c-=2+Math.floor((r-.976)*220);else if(r<.012&&f>U_LAKE)f+=1+Math.floor(r*330);}
   if(c-f>3)o={f,c,b,w:f<U_LAKE?U_LAKE:-999};}
 }
 underCache.set(k,o);return o;}
/** 回傳 undefined 代表不在空洞範圍內，照原本的地層 */
function underBlock(x,y,z,o){
 if(y>o.f&&y<o.c)return y<=o.w?(o.b==='u_inferno'?BLOCK.LAVA:o.b==='u_ice'&&y===o.w?BLOCK.ICE:BLOCK.WATER):0;
 const b=UNDER[o.b];if(y<=o.f&&y>o.f-4){const r=rand3(x,y,z,9103);
  if(y<o.f)return b.under;if(o.f<U_LAKE)return o.b==='u_inferno'?BLOCK.MAGMA:o.b==='u_ice'?BLOCK.PACKED_ICE:r<.5?BLOCK.CLAY:BLOCK.GRAVEL;
  if(o.b==='u_inferno')return r<.10?BLOCK.MAGMA:r<.3?BLOCK.BLACKSTONE:b.top;if(o.b==='u_crystal')return r<.16?BLOCK.AMETHYST:r<.30?BLOCK.QUARTZ:b.top;if(o.b==='u_lush'&&r<.10)return BLOCK.MOSSY;return b.top;}
 if(y>=o.c&&y<o.c+3){const r=rand2(x>>1,z>>1,9105);if(y===o.c){if(o.b==='u_lush'&&r>.988)return BLOCK.GLOWSTONE;if(o.b==='u_ice'&&r>.990)return BLOCK.SEA_LANTERN;if(o.b==='u_inferno'&&r>.965)return BLOCK.MAGMA;if(o.b==='u_crystal'&&r>.72)return BLOCK.AMETHYST;}return b.roof;}
 return undefined;}

/* ───── 黃泉坂：從地表通到空洞的入口 ───── */
const PIT_C=118,pitCache=new Map(),YOMI_C=104,yomiCache=new Map();
function pitSpec(cx,cz){
 const k=chunkKey(cx,cz);if(pitCache.has(k))return pitCache.get(k);let o=null;
 if(worldGen>2)for(let i=0;i<90;i++){const x=cx*PIT_C+16+Math.floor(rand2(cx*31+i,cz,9201)*(PIT_C-32)),z=cz*PIT_C+16+Math.floor(rand2(cx,cz*31+i,9203)*(PIT_C-32)),u=underCol(x,z);
  if(!u||u.c-u.f<11||u.f<=U_LAKE+1||u.b==='u_inferno')continue;let ok=true;for(let a=0;a<8&&ok;a++){const q=underCol(x+Math.round(Math.cos(a*.785)*7),z+Math.round(Math.sin(a*.785)*7));ok=!!q&&q.c-q.f>6&&q.f>U_LAKE&&Math.abs(q.f-u.f)<6;}if(!ok)continue;
  const c=column(x,z);if(c.h<=SEA+2||c.l||c.v||volcanoNear(x,z,16))continue;const [sp,lo]=flatness(x,z,9);if(sp>8||lo<=SEA+1)continue;
  let near=false;for(let vz=Math.floor((z-40)/72);vz<=Math.floor((z+40)/72)&&!near;vz++)for(let vx=Math.floor((x-40)/72);vx<=Math.floor((x+40)/72);vx++){const v=villageSpec(vx,vz);if(v&&Math.hypot(v.x-x,v.z-z)<38)near=true;}
  for(let vz=Math.floor((z-32)/88);vz<=Math.floor((z+32)/88)&&!near;vz++)for(let vx=Math.floor((x-32)/88);vx<=Math.floor((x+32)/88);vx++){const v=landmarkSpec(vx,vz);if(v&&Math.hypot(v.x-x,v.z-z)<30)near=true;}
  if(near)continue;/* 入口朝 +x：門前的地面要平緩，走得上來 */const g=heightBlock(x+9,z);let walk=g>SEA+1;for(let a=10;a<14&&walk;a++)walk=Math.abs(heightBlock(x+a,z)-heightBlock(x+a-1,z))<2;if(!walk)continue;o={x,z,base:g,f:u.f,kind:'pit',clear:13,id:k};break;}
 pitCache.set(k,o);return o;}
/** 範圍內的入口；m 是往外多找的格數 */
function pitsNear(x0,z0,x1,z1,m){const out=[];if(worldGen<3)return out;for(let cz=Math.floor((z0-m)/PIT_C);cz<=Math.floor((z1+m)/PIT_C);cz++)for(let cx=Math.floor((x0-m)/PIT_C);cx<=Math.floor((x1+m)/PIT_C);cx++){const s=pitSpec(cx,cz);if(s&&s.x>=x0-m&&s.x<=x1+m&&s.z>=z0-m&&s.z<=z1+m)out.push(s);}return out;}
/** 螺旋石階：每圈下降 10 格，內側 3 格是直落到水池的天井 */
function buildPit(s,put,map){
 const T=s.base,K=BLOCK,x0=Math.max(s.x-9,map.x0),x1=Math.min(s.x+9,map.x0+GW-1),z0=Math.max(s.z-9,map.z0),z1=Math.min(s.z+9,map.z0+GW-1);
 for(let z=z0;z<=z1;z++)for(let x=x0;x<=x1;x++){const a=x-s.x,c=z-s.z,d=Math.hypot(a,c);if(d>8.3)continue;const th=(Math.atan2(c,a)/6.28318+1)%1,u=underCol(x,z),h=heightBlock(x,z),fl=u?u.f:s.f,in_=d<6.6;
  for(let y=Math.max(h,T)+5;y>fl;y--){const hall=u&&y<u.c;if(!in_){/* 井壁：擋住水、沙與洞穴 */if(a>0&&Math.abs(c)<2&&y>=T)put(x,y,z,y===T?K.PAVE:0);else if(!hall&&y<=Math.max(h,T)&&d<7.7)put(x,y,z,y>h-1?K.PAVE:rand3(x,y,z,9211)<.3?K.MOSSY:K.STONE_BRICKS);continue;}
   if(y>T){put(x,y,z,0);continue;}const st=((T-y-Math.floor(th*10))%10+10)%10;
   if(d>=2.9&&st===0){put(x,y,z,K.PAVE);continue;}
   /* 靠牆的燈：每五階一盞 */if(!hall&&d>=5.7&&st===7&&Math.abs(th*10%5-.5)<.42){put(x,y,z,K.LAMP);continue;}put(x,y,z,0);}
  if(d<2.9){/* 水池：直接跳下去也不會受傷 */for(let i=0;i<3;i++)put(x,s.f-i,z,K.WATER);put(x,s.f-3,z,K.STONE_BRICKS);for(let y=fl;y>s.f;y--)put(x,y,z,0);}
  else if(in_&&d<4.2)for(let i=0;i<4;i++)put(x,s.f-i,z,K.STONE_BRICKS);}
 /* 入口的鳥居與彼岸花 */const g=T+1;for(let c=-1;c<=1;c++){put(s.x+9,T,s.z+c,K.PAVE);for(let i=1;i<5;i++)put(s.x+9,T+i,s.z+c,0);}for(const c of [-2,2])for(let y=T;y>heightBlock(s.x+9,s.z+c)&&y>T-8;y--)put(s.x+9,y,s.z+c,K.PAVE);gate(put,s.x+9,g,s.z,0,2,5);for(const [a,c] of [[9,-4],[9,4],[-8,0]]){const y=heightBlock(s.x+a,s.z+c);put(s.x+a,y+1,s.z+c,K.TORO_BASE);put(s.x+a,y+2,s.z+c,K.TORO);}
 for(let i=0;i<26;i++){const t=rand2(s.x+i,s.z,9213)*6.283,r=8.6+rand2(s.x,s.z+i,9215)*3.4,x=s.x+Math.round(Math.cos(t)*r),z=s.z+Math.round(Math.sin(t)*r),y=heightBlock(x,z);if(y>SEA&&map.get(x,y,z)&&T_OPAQUE[map.get(x,y,z)]&&!map.get(x,y+1,z))put(x,y+1,z,K.LILY);}}
/** 不看地表高度的鳥居（地底用）：axis 0 面向 x、1 面向 z */
function gate(put,x,y,z,axis,w,h){const K=BLOCK,P=(a,b,t)=>axis?put(x+a,y+b,z,t):put(x,y+b,z+a,t);for(const a of [-w,w])for(let b=0;b<h;b++)P(a,b,K.VERMILION);for(let a=-w-1;a<=w+1;a++)P(a,h,K.VERMILION);for(let a=-w-1;a<=w+1;a++)P(a,h+1,K.BLACK_LACQUER);for(let a=-w+1;a<w;a++)P(a,h-2,K.VERMILION);}

/* ───── 黃泉神社：空洞裡的遺跡，有寶箱 ───── */
function yomiSpec(cx,cz){const k=chunkKey(cx,cz);if(yomiCache.has(k))return yomiCache.get(k);let o=null;
 for(let i=0;i<12;i++){const x=cx*YOMI_C+18+Math.floor(rand2(cx*17+i,cz,9301)*(YOMI_C-36)),z=cz*YOMI_C+18+Math.floor(rand2(cx,cz*17+i,9303)*(YOMI_C-36));let lo=99,hi=-999,ok=true;
  for(let c=-6;c<=14&&ok;c+=5)for(let a=-6;a<=6;a+=6){const u=underCol(x+a,z+c);if(!u||u.c-u.f<11){ok=false;break;}lo=Math.min(lo,u.f);hi=Math.max(hi,u.f);}
  if(!ok||hi-lo>5||lo<=U_LAKE)continue;if(pitsNear(x,z,x,z,26).length)continue;o={x,z,base:hi,kind:'yomi',id:k,b:underCol(x,z).b};break;}
 yomiCache.set(k,o);return o;}
function yomiNear(x0,z0,x1,z1,m){const out=[];for(let cz=Math.floor((z0-m)/YOMI_C);cz<=Math.floor((z1+m)/YOMI_C);cz++)for(let cx=Math.floor((x0-m)/YOMI_C);cx<=Math.floor((x1+m)/YOMI_C);cx++){const s=yomiSpec(cx,cz);if(s&&s.x>=x0-m&&s.x<=x1+m&&s.z>=z0-m&&s.z<=z1+m)out.push(s);}return out;}
function buildYomi(s,put){
 const K=BLOCK,g=s.base,P=(a,y,c,t)=>put(s.x+a,g+y,s.z+c,t),R=(a,c)=>rand2(s.x+a,s.z+c,9311),base=(a,c,t)=>{const u=underCol(s.x+a,s.z+c),e=(u?u.f:g)-g;for(let y=0;y>=Math.max(e,-9);y--)P(a,y,c,y?K.DEEP_BRICKS:t);for(let y=1;y<9;y++)if(!u||g+y<u.c)P(a,y,c,0);};
 for(let c=-6;c<=5;c++)for(let a=-6;a<=6;a++)base(a,c,R(a,c)<.2?K.MOSSY:K.DEEP_BRICKS);
 for(let c=6;c<=15;c++)for(let a=-1;a<=1;a++)base(a,c,R(a,c)<.25?K.MOSSY:K.PAVE);
 /* 拜殿：四柱、斷瓦屋頂與靈火 */
 for(let c=-4;c<=0;c++)for(let a=-3;a<=3;a++){P(a,1,c,K.STONE_BRICKS);if(R(a+40,c)>.18)P(a,6,c,K.KAWARA);if(Math.abs(a)<3&&c>-4&&c<0)P(a,7,c,K.KAWARA);}
 for(const a of [-3,3])for(const c of [-4,0])for(let y=2;y<6;y++)P(a,y,c,K.VERMILION);for(let a=-2;a<=2;a++)for(let y=2;y<6;y++)P(a,y,-4,R(a+9,y)<.3?0:K.CEDAR);
 P(0,2,-3,K.CHEST);P(-1,2,-3,K.CHOCHIN_W);P(1,2,-3,K.CHOCHIN_W);for(const a of [-2,2])P(a,2,-1,K.SOUL_TORCH);
 for(const [a,c] of [[-5,4],[5,4],[-5,-5],[5,-5],[-2,8],[2,8],[-2,12],[2,12]]){base(a,c,K.PAVE);P(a,1,c,K.TORO_BASE);P(a,2,c,K.TORO);}
 for(const c of [7,10,13]){base(-3,c,K.PAVE);base(3,c,K.PAVE);gate(put,s.x,g+1,s.z+c,1,3,5);}
 for(let i=0;i<14;i++){const a=Math.floor(R(i,31)*11)-5,c=Math.floor(R(i,33)*4)+2;if(Math.abs(a)>1&&Math.abs(a)<5){P(a,0,c,K.MOSS);P(a,1,c,K.LILY);}}}

/* ───── 地底的景物：巨菇、水晶、冰柱、垂藤 ───── */
const UD_C=7;
function buildUnder(map,put){
 const X0=map.x0,Z0=map.z0,X1=X0+GW-1,Z1=Z0+GW-1,d=map.d,K=BLOCK,pits=pitsNear(X0,Z0,X1,Z1,20),inPit=(x,z,r)=>pits.some(s=>Math.hypot(s.x-x,s.z-z)<r);let any=false;
 for(let z=Z0;z<=Z1;z++)for(let x=X0;x<=X1;x++){const u=underCol(x,z);if(!u)continue;any=true;if(inPit(x,z,8.4))continue;const o=((z-Z0)*GW+(x-X0))*WORLD_H-MIN_Y,r=rand2(x,z,9401),b=u.b;
  if(u.f>U_LAKE&&d[o+u.f]&&T_OPAQUE[d[o+u.f]]&&!d[o+u.f+1]){let p=0;const n=noise(x*.09+3,z*.09);
   if(b==='u_glow')p=r<.09?K.GLOW_SHROOM:r<.13?K.MUSHROOM:r<.16?K.FERN:0;else if(b==='u_lush')p=n>.05&&r<.30?K.FERN:r<.04?K.GLOW_SHROOM:r<.07?K.BLUEBELL:r<.085?K.LILY:0;else if(b==='u_crystal')p=r<.020?K.GLOW_SHROOM:0;if(p)d[o+u.f+1]=p;}
  if(b==='u_lush'&&u.c-u.f>9&&rand2(x,z,9403)<.055&&d[o+u.c]){const L=2+Math.floor(rand2(x,z,9405)*Math.min(9,(u.c-u.f)*.5));for(let i=1;i<=L&&!d[o+u.c-i];i++)d[o+u.c-i]=K.VINE;}
  if(b==='u_glow'&&u.c-u.f>9&&rand2(x,z,9407)<.012&&d[o+u.c]&&!d[o+u.c-1])d[o+u.c-1]=K.NEON_C;}
 if(!any)return;
 for(let cz=Math.floor((Z0-6)/UD_C);cz<=Math.floor((Z1+6)/UD_C);cz++)for(let cx=Math.floor((X0-6)/UD_C);cx<=Math.floor((X1+6)/UD_C);cx++){
  const q=rand2(cx,cz,9411);if(q>.62)continue;const x=cx*UD_C+1+Math.floor(rand2(cx,cz,9413)*5),z=cz*UD_C+1+Math.floor(rand2(cx,cz,9415)*5),u=underCol(x,z);if(!u||u.f<=U_LAKE||inPit(x,z,14))continue;const H=u.c-u.f,f=u.f,r=rand2(cx,cz,9417),r2=rand2(cx,cz,9419);if(H<9)continue;
  const soft=(a,y,c,t)=>{if(!map.get(a,y,c))put(a,y,c,t);};
  if(u.b==='u_glow'){/* 巨型螢菇：菌蓋底面會發光 */const h=Math.min(H-5,5+Math.floor(r*10)),R=2+Math.floor(r2*2.6);for(let i=1;i<=h;i++)put(x,f+i,z,K.MUSHROOM_STEM);
   for(let c=-R;c<=R;c++)for(let a=-R;a<=R;a++){const e=Math.hypot(a,c);if(e>R+.35)continue;const rim=e>R-.75;soft(x+a,f+h+(rim?0:1),z+c,K.MUSHROOM_CAP);if(rim&&R>2)soft(x+a,f+h-1,z+c,K.MUSHROOM_CAP);if(!rim&&(a||c)&&(a+c&1)===0&&Math.abs(a)+Math.abs(c)===2)soft(x+a,f+h,z+c,K.NEON_C);}}
  else if(u.b==='u_crystal'){/* 斜生的水晶簇 */const h=3+Math.floor(r*Math.min(9,H*.4)),dx=(r2-.5)*.9,dz=(rand2(cx,cz,9421)-.5)*.9,w=r>.6?1:0;for(let i=0;i<=h;i++){const t=1-i/h,e=Math.round(w*t);for(let c=-e;c<=e;c++)for(let a=-e;a<=e;a++)if(Math.abs(a)+Math.abs(c)<=e)soft(x+Math.round(dx*i)+a,f+i,z+Math.round(dz*i)+c,i===h&&r2>.45?K.NEON_P:K.AMETHYST);}}
  else if(u.b==='u_ice'){/* 從頂垂下或由地升起的冰柱 */const h=3+Math.floor(r*Math.min(10,H*.42)),up=r2>.42,w=1+Math.floor(r*1.4);for(let i=0;i<=h;i++){const e=Math.round(w*(1-i/h));for(let c=-e;c<=e;c++)for(let a=-e;a<=e;a++)if(Math.abs(a)+Math.abs(c)<=e){const Y=up?f+i:u.c-i;soft(x+a,Y,z+c,rand3(x+a,Y,z+c,5)>.35?K.PACKED_ICE:K.ICE);}}if(up&&r2>.80)soft(x,f+h+1,z,K.SEA_LANTERN);}
  else if(u.b==='u_lush'){if(q<.20){const h=3+Math.floor(r*4);for(let i=1;i<=h;i++)put(x,f+i,z,K.JUNGLE_LOG);for(let y=-1;y<=1;y++)for(let c=-2;c<=2;c++)for(let a=-2;a<=2;a++)if(a*a+c*c+y*y*2.4<=5.2&&rand3(x+a,y,z+c,7)>.14)soft(x+a,f+h+y+1,z+c,K.JUNGLE_LEAF);soft(x+1,f+h-1,z,K.CHOCHIN_W);}
   else if(q<.36){for(let c=-1;c<=1;c++)for(let a=-1;a<=1;a++)for(let y=0;y<2;y++)if(rand3(x+a,y,z+c,9)>.28+y*.3)soft(x+a,f+1+y,z+c,K.MOSSY);}}
  else if(q<.30){/* 玄武岩柱群 */for(let c=-1;c<=1;c++)for(let a=-1;a<=1;a++){const v=underCol(x+a,z+c);if(!v||v.f<=U_LAKE)continue;const h=1+Math.floor(rand2(x+a,z+c,9423)*(2+r*7));for(let i=1;i<=h;i++)soft(x+a,v.f+i,z+c,i===h&&r2>.7?K.MAGMA:K.BASALT);}}}
 for(const s of yomiNear(X0,Z0,X1,Z1,17))buildYomi(s,put);}

/** 玩家目前所在的地下生態；不在空洞裡時為空字串 */
function underAt(p){if(dim)return'';const y=p.y/B;if(y>-34)return'';const u=underCol(Math.floor(p.x/B),Math.floor(p.z/B));return u&&y>u.f-6&&y<u.c+3?u.b:'';}
const seenUnder=new Set(),UND={cur:'',t:0,sp:0,k:0};
/* 一般洞穴：極弱的環境光，看得出岩壁輪廓，但仍需要火把 */const CAVE_AMB=[.0075,.0085,.0115];
/** 每幀：環境光慢慢換成該區的顏色，並撒一點飄浮物 */
function stepUnder(dt){
 if((UND.t-=dt)<=0){UND.t=.25;UND.cur=gameStarted?underAt(player.pos):'';}
 const a=U.uUnder.value,b=DIM_AMB[dim]||UND.cur&&UNDER[UND.cur].amb||(U.uCave.value>.5?CAVE_AMB:null),q=1-Math.exp(-dt*1.6);a.x+=((b?b[0]:0)-a.x)*q;a.y+=((b?b[1]:0)-a.y)*q;a.z+=((b?b[2]:0)-a.z)*q;
 if(dim&&dt&&gameStarted&&Math.random()<dt*26*Math.min(1.5,cfg.particles)){const p=player.pos;emit(p.x+rs()*34,p.y+rs()*16+6,p.z+rs()*34,rs(),dim===1?1.6:.3,rs(),dim===1?P_EMBER:P_MAGIC);}
 if(!UND.cur||!dt)return;UND.sp+=dt*16*Math.min(1.5,cfg.particles);while(UND.sp>1){UND.sp--;const p=player.pos,x=p.x+rs()*30,y=p.y+Math.random()*22,z=p.z+rs()*30;if(getWorldBlock(Math.floor(x/B),Math.floor(y/B),Math.floor(z/B)))continue;
  const k=UND.cur;emit(x,y,z,rs()*.7,k==='u_inferno'?2.4:k==='u_ice'?-1:.3,rs()*.7,k==='u_inferno'?P_EMBER:k==='u_ice'?P_SNOW:P_MAGIC);}}
function underClear(){underCache.clear();pitCache.clear();yomiCache.clear();seenUnder.clear();UND.cur='';UND.last='';UND.t=0;}
