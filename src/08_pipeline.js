/* ───── 每幀算圖流程 ───── */
const AO_IDS={off:0,ssao:1,hbao:2,hbaop:3,gtao:4,ssvo:5,cacao:6,vxao:7,rtao:8},GI_IDS={lpv:0,probe:1,ssgi:2,vxgi:3,rtgi:4,pt:5},RF_IDS={sky:0,ssr:2,rtr:3},SH_IDS={off:0,csm:1,pcss:2,rt:3},TM_IDS={agx:0,aces:1,neutral:2,uncharted:3,reinhard:4};
const view={W:1,H:1,RW:1,RH:1,PW:1,PH:1,GW:1,GH:1,FW:1,FH:1,scale:1};
let histOn=false,histFlip=0,frameNo=0,taaKeep=false,still=0,probeDirty=true,lastProbe=0,dynScale=1,softK=1,uiReady=false,skyTick=0,shotRequest=null;
const handScene=new THREE.Scene();handScene.matrixWorldAutoUpdate=true;handScene.matrixAutoUpdate=false;
/** 手部模型以 74 度視野設計，視野更大時會看到手臂的斷面。這裡把手部在鏡頭空間的橫向與縱向放大，
    畫面上的位置與大小就固定在 74 度的樣子；世界、深度與移動向量的算法都不受影響 */
