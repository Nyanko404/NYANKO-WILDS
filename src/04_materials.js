/* ───── 方塊材質：G-buffer 與前向（平面反射／探針）共用一份著色器 ───── */
const mat=(o,defs={})=>{const m=new THREE.ShaderMaterial({uniforms:{...U,...(o.uniforms||{})},vertexShader:'precision highp float;precision highp int;\n'+o.vs,fragmentShader:o.fs,side:o.side??THREE.FrontSide,transparent:!!o.transparent,depthTest:o.depthTest??true,depthWrite:o.depthWrite??true,blending:o.blending??THREE.NoBlending,toneMapped:false,defines:{TEMPORAL:1,...defs}});m.premultipliedAlpha=true;return m;};
/* 圖集座標 → 紋理陣列（xy=圖磚內座標、z=層） */
const ATL_FN=`vec3 atl(vec2 u){vec2 s=vec2(${(TILE_STRIDE/ATLAS_WIDTH).toFixed(8)},${(TILE_STRIDE/ATLAS_HEIGHT).toFixed(8)}),q=vec2(u.x,1.-u.y)/s,k=floor(q),f=fract(q);f.y=1.-f.y;return vec3((f-${(TILE_PADDING/TILE_STRIDE).toFixed(8)})*${(TILE_STRIDE/TILE_SIZE).toFixed(8)},k.y*${ATLAS_COLS}.+k.x);}`;
const WIND_VS=`
uniform float uTime,uGust;uniform vec2 uWind;uniform vec3 uPlayer;
vec3 windOffset(vec3 w,float amt){float g=sin(dot(w.xz,uWind)*.09-uTime*1.7)*.5+.5;float f=sin(uTime*3.1+w.x*.9+w.z*1.3)*.5+sin(uTime*5.3+w.x*2.1-w.z*1.7)*.25;return vec3(uWind.x*(g*.55+f*.22),-.05*g,uWind.y*(g*.55+f*.22))*amt*uGust;}
`;
const BLOCK_VS=`
attribute vec4 tint;attribute vec4 blockTransitions;
varying vec2 vUv2;varying vec4 vTint;varying vec3 vRel,vN,vW;flat varying vec4 vTr;varying float vSway;
uniform vec3 uEye;
${WIND_VS}
void main(){
 vec3 p=position;vec4 tr=blockTransitions;float fl=tr.z;vec3 w=(modelMatrix*vec4(p,1.)).xyz;
 float bits=floor(fl+.5);
 if(mod(floor(bits/16.),2.)>.5){float ph=uTime*11.+w.x*.62+w.z*.79;w+=vec3(sin(ph)*.095,cos(ph*1.17)*.15,cos(ph*.67)*.075)*(mod(floor(bits/128.),2.)>.5?.07:1.);}
 if(mod(floor(bits/32.),2.)>.5&&mod(bits,2.)>.5){w+=windOffset(w,.55);vec2 d=w.xz-uPlayer.xz;float l=length(d);w.xz+=d/max(l,.1)*max(0.,1.-l/3.)*.8*step(abs(w.y-uPlayer.y),6.);}
 if(mod(floor(bits/256.),2.)>.5)w+=windOffset(w,.16);
 vUv2=uv;vTint=tint;vTr=tr;vW=w;vRel=w-uEye;vN=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const FORWARD_LIB=COMMON+SHADOW_LIB+CLOUD_LIB+SKY_SAMPLE+`
uniform highp sampler3D uIrr;uniform float uIrrOn;
vec3 forwardLight(vec3 alb,vec3 n,vec3 w,float sky,vec3 emi){float nl=max(dot(n,uSunDir),0.);float s=shadowHard(w+n*.25)*cloudShadow(w);vec3 amb=sampleSky(normalize(n+vec3(0,.6,0)),4.)*(.35+.65*sky)*.8;
 vec3 q=(w+n*2.2)/BS;ivec3 c=ivec3(floor(q));if(uIrrOn>.5&&c.y>=${MIN_Y}&&c.y<${MAX_Y}){vec4 v=texelFetch(uIrr,ivec3(c.x&255,c.z&255,c.y-(${MIN_Y})),0);if(v.a>.5)amb=v.rgb;}
 return alb*(uSunE*nl*s+amb)+emi;}
