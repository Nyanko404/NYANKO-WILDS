/* ───── 生存規則：經驗、耐久、防具、挖掘掉落、方塊互動、作物、熔爐與釀造、牲畜、釣魚 ───── */
const DIFF=['和平','簡單','普通','困難'],diff=()=>cfg.difficulty??2;
const xp={lvl:0,pt:0},orbs=[],mach=new Map(),fx={power:0,night:0,fire:0,regen:0,poison:0,sick:0},FX_ZH={power:'力量',night:'夜視',fire:'抗火',regen:'再生',poison:'中毒',sick:'反胃'};
const world0={herd:[],signs:new Map(),wake:0};
const xpNeed=l=>l<16?2*l+7:l<31?5*l-38:9*l-158;
function addXp(n){/* 修補附魔：先用經驗補耐久 */for(const s of [inv[selected],off[0],...worn])if(s?.e?.mend&&s.d>0&&n>0){const k=Math.min(s.d,n*2);s.d-=k;if(!s.d)delete s.d;n-=Math.ceil(k/2);}xp.pt+=Math.max(0,n);while(xp.pt>=xpNeed(xp.lvl)){xp.pt-=xpNeed(xp.lvl);xp.lvl++;if(xp.lvl%5===0)sfx('goal');if(xp.lvl>=30)goal('lvl30');}hudDirty=worldDirty=true;}
/** 創造模式附魔、合併不花等級 */
const lvlOk=n=>!isSurv()||xp.lvl>=n;
function takeLvl(n){if(!isSurv())return;xp.lvl=Math.max(0,xp.lvl-n);xp.pt=Math.min(xp.pt,xpNeed(xp.lvl)-1);hudDirty=worldDirty=true;}
function dropXp(x,y,z,n,any){n=Math.round(n);if(!isSurv()&&!any||n<=0)return;const k=Math.min(8,Math.ceil(n/4));for(let i=0;i<k;i++){const v=Math.floor(n*(i+1)/k)-Math.floor(n*i/k);if(v>0)orbs.push({x,y,z,vx:rs()*5,vy:5+Math.random()*4,vz:rs()*5,n:v,t:0});}if(orbs.length>160)orbs.splice(0,orbs.length-160);}
const _gt=[.55,1,.25];
function stepOrbs(dt){const p=player.pos;for(let i=orbs.length-1;i>=0;i--){const o=orbs[i];o.t+=dt;const dx=p.x-o.x,dy=p.y+2.8-o.y,dz=p.z-o.z,l=Math.hypot(dx,dy,dz);if(!player.dead&&o.t>.5&&l<26){const k=dt*90/(l*.25+1);o.vx+=dx/l*k;o.vy+=dy/l*k;o.vz+=dz/l*k;const q=Math.exp(-dt*3);o.vx*=q;o.vy*=q;o.vz*=q;if(l<2.4){addXp(o.n);Sound.hit('pop',.5,{rate:1.5+Math.random()*.6,cap:3});orbs.splice(i,1);continue;}}else o.vy-=24*dt;if(o.t>240){orbs.splice(i,1);continue;}
 const nx=o.x+o.vx*dt,ny=o.y+o.vy*dt,nz=o.z+o.vz*dt;if(!solidPt(nx,o.y,o.z))o.x=nx;else o.vx*=-.3;if(!solidPt(o.x,o.y,nz))o.z=nz;else o.vz*=-.3;if(!solidPt(o.x,ny-.2,o.z))o.y=ny;else{o.vy*=-.25;o.vx*=.9;o.vz*=.9;}
 putCube(o.x,o.y+.2+Math.sin(o.t*5+i)*.06,o.z,.22+Math.min(.22,o.n*.02),yq(o.t*3+i),BLOCK.GLOWSTONE,.4,.2,_gt,.9+.4*Math.sin(o.t*8));}}
/* ───── 耐久 ───── */
/** 損耗 L[i] 這一格的工具；壞掉就移除 */
function wearItem(L,i,n=1){const s=L[i];if(!s||!isSurv())return;const M=DURA(s.id);if(!M)return;const u=s.e?.unb??0;let k=0;for(let j=0;j<n;j++)if(!u||Math.random()<1/(u+1))k++;if(!k)return;s.d=(s.d||0)+k;if(s.d>=M){L[i]=null;sfx('break',null,ARMOR[s.id]||s.id>=650?27:8);burstAt(player.pos.x,player.pos.y+4,player.pos.z,P_SPARK,8,3,.4);notify(`${s.nm??names[s.id]}用壞了`);}hudDirty=worldDirty=true;}
const wearHeld=(n=1)=>wearItem(inv,selected,n);
const ench=(s,k)=>s?.e?.[k]??0;
/* ───── 受傷 ───── */
const defence=()=>worn.reduce((a,s)=>a+(s?ARMOR[s.id]?.def??0:0),0);
const NO_ARMOR=new Set(['溺水','飢餓','墜落','中毒','窒息','虛空']);
function shielding(){return mouse.r&&!player.dead&&(inv[selected]?.id===IT.SHIELD||off[0]?.id===IT.SHIELD&&!useBusy())&&!player.fishing;}
/** 副手有盾牌時，手上的東西右鍵有其他用途就不舉盾 */
function useBusy(){const s=inv[selected];return!!s&&(s.id!==IT.SHIELD&&(!!FOOD[s.id]||!!ARM[s.id]||POTION[s.id]||s.id===IT.FROD));}
function survGuard(n,by,kx,kz){if(!isSurv())return n;if(fx.fire>0&&['岩漿','岩漿塊','燃燒'].includes(by))return 0;
 if(by==='墜落'){n*=1-Math.min(.8,ench(worn[3],'feather')*.16);return n<1?0:Math.ceil(n);}
 if(shielding()&&!NO_ARMOR.has(by)&&(kx||kz)){const f=-Math.sin(yaw)*kx-Math.cos(yaw)*kz;/* 攻擊從前方來 */if(f<-.1){const L=inv[selected]?.id===IT.SHIELD?inv:off;wearItem(L,L===inv?selected:0,Math.max(1,Math.ceil(n)));sfx('parry');player.vel.x+=kx*3;player.vel.z+=kz*3;return 0;}}
 if(!NO_ARMOR.has(by)){n*=1-Math.min(.8,defence()*.04);let p=0;for(let i=0;i<4;i++)if(worn[i]){p+=ench(worn[i],'prot');if(ARMOR[worn[i].id])wearItem(worn,i,Math.max(1,Math.floor(n/4)));}n*=1-Math.min(.64,p*.04);n=n<=0?0:Math.max(.5,n);}
 return Math.round(n*2)/2;}
const MOB_HURT=[0,.6,1,1.5],mobDmg=n=>n*MOB_HURT[diff()];
function survDie(){const p=player.pos;if(cfg.keepInv)return;let k=0;const all=[...inv,...worn,...off].filter(Boolean);clearInv();for(const s of all)drops.push({id:s.id,n:s.n,st:s,x:p.x+rs()*.6,y:p.y+3,z:p.z+rs()*.6,vx:rs()*7,vy:5+Math.random()*4,vz:rs()*7,t:0,r:Math.random()*6,px:p.x,py:p.y,pz:p.z,ti:null,life:600,safe:1}),k++;dropXp(p.x,p.y+3,p.z,Math.min(100,xp.lvl*7));xp.lvl=xp.pt=0;player.grave=k?{x:p.x,y:p.y,z:p.z,t:600,dim}:null;}
/** 丟在身前 */
function dropStack(s,far=0){if(!s||s.n<1)return;const v=camera.getWorldDirection(V3()),o=camera.position,f=far?16:6;drops.push({id:s.id,n:s.n,st:plain(s)?undefined:cpy(s),x:o.x+v.x*1.6,y:o.y-1.2,z:o.z+v.z*1.6,vx:v.x*f,vy:v.y*f+4,vz:v.z*f,t:far?-1.2:-.9,r:0,px:o.x,py:o.y,pz:o.z,ti:null});worldDirty=true;}
function gotItem(id){if(id===BLOCK.DIAMOND_ORE||id===BLOCK.DIAMOND||id===IT.DIAMOND_I)goal('diamond');if(id===BLOCK.IRON_ORE||id===IT.IRON_INGOT)goal('iron');if(LOGS.includes(id))goal('wood');if(id===IT.BLAZE_ROD)goal('blaze');}
/* ───── 挖掘 ───── */
const heldTool=()=>TOOLI[inv[selected]?.id];
function mineSurv(id){const hd=SURVB_HD[id]??hardness(id);if(hd<0)return 1e9;const k=toolFor(id),s=inv[selected],t=TOOLI[s?.id];let v=T_ROCK[id]?.62:1.2;if(k&&t&&t.kind===k){v=t.sp;const e=ench(s,'eff');if(e)v+=(e*e+1)*.5;}else if(s?.id===IT.SHEARS&&(isFoliage(id)||WOOLS.includes(id)||id===BLOCK.VINE))v=9;else if(t?.kind==='sword'&&(isFoliage(id)||isPlant(id)))v=2;
 if(T_ROCK[id]&&!canHarvest(id))v*=.5;if(player.head&&!ench(worn[0],'resp'))v*=.4;if(!player.ground&&!player.water)v*=.6;return hd/v;}
