/* ───── 補幀（幀生成）：上一幀＋這一幀＋運動向量 → 中間幀。純 WebGL2 後處理，不是 AMD 官方 SDK ─────
   時序：甲拍＝模擬＋算圖，先顯示中間幀；乙拍＝只顯示這一幀。介面是 DOM，永遠不經過補幀。 */
const FG_LIB=`uniform sampler2D gDep,gVel;uniform vec2 uDst;
/* 顯示座標 uv 處的位移（這一幀−上一幀）；z 為這一幀深度、pz 為預期的上一幀深度 */
vec2 mvAt(ivec2 q,out float d,out float z,out float pz,out bool dyn){d=texelFetch(gDep,q,0).r;vec2 g=(vec2(q)+.5)/uRes;vec4 v=texelFetch(gVel,q,0);dyn=v.a>.5;z=d>=1.?1e4:linZ(d);pz=z;if(dyn)return v.xy;vec4 c=uPVP*vec4(relPos(g,d)+(uEye-uPrevEye)*(d>=1.?0.:1.),1.);pz=d>=1.?1e4:c.w;return c.w<=0.?vec2(9.):g-(c.xy/c.w*.5+.5);}
`;
const FG_GRAIN=`uniform float uGrain;vec4 dress(vec3 e){float n=hash12(gl_FragCoord.xy+float(uFrame%997)*vec2(5.3,7.1))+hash12(gl_FragCoord.xy+float(uFrame%991)*vec2(3.7,1.9))-1.;return vec4(sat(e+n*(uGrain*.055*(1.-luma(e)*.6)+.0035)),1.);}`;
const fgU={gDep:G.gDep,gVel,uDst:u(V2()),uMS:u(V2())};
/* 1. 把每塊的位移往前推半步（散布），深度測試讓近的蓋過遠的：得到中間幀的位移場 */
const fgSplat=new THREE.ShaderMaterial({defines:{TEMPORAL:1},uniforms:{...U,...fgU},vertexShader:COMMON+FG_LIB+`uniform vec2 uMS;varying vec4 vM;
void main(){int w=int(uMS.x);ivec2 g=ivec2(gl_VertexID%w,gl_VertexID/w),b=ivec2((vec2(g)+.5)/uMS*uRes),mx=ivec2(uRes)-1,q=b;float md=2.;for(int i=0;i<5;i++){ivec2 p=clamp(b+ivec2(i==1?1:i==2?-1:0,i==3?1:i==4?-1:0),ivec2(0),mx);float e=texelFetch(gDep,p,0).r;if(e<md){md=e;q=p;}}
 float d,z,pz;bool dyn;vec2 m=mvAt(q,d,z,pz,dyn);/* 太快的物體不補，留在這一幀的位置 */bool fast=dyn&&length(m*uDst)>.15*uDst.y;vec2 at=(vec2(g)+.5)/uMS-(fast?vec2(0):m*.5);vM=vec4(m,z,fast?2.:1.);gl_PointSize=2.;gl_Position=vec4(at*2.-1.,min(d,.99999)*2.-1.,1.);}`,
 fragmentShader:`varying vec4 vM;void main(){gl_FragColor=vM;}`,depthTest:true,depthWrite:true,blending:THREE.NoBlending,toneMapped:false});