`;
const GOUT=`layout(location=1) out vec4 oNrm;layout(location=2) out vec4 oAlb;layout(location=3) out vec4 oMat;
void gout(vec3 emi,vec3 n,vec3 gn,vec3 alb,float cav,float rough,float metal,float micro,float kind){gl_FragColor=vec4(min(emi,vec3(60.)),1.);oNrm=vec4(octE(n),octE(gn));oAlb=vec4(sqrt(sat(alb)),cav);oMat=vec4(rough,metal,micro,kind/255.);}
`;
const blockMat=mat({uniforms:{uObjWet:u(0),uMudO:u(V2()),uBlend:u(1)},vs:BLOCK_VS,fs:FORWARD_LIB+GOUT+WET_LIB+`
uniform sampler2DArray uAtlasC,uAtlasN,uAtlasS,uAtlasE;uniform float uBlend,uNrmK,uPomK,uTileTexel,uPom,uForward,uClipY,uPixelStyle;
varying vec2 vUv2;varying vec4 vTint;varying vec3 vRel,vN,vW;flat varying vec4 vTr;varying float vSway;
const vec2 AR=vec2(1.,2.);
const float ST=${(TILE_STRIDE/ATLAS_WIDTH).toFixed(8)},PD=${(TILE_PADDING/ATLAS_WIDTH).toFixed(8)},TS=${(TILE_SIZE/ATLAS_WIDTH).toFixed(8)};
const vec2 EXT=TS*AR;vec2 gOrg,gOrg2;float gL,gL2;
vec4 tg(sampler2DArray a,vec2 q,vec2 dx,vec2 dy){return textureGrad(a,vec3((q-gOrg)/EXT,gL),dx/EXT,dy/EXT);}
float hg(vec2 q,float l){return textureLod(uAtlasS,vec3((q-gOrg)/EXT,gL),l).a;}
vec4 tx(sampler2DArray a,vec2 q,vec2 o,float b,vec2 dx,vec2 dy){vec4 c=tg(a,q,dx,dy);return b<=.001?c:mix(c,textureGrad(a,vec3((o-gOrg2)/EXT,gL2),dx/EXT,dy/EXT),b);}
void main(){
 if(vW.y<uClipY)discard;
 float bits=floor(vTr.z+.5);bool plain=mod(floor(bits/64.),2.)>.5,flame=mod(floor(bits/16.),2.)>.5,plant=mod(floor(bits/32.),2.)>.5,leaf=mod(floor(bits/256.),2.)>.5,hand=mod(floor(bits/128.),2.)>.5;
 vec3 N=normalize(vN),dp1=dFdx(vRel),dp2=dFdy(vRel);
 if(plain){vec3 g=N;vec3 a=vTint.rgb*vTint.rgb;float glow=vTr.x/255.;if(uForward>.5){gl_FragColor=vec4(forwardLight(a,g,vW,1.,a*glow*6.),1.);return;}float ro=vTr.y>0.?vTr.y/255.:.82,mi=1.;vec3 n=g;float me0=0.;if(!hand)mudBody(vW,uObjWet,a,ro,me0);wetSurf(vec2(0),vW,g,max(hand?uHandWet:uObjWet,hand?0.:soakAt(vW)),0.,0.,0.,a,ro,n,mi);gout(a*glow*6.,n,g,a,1.,ro,0.,1.,hand?3.:4.);return;}
 float id=0.;vec2 stride=ST*AR;vec2 ti=floor(vec2(vUv2.x,1.-vUv2.y)/stride);id=ti.y*${ATLAS_COLS}.+ti.x+1.;
 vec2 org=vec2(ti.x*stride.x,1.-(ti.y+1.)*stride.y)+PD*AR,ext=TS*AR;gOrg=org;gL=id-1.;
 vec2 dx=dFdx(vUv2),dy=dFdy(vUv2);
 float gl=max(length(dx/AR),length(dy/AR))/(TS*uTileTexel);float k=min(1.,20./max(gl,.001))*uMipK;vec2 gx=dx*k,gy=dy*k;
 /* 由導數建立切線空間 */
 vec2 st1=dx/AR,st2=dy/AR;vec3 q1=cross(dp2,N),q0=cross(N,dp1);vec3 T=q1*st1.x+q0*st2.x,Bt=q1*st1.y+q0*st2.y;float dt=max(dot(T,T),dot(Bt,Bt));float sc=dt==0.?0.:inversesqrt(dt);mat3 F=mat3(T*sc,Bt*sc,N);
 float dist=length(vRel);vec3 V=-vRel/dist;vec3 ve=vec3(dot(V,F[0]),dot(V,F[1]),dot(V,N));
 vec2 q=vUv2;vec2 lo=org+TS*uTileTexel*.5*AR,hi=org+ext-TS*uTileTexel*.5*AR;float micro=1.;
 float fd=(1.-smoothstep(34.,78.,dist))*smoothstep(.06,.24,ve.z);
 if(fd>.01&&!plant&&!leaf&&!flame&&uPom>.5){ /* 視差遮蔽貼圖 + 自陰影 */
  vec2 e=min(vUv2-org,org+ext-vUv2)/AR/TS;fd*=smoothstep(.0,.05,min(e.x,e.y));
  /* 高度圖用固定層級取樣，步數隨距離遞減 */float hl=max(0.,log2(max(gl*k,1e-4)));float n=max(4.,floor(mix(uPom,uPom*.45,ve.z)*(1.-.6*smoothstep(10.,60.,dist))));float ld=1./n;vec2 sv=ve.xy/max(ve.z,.22)*uPomK*TS*AR*fd*ld,pv=q;float dep=0.,pg=0.;
  for(float i=0.;i<n;i++){float g=hg(q,hl)-dep;if(g<=0.){q=mix(pv,q,sat(pg/max(pg-g,1e-5)));break;}pg=g;pv=q;q=clamp(q-sv,lo,hi);dep+=ld;}
  vec3 ls=vec3(dot(uSunDir,F[0]),dot(uSunDir,F[1]),dot(uSunDir,N));
  if(ls.z>.05&&uPom>10.&&dist<48.){float h0=hg(q,hl);vec2 sl=ls.xy/max(ls.z,.2)*uPomK*TS*AR*fd*h0/5.;float occ=0.;for(float i=1.;i<=5.;i++){float hs=hg(clamp(q+sl*i,lo,hi),hl);occ=max(occ,(h0*(1.-i/5.)-hs)*(1.2-i*.12));}micro=1.-sat(occ*3.2)*fd;}
 }
 /* 相鄰材質過渡 + 方塊倒角 */
 vec2 lf=sat((vUv2-org)/ext);vec4 ed=vec4(lf.x,1.-lf.x,lf.y,1.-lf.y);vec4 ad=vec4(mod(vTr.x,128.),floor(vTr.x/128.),mod(vTr.y,128.),floor(vTr.y/128.));
 /* 方塊過渡：交界線以世界座標雜訊位移，兩側權重互補所以連續；再依兩種材質的高度咬合 */
 float wob=((vnoise(vW.xz*1.35+vW.y*1.1)-.5)*.30+(vnoise(vW.xz*4.3+vW.y*3.7+7.)-.5)*.13)*uBlend,bw=.05+.13*uBlend;vec4 sd=vec4(lf.x-wob,1.-lf.x+wob,lf.y-wob,1.-lf.y+wob),inf=smoothstep(vec4(bw),vec4(-bw),sd)*step(.5,ad)*step(.01,uBlend);float bl=inf.x,nt=ad.x;vec2 op=vec2(1.-lf.x,lf.y);
 if(inf.y>bl){bl=inf.y;nt=ad.y;op=vec2(1.-lf.x,lf.y);}if(inf.z>bl){bl=inf.z;nt=ad.z;op=vec2(lf.x,1.-lf.y);}if(inf.w>bl){bl=inf.w;nt=ad.w;op=vec2(lf.x,1.-lf.y);}
 float ni=max(0.,nt-1.);vec2 no=vec2(mod(ni,${ATLAS_COLS}.)*stride.x,1.-(floor(ni/${ATLAS_COLS}.)+1.)*stride.y)+PD*AR;gOrg2=no;gL2=ni;vec2 oq=clamp(no+op*ext,no+TS*uTileTexel*.5*AR,no+ext-TS*uTileTexel*.5*AR);
 if(bl>.002){float da=tg(uAtlasS,q,gx,gy).a,db=textureGrad(uAtlasS,vec3((oq-no)/EXT,ni),gx/EXT,gy/EXT).a;bl=smoothstep(.22,.78,bl+(da-db)*.9*bl*(1.-bl)*4.*.6);}
 vec4 col=tx(uAtlasC,q,oq,bl,gx,gy);
 if((leaf||plant)){float a=tg(uAtlasC,vUv2,gx,gy).a;a*=1.+max(0.,log2(max(gl,1.)))*.22;if(a<.42)discard;}
 vec4 nm=tx(uAtlasN,q,oq,bl,gx,gy),sf=tx(uAtlasS,q,oq,bl,gx,gy);vec3 em=tg(uAtlasE,q,gx,gy).rgb;em*=em;
 vec3 alb=col.rgb*col.rgb;vec3 tn=vTint.rgb*1.9922;float green=(id==25.)?smoothstep(.0,.05,alb.g-max(alb.r,alb.b)*1.02):1.;alb*=mix(vec3(1),tn,green);
 float bv=.055;vec4 bb=(1.-smoothstep(vec4(0),vec4(bv),ed))*vec4(mod(bits,2.),mod(floor(bits/2.),2.),mod(floor(bits/4.),2.),mod(floor(bits/8.),2.));
 if(plant||leaf||flame)bb=vec4(0);
 vec3 tnm=vec3((nm.xy*2.-1.),0.);tnm.z=sqrt(max(.04,1.-dot(tnm.xy,tnm.xy)));tnm.xy*=plant||leaf?1.:uNrmK;tnm.xy+=vec2(bb.y-bb.x,bb.w-bb.z)*.62;vec3 n=normalize(F*tnm);if(dt==0.||any(isnan(n)))n=N;if(!gl_FrontFacing&&!plant)n=-n;
 float rough=sf.g,metal=sf.b,cav=sf.r*vTint.a;
 /* 大尺度變化：打破重複感 */
 float macro=fbm2(vW.xz*.045+vW.y*.03),mac2=vnoise(vW.xz*.31+vW.y*.27);
 if(metal<.5&&!flame)alb*=.80+.28*macro+.14*mac2;
 alb*=1.+dot(bb,vec4(1))*.10*(1.-metal);
 float kind=0.;if(leaf||plant){kind=1.;n=normalize(mix(n,normalize(N+vec3(0,.35,0)),plant?.8:.25));}
 if(id==14.||id==47.||id==82.||id==81.||id==84.||id==89.)kind=id==81.?1.:2.;if(id==47.||id==82.)rough=min(rough,.16);
 if(id==78.){float t=uTime*.07;vec2 p=(abs(N.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y+uTime*.6))*.42;float a=fbm2(p+vec2(t,-t*.7)),b=fbm2(p*1.9+a*2.+vec2(-t*1.3,t));float c=smoothstep(.42,.62,a*.55+b*.5);alb=mix(vec3(.02,.012,.01),vec3(.9,.3,.05),1.-c);em=mix(vec3(9.,2.1,.18),vec3(.35,.03,.0),c)*(.8+.35*sin(uTime*1.3+a*9.));rough=mix(.5,.9,c);}
 else if(id==79.)em*=(1.6+.7*sin(uTime*1.1+vW.x*.5+vW.z*.7));
 else if(flame)em*=2.6+.9*sin(uTime*13.+vW.x*3.);
 else em*=id==86.?2.2:3.4;
 /* 泥土染色：牆腳飛濺、鄰接邊緣暈染 */
 if(!plant&&!leaf&&!flame&&uStain>.01){vec2 sq=abs(N.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y);float m=0.,sn=vnoise(sq*.9)*.55+vnoise(sq*2.7)*.3+vnoise(sq*8.)*.15;if(mod(floor(bits/512.),2.)>.5){float y=fract(vW.y/BS+1e-4);m=smoothstep(.72,.10,y+(sn-.5)*1.0);m=max(m,step(.70+y*.22,vnoise(sq*6.3+3.))*smoothstep(.95,.15,y)*.8);}
  vec4 eb=mod(floor(bits/vec4(1024.,2048.,4096.,8192.)),2.);vec4 es=eb*smoothstep(vec4(.24),vec4(0.),ed+(sn-.5)*.42);m=max(m,max(max(es.x,es.y),max(es.z,es.w))*.8);mudOn(sq,m*min(uStain,1.3)*(.78+.42*uWet),uWet*vTr.w,alb,rough,metal);
  bool so=id==1.||id==2.||id==15.||id==16.||id==45.||id==96.;gTurb=so?.80:id==7.||id==77.||id==44.?.6:.10+dot(eb,vec4(.24));if(id==7.)gSilt=vec3(.26,.20,.115);else if(id==77.)gSilt=vec3(.25,.11,.05);}
 /* 濕潤與水窪 */
 {bool sol=!plant&&!leaf&&!flame;if(uSnowC>.01&&!flame&&id!=78.&&vTr.w>.5){float sc=smoothstep(.0,.28,uSnowC*1.25-(1.-smoothstep(.45,.9,N.y+(plant?.6:0.)))-vnoise(vW.xz*.9)*.32-(1.-sf.a)*.10);if(plant)sc*=.7;alb=mix(alb,vec3(.80,.85,.92),sc);rough=mix(rough,.72,sc);metal*=1.-sc;n=normalize(mix(n,N+(n-N)*.35,sc));if(sc>.5&&sol)kind=2.;}
  /* 拋光金屬：平坦處磨成鏡面，接縫與鉚釘保留凹凸 */if(metal>.6){float k=uMirror*smoothstep(.75,.25,sf.a);rough=mix(rough,rough*.10,k);n=normalize(mix(n,N,k*.93));}
  if(!flame&&id!=78.){float wt=max(vTr.w*uWet,soakAt(vW));if(sol)wt=max(wt,(1.-smoothstep(uSea+.15,uSea+1.5+vnoise(vW.xz*.7)*1.4,vW.y))*.9);vec2 wq=abs(N.y)>.6?vec2(0):vec2(abs(N.x)>.5?vW.z:vW.x,vW.y);if(!sol)wq=vec2(0);wetSurf(wq,vW,N,wt,sf.a,sol?1.:0.,metal,alb,rough,n,micro);}}
 if(!plant&&!leaf){vec3 d1=dFdx(n),d2=dFdy(n);float a2=rough*rough;a2=sqrt(a2*a2+min(.35*(dot(d1,d1)+dot(d2,d2)),.12)*(1.-gPud*.97));rough=sqrt(a2);} /* 鏡面抗鋸齒：法線變化劇烈處提高粗糙度 */
 if(uForward>.5){gl_FragColor=vec4(forwardLight(alb,n,vW,vTr.w,em),1.);return;}
 gout(em,n,N,alb,cav,clamp(rough,.035,1.),metal,micro,kind);
}`});
const grassMat=mat({side:THREE.DoubleSide,vs:`
attribute vec4 inst,itint;varying vec3 vRel,vN,vT,vW;varying float vH;uniform vec3 uEye;uniform float uGrassDist;
${WIND_VS}
void main(){float r=inst.w,a=r*40.;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 p=position;p.xz=R*p.xz;vec3 w0=(modelMatrix*vec4(inst.xyz,1.)).xyz;float d=length(w0-uEye);float f=1.-smoothstep(uGrassDist*.62,uGrassDist,d+r*uGrassDist*.2);
 float h=uv.y;p*=vec3(1.15,.72+.75*fract(r*17.3),1.15)*vec3(f,f,f);vec3 w=w0+p;w+=windOffset(w0,h*h*1.15);vec2 q=w.xz-uPlayer.xz;float l=length(q);w.xz+=q/max(l,.1)*max(0.,1.-l/2.6)*h*1.1*step(abs(w.y-uPlayer.y),5.);w.y-=max(0.,1.-l/2.6)*h*.35*step(abs(w.y-uPlayer.y),5.);
 vN=normalize(vec3(R*normal.xz*.45,1.)).xzy;vH=h;vW=w;vRel=w-uEye;float v=.82+.36*fract(r*9.1);vT=itint.rgb*1.99*v*mix(vec3(1),vec3(1.25,1.12,.7),step(.86,fract(r*5.7)));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(f<=.01)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+WET_LIB+`varying vec3 vRel,vN,vT,vW;varying float vH;void main(){vec3 a=mix(vec3(.035,.075,.014),vec3(.25,.47,.085),vH*vH*.8+vH*.2)*vT;float wt=sat(max(uWet,soakAt(vW))*uWetK);a*=1.-.38*wt;a=mix(a,vec3(.72,.76,.82),sat(uSnowC*1.4-.25)*smoothstep(.15,.9,vH));gout(vec3(0),normalize(vN),vec3(0,1,0),a,mix(.45,1.,vH),mix(.62,.20,wt),0.,1.,1.);}`,uniforms:{uGrassDist:u(110)}});