function harvestOk(id){if(!T_ROCK[id])return true;const t=heldTool();return!!t&&t.kind==='pick'&&t.tier>=(ORE_TIER[id]??1);}
const rn=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
Object.assign(ORE_TIER,{[BLOCK.DEBRIS]:4,[BLOCK.REDSTONE_ORE]:3,[BLOCK.LAPIS_ORE]:2});for(const [id,,,,,,hd] of SURVB)HARD[id]=hd;for(const id of [320,321,322,323,324,325,326,327,328,329,330,342,343,344,349,350,351,354,355,356,357])T_ROCK[id]=0;
/** 挖掉 id 會得到什麼：[[編號,數量]…] 與經驗 */
function survDrops(id,x,y,z,s,meta){const o=[],K=BLOCK,add=(i,n=1)=>{if(n>0)o.push([i,n]);},f=ench(s,'fort'),silk=ench(s,'silk')>0,t=TOOLI[s?.id],shear=s?.id===IT.SHEARS,bonus=n=>f?n*Math.max(1,rn(0,f+1)):n;let e=0;
 if(silk&&!CROPS[id]&&id<512&&(T_ROCK[id]||T_DIG[id]||isFoliage(id)||isGlass(id)||id===K.ICE||id===K.BOOKSHELF)&&![K.FURNACE_ON,K.PHEAD,K.SPAWNER,K.FARMLAND].includes(id)){add(baseOf(id));return[o,0];}
 switch(id){
  case K.COAL_ORE:add(IT.COAL_I,bonus(1));e=rn(0,2);break;case K.DIAMOND_ORE:add(IT.DIAMOND_I,bonus(1));e=rn(3,7);break;case K.EMERALD_ORE:add(IT.EMERALD_I,bonus(1));e=rn(3,7);break;
  case K.REDSTONE_ORE:add(IT.RDUST,rn(4,5)+rn(0,f));e=rn(1,5);break;case K.LAPIS_ORE:add(IT.LAPIS_I,bonus(rn(4,8)));e=rn(2,5);break;case K.QUARTZ_ORE:add(IT.QUARTZ_I,bonus(1));e=rn(2,5);break;
  case K.GRASS:add(K.DIRT);if(Math.random()<.12)add(IT.SEEDS);break;case K.GRAVEL:if(Math.random()<.14+f*.1)add(IT.FLINT);else add(id);break;
  case K.FERN:case K.PAMPAS:case K.DEAD_BUSH:if(shear)add(id);else if(id===K.DEAD_BUSH)add(IT.STICK,rn(0,2));else if(Math.random()<.3)add(IT.SEEDS,rn(1,2));else if(Math.random()<.10)add([IT.PSEED,IT.MSEED,IT.CARROT,IT.POTATO][rn(0,3)]);break;
  case K.CROP:add(IT.WHEAT);add(IT.SEEDS,rn(1,2));if(Math.random()<.3)add([IT.CARROT,IT.POTATO][rn(0,1)]);add(K.BERRY);break;case K.REED:add(Math.random()<.6?K.CANE:K.REED);break;
  case K.WHEAT_C:if(meta>=7){add(IT.WHEAT);add(IT.SEEDS,rn(1,3)+f);e=1;}else add(IT.SEEDS);break;case K.CARROT_C:add(IT.CARROT,meta>=3?rn(2,4)+f:1);break;case K.POTATO_C:add(IT.POTATO,meta>=3?rn(2,4)+f:1);break;case K.PSTEM:add(IT.PSEED);break;case K.MSTEM:add(IT.MSEED);break;case K.WART_C:add(IT.WART,meta>=3?rn(2,4)+f:1);break;
  case K.MELON:add(IT.MELON_S,rn(3,7));break;case K.FARMLAND:add(K.DIRT);break;case K.FURNACE_ON:add(K.FURNACE);break;case K.BED_H:case K.BED_F:add(K.BED_F);break;case K.WIRE:case K.WIRE_ON:add(IT.RDUST);break;case K.RTORCH_OFF:add(K.RTORCH);break;case K.REPEATER_ON:add(K.REPEATER);break;case K.RLAMP_ON:add(K.RLAMP);break;
  case K.PHEAD:case K.NPORTAL:case K.END_PORTAL:case K.END_FRAME:case K.CRYSTAL:break;case K.SPAWNER:e=30;break;case K.DIRT:case K.PATH:add(K.DIRT);break;case K.GLOWSTONE:add(id);break;
  default:if(isFoliage(id)){if(shear){add(id);break;}if(id===K.BERRY){add(K.BERRY,2);break;}if(Math.random()<.07&&LEAF_SAP[id])add(LEAF_SAP[id]);if(Math.random()<.06)add(IT.STICK,rn(1,2));if(Math.random()<(id===5?.035:.012))add(IT.APPLE);if(Math.random()<.05)add(K.BERRY);}
   else{const q=DROP[id]??id;if(q)add(q);}}
 return[o,e];}
/** 生存模式挖掉方塊後的掉落與耐久 */
function survBreak(x,y,z,id,meta,ok){const s=inv[selected],P=[(x+.5)*B,(y+.5)*B,(z+.5)*B];if(ok){const [L,e]=survDrops(id,x,y,z,s,meta);for(const [i,n] of L)dropItem(i,...P,n);dropXp(...P,e);}
 if(CROPS[id]&&meta>=CROPS[id])goal('farm');const h=SURVB_HD[id]??hardness(id);if(h>.1&&(TOOLI[s?.id]||s?.id===IT.SHEARS))wearHeld(TOOLI[s.id]?.kind==='sword'?2:1);}
/** 成對的方塊：拆一邊，另一邊一起消失（不重複掉落） */
function breakParts(x,y,z,id,m){const K=BLOCK;if(id===K.BED_F||id===K.BED_H){const [a,b]=DIRS[m&3],s=id===K.BED_F?1:-1,X=x+a*s,Z=z+b*s;if(getWorldBlock(X,y,Z)===(id===K.BED_F?K.BED_H:K.BED_F))setBlock(X,y,Z,0);}
 if(id===K.IDOOR){const o=m&8?y-1:y+1;if(getWorldBlock(x,o,z)===K.IDOOR)setBlock(x,o,z,0);}
 if(id===K.PHEAD){const [a,b,c]=D6[m&7];if([K.PISTON,K.SPISTON].includes(getWorldBlock(x-a,y-b,z-c))){const q=getWorldBlock(x-a,y-b,z-c);setBlock(x-a,y-b,z-c,0);if(isSurv())dropItem(q,(x+.5)*B,(y+.5)*B,(z+.5)*B);}}
 if((id===K.PISTON||id===K.SPISTON)&&m&8){const [a,b,c]=D6[m&7];if(getWorldBlock(x+a,y+b,z+c)===K.PHEAD)setBlock(x+a,y+b,z+c,0);}
 if(id===K.NPORTAL)killPortal(x,y,z);if(id===K.CRYSTAL){setBlock(x,y,z,0);explode((x+.5)*B,(y+.6)*B,(z+.5)*B,3.4);}
 const k=coordKey(x,y,z),q=mach.get(k);if(q){for(const s of q.s)if(s)dropItemS(s,x,y,z);if(q.xp)dropXp((x+.5)*B,(y+.5)*B,(z+.5)*B,q.xp);mach.delete(k);}world0.signs.delete(k);}
function dropItemS(s,x,y,z){drops.push({id:s.id,n:s.n,st:plain(s)?undefined:cpy(s),x:(x+.5)*B,y:(y+.5)*B,z:(z+.5)*B,vx:rs()*3,vy:5,vz:rs()*3,t:0,r:0,px:x*B,py:y*B,pz:z*B,ti:null});}
const D6=[[0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,1,0],[0,-1,0]];
/* ───── 附著的方塊：失去支撐就掉下來 ───── */
const NEED_FLOOR=inSet(351,352,353,356,357),attQ=[];
const solidTop=(x,y,z)=>{const id=getWorldBlock(x,y,z);return T_OPAQUE[id]===1||[BLOCK.FARMLAND,BLOCK.GLASS,BLOCK.PISTON,BLOCK.SPISTON].includes(id)||isGlass(id)||isFoliage(id);};
function supportOk(id,x,y,z,m){const K=BLOCK,dn=getWorldBlock(x,y-1,z);if(isCropB(id))return id===K.WART_C?dn===K.SOUL_SAND:dn===K.FARMLAND;if(SAPLING[id])return T_DIG[dn]&&dn!==K.SAND&&dn!==K.GRAVEL;if(id===K.CANE)return dn===K.CANE||[1,2,7,77,15,96].includes(dn);if(NEED_FLOOR[id])return solidTop(x,y-1,z);
 if(id===K.LADDER){const [a,b]=DIRS[m&3];return solidTop(x+a,y,z+b);}if([K.LEVER,K.BUTTON,K.RTORCH,K.RTORCH_OFF].includes(id)){const d=m&7;if(d<4)return solidTop(x+DIRS[d][0],y,z+DIRS[d][1]);return d===5?solidTop(x,y+1,z):solidTop(x,y-1,z);}if(id===K.IDOOR&&!(m&8))return solidTop(x,y-1,z);return true;}
