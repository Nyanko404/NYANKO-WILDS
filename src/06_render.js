/* ───── 渲染目標 ───── */
const HF=THREE.HalfFloatType,LF=THREE.LinearFilter,NF=THREE.NearestFilter;
const mkRT=(o={})=>new THREE.WebGLRenderTarget(1,1,{type:HF,depthBuffer:false,minFilter:LF,magFilter:LF,...o});
const F32=()=>mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF});
const pass=(fs,uniforms={},defs={})=>new THREE.ShaderMaterial({vertexShader:fsVS,fragmentShader:'varying vec2 vq;\n'+fs,uniforms:{...U,...uniforms},defines:{TEMPORAL:1,...defs},depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:false});
const setDef=(m,k,v)=>{if(m.defines[k]!==v){m.defines[k]=v;m.needsUpdate=true;}};
let gbuf=null,gbufKey='';
const G={gEmi:u(null),gNrm:u(null),gAlb:u(null),gMat:u(null),gDep:u(null)};
const rt={shadow:null,sun:mkRT({type:THREE.UnsignedByteType}),giRaw:mkRT(),giH:[F32(),F32()],giS:[F32(),F32()],zn:[mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF}),mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF})],
 lit:[mkRT(),mkRT()],sss:mkRT(),refRaw:mkRT(),refH:[mkRT(),mkRT()],vol:mkRT(),volB:mkRT(),volH:[mkRT(),mkRT()],cloud:[mkRT(),mkRT()],scene:mkRT(),hdr:mkRT({depthBuffer:true}),up:mkRT({type:THREE.UnsignedByteType}),taa:[mkRT(),mkRT()],post:[mkRT(),mkRT()],ldr:[mkRT({type:THREE.UnsignedByteType}),mkRT({type:THREE.UnsignedByteType})],smaaE:mkRT({type:THREE.UnsignedByteType}),smaaW:mkRT({type:THREE.UnsignedByteType}),
 bloom:Array.from({length:7},()=>mkRT()),bloomU:Array.from({length:7},()=>mkRT()),god:mkRT(),lum:[mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF}),mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF})],
 sky:new THREE.WebGLRenderTarget(256,128,{type:HF,depthBuffer:false,generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,wrapS:THREE.RepeatWrapping}),frox:[mkRT(),mkRT()],froxI:mkRT(),epi:mkRT(),irrS:mkRT({minFilter:NF,magFilter:NF}),vxS:mkRT({minFilter:NF,magFilter:NF}),red:mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF}),
 glass:mkRT({depthBuffer:true}),refl:new THREE.WebGLRenderTarget(1,1,{type:HF})};
rt.froxG=mkRT();rt.froxG.setSize(1280,720);for(const r of rt.frox)r.setSize(1280,720);rt.froxI.setSize(1280,720);rt.epi.setSize(512,384);for(const r of rt.lum)r.setSize(1,1);
rt.epi.texture.wrapS=THREE.RepeatWrapping;
U.uSkyMap.value=rt.sky.texture;U.uFrox.value=rt.froxI.texture;U.uRefl.value=rt.refl.texture;
/* 3D 輻照度體積與 VXGI 體積：先畫到 2D 暫存目標，再逐層畫進 3D 貼圖，避免回饋迴圈 */
const make3D=(w,h,d,mips)=>{const r=new THREE.WebGL3DRenderTarget(w,h,d,{type:HF,depthBuffer:false});r.texture.type=HF;r.texture.format=THREE.RGBAFormat;r.texture.minFilter=mips?THREE.LinearMipmapLinearFilter:NF;r.texture.magFilter=mips?LF:NF;r.texture.generateMipmaps=false;if(mips)r.texture.wrapS=r.texture.wrapT=THREE.RepeatWrapping;renderer.setRenderTarget(r,0);renderer.setRenderTarget(null);return r;};
/* 光照體積有 256³ 格（128 MB），沒開間接光時只放 1 格的替身 */let irrVol=make3D(1,1,1,false),irrFull=false,vxVol=null;U.uIrr.value=irrVol.texture;
function irrAlloc(on){if(on===irrFull)return;irrFull=on;irrVol.dispose();irrVol=on?make3D(VN,VN,VH,false):make3D(1,1,1,false);U.uIrr.value=irrVol.texture;}
const ZERO3=new Uint16Array(CS*CS*VH*4);
function irradianceInvalidate(cx,cz){rtInvalidate(cx,cz);if(!irrFull)return;const t=renderer.properties.get(irrVol.texture).__webglTexture;renderer.state.bindTexture(gl.TEXTURE_3D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);gl.texSubImage3D(gl.TEXTURE_3D,0,cx*CS,cz*CS,0,CS,CS,VH,gl.RGBA,gl.HALF_FLOAT,ZERO3);}

/* ───── 動態向量：角色、生物、武器、碎塊各自記住上一幀的位置，時序濾波才不會拖影或糊掉 ───── */
const VELU={uCrowd:U.uCrowd,uNow:u(new THREE.Matrix4()),uOld:u(new THREE.Matrix4()),uPM:u(new THREE.Matrix4()),uEye:U.uEye,uPrevEye:U.uPrevEye},VEL_FS='precision highp float;varying vec4 vC,vP;void main(){if(vP.w<.02||vC.w<.02)discard;gl_FragColor=vec4((vC.xy/vC.w-vP.xy/vP.w)*.5,0.,1.);}';
const velOf=(vs)=>{const m=mat({side:THREE.DoubleSide,vs:'uniform mat4 uNow,uOld,uPM;uniform vec3 uEye,uPrevEye;varying vec4 vC,vP;'+vs,fs:VEL_FS,depthWrite:false});m.uniforms=VELU;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-6;return m;};
let velMat=null,velCube=null;const velScene=[new THREE.Scene(),new THREE.Scene()],velPool=[[],[]],velPrev=new WeakMap(),gVel=u(null);for(const s of velScene)s.matrixWorldAutoUpdate=false;
function velInit(){if(velMat)return;velMat=velOf(CROWD_VS+'void main(){vec4 p=vec4(position,1.),w=objM()*p;mat4 pm=uPM;if(aPart>.5)pm=crowdM(3);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w.xyz-cameraPosition),1.);vC=uNow*vec4(w.xyz-uEye,1.);vP=uOld*vec4((pm*p).xyz-uPrevEye,1.);}');
 velCube=new THREE.Mesh(cubeGeo,velOf('attribute vec4 iPos,iRot,iVel;vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}void main(){vec3 w=iPos.xyz+qr(iRot,position*iPos.w);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);vC=uNow*vec4(w-uEye,1.);vP=uOld*vec4(w-iVel.xyz-uPrevEye,1.);}'));velCube.frustumCulled=false;velScene[0].add(velCube);}
const velN=[0,0];
function velAdd(o,k){if(!o.isMesh||!o.visible||!o.layers.isEnabled(0)||!o.geometry.attributes.position)return;let r=velPrev.get(o);if(!r)velPrev.set(o,r={a:new THREE.Matrix4(),b:new THREE.Matrix4(),f:-9});const t=r.a;r.a=r.b;r.b=t;r.b.copy(o.matrixWorld);if(r.f!==frameNo-1)r.a.copy(r.b);r.f=frameNo;
 /* 沒有動的交給鏡頭重投影；看不到的不用畫 */if(!k){const x=r.a.elements,y=r.b.elements;let same=true;for(let i=0;i<16;i++)if(x[i]!==y[i]){same=false;break;}if(same)return;const g=o.geometry;if(!g.boundingSphere)g.computeBoundingSphere();_vs.copy(g.boundingSphere).applyMatrix4(r.b);if(!_vf.intersectsSphere(_vs))return;}

 const L=velPool[k];let m=L[velN[k]];if(!m){m=new THREE.Mesh(o.geometry,velMat);m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.frustumCulled=false;m.onBeforeRender=()=>{VELU.uPM.value.copy(m.userData.p);velMat.uniformsNeedUpdate=true;};L.push(m);velScene[k].add(m);}velN[k]++;m.geometry=o.geometry;m.matrixWorld.copy(r.b);m.userData.p=r.a;m.visible=true;}
const velTree=(o,k)=>{if(o.visible){velAdd(o,k);for(const c of o.children)velTree(c,k);}};
/** 收集這一幀會動的物件並畫出螢幕位移 */
const _vf=new THREE.Frustum(),_vs=new THREE.Sphere(),_vm=new THREE.Matrix4();
function velocityPass(hand){velInit();_vf.setFromProjectionMatrix(_vm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));velN[0]=velN[1]=0;const p=camera.position,near=e=>(e.x-p.x)**2+(e.z-p.z)**2<14400;
 let cr=false;for(const e of crowdL)if(e.v.visible){cr=true;break;}velTree(body.root,0);velTree(body.wg,0);for(const s of shots)velTree(s.m,0);for(const e of doorEnt.values())if(e.v)velTree(e.g,0);for(const m of dropM.values())velTree(m,0);for(const c of cases)if(c.l>0)velAdd(c.m,0);if(hand)for(const o of handScene.children)velTree(o,1);
 for(const k of [0,1])for(let i=velN[k];i<velPool[k].length;i++)velPool[k][i].visible=false;velCube.visible=cubeN>0;
 {/* 上一幀的位移圖留著：時序升頻靠它找出「剛剛還被移動物體擋住」的地方 */const t=rt.vel;rt.vel=rt.velP;rt.velP=t;gVel.value=rt.vel.texture;taaPass.uniforms.uPVel.value=t.texture;}
 renderer.setRenderTarget(rt.vel);renderer.setClearColor(0,0);renderer.clear(true,false,false);if(velN[0]||cubeN||cr)renderer.render(velScene[0],camera);if(velN[1]){gl.depthRange(0,.3);renderer.render(velScene[1],camera);gl.depthRange(0,1);}}

/* ───── 天空 ───── */
const skyPass=pass(COMMON+CLOUD_LIB+ATMOS+`uniform float uMoon;void main(){float a=(vq.x-.5)*6.2831853,y=vq.y*2.-1.;y=sign(y)*y*y;float r=sqrt(max(0.,1.-y*y));vec3 d=vec3(cos(a)*r,y,sin(a)*r);
 vec3 q=normalize(vec3(d.x,max(d.y,.0),d.z));vec3 c=atmosphere(q,uTrueSun,1.+uMist*1.5+uWet*3.+uAsh*4.)*24.;
 /* 靠近地平線的霧氣偏藍而不是灰 */{float l=luma(c),h=(1.-smoothstep(.0,.40,q.y))*uDay*(1.-uAsh)*(1.-smoothstep(.55,.9,uCloud));c=mix(c,max(mix(vec3(l),c,1.35),vec3(0))*vec3(.90,1.,1.13),h);}float ov=smoothstep(.5,.95,uCloud);float g=luma(c);c=mix(c,vec3(g)*vec3(.94,.98,1.04)*1.2,ov*.82);c=mix(c,c*vec3(.72,.52,.42),uAsh*.7);c=mix(c,vec3(luma(c))*vec3(1.35,.86,.44),uDust*.88);
 vec3 nt=mix(vec3(.010,.014,.026),vec3(.0035,.006,.0155),smoothstep(0.,.6,q.y))*(1.-uDay)*uMoon;nt*=1.-ov*.4;c+=nt+uFlash*vec3(.5,.55,.7);
 if(uCloudOn>.5&&q.y>.03){float cv=cloudCover((uEye+q*(CL0-uEye.y+30.)/q.y).xz);vec3 cc=uSunE*.24+c*.55;c=mix(c,cc,smoothstep(.1,.65,cv)*.7*smoothstep(.03,.25,q.y));}
 if(d.y<0.)c*=mix(1.,.36,smoothstep(0.,-.25,d.y));gl_FragColor=vec4(c,1.);}`,{uMoon:u(1)});