const _hk=new THREE.Matrix4();let handK=1;
function handFit(){const k=Math.max(1,Math.tan(camera.fov*Math.PI/360)/Math.tan(37*Math.PI/180)),m=handScene.matrix;if(k===1){if(handK!==1){m.identity();handScene.matrixWorld.identity();handK=1;handScene.matrixWorldNeedsUpdate=true;}return;}handK=k;camera.updateMatrixWorld();m.copy(camera.matrixWorld).multiply(_hk.makeScale(k,k,1)).multiply(camera.matrixWorldInverse);handScene.matrixWorld.copy(m);handScene.matrixWorldNeedsUpdate=true;}
scene.matrixWorldAutoUpdate=false;
function resetHistory(){histOn=taaKeep=false;still=0;}
const upT=()=>cfg.upscaler==='tsr'||cfg.upscaler==='fsr3',temporalOn=()=>dx.on||cfg.aa==='taa'||cfg.aa==='txaa'||(upT()&&cfg.scale<1);
function resizeTargets(){
 const W=dx.on?dx.W:Math.max(2,Math.round(innerWidth*Math.min(devicePixelRatio,cfg.dpr))),H=dx.on?dx.H:Math.max(2,Math.round(innerHeight*Math.min(devicePixelRatio,cfg.dpr)));
 const s=clamp(cfg.scale*(cfg.dynRes&&!dx.on?dynScale:1)*softK,.15,dx.on?1:2),dk=dx.on&&softK===1?dx.pick(clamp(dx.sc()*(cfg.dynRes?dynScale:1),.15,1)):null,RW=dk?dk[0]:Math.max(16,Math.round(W*s)),RH=dk?dk[1]:Math.max(16,Math.round(H*s)),up=!dx.on&&upT()&&s<1;dx.md=dk?dk[2]:0;
 renderer.setPixelRatio(1);if(dx.on){renderer.setSize(RW*3,RH+2,false);dx.size(RW*3,RH+2);}else{renderer.setSize(W,H,false);renderer.domElement.style.width='100%';renderer.domElement.style.height='100%';}
 const g=cfg.gi==='pt'?.67:.5,f=cfg.reflRes,PW=up?W:RW,PH=up?H:RH;
 const keep=histOn&&temporalOn()&&PW===view.PW&&PH===view.PH;Object.assign(view,{W,H,RW,RH,PW,PH,GW:Math.ceil(RW*g),GH:Math.ceil(RH*g),FW:Math.ceil(RW*f),FH:Math.ceil(RH*f),scale:dk?RW/W:s});
 const smp=dx.on?0:cfg.aa==='msaa'||cfg.aa==='txaa'?4:0,key=RW+'x'+RH+'x'+smp;
 if(key!==gbufKey){gbufKey=key;rt.vel?.dispose();rt.velP?.dispose();gbuf?.depthTexture?.dispose();gbuf?.dispose();const d=new THREE.DepthTexture(RW,RH,THREE.FloatType);d.minFilter=d.magFilter=NF;
  gbuf=new THREE.WebGLMultipleRenderTargets(RW,RH,4,{type:HF,minFilter:NF,magFilter:NF,depthBuffer:true,depthTexture:d,samples:smp});gbuf.texture[2].type=gbuf.texture[3].type=THREE.UnsignedByteType;
  [rt.vel,rt.velP]=[0,1].map(()=>new THREE.WebGLRenderTarget(RW,RH,{type:HF,minFilter:NF,magFilter:NF,depthBuffer:true,depthTexture:d}));gVel.value=rt.vel.texture;
  /* 半透明目標用同格式的深度圖，才能直接複製不透明深度，讓被擋住的水與粒子提早剔除 */rt.hdr.depthTexture?.dispose();rt.hdr.dispose();const hd=new THREE.DepthTexture(RW,RH,THREE.FloatType);hd.minFilter=hd.magFilter=NF;rt.hdr=new THREE.WebGLRenderTarget(RW,RH,{type:HF,minFilter:LF,magFilter:LF,depthBuffer:true,depthTexture:hd});depthSrc.t=d;
  G.gEmi.value=gbuf.texture[0];G.gNrm.value=gbuf.texture[1];G.gAlb.value=gbuf.texture[2];G.gMat.value=gbuf.texture[3];G.gDep.value=uOpaque.gDep.value=d;}
 const sz=(r,w,h)=>r.setSize(Math.max(1,Math.ceil(w)),Math.max(1,Math.ceil(h)));
 for(const r of [rt.sun,rt.sss,rt.scene,rt.hdr,...litMRT])sz(r,RW,RH);
 for(const r of [rt.giRaw,...rt.giH,...rt.giS,...rt.zn])sz(r,view.GW,view.GH);
 for(const r of [rt.refRaw,...rt.refH])sz(r,view.FW,view.FH);
 for(const r of [rt.vol,rt.volB,...rt.volH,...rt.cloud])sz(r,RW/2,RH/2);
 for(const r of [...rt.taa,...rt.post,...rt.ldr,rt.smaaE,rt.smaaW])sz(r,PW,PH);
 rt.bloom.forEach((r,i)=>sz(r,PW/2**(i+1),PH/2**(i+1)));rt.bloomU.forEach((r,i)=>sz(r,PW/2**(i+1),PH/2**(i+1)));sz(rt.god,PW/4,PH/4);sz(rt.flare,PW/4,PH/4);sz(rt.up,W,H);sz(rt.refl,cfg.planar?W*cfg.reflRes:1,cfg.planar?H*cfg.reflRes:1);
 camera.aspect=dx.on?W/H:innerWidth/innerHeight;camera.updateProjectionMatrix();resetHistory();taaKeep=keep;/* 輸出尺寸沒變就保留超解析的歷史畫面，切換倍率不會閃 */
 U.uMipK.value=temporalOn()?clamp(Math.pow(Math.min(1,view.scale),1.15)*.85,.25,1):1;
}
/** 依設定更新編譯巨集與資源；只有改變的著色器會重新編譯 */
function applyQuality(prev){
 const gi=GI_IDS[cfg.gi],sh=SH_IDS[cfg.shadow];
 setDef(sunPass,'SHADOW_MODE',sh);setDef(taaPass,'UP',cfg.upscaler==='fsr3'?1:0);setDef(sunPass,'CONTACT',cfg.contact?1:0);
 setDef(giPass,'AO_MODE',AO_IDS[cfg.ao]);setDef(giPass,'GI_MODE',gi);setDef(giPass,'GI_RAYS',cfg.gi==='pt'?cfg.ptRays:cfg.gi==='rtgi'?Math.min(2,cfg.ptRays):1);setDef(giPass,'PT_BOUNCES',cfg.ptBounces);
 setDef(irrPass,'IRR_RAYS',cfg.giRays);setDef(lightPass,'LOCAL_SHADOW',cfg.localShadow?1:0);setDef(lightPass,'SUN_BLUR',sh===3?1:0);setDef(lightPass,'RT_CAUS',cfg.rtCaustic?1:0);setDef(lightPass,'RT_SSS',cfg.rtSss?1:0);for(const m of [froxPass,volPass,epiPass])setDef(m,'VOL_RT',cfg.rtVol&&cfg.volShadow?1:0);setDef(glassMat,'GLASS_RT',cfg.rtGlass?1:0);glDirty=true;
 setDef(reflPass,'REFL_MODE',RF_IDS[cfg.refl]);setDef(finalPass,'TONEMAP',TM_IDS[cfg.tonemap]);setDef(volPass,'EPI',cfg.fog==='epipolar'?1:0);
 setDef(waterMat,'WATER_RT',cfg.waterRt?1:0);setDef(waterMat,'WATER_SSR',cfg.refl!=='sky'&&!cfg.waterRt?1:0);for(const m of [farWater,hallWater])setDef(m,'WATER_SSR',cfg.refl!=='sky'?1:0);setDef(glassRefMat,'REFL_MODE',cfg.refl==='rtr'?3:2);for(const m of [reflPass,glassRefMat])setDef(m,'REFL_BOUNCE',gi>1?3:2);U.uMirror.value=cfg.mirror;U.uGlassR.value=cfg.glassRefl;U.uPudR.value=cfg.puddleRefl;U.uPWave.value=cfg.puddleWave;U.uStain.value=cfg.stain;U.uPFlow.value=cfg.puddleFlow;
 const tm=temporalOn()||gi===5?1:0;for(const m of [sunPass,froxPass,volPass,cloudPass])setDef(m,'TEMPORAL',tm);
 const sr=cfg.shadowRes*2;if(sh&&(!rt.shadow||rt.shadow.width!==sr)){rt.shadow?.depthTexture.dispose();rt.shadow?.dispose();const d=new THREE.DepthTexture(sr,sr,THREE.UnsignedIntType);d.minFilter=d.magFilter=NF;rt.shadow=new THREE.WebGLRenderTarget(sr,sr,{depthTexture:d,minFilter:NF,magFilter:NF});U.uShadowMap.value=d;casAge.fill(0);}
 if(cfg.gi==='vxgi'||cfg.ao==='vxao'){if(!vxVol){vxVol=make3D(128,128,VH>>1,true);genMips(vxVol.texture);U.uVx.value=vxVol.texture;}}else if(vxVol){vxVol.dispose();vxVol=null;U.uVx.value=null;}
 if(cfg.probe&&!probeRT){probeRT=new THREE.WebGLCubeRenderTarget(128,{type:HF,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter});probeCam=new THREE.CubeCamera(.3,420,probeRT);probeCam.coordinateSystem=renderer.coordinateSystem;probeCam.updateCoordinateSystem();U.uProbe.value=probeRT.texture;}
 U.uShadowOn.value=sh?1:0;U.uIrrOn.value=gi>0||cfg.refl==='rtr'?1:0;irrAlloc(U.uIrrOn.value>0);schedApply();compPass.uniforms.uViewD.value=cfg.viewDistance;
 U.uFogD.value=cfg.fogDensity;U.uTyn.value=cfg.tyndall;U.uVolSh.value=cfg.volShadow?1:0;U.uGiK.value=cfg.giPower;U.uBleed.value=cfg.giBleed;blockMat.uniforms.uBlend.value=cfg.blockBlend;U.uWetK.value=cfg.wet;U.uPudK.value=cfg.puddle;U.uNrmK.value=cfg.normalK;U.uPomK.value=cfg.pomDepth;sunPass.uniforms.uSoft.value=cfg.shadowSoft;U.uCloudOn.value=cfg.clouds==='off'?0:1;U.uRtrOn.value=cfg.waterRt?1:0;
 const tile=cfg.texStyle==='pixel'?32:cfg.tile;if(!prev||prev.tile!==cfg.tile||prev.texStyle!==cfg.texStyle)startAtlas(tile,cfg.texStyle);
 if(prev&&prev.viewDistance!==cfg.viewDistance)updateChunks(true);
 resizeTargets();if(prev&&uiReady)holdForCompile();
}
let probeRT=null,probeCam=null,probeFace=0;
/* ───── 串接陰影：SDSM 依實際深度範圍決定分割 ───── */
const casCam=new THREE.OrthographicCamera(),casAge=[0,0,0,0],casAt=[0,1,2,3].map(()=>({p:V3(),d:V3(),s:V3()})),sdsm={near:1,far:300,ready:false},biasM=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);casCam.layers.set(LAYER_SHADOW);
const _a=V3(),_b=V3(),_c=V3(),_q=new THREE.Quaternion(),_m=new THREE.Matrix4(),UPV=V3(0,1,0);
/** 幀率高於 60 時，陰影與間接光維持每秒約 60 次就好；回傳每幾幀更新一次 */
const rateK=()=>bootN>=0||putWarm?1:clamp(Math.floor(fps/60+.12),1,4);
function renderShadows(){
 if(!SH_IDS[cfg.shadow]||U.uSunE.value.r+U.uSunE.value.g<.001)return;
 const far=Math.min(cfg.viewDistance+30,sdsm.ready&&cfg.sdsm?sdsm.far*1.15+12:1e9),n=LITE?2:sdsm.ready&&cfg.sdsm?clamp(sdsm.near*.9,1,60):2,res=cfg.shadowRes,R=600;U.uCasRange.value=R;
 const T=Math.tan(camera.fov*Math.PI/360),diag=Math.hypot(T,T*camera.aspect);camera.getWorldDirection(_a);const sd=U.uSunDir.value;
 renderer.setRenderTarget(rt.shadow);scene.overrideMaterial=shadowMat;let a=.1,drew=false;
 for(let i=0;i<4;i++){const p=(i+1)/4;let b=mix(n+(far-n)*p,n*Math.pow(far/n,p),.86);b=Math.pow(2,Math.ceil(Math.log2(b)*4)/4);
  /* 手機：以鏡頭為中心，涵蓋四面八方，轉視角就不必重畫 */const k=diag,z=LITE?0:Math.min((a+b)*.5*(1+k*k),b),r0=LITE?b*1.12:Math.sqrt((b-z)**2+(b*k)**2),rad=Math.pow(2,Math.ceil(Math.log2(r0*1.06)*4)/4);a=b*.85;
  /* 遠處的陰影圖：視角沒什麼變時隔幾幀才重畫 */const rk=rateK();if(LITE&&i&&casAge[i]>0){/* 走出預留的一成邊界才提早重畫；太陽移動與方塊變動由固定間隔補上 */if(casAt[i].p.distanceTo(camera.position)<b*.1&&(++casAge[i]<=[1,1,6,20][i]||drew))continue;/* 除非走出邊界，一幀最多補畫一層，耗時才平均 */drew=true;}else if((i||rk>1)&&casAge[i]>0){const o=casAt[i],mv=(o.p.distanceTo(camera.position)/b+o.d.distanceTo(_a))*(i>1?1:1.6),N=(mv<.02&&o.s.distanceToSquared(sd)<1e-6?[1,2,4,6][i]:i>1?2:1)*(sched.lv>1&&i>1?2:1)*(cfg.shadow==='rt'&&i?2:1)/* 太陽陰影由光線計算時，遠層陰影圖只剩霧與水面會用到 */*rk;if(casAge[i]<N){casAge[i]++;continue;}/* 兩層遠陰影錯開在不同幀畫，每幀耗時才平均 */if(i===3&&casAge[2]===1&&casAge[3]<N*2){casAge[3]++;continue;}}casAge[i]=1;casAt[i].p.copy(camera.position);casAt[i].d.copy(_a);casAt[i].s.copy(sd);
  _c.copy(camera.position).addScaledVector(_a,z);
  casCam.left=casCam.bottom=-rad;casCam.right=casCam.top=rad;casCam.near=0;casCam.far=R;casCam.position.set(0,0,0);casCam.up.set(0,Math.abs(sd.y)>.98?0:1,Math.abs(sd.y)>.98?1:0);casCam.lookAt(_b.copy(sd).negate());
  /* 以紋素對齊避免移動時抖動 */
  const tx=rad*2/res;_q.copy(casCam.quaternion).invert();_b.copy(_c).applyQuaternion(_q);_b.x=Math.floor(_b.x/tx)*tx;_b.y=Math.floor(_b.y/tx)*tx;_b.applyQuaternion(casCam.quaternion);casCam.position.copy(_b).addScaledVector(sd,R*.62);
  casCam.updateProjectionMatrix();casCam.updateMatrixWorld(true);U.uCas.value[i].multiplyMatrices(biasM,_m.multiplyMatrices(casCam.projectionMatrix,casCam.matrixWorldInverse));
  U.uCasSize.value.setComponent(i,rad*2);U.uCasTexel.value.setComponent(i,tx);
  const x=(i&1)*res,y=(i>>1)*res;rt.shadow.viewport.set(x,y,res,res);rt.shadow.scissor.set(x,y,res,res);rt.shadow.scissorTest=true;renderer.setRenderTarget(rt.shadow);if(!cave.sun){/* 陽光到不了看得見的地方：整張當作在影子裡 */const z=renderer.state.buffers.depth;z.setClear(0);renderer.clear(false,true,false);z.setClear(1);continue;}renderer.clear(false,true,false);/* 陰影 LOD：解析度已看不出葉縫時，把樹冠外殼當實心畫，不必逐點查貼圖 */shFar=tx>.5;casCam.layers.set(LAYER_SHADOW);casHide(casCam);scene.overrideMaterial=shadowOpq;renderer.render(scene,casCam);if(!shFar){casCam.layers.set(LAYER_CUT);scene.overrideMaterial=shadowMat;renderer.render(scene,casCam);}casShow();shFar=false;
 }
 scene.overrideMaterial=null;
}
let redPbo=null,redSync=null;const redBuf=new Float32Array(32*18*4);
function sdsmStep(){
 if(LITE||!cfg.sdsm||!SH_IDS[cfg.shadow])return;
 if(redSync){const s=gl.clientWaitSync(redSync,0,0);if(s===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(redSync);redSync=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,redPbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,redBuf);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  let lo=1e9,hi=0;for(let i=0;i<redBuf.length;i+=4){if(redBuf[i]<lo)lo=redBuf[i];if(redBuf[i+1]>hi)hi=redBuf[i+1];}if(hi>0){const k=sdsm.ready?.25:1;sdsm.near=mix(sdsm.near,lo,k);sdsm.far=hi>sdsm.far?hi:mix(sdsm.far,hi,k*.4);sdsm.ready=true;}}
 if(frameNo%3)return;drawQuad(redPass,rt.red);renderer.setRenderTarget(rt.red);if(!redPbo){redPbo=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,redPbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,redBuf.byteLength,gl.STREAM_READ);}gl.bindBuffer(gl.PIXEL_PACK_BUFFER,redPbo);gl.readPixels(0,0,32,18,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);redSync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
}
/* ───── 3D 體積更新 ───── */
let voxWait=0,vxFar=0,irrCursor=0,irrNear=0,vxCursor=0;
/* 直接把每一層畫進 3D 貼圖。不可用 copyTexSubImage3D：Direct3D 11 底層每複製一層，都會把整張 128 MB 貼圖讀回記憶體再重新上傳 */
const layPass=pass(`uniform sampler2D uSrc;uniform ivec2 uO;void main(){gl_FragColor=texelFetch(uSrc,ivec2(gl_FragCoord.xy)+uO,0);}`,{uSrc:u(null),uO:u(new THREE.Vector2())});
function copyLayers(src,vol,n,size,layers){layPass.uniforms.uSrc.value=src.texture;for(let i=0;i<n;i++){layPass.uniforms.uO.value.set((i&3)*size,(i>>2)*size);drawQuad(layPass,vol,layers[i]);}}
/** 世界有 256 層，平均輪流會讓眼前的光影變得很遲鈍：八成更新玩家上下 48 格，其餘才輪到遠處 */
/* 高過所有方塊的那幾層永遠是天空，不必算；地底離得遠時也只輕量更新（見 irrPass） */
let irrFar=0;const irrTop=()=>clamp(U.uTopY.value-MIN_Y+3,40,VH-1),irrLayer=cy=>{const n=irrCursor++,hi=irrTop();if(n%5===4)return irrFar++%(hi+1);const lo=clamp(cy-48,0,Math.max(0,hi-95));return lo+(n-Math.floor(n/5))%Math.min(96,hi-lo+1);};
let topRev=-1;
function updateVolumes(boost=1){
 if(topRev!==chunkRev){/* 已載入區塊的最高點：光線高過它就不可能再打到東西 */topRev=chunkRev;let m=0;for(const c of chunks.values())m=Math.max(m,c.high??WORLD_H);U.uTopY.value=chunks.size?m+MIN_Y:MAX_Y;}
 _b.copy(camera.position).multiplyScalar(1/B);
 if(U.uIrrOn.value&&(boost>1||frameNo%rateK()===0)){irrPass.uniforms.uCenter.value.copy(_b);const cy=clamp(Math.floor(_b.y)-MIN_Y,0,VH-1),n=RTX.ok&&boost===1?Math.max(2,cfg.giLayers>>1):cfg.giLayers;/* 近處已由光追核心負責 */
  for(let r=0;r<boost;r++){const L=irrPass.uniforms.uLayers.value,idx=[],w=1024,h=n>4?512:256;for(let i=0;i<n;i++){let y;if(i&1){y=cy-10+(irrNear++%26);if(y<0||y>irrTop())y=irrLayer(cy);}else y=irrLayer(cy);idx.push(y);L[i]=y+MIN_Y;}
   if(rt.irrS.width!==w||rt.irrS.height!==h)rt.irrS.setSize(w,h);rt.irrS.viewport.set(0,0,Math.min(n,4)*256,h);drawQuadRect(irrPass,rt.irrS,Math.min(n,4)*256,h,w,h);copyLayers(rt.irrS,irrVol,n,256,idx);U.uFrame.value+=boost>1?1:0;}}
 if(vxVol){vxPass.uniforms.uCenter.value.copy(_b);const cy2=Math.floor(_b.y)-MIN_Y;if(rt.vxS.width!==512)rt.vxS.setSize(512,256);const L=vxPass.uniforms.uLayers.value,idx=[];for(let i=0;i<8;i++){const n=vxCursor++,y=n%6===5?(vxFar++%(VH>>1)):clamp((cy2>>1)-24,0,(VH>>1)-48)+(n-Math.floor(n/6))%48;idx.push(y);L[i]=y;}drawQuad(vxPass,rt.vxS);copyLayers(rt.vxS,vxVol,8,128,idx);if(frameNo%2===0)genMips(vxVol.texture);}
}
/* 以剪裁限制繪製區域（gl_FragCoord 仍為整張座標） */
function drawQuadRect(m,t,w,h,W,H){t.viewport.set(0,0,W,H);t.scissor.set(0,0,w,h);t.scissorTest=true;drawQuad(m,t);t.scissorTest=false;}
/* LPV 式光傳播：CPU 上以廣度優先傳播天空可見度與燈光，再上傳為 3D 紋理 */
const lpvField={w:40,h:28,d:40,job:null,dirty:true,last:0,tex:null,origin:null};
function* lpvBake(ox,oy,oz){const {w,h,d}=lpvField,P=w*h,N=P*d,c=new Uint8Array(N*4),op=new Uint8Array(N),qd=new Uint8Array(N),Q=new Int32Array(N);let hd=0,tl=0;const push=i=>{if(!qd[i]){qd[i]=1;Q[tl++%N]=i;}},lights=[];
 for(let z=0;z<d;z++){for(let x=0;x<w;x++){let ex=true;for(let y=h;y<h+30&&ex;y++)if(T_OPAQUE[getWorldBlock(ox+x,oy+y,oz+z)])ex=false;for(let y=h-1;y>=0;y--){const b=getWorldBlock(ox+x,oy+y,oz+z),i=z*P+y*w+x;if(T_OPAQUE[b]){op[i]=1;ex=false;}else if(isFoliage(b)&&ex&&rand3(x,y,z,3)>.5)ex=false;if(b===BLOCK.LAVA)lights.push([i,b]);if(ex){c[i*4+3]=190;push(i);}if(luminousBlocks.has(b))lights.push([i,b]);}}if(z%4===3)yield;}
 for(const [i,b] of lights){const [hex,pw]=luminousBlocks.get(b)??plLava,k=Math.min(1,pw/110),o=i*4;c[o]=(hex>>16&255)*k;c[o+1]=(hex>>8&255)*k;c[o+2]=(hex&255)*k;op[i]=0;push(i);}
 let n=0;const st=[1,-1,w,-w,P,-P];while(hd<tl){const i=Q[hd++%N],s=i*4;qd[i]=0;const x=i%w,y=(i/w|0)%h,z=i/P|0,ok=[x<w-1,x>0,y<h-1,y>0,z<d-1,z>0];for(let k=0;k<6;k++){if(!ok[k])continue;const j=i+st[k];if(op[j])continue;const t=j*4;let ch=false;for(let q=0;q<4;q++){const v=c[s+q]-(q===3?22:25);if(v>c[t+q]){c[t+q]=v;ch=true;}}if(ch)push(j);}if(++n%1500===0)yield;}
 return{c,o:[ox,oy,oz]};}