const ATTACH=new Uint8Array(512);for(const i of [...Object.keys(CROPS),...Object.keys(SAPLING),330,342,348,349,350,351,352,353,354,355,356,357])ATTACH[i]=1;
/** setBlock 的掛勾：維護作物、紅石與附著清單 */
const farm=new Set(),FARM_B=new Uint8Array(512);for(const i of [320,330,...Object.keys(CROPS),...Object.keys(SAPLING)])FARM_B[i]=1;
function survChanged(x,y,z,t,o,k){if(FARM_B[t])farm.add(k);else if(FARM_B[o])farm.delete(k);rsChanged(x,y,z,t,o,k);if(t!==o)attQ.push([x,y,z]);if(o===BLOCK.CHEST&&t!==o&&isSurv()&&chestStores.has(k))chestStores.delete(k);if(o===BLOCK.OBSIDIAN&&t!==o)for(const [a,b,c] of D6)if(getWorldBlock(x+a,y+b,z+c)===BLOCK.NPORTAL)killPortal(x+a,y+b,z+c);}
function stepAttach(){let g=0;while(attQ.length&&g++<80){const [x,y,z]=attQ.shift();for(const [a,b,c] of D6){const X=x+a,Y=y+b,Z=z+c,id=getWorldBlock(X,Y,Z);if(!ATTACH[id])continue;const m=metaAt(X,Y,Z);if(!supportOk(id,X,Y,Z,m)){breakParts(X,Y,Z,id,m);if(isSurv()){const [L]=survDrops(id,X,Y,Z,null,m);for(const [i,n] of L)dropItem(i,(X+.5)*B,(Y+.5)*B,(Z+.5)*B,n);}setBlock(X,Y,Z,0);}}}}
/* ───── 放置時的方向 ───── */
const faceDir=()=>[0,3,2,1][((Math.round(yaw/(Math.PI/2))%4)+4)%4];
const SURV_FLOOR=new Set([327,328,337]);
function survMeta(type,n,x,y,z,h){const K=BLOCK,f=faceDir(),back=f+2&3,toWall=n[0]?(n[0]>0?3:1):n[2]?(n[2]>0?0:2):-1;
 switch(type){case K.PUMPKIN:case K.JACKO:case K.FURNACE:return back;case K.ANVIL:return f&1;case K.BED_F:case K.GATE:case K.REPEATER:return f;case K.IDOOR:return back;
  case K.LADDER:return toWall<0?-1:toWall;case K.TRAPDOOR:return(toWall<0?f:toWall)|(n[1]<0||n[1]===0&&h&&(aimO().y+camDir.y*h.t)/B-h.y>.5?8:0);
  case K.LEVER:case K.BUTTON:return toWall>=0?toWall:n[1]>0?4:5;case K.RTORCH:return toWall>=0?toWall:n[1]>0?4:-1;case K.PLATE:return 0;
  case K.PISTON:case K.SPISTON:return pitch<-.85?4:pitch>.85?5:back;}return META_M[type]?0:null;}
/* ───── 右鍵：先看方塊，再看手上的東西 ───── */
const fresh=()=>{const f=mouse.fresh;mouse.fresh=false;return f;};
function useBlock(h){const K=BLOCK,{x,y,z,id}=h,k=coordKey(x,y,z),m=metaAt(x,y,z),at={x:x*B,y:y*B,z:z*B};
 switch(id){case K.GATE:setMeta(x,y,z,m&4?m&3:((faceDir()&1)===(m&1)?faceDir():m&3)|4);sfx('door',at);return true;case K.TRAPDOOR:setMeta(x,y,z,m^4);sfx('door',at);return true;
  case K.LEVER:setMeta(x,y,z,m^8);asfx('click');hand.swing=1;return true;case K.BUTTON:if(!(m&8)){setMeta(x,y,z,m|8);rs_.timers.set(k,{t:1,x,y,z});asfx('click');hand.swing=1;}return true;
  case K.REPEATER:case K.REPEATER_ON:setMeta(x,y,z,m&3|((m>>2)+1&3)<<2);asfx('click');notify(`延遲 ${((m>>2)+1&3)+1} 格`);return true;case K.IDOOR:notify('鐵門要用紅石訊號開關');return true;
  case K.BED_F:case K.BED_H:useBed(x,y,z,id,m);return true;case K.EGG:{for(let i=0;i<40;i++){const a=x+rn(-6,6),b=y+rn(-3,3),c=z+rn(-6,6);if(!getWorldBlock(a,b,c)&&solidTop(a,b-1,c)){burstAt((x+.5)*B,(y+.5)*B,(z+.5)*B,P_MAGIC,20,4,1);setBlock(x,y,z,0);setBlock(a,b,c,K.EGG);break;}}return true;}
  case K.SIGN:if(mouse.fresh!==false||1){signEdit(x,y,z);return true;}}
 switch(id){case K.FURNACE:case K.FURNACE_ON:openScreen('inventory',{k:'furnace',key:k});return true;case K.ANVIL:openScreen('inventory',{k:'anvil',key:k});return true;case K.ENCHANT:openScreen('inventory',{k:'enchant',key:k,x,y,z});return true;case K.BREWER:openScreen('inventory',{k:'brew',key:k});return true;case K.SMITH:openScreen('inventory',{k:'smith',key:k});return true;}
 return false;}
const POTION={[IT.P_HEAL]:['heal',0],[IT.P_SPEED]:['speed',180],[IT.P_POWER]:['power',180],[IT.P_NIGHT]:['night',240],[IT.P_FIRE]:['fire',240],[IT.P_REGEN]:['regen',45],[IT.MILK]:['milk',0],[IT.WATER_B]:['water',0],[IT.AWKWARD]:['water',0]};
/** 消耗手上一個；leave＝留下的容器 */
function useUp(leave,n=1){const s=inv[selected];if(!isSurv()||!s)return;s.n-=n;if(s.n<=0)inv[selected]=null;if(leave){if(!inv[selected])inv[selected]=mk(leave);else addInv(mk(leave));}hudDirty=worldDirty=true;hand.key='';}
function drink(id){const [k,t]=POTION[id];sfx('splash');if(k==='heal'){player.hp=Math.min(20,player.hp+8);burstAt(player.pos.x,player.pos.y+4,player.pos.z,P_HEART,8,2,.8);}else if(k==='speed')buffs.speed=Math.max(buffs.speed,t);else if(k==='milk'){for(const q in fx)fx[q]=0;buffs.speed=0;}else if(t)fx[k]=Math.max(fx[k],t);hudDirty=true;if(t||k==='heal')goal('potion');useUp(id===IT.MILK?IT.BUCKET:IT.BOTTLE);notify('喝下'+names[id]);}
/** 手上物品的右鍵用途；處理了就回傳 true */
function useHeld(){const st=isSurv()?inv[selected]:{id:slots[selected],n:1},id=st?.id;if(!id)return false;const K=BLOCK,h=aim,t=TOOLI[id];
 if(aimMob?.kind==='mob'&&useMob(aimMob.e,id))return true;
 if(ARMOR[id]){const s=ARMOR[id].slot,o=worn[s];worn[s]=inv[selected];inv[selected]=o;hotPull();uiSnd('equip');hudDirty=worldDirty=true;goal('armor');return true;}
 if(FOOD[id]&&!(h?.id===K.FARMLAND&&(id===IT.CARROT||id===IT.POTATO)))return false;
 if(POTION[id]){drink(id);return true;}
 if(id===IT.XPB){dropXp(...toss3(6),rn(3,11),1);useUp();sfx('break',null,12);return true;}
 if(id===IT.PEARL||id===IT.EGG_I){throwShot(id===IT.PEARL?'pearl':'egg',34);useUp();return true;}
 if(id===IT.EYE){if(h?.id===K.END_FRAME){const m=metaAt(h.x,h.y,h.z);if(!(m&4)){setMeta(h.x,h.y,h.z,m|4);useUp();sfx('place',null,33);endFrameCheck(h.x,h.y,h.z);}return true;}eyeThrow();return true;}
 if(id===IT.FROD){fishUse();return true;}
 if(id===IT.BUCKET||id===IT.WBUCKET||id===IT.LBUCKET||id===IT.BOTTLE){const l=pick(true);if(id===IT.BUCKET||id===IT.BOTTLE){if(!l||!T_LIQUID[l.id])return false;const src=getBaseBlock(l.x,l.y,l.z);if(id===IT.BOTTLE){if(l.id!==K.WATER)return false;useUp(IT.WATER_B);sfx('splash');return true;}if(src!==l.id){notify('要對準水源或岩漿源頭');return true;}setBlock(l.x,l.y,l.z,0);useUp(src===K.WATER?IT.WBUCKET:IT.LBUCKET);sfx(src===K.WATER?'splash':'lavapop');if(src===K.LAVA)goal('lava');return true;}
  if(!h)return false;let X=h.x+h.n[0],Y=h.y+h.n[1],Z=h.z+h.n[2];if(isPlant(h.id)){X=h.x;Y=h.y;Z=h.z;}const c=getWorldBlock(X,Y,Z);if(c&&!T_LIQUID[c]&&!isPlant(c))return true;if(id===IT.WBUCKET&&dim===1){burstAt((X+.5)*B,(Y+.5)*B,(Z+.5)*B,P_STEAM,16,3,1);sfx('hiss');useUp(IT.BUCKET);return true;}setBlock(X,Y,Z,id===IT.WBUCKET?K.WATER:K.LAVA);useUp(IT.BUCKET);sfx(id===IT.WBUCKET?'splash':'lavapop');return true;}
 if(!h)return false;const {x,y,z}=h,up=getWorldBlock(x,y+1,z);
 if(t?.kind==='hoe'&&[1,2,16,96].includes(h.id)&&(!up||isPlant(up))){if(up)breakBlock(x,y+1,z,up);setBlock(x,y,z,K.FARMLAND,nearWater(x,y,z)?1:0);sfx('dig',null,2);burstAt((x+.5)*B,(y+1)*B,(z+.5)*B,P_DUST,8,2,.6);wearHeld();hand.swing=1;goal('till');return true;}
 if(t?.kind==='shovel'&&h.id===1&&!up){setBlock(x,y,z,K.PATH);sfx('dig',null,2);wearHeld();hand.swing=1;return true;}
 const SEED={[IT.SEEDS]:K.WHEAT_C,[IT.CARROT]:K.CARROT_C,[IT.POTATO]:K.POTATO_C,[IT.PSEED]:K.PSTEM,[IT.MSEED]:K.MSTEM,[IT.WART]:K.WART_C}[id];
 if(SEED){const on=SEED===K.WART_C?K.SOUL_SAND:K.FARMLAND,c=isCropB(h.id)?null:h.id===on&&!up?[x,y+1,z]:null;if(c){setBlock(...c,SEED,0);useUp();sfx('place',null,1);hand.swing=.8;return true;}if(!FOOD[id])return true;return false;}
 if(id===IT.BONEMEAL){if(bonemeal(x,y,z,h.id)){useUp();hand.swing=.8;}return true;}
 if(id===IT.RDUST){const X=x+h.n[0],Y=y+h.n[1],Z=z+h.n[2];if(getWorldBlock(X,Y,Z)||!solidTop(X,Y-1,Z))return true;setBlock(X,Y,Z,K.WIRE);useUp();sfx('place',null,3);hand.swing=.8;return true;}
 if(id===IT.FLINTSTEEL){hand.swing=1;sfx('hiss');if(h.id===K.TNT){ignite(x,y,z);wearHeld();return true;}if(h.id===K.OBSIDIAN||getWorldBlock(x+h.n[0],y+h.n[1]-1,z+h.n[2])===K.OBSIDIAN){if(lightPortal(x+h.n[0],y+h.n[1],z+h.n[2])){wearHeld();return true;}notify('傳送門的黑曜石框架不完整：內部至少寬 2、高 3');return true;}burstAt((x+.5+h.n[0]*.6)*B,(y+.5+h.n[1]*.6)*B,(z+.5+h.n[2]*.6)*B,P_FIRE,10,2,.6);wearHeld();return true;}
 if(id===IT.SHEARS&&h.id===K.PUMPKIN){return false;}
 return false;}
