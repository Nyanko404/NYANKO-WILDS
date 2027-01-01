/* ───── 新增裝備資料：武器、消耗品、輔助道具、強化素材 ─────
   desc＝說明，get＝取得管道。數值欄位意義與 ARM 相同 */
const AM_CELL=146,MAT_PARTS=153,MAT_CORE=154;
const ARM_NEW={
133:{k:'burst',zh:'疾風 三連發步槍',t:'gun',d:8.5,rt:2.9,burst:3,mag:36,am:141,rl:1.8,sp:.011,kk:.020,chip:7,z:.55,sy:.149,mz:[.73,.055],rh:[-.01,-.08],lh:[.21,-.06,0],snd:'rifle',ej:1},
134:{k:'dmr',zh:'白夜 精準步槍',t:'gun',d:19,rt:4.2,mag:12,am:141,rl:2.0,sp:.020,kk:.058,chip:24,z:.30,scope:1,mz:[.94,.055],rh:[-.13,-.07],lh:[.30,-.03,0],snd:'magnum',semi:1,ej:1,pierce:2},
135:{k:'autoshot',zh:'雷獸 自動霰彈槍',t:'gun',d:3.1,pel:7,rt:4.4,mag:12,am:142,rl:2.6,sp:.070,kk:.062,chip:4,z:.82,sy:.198,mz:[.76,.064],rh:[-.09,-.09],lh:[.38,-.01,0],snd:'shotgun',ej:2},
136:{k:'pdw',zh:'影貓 消音衝鋒槍',t:'gun',d:5,rt:17,mag:28,am:141,rl:1.45,sp:.020,kk:.010,chip:3,z:.72,sy:.139,mz:[.61,.052],rh:[-.08,-.08],lh:[.17,-.05,0],snd:'sup',ej:1,mf:.22,quiet:1},
137:{k:'rail',zh:'天叢雲 磁軌砲',t:'gun',d:62,rt:.9,charge:.62,mag:4,am:146,rl:2.5,sp:.004,kk:.12,chip:90,z:.24,scope:1,mz:[1.06,.052],rh:[-.17,-.10],lh:[.20,-.05,0],snd:'rail',pierce:8,thru:2,blue:1,mf:.7,pose:[.23,-.25,-.40]},
138:{k:'tesla',zh:'雷切 電弧槍',t:'arc',d:36,reach:36,chain:4,mag:100,am:146,rl:2.1,z:.86,mz:[.62,.055],rh:[-.13,-.08],lh:[.05,.12,0],blue:1,pose:[.23,-.26,-.42]},
139:{k:'hbow',zh:'諸葛 連弩',t:'gun',proj:'arrow',d:12,v:165,rt:4.5,mag:10,am:140,rl:2.2,sp:.014,kk:.018,z:.72,sy:.245,mz:[.46,.04],rh:[-.11,-.10],lh:[.22,-.05,0],snd:'xbow'},
147:{k:'shuriken',zh:'手裏劍',t:'throw',proj:'shuriken',d:8,v:135,rt:5,fan:1,rh:[-.02,-.03]},
148:{k:'naginata',zh:'薙刀',t:'melee',d:13,dur:.60,reach:21,arc:1.25,mv:[0,1,2],rh:[.02,0],lh:[-.34,0,0],kb:1.5},
149:{k:'claw',zh:'貓爪',t:'melee',d:4.5,dur:.23,reach:10,arc:.7,mv:[0,1,3],rh:[-.03,0],kb:.3,bleed:1},
150:{k:'smoke',zh:'煙霧彈',t:'throw',proj:'smoke',v:48,rt:1.2,fz:1.4,rh:[-.02,-.01]},
151:{k:'cryo',zh:'冰霜彈',t:'throw',proj:'cryo',v:50,rt:1.2,fz:1.5,R:3.4,rh:[-.02,-.01]},
152:{k:'molotov',zh:'火焰瓶',t:'throw',proj:'molotov',v:44,rt:1.2,R:3,rh:[-.02,.0]},
155:{k:'bandage',zh:'繃帶',t:'use',use:.9,fx:'heal',n:6,rh:[-.02,-.04]},
156:{k:'medkit',zh:'急救箱',t:'use',use:2.0,fx:'heal',n:20,rh:[-.02,.07]},
157:{k:'drink',zh:'貓薄荷能量飲',t:'use',use:.8,fx:'speed',n:35,rh:[-.02,-.02]},
158:{k:'tonic',zh:'守護藥劑',t:'use',use:.8,fx:'guard',n:45,rh:[-.02,-.04]},
159:{k:'onigiri',zh:'鮭魚飯糰',t:'use',use:.8,fx:'food',n:7,rh:[-.03,-.05]},
160:{k:'hook',zh:'貓足鉤繩',t:'hook',rt:1.4,reach:72,mz:[.36,.055],rh:[-.09,-.08],lh:[.12,-.03,0],pose:[.22,-.24,-.40]},
161:{k:'glider',zh:'滑翔翼',t:'glide',rh:[.02,.0,.09],lh:[.02,.0,-.09],pose:[.0,-.20,-.52]},
102:{k:'hiker',zh:'登山手電筒',t:'light',rh:[-.045,-.035],pose:[.19,-.20,-.42]},
162:{k:'vest',zh:'防彈背心',t:'use',use:1.4,fx:'armor',n:20,rh:[-.02,-.10]}};
const AMMO_NEW={146:['cell','能量電池'],153:['parts','強化零件'],154:['core','精密核心']};
const DESC={
110:'出手最快的短刃，適合貼身連刺。',111:'攻守均衡，連段第三下是重劈。',112:'刀身長、收招快，連續橫斬不易中斷。',113:'範圍最大的雙手劍，擊退極強但起手慢。',114:'對生物有效，也能直接劈倒樹木。',115:'下劈可粉碎一整片岩石。',116:'攻擊距離最遠的突刺武器。',117:'拉滿弓才有完整傷害，箭可撿回。',118:'裝有瞄準鏡，單發威力高。',119:'落地後可撿回重複使用。',120:'可靠的半自動副武器。',121:'單發強勁的六發左輪。',122:'射速高，近距離壓制。',123:'射程與火力均衡。',124:'近距離一次射出 9 顆彈丸。',125:'可貫穿 3 個目標的栓動步槍。',126:'要先預轉槍管，射速極高。',127:'持續噴火，會點燃生物與木造物。',128:'直射火箭，爆炸範圍大。',129:'六發轉輪榴彈，拋物線彈道。',130:'按住可延遲投擲，落地會彈跳。',131:'黏在表面，右鍵一次引爆。',132:'怪物靠近時自動引爆。',
133:'一次扣扳機射出 3 發，散佈小，中距離最省彈。',134:'裝有瞄準鏡的半自動步槍，可貫穿 2 個目標。',135:'按住連射的霰彈槍，近距離清場，遠距離傷害衰減大。',136:'加裝消音器：槍口幾乎無火光、不會驚動其他生物，對還沒發現你的怪物傷害加倍。',137:'按住充能 0.6 秒後射出藍色光束，可貫穿 8 個目標與 2 格牆壁。',138:'電弧會在 4 個目標之間跳躍並短暫麻痺，雨天射程增加。',139:'10 連發弩箭，不必每發重裝。',
147:'左鍵單發，右鍵一次擲出 3 枚扇形；可撿回。',148:'長柄彎刀，揮掃範圍比長矛廣。',149:'極快的四爪連擊，造成流血並回復少量生命。',150:'產生 12 秒煙幕，怪物會失去你的蹤影。',151:'冰凍範圍內的水面與熔岩，並讓怪物減速 6 秒。',152:'落地碎裂，點燃周圍並造成持續傷害。',
155:'按住使用，回復 6 點生命。',156:'按住 2 秒，生命全滿。',157:'35 秒內移動與跳躍提升。',158:'45 秒內受到的傷害減少四成。',159:'回復 7 點飽食與 2 點生命。',160:'射向牆面或樹木把自己拉過去；跳躍或右鍵可中途放開。',161:'拿在手上從高處跳下會自動滑翔，不受墜落傷害。',162:'提供 20 點護甲，吸收六成傷害。',102:'左鍵開關。開燈時用滑鼠滾輪調整聚光：往上照得遠，往下照得廣。',
140:'弓、十字弓與連弩使用。',141:'手槍、步槍與狙擊槍使用。',142:'霰彈槍使用。',143:'RPG 使用。',144:'榴彈發射器使用。',145:'火焰噴射器使用。',146:'磁軌砲與電弧槍使用。',153:'強化武器的基本素材。怪物掉落，也可用鐵與煤製作。',154:'武器升到最高級時需要。地標寶箱與熔岩怪較容易取得。',
100:'可以直接吃，用營火烤過更飽。',101:'回復 8 點飽食。'};
const GET={133:'製作／古塔寶箱',134:'製作／雪屋寶箱',135:'製作／方尖碑寶箱',136:'製作／神社寶箱',137:'製作／金字塔寶箱',138:'製作／神廟寶箱',139:'製作／遺跡寶箱',147:'製作／神社寶箱',148:'製作／神社寶箱',149:'製作／神社寶箱',150:'製作',151:'製作／雪屋寶箱',152:'製作',155:'製作／寶箱',156:'製作／寶箱',157:'製作／寶箱',158:'製作／寶箱',159:'製作／神社寶箱',160:'製作／古塔寶箱',161:'製作',162:'製作／方尖碑寶箱',102:'製作／雪屋寶箱',146:'製作／寶箱',153:'怪物掉落／製作',154:'寶箱／熔岩怪掉落／製作'};
/* ───── 強化：每級傷害 +12%、後座 −10%、裝填 −8%、散佈 −8%，槍械彈匣 +10% ───── */
const upg={},UP_COST=[[[MAT_PARTS,2]],[[MAT_PARTS,4]],[[MAT_PARTS,6],[MAT_CORE,1]]],UP_MAX=3,_stat=new Map();
const canUp=id=>{const w=ARM[id];return !!w&&(w.t==='melee'||w.t==='gun'||w.t==='bow'||w.t==='flame'||w.t==='arc');};
/** 套用強化後的數值；同一級只算一次，主迴圈不會產生垃圾 */
function armStat(id){const w=ARM[id],l=upg[id]|0;if(!w||!l)return w;const k=id*8+l;let s=_stat.get(k);if(!s){s={...w,lv:l,d:w.d*(1+.12*l)};if(w.kk)s.kk=w.kk*(1-.10*l);if(w.sp)s.sp=w.sp*(1-.08*l);if(w.rl)s.rl=w.rl*(1-.08*l);if(w.mag>1)s.mag=Math.round(w.mag*(1+.10*l));if(w.dur)s.dur=w.dur*(1-.04*l);if(w.draw)s.draw=w.draw*(1-.08*l);_stat.set(k,s);}return s;}
function upgradeArm(id){if(!canUp(id))return false;const l=upg[id]|0;if(l>=UP_MAX){uiSnd('error');notify('已經是最高等級');return false;}const c=UP_COST[l],cr=gameMode==='creative';if(!cr&&!c.every(([i,n])=>(inventory[i]??0)>=n)){uiSnd('error');notify('強化素材不足');return false;}if(!cr)for(const [i,n] of c)inventory[i]-=n;upg[id]=l+1;uiSnd('confirm');notify(`${names[id]} 強化到 +${l+1}`);goal('upgrade');worldDirty=hudDirty=true;return true;}
/* ───── 狀態效果 ───── */
const buffs={speed:0,guard:0};
const useFx={heal(n){if(gameMode==='survival'&&player.hp>=20){notify('生命已滿');return false;}player.hp=Math.min(20,player.hp+n);burstAt(player.pos.x,player.pos.y+4,player.pos.z,P_HEART,5,2,.6);return true;},speed(n){buffs.speed=n;return true;},guard(n){buffs.guard=n;return true;},food(n){if(gameMode==='survival'&&player.food>=19.5&&player.hp>=20){notify('已經吃飽了');return false;}player.food=Math.min(20,player.food+n);player.hp=Math.min(20,player.hp+2);return true;},armor(n){if((player.armor??0)>=n){notify('護甲已滿');return false;}player.armor=n;return true;}};
const smokes=[];
const inSmoke=(x,z)=>{for(const s of smokes)if((x-s.x)**2+(z-s.z)**2<s.R*s.R)return true;return false;};
/** 冰霜：水結冰、熔岩凝固、滅火、怪物減速 */
function freeze(x,y,z,R){const X=Math.floor(x/B),Y=Math.floor(y/B),Z=Math.floor(z/B),n=Math.ceil(R);for(let a=-n;a<=n;a++)for(let b=-n;b<=n;b++)for(let c=-n;c<=n;c++){if(a*a+b*b+c*c>R*R)continue;const id=getWorldBlock(X+a,Y+b,Z+c);if(id===BLOCK.WATER&&!T_LIQUID[getWorldBlock(X+a,Y+b+1,Z+c)])setBlock(X+a,Y+b,Z+c,BLOCK.ICE);else if(id===BLOCK.LAVA)setBlock(X+a,Y+b,Z+c,BLOCK.OBSIDIAN);}
 for(let i=fires.length-1;i>=0;i--){const f=fires[i];if(Math.hypot(f.x-X,f.y-Y,f.z-Z)<R+1)fires.splice(i,1);}for(const m of mobs)if(!m.dead&&Math.hypot(m.x-x,m.y+1-y,m.z-z)<R*B+3){m.slow=6;m.burn=0;hurtMob(m,5,0,0);m.vy=2;}
 burstAt(x,y+1,z,P_SNOW,110,17,1.5);burstAt(x,y+1,z,P_STEAM,26,8,2);blasts.push({x,y:y+2,z,t:.16,k:.8,r:34,c:FROSTC});asfx('frost',{x,y,z});}