const cloudPass=pass(COMMON+CLOUD_LIB+SKY_SAMPLE+`uniform sampler2D gDep,uHist;uniform float uHistOn;
void main(){float dep=textureLod(gDep,vq,0.).r;vec3 rel=relPos(vq,min(dep,.99999));float far=dep>=1.?1e6:length(rel);vec3 rd=normalize(rel);vec4 o=vec4(0,0,0,1);
 float t0=(CL0-uEye.y)/rd.y,t1=(CL1-uEye.y)/rd.y;if(t0>t1){float s=t0;t0=t1;t1=s;}t0=max(t0,0.);t1=min(min(t1,far),5200.);
 if(t1>t0&&t0<5000.){float n=float(CLOUD_STEPS);float ds=(t1-t0)/n;ds=min(ds,60.);float t=t0+ds*ign(gl_FragCoord.xy,3);float mu=dot(rd,uSunDir);float ph=mix(hgPhase(mu,.72),hgPhase(mu,-.18),.36)*6.+.42;vec3 amb=sampleSky(vec3(0,1,0),5.);float tm=0.,tw=0.;
  for(int i=0;i<CLOUD_STEPS;i++){if(t>t1||o.a<.02)break;vec3 p=uEye+rd*t;float d=cloudDensity(p,true);if(d>.0005){float od=0.;for(int j=1;j<=5;j++){float l=float(j*j)*3.4;od+=cloudDensity(p+uSunDir*l,j<3)*float(2*j-1)*3.4;}float be=exp(-od)*.75+exp(-od*.22)*.25;float pw=1.-exp(-od*2.2-d*24.);float h=(p.y-CL0)/(CL1-CL0);vec3 L=uSunE*be*mix(1.,pw,.5)*ph+amb*(.40+.75*h)+uFlash*3.;float a=exp(-d*ds);o.rgb+=o.a*(1.-a)*L*.82;tm+=t*o.a*(1.-a);tw+=o.a*(1.-a);o.a*=a;}t+=ds;}
  if(tw>0.){float dist=tm/tw;float hz=exp(-dist*.00042);vec3 sk=sampleSky(rd,0.);o.rgb=mix(sk*(1.-o.a),o.rgb,hz);}}
 if(uHistOn>.5){vec4 c=uPVP*vec4(rd*min(far,2400.)+(uEye-uPrevEye)*step(far,1e5),1.);vec2 q=c.xy/c.w*.5+.5;if(c.w>0.&&all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){vec4 h=texture(uHist,q);float k=abs(h.a-o.a)>.6?.35:.09;o=mix(h,o,k);}}
 gl_FragColor=o;}`,{gDep:G.gDep,uHist:u(null),uHistOn:u(0)},{CLOUD_STEPS:28});

/* ───── 輻照度體積（DDGI 式無限反彈）：每幀更新數層，每格 N 條光線 ───── */
const irrPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+`uniform float uLayers[8];uniform vec3 uCenter;uniform float uBlend;uniform ivec4 uRtM[${VH*16/128}];
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int k=(p.x>>8)+(p.y>>8)*4;float ly=uLayers[k];int cx=p.x&255,cz=p.y&255;ivec3 ctr=ivec3(floor(uCenter));ivec3 c;c.y=int(ly);c.x=ctr.x+(((cx-ctr.x)&255)+128&255)-128;c.z=ctr.z+(((cz-ctr.z)&255)+128&255)-128;
 vec4 v=voxAt(c);if(v.b>0.){gl_FragColor=vec4(0);return;}vec4 old=texelFetch(uIrr,vtc(c),0);float hd=length(vec2(c.xz-ctr.xz));if(hd>122.){gl_FragColor=vec4(sampleSky(vec3(0,1,0),6.),1.);return;}
 int sd=int(v.a*255.+.5);bool fresh=old.a<.5;/* 光追核心算過的區塊直接沿用 */if(!fresh){int bi=((c.y-(${MIN_Y}))>>4)*256+(cz>>4)*16+(cx>>4);if(((uRtM[bi>>7][(bi>>5)&3]>>(bi&31))&1)==1){gl_FragColor=old;return;}}
 /* 以 8×8 區塊隨機輪流更新：越遠越少；離表面三格以上的空氣只有霧會用到，也減為三成 */if(!fresh){float q=(hd>80.?.12:hd>36.?.25:hd>14.?.6:1.)*(sd>=3?.25:1.)*(c.y<ctr.y-56?.3:1.);if(q<1.&&hash12(vec2(cx>>3,cz>>3)*1.37+float(uFrame&1023)*vec2(7.13,3.71)+ly)>q){gl_FragColor=old;return;}}
 seedRng(vec2(c.xz&1023),c.y*7+uFrame*13);int n=c.y<ctr.y-56?1:fresh?IRR_RAYS*3:IRR_RAYS;/* 遠在腳下的地底：先用 1 條光線打底，走近了自然會補細 */vec3 s=vec3(0);for(int i=0;i<n;i++){float z=(float(i)+rnd())/float(n)*2.-1.,a=rnd()*6.2831853,r=sqrt(1.-z*z);vec3 d=vec3(r*cos(a),z,r*sin(a));vec3 o=vec3(c)+.5+(vec3(rnd(),rnd(),rnd())-.5)*.7;Hit h;if(trace(o,d,70.,40,false,h)&&h.t>=0.){s+=min(shadeHit(h,o+d*h.t,6.,false,rnd()),vec3(12.));}else s+=sampleSky(d,4.);}
 s/=float(n);s=min(s,vec3(16.));gl_FragColor=vec4(fresh?s:mix(old.rgb,s,hd>36.?min(.3,uBlend*1.6):uBlend),1.);}`,{uLayers:u(new Array(8).fill(0)),uCenter:u(V3()),uBlend:u(.12),uRtM:u(new Int32Array(VH/2))},{IRR_RAYS:4});
/* VXGI：將表面輻射度注入 128×128×128 體積後產生 mip */
const vxPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+TRACE_LIB+`uniform float uLayers[8];uniform vec3 uCenter;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);int k=(p.x>>7)+(p.y>>7)*4;ivec3 ctr=ivec3(floor(uCenter));int bx=(p.x&127)*2,bz=(p.y&127)*2;ivec3 b;b.y=int(uLayers[k])*2+(${MIN_Y});b.x=ctr.x+(((bx-ctr.x)&255)+128&255)-128;b.z=ctr.z+(((bz-ctr.z)&255)+128&255)-128;vec4 s=vec4(0);
 for(int i=0;i<8;i++){ivec3 c=b+ivec3(i&1,(i>>1)&1,i>>2);vec4 v=voxAt(c);if(v.b==0.)continue;Hit h;h.c=c;h.v=v;h.t=0.;vec3 a=vec3(0);float w=0.;for(int f=0;f<6;f++){vec3 n=vec3(0);n[f>>1]=(f&1)==0?1.:-1.;ivec3 q=c+ivec3(n);if(voxAt(q).b>0.)continue;h.n=n;vec3 al=albedoOf(h,vec3(c)+.5,6.);vec3 fp=(vec3(c)+.5+n*.52)*BS;float nl=max(dot(n,uSunDir),0.);a+=al*(irrAt(q).rgb+uSunE*nl*(nl>0.?shadowHard(fp)*cloudShadow(fp):0.))+emissionOf(h,al,true);w+=1.;}s+=vec4(w>0.?a/w:vec3(0),1.);}
 gl_FragColor=s*.125;}`,{uLayers:u(new Array(8).fill(0)),uCenter:u(V3())});

/* ───── 太陽可見度：CSM / PCSS / 體素光追 + 螢幕空間接觸陰影 ───── */
const sunPass=pass(COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+TRACE_LIB+`uniform float uSoft;
vec3 vpos(vec2 uv,float d){vec4 p=uIProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
float csm(Surf s,float nl){vec3 c;vec3 w=s.w;int i=cascadeOf(w,.012,c);if(i<0)return 1.;float tx=uCasTexel[i];w+=s.gn*tx*(1.3+1.8*(1.-nl))+uSunDir*.02;c=(uCas[i]*vec4(w,1.)).xyz;float bias=.00012+tx*.35/uCasRange;float rot=ign(gl_FragCoord.xy,1)*6.2831853;
#if SHADOW_MODE==1
 float r=1.4*tx/uCasSize[i],a=0.;for(int k=0;k<12;k++){float th=float(k)*2.39996+rot;a+=step(c.z-bias,smRaw(i,c.xy+vec2(cos(th),sin(th))*sqrt((float(k)+.5)/12.)*r));}return a/12.;
#else
 float sr=2.2/uCasSize[i],zb=0.,nb=0.;for(int k=0;k<12;k++){float th=float(k)*2.39996+rot;float z=smRaw(i,c.xy+vec2(cos(th),sin(th))*sqrt((float(k)+.5)/12.)*sr);if(z<c.z-bias*2.){zb+=z;nb+=1.;}}if(nb<.5)return 1.;if(nb>11.5)return 0.;zb/=nb;/* 全亮或全暗就不必再取 24 點 */
 float pen=clamp((c.z-zb)*uCasRange*.030*uSoft,.7*tx,2.2)/uCasSize[i];float a=0.;for(int k=0;k<24;k++){float th=float(k)*2.39996+rot;vec2 o=vec2(cos(th),sin(th))*sqrt((float(k)+.5)/24.)*pen;a+=step(c.z-bias-length(o)*uCasSize[i]*.55/uCasRange,smRaw(i,c.xy+o));}return a/24.;
#endif
}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);Surf s=surfAt(p,vq);if(s.cov<.002){gl_FragColor=vec4(1);return;}float nl=dot(s.gn,uSunDir),cl=cloudShadow(s.w);float v=1.;
 if(luma(uSunE)<.0005){gl_FragColor=vec4(0,cl,0,1);return;}
 bool thin=s.kind==1;if(nl<=0.&&!thin&&s.kind!=4&&s.kind!=3){gl_FragColor=vec4(0,cl,0,1);return;}
#if SHADOW_MODE==3
 {vec3 o=s.w/BS+s.gn*(.004+length(s.rel)*.00002);seedRng(gl_FragCoord.xy,11);v=0.;for(int i=0;i<SUN_RAYS;i++){float a=(ign(gl_FragCoord.xy,i)+float(i))*6.2831853,r=sqrt(fract(ign(gl_FragCoord.yx+17.,i+5)))*.0135*uSoft;mat3 b=basis(uSunDir);vec3 d=normalize(uSunDir+b[0]*cos(a)*r+b[1]*sin(a)*r);Hit h;bool cut=true;if(!trace(o,d,100.,72,cut,h))v+=1.;}v/=float(SUN_RAYS);
  /* 旗標幾何（村民、草、火把）不在體素內，近距離以陰影圖補上 */
  if(length(s.rel)<70.&&v>0.){vec3 c;int i=cascadeOf(s.w,.012,c);if(i==0)v=min(v,mix(1.,csm(s,max(nl,.1)),.85));}}
#elif SHADOW_MODE>0
 v=csm(s,max(nl,0.));
#endif
#if CONTACT==1
 if(v>0.&&s.kind!=3){vec3 vp=vpos(vq,s.d),L=mat3(uView)*uSunDir;float len=clamp(-vp.z*.035,.25,2.2),st=len/14.;vec3 q=vp+mat3(uView)*s.gn*(.012-vp.z*.0009)+L*st*ign(gl_FragCoord.xy,4);float o=0.;for(int i=0;i<14;i++){q+=L*st;vec4 c=uProj*vec4(q,1.);vec2 t=c.xy/c.w*.5+.5;if(any(lessThan(t,vec2(0)))||any(greaterThan(t,vec2(1))))break;float dz=-q.z-linZ(textureLod(gDep,t,0.).r);if(dz>.015-vp.z*.0012&&dz<.35-vp.z*.012){o=1.-float(i)/14.*.6;break;}}v*=1.-o*(thin?.55:.92);}
#endif
 gl_FragColor=vec4(v,cl,0,1);}`,{...G,uSoft:u(1)},{SHADOW_MODE:2,CONTACT:1,SUN_RAYS:1});