function toss3(d){const v=camera.getWorldDirection(V3()),o=camera.position;return[o.x+v.x*d,o.y+v.y*d,o.z+v.z*d];}
/* ───── 床 ───── */
const isNight=()=>dayClock>18.6*3600||dayClock<5.4*3600;
function useBed(x,y,z,id,m){if(dim){explode((x+.5)*B,(y+.5)*B,(z+.5)*B,4.6);return;}const s=[(x+.5)*B,(y+.6)*B+.05,(z+.5)*B];player.bed=[x,y,z];player.spawn=s;worldDirty=true;goal('bed');
 if(!isNight()){notify('已設為重生點。晚上才能睡覺');return;}for(const q of mobs)if(q.d.hostile&&!q.dead&&Math.hypot(q.x-s[0],q.y-s[1],q.z-s[2])<34){notify('附近有怪物，現在不能睡。已設為重生點');return;}
 if(Math.hypot(player.pos.x-s[0],player.pos.z-s[2])>24){notify('離床太遠了');return;}world0.wake=2.2;$('sleep').classList.add('on');sfx('cloth');}
function stepSleep(dt){if(!(world0.wake>0))return;const a=world0.wake;world0.wake-=dt;if(a>1.1&&world0.wake<=1.1){const t=(dayClock>12*3600?24*3600-dayClock+6.4*3600:6.4*3600-dayClock);if(dayClock>12*3600)day++;dayClock=6.4*3600;const T=t/72;/* 遊戲內的時間換算成實際秒數 */stepMach(T);farmTick(Math.min(400,T));if(weather.rain>.2)setWeather('clear');player.hp=Math.min(20,player.hp+6);hunger(1.5);goal('night');hudDirty=worldDirty=true;resetHistory();}if(world0.wake<=0){$('sleep').classList.remove('on');notify(`第 ${day} 天早晨`);}}
/* ───── 農耕 ───── */
function nearWater(x,y,z){for(let b=0;b<=1;b++)for(let c=-4;c<=4;c++)for(let a=-4;a<=4;a++)if(getBaseBlock(x+a,y+b,z+c)===BLOCK.WATER||waterFlows.size&&getWorldBlock(x+a,y+b,z+c)===BLOCK.WATER)return true;return false;}
function openSky(x,y,z){for(let i=1;i<48;i++)if(T_OPAQUE[getWorldBlock(x,y+i,z)])return false;return true;}
function litAt(x,y,z){if(!dim&&U.uDay.value>.3&&openSky(x,y,z))return true;for(const c of chunks.values()){if(Math.abs(c.cx*CS+8-x)>18||Math.abs(c.cz*CS+8-z)>18)continue;for(const l of c.lights)if(Math.hypot(l.x-x,l.y-y,l.z-z)<8)return true;}return false;}
const chunkOn=(x,z)=>chunks.has(chunkKey(Math.floor(x/CS),Math.floor(z/CS)));
function growTreeAt(x,y,z,id){const [log,leaf]=SAPLING[id],H=id===333?8:id===335?9:rn(5,6),w=[];for(let i=1;i<=H;i++){const q=getWorldBlock(x,y+i,z);if(q&&!isFoliage(q)&&!isPlant(q))return false;}setBlock(x,y,z,0);
 const L=(a,b,c)=>{const q=getWorldBlock(x+a,y+b,z+c);if(!q||isPlant(q))setBlock(x+a,y+b,z+c,leaf);};
 if(id===333)for(let b=2;b<=H+1;b++){const r=b>H-1?1:b%2?2:b<5?3:1;for(let c=-r;c<=r;c++)for(let a=-r;a<=r;a++)if(Math.abs(a)+Math.abs(c)<=r+(r>2?1:0))L(a,b,c);}
 else for(let b=H-3;b<=H+1;b++){const r=b>H-1?1:id===336?3:2;for(let c=-r;c<=r;c++)for(let a=-r;a<=r;a++)if(!(Math.abs(a)===r&&Math.abs(c)===r&&(b>H-1||rand3(x+a,b,z+c,5)>.4)))L(a,b,c);}
 for(let i=0;i<H;i++)setBlock(x,y+i,z,log);return true;}
/** n＝相當於幾秒的成長機會 */
function farmTick(n=1){for(const k of [...farm]){const [x,y,z]=blockCoordinates(k);if(!chunkOn(x,z))continue;const id=getWorldBlock(x,y,z),m=metaAt(x,y,z),R=p=>{let c=0;const q=Math.min(1,p);if(n<=1)return Math.random()<q*n?1:0;const e=q*n;c=Math.floor(e)+(Math.random()<e%1?1:0);return c;};
 if(id===BLOCK.FARMLAND){if(!R(.18))continue;const w=nearWater(x,y,z)||weather.rain>.3&&openSky(x,y,z)?1:0;if(w!==m)setMeta(x,y,z,w);else if(!w&&!isCropB(getWorldBlock(x,y+1,z))&&Math.random()<.12)setBlock(x,y,z,BLOCK.DIRT);continue;}
 if(id===BLOCK.CANE){const c=R(.022);if(c&&!getWorldBlock(x,y+1,z)){let h=1;while(getWorldBlock(x,y-h,z)===BLOCK.CANE)h++;if(h<3&&caneWet(x,y-h,z))setBlock(x,y+1,z,BLOCK.CANE);}continue;}
 if(SAPLING[id]){if(R(.014)&&litAt(x,y,z))growTreeAt(x,y,z,id);continue;}
 const M=CROPS[id];if(M===undefined)continue;if(id!==BLOCK.WART_C&&!litAt(x,y,z))continue;const wet=metaAt(x,y-1,z)&1,c=R(id===BLOCK.WART_C?.03:(wet?.060:.022)*(M>3?1:.55));if(!c)continue;
 if(m<M)setMeta(x,y,z,Math.min(M,m+c));else if(id===BLOCK.PSTEM||id===BLOCK.MSTEM)fruit(x,y,z,id);}}