function lpvStep(now){const f=lpvField;if(cfg.gi!=='lpv'||chunks.size<4)return;if(!f.tex){f.tex=new THREE.Data3DTexture(new Uint8Array(f.w*f.h*f.d*4),f.w,f.h,f.d);f.tex.minFilter=f.tex.magFilter=LF;f.tex.needsUpdate=true;U.uLpv.value=f.tex;U.uLpvS.value.set(f.w,f.h,f.d);}
 if(!f.job){if(now-f.last<300)return;const q=(v,n)=>Math.floor(v/B/4)*4-(n>>1),o=[q(camera.position.x,f.w),q(camera.position.y,f.h),q(camera.position.z,f.d)];if(!f.dirty&&f.origin&&o.every((v,i)=>v===f.origin[i]))return;f.dirty=false;f.last=now;f.job=lpvBake(...o);}
 const t=performance.now();while(performance.now()-t<2){const r=f.job.next();if(r.done){f.tex.image.data.set(r.value.c);f.tex.needsUpdate=true;f.origin=r.value.o;U.uLpvO.value.set(...r.value.o);U.uLpvReady.value=1;f.job=null;return;}}}
/* ───── 平面反射與反射探針（前向著色） ───── */
const reflCam=new THREE.PerspectiveCamera(),bgPass=pass(COMMON+SKY_SAMPLE+`uniform mat4 uInv;void main(){vec4 p=uInv*vec4(vq*2.-1.,1.,1.);gl_FragColor=vec4(sampleSky(normalize(p.xyz/p.w),0.),1.);}`,{uInv:u(new THREE.Matrix4())});reflCam.layers.set(LAYER_SHADOW);
function forwardRender(cam,target,face,clip){_m.copy(cam.matrixWorld);_m.elements[12]=_m.elements[13]=_m.elements[14]=0;bgPass.uniforms.uInv.value.multiplyMatrices(_m,cam.projectionMatrixInverse);renderer.setRenderTarget(target,face);renderer.clear(true,true,false);drawQuad(bgPass,target,face);U.uForward.value=1;U.uClipY.value=clip;const e=U.uEye.value.clone();U.uEye.value.setFromMatrixPosition(cam.matrixWorld);renderer.render(scene,cam);U.uEye.value.copy(e);U.uForward.value=0;U.uClipY.value=-9999;}
function planarReflection(){
 U.uReflOn.value=0;if(!cfg.planar||cfg.waterRt||U.uSub.value)return;let best=null,bc=0;const p=camera.position;for(const c of chunks.values()){if(Math.hypot(c.group.position.x+32-p.x,c.group.position.z+32-p.z)>160)continue;for(const [h,s] of c.waterSurfaces)if(p.y>h&&s.count>bc){bc=s.count;best=h;}}if(best===null)return;
 reflCam.copy(camera,false);reflCam.layers.set(LAYER_SHADOW);reflCam.matrixAutoUpdate=false;const r=new THREE.Matrix4().makeScale(1,-1,1);r.elements[13]=2*best;reflCam.matrixWorld.multiplyMatrices(r,camera.matrixWorld);/* 翻轉 X 以維持三角形方向，取樣時矩陣已包含 */reflCam.matrixWorld.multiply(new THREE.Matrix4().makeScale(1,-1,1));reflCam.matrixWorldInverse.copy(reflCam.matrixWorld).invert();reflCam.matrixWorldAutoUpdate=false;reflCam.projectionMatrix.copy(camera.projectionMatrix);reflCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
 forwardRender(reflCam,rt.refl,0,best+.05);U.uReflM.value.multiplyMatrices(reflCam.projectionMatrix,reflCam.matrixWorldInverse);U.uReflY.value=best;U.uReflOn.value=1;
}
function probeStep(now){U.uProbeOn.value=cfg.probe&&probeRT?1:0;if(!cfg.probe||!probeRT)return;if(probeFace===0&&!probeDirty&&now-lastProbe<900&&probeRT.ready)return;if(probeFace===0){probeCam.position.copy(camera.position);probeCam.updateMatrixWorld(true);probeDirty=false;lastProbe=now;}const c=probeCam.children[probeFace];c.layers.set(LAYER_SHADOW);probeRT.texture.generateMipmaps=probeFace===5;forwardRender(c,probeRT,probeFace,-9999);probeFace=(probeFace+1)%6;if(!probeFace)probeRT.ready=true;U.uProbeOn.value=probeRT.ready?1:0;}
/* ───── 區域光源選取 ───── */
/* 手電筒照到的牆面會反光：在光斑處放一個弱的光源，照亮周圍與手 */const torchB={x:0,y:0,z:0,p:0,c:new THREE.Color(1,.92,.78)};
const heldLight={on:0,color:new THREE.Color(),power:0},flashLights=[];
const plAll=[],plTop=[];let plN=0,plF=-9;const plLava=[0xff5a18,60,1.1],plCmp=(a,b)=>b.w-a.w;
const plAdd=(n,x,y,z,r,c,pw,s)=>{U.uLPos.value[n].set(x,y,z,r);U.uLCol.value[n].set(c.r*pw,c.g*pw,c.b*pw,s);};
/** 挑出最亮、最近的燈；清單每 3 幀更新一次，閃爍與開槍的光仍每幀計算 */
function pickLights(t){
 const p=camera.position,R=Math.min(cfg.viewDistance,210),cap=Math.min(cfg.lights,MAX_LIGHTS);
 if(frameNo-plF>=3||frameNo<plF){plF=frameNo;plN=0;for(const c of chunks.values()){if(!c.lights.length||Math.hypot(c.group.position.x+32-p.x,c.group.position.z+32-p.z)>R+46)continue;for(const l of c.lights){const d=l.type===BLOCK.LAVA?plLava:luminousBlocks.get(l.type),x=(l.x+.5)*B,y=(l.y+d[2])*B,z=(l.z+.5)*B,q=(x-p.x)**2+(y-p.y)**2+(z-p.z)**2;if(q>=R*R)continue;/* 看不到的洞室裡的光源排到後面，名額留給看得到的 */const hid=!((c.vis??511)>>Math.min(8,Math.max(0,l.y-MIN_Y>>4))&1);const e=plAll[plN]??=({w:0,x:0,y:0,z:0,d:null,type:0});plN++;e.w=d[1]/(q+60)*(hid?.12:1);e.x=x;e.y=y;e.z=z;e.d=d;e.type=l.type;}}
  plTop.length=plN;for(let i=0;i<plN;i++)plTop[i]=plAll[i];plTop.sort(plCmp);}
 let n=0;
 if(heldLight.power>0&&n<cap)plAdd(n++,p.x+Math.cos(camera.rotation.y)*1.2,p.y-.8,p.z-Math.sin(camera.rotation.y)*1.2,48,heldLight.color,heldLight.power,.5);
 if(torchB.p>.05&&n<cap)plAdd(n++,torchB.x,torchB.y,torchB.z,72,torchB.c,torchB.p,1.6);
 for(const f of flashLights)if(n<cap)plAdd(n++,f.x,f.y,f.z,f.r,f.c,f.p,1);
 for(let i=0;i<plTop.length&&n<cap;i++){const {x,y,z,d,type}=plTop[i],fl=d[0]===0xffd48a||d[0]===0x9be6ed||type===BLOCK.LAMP?1:.88+.12*Math.sin(t*9+x*1.3)*Math.sin(t*13.7+z)+.05*Math.sin(t*27+x);_col.setHex(d[0]);plAdd(n++,x,y,z,56,_col,d[1]*.55*fl,type===BLOCK.TORCH?.45:1.4);}
 U.uLCount.value=n;
}
const _col=new THREE.Color(),_unj=new THREE.Matrix4(),_savP=new THREE.Matrix4();
/* ───── 太陽、月亮、天空亮度 ───── */
const weather={kind:'clear',rain:0,cloud:.42,target:'clear',wet:0,snow:0,flash:0,until:0,ash:0,mist:0,fog:1};
function sunState(){
 const a=dim?-1.9:(dayClock/86400-.25)*Math.PI*2,sd=U.uTrueSun.value.set(Math.cos(a),Math.sin(a)*.88,Math.sin(a)*.475).normalize(),y=sd.y;
 const day2=smooth(y,-.1,.16);U.uDay.value=day2;const over=smooth(U.uCloud.value,.62,.97);
 if(y>-.035){const m=1/(Math.max(y,0)+.055),k=3.3*smooth(y,-.03,.09)*(1-over*.93);U.uSunE.value.setRGB(k*Math.exp(-m*.045),k*Math.exp(-m*.098),k*Math.exp(-m*.205));U.uSunDir.value.copy(sd);if(sd.y<.035){U.uSunDir.value.y=.035;U.uSunDir.value.normalize();}}
 else{const k=.055*smooth(-y,.035,.16)*(1-over*.9);U.uSunE.value.setRGB(k*.62,k*.78,k*1.12);U.uSunDir.value.copy(sd).negate();if(U.uSunDir.value.y<.05){U.uSunDir.value.y=.05;U.uSunDir.value.normalize();}}
 if(U.uCave.value>.99){/* 地底深處：陽光要穿過的岩層已超出陰影圖範圍，直射光淡出為零，陰影圖也就不必再畫 */const p=camera.position,q=(Math.min(column(Math.floor(p.x/B),Math.floor(p.z/B)).h,SEA)-p.y/B)*B/U.uSunDir.value.y;U.uSunE.value.multiplyScalar(1-smooth(q,110,300));}
}
/* ───── 主流程 ───── */
const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b);}return r;};
const _view=new THREE.Matrix4(),_pj=new THREE.Matrix4(),_pvpPrev=new THREE.Matrix4(),_jt=new THREE.Matrix4(),prevRot=new THREE.Quaternion(),prevPos=V3();let prevFov=0;
const LUTS={natural:[[.012,.012,.02],[1.02,1,.97]],film:[[.0,.03,.045],[1.06,1,.9]],cold:[[.0,.012,.05],[.94,1,1.08]],warm:[[.03,.012,.0],[1.08,1,.88]],noir:[[0,0,0],[1,1,1]],vivid:[[.0,.0,.012],[1.03,1.02,1]]};
const post={focus:30,hurt:0,zoom:0};
/* ───── 靈活資源調度：依實測的處理器與顯示卡時間分配工作 ─────
   等級 0 全開；1～3 逐步放寬看不太出來的項目（遠處陰影更新率、草的距離、視差步數、碎塊上限），有餘裕就升回去 */
