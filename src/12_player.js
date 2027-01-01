/** 手機、摺疊機與平板：視野依螢幕比例校正。超寬螢幕限制水平視角（邊緣不會拉長），直向則放寬上下 */
function fitFov(f){if(touch.on){const a=camera.aspect,h=2*Math.atan(Math.tan(f*Math.PI/360)*a)*180/Math.PI,k=f/74,lim=a>1.78?Math.min(h,Math.max(107*k,1)):a<1?Math.max(h,56*k):h;f=clamp(lim===h?f:2*Math.atan(Math.tan(Math.min(lim,170)*Math.PI/360)/a)*180/Math.PI,8,112);}if(Math.abs(camera.fov-f)>.01){camera.fov=f;camera.updateProjectionMatrix();}}
/* ───── 玩家物理 ───── */
const PLAYER_RADIUS=.62,PLAYER_HEIGHT=6.7,CONTACT=.0001,GRAVITY=38,JUMP_SPEED=21.6,REACH=26;
const player={pos:V3(),vel:V3(),ground:false,fly:false,sneak:false,hp:20,food:20,air:10,dead:false,fallFrom:null,coyote:0,jumpBuf:0,step:0,bob:0,land:0,eye:EYE,inv:0,regen:0,water:false,head:false,hurtT:0,roll:0,spawn:null,deadBy:'',flyT:0,idleT:0,armor:0};
const FLY={cruise:23,boost:38,lift:17,c1:1.6,c2:.06,brake:3.4,dive:64,climb:46};/* 推力＝終端速度×阻力；阻力＝c1＋c2×速度 */
function toggleFly(on=!player.fly){if(player.dead)return;player.fly=on;player.flyT=0;player.idleT=0;if(on){player.vel.y=Math.max(player.vel.y,player.ground?7.5:2.5);player.ground=false;player.fallFrom=null;}}
let yaw=0,pitch=0,shake=0,fovKick=0,shA=0,shT=0;const shN=k=>Math.sin(shT*49+k*2.1)*.6+Math.sin(shT*77.3+k*5.3)*.4;/* 連續的震動曲線，取代逐幀亂數 */const keys={};
const PR=PLAYER_RADIUS-CONTACT,STEP_UP=B*.56;/* 半格以內的高低差直接走上去 */
const solidBox=(x,z,bottom,top)=>solidAABB(x-PR,bottom+CONTACT,z-PR,x+PR,top-CONTACT,z+PR);
const topAtFeet=(x,z,hi,lo)=>supportTop(x-PR,z-PR,x+PR,z+PR,hi,lo);
/** 前方是矮台階：回傳踏上去後的高度，不行就回傳 null */
function stepUp(x,z,p){const t=topAtFeet(x,z,p.y+STEP_UP,p.y+CONTACT*2);return t>p.y&&!bodyAt(x,z,t)&&!bodyAt(p.x,p.z,t)?t:null;}
const bodyAt=(x,z,f)=>solidBox(x,z,f,f+PLAYER_HEIGHT);
function overlapsPlayerBlock(x,y,z,h){const p=player.pos;return p.x+PLAYER_RADIUS>x*B+CONTACT&&p.x-PLAYER_RADIUS<(x+1)*B-CONTACT&&p.z+PLAYER_RADIUS>z*B+CONTACT&&p.z-PLAYER_RADIUS<(z+1)*B-CONTACT&&(y+h)*B>p.y+CONTACT&&y*B<p.y+PLAYER_HEIGHT-CONTACT;}
const K=a=>!!keys[cfg.keys[a]];
function stepPlayer(dt,active){
 unstick();const p=player.pos,v=player.vel;let f=0,s=0;if(active&&!player.dead){f=Number(K('forward')||!!keys.ArrowUp)-Number(K('back')||!!keys.ArrowDown);s=Number(K('right')||!!keys.ArrowRight)-Number(K('left')||!!keys.ArrowLeft);}f+=touch.f;s+=touch.s;const l=Math.hypot(f,s);if(l>1){f/=l;s/=l;}
 const wat=waterSurf(p.x,p.y+1.6,p.z);const wasW=player.water;player.water=wat!==null;player.head=waterAtPoint(p.x,p.y+player.eye,p.z)!==null;const feet=getWorldBlock(Math.floor(p.x/B),Math.floor((p.y+.3)/B),Math.floor(p.z/B)),lava=feet===BLOCK.LAVA;
 if(player.water&&!wasW&&v.y<-6)splash(p.x,wat,p.z,Math.min(3,-v.y/12));if(wat!==null){player.rpT=(player.rpT??0)-dt;const q=Math.hypot(v.x,v.z);if(player.rpT<0&&q>1.2&&!player.head){player.rpT=.05;ripple(p.x+v.x*.05,p.z+v.z*.05,1.1,-.022*Math.min(12,q),wat);ripple(p.x-v.x*.06,p.z-v.z*.06,1.2,.012*Math.min(12,q),wat);}}
 const jump=(active&&K('jump'))||touch.jump,shf=active&&K('sprint'),down=active&&(player.fly?shf&&f<=0||!!keys.ShiftRight||K('sneak'):shf||!!keys.ShiftRight),sprint=(shf||active&&!!keys.ShiftRight&&!player.fly||touch.sprint)&&f>0&&!player.sneak&&(gameMode!=='survival'||player.food>3)&&!player.fishing;player.sneak=active&&K('sneak')&&!player.fly;
 const bs=buffs.speed>0?1.28:1,sp=player.fly?FLY.cruise:player.water||lava?7.5:player.sneak?4.6:(sprint?17:10.6)*bs,wx=(-Math.sin(yaw)*f+Math.cos(yaw)*s)*sp,wz=(-Math.cos(yaw)*f-Math.sin(yaw)*s)*sp;
 const under=getWorldBlock(Math.floor(p.x/B),Math.floor((p.y-.2)/B),Math.floor(p.z/B)),ice=under===BLOCK.ICE||under===BLOCK.PACKED_ICE;
 const ac=player.water?4.5:player.ground?(ice?1.6:l>.05?13:15):l>.05?3.2:.7,k=1-Math.exp(-ac*dt);if(player.fly)flyMove(dt,f,s,Number(jump)-Number(down),sprint);else{v.x+=(wx-v.x)*k;v.z+=(wz-v.z)*k;}
 /* 水流推力 */
 if(player.water&&!player.fly){const bx=Math.floor(p.x/B),by=Math.floor((p.y+1.6)/B),bz=Math.floor(p.z/B),c=waterLevel(bx,by,bz);for(const [a,b] of horizontalWaterNeighbors){const n=waterLevel(bx+a,by,bz+b);if(n&&n<c){v.x+=a*dt*9;v.z+=b*dt*9;}}}
 if(lava&&!player.fly){const bx=Math.floor(p.x/B),by=Math.floor((p.y+.3)/B),bz=Math.floor(p.z/B),c=lavaLevel(bx,by,bz);for(const [a,b] of HN){const n=lavaLevel(bx+a,by,bz+b);if(n&&n<c){v.x+=a*dt*5;v.z+=b*dt*5;}}}
 player.jumpBuf=jump?(player.jumpHeld?player.jumpBuf-dt:.14):Math.max(0,player.jumpBuf-dt);player.jumpHeld=jump;player.coyote=player.ground?.11:player.coyote-dt;
 if(player.fly){}
 else if(player.water||lava){v.y+=((jump?8.4:down?-7:-1.1)-v.y)*(1-Math.exp(-(lava?3:5)*dt));if(jump&&!player.head&&bodyAt(p.x+Math.sign(wx)*.5,p.z+Math.sign(wz)*.5,p.y))v.y=Math.max(v.y,13.5);}
 else if(!player.fly&&ladderAt()){const q=jump||f>0&&pitch>-.35||f<0&&false?8.5:down?0:f>0||f<0?-7:-3.4;v.y=q;v.x*=Math.exp(-dt*5);v.z*=Math.exp(-dt*5);player.fallFrom=null;player.coyote=.1;}
 else{if((player.jumpBuf>0||jump)&&player.coyote>0){v.y=JUMP_SPEED*(buffs.speed>0?1.12:1);player.ground=false;player.coyote=0;player.jumpBuf=0;if(sprint){v.x*=1.09;v.z*=1.09;}hunger(.05);}v.y=Math.max(-62,v.y-GRAVITY*dt*(v.y>0&&!jump?1.45:1));}
 glideStep(dt);
 const vx0=v.x,vz0=v.z,n=Math.max(1,Math.ceil(Math.max(Math.abs(v.x),Math.abs(v.z),Math.abs(v.y))*dt/1.5)),h=dt/n;let bump=false;
 for(let i=0;i<n;i++){const ex=(X,Z)=>player.sneak&&player.ground&&!solidBox(X,Z,p.y-B*.6,p.y-.05);
  const g0=player.ground||player.coyote>.05&&v.y<=0&&!player.fly;let su=null;const nx=p.x+v.x*h;if(!bodyAt(nx,p.z,p.y)){if(!ex(nx,p.z))p.x=nx;else v.x=0;}else if(g0&&(su=stepUp(nx,p.z,p))!==null){player.land+=su-p.y;p.x=nx;p.y=su;}else{bump=true;v.x*=.0;}const nz=p.z+v.z*h;if(!bodyAt(p.x,nz,p.y)){if(!ex(p.x,nz))p.z=nz;else v.z=0;}else if(g0&&(su=stepUp(p.x,nz,p))!==null){player.land+=su-p.y;p.z=nz;p.y=su;}else{bump=true;v.z*=.0;}
  const was=player.ground;player.ground=false;const nf=p.y+v.y*h;if(v.y<=0){let done=false,top=topAtFeet(p.x,p.z,p.y+CONTACT,nf-CONTACT);/* 走下矮台階時貼著地面，不會騰空 */if(top===-Infinity&&was&&!player.fly&&!player.water){top=topAtFeet(p.x,p.z,p.y+CONTACT,p.y-STEP_UP);if(top>-Infinity)player.land+=top-p.y;}if(top===-Infinity&&nf<=MIN_Y*B)top=MIN_Y*B;while(top>-Infinity){p.y=top;if(player.fly&&!down&&(sprint||v.y>-2.5&&player.idleT<.35)){v.y=0;done=true;break;}/* 貼地飛行會滑過去，不會被強制降落 */if(!was){trample(Math.floor(p.x/B),Math.floor((p.y-.2)/B),Math.floor(p.z/B),-v.y);onLand(-v.y);}v.y=0;player.ground=true;player.fly=false;done=true;break;}if(!done)p.y=nf;}
  else{let done=false;const hd=p.y+PLAYER_HEIGHT,ct=ceilAt(p.x-PR,p.z-PR,p.x+PR,p.z+PR,hd-CONTACT,nf+PLAYER_HEIGHT+CONTACT);if(ct<Infinity){p.y=ct-PLAYER_HEIGHT;v.y=0;done=true;}if(!done)p.y=nf;}}
 /* 飛行擦到一格高的邊緣：順勢往上滑過，不卡住 */if(bump&&player.fly&&l>.1&&!down){const q=Math.hypot(vx0,vz0)||1;if(!bodyAt(p.x+vx0/q*.4,p.z+vz0/q*.4,(Math.floor(p.y/B+1e-4)+1)*B+.02)){v.y=Math.max(v.y,sprint?17:12);if(!(player.kt>0)){player.kx=vx0;player.kz=vz0;}player.kt=.4;}}
 if(bump&&cfg.autoJump&&player.ground&&l>.1&&!bodyAt(p.x+Math.sign(wx)*.4,p.z+Math.sign(wz)*.4,p.y+B+.02)){v.y=JUMP_SPEED;player.kx=vx0;player.kz=vz0;player.kt=.35;}
 if((player.kt=(player.kt??0)-dt)>0&&!player.ground&&!bump&&l>.1){v.x=player.kx;v.z=player.kz;player.kt=0;}
 /* 墜落傷害 */
 if(player.ground||player.water||player.fly||lava){if(player.fallFrom!==null&&player.ground&&!player.water){const d=(player.fallFrom-p.y)/B;if(d>3.6&&!player.ride)hurtPlayer(Math.floor(d-3),0,0,'墜落');}player.fallFrom=null;}else player.fallFrom=Math.max(player.fallFrom??p.y,p.y);
 if(gameMode==='survival'&&!player.dead){if(lava){player.inv=Math.min(player.inv,.05);if((player.lavaT=(player.lavaT||0)+dt)>.5){player.lavaT=0;hurtPlayer(4,0,0,'岩漿');}}if(under===BLOCK.MAGMA&&player.ground&&!player.sneak&&(player.magT=(player.magT||0)+dt)>.8){player.magT=0;hurtPlayer(1,0,0,'岩漿塊');}if(touching(BLOCK.CACTUS)&&(player.cacT=(player.cacT||0)+dt)>.6){player.cacT=0;hurtPlayer(1,0,0,'仙人掌');}
  if(player.head){player.air-=dt/(1+ench(worn[0],'resp'));if(player.air<0){player.air=1;hurtPlayer(2,0,0,'溺水');}}else player.air=Math.min(10,player.air+dt*5);
  hunger(dt*.012+(sprint?dt*.05:0));if(player.food>=17&&player.hp<20&&(player.regen+=dt)>2.4){player.regen=0;player.hp=Math.min(20,player.hp+1);hunger(.4);hudDirty=true;}if(player.food<=0&&(player.regen+=dt)>3&&player.hp>1){player.regen=0;hurtPlayer(1,0,0,'飢餓');}}
 player.inv-=dt;player.hurtT=Math.max(0,player.hurtT-dt*2.2);if(player.head&&Math.random()<dt*3)emit(p.x+rs()*.4,p.y+EYE-.4,p.z+rs()*.4,0,1,0,P_BUBBLE);
 /* 腳步與視角晃動 */
 const hv=Math.hypot(v.x,v.z);if(player.ground)player.bob+=hv*dt*.62;if(player.ground&&hv>1.5){player.step+=hv*dt;if(player.step>(sprint?8.4:6.2)){player.step=0;sfx('step',null,under);if(sprint)for(let i=0;i<3;i++)emit(p.x+rs()*.5,p.y+.1,p.z+rs()*.5,rs(),1.2,rs(),under===BLOCK.SNOW?P_SNOW:P_DUST,.6);}}
 player.moving=mix(player.moving||0,player.ground?Math.min(1,hv/14):0,1-Math.exp(-8*dt));/* 落地下沉：臨界阻尼彈簧，有緩衝再回正 */{const w=15,e=Math.exp(-w*dt),c=(player.lv??0)+w*player.land;player.lv=((player.lv??0)-w*c*dt)*e;player.land=(player.land+c*dt)*e;}player.eye=mix(player.eye,EYE-(player.sneak?1.1:0),1-Math.exp(-14*dt));shake=Math.max(0,shake-dt*2.2);shT+=dt;shA=mix(shA,shake*shake,1-Math.exp(-45*dt));
 const b=cfg.reducedMotion?0:cfg.bob*player.moving,by=(.5-.5*Math.cos(player.bob*2))*.22*b,bx=Math.sin(player.bob)*.13*b;{const yr=clamp(wrapPi(yaw-(player.yaw0??yaw))/Math.max(dt,.002),-6,6);player.yaw0=yaw;player.yr=mix(player.yr??0,yr,1-Math.exp(-9*dt));const q=player.fly?smooth(hv,8,32):0;/* 轉向與側移時往內側傾斜 */player.bank=mix(player.bank??0,q*clamp(player.yr*.10-s*.13,-.42,.42),1-Math.exp(-(player.fly?4.5:7)*dt));}
 player.roll=mix(player.roll,cfg.reducedMotion?0:player.fly?player.bank*cfg.flyBank:-s*.012*Math.min(1,hv/12),1-Math.exp(-(player.fly?10:7)*dt));const hov=player.fly&&!cfg.reducedMotion?Math.sin(player.flyT*1.7)*.09*(1-smooth(v.length(),1,9))*smooth(player.flyT,.4,1.4):0;const sk=cfg.shake&&!cfg.reducedMotion?shA*.022*cfg.shakeAmt:0;
 camera.position.set(p.x+Math.cos(yaw)*bx,p.y+player.eye+by+hov-player.land,p.z-Math.sin(yaw)*bx);camera.rotation.set(clamp(pitch+shN(0)*sk,-1.55,1.55),yaw+shN(1)*sk,player.roll+Math.sin(player.bob)*.004*b+shN(2)*sk*.5+(player.hurtT>0?player.hurtT*.06:0),'YXZ');
 viewCam(dt);const zoom=active&&K('zoom');post.zoom=mix(post.zoom,zoom?1:0,1-Math.exp(-12*dt));fovKick=mix(fovKick,cfg.sprintFov&&!cfg.reducedMotion?(player.fly?14*smooth(v.length(),22,46):sprint?7*smooth(hv,11,16):0):0,1-Math.exp(-(player.fly?4:8)*dt));const fv=mix((cfg.fov+fovKick)*arm.fov,18,post.zoom);fitFov(fv);
 post.hurt=Math.max(player.hurtT*.8,gameMode==='survival'&&player.hp<6?(6-player.hp)*.05*(1+.3*Math.sin(performance.now()*.006)):0);
}
/** 飛行：推力＋線性與平方阻力。平飛只看水平方向；衝刺沿視線前進，俯衝加速、爬升減速；放開按鍵或反向時加大阻力，快速停穩 */
function flyMove(dt,f,s,u,boost){const v=player.vel,cp=boost?Math.cos(pitch):1,sy=Math.sin(yaw),cy=Math.cos(yaw);player.flyT=(player.flyT||0)+dt;let x=-sy*f*cp+cy*s,z=-cy*f*cp-sy*s,y=u+(boost?Math.sin(pitch)*f:0);const l=Math.hypot(x,y,z);if(l>1){x/=l;y/=l;z/=l;}player.idleT=l<.05?(player.idleT||0)+dt:0;
 const F=FLY,Vt=boost?F.boost:Math.abs(y)>.7?F.lift:F.cruise,ramp=.35+.65*smooth(player.flyT,0,.35),T=(Vt*(F.c1+F.c2*Vt)+(boost?-y*(y<0?F.dive:F.climb):0))*ramp,n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
 for(let i=0;i<n;i++){const sp=Math.hypot(v.x,v.y,v.z),d=sp>.01?(v.x*x+v.y*y+v.z*z)/sp:0,b=l<.05?F.brake:d<0?F.brake*(1-d):sp>Vt*1.05&&!boost?1:0,q=1/(1+(F.c1+F.c2*sp+b)*h);v.x=(v.x+x*T*h)*q;v.y=(v.y+y*T*h)*q;v.z=(v.z+z*T*h)*q;}
 if(l<.05&&v.lengthSq()<.02)v.set(0,0,0);}