function caneWet(x,y,z){return[1,2,7,77,15,96].includes(getWorldBlock(x,y,z))&&DIRS.some(([a,b])=>getWorldBlock(x+a,y,z+b)===BLOCK.WATER);}
function fruit(x,y,z,id){const F=id===BLOCK.PSTEM?BLOCK.PUMPKIN:BLOCK.MELON;if(DIRS.some(([a,b])=>getWorldBlock(x+a,y,z+b)===F))return false;const o=DIRS.filter(([a,b])=>!getWorldBlock(x+a,y,z+b)&&(T_DIG[getWorldBlock(x+a,y-1,z+b)]||getWorldBlock(x+a,y-1,z+b)===BLOCK.FARMLAND));if(!o.length)return false;const [a,b]=o[rn(0,o.length-1)];setBlock(x+a,y,z+b,F,rn(0,3));return true;}
function bonemeal(x,y,z,id){const P=()=>burstAt((x+.5)*B,(y+.6)*B,(z+.5)*B,P_LEAF,14,2.4,.9),M=CROPS[id];if(M!==undefined&&id!==BLOCK.WART_C){const m=metaAt(x,y,z);if(m>=M)return(id===BLOCK.PSTEM||id===BLOCK.MSTEM)&&fruit(x,y,z,id)&&(P(),true);setMeta(x,y,z,Math.min(M,m+(M>3?rn(2,4):1)));P();sfx('place',null,1);goal('bone');return true;}
 if(SAPLING[id]){P();if(Math.random()<.45)growTreeAt(x,y,z,id);return true;}if(id===BLOCK.CANE){let t=y;while(getWorldBlock(x,t+1,z)===BLOCK.CANE)t++;let b=y;while(getWorldBlock(x,b-1,z)===BLOCK.CANE)b--;if(t-b<2&&!getWorldBlock(x,t+1,z)){setBlock(x,t+1,z,BLOCK.CANE);P();return true;}return false;}
 if(id===BLOCK.GRASS){let n=0;for(let i=0;i<24;i++){const a=x+rn(-3,3),c=z+rn(-3,3);for(let b=1;b>=-1;b--)if(getWorldBlock(a,y+b,c)===1&&!getWorldBlock(a,y+b+1,c)){setBlock(a,y+b+1,c,[BLOCK.FERN,BLOCK.FERN,BLOCK.FERN,90,91,92][rn(0,5)]);n++;break;}}P();return n>0;}return false;}
/** 踩踏耕地：落地力道夠大就變回泥土 */
function trample(x,y,z,sp){if(getWorldBlock(x,y,z)===BLOCK.FARMLAND&&sp>12)setBlock(x,y,z,BLOCK.DIRT);}
/* ───── 熔爐與釀造台：關上介面、走遠了也會繼續 ───── */
function machAt(k,t){let m=mach.get(k);if(!m){m=t==='f'?{t,s:[null,null,null],burn:0,max:1,cook:0,xp:0}:{t,s:[null,null,null,null,null],fuel:0,prog:0};mach.set(k,m);}return m;}
const BREW={[IT.WATER_B]:{[IT.WART]:IT.AWKWARD},[IT.AWKWARD]:{[IT.GMELON]:IT.P_HEAL,[IT.SUGAR]:IT.P_SPEED,[IT.BLAZE_POWDER]:IT.P_POWER,[IT.GCARROT]:IT.P_NIGHT,[IT.MCREAM]:IT.P_FIRE,[IT.GAPPLE]:IT.P_REGEN}};
const smeltOk=m=>{const r=m.s[0]&&SMELT[m.s[0].id];return r&&(!m.s[2]||m.s[2].id===r[0]&&m.s[2].n<maxStack(r[0]))?r:null;};
const brewOk=m=>m.s[3]&&m.s.slice(0,3).some(b=>b&&BREW[b.id]?.[m.s[3].id]);
function stepMach(dt){for(const [k,m] of mach){let T=dt,g=0;if(m.t==='f'){const lit=m.burn>0;while(T>1e-6&&g++<2000){const r=smeltOk(m);if(m.burn<=0){const f=m.s[1];if(!r||!f||!FUEL[f.id]){m.cook=Math.max(0,m.cook-T*2);break;}m.burn=m.max=FUEL[f.id];if(f.id===IT.LBUCKET)m.s[1]=mk(IT.BUCKET);else if(--f.n<=0)m.s[1]=null;worldDirty=true;}
   const q=Math.min(T,m.burn,r?10-m.cook:1e9);m.burn-=q;T-=q;if(r){m.cook+=q;if(m.cook>=9.9999){m.cook=0;const i=m.s[0];if(--i.n<=0)m.s[0]=null;if(m.s[2])m.s[2].n++;else m.s[2]=mk(r[0]);m.xp+=r[1];worldDirty=true;}}else m.cook=0;}
  if(lit!==m.burn>0){const [x,y,z]=blockCoordinates(k),id=getWorldBlock(x,y,z);if(id===337||id===338)setBlock(x,y,z,m.burn>0?338:337,metaAt(x,y,z));}}
  else{while(T>1e-6&&g++<50){if(!brewOk(m)){m.prog=0;break;}if(m.fuel<=0){const f=m.s[4];if(!f||f.id!==IT.BLAZE_POWDER)break;if(--f.n<=0)m.s[4]=null;m.fuel=20;worldDirty=true;}const q=Math.min(T,16-m.prog);m.prog+=q;T-=q;if(m.prog>=15.9999){const i=m.s[3].id;for(let j=0;j<3;j++){const b=m.s[j],o=b&&BREW[b.id]?.[i];if(o)m.s[j]=mk(o);}if(--m.s[3].n<=0)m.s[3]=null;m.prog=0;m.fuel--;worldDirty=true;const [x,y,z]=blockCoordinates(k);sfx('splash',{x:x*B,y:y*B,z:z*B});}}}}}
/* ───── 牲畜 ───── */
const FEED={cow:[IT.WHEAT],mooshroom:[IT.WHEAT],sheep:[IT.WHEAT],goat:[IT.WHEAT],camel:[IT.WHEAT,21],deer:[IT.WHEAT,IT.APPLE],pig:[IT.CARROT,IT.POTATO],boar:[IT.CARROT,IT.POTATO],capy:[IT.MELON_S,330],chicken:[IT.SEEDS,IT.PSEED,IT.MSEED],rabbit:[IT.CARROT,91],cat:[IT.FISH],fox:[9]},RIDE={pig:13,camel:17,boar:15,deer:24};
{const S=SPECIES,M=[IT.LEATHER,2];S.cow.drop=[[100,2],M];S.mooshroom.drop=[[95,2],[100,1],[IT.LEATHER,1]];S.sheep.drop=[[54,1],[IT.MUTTON,2]];S.goat.drop=[[IT.MUTTON,1],[IT.LEATHER,1]];S.pig.drop=[[IT.PORK,2]];S.boar.drop=[[IT.PORK,3]];S.chicken.drop=[[IT.CHICKEN,1],[IT.FEATHER,2]];S.camel.drop=[[100,2],M];S.deer.drop=[[100,2],M];S.zombie.drop=[[IT.ROTTEN,2],[87,1]];S.husk.drop=[[IT.ROTTEN,2],[41,1]];S.stray.drop=[[IT.BONE,2],[82,1]];S.spider.drop=[[IT.STRING,2],[IT.SPIDER_EYE,1]];S.magma.drop=[[IT.MCREAM,1],[79,1]];S.frog.drop=[[IT.SLIME,1]];S.turtle.drop=[[330,1]];for(const k of ['gull','hawk','crow','parrot','crane'])S[k].drop=[[IT.FEATHER,2]];S.shark.drop=S.dolphin.drop=S.ray.drop=[[IT.FISH,2]];S.crab.drop=[[IT.FISH,1]];S.penguin.drop=[[IT.FISH,1],[IT.FEATHER,1]];S.jelly.drop=[[IT.SLIME,2]];S.rabbit.drop=[[100,1],[IT.LEATHER,1]];}
const hearts=(m,n=5)=>burstAt(m.x,m.y+4,m.z,P_HEART,n,1.4,.6);
function useMob(m,id){if(m.dead)return false;const k=m.kind;if(!mouse.fresh)return false;
 if(FEED[k]?.includes(id)){mouse.fresh=false;if(m.baby>0){m.baby=Math.max(0,m.baby-60);hearts(m,3);useUp();m.keep=1;return true;}if(m.love>0||m.bred>0){notify(m.bred>0?`${m.d.zh}還需要休息一下`:`${m.d.zh}正在找伴`);return true;}m.love=30;m.keep=1;hearts(m);sfx('eat');useUp();return true;}
 if(id===IT.SHEARS&&k==='sheep'&&!m.shorn&&!(m.baby>0)){m.shorn=120;m.keep=1;dropItem(54,m.x,m.y+3,m.z,rn(1,3));sfx('cloth');wearHeld();return true;}
 if(id===IT.BUCKET&&(k==='cow'||k==='mooshroom'||k==='goat')&&!(m.baby>0)){mouse.fresh=false;useUp(IT.MILK);sfx('splash');return true;}if(id===IT.BOWL&&k==='mooshroom'){mouse.fresh=false;useUp(IT.STEW);return true;}
 if(RIDE[k]&&!(m.baby>0)){if(id===IT.SADDLE&&!m.sad){mouse.fresh=false;m.sad=1;m.keep=1;useUp();sfx('cloth');notify('裝上鞍了，空手右鍵可以騎');return true;}}
 return false;}