/* ───── 環境光遮蔽 + 間接漫射（共用一個通道，依設定編譯） ───── */
const giPass=pass(COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+`
uniform sampler2D uPrevLit;uniform float uPrevOn,uAoR;uniform highp sampler3D uLpv,uVx;uniform vec3 uLpvO,uLpvS;uniform float uLpvReady;
vec3 vpos(vec2 uv,float d){vec4 p=uIProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
vec3 vp0(vec2 uv){return vpos(uv,textureLod(gDep,uv,0.).r);}
vec2 toUV(vec3 v){vec4 c=uProj*vec4(v,1.);return c.xy/c.w*.5+.5;}
bool inb(vec2 q){return all(greaterThan(q,vec2(.001)))&&all(lessThan(q,vec2(.999)));}
vec3 prevCol(vec3 rel){vec4 c=uPVP*vec4(rel+uEye-uPrevEye,1.);vec2 q=c.xy/c.w*.5+.5;return uPrevOn>.5&&c.w>0.&&inb(q)?min(textureLod(uPrevLit,q,0.).rgb,vec3(6.)):vec3(0);}
/* VXGI/VXAO 圓錐追蹤 */
vec4 cone(vec3 o,vec3 d,float ap,float mx){vec4 a=vec4(0);float t=1.1;for(int i=0;i<18;i++){if(a.a>.96||t>mx)break;vec3 p=o+d*t;float dm=max(1.,t*ap);float lod=log2(dm);if(p.y>${MAX_Y+1}.)break;vec4 s=textureLod(uVx,vec3(p.x/256.,p.z/256.,(p.y-(${MIN_Y}.))/${VH}.),max(0.,lod-1.));s*=smoothstep(124.,100.,length(p.xz-uEye.xz/BS));s=1.-pow(max(1.-s,0.),vec4(.8));a+=(1.-a.a)*s;t+=dm*.62;}return a;}
float ambientOcc(vec3 P,vec3 N,vec3 wN,vec3 w,vec2 uv){
 float R=uAoR;float pr=clamp(R*uProj[1][1]*.5/max(-P.z,.4),.004,.22);vec2 asp=vec2(uRes.y/uRes.x,1.);float jt=ign(gl_FragCoord.xy,2),jr=ign(gl_FragCoord.yx+31.,6);vec3 V=normalize(-P);
#if AO_MODE==0
 return 1.;
#elif AO_MODE==1 /* SSAO：法線半球隨機取樣 */
 float o=0.;mat3 B=basis(N);for(int i=0;i<16;i++){float f=(float(i)+jt)/16.,a=float(i)*2.39996+jr*6.28,z=sqrt(1.-f*.96);vec3 d=B*vec3(cos(a)*sqrt(1.-z*z),sin(a)*sqrt(1.-z*z),z);vec3 q=P+N*.03+d*R*mix(.08,1.,f*f);vec2 t=toUV(q);if(!inb(t))continue;float z2=vp0(t).z;o+=step(q.z+.03,z2)*smoothstep(0.,1.,R/max(abs(P.z-z2),.001));}return 1.-o/16.;
#elif AO_MODE==2 /* HBAO：以切平面角為基準的地平線積分 */
 float o=0.;for(int s=0;s<6;s++){float a=(float(s)+jr)*1.0472;vec2 d=vec2(cos(a),sin(a))*asp*pr;vec3 dv=vec3(cos(a),sin(a),0.);vec3 T=normalize(dv-N*dot(dv,N));float hs=T.z*.0+dot(T,V)+.12,ao=0.;for(int i=0;i<5;i++){vec2 t=uv+d*(float(i)+jt+.15)/5.;if(!inb(t))break;vec3 q=vp0(t)-P;float l=length(q);if(l<R&&l>.02){float h=dot(q/l,V);if(h>hs){ao+=(h-hs)*(1.-l*l/(R*R));hs=h;}}}o+=ao;}return sat(1.-o/6.*1.15);
#elif AO_MODE==3 /* HBAO+：以 N·S 直接累加，交錯旋轉 */
 float o=0.;for(int s=0;s<8;s++){float a=(float(s)+jr)*.785398;vec2 d=vec2(cos(a),sin(a))*asp*pr;for(int i=0;i<5;i++){vec2 t=uv+d*(float(i)+jt+.1)/5.;if(!inb(t))break;vec3 q=vp0(t)-P;float l2=dot(q,q);o+=sat(dot(N,q)*inversesqrt(l2+1e-5)-.08)*sat(1.-l2/(R*R));}}return sat(1.-o/40.*2.5);
#elif AO_MODE==4 /* GTAO：餘弦加權的地平線解析積分 */
 float vis=0.;for(int s=0;s<GTAO_SLICES;s++){float ph=(float(s)+jr)*PI/float(GTAO_SLICES);vec3 dv=vec3(cos(ph),sin(ph),0.);vec3 od=dv-dot(dv,V)*V,ax=normalize(cross(dv,V)),pn=N-ax*dot(N,ax);float pl=length(pn);float sg=sign(dot(od,pn)),cn=sat(dot(pn,V)/max(pl,1e-4)),n=sg*acos(cn);
  vec2 hz=vec2(-1.);for(int k=0;k<2;k++){float sd=k==0?-1.:1.;for(int i=0;i<6;i++){float f=(float(i)+jt+.1)/6.;vec2 t=uv+sd*vec2(cos(ph),sin(ph))*asp*pr*f*f*1.2;if(!inb(t))break;vec3 q=vp0(t)-P;float l=length(q);float h=mix(-1.,dot(q/max(l,1e-4),V),sat(1.-pow(l/R,3.)*1.));hz[k]=max(hz[k],h);}}
  float h0=-acos(hz.x),h1=acos(hz.y);h0=n+max(h0-n,-PI*.5);h1=n+min(h1-n,PI*.5);vis+=pl*.25*((cn+2.*h0*sin(n)-cos(2.*h0-n))+(cn+2.*h1*sin(n)-cos(2.*h1-n)));}return sat(vis/float(GTAO_SLICES));
#elif AO_MODE==5 /* SSVO：體積遮蔽（線段積分） */
 float o=0.,wt=0.;for(int i=0;i<16;i++){float a=float(i)*2.39996+jr*6.28,r=sqrt((float(i)+jt)/16.);vec2 t=uv+vec2(cos(a),sin(a))*asp*pr*r;float hh=R*sqrt(max(0.,1.-r*r));if(!inb(t))continue;float z=vp0(t).z;vec3 c=P+N*R*.45;float e=clamp((c.z+hh-z),0.,2.*hh);float dz=z-c.z;o+=dz>hh*2.5?hh:clamp(hh-dz,0.,2.*hh);wt+=2.*hh;}return sat(o/max(wt,.001)*1.35);
#elif AO_MODE==6 /* CACAO/ASSAO 式：先取 6 點，依變異度自適應補點 */
 float o=0.,o2=0.;int n=6;float c=0.;for(int i=0;i<24;i++){if(i>=n)break;float a=float(i)*2.39996+jr*6.28,r=sqrt((float(i%12)+jt)/12.);vec2 t=uv+vec2(cos(a),sin(a))*asp*pr*r;if(!inb(t))continue;vec3 q=vp0(t)-P;float l2=dot(q,q);float v=sat(dot(N,q)*inversesqrt(l2+1e-5)-.07)*sat(1.-l2/(R*R));o+=v;o2+=v*v;c+=1.;if(i==5){float m=o/c,va=o2/c-m*m;n=6+int(sat(va*22.+m*1.6)*18.);}}return sat(1.-o/max(c,1.)*2.4);
#elif AO_MODE==7 /* VXAO：體素圓錐 */
 float o=0.;mat3 B=basis(wN);for(int i=0;i<5;i++){float a=float(i)*1.2566+jr*1.25;vec3 d=B*vec3(cos(a)*.78,sin(a)*.78,.62);o+=cone(w/BS+wN*.9,d,.9,9.).a;}return sat(1.-o/5.*.9);
#else /* RTAO：對體素場景發射短光線 */
 seedRng(gl_FragCoord.xy,77);float o=0.;for(int i=0;i<RTAO_RAYS;i++){vec3 d=cosDir(wN,vec2(rnd(),rnd()));Hit h;if(trace(w/BS+wN*.006,d,1.6,10,true,h))o+=pow(1.-h.t/1.6,1.5);}return 1.-o/float(RTAO_RAYS);
#endif
}
void main(){vec2 uv=vq;ivec2 gp=ivec2(uv*uRes);Surf s=surfAt(gp,(vec2(gp)+.5)/uRes);uv=(vec2(gp)+.5)/uRes;if(s.cov<.002||s.d>=1.){gl_FragColor=vec4(0,0,0,1);return;}
 vec3 N=normalize(mat3(uView)*s.n),gN=normalize(mat3(uView)*s.gn),P=vpos(uv,s.d);vec3 bn=s.kind==1?normalize(s.gn+vec3(0,.4,0)):s.gn;
 float ao=s.kind==3?1.:ambientOcc(P+gN*.01,normalize(mix(gN,N,.35)),bn,s.w,uv);vec3 gi=vec3(0);vec3 wb=s.w/BS;
 seedRng(gl_FragCoord.xy,5);
#if GI_MODE==0 /* LPV 式光傳播體 */
 vec3 amb=sampleSky(normalize(s.n+vec3(0,.7,0)),5.);vec3 f=(wb+s.gn*.51-uLpvO)/uLpvS;vec3 e=min(f,1.-f);float cv=smoothstep(0.,.12,min(e.x,min(e.y,e.z)))*uLpvReady;vec4 b=texture(uLpv,f);gi=mix(amb*.75,amb*(b.a*1.25+.03)+b.rgb*b.rgb*.9,cv);
#endif
#if GI_MODE>=1
 vec4 i1=irrSmooth(wb+s.gn*.52+s.n*.10),i2=irrSmooth(wb+s.n*1.35);vec3 probe=i2.a>.5?mix(i1.rgb,i2.rgb,.42):i1.rgb;if(i1.a<.5)probe=i2.a>.5?i2.rgb:sampleSky(s.n,5.)*.4;
 if(length(wb.xz-uEye.xz/BS)>118.)probe=sampleSky(normalize(s.n+vec3(0,.6,0)),5.)*.8;
 gi=probe;
#endif
#if GI_MODE==2 /* SSGI + SSDO/SSIL：餘弦光線步進上一幀的受光畫面 */
 {vec3 acc=vec3(0);float hit=0.;for(int k=0;k<SSGI_RAYS;k++){vec3 d=normalize(mat3(uView)*cosDir(s.n,vec2(rnd(),rnd())));float t=.10+.12*rnd();vec3 o=P+gN*.05;for(int i=0;i<16;i++){vec3 q=o+d*t;if(q.z>-.12)break;vec2 c=toUV(q);if(!inb(c))break;vec3 z=vp0(c);float dz=z.z-q.z;if(dz>.0&&dz<.35+t*.30){vec3 r=relPos(c,textureLod(gDep,c,0.).r);acc+=prevCol(r);hit+=1.;break;}t*=1.34;}}
  float n=float(SSGI_RAYS);gi=probe*(1.-hit/n*.55)+acc/n*.78;}
#elif GI_MODE==3 /* VXGI */
 {vec4 a=vec4(0);mat3 B=basis(bn);vec3 o=wb+bn*1.1;for(int i=0;i<6;i++){vec3 d=i==0?bn:B*vec3(cos(float(i)*1.2566+rnd()*.6)*.82,sin(float(i)*1.2566+rnd()*.6)*.82,.57);float w=i==0?.25:.15;vec4 c=cone(o,d,.72,60.);a+=vec4(c.rgb+(1.-c.a)*sampleSky(d,5.),c.a)*w;}gi=mix(a.rgb,probe,.35);}
#elif GI_MODE==4 /* RTGI：1 次實際反彈 + 輻照度體積提供後續無限反彈 */
 {vec3 a=vec3(0);vec3 gn=s.kind==1?bn:s.n;if(dot(gn,s.gn)<.2)gn=s.gn;for(int k=0;k<GI_RAYS;k++){vec3 d=cosDir(gn,vec2(rnd(),rnd()));if(s.kind!=1&&dot(d,s.gn)<0.)d=reflect(d,s.gn);vec3 o=wb+s.gn*.006;if(s.kind==4||s.kind==3){a+=probe;continue;}Hit h;if(trace(o,d,90.,64,true,h)){a+=min(shadeHit(h,o+d*h.t,4.5,false,rnd()),vec3(10.));}else a+=min(sampleSky(d,2.),vec3(8.));}gi=a/float(GI_RAYS);}
#elif GI_MODE==5 /* 路徑追蹤：每像素多次真實反彈，靜止時持續累積 */
 {vec3 a=vec3(0);for(int k=0;k<GI_RAYS;k++){vec3 o=wb+s.gn*.006,n=dot(s.n,s.gn)<.2?s.gn:s.n,th=vec3(1);if(s.kind==4||s.kind==3){a+=probe;continue;}for(int b=0;b<PT_BOUNCES;b++){vec3 d=cosDir(n,vec2(rnd(),rnd()));if(b==0&&s.kind!=1&&dot(d,s.gn)<0.)d=reflect(d,s.gn);Hit h;if(!trace(o,d,110.,72,true,h)){a+=th*min(sampleSky(d,1.),vec3(10.));break;}vec3 p=o+d*h.t;vec3 al=albedoOf(h,p,2.);a+=th*emissionOf(h,al,false);n=h.n;o=p+n*.004;th*=al;float nl=dot(n,uSunDir);if(nl>0.&&!occluded(o,uSunDir,100.,64))a+=th*uSunE*nl*cloudShadow(p*BS);a+=th*localAt(p*BS,n,rnd());if(b>1){float q=max(.08,max(th.r,max(th.g,th.b)));if(q<1.){if(rnd()>q)break;th/=q;}}if(b==PT_BOUNCES-1)a+=th*irrAt(h.c+ivec3(n)).rgb;}}gi=min(a/float(GI_RAYS),vec3(12.));}
#endif
 gl_FragColor=vec4(max(gi,vec3(0)),ao);if(badV(gl_FragColor))gl_FragColor=vec4(0,0,0,1);}`,{...G,uPrevLit:u(null),uPrevOn:u(0),uAoR:u(3.2)},{AO_MODE:4,GI_MODE:4,GI_RAYS:1,PT_BOUNCES:4,SSGI_RAYS:3,RTAO_RAYS:2,GTAO_SLICES:3});