const sched={lv:0,cpu:6,budget:5,hold:0};
function schedApply(){const l=cfg.sched?sched.lv:0;U.uPom.value=cfg.texStyle==='pixel'?0:Math.round(cfg.pom*[1,.75,.6,.45][l]);grassMat.uniforms.uGrassDist.value=cfg.grass*[1,.9,.75,.6][l];}
/** 每幀結束時更新：處理器忙就少做背景工作，閒著就多做 */
/* ───── 幀率上限與垂直同步 ─────
   垂直同步開：跟著螢幕更新（requestAnimationFrame），每次更新只換一張完整的畫面。
   垂直同步關：不等螢幕更新就算下一幀，操作延遲較低；瀏覽器最後仍由合成器出圖，能看到的張數不會超過螢幕更新率。 */
const pace={hz:60,next:0,wait:false,q:[],lat:0,eta:0,raf:0,mc:new MessageChannel(),
 /** 補幀設為開啟時要靠螢幕更新來排時間，所以固定同步；選單、背景分頁也走同步以省電 */
 sync(){return dx.on||cfg.vsync||cfg.frameGen==='on'||document.hidden||holding||!playing();},
 /** 這次更新要不要算圖。上限達到或超過螢幕更新率時不必限制 */
 ok(now){if(dx.on){pace.hz=dx.pace();/* 顯示程式還沒收下的張數到了上限（dx.ahead）就先不算：多算的會被丟掉，白白佔用顯示卡。超過 80 毫秒沒有回報就照常繼續 */const go=dx.ack<0||dx.n-dx.ack<(dx.x.a||(dx.fgN()?2:dx.ahead)/* 補幀時顯示卡已經很忙，多送只會增加延遲 */)||now-dx.sentT>80;if(!go){dx.flow.hold=pace.blk=true;dx.c.ack++;}return go;}const c=cfg.fpsCap||(window.NyankoDesk?.info.unlock&&pace.sync()?pace.hz:0);if(!c||pace.sync()&&c>=pace.hz*.97)return true;const iv=1000/c,tol=pace.sync()?500/pace.hz:.2;if(now<pace.next-tol)return false;pace.next=now-pace.next>iv*2?now+iv:pace.next+iv;return true;},
 /** 實驗（只在自動測試開啟）：被張數上限擋下後，一收到回報就先算，不等下一次更新；下一次更新只負責送出 */
 pre:false,busy:false,early(){if(!dx.x.e||pace.pre||!pace.blk||!pace.low()||dx.n-dx.ack>=(dx.x.a||dx.ahead))return;pace.blk=false;pace.busy=true;const n=frameNo;pace.raf=performance.now();try{pace.vw();}finally{pace.busy=false;}pace.pre=frameNo!==n;},blk:false,
 schedule(){if(pace.busy)return;if(pace.sync()){if(!pace.low())pace.drop();requestAnimationFrame(pace.low()||dx.on?pace.vs:frame);}else if(!pace.wait){pace.wait=true;pace.mc.port2.postMessage(0);}},
 /* ───── 低延遲：做法比照 NVIDIA Reflex 的原理，不讓算好的畫面在顯示卡排隊，並盡量晚一點才讀取操作 ───── */
 low:()=>(dx.on?cfg.reflex!=='off':cfg.lowLat!=='off'&&!fg.run&&cfg.frameGen!=='on')&&!holding&&playing(),
 /** 回收已完成的幀，順便量「讀取操作 → 顯示卡算完」的時間 */
 reap(now){const q=pace.q;while(q.length&&(!q[0]||gl.getSyncParameter(q[0],gl.SYNC_STATUS)===gl.SIGNALED)){const f=q.shift();if(f){if(f.t0)pace.lat+=(now-f.t0-pace.lat)*.08;gl.deleteSync(f);}}return q.length;},
 mark(t0){if(stopped||gl.isContextLost())return;const f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);if(f){f.t0=t0;/* 估計這一幀何時算完：顯示卡要先做完前面的 */pace.eta=Math.max(performance.now(),pace.q.length?pace.eta:0)+gpuT.ms;pace.q.push(f);if(pace.q.length>8)gl.deleteSync(pace.q.shift());}gl.flush();},
 /** 同步模式：上一幀還沒算完就先等；「最低」再把開始時間往後延到剛好趕得上下一次螢幕更新 */
 vs(t){pace.raf=t;if(pace.pre){pace.pre=false;pace.blk=false;requestAnimationFrame(pace.vs);return;}pace.blk=false;if(!pace.low()){pace.drop();const a=performance.now(),n=frameNo;frame(t);if(dx.on&&frameNo!==n){dx.c.ren++;dx.c.js+=performance.now()-a;}return;}pace.vw();},
 vw(){if(stopped)return;const now=performance.now(),el=now-pace.raf,per=1000/pace.hz,busy=pace.reap(now);let left=0;/* 只等到「現在開始準備，剛好接上顯示卡空出來」為止；超過 250 毫秒就不再等，以免卡死 *//* 「開啟」只保證不排隊，不犧牲幀率；「最低」才等到剛好接上 *//* DLSS 模式改由顯示程式的回報控制張數（dx.ahead）；同步物件的狀態常常晚很多才更新，再等一次只會讓顯示卡閒著 */if(el<250&&(busy>1&&(!dx.on||dx.x.of)||cfg.lowLat==='max'&&!dx.on&&busy&&now<pace.eta-sched.cpu-.4))left=.3;
  if(cfg.lowLat==='max'&&!dx.on&&!left&&gpuT.ms>0)left=per-(sched.cpu+gpuT.ms)*1.12-1.6-el;
  if(left>.25){if(left>5)setTimeout(pace.vw,left-4);else{pace.mc.port2.postMessage(1);}return;}
  const t0=performance.now(),n=frameNo;frame(pace.raf);if(frameNo!==n){if(dx.on){const c=dx.c;c.ren++;c.js+=performance.now()-t0;c.fw+=el;if(el>1)c.fen++;}pace.mark(t0);}},
 drop(){for(const f of pace.q)if(f)gl.deleteSync(f);pace.q.length=0;},
 /** 不同步時的迴圈：最多讓顯示卡排隊兩幀，避免工作堆積造成延遲或中斷連線 */
 pump(){pace.wait=false;if(stopped)return;if(pace.sync()){pace.schedule();return;}const now=performance.now(),q=pace.q;pace.reap(now);
  /* 低延遲：等顯示卡快做完上一幀，才開始讀操作、準備下一幀 */const early=q.length===1&&cfg.lowLat==='max'&&gpuT.ms>0&&now<pace.eta-sched.cpu-.4;
  const left=cfg.fpsCap?pace.next-now:0;if(q.length>1||early||left>.2){pace.wait=true;if(left>6)setTimeout(pace.pump,left-5);else pace.mc.port2.postMessage(0);return;}
  frame(now);pace.mark(now);},
 /** 開機時還沒開始算圖，量到的就是螢幕更新率 */
 probe(){const D=window.NyankoDesk?.info;if(D?.unlock){pace.hz=clamp(Math.round(D.hz),30,500);return Promise.resolve();}return new Promise(done=>{const L=[];let l=0,n=0;const end=()=>{if(L.length>5){L.sort((a,b)=>a-b);pace.hz=clamp(Math.round(1000/L[L.length>>1]),30,500);}done();},to=setTimeout(end,900),f=t=>{if(l&&t>l)L.push(t-l);l=t;if(++n<16)requestAnimationFrame(f);else{clearTimeout(to);end();}};requestAnimationFrame(f);});}};