const FROSTC=new THREE.Color(.45,.8,1),ARCC=new THREE.Color(.35,.62,1);
/** 投擲物到點：依種類產生效果 */
function burstShot(s){const {x,y,z}=s.p,k=s.kind;if(k==='smoke'){smokes.push({x,y,z,t:12,R:13,e:0});if(smokes.length>4)smokes.shift();asfx('hiss',s.p);}else if(k==='cryo')freeze(x,y,z,s.w.R);else if(k==='molotov'){const X=Math.floor(x/B),Y=Math.floor(y/B),Z=Math.floor(z/B);asfx('imp_glass',s.p);sfx('splash',s.p);burstAt(x,y+.5,z,P_FIRE,60,13,1.5);burstAt(x,y+.5,z,P_EMBER,30,12,1);pools.push({x,y,z,t:6,R:s.w.R*B,s:0});for(let i=0;i<14;i++){const a=X+Math.round(rs()*2.4),b=Y+Math.round(rs()*1.2),c=Z+Math.round(rs()*2.4);if(BURNS(getWorldBlock(a,b,c)))addFire(a,b,c);}}else explode(x,y,z,s.w.R,{src:s});}
const pools=[];
/** 煙幕、火焰池、狀態倒數、鉤繩、滑翔 */
function stepItems(dt){
 for(let i=smokes.length-1;i>=0;i--){const s=smokes[i];s.t-=dt;if(s.t<0){smokes.splice(i,1);continue;}s.e+=dt*(s.t>10.6?90:26)*Math.max(.4,cfg.particles);while(s.e>=1){s.e--;const a=Math.random()*6.283,r=Math.sqrt(Math.random())*s.R*.85;emit(s.x+Math.cos(a)*r,s.y+Math.random()*5,s.z+Math.sin(a)*r,rs(),.6+Math.random(),rs(),P_STEAM,3.2);}}
 for(let i=pools.length-1;i>=0;i--){const q=pools[i];q.t-=dt;if(q.t<0||waterAtPoint(q.x,q.y+.4,q.z)!==null){pools.splice(i,1);continue;}q.e=(q.e??0)+dt*70*Math.max(.4,cfg.particles);while(q.e>=1){q.e--;const a=Math.random()*6.283,r=Math.sqrt(Math.random())*q.R*.8;emit(q.x+Math.cos(a)*r,q.y+.2,q.z+Math.sin(a)*r,rs(),4+Math.random()*4,rs(),P_FIRE,.9);}flashLights.push({x:q.x,y:q.y+3,z:q.z,r:26,c:_blastC,p:16*Math.min(1,q.t)});q.s-=dt;if(q.s<0){q.s=.5;for(const m of mobs)if(!m.dead&&Math.hypot(m.x-q.x,m.z-q.z)<q.R&&Math.abs(m.y-q.y)<5)m.burn=Math.max(m.burn??0,3);const p=player.pos;if(Math.hypot(p.x-q.x,p.z-q.z)<q.R*.8&&Math.abs(p.y-q.y)<4)hurtPlayer(2,0,0,'火焰');}}
 for(const k in buffs)if(buffs[k]>0){buffs[k]=Math.max(0,buffs[k]-dt);if(!buffs[k])uiSnd('off');}
 for(const m of mobs){if(m.slow>0)m.slow-=dt;if(m.bleed>0&&!m.dead){m.bleed-=dt;m.blT=(m.blT??.5)-dt;if(m.blT<0){m.blT=.5;const v=m.vy;hurtMob(m,1,0,0);m.vy=v;}}}
 stepHook(dt);}