function rideMob(m){if(RIDE[m.kind]&&m.sad&&!m.dead){player.ride=m;notify('按 '+keyName(cfg.keys.sneak)+' 下來');goal('ride');return true;}return false;}
function stepHerd(dt){for(const m of mobs){if(m.dead)continue;if(m.baby>0){m.baby-=dt;m.bs=m.baby>0?.52:1;}if(m.bred>0)m.bred-=dt;if(m.shorn>0){m.shorn-=dt;}if(m.love>0){m.love-=dt;if(Math.random()<dt*1.4)hearts(m,1);let b=null,bd=40;for(const o of mobs)if(o!==m&&o.kind===m.kind&&o.love>0&&!o.dead){const d=Math.hypot(o.x-m.x,o.z-m.z);if(d<bd){bd=d;b=o;}}if(b){m.lure=b;if(bd<4.5){m.love=b.love=0;m.bred=b.bred=180;const c=addMob(m.kind,(m.x+b.x)/2,m.y+.2,(m.z+b.z)/2);c.baby=300;c.bs=.52;c.keep=1;hearts(c,8);dropXp(c.x,c.y+2,c.z,rn(1,7));goal('breed');}}else m.lure=null;}else m.lure=null;
  if(m.kind==='chicken'&&!(m.baby>0)&&(m.egg=(m.egg??120+Math.random()*240)-dt)<0){m.egg=180+Math.random()*240;if(Math.hypot(m.x-player.pos.x,m.z-player.pos.z)<120)dropItem(IT.EGG_I,m.x,m.y+1,m.z);}}}
/** 牲畜想去哪裡：找伴或跟著拿食物的玩家 */
function herdGoal(m,dist){if(m.lure)return[m.lure.x-m.x,m.lure.z-m.z,3.4];if(dist<34&&FEED[m.kind]?.includes(inv[selected]?.id))return[player.pos.x-m.x,player.pos.z-m.z,7];return null;}
/* ───── 釣魚 ───── */
const bob={on:0,g:null};
function bobMesh(){if(bob.g)return;bob.g=new THREE.Group();const a=new THREE.Mesh(boxGeo([[-.22,-.2,-.22,.22,.06,.22,0xf4f0e8],[-.22,.06,-.22,.22,.28,.22,0xd02a26],[-.03,.28,-.03,.03,.55,.03,0x262524]]),blockMat),q=boxGeo([[-.5,-.5,0,.5,.5,1,0xd8d8d8]]);a.frustumCulled=false;bob.a=a;bob.l=[];for(let i=0;i<10;i++){const l=new THREE.Mesh(q,blockMat);l.frustumCulled=false;bob.l.push(l);bob.g.add(l);}bob.g.add(a);scene.add(bob.g);}
function fishUse(){if(!mouse.fresh)return;mouse.fresh=false;hand.swing=1;if(bob.on){if(bob.bite>0){fishGet();}else if(bob.hook){const m=bob.hook;m.vx+=(player.pos.x-m.x)*.8;m.vz+=(player.pos.z-m.z)*.8;m.vy=10;}bob.on=0;player.fishing=false;sfx('splash');wearHeld();return;}bobMesh();const v=camera.getWorldDirection(V3()),o=camera.position;Object.assign(bob,{on:1,x:o.x+v.x*2,y:o.y+v.y*2,z:o.z+v.z*2,vx:v.x*32,vy:v.y*32+7,vz:v.z*32,w:0,bite:0,t:3+Math.random()*9*(1-.2*ench(inv[selected],'luck')),hook:null});player.fishing=true;sfx('cloth');}
function fishGet(){const l=ench(inv[selected],'luck'),r=Math.random();let s;if(r<.08+.03*l)s=[()=>mk(IT.SADDLE),()=>randBook(20),()=>{const q=mk(IT.FROD,1,{d:rn(5,30)});q.e={unb:rn(1,3),luck:rn(1,2)};return q;},()=>mk(IT.GOLD_INGOT,rn(1,3)),()=>mk(IT.EMERALD_I,rn(1,2)),()=>mk(IT.XPB,rn(1,3))][rn(0,5)]();else if(r<.20-.03*l)s=mk([IT.STICK,IT.STRING,IT.BONE,IT.LEATHER,IT.BOWL,IT.ROTTEN,IT.BOOTH,IT.BOTTLE][rn(0,7)]);else s=mk(IT.FISH);const d={id:s.id,n:s.n,st:plain(s)?undefined:s,x:bob.x,y:bob.y+1,z:bob.z,vx:(player.pos.x-bob.x)*.9,vy:12,vz:(player.pos.z-bob.z)*.9,t:.4,r:0,px:bob.x,py:bob.y,pz:bob.z,ti:null};drops.push(d);addXp(rn(1,6));notify('釣到了'+names[s.id]);goal('fish');}
function stepFishing(dt){const b=bob;if(!b.on){if(b.g)b.g.visible=false;return;}if(inv[selected]?.id!==IT.FROD||player.dead||Math.hypot(b.x-player.pos.x,b.z-player.pos.z)>130){b.on=0;player.fishing=false;return;}
 const w=waterSurf(b.x,b.y,b.z);if(w!==null&&b.y<w+.3){if(!b.w){b.w=1;splash(b.x,w,b.z,.6);sfx('splash',{x:b.x,y:b.y,z:b.z});}b.vx*=Math.exp(-dt*5);b.vz*=Math.exp(-dt*5);b.bite-=dt;const dip=b.bite>0?-1.0:0;b.vy=0;b.y=mix(b.y,w+dip+Math.sin(U.uTime.value*2.4)*.05,1-Math.exp(-dt*(b.bite>0?14:6)));b.t-=dt*(weather.rain>.3?1.25:1);if(b.t<1.6&&b.t>0&&Math.random()<dt*16){const a=b.t*5,r=b.t*3+.3;ripple(b.x+Math.cos(a)*r,b.z+Math.sin(a)*r,.8,-.03,w);emit(b.x+Math.cos(a)*r,w+.1,b.z+Math.sin(a)*r,0,1.4,0,P_BUBBLE);}if(b.t<=0){b.t=4+Math.random()*10;b.bite=1.1;splash(b.x,w,b.z,1.1);burstAt(b.x,w+.2,b.z,P_SPLASH,16,3,.5);sfx('splash',{x:b.x,y:b.y,z:b.z});notify('有魚上鉤，快收竿');}}
 else{b.vy-=30*dt;for(const m of mobs)if(!m.dead&&Math.hypot(m.x-b.x,m.y+2-b.y,m.z-b.z)<2.4)b.hook=m;const nx=b.x+b.vx*dt,ny=b.y+b.vy*dt,nz=b.z+b.vz*dt;if(solidPt(nx,ny,nz)){b.vx=b.vz=0;b.vy=0;}else{b.x=nx;b.y=ny;b.z=nz;}if(b.hook&&!b.hook.dead){b.x=b.hook.x;b.y=b.hook.y+2.5;b.z=b.hook.z;}}
}
/* 手與身體的姿勢算完後才畫，轉頭時魚線不會慢一幀 */
function drawLine(){const b=bob;if(!b.on||!b.g)return;b.g.visible=!photo;b.a.position.set(b.x,b.y+.1,b.z);/* 魚線：從竿尖拉到浮標，中間自然下垂；咬鉤時繃緊 */const o=camera.position,A=rodTip(),C=_bt.set(b.x,b.y+.6,b.z),L=A.distanceTo(C),sag=b.bite>0?0:Math.min(1.6,L*.07);for(let i=0;i<10;i++){const P=u=>V3().lerpVectors(A,C,u).setY(mix(A.y,C.y,u)-sag*4*u*(1-u)),p=P(i/10),q=P((i+1)/10),m=b.l[i],w=Math.max(.006,p.distanceTo(o)*.0022);m.position.copy(p);m.lookAt(q);m.scale.set(w,w,p.distanceTo(q)+.01);}}
const _bt=V3();
/** 竿尖的世界座標：取手上釣竿模型最高的頂點（第一人稱用手部模型，第三人稱用人物手上的） */
function rodTip(){const g=body.view?gear.t:hand.mesh;if(!g||body.view&&!body.root.visible){const v=camera.getWorldDirection(V3());return V3(camera.position.x+v.x*2.4,camera.position.y+v.y*2.4+.55,camera.position.z+v.z*2.4);}let t=g.userData.tip;if(!t){t=V3(0,-1e9,0);const q=V3();g.updateMatrixWorld(true);const I=new THREE.Matrix4().copy(g.matrixWorld).invert();g.traverse(m=>{const a=m.geometry?.attributes.position;if(!a)return;const M=new THREE.Matrix4().multiplyMatrices(I,m.matrixWorld);for(let i=0;i<a.count;i++){q.fromBufferAttribute(a,i).applyMatrix4(M);if(q.y>t.y)t.copy(q);}});g.userData.tip=t;}g.updateMatrixWorld(true);return g.localToWorld(t.clone());}
/* ───── 附魔與鐵砧 ───── */
const enchPool=id=>Object.keys(ENCH).filter(k=>!ENCH[k].rare&&enchOk(k,id));
function rollEnch(id,lv,rnd=Math.random){const pool=enchPool(id),e={};let n=1+(lv>12&&rnd()<.5)+(lv>22&&rnd()<.6);while(n-->0&&pool.length){const k=pool.splice(Math.floor(rnd()*pool.length),1)[0];if(ENCH[k].not&&e[ENCH[k].not])continue;e[k]=clamp(Math.ceil(ENCH[k].max*(lv/30)*(.55+.55*rnd())),1,ENCH[k].max);}return e;}
function randBook(lv){const s=mk(IT.EBOOK);s.e=rollEnch(IT.BOOK,lv);if(Math.random()<.12)s.e={mend:1};return s;}
function shelfCount(x,y,z){let n=0;for(let c=-2;c<=2;c++)for(let a=-2;a<=2;a++)if(Math.max(Math.abs(a),Math.abs(c))===2)for(let b=0;b<=1;b++)if(getWorldBlock(x+a,y+b,z+c)===55&&passable(getWorldBlock(x+Math.sign(a)*(Math.abs(a)>1?1:0),y+b,z+Math.sign(c)*(Math.abs(c)>1?1:0))))n++;return Math.min(15,n);}
/** 三個選項需要的等級；同一件物品、同一次種子結果固定 */
function enchOffers(n,sd){const r=k=>{const v=Math.sin(sd*12.9898+k*78.233)*43758.5453;return v-Math.floor(v);},b=1+Math.floor(r(1)*8)+(n>>1)+Math.floor(r(2)*(n+1));return[Math.max(1,Math.floor(b/3)),Math.floor(b*2/3)+1,Math.min(30,Math.max(b,n*2))];}
function anvilResult(a,b,nm){if(!a)return null;const r=cpy(a);r.n=a.n;let c=0;if(b){const M=DURA(a.id);if(b.id===a.id&&M){const left=(M-(a.d||0))+(M-(b.d||0))+Math.floor(M*.12);r.d=Math.max(0,M-left);if(!r.d)delete r.d;c+=2;}else if(M&&repairOf(a.id)?.includes(b.id)){if(!a.d)return null;r.d=Math.max(0,(a.d||0)-Math.ceil(M/4)*b.n);r.use=Math.min(b.n,Math.ceil((a.d||0)/Math.ceil(M/4)));if(!r.d)delete r.d;c+=r.use;}else if(b.id!==IT.EBOOK)return null;
  if(b.e){let ok=0;r.e={...r.e};for(const k in b.e){if(!enchOk(k,a.id)||ENCH[k].not&&r.e[ENCH[k].not])continue;const o=r.e[k]??0,v=o===b.e[k]?Math.min(ENCH[k].max,o+1):Math.max(o,b.e[k]);if(v!==o){r.e[k]=v;c+=v;ok=1;}}if(!Object.keys(r.e).length)delete r.e;if(b.id===IT.EBOOK&&!ok)return null;}}
 const t=(nm??'').trim().slice(0,24);if(t&&t!==(a.nm??names[a.id])){r.nm=t;c+=1;}else if(!t&&a.nm&&nm!==undefined){delete r.nm;c+=1;}if(!c)return null;const use=r.use??1;delete r.use;return{st:r,cost:Math.min(39,c),use:b?use:0};}