const znPass=pass(COMMON+GBUF+`void main(){ivec2 p=ivec2(vq*uRes);float d=texelFetch(gDep,p,0).r;vec4 e=texelFetch(gEmi,p,0),n=texelFetch(gNrm,p,0);gl_FragColor=vec4(d>=1.?1e5:linZ(d),n.zw/max(e.a,.001),floor(texelFetch(gMat,p,0).a*255.+.5));}`,G);
const temporalPass=pass(COMMON+`uniform sampler2D gVel,uCur,uHist,uZN,uPZN;uniform float uMaxH,uOn;uniform vec2 uGRes;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uCur,p,0),zn=texelFetch(uZN,p,0);if(zn.x>9e4){gl_FragColor=vec4(0);return;}
 vec2 e=vq*2.-1.;vec4 pv=vec4(0);float w=0.;float ds=(uNF.y*uNF.x/zn.x-uNF.y)/(uNF.x-uNF.y);vec3 rel=relPos(vq,ds);vec4 q=uPVP*vec4(rel+uEye-uPrevEye,1.);vec2 t=q.xy/q.w*.5+.5;{vec4 mv=texelFetch(gVel,ivec2(vq*uRes),0);if(mv.a>.5)t=vq-mv.xy;}
 if(uOn>.5&&all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))){vec2 f=t*uGRes-.5;ivec2 b=ivec2(floor(f));vec2 r=fract(f);vec3 n=octD(zn.yz);for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1),k=clamp(b+o,ivec2(0),ivec2(uGRes)-1);vec4 z=texelFetch(uPZN,k,0);float g=(o.x==1?r.x:1.-r.x)*(o.y==1?r.y:1.-r.y);if(abs(z.x-q.w)<.04*q.w+.12&&dot(octD(z.yz),n)>.85||zn.w==3.){pv+=texelFetch(uHist,k,0)*g;w+=g;}}}
 /* alpha 前段存歷史長度（整數）與 AO（小數） */
 float len=0.,ao=c.a;vec3 col=c.rgb;if(w>.02){pv/=w;len=min(floor(pv.a),uMaxH-1.);
  /* 光線真的變了（火把移走、爆炸結束）就縮短歷史，否則舊的光會拖在畫面上；門檻隨雜訊大小調整，不會因雜訊誤判 */
  {float m=0.,q2=0.,n=0.;ivec2 mx=ivec2(uGRes)-1;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float l=luma(texelFetch(uCur,clamp(p+ivec2(x,y)*2,ivec2(0),mx),0).rgb);m+=l;q2+=l*l;n+=1.;}m/=n;float sd=sqrt(max(q2/n-m*m,0.)),h=luma(pv.rgb),d=abs(h-m)/(sd*1.2+.12*max(h,m)+.0015);if(uMaxH<200.)len=min(len,mix(uMaxH,3.,smoothstep(1.3,3.,d)));if(badV(pv)){pv=c;len=0.;}}float k=1./(len+1.);col=mix(pv.rgb,c.rgb,k);ao=mix(sat(fract(pv.a)/.99),c.a,max(k,.06));}else len=0.;
 gl_FragColor=vec4(col,len+1.+sat(ao)*.99);}`,{uCur:u(null),uHist:u(null),uZN:u(null),uPZN:u(null),uMaxH:u(32),uOn:u(0),uGRes:u(V2()),gVel});
const atrousPass=pass(COMMON+`uniform sampler2D uCur,uZN;uniform float uStep,uFirst,uPT;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uCur,p,0),zn=texelFetch(uZN,p,0);if(zn.x>9e4){gl_FragColor=c;return;}float len=floor(c.a),ao=fract(c.a)/.99;vec3 n=octD(zn.yz);float cw=1.;float st=uStep;if(len>48.)st*=.5;if(uPT>.5&&len>160.){gl_FragColor=c;return;}
 vec3 s=c.rgb;float a=ao,lc=luma(c.rgb);float sl=mix(4.5,.9,sat(len/28.));ivec2 mx=textureSize(uCur,0)-1;vec2 gz=vec2(dFdx(zn.x),dFdy(zn.x));for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){if(x==0&&y==0)continue;ivec2 q=clamp(p+ivec2(vec2(x,y)*st),ivec2(0),mx);vec4 z=texelFetch(uZN,q,0);vec4 v=texelFetch(uCur,q,0);float k=(x==0?.375:abs(x)==1?.25:.0625)*(y==0?.375:abs(y)==1?.25:.0625)/.140625;
  k*=exp(-abs(z.x-zn.x)/(.02*zn.x*st+.05))*pow(max(dot(octD(z.yz),n),0.),32.)*exp(-abs(luma(v.rgb)-lc)/(sl*(lc+.12)))*step(z.x,9e4);s+=v.rgb*k;a+=fract(v.a)/.99*k;cw+=k;}
 gl_FragColor=vec4(s/cw,len+sat(a/cw)*.99);}`,{uCur:u(null),uZN:u(null),uStep:u(1),uFirst:u(0),uPT:u(0)});

/* ───── 延遲光照 ───── */
/* 每種玻璃的顏色（已轉線性）與花紋編號，給陽光射線用 */for(const [id,,,col,st] of GLASSES){const f=v=>Math.pow((v&255)/255,2.2)*.94,c=st===2||st===6||st===7?.5:1;U.uGlT.value[id-255].set(1+(f(col>>16)-1)*c,1+(f(col>>8)-1)*c,1+(f(col)-1)*c,st);if(st>7)U.uGlT.value[id-255].set(.03,.03,.03,st);}
const lightPass=pass(COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+RAY_LIB+GLASS_LIB+BRDF+CAUSTIC+`
uniform sampler2D uSun,uGi,uZN;uniform vec2 uGRes;uniform float uAoS,uGiK,uBleed;layout(location=1) out vec4 oX;uniform vec3 uUnder;uniform float uCave;
vec4 giUp(Surf s,vec2 uv){vec2 f=uv*uGRes-.5;ivec2 b=ivec2(floor(f));vec2 r=fract(f);float z=linZ(s.d);vec4 a=vec4(0);float w=0.;for(int i=0;i<4;i++){ivec2 o=ivec2(i&1,i>>1),k=clamp(b+o,ivec2(0),ivec2(uGRes)-1);vec4 q=texelFetch(uZN,k,0);float g=((o.x==1?r.x:1.-r.x)*(o.y==1?r.y:1.-r.y)+.001)*(exp(-abs(q.x-z)/(.03*z+.05))*pow(max(dot(octD(q.yz),s.gn),0.),8.)+1e-4);vec4 v=texelFetch(uGi,k,0);v.a=fract(v.a)/.99;a+=v*g;w+=g;}return a/w;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);Surf s=surfAt(p,vq);oX=vec4(0);if(s.cov<.002){gl_FragColor=vec4(0);return;}
 vec4 sv=texelFetch(uSun,p,0);
#if SUN_BLUR==1
 {float z=linZ(s.d),w=1.;for(int i=0;i<8;i++){ivec2 o=ivec2(i%3-1,i/3-1);if(i==4)o=ivec2(1,1);ivec2 q=clamp(p+o*2,ivec2(0),ivec2(uRes)-1);float k=exp(-abs(linZ(texelFetch(gDep,q,0).r)-z)/(.01*z+.04))*.6;vec4 n=texelFetch(gNrm,q,0);k*=step(.9,dot(octD(n.zw),s.gn));sv+=texelFetch(uSun,q,0)*k;w+=k;}sv/=w;}
#endif
 vec4 g=giUp(s,vq);vec3 V=normalize(-s.rel),L=uSunDir;float nl=dot(s.n,L);vec3 f0=mix(vec3(.04),s.alb,s.metal),dif=s.alb*(1.-s.metal);float sun=sv.r*sv.g*s.micro;
 if(s.kind==0&&dot(s.gn,L)>0.&&nl>0.)sun*=smoothstep(0.,.12,dot(s.gn,L)*.8+nl*.4);
 vec3 E=uSunE;float below=uSea-s.w.y;if(below>0.&&sun>0.){vec2 q=s.w.xz+L.xz*below/max(L.y,.2);E*=exp(-vec3(.050,.018,.0135)*below/max(L.y,.35)*.7);
#if RT_CAUS==1
  E*=mix(1.,cauRay(s.w.xz,L,below+5.,false,q),.88*exp(-below*.012));
#else
  E*=(.60+caustics(q)*1.55*exp(-below*.016))*(1.+clamp(-ripAt(vec3(q.x,uRipY,q.y)).w*9.,-.6,2.2));
#endif
 }
 if(sun>0.||s.kind==1||s.kind==2){vec3 hp,hn;int hs;vec3 k=sunGlass(s.w+s.gn*.02,hp,hn,hs);if(hs>0){int st=int(uGlT[hs].a+.5);if(st==3||st==4||st==7){/* 馬賽克、彩繪與玻璃磚：把花紋投影到受光面 */GP g=glassPat(st,uGlT[hs].rgb,hp*BS,hn,L);k=k/max(uGlT[hs].rgb,vec3(.02))*mix(g.tr,g.op,g.fr);}E*=k;}}
 vec3 c=dif*E*max(nl,0.)*sun;
 if(s.kind==1){float bk=max(dot(-s.n,L),0.)*.55+pow(sat(dot(-V,L)),6.)*1.5+.10;c+=dif*mix(vec3(1),vec3(1.2,1.25,.55),.8)*E*bk*sun*.85;}
 else if(s.kind==2){c+=dif*E*sat((nl+.45)/1.45)*(1.-max(nl,0.))*sv.g*sv.r*.45*vec3(.75,.9,1.1);if(s.alb.r>.6){vec3 cell=floor(s.w*9.);vec3 h=vec3(hash13(cell),hash13(cell+7.),hash13(cell+13.))*2.-1.;c+=E*sun*pow(sat(dot(normalize(s.n+h*.7),normalize(V+L))),260.)*9.*smoothstep(60.,10.,length(s.rel));}}
#if RT_SSS==1
 /* 次表面散射：背光面與影子裡的樹葉、雪、冰，依實際厚度讓陽光透出來 */
 if((s.kind==1||s.kind==2)&&sun<.5&&luma(E)>.001&&below<=0.){/* 遠處一個像素涵蓋很多葉片，改用平均透光量，才不會隨鏡頭移動閃爍 */float fd=smoothstep(28.,90.,length(s.rel)),k=fd<1.?sssRay(s.w,s.kind==1?normalize(s.gn+vec3(0,.6,0)):s.gn,L,s.kind):0.;k=mix(k,s.kind==1&&voxAt(ivec3(floor((s.w-s.gn*.4)/BS))).a>.5/255.?0.:.22,fd);if(k>.03){vec3 tint=s.kind==1?mix(vec3(1.),vec3(1.15,1.2,.6),k):mix(vec3(.45,.72,1.),vec3(1.),k);c+=dif*tint*E*k*sv.g*(1.-smoothstep(0.,.5,sun))*(.36+pow(sat(dot(-V,L)),3.)*1.1*(1.-fd*.6));}}
#endif
#if RT_CAUS==1
 /* 水面反射的光紋：照在水邊的牆面、橋底與屋簷 */
 if(below<0.&&below>-34.&&L.y>.05&&luma(uSunE)>.02&&s.kind!=3){vec3 D=vec3(-L.x,L.y,-L.z);float kd=dot(s.n,-D),h=-below;if(kd>.02&&dot(s.gn,-D)>0.){vec2 q;float j=cauRay(s.w.xz,L,h,true,q);vec3 a=vec3(q.x,uSea+.05,q.y),o=s.w/BS+s.gn*.01,e=a/BS-o;float le=length(e);
  if(voxAt(ivec3(floor(vec3(a.x,uSea-1.5,a.z)/BS))).a>.5/255.&&!occluded(o,e/le,le-.02,40)&&!occluded(a/BS,L,60.,40)){float F=.02+.98*pow(1.-L.y,5.);c+=dif*uSunE*cloudShadow(a)*kd*max(j-.30,0.)*(F*1.6+.055)*exp(-h*.045);}}}
#endif
 if(nl>0.)c+=min(specBRDF(s.n,V,L,f0,s.rough)*nl*E*sun,vec3(24.));
 /* 手持物補光：天空與地面散射（隨日照與陰影變化），避免背光時全黑 */
 if(s.kind==3){vec3 K=E*(.10+.16*sv.r*sv.g)+vec3(.02)+g.rgb*s.metal*.45;/* 金屬沒有漫射，周圍的環境光也要反映上去才不會一片黑 */vec3 H=normalize(V+vec3(0,.7,0));float w=.45+.55*sat(dot(s.n,H));c+=(dif+f0*(.35+.65*s.rough)*s.metal)*K*w*1.25;}
 /* 區域光源；啟用時對體素做光追陰影 */
 for(int i=0;i<uLCount;i++){vec3 d=uLPos[i].xyz-s.w;float R=uLPos[i].w,l2=dot(d,d);if(l2>R*R)continue;float l=sqrt(l2);d/=l;float k=dot(s.n,d);if(s.kind==1)k=max(k,.25+.3*abs(k));if(k<=0.)continue;float at=pow(sat(1.-pow(l/R,4.)),2.)/(l2+1.);if(at*luma(uLCol[i].rgb)<.0025)continue;
/* 遮蔽一定要算，否則光會穿過岩石；關閉柔和陰影時只是改成不抖動的銳利陰影。28 步足夠走完 14 格的光源半徑 */
  if(s.kind!=3){if(dot(s.gn,d)<=0.&&s.kind==0)continue;vec3 o=s.w/BS+s.gn*.01;
#if LOCAL_SHADOW==1
   float j=ign(gl_FragCoord.xy,i),j2=ign(gl_FragCoord.yx+9.,i+3);vec3 tg=uLPos[i].xyz+(vec3(j,j2,fract(j*7.3))-.5)*uLCol[i].a;
#else
   vec3 tg=uLPos[i].xyz;
#endif
   vec3 e=tg/BS-o;float le=length(e);if(occluded(o,e/le,max(0.,le-.72),28))continue;}
  /* 手持物的深度經過壓縮，改由眼睛的位置判斷光源有沒有被牆擋住 */else if(l>3.){vec3 e=(uLPos[i].xyz-uEye)/BS;float le=length(e);if(le>1.&&occluded(uEye/BS,e/le,max(0.,le-.72),28))continue;}
  c+=(dif*k+min(specBRDF(s.n,V,d,f0,s.rough)*k,vec3(4.)))*uLCol[i].rgb*at;}
#if 1
 {vec3 d;float l;vec3 e=spotI(s.w,d,l);float k=dot(s.n,d);if(s.kind!=3&&k>0.&&e.r>.0004){bool oc=dot(s.gn,d)<=0.||occluded(s.w/BS+s.gn*.012,d,max(0.,l/BS-.2),SPOT_N);if(!oc)c+=(dif*k+min(specBRDF(s.n,V,d,f0,s.rough)*k,vec3(4.)))*e;}}
#endif
 float ao=mix(1.,g.a,uAoS);vec3 aoc=max(vec3(ao),((ao*(2.0404*s.alb-.3324)+(-4.7951*s.alb+.6417))*ao+(2.7552*s.alb+.6903))*ao);if(uAoS<.01)aoc=vec3(1);
 vec3 gi=mix(vec3(luma(g.rgb)),g.rgb,uBleed*.72)*uGiK*mix(.45,1.,s.cav);if(s.kind==1)gi=mix(vec3(luma(gi)),gi,.45)*1.25;/* 樹葉半透明，反彈色淡一些，櫻花才不會被草地染綠 */
 /* 間接光的方向性：陰影裡也看得出法線起伏 */
 if(s.kind!=1){vec3 D=normalize(vec3(uSunDir.x*.7+.25,1.,uSunDir.z*.7+.2));vec3 Dn=normalize(D+s.gn*.4);float a=dot(s.n,Dn),b=dot(s.gn,Dn);gi*=clamp((a*.5+.62)/(b*.5+.62)*mix(1.,.55+.45*sat(dot(s.n,s.gn)),.6),.35,1.7);}
 gi+=uUnder*(.72+.28*s.n.y)*mix(.6,1.,s.cav);if(below>0.&&uCave<.5)gi*=exp(-vec3(.08,.02,.016)*below);
 c+=dif*gi*aoc;vec4 o=vec4(c+s.emi/max(s.cov,.001),s.cov);if(badV(o))o=vec4(0,0,0,s.cov);/* 無效數值會被後面的累積與光暈放大成黑塊或白塊，在這裡就擋掉 */gl_FragColor=o;
 /* 供反射、SSSS 使用：遮蔽後的環境亮度與遮罩 */
 oX=vec4(gi*ao*s.cav,s.kind==2||s.kind==1&&s.alb.r>.5?1.:0.);}`,{...G,uSun:u(rt.sun.texture),uGi:u(null),uZN:u(null),uGRes:u(V2()),uAoS:u(1)},{LOCAL_SHADOW:1,SUN_BLUR:1,RT_CAUS:0,RT_SSS:0});
