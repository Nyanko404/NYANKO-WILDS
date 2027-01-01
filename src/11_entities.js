/* ───── 生物模型：以方塊組成，每個肢體為獨立網格以便播放動畫 ───── */
const linByte=v=>Math.round(Math.sqrt(Math.pow(v/255,2.2))*255);
const tintOfHex=h=>[linByte(h>>16&255),linByte(h>>8&255),linByte(h&255)];
/** box：[x0,y0,z0,x1,y1,z1,顏色,發光,粗糙度]，邊緣自動倒角；也可放入 loft()、ball() 產生的曲面 */
function boxGeo(list,flag=0){const G=new Geo(24*list.length+24);for(const it of list){if(typeof it==='function'){it(G,flag);continue;}const [x0,y0,z0,x1,y1,z1,hex,glow=0,rough=205]=it,t=tintOfHex(hex),b=Math.min(.07,.2*Math.min(x1-x0,y1-y0,z1-z0)),c=[(x0+x1)/2,(y0+y1)/2,(z0+z1)/2],e=[(x1-x0)/2,(y1-y0)/2,(z1-z0)/2],V=(s,a)=>{/* 角點：a 為所屬面的軸 */const q=[0,1,2].map(i=>c[i]+s[i]*(i===a?e[i]:e[i]-b));return q;},put=(q,n)=>{G.room(q.length,6);const s=G.n,l=Math.hypot(...n);for(const v of q)G.vert(v[0],v[1],v[2],n[0]/l,n[1]/l,n[2]/l,t[0],t[1],t[2],1,0,0,glow,rough,F_PLAIN|flag,1);const u=[0,1,2].map(i=>q[1][i]-q[0][i]),w=[0,1,2].map(i=>q[2][i]-q[0][i]),f=(u[1]*w[2]-u[2]*w[1])*n[0]+(u[2]*w[0]-u[0]*w[2])*n[1]+(u[0]*w[1]-u[1]*w[0])*n[2]<0,I=G.i;let k=G.ni;for(let j=2;j<q.length;j++){I[k++]=s;I[k++]=s+(f?j:j-1);I[k++]=s+(f?j-1:j);}G.ni=k;};
  for(let a=0;a<3;a++){const u=(a+1)%3,w=(a+2)%3;for(const s of [-1,1]){const n=[0,0,0];n[a]=s;put([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{const q=[0,0,0];q[a]=s;q[u]=i;q[w]=j;return V(q,a);}),n);}
   if(b>.004)for(const i of [-1,1])for(const j of [-1,1]){const n=[0,0,0];n[u]=i;n[w]=j;const q=k=>{const r=[0,0,0];r[u]=i;r[w]=j;r[a]=k;return r;};put([V(q(-1),u),V(q(1),u),V(q(1),w),V(q(-1),w)],n);}}
  if(b>.004)for(const i of [-1,1])for(const j of [-1,1])for(const k of [-1,1]){const n=[i,j,k];put([V(n,0),V(n,1),V(n,2)],n);}}return G.build();}
const modelCache=new Map();
/** parts：名稱→[樞紐, boxes] */
const modelPool=new Map(),LOD_T={low:[52,96],medium:[80,120],high:[128,168],ultra:[180,224]};/* 換成簡化模型、停止投影的距離，隨遠景精細度 */
function makeModel(key,def){let g=modelCache.get(key);if(!g){g={};for(const [k,[pv,bx]] of Object.entries(def()))g[k]=[pv,boxGeo(bx)];LODK=.5;try{for(const [k,[,bx]] of Object.entries(def()))g[k].push(boxGeo(bx));}finally{LODK=1;}modelCache.set(key,g);}
 /* 先從物件池拿，用過的姿勢全部歸零 */const old=modelPool.get(key)?.pop();if(old){const r=old.root;r.position.set(0,0,0);r.rotation.set(0,0,0);r.scale.set(1,1,1);r.visible=true;r.userData={};for(const [k,[pv]] of Object.entries(g)){const m=old.parts[k];m.position.set(...pv);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.visible=true;}setModelLod(old,0);return old;}
 const root=new THREE.Group(),parts={},lods=[];for(const [k,[pv,geo,low]] of Object.entries(g)){const m=new THREE.Mesh(geo,blockMat);m.position.set(...pv);root.add(m);parts[k]=m;m.userData.low=low;lods.push(m,geo,low);/* 由群體繪製負責，部位本身不畫 */m.layers.mask=0;}root.rotation.order='YXZ';return{root,parts,lods,lod:0,key,pl:Object.values(parts)};}
