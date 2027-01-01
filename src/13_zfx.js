/* ───── 天氣：種類 × 強度，並影響地面、生物、玩家與火焰 ───── */
const LV={cloudy:['薄雲','一般','厚雲','烏雲密布'],rain:['毛毛雨','一般','大雨','暴雨'],storm:['遠雷','一般','強雷雨','狂風暴雨'],snow:['小雪','一般','大雪','暴風雪'],hail:['小冰雹','一般','大冰雹','雹暴'],sand:['揚塵','一般','沙塵暴','強沙塵暴'],fog:['薄霧','一般','濃霧','極濃霧']},LVK=[.32,.62,.86,1.15];
Object.assign(weather,{level:1,cover:0,dust:0,bow:0,ptype:'rain',wind:0});
let wxLevelAuto=true,wxOx=0,wxOz=0,hitT=0,thunder=6;
function setWeather(k,lv){weather.target=k;if(lv!==undefined)weather.level=lv;else if(wxLevelAuto)weather.level=[0,1,1,1,2,2,3][Math.random()*7|0];wxHold=100+Math.random()*200;}
/** 某點往上是否露天 */
function skyOpen(x,y,z,n=26){const X=Math.floor(x/B),Z=Math.floor(z/B),Y=Math.floor(y/B);for(let i=0;i<n;i++)if(T_OPAQUE[getWorldBlock(X,Y+i,Z)])return false;return true;}
function stepWeather(dt,active){
 stepUnder(dt);
 const x=Math.floor(player.pos.x/B),z=Math.floor(player.pos.z/B),b=BIOMES[biomeCode(x,z)],K=v=>1-Math.exp(-dt*v),W=weather;
 if(active){dayClock+=dt*86400/(cfg.dayLength*60)*timeScale;if(dayClock>=86400){dayClock-=86400;day++;if(gameMode==='survival')goal('night');}wxHold-=dt;if(wxHold<=0&&wxAuto){const r=Math.random();setWeather(r<.42?'clear':r<.62?'cloudy':b.hot?(r<.86?'sand':'clear'):r<.80?(b.cold?'snow':'rain'):r<.89?'storm':r<.93?'hail':'fog');}}
 const w=WX[W.target],L=LVK[W.level],auto=wxAuto,dry=dim||auto&&b.hot&&w.r>0&&W.target!=='sand';W.ptype=w.r?(w.p??'rain'):W.ptype;if(w.r&&b.cold&&W.ptype==='rain')W.ptype='snow';
 const prec=dry?0:w.r?Math.min(1,L*(W.target==='storm'?1.05:.9)):0,snow=W.ptype==='snow',rainy=W.ptype==='rain'||W.ptype==='hail',fogT=W.target==='fog'?[6,15,34,85][W.level]:W.target==='sand'?[4,10,22,46][W.level]:snow&&prec?1+[1,3,9,26][W.level]:1+prec*[1,2,4.5,10][W.level];
 W.cloud=mix(W.cloud,dry?Math.min(w.c,.6):w.r?Math.max(w.c,.8+L*.17):W.target==='cloudy'?[.52,.66,.8,.95][W.level]:w.c,K(.22));const pr=W.rain;W.rain=mix(W.rain,prec,K(.45));
 W.wet=mix(W.wet,rainy?Math.min(1,prec*1.25+(prec?.15:0)):0,K(prec?.14*(1+L):b.hot?.06:.022));W.cover=cfg.snowCover?clamp(W.cover+dt*(snow&&prec?.012+L*.028:-(b.cold?.001:rainy&&prec?.05:.010)),0,snow&&prec?Math.max(W.cover,.45+L*.5):1):0;
 W.dust=mix(W.dust,W.target==='sand'?Math.min(1,.35+L*.6):0,K(.5));W.ash=mix(W.ash,b.ash&&!dim?1:0,K(.5));W.mist=mix(W.mist,Math.max(b.mist?.8:0,W.target==='fog'?.4+L*.6:0),K(.3));W.fog=mix(W.fog,(fogT>3?Math.max(1,b.fog):b.fog)*fogT,K(.35));
 W.wind=mix(W.wind,(W.target==='storm'?1.2:W.target==='sand'?2.2:snow?1.5:.7)*(w.r?L:0),K(.5));
 /* 雨停後的彩虹 */
 if(cfg.rainbow&&pr>.12&&W.rain<=.12&&rainy&&U.uDay.value>.4)W.bow=1;W.bow=Math.max(0,W.bow-dt/100);U.uRainbow.value=mix(U.uRainbow.value,cfg.rainbow&&W.bow>0?Math.min(1,W.bow*4):0,K(.6));
 U.uRainK.value=rainy?W.rain:0;U.uCloud.value=Math.min(1,W.cloud);U.uWet.value=W.wet;U.uAsh.value=W.ash;U.uMist.value=W.mist;U.uBiomeFog.value=W.fog;{/* 人在地底時天空照不進來：霧變淡，視線盡頭是黑暗而不是天空色 */const p=camera.position,h=column(Math.floor(p.x/B),Math.floor(p.z/B)).h,t=dim?1:clamp((Math.min(h,SEA)-p.y/B-7)/14,0,1);U.uCave.value+=(t-U.uCave.value)*(Math.abs(t-U.uCave.value)>.9?1:Math.min(1,dt*2.5));}U.uSnowC.value=W.cover;U.uDust.value=W.dust;
 const an=performance.now()*.00003;U.uWind.value.set(Math.cos(an),Math.sin(an*1.3)).normalize();U.uGust.value=mix(U.uGust.value,.7+W.wind*1.3*(.75+.25*Math.sin(performance.now()*.0011))+.5*(Math.sin(performance.now()*.0004)+1)*.5,K(.8));
 wxOx+=U.uWind.value.x*U.uGust.value*dt*6;wxOz+=U.uWind.value.y*U.uGust.value*dt*6;for(const m of [wxMat,ambMat])m.uniforms.uWxO.value.set(wxOx,wxOz);
 W.flash=Math.max(0,W.flash-dt*5);
 if(W.target==='storm'&&W.rain>.2){thunder-=dt;if(thunder<0&&active){thunder=[14,8,4,1.6][W.level]*(.5+Math.random());strikeBolt();}}
 U.uFlash.value=W.flash*W.flash*(.6+.4*Math.sin(W.flash*40));
 const t=blendedTint(x,z);U.uTintHere.value.set(t[0]/128,t[1]/128,t[2]/128);
 const kd=W.ash>.3?2:W.target==='sand'||W.dust>.25?5:W.ptype==='snow'?1:W.ptype==='hail'?6:0,amt=W.ash>.3?.25:kd===5?W.dust*.8:W.rain*(kd===6?.45:1);wxMat.uniforms.uKind.value=kd;wxMat.uniforms.uAmt.value=Math.min(1,amt*Math.min(1.3,cfg.particles*cfg.rainAmt));wxMat.uniforms.uLv.value=L;wxMesh.visible=amt>.02&&!U.uSub.value;
 const night=U.uDay.value<.35,ff=UND.cur?UND.cur==='u_glow'||UND.cur==='u_lush':night&&!b.cold&&!b.hot&&W.rain<.2&&!!b.tree;ambMat.uniforms.uKind.value=ff?3:4;ambMat.uniforms.uAmt.value=ff?(UND.cur?.34:.16)*cfg.particles:(UND.cur?.2:.55)*Math.min(1,cfg.particles)*(1-Math.min(1,W.rain));ambMesh.visible=cfg.particles>.3&&!U.uSub.value;
 birdMat.uniforms.uBird.value.set(Math.floor(player.pos.x/220+.5)*220,Math.max(70,player.pos.y+46),Math.floor(player.pos.z/220+.5)*220,U.uDay.value>.4&&W.rain<.4&&W.dust<.2&&!b.ash?1:0);birdMat.uniforms.uFly.value=!night&&b.flower&&W.rain<.2?1:0;birdMesh.visible=cfg.particles>.3;
 if(gameStarted&&dt)weatherTouch(dt,active,kd,L);
}
/** 天氣對世界的作用：地面濺水、冰雹彈跳、風壓、雨水熄火、玩家與生物淋濕 */
function weatherTouch(dt,active,kd,L){
 const p=player.pos,W=weather,open=skyOpen(p.x,p.y+5,p.z),wet=W.rain>.05&&(kd===0||kd===6);
 if(W.rain>.05&&(kd===0||kd===6)){hitT+=dt*(kd?26:60)*W.rain*Math.min(1.5,cfg.particles*cfg.rainAmt);while(hitT>1){hitT--;const a=Math.random()*6.283,r=3+Math.sqrt(Math.random())*26,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r;let Y=Math.floor(p.y/B)+7,X=Math.floor(x/B),Z=Math.floor(z/B),id=0;if(getWorldBlock(X,Y,Z))continue;for(let i=0;i<16;i++,Y--){id=getWorldBlock(X,Y,Z);if(id&&(!passable(id)||id===BLOCK.WATER||isFoliage(id)))break;}if(!id)continue;
   if(id===BLOCK.WATER){const y=waterAtPoint(x,Y*B+.2,z);ripple(x,z,.5,kd?.28:.10,(Y+.9)*B);if(Math.random()<.3)emit(x,(Y+.95)*B,z,0,2.4,0,P_SPLASH,.5);}
   else if(kd){const y=(Y+1)*B+.1;emit(x,y,z,rs()*3,5+Math.random()*4,rs()*3,P_SNOW,.8);if(Math.random()<.12)sfx('dig',null,id);}else{ripple(x,z,.5,.10,(Y+1)*B,1);for(let k=0;k<2;k++)emit(x,(Y+1)*B+.06,z,rs()*1.6,1.6+Math.random()*1.8,rs()*1.6,P_SPLASH,.45);}}}
 if(kd===6&&open&&active&&L>.8&&gameMode==='survival'&&(W.hurt=(W.hurt??3)-dt)<0){W.hurt=3.5;hurtPlayer(1,0,0,'冰雹');}
 /* 強風推動 */
 if(cfg.windForce&&open&&active&&!player.fly&&W.wind>1){const f=(W.wind-1)*(player.ground?3.4:7)*dt;player.vel.x+=U.uWind.value.x*f;player.vel.z+=U.uWind.value.y*f;}
 const inW=player.water;player.wetK=clamp((player.wetK??0)+dt*(inW?4:wet&&open?W.rain*.35:-(BIOMES[biomeCode(Math.floor(p.x/B),Math.floor(p.z/B))].hot?.10:.035)),0,1);U.uHandWet.value=player.wetK;
 if(player.wetK>.35&&!inW&&!wet){if((player.drip=(player.drip??0)-dt)<0){player.drip=.16+.6*(1-player.wetK);emit(p.x+rs()*.7,p.y+2+Math.random()*2.4,p.z+rs()*.7,0,-1,0,P_SPLASH,.6);if(player.ground&&Math.hypot(player.vel.x,player.vel.z)>2)soak(p.x,p.y,p.z,1,player.wetK*.7);}}
 for(const m of mobs)stepObjWet(m,dt,wet);for(const v of villagers.values())stepObjWet(v,dt,wet);
}
function stepObjWet(m,dt,rain){const u=m.root.userData;if((frameNo+(m.wi??=Math.random()*8|0))%8===0){m.wo=rain&&skyOpen(m.x,m.y+4,m.z,16);m.wa=waterAtPoint(m.x,m.y+1,m.z)!==null;}const s=soakCpu(m.x,m.y+1.5,m.z);u.wet=clamp((u.wet??0)+dt*(m.wa?3:s>.2?s*3:m.wo?weather.rain*.4:-.04),0,1);if(m.wa&&Math.hypot(m.vx??0,m.vz??0)>1&&Math.random()<dt*14)ripple(m.x,m.z,1,-.16,m.y+2.6);u.foot=m.y;u.mud=clamp((u.mud??0)+dt*(m.wa?-.8:weather.wet>.3&&Math.hypot(m.vx??0,m.vz??0)>.8&&MUDDY[getWorldBlock(Math.floor(m.x/B),Math.floor((m.y-.3)/B),Math.floor(m.z/B))]?.06:-.004),0,.75);if(u.wet>.4&&!m.wa&&!m.wo&&Math.random()<dt*3)emit(m.x+rs()*.8,m.y+1.4,m.z+rs()*.8,0,-1,0,P_SPLASH,.5);}
/* ───── 潑濺：任何被水碰到的表面都會變濕，再慢慢乾 ───── */
const soaks=[];
function soak(x,y,z,R,a=1){R=Math.max(1,Math.round(R));for(const s of soaks)if(Math.abs(s.x-x)+Math.abs(s.y-y)+Math.abs(s.z-z)<Math.max(1.2,s.R*.5)&&s.R>=R*.6){s.a=Math.min(1,Math.max(s.a,a));s.R=Math.min(14,Math.max(s.R,R));return;}soaks.push({x,y,z,R,a});if(soaks.length>48)soaks.shift();}
function soakCpu(x,y,z){let m=0;for(const s of soaks){const l=Math.hypot(x-s.x,y-s.y,z-s.z)/s.R;if(l<1)m=Math.max(m,s.a*Math.min(1,(1-l)*2.4));}return m;}
function stepSoaks(dt){for(let i=soaks.length-1;i>=0;i--)if((soaks[i].a-=dt*.022)<.02)soaks.splice(i,1);const p=player.pos,l=soaks.map(s=>[s.a*s.R/(12+Math.hypot(s.x-p.x,s.y-p.y,s.z-p.z)),s]).sort((a,b)=>b[0]-a[0]),n=Math.min(12,l.length);for(let i=0;i<n;i++){const s=l[i][1];U.uSoak.value[i].set(s.x,s.y,s.z,s.R+Math.min(1,s.a)*.98);}U.uSoakN.value=n;}
/* 每個物件自己的濕度：生物、村民、人物、掉落的武器 */
function wetHook(m,mat,root){if(m.geometry.userData.cut?.[1])m.layers.enable(LAYER_CUT);m.onAfterRender=cutDone;m.onBeforeRender=(_r,_s,_c,g,mt)=>{if(g.userData.cut)cutRange(_r,_s,_c,g,mt);const w=root.userData.wet??0,q=mat.uniforms.uObjWet;const k=root.userData.mud??0,f=root.userData.foot??-999,z=mat.uniforms.uMudO.value;if(q.value!==w||z.x!==k||z.y!==f){q.value=w;z.set(k,f);mat.uniformsNeedUpdate=true;}};}
/* ───── 閃電：分岔電弧、照亮地景、起火、延遲雷聲 ───── */
const BO_N=900,boGeo=new THREE.BufferGeometry(),boP=new Float32Array(BO_N*3),boU=new Float32Array(BO_N*2);boGeo.setAttribute('position',new THREE.BufferAttribute(boP,3).setUsage(THREE.DynamicDrawUsage));boGeo.setAttribute('aU',new THREE.BufferAttribute(boU,2).setUsage(THREE.DynamicDrawUsage));
const boMat=mat({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,uniforms:{...fxU(),uA:u(0)},vs:`attribute vec2 aU;varying vec2 vU;void main(){vU=aU;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,fs:COMMON+FXD+`uniform float uA;varying vec2 vU;void main(){float d=texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r;if(linZ(gl_FragCoord.z)>linZ(d)+1.)discard;float x=abs(vU.x);float a=(smoothstep(.22,.06,x)*26.+exp(-x*x*7.)*1.6*(1.-x))*vU.y*uA;gl_FragColor=vec4(vec3(.62,.74,1.)*a,1.);}`}),boMesh=new THREE.Mesh(boGeo,boMat);boMesh.frustumCulled=false;boMesh.visible=false;boMesh.renderOrder=12;transparentScene.add(boMesh);
let boltT=9;const _boltC=new THREE.Color(.62,.74,1);
function strikeBolt(at){
 if(!cfg.lightning){if(!cfg.reducedMotion)weather.flash=1;setTimeout(()=>sfx('thunder'),600);return;}
 const p=player.pos;let x,z;if(at){x=at.x;z=at.z;}else{const a=Math.random()*6.283,r=(weather.level>1?42:80)+Math.random()*130;x=p.x+Math.cos(a)*r;z=p.z+Math.sin(a)*r;
  /* 電弧偏好高處 */let by=-1e9,bx=x,bz=z;for(let i=0;i<7;i++){const X=x+rs()*22,Z=z+rs()*22,y=topAt(X,Z);if(y>by){by=y;bx=X;bz=Z;}}x=bx;z=bz;}
 const y=topAt(x,z);let n=0;const seg=(a,b,w,k)=>{if(n>BO_N-6)return;_o.subVectors(b,a);_v.subVectors(camera.position,a);_v.cross(_o).normalize().multiplyScalar(w);const q=[[a,1],[a,-1],[b,1],[b,1],[a,-1],[b,-1]];for(const [c,s] of q){boP[n*3]=c.x+_v.x*s;boP[n*3+1]=c.y+_v.y*s;boP[n*3+2]=c.z+_v.z*s;boU[n*2]=s;boU[n*2+1]=k;n++;}};
 const arc=(a,b,w,k,d)=>{const N=d?9:26,P=[];for(let i=0;i<=N;i++){const t=i/N,j=Math.sin(t*Math.PI)*(d?5:13)+1.5,q=V3().lerpVectors(a,b,t);if(i&&i<N){q.x+=rs()*j*.55;q.y+=rs()*2.5;q.z+=rs()*j*.55;}P.push(q);}for(let i=0;i<N;i++){seg(P[i],P[i+1],w*(1-(d?.6:.15)*i/N),k);if(!d&&i>3&&i<N-3&&Math.random()<.32){const e=P[i].clone().add(V3(rs()*42,-18-Math.random()*36,rs()*42));arc(P[i],e,w*.5,k*.5,1);}}};
 arc(V3(x+rs()*46,Math.max(y+170,300),z+rs()*46),V3(x,y,z),1.15,1,0);boP.fill(0,n*3);boGeo.setDrawRange(0,n);boGeo.attributes.position.needsUpdate=boGeo.attributes.aU.needsUpdate=true;boltT=0;
 const d=Math.hypot(x-p.x,z-p.z);if(!cfg.reducedMotion)weather.flash=Math.max(weather.flash,.75);blasts.push({x,y:y+6,z,t:.42,k:9,r:230,c:_boltC});setTimeout(()=>{sfx('thunder');if(d<70){asfx('blast',{x,y,z});shake=Math.min(1.2,shake+.5*(1-d/80));}},90+d*7);
 const X=Math.floor(x/B),Y=Math.floor((y-.2)/B),Z=Math.floor(z/B),id=getWorldBlock(X,Y,Z);burstAt(x,y,z,P_SPARK,70,30,1);burstAt(x,y,z,P_EMBER,30,14,1);addDecal([(X+.5)*B,(Y+1)*B,(Z+.5)*B],[0,1,0],[X,Y,Z],1,B*.9);
 if(id===BLOCK.WATER){for(let i=0;i<4;i++)ripple(x+rs()*2,z+rs()*2,2.4,.9,y);burstAt(x,y,z,P_STEAM,30,8,2);}
 else if(cfg.boltDamage){if(id===BLOCK.TNT)ignite(X,Y,Z,.2);else{const h=[];for(let a=-1;a<=1;a++)for(let b=-1;b<=0;b++)for(let c=-1;c<=1;c++){const q=getWorldBlock(X+a,Y+b,Z+c);if(!q||T_LIQUID[q])continue;if(BURNS(q))addFire(X+a,Y+b,Z+c);else if(Math.random()<.3-.1*Math.abs(a)-.1*Math.abs(c)&&hardness(q)<6){demolish(X+a,Y+b,Z+c,q,10,1.8,0);h.push([X+a,Y+b,Z+c]);}}if(h.length)settle(h,300);}}
 for(const m of mobs){const e=Math.hypot(m.x-x,m.y-y,m.z-z);if(e<9){m.burn=3;hurtMob(m,14*(1-e/10),0,0);}}if(Math.hypot(p.x-x,p.y-y,p.z-z)<9)hurtPlayer(8,0,0,'閃電');
}
function topAt(x,z){const X=Math.floor(x/B),Z=Math.floor(z/B);for(let y=Math.min(MAX_Y,heightBlock(X,Z)+22);y>MIN_Y;y--){const id=getWorldBlock(X,y,Z);if(id&&(!passable(id)||id===BLOCK.WATER))return(y+1)*B;}return heightBlock(X,Z)*B;}
/* ───── 粒子流體：雙密度鬆弛 SPH（Clavet 2005），與方塊、玩家碰撞 ───── */
const FL_MAX=1500,FH=1.15,fl={n:0,x:new Float32Array(FL_MAX*3),o:new Float32Array(FL_MAX*3),v:new Float32Array(FL_MAX*3),l:new Float32Array(FL_MAX),T:0,soakT:0},flHash=new Map(),flNb=new Int32Array(64),flQ=new Float32Array(64);
function pour(x,y,z,n,sp=6,up=4,sz=1.2,dir){const cap=Math.min(FL_MAX,cfg.fluid);n=Math.round(n*cap/900);for(let i=0;i<n&&fl.n<cap;i++){const k=fl.n++,a=k*3;fl.x[a]=x+rs()*sz;fl.x[a+1]=y+rs()*sz;fl.x[a+2]=z+rs()*sz;if(solidPt(fl.x[a],fl.x[a+1],fl.x[a+2]))fl.x[a+1]=y;fl.v[a]=rs()*sp+(dir?.x??0);fl.v[a+1]=up*(.4+Math.random())+(dir?.y??0);fl.v[a+2]=rs()*sp+(dir?.z??0);fl.l[k]=5+Math.random()*4;}}
const flKey=(a,b,c)=>(a*73856093^b*19349663^c*83492791)|0;
function stepFluid(dt){
 if(!fl.n)return;dt=Math.min(dt,1/40);const {x,o,v,l}=fl,N=fl.n,ih=1/FH;flHash.clear();
 for(let i=0;i<N;i++){const a=i*3;v[a+1]-=34*dt;for(let k=0;k<3;k++){o[a+k]=x[a+k];x[a+k]+=v[a+k]*dt;}const h=flKey(Math.floor(x[a]*ih),Math.floor(x[a+1]*ih),Math.floor(x[a+2]*ih));let c=flHash.get(h);if(!c)flHash.set(h,c=[]);c.push(i);}
 const R0=3.2,KS=26,KN=52;
 for(let i=0;i<N;i++){const a=i*3,cx=Math.floor(x[a]*ih),cy=Math.floor(x[a+1]*ih),cz=Math.floor(x[a+2]*ih);let m=0,r=0,rn=0;
  for(let p=-1;p<=1&&m<40;p++)for(let q=-1;q<=1&&m<40;q++)for(let s=-1;s<=1&&m<40;s++){const c=flHash.get(flKey(cx+p,cy+q,cz+s));if(c)for(const j of c){if(j===i||m>=40)continue;const b=j*3,dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2],d2=dx*dx+dy*dy+dz*dz;if(d2>=FH*FH)continue;const w=1-Math.sqrt(d2)*ih;flNb[m]=j;flQ[m++]=w;r+=w*w;rn+=w*w*w;}}
  const P=KS*(r-R0),Pn=KN*rn;let sx=0,sy=0,sz=0;for(let k=0;k<m;k++){const j=flNb[k],b=j*3,w=flQ[k];let dx=x[b]-x[a],dy=x[b+1]-x[a+1],dz=x[b+2]-x[a+2];const L=Math.hypot(dx,dy,dz)||1e-4;const D=clamp(dt*dt*(P*w+Pn*w*w)/L,-.05/L,.16/L)*.5;dx*=D;dy*=D;dz*=D;x[b]+=dx;x[b+1]+=dy;x[b+2]+=dz;sx-=dx;sy-=dy;sz-=dz;/* 黏滯：拉近相對速度 */const vs=.06*w;for(let q=0;q<3;q++){const e=(v[b+q]-v[a+q])*vs*dt*8;x[a+q]+=e*dt;x[b+q]-=e*dt;}}x[a]+=sx;x[a+1]+=sy;x[a+2]+=sz;}
 fl.soakT-=dt;const sk=fl.soakT<0;if(sk)fl.soakT=.12;const px=player.pos.x,py=player.pos.y,pz=player.pos.z;
 for(let i=0;i<N;i++){const a=i*3;l[i]-=dt;
  for(let k=0;k<3;k++)if(solidPt(k===0?x[a]:o[a],k===1?x[a+1]:k>1?x[a+1]:o[a+1],k===2?x[a+2]:o[a+2])){if(sk&&i%23===0)soak(x[a],x[a+1],x[a+2],2,1);if(k===1&&x[a+1]<o[a+1]){const f=(Math.floor(x[a+1]/B)+1)*B+.02;x[a+1]=Math.min(f,o[a+1]);x[a]=mix(x[a],o[a],.10);x[a+2]=mix(x[a+2],o[a+2],.10);l[i]-=dt*.5;}else x[a+k]=o[a+k];}
  /* 被玩家身體推開 */const dx=x[a]-px,dz=x[a+2]-pz,h=x[a+1]-py;if(h>0&&h<6&&dx*dx+dz*dz<1.4){const d=Math.hypot(dx,dz)||1;x[a]=px+dx/d*1.19;x[a+2]=pz+dz/d*1.19;player.wetK=Math.min(1,(player.wetK??0)+dt*.08);}
  const wy=l[i]>0?waterAtPoint(x[a],x[a+1],x[a+2]):null;if(wy!==null&&v[a+1]<0){ripple(x[a],x[a+2],.7,-.07,wy);l[i]=-1;}
  for(let k=0;k<3;k++)v[a+k]=clamp((x[a+k]-o[a+k])/dt,-60,60);}
 for(let i=fl.n-1;i>=0;i--)if(l[i]<=0){const j=--fl.n;if(i!==j){for(let k=0;k<3;k++){x[i*3+k]=x[j*3+k];v[i*3+k]=v[j*3+k];}l[i]=l[j];}}
 flGeo.attributes.iP.needsUpdate=true;for(let i=0;i<fl.n;i++){const a=i*3;flP.set([x[a],x[a+1],x[a+2],Math.min(1,l[i]*.8)],i*4);}flGeo.instanceCount=fl.n;
}
/* 螢幕空間流體：先累積厚度，再由厚度梯度還原光滑水面 */
const flGeo=inst(FL_MAX,{a:['iP']}),flP=flGeo.attributes.iP.array,flRT=new THREE.WebGLRenderTarget(4,4,{type:HF,minFilter:LF,magFilter:LF,depthBuffer:false}),flScene=new THREE.Scene();
const flMat=mat({transparent:true,depthWrite:false,depthTest:false,blending:THREE.CustomBlending,uniforms:fxU(),vs:`attribute vec4 iP;varying vec2 vU;varying float vZ,vA;uniform mat4 uView;void main(){vU=position.xy*2.;vA=iP.w;vec3 R=vec3(uView[0][0],uView[1][0],uView[2][0]),T=vec3(uView[0][1],uView[1][1],uView[2][1]);gl_Position=projectionMatrix*viewMatrix*vec4(iP.xyz+(R*vU.x+T*vU.y)*.62*(.35+.65*iP.w),1.);vZ=gl_Position.w;}`,fs:COMMON+FXD+`varying vec2 vU;varying float vZ,vA;void main(){float r=dot(vU,vU);if(r>1.)discard;if(vZ>linZ(textureLod(gDep,gl_FragCoord.xy/vec2(textureSize(gDep,0))*2.,0.).r)+.25)discard;float w=(1.-r);w*=w;gl_FragColor=vec4(w,w*vZ,w*(1.-vA),1.);}`});flMat.blendSrc=flMat.blendDst=flMat.blendSrcAlpha=flMat.blendDstAlpha=THREE.OneFactor;
{const m=new THREE.Mesh(flGeo,flMat);m.frustumCulled=false;flScene.add(m);}
const flComp=mat({transparent:true,depthWrite:false,depthTest:false,uniforms:{...uOpaque,...fxU(),uF:u(flRT.texture)},vs:`void main(){gl_Position=vec4(position.xy*2.,0.,1.);}`,fs:COMMON+SKY_SAMPLE+BRDF+FXD+`uniform sampler2D uScene,uF;void main(){vec2 uv=gl_FragCoord.xy/uRes,t=1.5/vec2(textureSize(uF,0));vec4 c=textureLod(uF,uv,0.);if(c.r<.18)discard;float a=textureLod(uF,uv+vec2(t.x,0),0.).r,b=textureLod(uF,uv-vec2(t.x,0),0.).r,d=textureLod(uF,uv+vec2(0,t.y),0.).r,e=textureLod(uF,uv-vec2(0,t.y),0.).r;float z=c.g/c.r,th=c.r,k=smoothstep(.18,.42,th);vec3 vn=normalize(vec3((b-a),(e-d),.30+min(th,2.)*.22));vec3 n=normalize(transpose(mat3(uView))*vn),rd=normalize(relPos(uv,.9));vec3 bg=textureLod(uScene,clamp(uv+vn.xy*.035*min(1.,14./z),.001,.999),0.).rgb*exp(-vec3(.30,.09,.07)*min(th,3.)*.5);float nv=sat(dot(n,-rd)),F=.02+.98*pow(1.-nv,5.);vec3 r=sampleSky(reflect(rd,n),0.);float s=pow(sat(dot(n,normalize(uSunDir-rd))),420.);vec3 o=mix(bg,r,sat(F+.03))+uSunE*s*7.;float fo=smoothstep(.55,.18,th)*.22+sat(c.b/c.r-.55)*.5;o=mix(o,vec3(.8)*(uSunE*.35+sampleSky(vec3(0,1,0),5.)),fo);gl_FragColor=vec4(o,k);}`});flComp.blending=THREE.NormalBlending;flComp.premultipliedAlpha=false;
const flMesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),flComp);flMesh.frustumCulled=false;flMesh.renderOrder=4;flMesh.visible=false;transparentScene.add(flMesh);
/** 在不透明合成後、半透明之前呼叫 */
function renderFluid(){flMesh.visible=fl.n>0&&cfg.fluid>0;if(!flMesh.visible)return;const w=Math.max(4,view.RW>>1),h=Math.max(4,view.RH>>1);if(flRT.width!==w||flRT.height!==h)flRT.setSize(w,h);renderer.setRenderTarget(flRT);renderer.setClearColor(0,0);renderer.clear(true,false,false);renderer.render(flScene,camera);}
/** 水花：粒子流體＋噴霧＋水面波＋潑濕周圍 */
function splash(x,y,z,k=1){burstAt(x,y,z,P_SPLASH,Math.round(26*k),6+3*k,.8+k*.3);ripple(x,z,1.2+k*.6,-.35*Math.min(3,k),y);if(cfg.fluid&&k>.6)pour(x,y+.4,z,60*k,3+2*k,5+5*k,.7+k*.4);soak(x,y,z,3+k*2,1);sfx('splash',{x,y,z});}
/* ───── 手電筒：光束穿過霧氣會看得見 ───── */
let torchOn=false,torchK=0;const _tq=new THREE.Quaternion();
/* 登山手電筒拿在手上時，滾輪調整聚光：0 最廣、1 最集中。光束越窄越亮也越遠，總光量大致不變 */
let torchF=.45,torchSv=0;const torchF0=()=>clamp(+cfg.torchFocus||0,0,1),DEG=Math.PI/180;
const holdLight=()=>armHeld()?.t==='light';
function torchWheel(d){if(!torchOn||!holdLight())return false;const o=torchF0();cfg.torchFocus=clamp(Math.round((o-d*.0008)*100)/100,0,1);if(cfg.torchFocus!==o){clearTimeout(torchSv);torchSv=setTimeout(saveCfg,600);}return true;}
/** 觸控沒有滾輪：按一下依序切換廣、中、遠 */
const TORCH_F=[[0,'廣'],[.45,'中'],[1,'遠']],torchFi=()=>{const f=torchF0();return f<.23?0:f<.73?1:2;};
function torchCycle(){cfg.torchFocus=TORCH_F[(torchFi()+1)%3][0];saveCfg();hudDirty=true;}
function toggleTorch(){torchOn=!torchOn;sfx('click');if(!holdLight())notify(torchOn?'手電筒開啟':'手電筒關閉');}
/** 手上的登山手電筒：光從燈頭射出，方向跟著握把擺動（靜止時正對準星，見 stepArm 的姿勢）。回傳 false 表示手上的模型沒有顯示 */
const _ld=new THREE.Vector3(),_lp=new THREE.Vector3(),_tl=new THREE.Vector3(),_td=new THREE.Quaternion();
function torchLens(){if(!arm.g||photo||!(body.view?body.wg.visible:handScene.visible))return false;_tl.copy(armPt(.172,0));
 if(body.view)_td.setFromEuler(new THREE.Euler(pitch,yaw,0,'YXZ'));else _td.copy(arm.g.quaternion);
 /* 貼著牆時燈頭會伸進方塊裡，往眼睛的方向退回來，光才不會整個消失 */const p=player.pos,ex=p.x,ey=p.y+player.eye,ez=p.z;for(let k=0;k<5&&T_OPAQUE[getWorldBlock(Math.floor(_tl.x/B),Math.floor(_tl.y/B),Math.floor(_tl.z/B))];k++){_tl.x+=(ex-_tl.x)*.4;_tl.y+=(ey-_tl.y)*.4;_tl.z+=(ez-_tl.z)*.4;}return true;}
function stepTorch(dt){const hl=holdLight();torchF=mix(torchF,torchF0(),1-Math.exp(-dt*12));torchK=mix(torchK,torchOn&&!player.dead&&gameStarted?1:0,1-Math.exp(-dt*22));const p=player.pos,S=U.uSpot.value;if(torchK<.01){if(S.w>0){S.w=0;U.uSpotM.value.x=1;}else U.uSpotM.value.x*=Math.exp(-dt*9);torchB.p=0;return;}_tq.slerp(camera.quaternion,1-Math.exp(-dt*16));if(_tq.angleTo(camera.quaternion)>1)_tq.copy(camera.quaternion);const r=V3(1.1,-.7,-.3).applyQuaternion(camera.quaternion);
 /* 一般手電筒（按鍵開關）固定原本的光束 */let R=150,gain=1;const C=U.uSpotK.value;if(hl){const e=1-torchF,a=(6+44*e*e)*DEG,b=(2.2+22*e*e)*DEG;C.set(Math.cos(a),Math.cos(a*.62),Math.cos(b),Math.cos(b*.38));R=mix(105,270,torchF);gain=clamp(Math.pow((1-Math.cos(20*DEG))/(1-Math.cos(a*.8)),.62),.42,5.5);}else C.set(.885,.955,.965,.995);
 if(hl&&torchLens()){S.set(_tl.x,_tl.y,_tl.z,R);U.uSpotD.value.set(0,0,-1).applyQuaternion(_td);}else{S.set(p.x+r.x,p.y+player.eye+r.y,p.z+r.z,R);U.uSpotD.value.set(0,0,-1).applyQuaternion(_tq);}{/* 光束在世界裡移動時，霧的歷史畫面要更快換新 */const D=U.uSpotD.value,M=U.uSpotM.value,v=Math.acos(clamp(D.dot(_ld),-1,1))/.012+_lp.distanceTo(S)/.6;M.x=Math.max(clamp(v,0,1),M.x*Math.exp(-dt*9));if(M.x<.02)M.x=0;M.y=hl?.1:1e3;_ld.copy(D);_lp.set(S.x,S.y,S.z);}const k=95*torchK*cfg.torchPower*gain*(hl?1.8:1);U.uSpotC.value.set(k,k*.93,k*.80);
 if(frameNo%3===0){const h=pick(false,Math.min(R,120)),d=h?h.t:0,q=h?14*torchK*cfg.torchPower*(1-(d/125)**2)*smooth(d,1,7):0,o=camera.position;torchB.p=mix(torchB.p,q,.45);if(h){const m=d*.84;torchB.x=o.x+camDir.x*m;torchB.y=o.y+camDir.y*m;torchB.z=o.z+camDir.z*m;}}}
/* ───── 放置方塊的彈入過渡 ───── */
const pops=[];function popBlock(x,y,z,id){if(cfg.blockAnim&&!MODEL[id]&&!isDoor(id)&&!isPlant(id)&&!isTorch(id)&&!T_LIQUID[id]&&pops.length<24)pops.push({x,y,z,id,t:0});}
function stepPops(dt){for(let i=pops.length-1;i>=0;i--){const p=pops[i];p.t+=dt/.20;if(p.t>=1||getWorldBlock(p.x,p.y,p.z)!==p.id){pops.splice(i,1);continue;}const s=1+.13*Math.pow(1-p.t,2)*Math.cos(p.t*7);if(s>1.002&&!MODEL[p.id])putCube((p.x+.5)*B,(p.y+.5)*B,(p.z+.5)*B,B*s,[0,0,0,1],p.id,0,1,tintOf(p.id,p.x*B,p.z*B));}}
function stepFx(dt){heldCube();stepSoaks(dt);stepFluid(dt);stepPops(dt);boltT+=dt;boMesh.visible=boltT<.34;if(boMesh.visible)boMat.uniforms.uA.value=(1-boltT/.34)*(.55+.45*Math.sin(boltT*95));}
function clearFx(){body.view=0;fl.n=0;soaks.length=pops.length=0;weather.cover=weather.bow=weather.dust=0;player.wetK=player.mud=0;boltT=9;}