const litMRT=[0,1].map(()=>{const m=new THREE.WebGLMultipleRenderTargets(1,1,2,{type:HF,depthBuffer:false,minFilter:LF,magFilter:LF});return m;});
/* 可分離螢幕空間次表面散射（SSSS） */
const sssPass=pass(COMMON+GBUF+`uniform sampler2D uCur,uAux;uniform vec2 uDir;void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uCur,p,0);if(texelFetch(uAux,p,0).a<.5){gl_FragColor=c;return;}float z=linZ(texelFetch(gDep,p,0).r);vec3 a=max(pow(texelFetch(gAlb,p,0).rgb,vec3(2.)),vec3(.03));vec2 st=uDir*uProj[1][1]*.34/max(z,.5)*vec2(uRes.y/uRes.x,1.);vec3 s=vec3(0),w=vec3(0);for(int i=-6;i<=6;i++){float x=float(i)/6.;vec2 q=vq+st*x;vec4 d=textureLod(uCur,q,0.);float m=textureLod(uAux,q,0.).a;float dz=abs(linZ(textureLod(gDep,q,0.).r)-z);vec3 k=exp(-x*x*vec3(2.6,4.,6.5))*m*exp(-dz*3.);vec3 al=max(pow(textureLod(gAlb,q,0.).rgb,vec3(2.)),vec3(.03));s+=min(d.rgb/al,vec3(20.))*k;w+=k;}gl_FragColor=vec4(mix(c.rgb,s/max(w,vec3(1e-3))*a,.75),c.a);}`,{...G,uCur:u(null),uAux:u(null),uDir:u(V2(1,0))});

/* ───── 反射：天空／探針 → SSR → 體素 RTR 混合 ───── */
const reflPass=pass(COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+`
#if REFL_MODE==3
`+REFL_LIB+`
#endif
uniform sampler2D uLit,uAux;uniform samplerCube uProbe;uniform float uProbeOn;
vec3 vpos(vec2 uv,float d){vec4 p=uIProj*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
vec3 vndf(vec3 v,float a,vec2 r){vec3 h=normalize(vec3(a*v.xy,v.z));float l=dot(h.xy,h.xy);vec3 t=l>0.?vec3(-h.y,h.x,0.)/sqrt(l):vec3(1,0,0),b=cross(h,t);float q=sqrt(r.x)*.9,p=6.2831853*r.y,x=q*cos(p),y=q*sin(p),s=.5*(1.+h.z);y=(1.-s)*sqrt(1.-x*x)+s*y;vec3 n=x*t+y*b+sqrt(max(0.,1.-x*x-y*y))*h;return normalize(vec3(a*n.xy,max(0.,n.z)));}
void main(){ivec2 gp=ivec2(vq*uRes);vec2 uv=(vec2(gp)+.5)/uRes;Surf s=surfAt(gp,uv);if(s.cov<.002||s.d>=1.){gl_FragColor=vec4(0);return;}
 vec3 V=normalize(-s.rel);vec3 aux=texelFetch(uAux,gp,0).rgb;float a=s.rough*s.rough;vec3 h=s.n;seedRng(gl_FragCoord.xy,23);
 if(s.rough>.05&&s.rough<RMAX){mat3 B=basis(s.n);vec3 v=V*B;v.z=max(v.z,.01);h=B*vndf(v,a,vec2(ign(gl_FragCoord.xy,7),ign(gl_FragCoord.yx+47.,8)));}
 vec3 R=reflect(-V,h);if(dot(R,s.gn)<.0)R=normalize(R-s.gn*(dot(R,s.gn)*1.02-.01));
 float occ=sat(luma(aux)/max(luma(sampleSky(normalize(s.n+vec3(0,.5,0)),6.))*.55,.015));
 vec3 c=sampleSky(R,s.rough*5.5)*min(occ,1.)*mix(1.,.6,s.rough);c=mix(c,aux,smoothstep(.45,.9,s.rough));float dist=60.;bool hit=false;
 if(uProbeOn>.5&&s.rough<.7){vec3 q=textureLod(uProbe,vec3(-R.x,R.yz),s.rough*6.).rgb;c=mix(q,c,.15);}
#if REFL_MODE==2
 float rm=s.metal>.5?RMAX:.32;/* 粗糙的非金屬看不出鏡像，不必追蹤 */
 if(s.rough<rm&&s.kind!=3){vec3 P=vpos(uv,s.d),d=normalize(mat3(uView)*R),o=P+normalize(mat3(uView)*s.gn)*(.02-P.z*.0006);
  if(d.z<.55){float t=.08+.05*ign(gl_FragCoord.xy,9),pt=0.;float mx=80.;for(int i=0;i<SSR_STEPS;i++){vec3 q=o+d*t;if(q.z>-.12||t>mx)break;vec4 cl=uProj*vec4(q,1.);vec2 k=cl.xy/cl.w*.5+.5;if(any(lessThan(k,vec2(.001)))||any(greaterThan(k,vec2(.999))))break;float dz=-q.z-linZ(textureLod(gDep,k,0.).r);
    if(dz>0.){float lo=pt,hi=t;for(int j=0;j<5;j++){float m=(lo+hi)*.5;vec3 q2=o+d*m;vec4 c2=uProj*vec4(q2,1.);vec2 k2=c2.xy/c2.w*.5+.5;if(-q2.z-linZ(textureLod(gDep,k2,0.).r)>0.)hi=m;else lo=m;}vec3 q2=o+d*hi;vec4 c2=uProj*vec4(q2,1.);vec2 k2=c2.xy/c2.w*.5+.5;float z2=linZ(textureLod(gDep,k2,0.).r);if(abs(-q2.z-z2)<.12+hi*.02&&textureLod(gDep,k2,0.).r<1.){vec4 l=textureLod(uLit,k2,0.);vec3 nn=octD(textureLod(gNrm,k2,0.).zw);if(dot(nn,R)<.2){vec2 e=min(k2,1.-k2);float f=smoothstep(0.,.06,min(e.x,e.y));c=mix(c,l.rgb,f);dist=hi;hit=f>.5;}break;}}
    pt=t;t*=SSR_GROW;t+=.03;}}}
#endif
#if REFL_MODE==3
 if(s.rough<(s.metal>.5?RMAX:.32)&&s.kind!=3){vec4 q=reflWorld(s.w,s.gn,R,s.rough,100.,rnd());c=q.rgb;dist=q.a;}
#endif
 if(nanV(c))c=vec3(0);gl_FragColor=vec4(min(c,vec3(12.)),dist);}`,{...G,uLit:u(null),uAux:u(null),uRefSrc:u(null)},{REFL_BOUNCE:2,REFL_SS:14,REFL_SG:'1.36',REFL_LIT:0,REFL_MODE:3,SSR_STEPS:64,SSR_GROW:'1.085',RMAX:'0.55'});