/* 鉤繩：把玩家拉向落點，放開後保留慣性 */
const hk={on:0,p:V3(),t:0};let ropeM=null;
function hookShot(w,id){const d=camF(),h=march(aimO(),d,w.reach,q=>!passable(q)||isFoliage(q));arm.cd=1/w.rt;arm.kick=1;asfx('hookshot');if(!h){notify('距離太遠，沒有鉤到東西');return;}hk.p.copy(aimO()).addScaledVector(d,h.t-.2);hk.on=1;hk.t=0;hk.d=1e9;player.fallFrom=null;asfx('stick',hk.p);debrisAt({x:hk.p.x,y:hk.p.y,z:hk.p.z},h,4);}
function hookOff(){if(!hk.on)return;hk.on=0;if(ropeM)ropeM.visible=false;}
function stepHook(dt){if(!hk.on)return;const p=player.pos,v=player.vel;hk.t+=dt;_v.set(hk.p.x-p.x,hk.p.y-p.y-3.2,hk.p.z-p.z);const l=_v.length();if(player.dead||ARM[slots[selected]]?.t!=='hook'||l<4.2||hk.t>4||hk.t>.35&&l>hk.d-dt*2&&(hk.st=(hk.st??0)+dt)>.3){if(l<6)v.y=Math.max(v.y,9);hk.st=0;hookOff();return;}hk.d=l;_v.divideScalar(l);const k=1-Math.exp(-dt*7),s=Math.min(44,18+hk.t*60);v.x+=(_v.x*s-v.x)*k;v.y+=(_v.y*s+1.5-v.y)*k;v.z+=(_v.z*s-v.z)*k;player.ground=false;player.fallFrom=null;player.fly=false;}
function stepRope(){if(!hk.on||!arm.g||ARM[arm.id]?.t!=='hook'){if(ropeM)ropeM.visible=false;return;}if(!ropeM){ropeM=new THREE.Mesh(strGeo,armWorld);ropeM.frustumCulled=false;scene.add(ropeM);}const a=armPt(.36,.055);_v.copy(hk.p).sub(a);const l=_v.length();ropeM.visible=true;ropeM.position.copy(a);ropeM.quaternion.setFromUnitVectors(_fw,_v.divideScalar(l));ropeM.scale.set(14,14,l);}
/** 滑翔：由 stepPlayer 在重力之後呼叫 */
function glideStep(dt){const v=player.vel,w=armHeld(),el=isSurv()&&worn[1]?.id===IT.ELYTRA&&(K('jump')||touch.jump)&&v.y<1;if(!el&&(!w||w.t!=='glide')||player.ground||player.fly||player.water||player.dead||v.y>2){player.gl=mix(player.gl??0,0,1-Math.exp(-dt*8));return;}player.gl=mix(player.gl??0,1,1-Math.exp(-dt*5));if(el&&(player.glw=(player.glw??0)+dt)>1){player.glw=0;wearItem(worn,1,1);}const dive=clamp(-pitch,0,1.1),k=1-Math.exp(-dt*3.2),sp=17+dive*20;v.y+=((-4.2-dive*17)-v.y)*(1-Math.exp(-dt*5));v.x+=(-Math.sin(yaw)*sp-v.x)*k;v.z+=(-Math.cos(yaw)*sp-v.z)*k;player.fallFrom=null;}
/* ───── 電弧槍 ───── */
function arcStep(w,id,dt){mags[id]=Math.max(0,magOf(id)-dt*13);worldDirty=true;arm.heat=1;arm.arT=(arm.arT??0)-dt;if(arm.arT>0)return;arm.arT=.085;const o=aimO(),d=camF(),R=w.reach*(weather.rain>.4?1.35:1);let from=armPt(...w.mz),hit=[],cur=null,best=.86;asfx('arc');
 for(const m of mobs){if(m.dead)continue;const dx=m.x-o.x,dy=m.y+2.4-o.y,dz=m.z-o.z,l=Math.hypot(dx,dy,dz)||1;if(l>R)continue;const c=(dx*d.x+dy*d.y+dz*d.z)/l;if(c>best&&!solidHit(o,_d.set(dx/l,dy/l,dz/l),l-1.4)){best=c;cur=m;}}
 if(!cur){const h=march(o,d,R*.7,q=>!passable(q)),e=o.clone().addScaledVector(d,h?h.t:R*.55);bolt3(from,e,.5);if(h&&Math.random()<.4)burstAt(e.x,e.y,e.z,P_SPARK,3,8,.2);return;}
 for(let n=0;cur&&n<w.chain;n++){hit.push(cur);const e=V3(cur.x,cur.y+2.4,cur.z);bolt3(from,e,1-n*.16);const v=cur.vy;hitMob(cur,w.d*.085*(1-n*.18),0,0,0);cur.vy=v;cur.slow=Math.max(cur.slow??0,.35);burstAt(e.x,e.y,e.z,P_SPARK,2,7,.5);from=e;let nx=null,b=17;for(const m of mobs){if(m.dead||hit.includes(m))continue;const l=Math.hypot(m.x-e.x,m.y+2.4-e.y,m.z-e.z);if(l<b){b=l;nx=m;}}cur=nx;}
 blasts.push({x:from.x,y:from.y-1,z:from.z,t:.07,k:1.6,r:20,c:ARCC});}