pace.mc.port1.onmessage=e=>{if(e.data===1)pace.vw();else pace.pump();};
/** 實際要追的幀率：不超過上限；同步時也不必超過螢幕更新率 */
const goalFps=()=>Math.max(30,Math.min(cfg.targetFps,cfg.fpsCap||1e9,cfg.vsync||dx.on?pace.hz:1e9));
function schedCpu(ms,bg){sched.cpu=mix(sched.cpu,Math.max(0,ms-bg),.08);sched.budget=cfg.sched?clamp(1000/Math.min(goalFps(),120)*.7-sched.cpu,1.5,9):5;}
function schedSet(l){l=clamp(l,0,3);if(l===sched.lv)return;sched.lv=l;gpuT.n=0;schedApply();}
/* ───── 顯示卡計時：量每一段實際花的時間，供動態解析度與效能面板使用 ───── */
const gpuT={ext:gl.getExtension('EXT_disjoint_timer_query_webgl2'),ms:0,sec:{},q:[],free:[],cur:null,f:null,on:true,n:0};
function sec(name){const T=gpuT;if(!T.f)return;if(T.cur){gl.endQuery(T.ext.TIME_ELAPSED_EXT);T.cur=null;}if(name){const q=T.free.pop()??gl.createQuery();gl.beginQuery(T.ext.TIME_ELAPSED_EXT,q);T.f.push([name,q]);T.cur=q;}}
/** 每幀開始：回收已完成的結果；不等待顯示卡 */
function gpuBegin(){const T=gpuT;if(!T.ext||gl.isContextLost())return;while(T.q.length){const f=T.q[0],l=f[f.length-1][1];if(!gl.getQueryParameter(l,gl.QUERY_RESULT_AVAILABLE))break;T.q.shift();const bad=gl.getParameter(T.ext.GPU_DISJOINT_EXT);let s=0;const S={};for(const [n,q] of f){const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;s+=v;S[n]=(S[n]||0)+v;T.free.push(q);}
  if(!bad&&s>0&&s<2000){const k=T.n++<8?.5:dx.on&&!dx.x.tq?.3:.12;T.ms=mix(T.ms||s,s,k);for(const n in T.sec)if(!(n in S))S[n]=0;for(const n in S)T.sec[n]=mix(T.sec[n]??S[n],S[n],k);}}
 /* 每 4～8 幀量一次就夠；查詢會和顯示卡行程同步，不能每幀做 */T.f=T.q.length<2&&(cfg.dynRes||cfg.perf||cfg.sched)&&frameNo%(/* DLSS 模式要和顯示程式搶顯示卡，計時查詢放慢到剛好夠用 */dx.on&&T.n>=12&&!dx.x.tq?cfg.perf?16:40:cfg.perf||T.n<12?4:8)===0?[]:null;}