const refTemporal=pass(COMMON+GBUF+`uniform sampler2D gVel,uCur,uHist;uniform float uOn;uniform vec2 uGRes;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=texelFetch(uCur,p,0);ivec2 gp=ivec2(vq*uRes);Surf s=surfAt(gp,vq);if(s.cov<.002){gl_FragColor=vec4(0);return;}vec3 m=vec3(0),q=vec3(0);float n=0.;vec3 av=vec3(0);float aw=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 v=texelFetch(uCur,clamp(p+ivec2(x,y),ivec2(0),ivec2(uGRes)-1),0).rgb;m+=v;q+=v*v;n+=1.;}m/=n;vec3 sd=sqrt(max(q/n-m*m,0.));
 float vd=length(s.rel);float ref=s.rough<.35?c.a:0.;vec3 rel=s.rel*(vd+ref)/vd;vec4 k=uPVP*vec4(rel+uEye-uPrevEye,1.);vec2 t=k.xy/k.w*.5+.5;{vec4 mv=texelFetch(gVel,gp,0);if(mv.a>.5)t=vq-mv.xy;}vec3 o=c.rgb;if(uOn>.5&&k.w>0.&&all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))){vec3 h=textureLod(uHist,t,0.).rgb;float g=mix(1.2,2.8,s.rough);h=clamp(h,m-sd*g-.01,m+sd*g+.01);o=mix(h,c.rgb,s.rough<.06?.55:mix(.22,.06,sat(s.rough*2.)));}gl_FragColor=vec4(o,c.a);}`,{...G,gVel,uCur:u(null),uHist:u(null),uOn:u(0),uGRes:u(V2())});

/* ───── 體積光霧 ───── */
const VOL_COMMON=`
uniform float uTyn,uVolSh;
/* 回傳散射進來的光（已乘濃度）；dn 是遮蔽遠景的濃度。空氣中的微粒只散射陽光，幾乎不遮蔽，所以晴天也看得到光束 */
/* 水中的光：陽光折射後往下照，水面起伏把它聚成一道道光束；越深越藍、越遠越暗 */
vec3 waterIn(vec3 p,vec3 rd,out float dn){float dep=uSubY-p.y;if(dep<0.){dn=1e-5;return vec3(0);}dn=.0105;vec3 L=normalize(vec3(uSunDir.x*.75,max(uSunDir.y,.25)+.35,uSunDir.z*.75));vec2 q=p.xz+L.xz/L.y*dep;
 float k=caustics(q*.30+3.)*.75+caustics(q*.62)*.45,far=length(p-uEye),mu=dot(rd,L);float sh=shadowHard(p)*cloudShadow(p);float sf=exp(-dep*.020);
 vec3 L0=uSunE*sh*exp(-WATER_ABS*dep/L.y)*(.15+uTyn*3.0*k*sf)*(hgPhase(mu,.55)*2.6+.17);vec4 ir=(p.y/BS<${MAX_Y}.&&uIrrOn>.5)?irrSmooth(p/BS):vec4(0);vec3 amb=(ir.a>.5?ir.rgb:sampleSky(vec3(0,1,0),6.)*exp(-WATER_ABS*dep*1.4))*vec3(.30,.85,1.)*.62;
 return (L0*vec3(.42,.92,1.)+amb)*exp(-WATER_ABS*far)*dn;}
vec3 volIn(vec3 p,vec3 rd,out float dn){if(uSub>.5)return waterIn(p,rd,dn);dn=fogDensity(p)*mix(.30,1.,smoothstep(12.,150.,distance(p,uEye)));/* 近處保持清澈 */float mu=dot(rd,uSunDir),f=hgPhase(mu,.76),bk=hgPhase(mu,-.12);float s=0.,ae=0.;
#if VOL_RT==1
 /* 光追體積光：近處每個霧點直接往太陽射一條光線，邊緣比陰影圖準確；遠處仍用陰影圖 */
 /* 先看陰影圖再用光線修邊；光線從實心方塊裡出發會略過自己，牆和樹幹內部要當成照不到，否則會從表面透出灰斑 */
 s=shadowHard(p);if(s>0.&&distance(p,uEye)<150.){vec4 v=voxAt(ivec3(floor(p/BS)));if(v.a*255.<.5&&!(v.b>1.5/255.&&v.b<2.5/255.)||occluded(p/BS,uSunDir,70.,64))s=0.;}
#else
 s=shadowHard(p);
#endif
 s*=cloudShadow(p);
 if(s>.01&&uTyn>.01){/* 旁邊是影子的地方光束最明顯；整片空曠處少加，畫面才不會泛白 */vec3 a=normalize(cross(uSunDir,vec3(.31,.0,.95))),b=cross(uSunDir,a)*5.;a*=5.;/* 兩個方向每幀都算再平均；輪流取樣時兩邊結果差很多，整片霧會跟著閃 */vec2 o=1.-.5*vec2(shadowHard(p+a)+shadowHard(p-a),shadowHard(p+b)+shadowHard(p-b)),eg=smoothstep(.12,.70,o)*(1.-.55*smoothstep(.72,1.,o));vec3 q=p*.045+vec3(uTime*.02,uTime*.008,0);
  ae=uTyn*(.00006+.0066*.5*(eg.x+eg.y))*(.65+.7*nz3(q).r)*exp(-max(p.y-60.,0.)*.012)*(1.+uMist*.6+uWet*.5);}
 vec3 L=uSunE*s*(dn*(mix(f,bk,.42)*4.2+.055)+ae*(min(mix(f,bk,.40)*3.4,2.2)+.30));if(s>.01)L*=sunGlass(p);
 /* 八格平滑內插並略過實心格；實心方塊裡沒有光，不能拿天空光頂替，否則密閉的坑道會透出藍綠色塊 */vec3 q=p/BS;bool in3=q.y<${MAX_Y}.&&uIrrOn>.5;vec4 ir=in3?irrSmooth(q):vec4(0);vec3 amb=ir.a>.5?ir.rgb:in3&&voxAt(ivec3(floor(q))).b>0.?vec3(0):sampleSky(vec3(rd.x,.35,rd.z),5.)*step(0.,q.y-1.);L+=(amb*.50+uFlash)*dn;return L*mix(vec3(1),vec3(1.25,.82,.46),uDust);}

/* 丁達爾效應：每盞燈的光在霧滴間前向散射，被方塊擋住的方向形成暗影光束 */
vec3 volLocal(vec3 p,vec3 rd){vec3 L=vec3(0);if(uTyn<.01)return L;for(int i=0;i<min(uLCount,16);i++){vec3 d=uLPos[i].xyz-p;float R=uLPos[i].w,l2=dot(d,d);if(l2>R*R)continue;float l=sqrt(l2);d/=l;vec3 e=uLCol[i].rgb*pow(sat(1.-l2/(R*R)),2.)/(l2+3.)*(mix(hgPhase(dot(rd,d),.72),hgPhase(dot(rd,d),-.15),.45)*5.)*.30;if(e.r+e.g+e.b<.004)continue;if(occluded(p/BS,d,max(0.,l/BS-.8),uVolSh>.5?28:14))continue;L+=e;}
 vec3 d;float l;vec3 s=spotI(p,d,l);if(s.r>.0005&&!occluded(p/BS,d,max(0.,l/BS-.2),SPOT_N))L+=s*sat(l*uSpotM.y)*(mix(hgPhase(dot(rd,d),.70),hgPhase(dot(rd,d),-.2),.5)*6.+.12)*.42;return L*uTyn;}
`;
const froxPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+FOG_LIB+TRACE_LIB+RAY_LIB+CAUSTIC+VOL_COMMON+`uniform sampler2D uHist,gDep;uniform float uOn;const vec3 FD=vec3(160.,90.,64.);const float FZ=420.;
vec4 hs(vec2 uv,float z){float a=clamp(floor(z),0.,63.),b=min(a+1.,63.),f=sat(z-a);uv=clamp(uv,.5/FD.xy,1.-.5/FD.xy);return mix(textureLod(uHist,(vec2(mod(a,8.),floor(a/8.))+uv)/8.,0.),textureLod(uHist,(vec2(mod(b,8.),floor(b/8.))+uv)/8.,0.),f);}
void main(){vec2 g=gl_FragCoord.xy;vec2 tl=floor(g/FD.xy);float k=tl.y*8.+tl.x;vec2 uv=fract(g/FD.xy);/* 開手電筒時幾乎不累積，抖動要跟著縮小，否則光束會閃 */float jk=1.-.85*uSpotM.x,j=.5+(ign(floor(g-tl*FD.xy),3)-.5)*jk;vec2 ju=vec2(ign(floor(g-tl*FD.xy)+13.,5),ign(floor(g-tl*FD.xy)+37.,9))-.5;ju*=jk;float zc=(k+.5)/64.;vec3 rc=normalize(relPos(uv,.9))*zc*zc*FZ;vec4 q=uPVP*vec4(rc+uEye-uPrevEye,1.);vec2 t=q.xy/q.w*.5+.5;bool hv=uOn>.5&&q.w>0.&&all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)));vec4 hc=hv?hs(t,sqrt(sat(length(rc+uEye-uPrevEye)/FZ))*64.-.5):vec4(0);
 /* 透明度為負＝那格當時在牆後沒有算過，不能當歷史；混到一部分時改取最近的一格 */if(hv&&hc.a<0.){float hz=clamp(floor(sqrt(sat(length(rc+uEye-uPrevEye)/FZ))*64.),0.,63.);hc=texelFetch(uHist,ivec2(clamp(floor(t*FD.xy),vec2(0),FD.xy-1.)+vec2(mod(hz,8.),floor(hz/8.))*FD.xy),0);if(hc.a<0.)hv=false;}
 /* 奇偶層輪流計算 */if(hv&&uSpotM.x<.5&&((int(k)+uFrame)&1)==1){gl_FragColor=hc;return;}
 /* 這一格方向上最遠的表面；牆後的空氣看不到，不能把那邊的亮光混進牆前 */float wd=1e5;{float m=0.;for(int i=0;i<5;i++){float e=texelFetch(gDep,clamp(ivec2((uv+(i<4?vec2(float(i&1),float(i>>1))*1.6-.8:vec2(0))/FD.xy)*uRes),ivec2(0),ivec2(uRes)-1),0).r;m=max(m,e>=1.?1e5:linZ(e));}vec3 q0=relPos(uv,.9);wd=m*length(q0)/linZ(.9);if(k>5.){float fz=(k-5.)/64.;fz*=fz*FZ;if(fz>wd*1.06+1.5){gl_FragColor=vec4(0,0,0,-1);return;}}}
 float z=(k+j)/64.;float d=min(z*z*FZ,max(wd*.985-.05,.05));vec3 rd=normalize(relPos(uv+ju/FD.xy,.9));vec3 p=uEye+rd*d;float dn;vec3 L=volIn(p,rd,dn);L+=volLocal(p,rd)*dn;vec4 c=vec4(L,dn);
 /* 從亮處走進地底時，上一幀留下的天光要立刻丟掉：整格都照不到太陽和燈光，歷史就不該比現在亮很多 */
 if(hv&&luma(hc.rgb)>luma(c.rgb)*2.5){bool lit=false;for(int i=0;i<4&&!lit;i++){float e=(k+((i&1)==0?.05:.95))/64.;vec3 o=uEye+normalize(relPos(uv+vec2(i<2?-.5:.5,(i&1)==(i>>1)?-.5:.5)/FD.xy,.9))*min(e*e*FZ,max(wd*.985-.05,.05));lit=luma(uSunE)>1e-4&&shadowHard(o)>.5;if(lit||uTyn<.01||(i!=0&&i!=3))continue;/* 燈要真的照得到這一格才算，隔著岩層的不算 */vec3 d;float l;if(uSpot.w>0.){vec3 q=spotI(o,d,l);lit=q.r>.0005&&!occluded(o/BS,d,max(0.,l/BS-.2),SPOT_N);}for(int n=0;n<min(uLCount,16)&&!lit;n++){d=uLPos[n].xyz-o;l=length(d);if(l<uLPos[n].w)lit=!occluded(o/BS,d/l,max(0.,l/BS-.8),64);}}if(!lit)hc.rgb=min(hc.rgb,c.rgb*2.5);}
 if(hv)c=mix(hc,c,.10+.75*uSpotM.x);gl_FragColor=c;}`,{uHist:u(null),uOn:u(0),gDep:G.gDep},{VOL_RT:0});