const shadowMat=mat({side:THREE.DoubleSide,vs:`attribute vec4 blockTransitions;varying vec2 vUv2;varying float vA;${WIND_VS}
void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;float b=floor(blockTransitions.z+.5);vA=mod(floor(b/32.),2.)+mod(floor(b/256.),2.);if(mod(floor(b/32.),2.)>.5&&mod(b,2.)>.5)w+=windOffset(w,.55);if(mod(floor(b/256.),2.)>.5)w+=windOffset(w,.16);vUv2=uv;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);if(mod(floor(b/16.),2.)>.5)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:`precision highp float;uniform highp sampler2DArray uAtlasC;uniform float uTexLod;varying vec2 vUv2;varying float vA;${ATL_FN}void main(){if(vA>.5&&textureLod(uAtlasC,atl(vUv2),uTexLod+1.).a<.4)discard;gl_FragColor=vec4(1.);}`});

/* ───── 水：折射、吸收、菲涅耳、SSR/RTR/平面反射、岸邊泡沫 ───── */
const uOpaque={uScene:u(null),gDep:u(null)};
const DEPTH_CUT=`uniform sampler2D gDep;void depthCut(){if(gl_FragCoord.z>texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r)discard;}`;
const waterMat=mat({side:THREE.DoubleSide,uniforms:uOpaque,vs:`
attribute float waveWeight,waterDepth;varying vec3 vW,vRel,vN;varying float vWt,vFlat;uniform vec3 uEye;uniform float uTime;
float waveH(vec2 p,float t){return sin(dot(p,vec2(.21,.11))-t*1.15)*.16+sin(dot(p,vec2(-.13,.33))-t*1.5)*.1+sin(dot(p,vec2(.47,-.29))+t*1.9)*.055;}
void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;vFlat=w.y;w.y+=waveH(w.xz,uTime)*waveWeight;vW=w;vRel=w-uEye;vN=normal;vWt=waveWeight;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fs:COMMON+SHADOW_LIB+CLOUD_LIB+SKY_SAMPLE+TRACE_LIB+FOG_LIB+FROX_LIB+BRDF+DEPTH_CUT+`
uniform sampler2D uScene,uRefl;uniform mat4 uReflM;uniform float uReflY,uReflOn,uRtrOn;varying vec3 vW,vRel,vN;varying float vWt,vFlat;
void main(){
 depthCut();vec2 uv=gl_FragCoord.xy/uRes;float dist=length(vRel);vec3 V=-vRel/dist;bool top=vN.y>.5;
 vec2 sl;vec3 n;vec4 rp=vec4(0);if(top){sl=waveSlope(vW.xz,uTime)*mix(1.,.35,smoothstep(40.,260.,dist));if(uWet>.05){vec2 g=vW.xz*1.6;for(int i=0;i<2;i++){vec2 c=floor(g),f=fract(g)-.5;float h=hash12(c+float(i)*17.),t=fract(uTime*1.3+h);float r=length(f);sl+=f/max(r,.02)*sin((r-t*.5)*42.)*smoothstep(.06,0.,abs(r-t*.5))*(1.-t)*.5*uWet;g=g*1.31+3.7;}}rp=ripAt(vec3(vW.x,vFlat,vW.z));sl+=rp.xy*1.15;n=normalize(vec3(-sl.x,1.,-sl.y));}
 else{vec2 p=abs(vN.x)>.5?vW.zy:vW.xy;float a=vnoise(p*vec2(2.2,.6)+vec2(0,uTime*4.)),b=vnoise(p*vec2(4.,1.1)+vec2(3.,uTime*5.));sl=vec2(a-.5,b-.5)*.5;n=normalize(vN+vec3(sl.x,0,sl.y));}
 bool under=dot(vN,V)<0.;if(under)n=-n;
 float nv=max(dot(n,V),.001);
 /* 折射 */
 float zs=dot(vRel,-vec3(uView[0][2],uView[1][2],uView[2][2]));vec2 off=n.xz*(top?.055:.03)*vec2(1.,uRes.x/uRes.y)*sat(12./dist+.25);vec3 vn=mat3(uView)*n;off=vn.xy*.05*sat(14./dist+.15)*(top?1.:.6);
 vec2 ru=clamp(uv+off,.001,.999);float zd=linZ(texture(gDep,ru).r);if(zd<zs){ru=uv;zd=linZ(texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r);}
 vec3 bg=texture(uScene,ru).rgb;float thick=max(0.,(zd-zs)*dist/max(zs,.01));
 vec3 L=vec3(0);vec4 ir=uIrrOn>.5?irrSmooth(vW/BS+vec3(0,.55,0)):vec4(sampleSky(vec3(0,1,0),6.),1.);float sh=shadowHard(vW+vec3(0,.2,0))*cloudShadow(vW);
 vec3 absb=vec3(.115,.034,.026)*mix(1.,1.7,uMist);vec3 body=vec3(.010,.055,.058)*(ir.rgb*1.7+uSunE*sh*.24*max(uSunDir.y,.1))+mix(vec3(0),vec3(.012,.02,.004),uMist);
 vec3 tr=exp(-absb*min(thick,80.)*(under?0.:1.));vec3 refr=bg*tr+body*(1.-tr)*1.6;
 /* 反射：RTR → 平面反射 → SSR → 天空 */
 vec3 R=reflect(-V,n);if(!under&&R.y<.02&&top)R=normalize(vec3(R.x,.02+abs(R.y)*.3,R.z));
 float F=.02+.98*pow(1.-nv,5.);if(under){float k=1.-1.77*(1.-nv*nv);F=k<0.?1.:.02+.98*pow(1.-sqrt(k),5.);}
 vec3 rf;float skyV=sat(luma(ir.rgb)/max(luma(sampleSky(vec3(0,1,0),6.))*.5,.02));rf=sampleSky(R,0.)*mix(.25,1.,skyV);bool done=false;
 if(under){rf=vec3(.012,.06,.07)*(ir.rgb*2.+.05);done=true;}
#if WATER_RT==1
 if(!done){Hit h;if(trace((vW+vec3(0,.05,0))/BS,R,96.,72,true,h)){vec3 p=(vW+vec3(0,.05,0))/BS+R*h.t;vec3 c=shadeHit(h,p,1.+h.t*.05,true,.5);float d2=h.t*BS;rf=mix(rf,c,exp(-fogTau(vW,R,d2)));}done=true;}
#endif
 if(!done&&top&&uReflOn>.5&&abs(vFlat-uReflY)<.6){vec4 c=uReflM*vec4(vW,1.);vec2 q=c.xy/c.w*.5+.5+n.xz*.045;vec2 e=min(q,1.-q);rf=mix(rf,texture(uRefl,clamp(q,0.,1.)).rgb,smoothstep(0.,.05,min(e.x,e.y)));done=true;}
#if WATER_SSR==1
 if(!done){float t=.6;for(int i=0;i<28;i++){vec3 p=vRel+R*t;vec3 s=project(p);if(s.z<=0.||any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998))))break;float z=linZ(textureLod(gDep,s.xy,0.).r);float dz=s.z-z;if(dz>0.&&dz<1.5+t*.12){vec2 e=min(s.xy,1.-s.xy);rf=mix(rf,textureLod(uScene,s.xy,0.).rgb,smoothstep(0.,.08,min(e.x,e.y)));break;}t*=1.2;}}
#endif
 vec3 c=mix(refr,rf,F);
 if(!under){vec3 sp=specBRDF(n,V,uSunDir,vec3(.02),.055)*uSunE*sat(dot(n,uSunDir))*sh;c+=min(sp,vec3(28.));}
 /* 泡沫 */
 float foam=0.;if(top&&!under){float e=sat(1.-thick/2.6);float w=fbm2(vW.xz*1.3+vec2(uTime*.25,-uTime*.2));foam=smoothstep(.55,.95,e*.8+w*.55+sin(thick*3.2-uTime*1.7)*.09)*e;foam+=smoothstep(.70,.86,fbm2(vW.xz*.22+uTime*.04)+waveH(vW.xz,uTime)*.6)*.22*uGust;foam+=smoothstep(.12,.9,rp.z*(.55+.9*fbm2(vW.xz*2.1-uTime*.1)));}else if(!top)foam=smoothstep(.5,.9,vnoise((abs(vN.x)>.5?vW.zy:vW.xy)*vec2(3.,.7)+vec2(0,uTime*4.5)))*.55;
 c=mix(c,vec3(.85)*(ir.rgb+uSunE*sh*.75),sat(foam)*.8);
 c=applyFog(c,uv,vRel);gl_FragColor=vec4(c,1.);
}`},{WATER_RT:0,WATER_SSR:0});
const glassMat=mat({side:THREE.DoubleSide,uniforms:uOpaque,vs:`
attribute vec4 tint,blockTransitions;varying vec2 vUv2;varying vec3 vW,vRel,vN;uniform vec3 uEye;void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;vUv2=uv;vW=w;vRel=w-uEye;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
 fs:COMMON+SHADOW_LIB+CLOUD_LIB+SKY_SAMPLE+TRACE_LIB+FOG_LIB+FROX_LIB+BRDF+DEPTH_CUT+`
uniform sampler2D uScene;varying vec2 vUv2;${ATL_FN}varying vec3 vW,vRel,vN;
void main(){depthCut();vec2 uv=gl_FragCoord.xy/uRes;vec3 V=-normalize(vRel),n=normalize(vN);if(dot(n,V)<0.)n=-n;vec4 t=texture(uAtlasC,atl(vUv2));t.rgb*=t.rgb;float fr=smoothstep(.55,.95,t.a);
 vec3 vn=mat3(uView)*n;vec2 q=clamp(uv+(vnoise(vW.xy*3.+vW.z*3.)-.5)*.0012+vn.xy*.006,.001,.999);vec3 bg=texture(uScene,q).rgb*vec3(.86,.96,.95);vec3 R=reflect(-V,n);float F0=mix(.04,.13,uGlassR),F=F0+(1.-F0)*pow(1.-sat(dot(n,V)),5.);
 vec4 ir=uIrrOn>.5?irrSmooth(vW/BS+n*.55):vec4(.5);vec3 rf=sampleSky(R,0.)*min(vec3(1),ir.rgb*2.5);bool done=false;
#if WATER_SSR==1
 {float t=.25,pt=0.;for(int i=0;i<44;i++){vec3 s=project(vRel+n*.02+R*t);if(s.z<=0.||any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998))))break;float dz=s.z-linZ(textureLod(gDep,s.xy,0.).r);if(dz>0.){float lo=pt,hi=t;for(int j=0;j<6;j++){float m=(lo+hi)*.5;vec3 k=project(vRel+n*.02+R*m);if(k.z-linZ(textureLod(gDep,k.xy,0.).r)>0.)hi=m;else lo=m;}vec3 k=project(vRel+n*.02+R*hi);float zd=textureLod(gDep,k.xy,0.).r;if(zd<1.&&abs(k.z-linZ(zd))<.12+hi*.02){vec2 e=min(k.xy,1.-k.xy);float f=smoothstep(0.,.05,min(e.x,e.y));rf=mix(rf,textureLod(uScene,k.xy,0.).rgb,f);done=f>.95;}break;}pt=t;t=t*1.11+.04;}}
#endif
#if WATER_RT==1
 Hit h;if(done){}else if(trace(vW/BS+n*.004,R,48.,40,true,h)){vec3 p=vW/BS+n*.004+R*h.t;rf=shadeHit(h,p,h.t*.02,true,.5);}else rf=sampleSky(R,0.);
#endif
 float sh=shadowHard(vW+n*.2);vec3 c=mix(bg,rf,F)+min(specBRDF(n,V,uSunDir,vec3(.04),.05)*uSunE*sat(dot(n,uSunDir))*sh,vec3(20.));c=mix(c,t.rgb*(ir.rgb+uSunE*sh*sat(dot(n,uSunDir))),fr*.92);
 gl_FragColor=vec4(mix(c,applyFog(c,uv,vRel),fr*.9+F*(1.-fr)),1.);}`},{WATER_RT:0,WATER_SSR:0});
