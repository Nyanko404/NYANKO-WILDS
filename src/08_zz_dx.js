/* ───── DLSS 顯示模式：把一幀打包成一張畫布 ─────
   由上而下：2 列附加資料，接著三塊（顏色｜24 位元深度｜移動向量），排法由 dx.lays 決定並寫進附加資料，顯示程式照著讀。沒有自己移動的像素寫 0，由顯示程式用鏡頭矩陣計算 */
const dxMeta=new Float32Array(120),dxBytes=new Uint8Array(dxMeta.buffer),dxTex=new THREE.DataTexture(new Uint8Array(640),160,1);
const dxPack=pass(COMMON+`uniform sampler2D uCur,uMeta,gDep,gVel;uniform ivec3 uLay;vec3 b3(uint v){return vec3(float(v>>16),float((v>>8)&255u),float(v&255u))/255.;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy),R=ivec2(uRes);if(p.y>=uLay.y){gl_FragColor=vec4(p.y==uLay.y+1&&p.x<160?texelFetch(uMeta,ivec2(p.x,0),0).rgb:vec3(0),1.);return;}
 /* 換成由上往下算，還原成長條上的位置，再分出第幾塊 */p.y=uLay.y-1-p.y;int k;if(uLay.z>0){p.x+=p.y/R.y*uLay.x;p.y%=R.y;k=p.x/R.x;p.x-=k*R.x;}else{p.y+=p.x/R.x*uLay.y;p.x%=R.x;k=p.y/R.y;p.y-=k*R.y;}p.y=R.y-1-p.y;
 vec3 o;if(k>2)o=vec3(0);else if(k==0)o=texelFetch(uCur,p,0).rgb;else if(k==1)o=b3(uint(clamp(texelFetch(gDep,p,0).r,0.,1.)*16777215.+.5));
 else{vec4 v=texelFetch(gVel,p,0);if(v.a>.5){vec2 s=clamp(vec2(-v.x,v.y),-.5,.5);uvec2 c=uvec2(floor(sign(s)*sqrt(abs(s)*2.)*2047.+2048.5));o=b3(c.x<<12|c.y);}else o=vec3(0);}gl_FragColor=vec4(o,1.);}`,{uCur:u(null),uMeta:u(dxTex),gDep:G.gDep,gVel,uLay:u(new THREE.Vector3())});
const DX_RX={off:0,on:1,boost:2};
/** 要補幾張：0 不補；自動時看實際幀率追不追得上螢幕 */
if(dx.on){dx.real=()=>dx.st.real>0?dx.st.real:fps;/* 顯示程式實際收到的新畫面數，比頁面自己數的準 */
 dx.fgN=()=>{if(!dx.caps.fg||cfg.dlssFg==='off'||!playing()||photo){dx.auto=0;dx.autoT=Math.max(dx.autoT,performance.now()+3000);return 0;}const mx=dx.caps.fgMax||1;if(cfg.dlssFg==='dynamic'&&dx.caps.fgDyn)return -1;/* 動態：倍率由驅動程式每一刻決定 */if(+cfg.dlssFg)return Math.min(mx,cfg.dlssFg-1);
  /* 開關補幀會重建交換鏈而頓一下：要連續三秒都符合才切換，切換後至少維持 12 秒 */
  const now=performance.now();if(now>dx.autoT){dx.autoT=now+1000;const top=cfg.fpsCap?Math.min(cfg.fpsCap,dx.hz):dx.hz,r=dx.real(),want=dx.auto?(r<20||dx.st.low?0:dx.auto):(r>30&&r<top*.8&&!dx.st.low?clamp(Math.round(top/r)-1,1,mx):0);
   if(want!==dx.auto){if(++dx.autoN>=3){dx.auto=want;dx.autoN=0;dx.autoT=now+12000;}}else dx.autoN=0;}return dx.auto;};
 /** 離屏算圖的節奏：垂直同步時，實際幀率 ×（補幀數＋1）剛好等於螢幕更新率 */
 dx.pace=()=>{const f=dx.fgN(),n=f<0?1:f+1,cap=cfg.fpsCap||1e9;return dx.rate(playing()?cfg.vsync?Math.min(dx.hz,cap)/n:Math.min(240,cap/n):Math.min(dx.hz,60));};
 dx.lost=m=>{try{if(gameStarted)saveWorld();}catch{/* 世界尚未載入 */}NyankoDesk.dx('lost',m);};
 /** DLSS 執行失敗：多半是驅動設定把模式鎖死，改用原生解析度的 DLAA，再提供修正方法 */
 dx.fail=m=>{NyankoDesk.log?.('DLSS 模式 '+m+' 無法執行');if(m!==6&&!dx.force){dx.force=true;resizeTargets();dx.askFix();}};
 dx.askFix=()=>{if(!dx.force&&!dx.lockd||dx.asked||$('dlg'))return;dx.asked=true;if(dx.lock)document.exitPointerLock();ask('DLSS 被驅動程式鎖住了','NVIDIA App 的全域設定把 DLSS 固定在某個模式，遊戲選的倍率無法使用，只能以原生解析度執行，會比較慢。要替這個遊戲建立自己的設定檔嗎？全域設定和其他遊戲都不會改變，完成後會重新開啟遊戲。','建立設定檔',()=>{if(gameStarted)saveWorld();NyankoDesk.dx('drs');});};}