function repairOf(id){const t=TOOLI[id],a=ARMOR[id];if(t)return[PLANKS,[37,3],TAGS.I,TAGS.G,TAGS.D,[IT.NINGOT]][t.mat];if(a)return[[IT.LEATHER],TAGS.G,TAGS.I,TAGS.D,[IT.NINGOT]][a.mat];return id===IT.SHIELD?PLANKS:id===IT.ELYTRA?[IT.LEATHER]:null;}
/* ───── 每幀更新 ───── */
let farmT=0,attT=0,fxT=0;
function stepSurv(dt,active){stepAttach();rsStep(dt);if((farmT+=dt)>1){farmTick(1);farmT=0;stepHerdLoad();}stepMach(dt);stepHerd(dt);stepThrow(dt);stepSpawners(dt);stepDim(dt,active);stepRide(dt,active);stepSigns();stepOrbs(dt);stepFishing(dt);stepSleep(dt);if(player.grave&&(player.grave.t-=dt)<0)player.grave=null;
 for(const k in fx)if(fx[k]>0){fx[k]-=dt;if(fx[k]<=0){fx[k]=0;notify(FX_ZH[k]+'效果結束了');}}if((fxT+=dt)>1){fxT=0;if(fx.regen>0&&player.hp<20){player.hp=Math.min(20,player.hp+1);hudDirty=true;}if(fx.poison>0&&player.hp>1)hurtPlayer(1,0,0,'中毒');if(fx.sick>0)hunger(.35);if(!diff()){if(player.hp<20){player.hp=Math.min(20,player.hp+1);}player.food=Math.min(20,player.food+1);hudDirty=true;}}}