/* 2. 依位移場取兩幀混合；深度、顏色、速度任一不符就不混合，改用單一原始幀 */
const fgMix=pass(COMMON+FG_LIB+FG_GRAIN+`uniform sampler2D uA,uB,uMF,uPZN;uniform vec2 uMS,uZS;
bool inS(vec2 p){return all(greaterThan(p,vec2(0)))&&all(lessThan(p,vec2(1)));}
vec2 mAt(vec2 p,out float z,out float pz,out bool dyn){float d;return mvAt(clamp(ivec2((p+uJitter)*uRes),ivec2(0),ivec2(uRes)-1),d,z,pz,dyn);}
/* 上一幀在 p 的深度是否就是這個表面；ed 表示緊鄰更近的物體，顏色可能混到 */
bool seen(vec2 p,float pz,float tol,out bool ed){ed=false;vec2 f=p*uZS-.5;ivec2 b=ivec2(floor(f)),g=ivec2(uZS)-1;float e=1e9;for(int i=0;i<4;i++){float a=texelFetch(uPZN,clamp(b+ivec2(i&1,i>>1),ivec2(0),g),0).x;e=min(e,abs(a-pz));ed=ed||a<pz*.85-.3;}return pz>9e3?texelFetch(uPZN,clamp(ivec2(p*uZS),ivec2(0),g),0).x>9e3:e<pz*tol+.25;}
void main(){ivec2 g=ivec2(uMS)-1,b=ivec2(floor(vq*uMS-.5));vec3 raw=textureLod(uB,vq,0.).rgb;{float a0,a1;bool a2;vec2 v=mAt(vq,a0,a1,a2);if(a2&&length(v*uDst)>.15*uDst.y){gl_FragColor=dress(raw);return;}}
 vec2 m=vec2(0),mf=vec2(0);float best=1e9,z=0.,pz=0.,zf=-1.,err=1e9;bool dyn=false;
 for(int i=0;i<5;i++){vec2 c;if(i<4){vec4 t=texelFetch(uMF,clamp(b+ivec2(i&1,i>>1),ivec2(0),g),0);if(t.a<.5||t.a>1.5)continue;c=t.xy;if(t.z>zf){zf=t.z;mf=c;}}else{float a0,a1;bool a2;c=mAt(vq,a0,a1,a2);}
  if(abs(c.x)>1.)continue;float z1,p1;bool d1;vec2 n=mAt(vq+c*.5,z1,p1,d1);float r=length((n-c)*uDst),s=(r<1.5?0.:1e5*r)+z1;if(s<best){best=s;m=n;z=z1;pz=p1;dyn=d1;err=r;}}
 float sp=length(m*uDst)/uDst.y;
 if(best>1e8){gl_FragColor=dress(raw);return;}/* 沒有可信的位移：原始幀 */
 vec2 pc=vq+m*.5,pp=vq-m*.5;bool eA=false,okB=err<3.&&inS(pc),okA=err<3.&&inS(pp)&&seen(pp,pz,dyn?.12:.05,eA),eB=false;vec3 o;
 if(okB&&!dyn){ivec2 q=ivec2((pc+uJitter)*uRes);for(int i=0;i<8;i++){ivec2 n=clamp(q+ivec2(i<4?(i&1)*4-2:i<6?i*4-18:0,i<4?(i>>1)*4-2:i<6?0:i*4-26),ivec2(0),ivec2(uRes)-1);if(texelFetch(gVel,n,0).a>.5&&linZ(texelFetch(gDep,n,0).r)<z*.93){eB=true;break;}}if(eB&&okA&&!eA)okB=false;else if(eA&&!eB)okA=false;}
 if(okB){vec3 B=textureLod(uB,pc,0.).rgb;o=B;if(okA){vec3 A=textureLod(uA,pp,0.).rgb,d=abs(A-B);o=mix(B,A,.5*(1.-smoothstep(.05,.18,max(d.r,max(d.g,d.b))))*(1.-smoothstep(.06,.10,sp)));}}
 else if(okA)o=textureLod(uA,pp,0.).rgb;
 else if(zf>0.&&inS(vq-mf*.5)&&seen(vq-mf*.5,zf,.08,eA)&&!eA)o=textureLod(uA,vq-mf*.5,0.).rgb;/* 這一幀剛被擋住的背景：上一幀還看得到 */
 else o=raw;
 gl_FragColor=dress(o);}`,{...fgU,uA:u(null),uB:u(null),uMF:u(null),uPZN:u(null),uZS:u(V2()),uGrain:u(.2)});