const touching=id=>{const p=player.pos;for(const [a,b] of [[.7,0],[-.7,0],[0,.7],[0,-.7]])for(const y of [.5,4.5])if(getWorldBlock(Math.floor((p.x+a)/B),Math.floor((p.y+y)/B),Math.floor((p.z+b)/B))===id)return true;return false;};
function onLand(sp){if(sp>4)player.lv=(player.lv??0)+Math.min(16,sp*.42);if(sp>14){sfx('land');const u2=getWorldBlock(Math.floor(player.pos.x/B),Math.floor((player.pos.y-.2)/B),Math.floor(player.pos.z/B));if(sp>20)burstAt(player.pos.x,player.pos.y+.2,player.pos.z,u2===BLOCK.SNOW?P_SNOW:P_DUST,10,3,.8);}}
/** 身體中間或腳邊有梯子 */
function ladderAt(){const p=player.pos,x=Math.floor(p.x/B),z=Math.floor(p.z/B);return getWorldBlock(x,Math.floor((p.y+.4)/B),z)===BLOCK.LADDER||getWorldBlock(x,Math.floor((p.y+3.4)/B),z)===BLOCK.LADDER;}
function hunger(n){if(!diff()&&gameMode==='survival')return;if(gameMode!=='survival')return;const a=Math.ceil(player.food);player.food=Math.max(0,player.food-n);if(Math.ceil(player.food)!==a)hudDirty=true;}
function hurtPlayer(n,kx,kz,by){if(gameMode!=='survival'||player.dead||player.inv>0)return;n=guardHit(n,by);n=survGuard(n,by,kx,kz);if(n>0&&buffs.guard>0)n=Math.max(1,Math.round(n*.6));if(n>0&&player.armor>0&&!['溺水','飢餓'].includes(by)){const q=Math.min(player.armor,n*.6);player.armor-=q;n=Math.ceil(n-q);if(player.armor<.05){player.armor=0;notify('防彈背心已損壞');}}if(n<=0){player.inv=.4;return;}player.hp-=n;player.inv=.5;player.hurtT=1;shake=Math.min(1.2,shake+.5);player.vel.x+=kx*10;player.vel.z+=kz*10;if(kx||kz)player.vel.y=Math.max(player.vel.y,8);sfx('hurt');hudDirty=true;if(player.hp<=0){player.hp=0;player.dead=true;player.deadBy=by;if(screenName==='inventory')openScreen('');survDie();showDeath();}}
function resetPose(){Object.assign(player,{fly:false,ground:false,sneak:false,fallFrom:null,hurtT:0,roll:0,land:0,lv:0,kt:0,jumpBuf:0,coyote:0,moving:0,bank:0,flyT:0,idleT:0,yr:0,gl:0,lavaT:0,magT:0,cacT:0,regen:0,wetK:0,mud:0});player.vel.set(0,0,0);shake=shA=fovKick=0;post.zoom=post.hurt=0;mouse.l=mouse.r=false;mining=false;mineK=0;crack.visible=false;body.dead=0;clearArm();Object.assign(arm,{rx:0,ry:0,tx:0,ty:0,ads:0,fov:1,heat:0,hit:0,spin:0});hand.key='';hand.u=1;}
/** 防卡死：被落沙埋住、門關上、存檔位置被改掉時，把玩家推到最近的空位；座標壞掉就回重生點 */
function unstick(){const p=player.pos,v=player.vel;if(!Number.isFinite(p.x+p.y+p.z+v.x+v.y+v.z)||p.y<MIN_Y*B-4||p.y>4000){p.set(...(player.spawn??[B/2,getGround(B/2,B/2),B/2]));v.set(0,0,0);player.fallFrom=null;resetHistory();}
 if(!bodyAt(p.x,p.z,p.y))return;for(const r of [.12,.3,.6,1,1.5,2.1,3,4.2])for(let i=0;i<8;i++){const a=i*Math.PI/4,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;if(!bodyAt(x,z,p.y)){p.x=x;p.z=z;return;}}
 for(let i=1;i<60;i++){const y=(Math.floor(p.y/B+1e-4)+i)*B;if(!bodyAt(p.x,p.z,y)){if(i===1)player.land+=y-p.y;p.y=y;v.y=Math.max(0,v.y);player.fallFrom=null;return;}}}