const froxInt=pass(COMMON+`uniform sampler2D uCur,uGrp;const vec3 FD=vec3(160.,90.,64.);const float FZ=420.;void main(){vec2 g=gl_FragCoord.xy,tl=floor(g/FD.xy);int k=int(tl.y*8.+tl.x);vec2 l=g-tl*FD.xy;vec3 S=vec3(0);float T=1.;
#if STAGE==1
 for(int g8=0;g8<(k>>3);g8++){vec4 c=texelFetch(uGrp,ivec2(l+vec2(7,g8)*FD.xy),0);S+=T*c.rgb;T*=c.a;}vec4 c=texelFetch(uGrp,ivec2(g),0);gl_FragColor=vec4(S+T*c.rgb,T*c.a);return;
#endif
 for(int i=(k>>3)*8;i<=k;i++){vec4 c=texelFetch(uCur,ivec2(l+vec2(i&7,i>>3)*FD.xy),0);if(c.a<0.)c=vec4(0);float a=float(i)/64.,b=float(i+1)/64.;float ds=(b*b-a*a)*FZ;float e=exp(-c.a*ds);S+=T*c.rgb*(1.-e)/max(c.a,1e-6);T*=e;}gl_FragColor=vec4(S,T);}`,{uCur:u(null)},{STAGE:0}),froxInt2=pass(froxInt.fragmentShader.replace('varying vec2 vq;\n',''),{uGrp:u(rt.froxG.texture)},{STAGE:1});
const MARCH=`vec4 march(vec3 rd,float len,float jit){float n=float(VOL_STEPS);vec3 S=vec3(0);float T=1.,pt=0.;for(int i=0;i<VOL_STEPS;i++){float a=(float(i)+1.)/n;float nt=len*a*sqrt(a),ds=nt-pt,t=pt+ds*jit;pt=nt;vec3 p=uEye+rd*t;float dn;vec3 L=volIn(p,rd,dn);if(i%2==0)L+=volLocal(p,rd)*2.*dn;float e=exp(-dn*ds);S+=T*L*(1.-e)/max(dn,1e-6);T*=e;}return vec4(S,T);}`;
const volPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+FOG_LIB+TRACE_LIB+RAY_LIB+CAUSTIC+VOL_COMMON+MARCH+`uniform sampler2D gDep,uEpi;uniform vec2 uEpC;
void main(){float d=textureLod(gDep,vq,0.).r;vec3 rel=relPos(vq,min(d,.99995));float len=min(length(rel),420.);vec3 rd=normalize(rel);
#if EPI==1
 /* 極線取樣：沿太陽極線的 (角度,半徑) 表查詢；深度不符則退回逐像素步進 */
 vec2 e=(vq-uEpC)*vec2(uRes.x/uRes.y,1.);float r=length(e);vec2 q=vec2(atan(e.y,e.x)*.15915494+.5,sqrt(r/3.));vec4 a=texture(uEpi,q);if(r<3.){float ln=a.a;if(abs(ln-len)<len*.12+3.||(ln>400.&&len>400.)){float tau=fogTau(uEye,rd,len);gl_FragColor=vec4(a.rgb,exp(-tau));return;}}
#endif
 gl_FragColor=march(rd,len,ign(gl_FragCoord.xy,3));}`,{gDep:G.gDep,uEpi:u(rt.epi.texture),uEpC:u(V2(.5,.5))},{VOL_STEPS:32,EPI:0,VOL_RT:0});
const epiPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+FOG_LIB+TRACE_LIB+RAY_LIB+CAUSTIC+VOL_COMMON+MARCH+`uniform sampler2D gDep;uniform vec2 uEpC;void main(){float a=(vq.x-.5)*6.2831853,r=vq.y*vq.y*3.;vec2 uv=uEpC+vec2(cos(a),sin(a))*r/vec2(uRes.x/uRes.y,1.);if(any(lessThan(uv,vec2(-.02)))||any(greaterThan(uv,vec2(1.02)))){gl_FragColor=vec4(0,0,0,-1e4);return;}float d=textureLod(gDep,sat(uv),0.).r;vec3 rel=relPos(uv,min(d,.99995));float len=min(length(rel),420.);vec4 m=march(normalize(rel),len,.5);gl_FragColor=vec4(m.rgb,len);}`,{gDep:G.gDep,uEpC:volPass.uniforms.uEpC},{VOL_STEPS:32,VOL_RT:0});
const volBlur=pass(COMMON+`uniform sampler2D uCur,gDep;uniform vec2 uD;void main(){vec4 s=vec4(0);float w=0.;float z=linZ(textureLod(gDep,vq,0.).r);for(int i=-3;i<=3;i++){vec2 q=vq+uD*float(i);float k=exp(-float(i*i)*.16)*exp(-abs(linZ(textureLod(gDep,q,0.).r)-z)/(z*.06+.4));s+=textureLod(uCur,q,0.)*k;w+=k;}gl_FragColor=s/w;}`,{uCur:u(null),gDep:G.gDep,uD:u(V2())});

/* 步進與極線體積光的時間累積：依深度重新投影上一幀，再限制在鄰近範圍內，避免殘影 */
const volTemp=pass(COMMON+`uniform sampler2D uCur,uHist,gDep;uniform float uOn;uniform vec2 uSpotM;void main(){vec4 c=textureLod(uCur,vq,0.);vec3 rel=relPos(vq,min(textureLod(gDep,vq,0.).r,.99995));float l=length(rel);rel*=min(1.,420./l);vec4 k=uPVP*vec4(rel+uEye-uPrevEye,1.);vec2 t=k.xy/k.w*.5+.5;gl_FragColor=c;if(uOn<.5||k.w<=0.||any(lessThan(t,vec2(0)))||any(greaterThan(t,vec2(1))))return;
 vec2 px=2./vec2(textureSize(uCur,0));vec4 a=c,b=c;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec4 v=textureLod(uCur,vq+vec2(x,y)*px,0.);a=min(a,v);b=max(b,v);}vec4 e=(b-a)*.5+vec4(a.rgb*.25+.002,.02);vec4 h=clamp(textureLod(uHist,t,0.),a-e,b+e);gl_FragColor=mix(h,c,mix(.10,.5,uSpotM.x));}`,{uCur:u(null),uHist:u(null),uOn:u(0),gDep:G.gDep});