const _dz=new THREE.Matrix4().set(1,0,0,0,0,1,0,0,0,0,.5,.5,0,0,0,1),_dm=new THREE.Matrix4();
function dxPresent(tex,unj,vw,ton,jx,jy,hand){
 const M=dxMeta,{RW,RH}=view,c=camera,s=cfg.sensitivity*(1-.72*post.zoom)*mix(1,arm.fov,.9)*.0021,e=c.matrixWorld.elements,p=c.position,P=playing()&&!photo;dx.n=dx.n%1e6+1;dx.sentT=performance.now();dx.flow.send(dx.n,dx.sentT);
 M.set([20261,dx.n,RW,RH,dx.W,dx.H,jx,-jy,P?1:0,ton?0:1,c.near,c.far,1/unj.elements[0],1/unj.elements[5],hand?1:0,cfg.sharpen,dx.fgN(),DX_RX[cfg.reflex]??1,cfg.lateWarp&&P&&dx.lock?1:0,cfg.vsync?1:0,0,s,cfg.invertY?-s:s,pitch,dx.sx,dx.sy,1.54,1,-1.2345678e-5,8.7654321e7]);M[79]=cfg.fpsCap&&cfg.fpsCap<dx.hz?cfg.fpsCap:0;
 for(let i=0;i<3;i++){const v=p.getComponent(i),h=Math.fround(v);M[30+i]=h;M[33+i]=v-h;M[36+i]=e[i];M[39+i]=e[4+i];M[42+i]=-e[8+i];}
 _dm.multiplyMatrices(_dz,unj);M.set(_dm.elements,61);M.set(_dm.multiply(vw).elements,45);M[77]=cfg.grain;M[78]=dx.md;M[80]=dx.lay[0];M[81]=dx.lay[1];M[82]=dx.lay[2];dxPack.uniforms.uLay.value.fromArray(dx.lay);
 const d=dxTex.image.data;for(let i=0;i<160;i++){d[i*4]=dxBytes[i*3];d[i*4+1]=dxBytes[i*3+1];d[i*4+2]=dxBytes[i*3+2];d[i*4+3]=255;}dxTex.needsUpdate=true;
 dxPack.uniforms.uCur.value=tex;drawQuad(dxPack,null);}
/** 拍照：畫布裝的是打包資料，所以另外算一張完整尺寸的圖 */
let dxShotN=0,dxShotRT=null;
function dxShot(tex,cb){const {W,H,PW,PH}=view;dxShotRT??=mkRT({type:THREE.UnsignedByteType});dxShotRT.setSize(W,H);drawQuad(Pu(outPass,{uCur:tex,uIn:[PW,PH],uSharp:cfg.sharpen,uGrain:cfg.grain}),dxShotRT);const a=new Uint8Array(W*H*4);renderer.readRenderTargetPixels(dxShotRT,0,0,W,H,a);dxShotRT.setSize(1,1);
 const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),m=g.createImageData(W,H);for(let y=0;y<H;y++)m.data.set(a.subarray((H-1-y)*W*4,(H-y)*W*4),y*W*4);for(let i=3;i<m.data.length;i+=4)m.data[i]=255;g.putImageData(m,0,0);c.toBlob(cb,'image/png');}