/** 鋸齒狀電弧，由數段短線組成 */
function bolt3(a,b,k){const n=Math.max(3,Math.min(8,a.distanceTo(b)/3|0));let p=a.clone();for(let i=1;i<=n;i++){const q=a.clone().lerp(b,i/n);if(i<n){const s=.55*Math.min(1,a.distanceTo(b)/12);q.x+=rs()*s;q.y+=rs()*s;q.z+=rs()*s;}if(tracers.length<90)tracers.push({a:p,b:q,t:0,l:1,w:.03*k,arc:k});p=q;}}
/* 狀態列 */
let bufKey='';
function stepBuffHud(){const L=[];if(player.armor>0&&gameMode==='survival')L.push(`護甲 ${Math.ceil(player.armor)}`);if(buffs.speed>0)L.push(`加速 ${Math.ceil(buffs.speed)} 秒`);if(buffs.guard>0)L.push(`守護 ${Math.ceil(buffs.guard)} 秒`);const s=L.join('|');if(s===bufKey)return;bufKey=s;$('buffs').replaceChildren(...L.map(t=>h('span',{},t)));}
/* 裝備資訊面板 */
function gearInfo(id){const w=armStat(id),o=ARM[id],box=h('div',{className:'gi'});if(!names[id])return box;const l=upg[id]|0,S=[];
 if(w){const R=(a,v)=>S.push([a,v]);if(w.d)R('傷害',(w.pel?`${+w.d.toFixed(1)} × ${w.pel}`:+w.d.toFixed(1)));if(w.t==='gun'){R('射速',w.burst?`${w.burst} 連發 × ${w.rt}／秒`:`${w.rt}／秒`);R('彈匣',w.mag);R('裝填',`${+w.rl.toFixed(1)} 秒`);R('準度',Math.round(100-Math.min(1,w.sp/.08)*100)+'％');R('後座',Math.round(w.kk*1000));}else if(w.t==='melee'){R('距離',(w.reach/B).toFixed(1)+' 格');R('揮擊',+w.dur.toFixed(2)+' 秒');}else if(w.t==='arc'){R('射程',w.reach/B+' 格');R('連鎖',w.chain+' 個目標');}if(w.R)R('範圍',w.R+' 格');if(w.am)R('彈藥',names[w.am]);if(w.use)R('使用',w.use+' 秒');}
 box.append(h('div',{className:'gih'},iconOf(id,44),h('div',{},h('b',{},names[id]+(l?`　+${l}`:'')),h('p',{},tTxt(DESC[id]??'')))));if(S.length)box.append(h('dl',{},S.map(([a,v])=>h('div',{},h('dt',{},a),h('dd',{},String(v))))));if(GET[id])box.append(h('p',{className:'note'},'取得：'+GET[id]));
 if(canUp(id)){const c=UP_COST[l],cr=gameMode==='creative',ok=l<UP_MAX&&(cr||c.every(([i,n])=>(inventory[i]??0)>=n));const b=btn(l>=UP_MAX?'已達最高等級':`強化到 +${l+1}`,()=>{if(upgradeArm(id))renderInventory();},'slim',l>=UP_MAX?'':cr?'創造模式免素材':c.map(([i,n])=>`${names[i]} ${Math.min(inventory[i]??0,99)}／${n}`).join('　'));b.dataset.snd='click';if(!ok)b.setAttribute('aria-disabled','true');box.append(b);}return box;}