const fgShow=pass(COMMON+FG_GRAIN+`uniform sampler2D uB;void main(){gl_FragColor=dress(texelFetch(uB,ivec2(gl_FragCoord.xy),0).rgb);}`,{uB:u(null),uGrain:u(.2)});
const fgPts=new THREE.Points(new THREE.BufferGeometry(),fgSplat),fgScene=new THREE.Scene();fgPts.frustumCulled=false;fgScene.add(fgPts);
const FG_REJ={turn:.21,move:7,fov:5};
const fg={run:false,pend:false,have:false,i:0,iv:16.7,out:60,hz:60,l:0,k:0,S:new Float32Array(90),T:new Float32Array(90),rt:null,mf:null,key:'',msg:'待命',t:0,f0:0,since:0,lock:0,low:0,easy:0,rej:false,p:V3(),q:new THREE.Quaternion(),fov:0,force:false,
 /** 每次畫面更新都呼叫：估計螢幕更新率與實際輸出幀率 */
 tick(now){const d=now-this.l;this.l=now;if(d>2&&d<200){this.S[this.k++%90]=d;this.out+=(1000/d-this.out)*.06;if(this.k%30===0&&this.k>=90){this.T.set(this.S);this.T.sort();this.iv=this.T[9];this.hz=1000/this.iv;}}},
 want(){return!dx.on&&(cfg.frameGen==='on'||cfg.frameGen==='auto'&&cfg.vsync)&&playing()&&!photo&&!shotRequest&&!gl.isContextLost();},
 start(){const {W,H}=view;this.rt??=[0,1].map(()=>mkRT({type:THREE.UnsignedByteType}));this.mf??=mkRT({minFilter:NF,magFilter:NF,depthBuffer:true});this.size(W,H);this.run=true;this.have=this.pend=false;this.since=0;this.low=this.easy=0;this.msg='運作中';gpuT.n=0;},
 size(W,H){const k=W+'x'+H;if(k===this.key)return;this.key=k;for(const r of this.rt)r.setSize(W,H);const w=Math.ceil(W/4),h=Math.ceil(H/4);this.mf.setSize(w,h);fgU.uMS.value.set(w,h);fgU.uDst.value.set(W,H);fgPts.geometry.setDrawRange(0,w*h);this.have=false;},
 stop(msg,lock=0){if(this.run){this.run=this.pend=this.have=false;for(const r of this.rt)r.setSize(1,1);this.mf.setSize(1,1);this.key='';gpuT.n=0;}this.t=0;this.msg=msg;if(lock){this.lock=lock;notify('補幀已自動關閉：'+msg);}},
 reset(){this.lock=0;this.t=0;this.stop(cfg.frameGen==='off'?'關閉':'待命');},
 /** 每個實際幀前決定要不要補幀；跑不動或沒有好處就退回原生輸出 */
 decide(dt){if(this.force){if(!this.run)this.start();return;}
  if(!this.want()){if(this.run)this.stop('待命');this.t=0;return;}
  if(this.lock>0){this.lock-=dt;return;}const hz=Math.min(this.hz,cfg.fpsCap||1e9),on=cfg.frameGen==='on',has=gpuT.ext&&gpuT.ms>0;
  if(!this.run){const base=Math.min(fps,hz*.5),ok=on?base>=25:fps<hz*.87&&fps<90&&base>=36;this.msg=on?(ok?'即將啟動':'實際幀率太低'):fps>=hz*.87?'原生已達螢幕更新率':ok?'即將啟動':'不適合補幀，維持原生';if(!ok){this.t=0;return;}this.t+=dt;if(this.t>(on?1.2:2.5)){this.f0=fps;this.start();}return;}
  this.since+=dt;if(this.since<3)return;
  this.low=fps<24?this.low+dt:0;if(this.low>1.5){this.stop('實際幀率低於 24',60);return;}
  /* 補幀後輸出沒有變高，就是反效果 */if(this.since<6&&this.f0){const need=this.f0<hz*.87?this.f0*1.08:this.f0*.9;if(this.out<need){this.stop('開啟後沒有比較順',60);return;}}
  if(!on){this.easy=has&&gpuT.ms<1000/hz*.55?this.easy+dt:0;if(this.easy>4){this.stop('原生已足夠流暢');this.lock=10;}}},
 target(){this.size(view.W,view.H);this.i=1-this.i;return this.rt[this.i];},
 /** 甲拍：合成並顯示中間幀；視角跳躍、瞬移、換場時直接顯示原始幀 */
 present(h1,ton,dt){const c=camera,J=FG_REJ;this.rej=!ton||!this.have||dt>.075||this.q.angleTo(c.quaternion)>J.turn||this.p.distanceTo(c.position)>J.move||Math.abs(this.fov-c.fov)>J.fov;this.q.copy(c.quaternion);this.p.copy(c.position);this.fov=c.fov;this.have=true;this.pend=true;
  if(this.rej||shotRequest){this.show();return;}
  renderer.setRenderTarget(this.mf);renderer.setClearColor(0,0);renderer.clear(true,true,false);renderer.render(fgScene,quadCam);
  const m=fgMix.uniforms;m.uA.value=this.rt[1-this.i].texture;m.uB.value=this.rt[this.i].texture;m.uMF.value=this.mf.texture;m.uPZN.value=rt.zn[h1].texture;m.uZS.value.set(view.GW,view.GH);m.uGrain.value=cfg.grain;drawQuad(fgMix,null);},
 /** 乙拍：顯示這一幀 */
 show(){fgShow.uniforms.uB.value=this.rt[this.i].texture;fgShow.uniforms.uGrain.value=cfg.grain;drawQuad(fgShow,null);}
};
let fgMode='on';
function toggleFrameGen(){if(dx.on){if(!dx.caps.fg){notify('DLSS 補幀無法使用：'+(dx.caps.whyFG||'不支援'));return;}cfg.dlssFg=cfg.dlssFg==='off'?dx.fgLast||'auto':(dx.fgLast=cfg.dlssFg,'off');saveCfg();notify('DLSS 補幀：'+({off:'關閉',auto:'自動',dynamic:'動態'}[cfg.dlssFg]||cfg.dlssFg+'×'));return;}if(cfg.frameGen!=='off'){fgMode=cfg.frameGen;cfg.frameGen='off';}else cfg.frameGen=fgMode;saveCfg();fg.reset();if(cfg.frameGen!=='off')holdForCompile();notify('補幀：'+({off:'關閉',auto:'自動',on:'開啟'})[cfg.frameGen]);}