function respawn(){for(const k in fx)fx[k]=0;player.ride=null;if(dim){player.dead=false;const s=player.spawn;goDim(0,s);}if(player.bed&&getBaseBlock(...player.bed)!==BLOCK.BED_F&&getBaseBlock(...player.bed)!==BLOCK.BED_H){player.bed=null;notify('床不見了，回到世界的起點');const k=findSpawn();player.spawn=k;}player.armor=0;buffs.speed=buffs.guard=0;player.dead=false;player.hp=20;player.food=20;player.air=10;resetPose();const s=player.spawn??[B/2,getGround(B/2,B/2),B/2];player.pos.set(...s);player.inv=2;hudDirty=true;updateChunks(true);resetHistory();}

/* ───── 準星選取：體素 DDA ───── */
function smallBox(id,x,y,z){if(isTorch(id)){const [mx,mz]=torchMounts.get(coordKey(x,y,z))??[0,0];return mx||mz?[.5-.36*mx-.2,.1,.5-.36*mz-.2,.5-.36*mx+.2,.95,.5-.36*mz+.2]:[.36,0,.36,.64,.85,.64];}if(isPlant(id))return id===BLOCK.VINE||id===BLOCK.REED?[.12,0,.12,.88,1,.88]:[.15,0,.15,.85,.78,.85];if(id===BLOCK.CAMPFIRE)return[.1,0,.1,.9,.6,.9];if(MODEL[id])return modelBounds(id,x,y,z);if(isDoor(id))return doorAxis(x,y,z)?[.4,0,0,.6,1,1]:[0,0,.4,1,1,.6];return null;}
const camDir=V3();
function pick(includeLiquid=false,max=REACH){
 lookDir(camDir);const o=aimO(),d=camDir,ox=o.x/B,oy=o.y/B,oz=o.z/B,M=max/B;let x=Math.floor(ox),y=Math.floor(oy),z=Math.floor(oz);const sx=Math.sign(d.x)||1,sy=Math.sign(d.y)||1,sz=Math.sign(d.z)||1,ix=Math.abs(1/(d.x||1e-9)),iy=Math.abs(1/(d.y||1e-9)),iz=Math.abs(1/(d.z||1e-9));let tx=(sx>0?x+1-ox:ox-x)*ix,ty=(sy>0?y+1-oy:oy-y)*iy,tz=(sz>0?z+1-oz:oz-z)*iz,t=0,n=[0,0,0];
 for(let i=0;i<64&&t<=M;i++){const id=getWorldBlock(x,y,z);if(id&&(includeLiquid||!T_LIQUID[id])){const sb=smallBox(id,x,y,z);if(!sb){if(i)return{x,y,z,n,id,t:t*B};}else{let a=0,b=M,nn=[0,1,0],ok=true;const O=[ox-x,oy-y,oz-z],D=[d.x,d.y,d.z];for(let k=0;k<3;k++){const inv=1/(D[k]||1e-9);let t0=(sb[k]-O[k])*inv,t1=(sb[k+3]-O[k])*inv;if(t0>t1)[t0,t1]=[t1,t0];if(t0>a){a=t0;nn=[0,0,0];nn[k]=-Math.sign(D[k]);}b=Math.min(b,t1);if(a>b){ok=false;break;}}if(ok)return{x,y,z,n:nn,id,t:a*B,box:sb};}}
  if(tx<ty&&tx<tz){x+=sx;t=tx;tx+=ix;n=[-sx,0,0];}else if(ty<tz){y+=sy;t=ty;ty+=iy;n=[0,-sy,0];}else{z+=sz;t=tz;tz+=iz;n=[0,0,-sz];}}
 return null;
}
/* 選取框與裂痕 */
const outlineMat=mat({transparent:true,depthWrite:false,blending:THREE.NormalBlending,uniforms:{gDep:G.gDep},vs:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fs:COMMON+`uniform sampler2D gDep;void main(){float d=texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r;if(linZ(gl_FragCoord.z)>linZ(d)+.06)discard;gl_FragColor=vec4(vec3(.02),.62);}`});
const edgeGeo=(()=>{const p=[],w=.007;const bx=(a,b)=>{const g=new THREE.BoxGeometry(...a);g.translate(...b);p.push(g.toNonIndexed().attributes.position.array);};for(const a of [-.5,.5])for(const b of [-.5,.5]){bx([1+w,w,w],[0,a,b]);bx([w,1+w,w],[a,0,b]);bx([w,w,1+w],[a,b,0]);}const n=p.reduce((s,q)=>s+q.length,0),f=new Float32Array(n);let o=0;for(const q of p){f.set(q,o);o+=q.length;}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(f,3));return g;})();
const outline=new THREE.Mesh(edgeGeo,outlineMat);outline.renderOrder=8;outline.visible=false;outline.frustumCulled=false;transparentScene.add(outline);
const CRACK_FS=COMMON+`uniform sampler2D gDep;uniform float uK;varying vec3 vP,vN;void main(){float d=texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r;if(linZ(gl_FragCoord.z)>linZ(d)+.08)discard;vec2 p=abs(vN.y)>.5?vP.xz:abs(vN.x)>.5?vP.zy:vP.xy;vec2 q=p*5.;vec2 c=floor(q);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=c+vec2(x,y);vec2 o=g+vec2(hash12(g+3.),hash12(g+7.))*.9;float l=length(q-o);if(l<a){b=a;a=l;}else if(l<b)b=l;}float e=1.-smoothstep(0.,.09,b-a);float r=length(p-.5)+vnoise(p*6.)*.25;float m=e*smoothstep(uK*1.05,uK*1.05-.15,r);if(m<.05)discard;gl_FragColor=vec4(vec3(.02,.016,.012),m*.6);}`;
const crackMat=mat({transparent:true,depthWrite:false,blending:THREE.NormalBlending,uniforms:{gDep:G.gDep,uK:u(0)},vs:'varying vec3 vP,vN;void main(){vP=position+.5;vN=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fs:CRACK_FS});
const crack=new THREE.Mesh(new THREE.BoxGeometry(1.004,1.004,1.004),crackMat);crack.renderOrder=7;crack.visible=false;transparentScene.add(crack);
function updateOutline(h){outline.visible=!!h&&!player.dead;if(!h)return;const b=h.box??[0,0,0,1,1,1];outline.position.set((h.x+(b[0]+b[3])/2)*B,(h.y+(b[1]+b[4])/2)*B,(h.z+(b[2]+b[5])/2)*B);outline.scale.set((b[3]-b[0])*B*1.004,(b[4]-b[1])*B*1.004,(b[5]-b[2])*B*1.004);}
/* ───── 第一人稱手持物 ───── */
const hand={mesh:null,id:-1,tool:null,swing:0,u:1,s:0,s2:0,qd:false,eq:0,arm:null};
/* 手持物的手：hold＝掌心朝上托住方塊，grip＝握拳抓住握柄，左手用鏡像 */
const holdGeo={};
function holdHand(kind,left){let g=holdGeo[kind];if(!g){const w=new WG(),L={m:WM.LEATHER,c:0x8a8078,b:.012};
  if(kind==='grip')gloveAt(w,0,0,0,0);
  else{w.S=.085;w.box(-.10,.10,-.052,0,.20,{...L,b:.02});
   for(let i=0;i<4;i++){const x=-.075+i*.05,l=[.0,.018,.022,.008][i];w.strip([[.085,-.028],[.155+l,-.026],[.188+l,.0],[.192+l,.065+l]],t=>.046-t*.010,.045,{...L,x});}
   w.strip([[-.04,-.03],[.0,-.01],[.03,.05],[.035,.105]],t=>.056-t*.014,.05,{...L,x:.135});
   w.strip([[-.08,-.03],[-.15,-.045]],.105,.15,{m:WM.LEATHER,c:0x6a625c,b:.02});
   w.S=.2;w.strip([[-.13,-.045],[-.40,-.13],[-.72,-.25]],t=>.11+t*.05,.135,{m:WM.CLOTH,c:0xb8b4a8,b:.03});}
  g=holdGeo[kind]=litHand(w.build());}
 const m=new THREE.Mesh(g,armHand);m.frustumCulled=false;if(left)m.scale.x=-1;return m;}
function buildHand(){
 const raw=slots[selected],im=isItemM(raw)&&(gameMode!=='survival'||inventory[raw]>0),id=isGear(raw)?BLOCK.CHEST:raw,tool=null,k=raw+'|'+gameMode+'|'+(inventory[raw]>0);if(hand.key===k)return;hand.key=k;hand.eq=1;if(hand.mesh){handScene.remove(hand.mesh);hand.mesh.geometry?.dispose();}
 const G2=new Geo(256),empty=gameMode==='survival'&&!(inventory[id]>0);const map={get:()=>0};
 if(im){const lg=!!TOOLI[raw]||LONG_ITEM(ITEM_KEY(raw)),g=armsMesh(ITEM_KEY(raw),armHand),o=new THREE.Group();g.scale.setScalar(lg?1.15:.95);if(lg)g.rotation.set(1.0,.25,.0);else g.rotation.set(.1,.9,0);o.add(g);const h=holdHand('grip');h.position.set(lg?0:.02,lg?-.19:-.16,lg?.06:.05);h.scale.setScalar(1.1);o.add(h);hand.mesh=o;}
 else if(empty){hand.mesh=holdHand('grip');hand.mesh.geometry=hand.mesh.geometry.clone();hand.mesh.scale.setScalar(1.55);}
 else{const fl=isPlant(id);if(fl)appendCross(G2,0,0,0,id,0,0,WHITE_TINT,1);else if(isTorch(id)){for(const f of faceDefs){appendFace(G2,0,0,0,id,f,0,0,map,[.43,.02,.43,.57,.62,.57],WHITE_TINT,1);appendFace(G2,0,0,0,id===BLOCK.TORCH?TORCH_FLAME:SOUL_FLAME,f,0,0,map,[.39,.61,.39,.61,.83,.61],WHITE_TINT,1,F_FLAME|F_HAND);}}else{const vis=id===BLOCK.WATER?BLOCK.ICE:id===BLOCK.COOKED_BERRY?BLOCK.BERRY:id,t=TINTED[vis]?blendedTint(Math.floor(player.pos.x/B),Math.floor(player.pos.z/B)):GLASS_ST[vis]?GLASS_TC[vis]:BTINT[vis]??WHITE_TINT;if(MODEL[id])appendModel(G2,0,0,0,id,0,0,map.get,1,F_HAND);else if(id===BLOCK.SHOJI_DOOR)for(const f of faceDefs)appendFace(G2,0,0,0,id,f,0,0,map,[0,0,.44,1,1,.56],t,1);else for(const f of faceDefs)appendFace(G2,0,0,0,vis,f,0,0,map,[0,0,0,1,1,1],t,1);}for(let i=0;i<G2.n;i++)isGlass(id)?G2.t[i*4+2]=GLASS_ST[id]:G2.t[i*4+2]|=F_HAND;const g=G2.build();g.translate(-B/2,-B/2,-B/2);const stick=fl||isTorch(id);g.scale(.078,.078,.078);if(stick)g.scale(1.25,1.25,1.25);hand.mesh=new THREE.Mesh(g,isGlass(id)?glassHand:blockMat);if(isGlass(id))hand.mesh.layers.set(LAYER_GLASS);const h=holdHand(stick?'grip':'hold',!!tool);if(stick){h.position.set(0,-.135,0);h.rotation.y=tool?.55:-.55;}else{h.position.set(tool?-.02:.02,-.158,.03);h.rotation.y=tool?-1.0:1.0;}hand.mesh.add(h);}
 hand.mesh.frustumCulled=false;handScene.add(hand.mesh);heldLight.power=id===BLOCK.TORCH&&!empty?26:id===BLOCK.LAMP&&!empty?30:id===BLOCK.SOUL_TORCH&&!empty?18:luminousBlocks.has(id)&&!empty?26:0;heldLight.color.setHex(id===BLOCK.SOUL_TORCH?0x60cfff:id===BLOCK.SEA_LANTERN?0x9be6ed:0xffb060);
 if(hand.toolMesh){handScene.remove(hand.toolMesh);hand.toolMesh.geometry.dispose();hand.toolMesh=null;}
 if(tool){const c=tool.color;hand.toolMesh=new THREE.Mesh(boxGeo([[-.035,-.6,-.035,.035,.42,.035,0x7a5a34],...(tool.kind==='pick'?[[-.3,.36,-.045,.3,.46,.045,c,0,90],[-.38,.28,-.04,-.26,.4,.04,c,0,90],[.26,.28,-.04,.38,.4,.04,c,0,90]]:tool.kind==='sword'?[[-.05,.42,-.02,.05,1.15,.02,c,0,60],[-.17,.36,-.05,.17,.43,.05,0x5a4326]]:[[-.03,.2,-.045,.26,.5,.045,c,0,90],[.2,.14,-.03,.3,.56,.03,c,0,90]])],F_HAND),blockMat);hand.toolMesh.frustumCulled=false;handScene.add(hand.toolMesh);const h=holdHand('grip');h.position.set(0,-.20,.01);h.scale.setScalar(1.15);hand.toolMesh.add(h);}
}
/** 轉視角的慣性：以速度（每秒）計算，不受幀率與滑鼠回報次數影響 */
function handLag(dt){const L=hand.lag??=[0,0],e=1-Math.exp(-11*dt),k=3.3/60/Math.max(dt,.002);L[0]+=(clamp((hand.dx||0)*k,-150,150)-L[0])*e;L[1]+=(clamp((hand.dy||0)*k,-150,150)-L[1])*e;hand.dx=hand.dy=0;}
function stepHand(dt){
 if(stepArm(dt)){handScene.visible=!player.dead&&!photo&&gameStarted&&!body.view;return;}
 buildHand();if(hand.swing>0){if(hand.u<1)hand.qd=hand.u>.45;else hand.u=0;hand.swing=0;}if(hand.u<1)hand.u+=dt*(mining?3.4:3.6);if(hand.u>=1){if(mining||hand.qd)hand.u-=1;else hand.u=1;hand.qd=false;}/* 出手快、收手慢；sin² 使接點的位置與速度都連續 */{const f=k=>Math.sin(Math.PI*Math.pow(clamp(hand.u,0,1),k))**2;hand.s=f(.8);hand.s2=f(.66);}hand.eq=mix(hand.eq,0,1-Math.exp(-11*dt));const vis=!player.dead&&!photo&&gameStarted&&!body.view;handScene.visible=vis;
 const s=hand.s,s2=hand.s2,b=cfg.reducedMotion?0:cfg.bob*player.moving,sw=Math.sin(player.bob)*.035*b,sh=-(.5+.5*Math.cos(player.bob*2))*.035*b,asp=clamp(camera.aspect,.6,1.9);handLag(dt);
 const put=(m,x,y,z,rx,ry,rz)=>{m.position.set(x,y,z).applyQuaternion(camera.quaternion).add(camera.position);m.quaternion.copy(camera.quaternion).multiply(_q.setFromEuler(_e.set(rx,ry,rz)));};const lx=clamp(hand.lag[0]*.0012,-.06,.06),ly=clamp(hand.lag[1]*.0012,-.06,.06),k=Math.min(1,Math.tan(camera.fov*Math.PI/360)/.7536);handFit();
 const empty=gameMode==='survival'&&!(inventory[slots[selected]]>0);const X=.32*asp*k;
 if(hand.toolMesh){put(hand.toolMesh,X-.04-s2*.16+sw-lx,-.36*k-s*.08+sh-hand.eq*.5+ly,-.92+s*-.12,-.25-s2*1.25,-.25,.12-s*.3);if(hand.mesh)put(hand.mesh,-X+sw,-.40*k+sh-hand.eq*.5,-1,.1,-.72,0);if(empty)hand.mesh.visible=false;else hand.mesh.visible=true;}
 else{hand.mesh.visible=true;put(hand.mesh,X-s2*.22+sw-lx,-(empty?.36:.34)*k-s*.1+sh-hand.eq*.55+ly,-(empty?.72:.95)-s*.22,-s2*.55+(empty?.35:0),(empty?.2:.72)+s*.4,-s*.25);}
}