function gpuEnd(){sec(null);if(gpuT.f?.length)gpuT.q.push(gpuT.f);gpuT.f=null;}
/** 一次設定多個 uniform */
function Pu(p,o){for(const k in o){const v=p.uniforms[k];if(v.value&&v.value.isVector2)v.value.set(o[k][0],o[k][1]);else v.value=o[k];}return p;}
const depthSrc={t:null,f:null,b:null};
/** 把不透明場景的深度複製到半透明目標（目前已綁定 rt.hdr） */
/** 半透明物件。有玻璃時先畫水，再畫後排玻璃，各存回背景一次；前面的玻璃才看得到後面的水與玻璃 */
const WATERS=()=>[waterMat,farWater,hallWater];
function drawTrans(){if(!glassN){renderer.render(transparentScene,camera);return;}
 const m=camera.layers.mask,snap=()=>{drawQuad(Pu(copyPass,{uCur:rt.hdr.texture}),rt.scene);renderer.setRenderTarget(rt.hdr);};
 camera.layers.set(LAYER_WATER);renderer.render(transparentScene,camera);snap();
 if(uGlass.uGlOn.value){uGlass.uPeel.value=1;camera.layers.set(LAYER_GLASS);renderer.render(transparentScene,camera);uGlass.uPeel.value=0;snap();}
 camera.layers.mask=m;const W=WATERS();for(const w of W)w.visible=false;try{renderer.render(transparentScene,camera);}finally{for(const w of W)w.visible=true;}}