/** 0 完整、1 簡化、2 簡化且不投影 */
function setModelLod(o,l){if(o.lod===l)return;o.lod=l;const L=o.lods;for(let i=0;i<L.length;i+=3){L[i].geometry=l?L[i+2]:L[i+1];}}
const lodFor=(d,l,D=LOD_T[cfg.farLod]??LOD_T.high)=>d>D[1]+(l>1?-4:4)?2:d>D[0]+(l>0?-4:4)?1:0;
/** 收回模型；每種最多留 8 個 */
function freeModel(key,o){scene.remove(o.root);let L=modelPool.get(key);if(!L)modelPool.set(key,L=[]);if(L.length<8)L.push({root:o.root,parts:o.parts,lods:o.lods,lod:o.lod,key,pl:o.pl});}
const SPECIES={
 cow:{zh:'乳牛',hp:10,sp:5,model:CRE.cow,drop:[[100,2]]},
 sheep:{zh:'綿羊',hp:8,sp:5,model:CRE.sheep,drop:[[54,1],[100,1]]},
 pig:{zh:'豬',hp:8,sp:5.5,model:CRE.pig,drop:[[100,2]]},
 chicken:{zh:'雞',hp:4,sp:4.5,bird:1,model:CRE.chicken,drop:[[100,1]]},
 rabbit:{zh:'兔子',hp:3,sp:9,hop:1,model:CRE.rabbit,drop:[[100,1]]},
 deer:{zh:'鹿',hp:10,sp:10,shy:1,model:CRE.deer,drop:[[100,2]]},
 fox:{zh:'雪狐',hp:6,sp:9.5,shy:1,model:CRE.fox,drop:[[54,1]]},
 bear:{zh:'北極熊',hp:26,sp:6.5,dmg:4,neutral:1,model:CRE.bear,drop:[[100,3]]},
 penguin:{zh:'企鵝',hp:6,sp:3.4,bird:1,model:CRE.penguin,drop:[[100,1]]},
 camel:{zh:'駱駝',hp:16,sp:5,model:CRE.camel,drop:[[100,2]]},
 jaguar:{zh:'美洲豹',hp:16,sp:8,dmg:3,neutral:1,model:CRE.jaguar,drop:[[100,2]]},
 frog:{zh:'樹蛙',hp:2,sp:6,hop:1,model:CRE.frog,drop:[]},
 mooshroom:{zh:'菇牛',hp:10,sp:5,model:CRE.mooshroom,drop:[[95,2],[100,1]]},
 goat:{zh:'山羊',hp:9,sp:8,model:CRE.goat,drop:[[100,1]]},
 dolphin:{zh:'海豚',hp:14,sp:12,swim:1,friend:1,leap:17,breath:1,turn:1.8,lo:2,hi:1.6,dep:4,group:[2,3],big:1.2,r:2,hh:2.4,model:CRE.dolphin,drop:[[100,1]]},
 turtle:{zh:'海龜',hp:14,sp:3.6,swim:1,turn:.9,lo:1.1,hi:1.4,breath:1,beat:.5,r:1.5,hh:1.6,model:CRE.turtle,drop:[]},
 ray:{zh:'鬼蝠魟',hp:10,sp:5.5,swim:1,turn:.9,lo:1.6,hi:3,dep:3,beat:.35,group:[1,2],r:1.9,hh:1.4,model:CRE.ray,drop:[[100,1]]},
 shark:{zh:'鯊魚',hp:22,sp:8.5,swim:1,side:1,dmg:4,turn:1.3,lo:2,hi:2.4,dep:4,big:1.4,r:2.2,hh:2.4,model:CRE.shark,drop:[[100,2]]},
 jelly:{zh:'水母',hp:3,sp:1.1,swim:1,jelly:1,turn:.4,lo:2.4,hi:1.8,dep:3,group:[3,4],r:.9,hh:2,model:CRE.jelly,drop:[]},
 whale:{zh:'座頭鯨',hp:60,sp:4.6,swim:1,breath:1,turn:.35,lo:3.2,hi:3.6,dep:8,big:4,beat:.5,r:4.5,hh:5,model:CRE.whale,drop:[[100,6]]},
 crab:{zh:'螃蟹',hp:3,sp:3.6,side2:1,model:CRE.crab,drop:[[100,1]]},
 gull:{zh:'海鷗',hp:4,sp:11,bird:1,fly:1,alt:[9,20],beat:8,group:[2,4],r:.9,hh:1.8,model:CRE.gull,drop:[[54,1]]},
 hawk:{zh:'黑鳶',hp:8,sp:12,bird:1,fly:1,circle:1,never:1,alt:[28,46],beat:6,r:1.1,hh:2.2,model:CRE.hawk,drop:[[54,1]]},
 crow:{zh:'烏鴉',hp:4,sp:10,bird:1,fly:1,alt:[10,22],beat:10,group:[2,3],r:.9,hh:1.8,model:CRE.crow,drop:[[54,1]]},
 parrot:{zh:'金剛鸚鵡',hp:4,sp:10,bird:1,fly:1,alt:[12,24],beat:11,group:[2,3],r:.9,hh:1.8,model:CRE.parrot,drop:[[54,1]]},
 crane:{zh:'丹頂鶴',hp:8,sp:10,bird:1,fly:1,long:1,alt:[12,26],beat:5,group:[2,2],r:1.1,hh:4.6,model:CRE.crane,drop:[[54,1]]},
 bat:{zh:'蝙蝠',hp:2,sp:9,bird:1,fly:1,flap:1,never:1,night:1,alt:[7,16],beat:17,r:.8,hh:1.2,model:CRE.bat,drop:[]},
 cat:{zh:'三花貓',hp:6,sp:9,model:CRE.cat,drop:[]},
 tanuki:{zh:'狸貓',hp:6,sp:7,shy:1,model:CRE.tanuki,drop:[[54,1]]},
 boar:{zh:'山豬',hp:14,sp:7.5,dmg:3,neutral:1,model:CRE.boar,drop:[[100,2]]},
 capy:{zh:'水豚',hp:10,sp:4,model:CRE.capy,drop:[[100,1]]},
 zombie:{zh:'腐行者',hp:16,sp:5.2,dmg:3,hostile:1,burn:1,biped:1,model:()=>CRE.biped({skin:0x5f8a55,shirt:0x2f5a63,pants:0x3b3752,eye:0x2a0c08,kind:'zombie'}),drop:[[87,1]]},
 husk:{zh:'沙屍',hp:18,sp:5.4,dmg:3,hostile:1,biped:1,model:()=>CRE.biped({skin:0xa88a5c,shirt:0x7a5c38,pants:0x5e4630,eye:0x2a1408,kind:'husk'}),drop:[[41,2]]},
 stray:{zh:'霜靈',hp:14,sp:6,dmg:3,hostile:1,biped:1,model:()=>CRE.biped({skin:0xbfd8e2,shirt:0x5e7f92,pants:0x46606f,eye:0x7fe8ff,glow:120,kind:'stray'}),drop:[[82,1]]},
 spider:{zh:'暗影蛛',hp:12,sp:8.5,dmg:2,hostile:1,leap:1,model:CRE.spider,drop:[[54,1]]},
 magma:{zh:'岩漿怪',hp:14,sp:5,dmg:4,hostile:1,hop:1,fire:1,model:CRE.magma,drop:[[79,1]]}
};
const villagerModel=i=>()=>villagerSculpt(i);
/* 各生態系的動物 */
const FAUNA={meadow:['cow','sheep','pig','chicken','rabbit','capy'],flower:['sheep','rabbit','chicken','tanuki'],forest:['deer','boar','rabbit','tanuki'],birch:['deer','rabbit','cow','tanuki'],cherry:['sheep','rabbit','deer','tanuki','cat'],pine:['deer','fox','rabbit','boar'],marsh:['frog','frog','capy'],rainforest:['jaguar','frog','chicken','capy','boar'],savanna:['cow','goat','boar'],desert:['camel','rabbit'],badlands:['goat','camel'],snowfield:['bear','fox','rabbit'],snowtaiga:['fox','deer'],icespikes:['penguin','bear'],alpine:['goat'],cliffs:['goat'],snow_shore:['penguin'],mushroom:['mooshroom'],volcanic:['magma'],shore:['crab','crab'],river:['capy','frog']};
const mobs=[];
function addMob(kind,x,y,z){const d=SPECIES[kind],m=makeModel(kind,d.model);m.root.position.set(x,y,z);scene.add(m.root);const e={kind,d,...m,x,y,z,vx:0,vy:0,vz:0,yaw:Math.random()*6.28,ty:0,hp:d.hp,t:0,wt:0,go:false,flee:0,hurt:0,atk:0,ground:false,walk:0,stuck:0,angry:false,dead:0,/* 先列出全部欄位，形狀固定才不會每幀產生垃圾 */la:0,slow:0,swing:0,aware:false,burnT:0,yv:0,hopT:0,jc:0,jn:0,sv:0,air:0,am:0,up:0,sq:1,gz:0,gz2:0};e.ty=e.yaw;mobs.push(e);return e;}
function removeMob(i){freeModel(mobs[i].kind,mobs[i]);mobs.splice(i,1);}
const blockedAt=(x,y,z,r,h)=>solidAABB(x-r,y+.05,z-r,x+r,y+h,z+r);
/** 生物踏上半格高的台階；成功回傳 true */
function mobStep(m,x,z,r,h){const t=supportTop(x-r,z-r,x+r,z+r,m.y+B*.56,m.y+.02);if(t===-Infinity||blockedAt(x,t,z,r,h))return false;m.x=x;m.z=z;m.y=t+.001;return true;}
const cliffAhead=m=>{const X=Math.floor((m.x+Math.sin(m.yaw)*2.6)/B),Z=Math.floor((m.z+Math.cos(m.yaw)*2.6)/B),Y=Math.floor(m.y/B+.1);return passable(getWorldBlock(X,Y-1,Z))&&passable(getWorldBlock(X,Y-2,Z));};
let spawnT=0,lowLife=true;
function spawnStep(dt){if(dim){dimSpawn(dt);return;}
 spawnLife(dt);spawnT-=dt;if(spawnT>0)return;spawnT=lowLife?.2:.6;const p=camera.position,vd=Math.min(cfg.viewDistance*.8,170),R=(l,h)=>{const a=Math.random()*6.28,r=l+Math.random()*(h-l);return[p.x+Math.cos(a)*r,p.z+Math.sin(a)*r];};
 if(UND.cur&&p.y<-34*B){/* 地下世界的動物 */let n=0;for(const m of mobs)if(m.y<-34*B)n++;if(n<16){const [x,z]=R(24,Math.min(vd,110)),X=Math.floor(x/B),Z=Math.floor(z/B),u=underCol(X,Z);if(u&&u.f>U_LAKE&&u.c-u.f>5&&chunks.has(chunkKey(Math.floor(X/CS),Math.floor(Z/CS)))&&T_OPAQUE[getWorldBlock(X,u.f,Z)]&&passable(getWorldBlock(X,u.f+1,Z))&&!getWorldBlock(X,u.f+2,Z)){const L=UNDER[u.b].fauna,k=L[Math.random()*L.length|0];if(!(gameMode==='creative'&&SPECIES[k].hostile))addMob(k,(X+.5)*B,(u.f+1)*B+.1,(Z+.5)*B);}}}
 let an=0,ho=0;for(let i=mobs.length-1;i>=0;i--){const m=mobs[i],d=Math.hypot(m.x-p.x,m.z-p.z);if(d>vd+60||m.y<MIN_Y*B-10){stashMob(m);removeMob(i);continue;}m.d.hostile&&m.kind!=='magma'?ho++:m.d.swim||m.d.fly||an++;}lowLife=an<14;
 if(an<28){const [x,z]=R(40,vd),bx=Math.floor(x/B),bz=Math.floor(z/B);if(chunks.has(chunkKey(Math.floor(bx/CS),Math.floor(bz/CS)))){const c=column(bx,bz),list=FAUNA[c.b];if(list&&c.h>=SEA){const k=list[Math.floor(Math.random()*list.length)];if(!(gameMode==='creative'&&SPECIES[k].hostile)){const n=k==='bear'||k==='jaguar'||k==='magma'||k==='boar'||k==='cat'?1:2+Math.floor(Math.random()*3);for(let i=0;i<n;i++){const X=x+rs()*8,Z=z+rs()*8,g=getGround(X,Z,(c.h+3)*B);if(passable(getWorldBlock(Math.floor(X/B),Math.floor(g/B),Math.floor(Z/B)))&&getWorldBlock(Math.floor(X/B),Math.floor(g/B),Math.floor(Z/B))!==BLOCK.WATER&&(k==='magma'||getWorldBlock(Math.floor(X/B),Math.floor(g/B),Math.floor(Z/B))!==BLOCK.LAVA))addMob(k,X,g+.1,Z);}}}}}
 if(gameMode==='survival'&&ho<[0,8,12,16][diff()]){const [x,z]=R(44,110),bx=Math.floor(x/B),bz=Math.floor(z/B);if(!chunks.has(chunkKey(Math.floor(bx/CS),Math.floor(bz/CS))))return;const c=column(bx,bz),night=U.uDay.value<.25;let y=null;
  if(p.y<(column(Math.floor(p.x/B),Math.floor(p.z/B)).h-4)*B||!night){const py=Math.floor(p.y/B);for(let k=4;k>-7;k--){const q=py+k;if(q<c.h-4&&getWorldBlock(bx,q,bz)===0&&getWorldBlock(bx,q+1,bz)===0&&T_OPAQUE[getWorldBlock(bx,q-1,bz)]){y=q*B;break;}}}else if(c.h>SEA)y=getGround(x,z,(c.h+3)*B);
  if(y===null||nearLight(x,y,z))return;const b=BIOMES[c.b];addMob(pickHostile(b),(bx+.5)*B,y+.1,(bz+.5)*B);}
}
function nearLight(x,y,z){for(const c of chunks.values()){if(Math.abs(c.group.position.x+32-x)>70||Math.abs(c.group.position.z+32-z)>70)continue;for(const l of c.lights)if(Math.hypot((l.x+.5)*B-x,l.y*B-y,(l.z+.5)*B-z)<30)return true;}return false;}
function hurtMob(m,dmg,kx,kz){if(m.dead)return;m.hp-=dmg;m.hurt=.25;m.vx+=kx*9;m.vz+=kz*9;if(!m.d.swim)m.vy=7;if(m.d.fly&&m.sit)m.wt=0;m.angry=true;if(!m.d.hostile&&!m.d.neutral)m.flee=5;burstAt(m.x,m.y+2,m.z,P_HIT,9,5,.6);if(!m.d.boss)sfx('hit',m);else asfx('imp_soft',m);if(m.hp<=0)killMob(m);}
/** 所有死因共用：受擊變形歸零、掉落物 */
function killMob(m){if(m.dead)return;m.dead=.001;m.hurt=m.swing=0;m.root.scale.set(1,1,1);{if(gameMode==='survival')if(!(m.baby>0))for(const [id,n] of m.d.drop)for(let i=0;i<n+Math.floor(Math.random()*(1+ench(inv[selected],'loot')));i++)if(Math.random()<.8)dropItem(id,m.x,m.y+1.5,m.z);if(m.d.hostile)goal('hunter');if(!m.byEnv)dropXp(m.x,m.y+2,m.z,m.baby>0?0:HOSTILE_XP[m.kind]??(m.d.hostile||m.d.neutral?4:rn(1,3)));if(m.sad)dropItem(IT.SADDLE,m.x,m.y+2,m.z);if(m.d.boss)return;if(gameMode==='survival'&&m.d.hostile){if(Math.random()<.35)dropItem(MAT_PARTS,m.x,m.y+1.5,m.z);if(Math.random()<(m.kind==='magma'?.2:.04))dropItem(MAT_CORE,m.x,m.y+1.5,m.z);}}}
const wrapPi=a=>a-Math.PI*2*Math.round(a/(Math.PI*2));
function stepMobs(dt0,now){
 const p=player.pos,alive=gameMode==='survival'&&!player.dead;
 for(let i=mobs.length-1;i>=0;i--){const m=mobs[i],d=m.d;let dt=dt0;if(!m.dead){/* 遠處的動物降低更新頻率，中間幀只順著速度移動 */const q=Math.hypot(p.x-m.x,p.z-m.z);setModelLod(m,lodFor(q,m.lod));if(q>72&&m.hurt<=0){m.la+=dt0;if(m.la+dt0<=(q>120?.05:.034)){m.root.position.x+=m.vx*dt0;m.root.position.z+=m.vz*dt0;continue;}dt=m.la;}m.la=0;}m.t+=dt;m.hurt=Math.max(0,m.hurt-dt);m.atk-=dt;m.flee=Math.max(0,m.flee-dt);
  if(m.dead){if(d.boss){dragonDeath(m,dt);continue;}m.dead+=dt;if(cfg.ragdoll)ragStep(m,dt);else m.root.rotation.z=Math.min(1.57,m.dead*5);if(m.dead>(cfg.ragdoll?5:.8)){burstAt(m.x,m.y+1.5,m.z,P_STEAM,8,2,1);removeMob(i);}continue;}
  const dx=p.x-m.x,dz=p.z-m.z,dy=p.y-m.y,dist=Math.hypot(dx,dz);if((d.fuse||d.tele||d.own)&&mobAI(m,dt,p,dx,dy,dz,dist,alive))continue;if(d.swim){stepSwim(m,dt,p,dx,dy,dz,dist);continue;}if(d.fly){stepFly(m,dt,p,dx,dy,dz,dist);continue;}let sp=0;const chase=alive&&diff()>0&&dist<(d.tele?90:46)&&Math.abs(dy)<16&&(d.hostile||d.neutral&&m.angry)&&!(smokes.length&&(inSmoke(m.x,m.z)||inSmoke(p.x,p.z)));m.aware=chase;
  if(chase){m.ty=Math.atan2(dx,dz);sp=dist>2.1?d.sp:0;if(d.leap&&dist<16&&dist>6&&m.ground&&m.atk<0){m.vy=12;m.vx+=dx/dist*9;m.vz+=dz/dist*9;m.atk=1.4;}if(d.ranged)sp=rangedSp(m,dist,dt);else if(m.fz>0)sp*=.2;if(!d.ranged&&d.dmg&&dist<3.3&&Math.abs(dy)<5&&m.atk<=0){m.atk=1.1;m.swing=.4;hurtPlayer(mobDmg(d.dmg),dx/(dist||1),dz/(dist||1),d.zh);}}
  else if(m===player.ride){m.ty=yaw+Math.PI;m.yaw+=wrapPi(m.ty-m.yaw)*Math.min(1,dt*8);sp=RIDE[m.kind]*(m.rideF||0);}
  else if(!m.flee&&herdGoal(m,dist)){const g=herdGoal(m,dist);m.ty=Math.atan2(g[0],g[1]);sp=Math.hypot(g[0],g[1])>g[2]?d.sp*.75:0;}
  else{if(d.shy&&dist<17&&!m.flee&&!player.sneak)m.flee=2.5;if(m.flee){m.ty=Math.atan2(-dx,-dz)+Math.sin(m.t*2)*.5;sp=d.sp*1.55;}else{m.wt-=dt;if(m.wt<=0){m.go=Math.random()<.55;m.wt=m.go?1.5+Math.random()*4:2+Math.random()*5;if(m.go)m.ty=m.yaw+rs()*2.4;}sp=m.go?d.sp*.42:0;}}
  if(m.slow>0)sp*=.3;
  if(d.burn&&U.uDay.value>.6&&weather.rain<.3&&getWorldBlock(Math.floor(m.x/B),Math.floor(m.y/B)+3,Math.floor(m.z/B))===0&&column(Math.floor(m.x/B),Math.floor(m.z/B)).h*B<m.y+2){m.burnT=(m.burnT||0)+dt;if(Math.random()<dt*14)emit(m.x+rs(),m.y+2+rs()*2,m.z+rs(),0,2,0,P_FIRE);if(m.burnT>1){m.burnT=0;m.hp-=3;if(m.hp<=0){killMob(m);continue;}m.hurt=.25;sfx('hit',m);}}
  if(d.fire&&Math.random()<dt*7)emit(m.x+rs(),m.y+1.5,m.z+rs(),rs(),3,rs(),P_EMBER);
  const da=wrapPi(m.ty-m.yaw);/* 轉身有加減速 */m.yv=mix(m.yv??0,clamp(da*7,-5,5),1-Math.exp(-dt*12));m.yaw+=m.yv*dt;
  const water=getWorldBlock(Math.floor(m.x/B),Math.floor((m.y+.8)/B),Math.floor(m.z/B))===BLOCK.WATER,lav=getWorldBlock(Math.floor(m.x/B),Math.floor((m.y+.4)/B),Math.floor(m.z/B))===BLOCK.LAVA,k=1-Math.exp(-dt*(m.ground||water?9:1.2));if(lav&&!d.fire){m.burnT=2;m.lavT=(m.lavT??0)-dt;m.flee=Math.max(m.flee,2);if(m.lavT<=0){m.lavT=.5;hurtMob(m,3,0,0);emit(m.x,m.y+2,m.z,rs(),4,rs(),P_FIRE);if(m.dead)continue;}}if(d.hop&&sp){m.hopT=(m.hopT??0)-dt;if(m.ground&&m.hopT<=0){m.hopT=.8;m.vy=d.fire?13:9;}}
  m.vx+=(Math.sin(m.yaw)*sp-m.vx)*k;m.vz+=(Math.cos(m.yaw)*sp-m.vz)*k;m.vy=water?mix(m.vy,3.2,1-Math.exp(-dt*5)):Math.max(-50,m.vy-(d.bird?16:32)*dt);
  const r=.9,h=3;let hit=false;if(blockedAt(m.x,m.y+.1,m.z,r*.8,h)){let i=1;for(;i<40&&blockedAt(m.x,(Math.floor(m.y/B+1e-4)+i)*B+.001,m.z,r*.8,h);i++);m.y=(Math.floor(m.y/B+1e-4)+i)*B+.001;m.vy=0;}/* 被埋住就移到上方空位 */const nx=m.x+m.vx*dt,nz=m.z+m.vz*dt;
  /* 避免走下懸崖或踏進水中 */
  const edge=!chase&&!m.flee&&m.ground&&sp&&cliffAhead(m);if(edge){if(Math.abs(da)<.4)m.ty=m.yaw+2+Math.random();const q=Math.exp(-dt*20);m.vx*=q;m.vz*=q;}
  const ox=m.x,oz=m.z;
  if(!blockedAt(nx,m.y,m.z,r,h))m.x=nx;else if(!m.ground||!mobStep(m,nx,m.z,r,h))hit=true;if(!blockedAt(m.x,m.y,nz,r,h))m.z=nz;else if(!m.ground||!mobStep(m,m.x,nz,r,h))hit=true;
  /* 跳上一格：有冷卻，連跳兩次都沒前進就轉向，不會卡在牆邊一直跳 */m.jc=Math.max(0,(m.jc??0)-dt);if(!hit&&Math.hypot(m.vx,m.vz)>1)m.jn=0;if(hit&&sp&&m.ground){if((m.jn??0)<2&&!blockedAt(m.x,m.y+B+.1,m.z,r,h)&&!blockedAt(m.x+Math.sin(m.yaw)*1.2,m.y+B+.1,m.z+Math.cos(m.yaw)*1.2,r,h)){if(m.jc<=0){m.vy=17.5;m.jc=.9;m.jn=(m.jn??0)+1;}}else if(!chase&&Math.abs(da)<.3){m.ty=m.yaw+1.5+Math.random();m.jn=0;}}
  if(hit&&chase&&d.leap&&!d.biped)m.vy=Math.max(m.vy,8.5);let ny=m.y+m.vy*dt;m.ground=false;/* 腳下略為往下探，站著時穩定貼地；對齊到腳下那格的頂面 */if(m.vy<=0){const q=Math.min(ny,m.y-.06);if(blockedAt(m.x,q,m.z,r*.8,.04)){let top=supportTop(m.x-r*.8,m.z-r*.8,m.x+r*.8,m.z+r*.8,m.y+.6,q-.02)+.001;if(top===-Infinity)top=(Math.floor((q+.05)/B)+1)*B+.001;ny=top-m.y<.6?top:blockedAt(m.x,m.y+dt*9,m.z,r*.8,h)&&!blockedAt(m.x,m.y+B,m.z,r*.8,h)?m.y+dt*9:m.y;m.ground=true;m.vy=0;}}else if(blockedAt(m.x,ny,m.z,r*.8,h)){ny=m.y;m.vy=0;}m.y=ny;
  /* 步伐依實際移動量，被擋住時不會原地踏步 */m.sv=mix(m.sv??0,Math.min(20,Math.hypot(m.x-ox,m.z-oz)/Math.max(dt,1e-4)),1-Math.exp(-dt*10));m.air=mix(m.air??0,m.ground||water?0:1,1-Math.exp(-dt*9));const v=m.sv;const P=m.parts,lg=P.leg0?P.leg0.position.y:1.5,am=m.am=mix(m.am??0,Math.min(1,v/.8)*(.24+.5*Math.min(1,v/8)),1-Math.exp(-dt*14));m.walk+=Math.min(15,v/(lg*Math.max(.24,am)))*dt*(1-m.air*.7);const a=Math.sin(m.walk)*am;m.swing=Math.max(0,(m.swing||0)-dt);const sg=m.swing>0?Math.sin(Math.PI*Math.pow(1-m.swing/.4,.7)):0;
  if(d.biped){m.up=mix(m.up??0,chase?-1.35:0,1-Math.exp(-dt*8));const up=m.up;P.arm0.rotation.x=up+a*.8-sg*.95;P.arm1.rotation.x=up-a*.8-sg*.95;P.leg0.rotation.x=-a;P.leg1.rotation.x=a;}
  else if(P.sleg0){for(let q=0;q<8;q++){const s=q<4?-1:1,l=P['sleg'+q];l.rotation.z=s*(-.62+(.5+.5*Math.sin(m.walk*2.8+q*3.4))*.3*Math.min(1,v/3));l.rotation.y=s*(.55-(q%4)*.36)+Math.sin(m.walk*1.4+q*1.7)*.28*Math.min(1,v/3);}}
  else if(d.fire){const s=m.sq=mix(m.sq??1,clamp(1+m.vy*.018,.7,1.35),1-Math.exp(-dt*14));P.body.scale.set(1/Math.sqrt(s),s,1/Math.sqrt(s));}
  else for(let q=0;q<4;q++)if(P['leg'+q])P['leg'+q].rotation.x=(q===0||q===3?1:-1)*a*(d.bird?1.1:1);
  if(P.arm0&&d.bird){/* 用平方取代絕對值，翅膀收合時不會頓一下 */const w=.15+Math.sin(m.walk)**2*am*.5;P.arm0.rotation.z=-w;P.arm1.rotation.z=w;}
  if(d.side2){P.body.rotation.z=Math.sin(m.walk*2)*.05;P.arm0.rotation.x=Math.sin(m.t*2)*.2-.1;P.arm1.rotation.x=Math.sin(m.t*2+2)*.2-.1;}
  if(P.tail)P.tail.rotation.set(.2+Math.sin(m.t*2.1)*.08,0,Math.sin(m.t*3.3)*.22);
  if(P.head){const graz=!m.go&&!chase&&!m.flee&&!d.biped&&!d.bird&&Math.sin(m.t*.35+m.hp)>.55;m.gz=mix(m.gz??0,graz?1:0,1-Math.exp(-dt*5));m.gz2=mix(m.gz2??0,m.gz,1-Math.exp(-dt*7));P.head.rotation.x=m.gz2*(.85+Math.sin(m.t*7)*.05)+(d.bird?Math.sin(m.walk*2)*.15*(1-m.gz2):0);const la=wrapPi(Math.atan2(dx,dz)-m.yaw);P.head.rotation.y=mix(P.head.rotation.y,dist<18&&!graz&&Math.abs(la)<2.4?clamp(la,-.8,.8):Math.sin(m.t*.7)*.3,1-Math.exp(-dt*5));}
  const hk=m.hurt>0?m.hurt*4:0,sq=1+Math.sin((1-hk)*6.283)*.12*hk;m.root.position.set(m.x,m.y,m.z);m.root.rotation.set(0,m.yaw+(d.side2?1.571:0),Math.sin((1-hk)*7.5)*.14*hk);{const b=(m.bs??1)*(m.bs2??1);m.root.scale.set(sq*b,b/sq,sq*b);}
 }
}
/* ───── 村民：在家附近漫步，可交易 ───── */
const ROOFS=new Set(Object.keys(names).filter(k=>/屋頂|屋脊/.test(names[k])).map(Number)),onRoof=(x,y,z)=>{const X=Math.floor(x/B),Z=Math.floor(z/B);return ROOFS.has(getWorldBlock(X,Math.floor((y-.05)/B),Z))||ROOFS.has(getWorldBlock(X,Math.floor((y+.4)/B),Z));};
const V_SPOTS=(()=>{const L=[];for(let a=-5;a<6;a++)for(let b=-5;b<6;b++)L.push([a,b]);return L.sort((p,q)=>p[0]**2+p[1]**2-q[0]**2-q[1]**2);})();
function spawnVillagers(cx,cz){if(dim)return;const x0=cx*CS,z0=cz*CS;for(let vz=Math.floor((z0-20)/72);vz<=Math.floor((z0+CS+20)/72);vz++)for(let vx=Math.floor((x0-20)/72);vx<=Math.floor((x0+CS+20)/72);vx++){const v=villageSpec(vx,vz);if(!v||Math.floor(v.x/CS)!==cx||Math.floor(v.z/CS)!==cz)continue;
 for(let i=0;i<(worldGen>1?6:3);i++){const id=`${v.x},${v.z},${i}`;if(villagers.has(id))continue;let wx=v.x+[-6,6,0,-10,10,3][i],wz=v.z+[5,5,9,-3,-4,-8][i];/* 找最近一塊站得下、頭上不撞屋簷、不在水裡的地面；整圈都沒有就不放這位村民 */let wy=NaN;for(const [a,b] of V_SPOTS){const X=(wx+a+.5)*B,Z=(wz+b+.5)*B,y=getGround(X,Z,(v.base+3)*B);if(Math.abs(y/B-v.base-1)<1.6&&!blockedAt(X,y+.1,Z,1.6,4.6)&&!waterLevel(wx+a,Math.floor(y/B+.1),wz+b)&&!lavaAtPoint(X,y+.3,Z)&&!onRoof(X,y,Z)){wx+=a;wz+=b;wy=y;break;}}if(!(wy===wy))continue;const m=makeModel('v'+i%3,villagerModel(i%3));const s={id,...m,mesh:m.root,hx:(wx+.5)*B,hz:(wz+.5)*B,x:(wx+.5)*B,z:(wz+.5)*B,y:wy,hy:wy,phase:rand2(wx,wz,800+i)*6.28,yaw:0,walk:0,nod:0,owner:chunkKey(cx,cz)};m.root.position.set(s.x,s.y,s.z);scene.add(m.root);villagers.set(id,s);}
 if(worldGen>1&&!v.cats){v.cats=1;for(let i=0;i<3;i++){const x=(v.x+[3,-4,8][i]+.5)*B,z=(v.z+[6,8,2][i]+.5)*B,y=getGround(x,z,(v.base+3)*B);if(!blockedAt(x,y+.1,z,.8,2)&&mobs.length<70)addMob('cat',x,y+.1,z);}}}}