/** 牲畜離開太遠時先記下來，回來再放出來 */
function stashMob(m){if(m.keep&&!m.dead)world0.herd.push(mobRow(m));}
const mobRow=m=>[m.kind,+m.x.toFixed(1),+m.y.toFixed(1),+m.z.toFixed(1),Math.max(0,m.baby||0)|0,Math.max(0,m.shorn||0)|0,m.sad?1:0,+m.hp.toFixed(1),dim,Math.max(0,m.bred||0)|0];
function stepHerdLoad(){const p=player.pos;for(let i=world0.herd.length-1;i>=0;i--){const [k,x,y,z,b,s,sd,hp,d,br]=world0.herd[i];if((d??0)!==dim||!SPECIES[k]){if(!SPECIES[k])world0.herd.splice(i,1);continue;}if(Math.hypot(x-p.x,z-p.z)>110||!chunkOn(Math.floor(x/B),Math.floor(z/B)))continue;world0.herd.splice(i,1);const m=addMob(k,x,y+.1,z);Object.assign(m,{keep:1,baby:b,bs:b>0?.52:1,shorn:s,sad:sd,hp:hp>0?hp:m.d.hp,bred:br??0});}}
/* ───── 告示牌文字：畫成貼圖貼在牌面前 ───── */
const signM=new Map();
function signEdit(x,y,z){openScreen('sign',{x,y,z});}
function signMesh(txt){const c=document.createElement('canvas');c.width=256;c.height=128;const g=c.getContext('2d');g.fillStyle='#262524';g.textAlign='center';g.textBaseline='middle';const L=txt.split('\n').slice(0,4);g.font=`700 ${L.length>3?26:30}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;L.forEach((l,i)=>g.fillText(l,128,64+(i-(L.length-1)/2)*32,246));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.NoColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat({transparent:true,depthWrite:false,blending:THREE.NormalBlending,uniforms:{t:u(t),gDep:G.gDep,uSun:U.uDay},vs:'varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fs:COMMON+'uniform sampler2D t,gDep;uniform float uSun;varying vec2 vU;void main(){float d=texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r;if(linZ(gl_FragCoord.z)>linZ(d)+.10)discard;float a=texture2D(t,vU).a;if(a<.05)discard;gl_FragColor=vec4(vec3(.012),a*.92);}'}));m.renderOrder=6;m.userData.t=t;return m;}
function stepSigns(){const S=world0.signs,p=camera.position;for(const [k,o] of signM)if(!S.has(k)||S.get(k)!==o.txt){transparentScene.remove(o.g);for(const m of o.g.children){m.userData.t.dispose();m.geometry.dispose();m.material.dispose();}signM.delete(k);}
 for(const [k,txt] of S){if(!txt)continue;const [x,y,z]=blockCoordinates(k),d=Math.hypot((x+.5)*B-p.x,(y+.5)*B-p.y,(z+.5)*B-p.z);let o=signM.get(k);if(!o&&d<60&&getWorldBlock(x,y,z)===BLOCK.SIGN){const b=modelBounds(BLOCK.SIGN,x,y,z),ax=b[3]-b[0]<b[5]-b[2],g=new THREE.Group();for(const s of [-1,1]){const m=signMesh(txt);m.scale.set((ax?b[5]-b[2]:b[3]-b[0])*B*.86,B*.40,1);if(ax){m.position.set((x+(s>0?b[3]+.012:b[0]-.012))*B,(y+b[4]-.26)*B,(z+.5)*B);m.rotation.y=s*Math.PI/2;}else{m.position.set((x+.5)*B,(y+b[4]-.26)*B,(z+(s>0?b[5]+.012:b[2]-.012))*B);m.rotation.y=s>0?0:Math.PI;}g.add(m);}transparentScene.add(g);o={g,txt};signM.set(k,o);}if(o)o.g.visible=d<60;}}
Object.assign(GOALS,{wood:['空手起家','取得原木'],furnace:['生起爐火','放下一座熔爐'],armor:['整裝待發','穿上任何一件防具'],till:['開墾','用鋤頭整出耕地'],farm:['豐收','收成一株成熟的作物'],bone:['催熟','用骨粉讓作物長大'],breed:['添丁','餵養兩隻動物並生下幼崽'],fish:['願者上鉤','釣到任何東西'],bed:['安身之處','在床上設定重生點'],ride:['坐騎','騎上裝了鞍的動物'],enchant:['奧術','為物品附魔'],potion:['調藥師','喝下釀造的藥水'],redstone:['通電','讓紅石燈或機關動起來'],lava:['燙手','用桶子裝起岩漿'],nether:['更深的火','走進下界'],blaze:['取火','取得火焰棒'],end:['世界盡頭','走進終界'],smith:['獄火淬鍊','用鍛造台做出獄髓裝備'],dragon:['屠龍者','擊敗終界龍'],lvl30:['飽學','經驗達到 30 級']});
Object.assign(FOOD,Object.fromEntries(Object.entries(FOOD2).map(([k,v])=>[k,v[0]])));

/** 騎乘：玩家跟著坐騎走，方向鍵控制，潛行鍵下來 */
function stepRide(dt,active){const m=player.ride;if(!m)return;if(m.dead||!mobs.includes(m)||player.dead){player.ride=null;return;}if(active&&K('sneak')){player.ride=null;player.pos.set(m.x+Math.cos(yaw)*2.6,m.y+.1,m.z-Math.sin(yaw)*2.6);player.vel.set(0,0,0);player.fallFrom=null;unstick();return;}
 const f=active?Number(K('forward')||!!keys.ArrowUp)-Number(K('back')||!!keys.ArrowDown)+touch.f:0;m.rideF=clamp(f,-.4,1);if(active&&(K('jump')||touch.jump)&&m.ground)m.vy=17.5;const _p0=V3().copy(player.pos);player.pos.set(m.x,m.y+2.3,m.z);player.vel.set(0,0,0);player.fallFrom=null;player.ground=true;if(!body.view)camera.position.set(m.x,m.y+2.3+player.eye,m.z);else camera.position.add(V3().copy(player.pos).sub(_p0));}
/* ───── 存檔與重設 ───── */
function survReset(){clearInv();xp.lvl=xp.pt=0;for(const k in fx)fx[k]=0;orbs.length=tsh.length=zones.length=attQ.length=0;blockMeta.clear();mach.clear();farm.clear();rs_.nodes.clear();rs_.timers.clear();rs_.pend.clear();rs_.lev.clear();rs_.doors.clear();rs_.plates.clear();world0.herd.length=0;world0.signs.clear();world0.wake=0;world0.dragon=0;world0.esd=Math.random();dim=0;DIMS.clear();for(const l of portalsAt)l.length=0;holdC=null;player.grave=player.ride=player.bed=null;player.fishing=false;bob.on=0;poLock=false;poT=0;}
function survSave(){return{v:1,inv,worn,off,held:openInvItems(),xp:[xp.lvl,xp.pt],fx,meta:[...blockMeta],mach:[...mach],signs:[...world0.signs],herd:[...world0.herd,...mobs.filter(m=>m.keep&&!m.dead).map(mobRow)],dim,dims:[...DIMS],portals:portalsAt,dragon:world0.dragon,esd:world0.esd,bed:player.bed,grave:player.grave,dh:mobs.find(m=>m.kind==='dragon'&&!m.dead)?.hp};}
/** 驗證一格物品；壞掉的資料回傳 null */
function okStack(s){if(!s||typeof s!=='object'||!names[s.id]||!Number.isSafeInteger(s.n)||s.n<1)return null;const r=mk(s.id,Math.min(s.n,maxStack(s.id)));if(Number.isFinite(s.d)&&s.d>0&&DURA(s.id))r.d=Math.min(Math.floor(s.d),DURA(s.id)-1);if(s.e&&typeof s.e==='object'){const e={};for(const k in s.e)if(ENCH[k]&&Number.isInteger(s.e[k])&&s.e[k]>0)e[k]=Math.min(s.e[k],ENCH[k].max);if(Object.keys(e).length)r.e=e;}if(typeof s.nm==='string'&&s.nm)r.nm=s.nm.slice(0,24);return r;}
const okBlock=t=>t===0||!!names[t]&&t<512&&(t<99||t>=163);
const okKey=k=>typeof k==='string'&&/^-?\d+,-?\d+,-?\d+$/.test(k),okPr=v=>Array.isArray(v)?v.filter(e=>Array.isArray(e)&&okKey(e[0])):[];
const okMach=L=>okPr(L).filter(([,m])=>m&&(m.t==='f'||m.t==='b')&&Array.isArray(m.s)).map(([k,m])=>{const N=v=>Number.isFinite(v)?Math.max(0,v):0,s=Array.from({length:m.t==='f'?3:5},(_,i)=>okStack(m.s[i]));return[k,m.t==='f'?{t:'f',s,burn:N(m.burn),max:Math.max(1,N(m.max)),cook:N(m.cook),xp:N(m.xp)}:{t:'b',s,fuel:N(m.fuel),prog:N(m.prog)}];});
const okChest=c=>Array.isArray(c)?c.map(okStack):c&&typeof c==='object'?Object.fromEntries(Object.entries(c).filter(([i,n])=>names[i]&&Number.isSafeInteger(n)&&n>0)):{};
const okMeta=L=>okPr(L).filter(([,v])=>Number.isInteger(v)&&v>=0&&v<256),okSign=L=>okPr(L).filter(([,v])=>typeof v==='string').map(([k,v])=>[k,v.slice(0,120)]);
function survRestore(s,w){const surv=gameMode==='survival';if(s&&typeof s==='object'){{for(const [L,A] of [[inv,s.inv],[worn,s.worn],[off,s.off]])for(let i=0;i<L.length;i++)L[i]=okStack(A?.[i]);if(Array.isArray(s.held))for(const q of s.held){const t=okStack(q);if(t)addInv(t);}if(Array.isArray(s.xp)){xp.lvl=clamp(s.xp[0]|0,0,9999);xp.pt=clamp(s.xp[1]|0,0,xpNeed(xp.lvl)-1);}for(const k in fx)if(Number.isFinite(s.fx?.[k]))fx[k]=clamp(s.fx[k],0,3600);}
  for(const [k,v] of okMeta(s.meta))blockMeta.set(k,v);for(const [k,v] of okMach(s.mach))mach.set(k,v);for(const [k,v] of okSign(s.signs))world0.signs.set(k,v);if(Array.isArray(s.herd))for(const r of s.herd.slice(0,400))if(Array.isArray(r)&&SPECIES[r[0]]&&!SPECIES[r[0]].boss&&r.slice(1).every(Number.isFinite))world0.herd.push(r);
  if(Array.isArray(s.dims))for(const [d,q] of s.dims)if([0,1,2].includes(d)&&q)DIMS.set(d,{ov:okPr(q.ov).filter(e=>okBlock(e[1])),ch:okPr(q.ch).map(([k,c])=>[k,okChest(c)]),dr:okPr(q.dr).filter(([,v])=>v&&[v.x,v.y,v.z].every(Number.isInteger)),to:okPr(q.to).filter(([,v])=>Array.isArray(v)&&v.length===2),me:okMeta(q.me),ma:okMach(q.ma),si:okSign(q.si)});
  for(let i=0;i<3;i++)if(Array.isArray(s.portals?.[i]))for(const q of s.portals[i])if(Array.isArray(q)&&q.length===3&&q.every(Number.isInteger))portalsAt[i].push(q);world0.dragon=[0,1,2].includes(s.dragon)?s.dragon:0;if(Number.isFinite(s.esd))world0.esd=s.esd;if(Array.isArray(s.bed)&&s.bed.length===3&&s.bed.every(Number.isInteger))player.bed=s.bed;const g=s.grave;if(g&&[g.x,g.y,g.z,g.t].every(Number.isFinite))player.grave=g;world0.dh=s.dh;}
 else if(surv){/* 舊存檔：數量制的背包轉成一格一格；工具等級換成同級工具 */const L=[];if(w.inventory)for(const [i,n] of Object.entries(w.inventory))if(names[i]&&Number.isSafeInteger(n)&&n>0)L.push([+i,n]);const hot=(Array.isArray(w.slots)?w.slots:[]).filter((v,i,a)=>a.indexOf(v)===i);L.sort((a,b)=>(hot.indexOf(a[0])+1||99)-(hot.indexOf(b[0])+1||99));const T=[];for(const [k,j] of [['pick',0],['axe',1],['shovel',2],['sword',4]]){const t=Math.floor(w.tools?.[k]??0);if(t>=1&&t<=4)T.push(mk(640+[0,0,1,2,4][t]*5+j));}for(const t of T)addInv(t);const extra=[];for(let [i,n] of L)while(n>0){const q=Math.min(n,maxStack(i)),s=mk(i,q),l=addTo(inv,s,0,INV_N);if(l>0)extra.push(mk(i,l));n-=q;}
  /* 裝不下的放進腳邊的箱子，不會消失 */if(extra.length){const X=Math.floor(w.position[0]/B),Y=Math.floor(w.position[1]/B),Z=Math.floor(w.position[2]/B);for(let y=Y;extra.length&&y<Y+40;y++){let hit=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]])if(extra.length&&!getBaseBlock(X+a,y,Z+b)){const k=coordKey(X+a,y,Z+b),ck=chunkKey(Math.floor((X+a)/CS),Math.floor((Z+b)/CS));overrides.set(k,BLOCK.CHEST);if(!chunkEdits.has(ck))chunkEdits.set(ck,new Map());chunkEdits.get(ck).set(k,BLOCK.CHEST);chestStores.set(k,extra.splice(0,27));hit=1;}if(!hit&&y>Y+3)continue;}world0.moved=1;}}
 survIndex();}