/* ───── 不透明合成：鏡面 IBL、天空、雲、星月、霧 ───── */
const skyExtras=`
vec3 skyFull(vec3 rd){vec3 c=sampleSky(normalize(vec3(rd.x,max(rd.y,.02),rd.z)),0.);float mu=dot(rd,uTrueSun);float up=smoothstep(-.03,.01,rd.y);
 vec3 sc=uSunE/max(max(uSunE.r,uSunE.g),max(uSunE.b,.001));c+=up*uDay*sc*(smoothstep(.99945,.99972,mu)*46.*(1.-.55*pow(sat(1.-(mu-.99945)/.00055),2.))+pow(sat(mu),900.)*1.1)*smoothstep(-.06,.02,uTrueSun.y)*(1.-.92*smoothstep(.75,.95,uCloud));
 if(uDay<.7&&rd.y>0.){float nt=(1.-uDay/.7);float an=uTime*.0011;vec3 d=vec3(rd.x*cos(an)-rd.z*sin(an),rd.y,rd.x*sin(an)+rd.z*cos(an));vec3 a=abs(d);vec2 q=a.x>a.y&&a.x>a.z?d.yz/a.x:a.y>a.z?d.xz/a.y:d.xy/a.z;float s=0.;vec3 st=vec3(0);for(int i=0;i<2;i++){vec2 g=q*(i==0?95.:210.)+float(i)*31.;vec2 id=floor(g);float h=hash12(id+a.x*0.);if(h>.965){vec2 o=vec2(hash12(id+3.),hash12(id+7.))*.6+.2;float m=smoothstep(i==0?.10:.16,0.,length(fract(g)-o));float tw=.65+.35*sin(uTime*(2.+h*9.)+h*99.);st+=m*tw*mix(vec3(1.,.82,.66),vec3(.7,.84,1.),hash12(id+9.))*(i==0?1.5:.6);}}
  /* 銀河：用方向的 3D 雜訊，六面投影交界才不會斷開；中間有暗塵帶 */float mb=d.x*.6+d.y*.2-d.z*.75+(nz3(d*.55+.31).r-.5)*.16,mw=(nz3(d*.8+.17).r*.6+nz3(d*2.1+.53).r*.4)*smoothstep(.36,0.,abs(mb));mw*=1.-.55*smoothstep(.09,0.,abs(mb-.02))*nz3(d*1.6).r;st+=mix(vec3(.040,.048,.085),vec3(.075,.060,.070),mw*mw)*mw*mw*2.0;c+=st*nt*smoothstep(0.,.2,rd.y)*(1.-smoothstep(.5,.9,uCloud));
  vec3 md=-uTrueSun;float mm=dot(rd,md);if(mm>.9992){vec3 b=normalize(cross(md,vec3(0,1,.01)));vec2 k=vec2(dot(rd,b),dot(rd,cross(b,md)))/.0385;float r=dot(k,k);if(r<1.){float cr=fbm2(k*3.+5.);c+=nt*vec3(.95,.97,1.)*(.55+.75*cr)*sqrt(1.-r*.6)*1.5*(1.-smoothstep(.6,.95,uCloud)*.9);}}c+=nt*vec3(.10,.13,.2)*pow(sat(mm),420.)*.7;}
 if(uRainbow>.01&&rd.y>-.02&&uTrueSun.y>0.){float a=degrees(acos(clamp(dot(rd,-uTrueSun),-1.,1.)));float x=(a-40.2)/2.4,y=(53.6-a)/3.2;vec3 b=vec3(0);if(x>-.2&&x<1.2)b=exp(-pow((vec3(.82,.5,.2)-x)/.20,vec3(2.)));if(y>-.2&&y<1.2)b+=exp(-pow((vec3(.82,.5,.2)-y)/.22,vec3(2.)))*.32;c+=(b*vec3(1.,.85,1.05)*.55+smoothstep(41.,30.,a)*.05)*uRainbow*uSunE*.33*smoothstep(-.02,.06,rd.y);}
 return c;}
`;
const compPass=pass(COMMON+GBUF+SKY_SAMPLE+CLOUD_LIB+FOG_LIB+FROX_LIB+BRDF+skyExtras+`uniform highp sampler3D uIrr;uniform float uIrrOn;
/* 大氣透視的天光只存在於照得到天空的空氣：沿視線取幾點的間接光和天空比較，密閉坑道裡就不會混入藍綠色的天空 */
float airSky(vec3 rel,float dist){if(uIrrOn<.5)return 1.;float ref=max(luma(sampleSky(vec3(0,1,0),6.)),1e-4),a=0.,w=0.;for(int i=0;i<4;i++){vec3 q=(uEye+rel*min(1.-1.2/max(dist,1.3),1.)*(float(i)+.5)/3.5)/BS-.5,b=floor(q),f=q-b;if(b.y<${MIN_Y}.||b.y>=${MIN_Y+VH-1}.||length(q.xz-uEye.xz/BS)>118.){a+=1.;w+=1.;continue;}vec4 s=vec4(0);for(int k=0;k<8;k++){ivec3 o=ivec3(k&1,(k>>1)&1,k>>2);vec3 m=mix(1.-f,f,vec3(o));ivec3 c=ivec3(b)+o;vec4 v=texelFetch(uIrr,ivec3(c.x&255,c.z&255,c.y-(${MIN_Y})),0);s+=vec4(v.rgb,1.)*(m.x*m.y*m.z)*step(.5,v.a);}if(s.w<.02)continue;float r=sat(luma(s.rgb)/s.w/ref*2.);a+=r*r;/* 洞口附近只漏進一點天光，霧也只能有那麼多 */w+=1.;}return w>0.?a/w:0.;}
uniform sampler2D uLit,uAux,uRef,uCld,uVol;uniform float uRefOn,uVolOn,uCldOn,uCld2;
/* 平面雲：直接以畫面解析度計算，邊緣有碎絮，朝太陽的一側亮、背側暗 */
vec4 flatCloud(vec3 rd,vec3 sky){float H=CL0+34.-uEye.y;if(rd.y<.025||H<4.)return vec4(0,0,0,1);vec3 p=uEye+rd*(H/rd.y);float cv=cloudCover(p.xz);if(cv<.01)return vec4(0,0,0,1);vec3 w=vec3(uTime*.004*uWind.x,0.,uTime*.004*uWind.y),q=p*vec3(.0062,.0085,.0062)+w;
 float b=nz3(q).r,e=nz3(q*3.9+vec3(0,uTime*.012,0)).g,d=sat((b*.75+.42)*1.35-(1.-cv));d=sat(d*1.7-(1.-e)*.50*(1.-d));if(d<=0.)return vec4(0,0,0,1);
 vec3 o=p+vec3(uSunDir.x,0,uSunDir.z)*38.;float s=sat((nz3(o*vec3(.0062,.0085,.0062)+w).r*.75+.42)*1.35-(1.-cloudCover(o.xz)));float li=mix(1.,.38,sat(s*.9+d*.25)),mu=pow(sat(dot(rd,uSunDir)),6.);float a=smoothstep(0.,.42,d)*smoothstep(.025,.15,rd.y);return vec4((uSunE*(.27+.25*mu*(1.-d))*li+sky*.55+vec3(.012))*a,1.-a);}
void main(){ivec2 p=ivec2(gl_FragCoord.xy);Surf s=surfAt(p,vq);vec4 lit=texelFetch(uLit,p,0);vec3 rd=normalize(relPos(vq,.9));vec3 c=vec3(0);bool geo=s.cov>.002&&s.d<1.;float dist=geo?length(s.rel):1e6;
 if(geo){vec3 V=normalize(-s.rel);vec3 f0=mix(vec3(mix(.04,.34*uPudR,smoothstep(.075,.035,s.rough)*step(.01,uPudR))),s.alb,s.metal);float nv=abs(dot(s.n,V))+1e-3;vec2 ab=envAB(s.rough,nv);vec3 aux=texelFetch(uAux,p,0).rgb;vec3 r;
  if(uRefOn>.5){vec3 a=vec3(0);float w=0.;float z=linZ(s.d);float rr=s.rough<.05?0.:mix(1.,3.,s.rough)/uRes.y;for(int i=0;i<5;i++){vec2 o=i==0?vec2(0):vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*rr;vec2 q=vq+o;float k=exp(-abs(linZ(textureLod(gDep,q,0.).r)-z)/(.02*z+.05))+.001;a+=textureLod(uRef,q,0.).rgb*k;w+=k;}r=a/w;}else r=mix(sampleSky(reflect(-V,s.n),s.rough*6.),aux,.5);
  c=lit.rgb+r*(f0*ab.x+ab.y)*mix(s.cav,1.,.4);}
 vec3 sky=vec3(0);if(s.cov<.999||!geo)sky=skyFull(rd)*caveSky(rd);
 vec4 cl=uCldOn>.5?textureLod(uCld,vq,0.):uCld2>.5&&(!geo||s.cov<.999)?flatCloud(rd,sky):vec4(0,0,0,1);sky=sky*cl.a+cl.rgb*caveSky(rd);if(geo&&uEye.y>250.)c=c*cl.a+cl.rgb;
 /* 在地下大空洞裡：看不到天空和雲，遠方沉入該區的幽暗色調 */{float hall=smoothstep(.02,.07,uUnder.x+uUnder.y+uUnder.z)*uCave;sky=mix(sky,uUnder*.12+sky*smoothstep(.93,.99,rd.y),hall);}
 if(uSub>.5){vec3 rel=geo?s.rel:rd*400.;c=applyFog(geo?c:vec3(0),vq,rel);if(!geo){gl_FragColor=vec4(c,1.);return;}gl_FragColor=vec4(c,1.);return;}
 if(geo&&uFogMode>.5){
  /* 大氣透視：遠景逐漸融入該方向的天空散射色 */
  float ap=1.-exp(-dist*.00027*(1.+uWet*1.6));vec3 hz=sampleSky(normalize(vec3(rd.x,max(rd.y,.02),rd.z)),1.)*(1.-uCave);ap*=1.-uCave;if(ap>1e-5)ap*=airSky(s.rel,dist);
  if(uFroxOn>.5){vec4 f=froxSample(vq,dist);c=c*f.a+f.rgb;c=mix(c,hz,ap);}
  else if(uVolOn>.5){vec4 f=textureLod(uVol,vq,0.);c=c*f.a+f.rgb;c=mix(c,hz,ap);}
  else{float tau=uFogMode<1.5?fogK()*dist*.0012:fogTau(uEye,rd,dist);if(tau>1e-5)tau*=airSky(s.rel,dist);c=mix(hz,c,exp(-tau));}
  if(uCave>.5)c=mix(c,uUnder*.12,1.-exp(-max(dist-24.,0.)*.0022));
  /* 視距邊緣淡出 */
  vec4 ff=uFroxOn>.5?froxSample(vq,420.):uVolOn>.5?textureLod(uVol,vq,0.):vec4(0,0,0,1);
  if(uHallR>0.){/* 地底視線盡頭沉入黑暗，看不到模型的邊界 */c=mix(c,uUnder*.12,smoothstep(uHallR*.6,uHallR*.95,length(s.rel.xz)));}else{if(uFarOn>.5&&dist>420.)c=mix(hz,c,exp(-(dist-420.)*.0004*(.5+fogK()+uMist*2.+uWet)));float rim=uFarOn>.5?1000.:VIEWD;c=mix(c,hz*mix(1.,ff.a,.8)+ff.rgb*.8+uUnder*.12,smoothstep(rim*mix(.76,.62,uFarOn),rim*.98,length(s.rel.xz)));}}
 if(uFogMode>.5){vec4 f=uFroxOn>.5?froxSample(vq,420.):uVolOn>.5?textureLod(uVol,vq,0.):vec4(0,0,0,1);sky=sky*mix(1.,f.a,.8)+f.rgb*.8;}
 vec4 o=vec4(max(mix(sky,c,geo?s.cov:0.),vec3(0)),1.);if(badV(o))o=vec4(0,0,0,1);gl_FragColor=o;}`.replace(/VIEWD/g,'uViewD').replace('uniform sampler2D uLit','uniform float uViewD,uFarOn;uniform sampler2D uLit'),{...G,uLit:u(null),uAux:u(null),uRef:u(null),uCld:u(null),uVol:u(rt.vol.texture),uRefOn:u(1),uVolOn:u(0),uCldOn:u(0),uViewD:u(224),uFarOn:u(0),uCld2:u(0)});
const copyPass=pass(`uniform sampler2D uCur;void main(){gl_FragColor=texture2D(uCur,vq);}`,{uCur:u(null)});

/* ───── 流體：淺水方程（交錯網格，隨玩家移動；方塊是反射邊界） ───── */
const RIP_N=LITE?256:384,RIP_DX=.25,ripRT=[0,1].map(()=>new THREE.WebGLRenderTarget(RIP_N,RIP_N,{type:HF,minFilter:LF,magFilter:LF,depthBuffer:false})),RIPC=COMMON+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+`uniform sampler2D uP2;uniform vec2 uO;bool wall(ivec2 p){vec2 w=uO+(vec2(p)+.5)*${RIP_DX};return voxAt(ivec3(floor(vec3(w.x,uRipY-.4,w.y)/BS))).b>0.;}
vec4 R(ivec2 p){return any(lessThan(p,ivec2(0)))||any(greaterThanEqual(p,ivec2(${RIP_N})))?vec4(0):texelFetch(uP2,p,0);}`;
const ripA=pass(RIPC+`uniform ivec2 uSh;uniform vec4 uImp[24];uniform int uIn;void main(){ivec2 p=ivec2(gl_FragCoord.xy);ivec2 q=p+uSh;vec4 c=R(q);float hx=R(q-ivec2(1,0)).r,hz=R(q-ivec2(0,1)).r;const float K=22./60./${RIP_DX};c.g=(c.g-K*(c.r-hx))*.997;c.b=(c.b-K*(c.r-hz))*.997;if(wall(p)){gl_FragColor=vec4(0);return;}if(wall(p-ivec2(1,0)))c.g=0.;if(wall(p-ivec2(0,1)))c.b=0.;
 vec2 w=uO+(vec2(p)+.5)*${RIP_DX};for(int i=0;i<uIn;i++){vec2 d=w-uImp[i].xy;float r=uImp[i].z,e=dot(d,d)/(r*r);if(e<9.){c.r+=uImp[i].w*(1.-e)*exp(-e);c.a=min(1.5,c.a+abs(uImp[i].w)*exp(-e)*.55);}}gl_FragColor=c;}`,{uP2:u(null),uO:u(V2()),uSh:u(V2()),uImp:u(Array.from({length:24},()=>V4())),uIn:u(0)});
const ripB=pass(RIPC+`void main(){ivec2 p=ivec2(gl_FragCoord.xy);vec4 c=R(p);if(wall(p)){gl_FragColor=vec4(0);return;}const float K=3.2/60./${RIP_DX};c.r-=K*(R(p+ivec2(1,0)).g-c.g+R(p+ivec2(0,1)).b-c.b);vec2 e=min(vec2(p),float(${RIP_N})-vec2(p));c.r*=.9975*smoothstep(0.,14.,min(e.x,e.y)+4.);c.r=clamp(c.r,-1.6,1.6);float n=(R(p+ivec2(1,0)).a+R(p-ivec2(1,0)).a+R(p+ivec2(0,1)).a+R(p-ivec2(0,1)).a)*.25;c.a=mix(c.a,n,.12)*.986+max(0.,abs(c.g)+abs(c.b)-1.4)*.03;gl_FragColor=c;}`,{uP2:u(null),uO:ripA.uniforms.uO});
const ripQ=[];let ripI=0,ripT=0,ripOX=null,ripOZ=0;
/** 在水面施加擾動：r 為半徑、s 為高度（負值＝壓下） */
let ripHard=0,ripLast=-1e9,ripIdle=false;
/** 推動水面；soft 表示地上的積水，不會搶走湖面的模擬 */
function ripple(x,z,r,s,y,soft){if(!cfg.swe)return;const now=performance.now();if(soft){if(now-ripHard<4e3&&Math.abs(y-U.uRipY.value)>1.6)return;}else ripHard=now;if(y!==undefined&&Math.abs(y-U.uRipY.value)>1.6){if(Math.hypot(x-camera.position.x,z-camera.position.z)<26)U.uRipY.value=y;else return;}ripLast=now;ripQ.push([x,z,Math.max(.45,r),s]);if(ripQ.length>240)ripQ.shift();}
function stepSwe(dt){if(!cfg.swe){U.uRipY.value=-9999;return;}ripT=Math.min(ripT+dt,3/60);const S=RIP_N*RIP_DX;U.uRipO.value.z=S;
 /* 手機：水面 16 秒沒有擾動就停止模擬，清成平靜的水面 */if(LITE){if(!ripQ.length&&performance.now()-ripLast>16e3){if(!ripIdle){ripIdle=true;renderer.setClearColor(0,0);for(const r of ripRT){renderer.setRenderTarget(r);renderer.clear(true,false,false);}U.uRip.value=ripRT[ripI].texture;}ripT=0;return;}ripIdle=false;}
 while(ripT>=1/60){ripT-=1/60;const nx=Math.round((camera.position.x-S/2)/RIP_DX),nz=Math.round((camera.position.z-S/2)/RIP_DX),A=ripA.uniforms;if(ripOX===null){ripOX=nx;ripOZ=nz;}A.uSh.value.set(nx-ripOX,nz-ripOZ);ripOX=nx;ripOZ=nz;A.uO.value.set(nx*RIP_DX,nz*RIP_DX);const n=Math.min(24,ripQ.length);for(let i=0;i<n;i++)A.uImp.value[i].set(...ripQ[i]);ripQ.splice(0,n);A.uIn.value=n;A.uP2.value=ripRT[ripI].texture;drawQuad(ripA,ripRT[1-ripI]);ripB.uniforms.uP2.value=ripRT[1-ripI].texture;drawQuad(ripB,ripRT[ripI]);U.uRipO.value.set(nx*RIP_DX,nz*RIP_DX,S);}
 U.uRip.value=ripRT[ripI].texture;}