function stepVillagers(dt,now){for(const [id,n] of villagers){if(!chunks.has(n.owner)){scene.remove(n.root);villagers.delete(id);continue;}const d=Math.hypot(n.x-player.pos.x,n.z-player.pos.z);setModelLod(n,lodFor(d,n.lod));if(d>200)continue;const t=now*.00016+n.phase,tx=n.hx+Math.sin(t)*7,tz=n.hz+Math.cos(t*.73)*4.5;let dx=tx-n.x,dz=tz-n.z,l=Math.hypot(dx,dz);const talk=d<11;if(talk){dx=player.pos.x-n.x;dz=player.pos.z-n.z;l=0;}
  const v=n.v=mix(n.v??0,talk||l<.3?0:Math.min(2.6,l*1.2),1-Math.exp(-dt*7));if(l>.05&&v>.02){const nx=n.x+dx/l*v*dt,nz=n.z+dz/l*v*dt;/* 前方高一格時可以走上去，掉進淺坑也走得出來 */const fb=getWorldBlock(Math.floor((nx+dx/l*.75)/B),Math.floor(n.y/B+.1),Math.floor((nz+dz/l*.75)/B));const lo=getGround(nx,nz,n.y+B+.5),dn=lo<n.y-.3,rf=onRoof(nx,lo,nz);/* 不走下超過一格的落差，落腳處也要放得下身體 */if(!(rf||dn&&(lo<n.y-B*1.15||blockedAt(nx,lo+.1,nz,.7,3.5)))&&(!blockedAt(nx,n.y+.1,nz,.7,3.5)||(!MODEL[fb]||isRot(fb)||fb===BLOCK.PAVE_SLAB||fb===BLOCK.ENGAWA)&&n.y+B<n.hy+B*1.1&&!blockedAt(nx,Math.floor(n.y/B+.1)*B+B+.05,nz,.7,3.5))){n.x=nx;n.z=nz;}}let g=getGround(n.x,n.z,n.y+B+.5);if(g>n.y+.3&&(onRoof(n.x,g,n.z)||blockedAt(n.x,g+.1,n.z,.3,3.5)))g=getGround(n.x,n.z,n.y+.3);n.y=mix(n.y,Math.min(g,n.y+B),1-Math.exp(-dt*12));const ty=Math.atan2(dx,dz);n.yv=mix(n.yv??0,clamp(wrapPi(ty-n.yaw)*6,-4,4),1-Math.exp(-dt*10));n.yaw+=n.yv*dt;n.walk+=v*dt*1.9;const a=Math.sin(n.walk)*.55*Math.min(1,v/2),P=n.parts;P.leg0.rotation.x=-a;P.leg1.rotation.x=a;n.nod=Math.max(0,n.nod-dt);P.arm0.rotation.x=a*.8-(n.nod>0?1.2*Math.sin(n.nod*3.1):0);P.arm1.rotation.x=-a*.8;P.head.rotation.x=n.nod>0?Math.sin(n.nod*14)*.25:talk?clamp((n.y+4.6-player.pos.y-6)*.05,-.4,.4):0;P.body.scale.y=1+Math.sin(now*.002+n.phase)*.012;n.root.position.set(n.x,n.y,n.z);n.root.rotation.y=n.yaw;}}
/* 射線與生物的碰撞盒 */
function rayEntity(o,d,max){let best=null;const ix=1/(d.x||1e-9),iy=1/(d.y||1e-9),iz=1/(d.z||1e-9),test=(e,r,h,kind)=>{const x0=(e.x-r-o.x)*ix,x1=(e.x+r-o.x)*ix,q=e.d?.swim?h*.5:0,y0=(e.y-q-o.y)*iy,y1=(e.y+h-q-o.y)*iy,z0=(e.z-r-o.z)*iz,z1=(e.z+r-o.z)*iz,a=Math.max(0,Math.min(x0,x1),Math.min(y0,y1),Math.min(z0,z1)),b=Math.min(max,Math.max(x0,x1),Math.max(y0,y1),Math.max(z0,z1));if(a<=b&&(!best||a<best.t))best={t:a,e,kind};};for(const m of mobs)if(!m.dead)test(m,m.d.r??1.5,m.d.hh??(m.d.biped?6:m.d.hop?2.4:4.4),'mob');for(const v of villagers.values())test(v,1.1,4.6,'villager');return best;}