/** 手上的玻璃最後畫，背景取整個畫好的場景 */
function drawHandGlass(){if(hand.mesh?.material!==glassHand||!handScene.visible||post.zoom>=.5)return;const m=camera.layers.mask;drawQuad(Pu(copyPass,{uCur:rt.hdr.texture}),rt.scene);renderer.setRenderTarget(rt.hdr);camera.layers.set(LAYER_GLASS);gl.depthRange(0,.3);renderer.render(handScene,camera);gl.depthRange(0,1);camera.layers.mask=m;}
function copyDepth(){const d=renderer.properties.get(depthSrc.t).__webglTexture;if(!d)return;const s=depthSrc;s.f??=gl.createFramebuffer();const F=gl.READ_FRAMEBUFFER,o=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);gl.bindFramebuffer(F,s.f);if(s.b!==d){s.b=d;gl.framebufferTexture2D(F,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,d,0);}
 gl.blitFramebuffer(0,0,view.RW,view.RH,0,0,view.RW,view.RH,gl.DEPTH_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(F,o);}
function renderFrame(now,dt){
 frameNo++;renderer.info.reset();const t=now/1000%36000;U.uFrame.value=frameNo;U.uTime.value=t;
 camera.updateMatrixWorld(true);scene.updateMatrixWorld();crowdStep();
 const sameView=prevPos.distanceToSquared(camera.position)<1e-7&&prevRot.angleTo(camera.quaternion)<1e-5&&prevFov===camera.fov;still=sameView?still+1:0;prevPos.copy(camera.position);prevRot.copy(camera.quaternion);prevFov=camera.fov;
 const {RW,RH,PW,PH,W,H}=view,tmp=temporalOn();
 const ton=histOn||taaKeep?1:0,ph=clamp(Math.ceil(8/view.scale**2),16,72),i=frameNo%ph+1,jx=tmp?halton(i,2)-.5:0,jy=tmp?halton(i,3)-.5:0;
 _view.copy(camera.matrixWorldInverse);_view.elements[12]=_view.elements[13]=_view.elements[14]=0;_pj.copy(camera.projectionMatrix);const unj=_unj.copy(_pj);_pj.elements[8]-=2*jx/RW;_pj.elements[9]-=2*jy/RH;
 U.uJitter.value.set(jx/RW,jy/RH);U.uRes.value.set(RW,RH);U.uNF.value.set(camera.near,camera.far);U.uEye.value.copy(camera.position);
 U.uProj.value.copy(_pj);U.uIProj.value.copy(_pj).invert();U.uView.value.copy(_view);U.uVPR.value.multiplyMatrices(_pj,_view);U.uIVP.value.copy(U.uVPR.value).invert();
 VELU.uNow.value.multiplyMatrices(unj,_view);if(!ton){_pvpPrev.multiplyMatrices(unj,_view);U.uPrevEye.value.copy(camera.position);}
 VELU.uOld.value.copy(_pvpPrev);_jt.identity();_jt.elements[12]=2*jx/RW;_jt.elements[13]=2*jy/RH;U.uPVP.value.multiplyMatrices(_jt,_pvpPrev);
 {const w=waterAtPoint(camera.position.x,camera.position.y,camera.position.z),k=w!==null?1:lavaAtPoint(camera.position.x,camera.position.y,camera.position.z)!==null?2:0;if(k!==U.uSub.value)resetHistory();U.uSub.value=k;U.uSubY.value=k===1?waterSurf(camera.position.x,camera.position.y,camera.position.z)??w:0;}
 sunState();pickLights(t);glassBox(now);advanceAtlas(cfg.tile>512?1:cfg.tile>256?2:4);if(chunks.size<30)voxelUploadStep(6,12);else if(voxEdit||bgMs<sched.budget*.4||++voxWait>3){voxWait=0;voxelUploadStep(3,sched.budget*.4);}lpvStep(now);rtStep();
 gpuBegin();sec('探針與水面');if(frameNo<8||frameNo%(LITE?6:3)===0)drawQuad(skyPass,rt.sky);
 stepSwe(dt);updateVolumes(1);sec('陰影圖');caveStep();renderShadows();probeStep(now);planarReflection();
 handFit();sec('場景');
 const saved=_savP.copy(camera.projectionMatrix);camera.projectionMatrix.copy(_pj);
 renderer.setRenderTarget(gbuf);renderer.setClearColor(0,0);renderer.clear(true,true,false);
 /* 手機顯示卡自己會剔除被擋住的像素，先畫一次深度只是把頂點算兩遍 */caveHide();if(!LITE){const m=camera.layers.mask;camera.layers.set(LAYER_PRE);scene.overrideMaterial=preOpq;renderer.render(scene,camera);scene.overrideMaterial=null;camera.layers.mask=m;}
 renderer.render(scene,camera);caveShow();
 if(handScene.children.length&&handScene.visible&&post.zoom<.5){gl.depthRange(0,.3);renderer.render(handScene,camera);gl.depthRange(0,1);}
 velocityPass(handScene.children.length&&handScene.visible&&post.zoom<.5);
 const h=histFlip,h1=1-h,on=histOn?1:0;
 sec('陽光與間接光');drawQuad(sunPass,rt.sun);drawQuad(znPass,rt.zn[h]);
 giPass.uniforms.uPrevLit.value=litMRT[h1].texture[0];giPass.uniforms.uPrevOn.value=on;drawQuad(giPass,rt.giRaw);
 const gs=[view.GW,view.GH],pt=cfg.gi==='pt';drawQuad(Pu(temporalPass,{uCur:rt.giRaw.texture,uHist:rt.giH[h1].texture,uZN:rt.zn[h].texture,uPZN:rt.zn[h1].texture,uOn:on,uMaxH:pt?250:cfg.gi==='rtgi'||cfg.gi==='ssgi'?40:14,uGRes:gs}),rt.giH[h]);
 let gi=rt.giH[h],s=0;const its=cfg.gi==='rtgi'||pt?4:cfg.gi==='ssgi'?3:2;for(let k=0;k<its;k++){drawQuad(Pu(atrousPass,{uCur:gi.texture,uZN:rt.zn[h].texture,uStep:1<<k,uPT:pt?1:0}),rt.giS[s]);gi=rt.giS[s];s=1-s;}
 sec('光照與反射');entStep();const lit=litMRT[h];drawQuad(Pu(lightPass,{uGi:gi.texture,uZN:rt.zn[h].texture,uGRes:gs,uAoS:cfg.aoStrength}),lit);
 let litTex=lit.texture[0];
 if(cfg.sss){drawQuad(Pu(sssPass,{uCur:litTex,uAux:lit.texture[1],uDir:[1,0]}),rt.scene);drawQuad(Pu(sssPass,{uCur:rt.scene.texture,uAux:lit.texture[1],uDir:[0,1]}),rt.sss);litTex=rt.sss.texture;}
 drawQuad(Pu(reflPass,{uLit:litTex,uRefSrc:litTex,uAux:lit.texture[1]}),rt.refRaw);drawQuad(Pu(refTemporal,{uCur:rt.refRaw.texture,uHist:rt.refH[h1].texture,uOn:on,uGRes:[view.FW,view.FH]}),rt.refH[h]);
 sec('霧與雲');
 compPass.uniforms.uFarOn.value=farOn()?1:0;U.uHallR.value=hallRim();compPass.uniforms.uCld2.value=cfg.clouds==='2d'?1:0;const fog=U.uSub.value===1&&cfg.fog==='froxel'?'froxel':U.uSub.value?'height':cfg.fog;U.uFogMode.value=fog==='off'?0:fog==='depth'?1:2;U.uFroxOn.value=fog==='froxel'?1:0;
 _b.copy(U.uTrueSun.value.y>-.05?U.uTrueSun.value:U.uSunDir.value).applyMatrix4(_view);const sz=-_b.z;_c.copy(_b).applyMatrix4(unj);const sx=_c.x*.5+.5,sy=_c.y*.5+.5;if(sz>.05){volPass.uniforms.uEpC.value.set(sx,sy);godPass.uniforms.uSunUV.value.set(sx,sy);}
 if(fog==='froxel'){drawQuad(Pu(froxPass,{uHist:rt.frox[h1].texture,uOn:ton}),rt.frox[h]);drawQuad(Pu(froxInt,{uCur:rt.frox[h].texture}),rt.froxG);drawQuad(froxInt2,rt.froxI);}
 const vol=fog==='raymarch'||fog==='epipolar';if(vol){if(fog==='epipolar')drawQuad(epiPass,rt.epi);drawQuad(volPass,rt.vol);drawQuad(Pu(volBlur,{uCur:rt.vol.texture,uD:[2/RW,0]}),rt.volB);drawQuad(Pu(volBlur,{uCur:rt.volB.texture,uD:[0,2/RH]}),rt.vol);drawQuad(Pu(volTemp,{uCur:rt.vol.texture,uHist:rt.volH[h1].texture,uOn:ton}),rt.volH[h]);compPass.uniforms.uVol.value=rt.volH[h].texture;}
 const cl=cfg.clouds==='volumetric'&&!U.uSub.value;if(cl)drawQuad(Pu(cloudPass,{uHist:rt.cloud[h1].texture,uHistOn:on}),rt.cloud[h]);
 drawQuad(Pu(compPass,{uLit:litTex,uAux:lit.texture[1],uRef:rt.refH[h].texture,uRefOn:1,uCld:rt.cloud[h].texture,uCldOn:cl?1:0,uVolOn:vol?1:0}),rt.scene);
 /* 半透明：水、玻璃、粒子、外框 */sec('水與粒子');
 uOpaque.uScene.value=rt.scene.texture;glassRefStep();drawQuad(Pu(copyPass,{uCur:rt.scene.texture}),rt.hdr);renderFluid();renderer.setRenderTarget(rt.hdr);copyDepth();drawTrans();drawHandGlass();
 camera.projectionMatrix.copy(saved);sdsmStep();
 sec('超解析與後製');let cur=rt.hdr.texture;
 if(tmp&&(!dx.on||shotRequest&&dxShotN>0)){drawQuad(Pu(taaPass,{uCur:cur,uHist:rt.taa[h1].texture,uOn:ton,uStill:pt?still:0,uSrc:[RW,RH],uDst:[PW,PH],uPZN:rt.zn[h1].texture,uZok:on,uGRes:[view.GW,view.GH]}),rt.taa[h]);cur=rt.taa[h].texture;}
 let pi=0;const chain=p=>{drawQuad(p,rt.post[pi]);cur=rt.post[pi].texture;pi=1-pi;};
 if(cfg.dof&&!U.uSub.value)chain(Pu(dofPass,{uCur:cur,uFocus:post.focus,uApt:3.2+post.zoom*26}));
 if(cfg.motionBlur>0&&on&&!sameView)chain(Pu(mbPass,{uCur:cur,uAmt:cfg.motionBlur*Math.min(1.5,.016/Math.max(dt,.004))*1.6}));
 let src=cur,sw=PW,shh=PH;const bn=LITE?5:7;for(let k=0;k<bn;k++){drawQuad(Pu(bloomDown,{uCur:src,uT:[1/sw,1/shh],uFirst:k?0:1}),rt.bloom[k]);src=rt.bloom[k].texture;sw=rt.bloom[k].width;shh=rt.bloom[k].height;}
 let bu=rt.bloom[bn-1];for(let k=bn-2;k>=0;k--){drawQuad(Pu(bloomUp,{uCur:bu.texture,uBase:rt.bloom[k].texture,uT:[1/bu.width,1/bu.height]}),rt.bloomU[k]);bu=rt.bloomU[k];}
 const sunIn=sz>.05&&sx>-.3&&sx<1.3&&sy>-.3&&sy<1.3&&!U.uSub.value;if(cfg.godrays&&sunIn)drawQuad(Pu(godPass,{uCur:rt.bloom[1].texture}),rt.god);
 if(cfg.flare)drawQuad(Pu(flarePass,{uBloomHi:rt.bloom[2].texture}),rt.flare);
 drawQuad(Pu(lumPass,{uCur:rt.bloom[1].texture,uHist:rt.lum[h1].texture,uDt:dt,uOn:ton}),rt.lum[h]);
 const lut=LUTS[cfg.lut]??LUTS.natural,f=finalPass.uniforms;f.uLift.value.set(...lut[0]);f.uGain.value.set(...lut[1]);
 drawQuad(Pu(finalPass,{uCur:cur,uBloom:rt.bloomU[0].texture,uBloomHi:rt.bloom[2].texture,uLum:rt.lum[h].texture,uBloomK:cfg.bloom,uGodK:cfg.godrays&&sunIn?.32*sz:0,uFlareK:cfg.flare?1:0,uCA:dx.on?0:cfg.ca,uVig:cfg.vignette,uExp:cfg.exposure,uSat:cfg.lut==='noir'?0:cfg.saturation*(cfg.lut==='vivid'?1.12:.9),uCon:cfg.contrast,uTemp:cfg.temperature,uSunVis:sunIn&&!sunBlocked&&U.uTrueSun.value.y>0?(1-smooth(U.uCloud.value,.6,.9))*sz:0,uHurt:post.hurt}),rt.ldr[0]);
 let ld=rt.ldr[0].texture;
 if(dx.on){/* 交給 DLSS；拍照時先累積 20 幀把鋸齒去掉 */}
 else if(cfg.aa==='fxaa'){drawQuad(Pu(fxaaPass,{uCur:ld,uT:[1/PW,1/PH]}),rt.ldr[1]);ld=rt.ldr[1].texture;}
 else if(cfg.aa==='smaa'){smaaRes.value.set(1/PW,1/PH);renderer.setRenderTarget(rt.smaaE);renderer.clear(true,false,false);smaaEdge.uniforms.tDiffuse.value=ld;drawQuad(smaaEdge,rt.smaaE);drawQuad(smaaWeight,rt.smaaW);smaaBlend.uniforms.tColor.value=ld;drawQuad(smaaBlend,rt.ldr[1]);ld=rt.ldr[1].texture;}
 let iw=PW,ih=PH;if(!dx.on&&cfg.upscaler==='fsr'&&PW<W){drawQuad(Pu(easuPass,{uCur:ld,uIn:[PW,PH]}),rt.up);ld=rt.up.texture;iw=W;ih=H;}
 if(dx.on)dxPresent(ld,unj,_view,ton,jx,jy,handScene.children.length&&handScene.visible&&post.zoom<.5);else drawQuad(Pu(outPass,{uCur:ld,uIn:[iw,ih],uSharp:cfg.sharpen,uGrain:fg.run?0:cfg.grain}),fg.run?fg.target():null);if(fg.run){sec('補幀');fg.present(h1,ton,dt);}gpuEnd();
 if(shotRequest&&dx.on){if(++dxShotN>20){const cb=shotRequest;shotRequest=null;dxShotN=0;dxShot(ld,cb);}}
 else if(shotRequest){const cb=shotRequest;shotRequest=null;renderer.domElement.toBlob(cb,'image/png');}
 _pvpPrev.multiplyMatrices(unj,_view);U.uPrevEye.value.copy(camera.position);histOn=true;taaKeep=false;histFlip=h1;
}
let sunBlocked=false;
