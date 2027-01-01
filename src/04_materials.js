/* ───── 方塊材質：G-buffer 與前向（平面反射／探針）共用一份著色器 ───── */
/* 圖層查表（第 n 層的自發光位置、最高點）與體素瓷磚的顏色 */
U.uEmi=u(packLut(i=>EMI_IDS.indexOf(i+1)));U.uTop=u(packLut(i=>TOP_D[i+1]??0));U.uVT=u(VT_LIN);
const mat=(o,defs={})=>{const m=new THREE.ShaderMaterial({uniforms:{...U,...(o.uniforms||{})},vertexShader:'precision highp float;precision highp int;\n'+o.vs,fragmentShader:o.fs,side:o.side??THREE.FrontSide,transparent:!!o.transparent,depthTest:o.depthTest??true,depthWrite:o.depthWrite??true,blending:o.blending??THREE.NoBlending,toneMapped:false,defines:{TEMPORAL:1,...defs}});m.premultipliedAlpha=true;return m;};
/* 圖集座標 → 紋理陣列（xy=圖磚內座標、z=層） */
const ATL_FN=`vec3 atl(vec2 u){vec2 s=vec2(${(TILE_STRIDE/ATLAS_WIDTH).toFixed(8)},${(TILE_STRIDE/ATLAS_HEIGHT).toFixed(8)}),q=vec2(u.x,1.-u.y)/s,k=floor(q),f=fract(q);f.y=1.-f.y;return vec3((f-${(TILE_PADDING/TILE_STRIDE).toFixed(8)})*${(TILE_STRIDE/TILE_SIZE).toFixed(8)},k.y*${ATLAS_COLS}.+k.x);}`;
const WIND_VS=`
uniform float uTime,uGust;uniform vec2 uWind;uniform vec3 uPlayer;
vec3 windOffset(vec3 w,float amt){float g=sin(dot(w.xz,uWind)*.09-uTime*1.7)*.5+.5;float f=sin(uTime*3.1+w.x*.9+w.z*1.3)*.5+sin(uTime*5.3+w.x*2.1-w.z*1.7)*.25;return vec3(uWind.x*(g*.55+f*.22),-.05*g,uWind.y*(g*.55+f*.22))*amt*uGust;}
`;
/* 深度預繪與上色必須算出同一個位置：一律先減去鏡頭座標再投影。
   若先乘世界座標，離原點越遠捨入誤差越大，上色會誤判被擋住而破洞 */
/* 群體繪製：aPart 為 0 時是一般物件，否則從貼圖讀部位矩陣（k＝0 目前、3 上一幀） */
const CROWD_VS=`invariant gl_Position;
attribute float aPart;attribute vec4 iCrowd;uniform highp sampler2D uCrowd;mat4 crowdM(int k){int t=int(iCrowd.x+aPart-.5)*6+k;vec4 a=texelFetch(uCrowd,ivec2(t%384,t/384),0),b=texelFetch(uCrowd,ivec2((t+1)%384,(t+1)/384),0),c=texelFetch(uCrowd,ivec2((t+2)%384,(t+2)/384),0);return transpose(mat4(a,b,c,vec4(0,0,0,1)));}
mat4 objM(){if(aPart>.5)return crowdM(0);return modelMatrix;}
`;
const BLOCK_VS=CROWD_VS+`
attribute vec4 tint;attribute vec4 blockTransitions;uniform float uObjWet;uniform vec2 uMudO;flat varying vec3 vObj;
varying vec2 vUv2;varying vec4 vTint;varying vec3 vRel,vN,vW;flat varying vec4 vTr;varying float vSway;
uniform vec3 uEye;
${WIND_VS}
void main(){
 vec3 p=position;vec4 tr=blockTransitions;float fl=tr.z;mat4 mm=objM();vec3 w=(mm*vec4(p,1.)).xyz;vObj=aPart>.5?iCrowd.yzw:vec3(uObjWet,uMudO);
 float bits=floor(fl+.5);
 if(mod(floor(bits/16.),2.)>.5){float ph=uTime*11.+w.x*.62+w.z*.79;w+=vec3(sin(ph)*.095,cos(ph*1.17)*.15,cos(ph*.67)*.075)*(mod(floor(bits/128.),2.)>.5?.07:1.);}
 if(mod(floor(bits/32.),2.)>.5&&mod(bits,2.)>.5){w+=windOffset(w,.55);vec2 d=w.xz-uPlayer.xz;float l=length(d);w.xz+=d/max(l,.1)*max(0.,1.-l/3.)*.8*step(abs(w.y-uPlayer.y),6.);}
 if(mod(floor(bits/256.),2.)>.5)w+=windOffset(w,.16);
 vUv2=uv;vTint=tint;vTr=tr;vW=w;vRel=w-uEye;vN=normalize(mat3(mm)*normal);
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);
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
const blockMat=mat({uniforms:{uObjWet:u(0),uMudO:u(V2()),uBlend:u(1),uMirX:u(new Uint32Array(8)),uMirY:u(new Uint32Array(8))},vs:BLOCK_VS,fs:FORWARD_LIB+GOUT+'flat varying vec3 vObj;\n#define uObjWet vObj.x\n#define uMudO vObj.yz\n'+WET_LIB.replace('uPudK,uObjWet,','uPudK,').replace('uniform vec2 uMudO;','')+`
uniform sampler2DArray uAtlasC,uAtlasN,uAtlasS,uAtlasE;uniform uint uMirX[8],uMirY[8];uniform float uBlend,uNrmK,uPomK,uTileTexel,uPom,uForward,uClipY,uPixelStyle;
varying vec2 vUv2;varying vec4 vTint;varying vec3 vRel,vN,vW;flat varying vec4 vTr;varying float vSway;
const vec2 AR=vec2(1.,${(ATLAS_WIDTH/ATLAS_HEIGHT).toFixed(1)});
const float ST=${(TILE_STRIDE/ATLAS_WIDTH).toFixed(8)},PD=${(TILE_PADDING/ATLAS_WIDTH).toFixed(8)},TS=${(TILE_SIZE/ATLAS_WIDTH).toFixed(8)};
const vec2 EXT=TS*AR;vec2 gOrg,gOrg2;float gL,gL2;bool gMx=false,gMy=false;
/* 貼圖超出圖磚時接續到下一塊；上下或左右本來就接不起來的圖案（例如草方塊側面）改成鏡射，都不會拉長 */
/* x＝冷殼程度、y＝裂縫亮度 */vec2 lavaH(vec2 p,float t){float a=fbm2(p+vec2(t,-t*.7)),b=fbm2(p*1.9+a*2.2+vec2(-t*1.3,t)),k=abs(vnoise(p*3.1+a*2.6)-.5)*2.,j=abs(vnoise(p*7.3+b*2.)-.5)*2.;return vec2(smoothstep(.40,.60,a*.5+b*.5),(1.-smoothstep(.0,.13,k))*.9+(1.-smoothstep(.0,.10,j))*.35);}
vec2 wr(vec2 q){vec2 p=(q-gOrg)/EXT;if(gMx)p.x=1.-abs(1.-abs(p.x));if(gMy)p.y=1.-abs(1.-abs(p.y));return p;}
vec4 tg(sampler2DArray a,vec2 q,vec2 dx,vec2 dy){return textureGrad(a,vec3(wr(q),gL),dx/EXT,dy/EXT);}
${LUT_LIB}float hg(vec2 q,float l){return textureLod(uAtlasS,vec3(wr(q),gL),l).a;}
vec4 tx(sampler2DArray a,vec2 q,vec2 o,float b,vec2 dx,vec2 dy){vec4 c=tg(a,q,dx,dy);return b<=.001?c:mix(c,textureGrad(a,vec3((o-gOrg2)/EXT,gL2),dx/EXT,dy/EXT),b);}
void main(){
 if(vW.y<uClipY)discard;
 float bits=floor(vTr.z+.5);bool plain=mod(floor(bits/64.),2.)>.5,flame=mod(floor(bits/16.),2.)>.5,plant=mod(floor(bits/32.),2.)>.5,leaf=mod(floor(bits/256.),2.)>.5,hand=mod(floor(bits/128.),2.)>.5;
 vec3 N=normalize(vN),dp1=dFdx(vRel),dp2=dFdy(vRel);
 if(plain){vec3 g=N;vec3 a=vTint.rgb*vTint.rgb;float glow=vTr.x/255.;/* 毛皮與布料的細紋：以模型自己的參數座標計算，不會在移動時滑動 */float fk=mod(floor(bits/2.),2.),ck=mod(floor(bits/4.),2.);vec3 fn=g;if(fk+ck>.5){vec2 fu=vUv2*vec2(fk>.5?70.:120.,fk>.5?74.:900.);float fw=max(length(dFdx(fu)),length(dFdy(fu))),ff=1.-smoothstep(.45,1.4,fw);if(ff>.01){float fh=fk>.5?vnoise(fu+vnoise(fu*.23)*3.)*.65+vnoise(fu*vec2(2.3,.8)+9.)*.35:(sin(fu.x*6.2831*.5)*.5+.5)*(sin(fu.y*3.1416)*.5+.5);a*=1.+(fh-.5)*(fk>.5?.40:.30)*ff;vec3 r1=cross(dp2,g),r2=cross(g,dp1);float dd=dot(dp1,r1);vec3 gr=(r1*dFdx(fh)+r2*dFdy(fh))*sign(dd);fn=normalize(abs(dd)*g-gr*(fk>.5?.011:.008)*ff);if(nanV(fn))fn=g;}}if(uForward>.5){gl_FragColor=vec4(forwardLight(a,g,vW,1.,a*glow*6.),1.);return;}float ro=vTr.y>0.?vTr.y/255.:.82,mi=1.;vec3 n=fn;float me0=0.;if(!hand)mudBody(vW,uObjWet,a,ro,me0);wetSurf(vec2(0),vW,g,max(hand?uHandWet:uObjWet,hand?0.:soakAt(vW)),0.,0.,0.,a,ro,n,mi);gout(a*glow*6.,n,g,a,1.,ro,0.,1.,hand?3.:4.);return;}
 float id=0.;vec2 stride=ST*AR;vec2 ti=floor(vec2(vUv2.x,1.-vUv2.y)/stride);id=ti.y*${ATLAS_COLS}.+ti.x+1.;
 vec2 org=vec2(ti.x*stride.x,1.-(ti.y+1.)*stride.y)+PD*AR,ext=TS*AR;gOrg=org;gL=id-1.;
 vec2 dx=dFdx(vUv2),dy=dFdy(vUv2);
 float gl=max(length(dx/AR),length(dy/AR))/(TS*uTileTexel);float k=min(1.,20./max(gl,.001))*uMipK;vec2 gx=dx*k,gy=dy*k;
 /* 由導數建立切線空間 */
 vec2 st1=dx/AR,st2=dy/AR;vec3 q1=cross(dp2,N),q0=cross(N,dp1);vec3 T=q1*st1.x+q0*st2.x,Bt=q1*st1.y+q0*st2.y;float dt=max(dot(T,T),dot(Bt,Bt));float sc=dt==0.?0.:inversesqrt(dt);mat3 F=mat3(T*sc,Bt*sc,N);
 float dist=length(vRel);vec3 V=-vRel/dist;vec3 ve=vec3(dot(V,F[0]),dot(V,F[1]),dot(V,N));
 vec2 q=vUv2;if(plant||leaf){/* 花草的貼圖不能環繞，否則另一側的邊緣會透出來 */vec2 m=min(vec2(.25),TS*uTileTexel*.5*max(1.,gl*k)*AR/ext)*ext;q=clamp(q,org+m,org+ext-m);}else{gMx=(uMirX[int(id)>>5]>>(uint(id)&31u)&1u)==1u;gMy=(uMirY[int(id)>>5]>>(uint(id)&31u)&1u)==1u;}float micro=1.;
 float fd=(1.-smoothstep(34.,78.,dist))*smoothstep(.06,.24,ve.z);
 if(fd>.01&&!plant&&!leaf&&!flame&&uPom>.5){ /* 視差遮蔽貼圖 + 自陰影 */
  /* 高度圖用固定層級取樣，步數隨距離遞減 */float hl=max(0.,log2(max(gl*k,1e-4)));float n=max(4.,floor(mix(uPom,uPom*.45,ve.z)*(1.-.6*smoothstep(10.,60.,dist))));vec2 pl=ve.xy/max(ve.z,.22)*uPomK*fd;/* 整段位移只跨幾個像素時，步數跟著減少 */n=min(n,max(4.,ceil(length(pl)/(uTileTexel*exp2(hl))*1.5)+1.));float ld=1./n,d0=lut(uTop,gL)/255.;/* 直接從這種材質的最高點開始走 */vec2 sv=pl*TS*AR*ld,pv=q-=pl*TS*AR*d0;float dep=d0,pg=0.;
  for(float i=d0*n;i<n;i++){float g=hg(q,hl)-dep;if(g<=0.){q=mix(pv,q,sat(pg/max(pg-g,1e-5)));break;}pg=g;pv=q;q-=sv;dep+=ld;}
  vec3 ls=vec3(dot(uSunDir,F[0]),dot(uSunDir,F[1]),dot(uSunDir,N));
  if(ls.z>.05&&uPom>10.&&dist<48.){float h0=hg(q,hl);vec2 sl=ls.xy/max(ls.z,.2)*uPomK*TS*AR*fd*h0/5.;float occ=0.;for(float i=1.;i<=5.;i++){/* 光線已高過最高點，後面不可能再被擋 */if(h0*(1.-i*.2)<=d0)break;float hs=hg(q+sl*i,hl);occ=max(occ,(h0*(1.-i/5.)-hs)*(1.2-i*.12));}micro=1.-sat(occ*3.2)*fd;}
 }
 /* 相鄰材質過渡 + 方塊倒角 */
 vec2 lf=sat((vUv2-org)/ext);vec4 ed=vec4(lf.x,1.-lf.x,lf.y,1.-lf.y);vec4 ad=vec4(mod(vTr.x,128.),floor(vTr.x/128.),mod(vTr.y,128.),floor(vTr.y/128.));
 /* 方塊過渡：交界線以世界座標雜訊位移，兩側權重互補所以連續；再依兩種材質的高度咬合 */
 float bl=0.,nt=0.;vec2 oq=q;if(vTr.x+vTr.y>.5){float wob=((vnoise(vW.xz*1.35+vW.y*1.1)-.5)*.30+(vnoise(vW.xz*4.3+vW.y*3.7+7.)-.5)*.13)*uBlend,bw=.05+.13*uBlend;vec4 sd=vec4(lf.x-wob,1.-lf.x+wob,lf.y-wob,1.-lf.y+wob),inf=smoothstep(vec4(bw),vec4(-bw),sd)*step(.5,ad)*step(.01,uBlend);bl=inf.x;nt=ad.x;
 if(inf.y>bl){bl=inf.y;nt=ad.y;}if(inf.z>bl){bl=inf.z;nt=ad.z;}if(inf.w>bl){bl=inf.w;nt=ad.w;}
 float ni=max(0.,nt-1.);vec2 no=vec2(mod(ni,${ATLAS_COLS}.)*stride.x,1.-(floor(ni/${ATLAS_COLS}.)+1.)*stride.y)+PD*AR;gOrg2=no;gL2=ni;/* 鄰居的貼圖照它自己的座標延伸過來，紋路直接接上 */oq=no+(q-org);
 if(bl>.002){float da=tg(uAtlasS,q,gx,gy).a,db=textureGrad(uAtlasS,vec3((oq-no)/EXT,ni),gx/EXT,gy/EXT).a;bl=smoothstep(.22,.78,bl+(da-db)*.9*bl*(1.-bl)*4.*.6);}}
 vec4 col=tx(uAtlasC,q,oq,bl,gx,gy);
 if((leaf||plant)){float a=col.a;a*=1.+max(0.,log2(max(gl,1.)))*.22;if(leaf&&mod(floor(bits/2.),2.)>.5){/* 立體枝葉：邊緣參差地收掉 */vec2 e2=abs(lf-.5)*2.;vec2 q2=lf*5.+floor(vW.xz)*3.7;a*=1.-smoothstep(.62,1.02,length(e2)*.86+(vnoise(q2)*.6+vnoise(q2*2.7)*.4-.42)*.80);}if(a<.42)discard;}
 /* 法線與粗糙度只套一半的銳利化偏移，遠處的凹凸才不會閃 */vec2 hx=dx*mix(k,min(1.,20./max(gl,.001)),.6),hy=dy*mix(k,min(1.,20./max(gl,.001)),.6);vec4 nm=tx(uAtlasN,q,oq,bl,hx,hy),sf=tx(uAtlasS,q,oq,bl,hx,hy);vec3 em=vec3(0);float eL=lut(uEmi,gL);if(eL<254.){em=textureGrad(uAtlasE,vec3(wr(q),eL),gx/EXT,gy/EXT).rgb;em*=em;}
 vec3 alb=col.rgb*col.rgb;vec3 tn=vTint.rgb*1.9922;float green=(id==25.)?smoothstep(.0,.05,alb.g-max(alb.r,alb.b)*1.02):leaf||plant?1.:sat(col.a*2.-1.);alb*=mix(vec3(1),tn,green);
 float bv=.055;vec4 bb=(1.-smoothstep(vec4(0),vec4(bv),ed))*vec4(mod(bits,2.),mod(floor(bits/2.),2.),mod(floor(bits/4.),2.),mod(floor(bits/8.),2.));
 if(plant||leaf||flame)bb=vec4(0);
 vec3 tnm=vec3((nm.xy*2.-1.),0.);tnm.z=sqrt(max(.04,1.-dot(tnm.xy,tnm.xy)));tnm.xy*=plant||leaf?1.:uNrmK;tnm.xy+=vec2(bb.y-bb.x,bb.w-bb.z)*.62;vec3 n=normalize(F*tnm);if(dt==0.||nanV(n))n=N;if(!gl_FrontFacing&&!plant)n=-n;
 float rough=sf.g,metal=sf.b,cav=sf.r*vTint.a;
 /* 大尺度變化：打破重複感 */
 if(metal<.5&&!flame)alb*=.80+.28*fbm2(vW.xz*.045+vW.y*.03)+.14*vnoise(vW.xz*.31+vW.y*.27);
 alb*=1.+dot(bb,vec4(1))*.10*(1.-metal);
 float kind=0.;if(leaf||plant){kind=1.;n=normalize(mix(n,normalize(N+vec3(0,.35,0)),plant?.8:.25));}
 if(id==14.||id==47.||id==82.||id==81.||id==84.||id==89.)kind=id==81.?1.:2.;if(id==47.||id==82.)rough=min(rough,.16);
 if(id==78.){/* 岩漿：兩個相位交替的流動座標；較冷的地方結成黑殼，裂縫透出高溫 */vec2 fv=vTint.rg*2.-1.;bool lt=abs(N.y)>.5;vec2 p=(lt?vW.xz:vec2(abs(N.x)>.5?vW.z:vW.x,vW.y))*.30;vec2 fl=lt?fv*.9:vec2(0,-1.5);float sp=sat(length(fl)),f1=fract(uTime*.16),f2=fract(f1+.5),w1=abs(f1*2.-1.);vec2 L=mix(lavaH(p-fl*(f1-.5),uTime*.05),lavaH(p-fl*(f2-.5)+3.7,uTime*.05),w1);
  float cr=sat(L.x*(1.05-.55*sp)),hot=1.-cr;alb=mix(vec3(.30,.05,.01),vec3(.020,.015,.014),cr);em=mix(vec3(.10,.008,0.),mix(vec3(1.5,.13,.004),vec3(5.2,1.25,.08),hot*hot),smoothstep(.0,.55,hot))*(.92+.12*sin(uTime*.9+vW.x*.3+vW.z*.21));em+=vec3(2.6,.34,.015)*L.y*cr;/* 夜晚曝光會拉高，發光跟著降，才看得到流動的紋路 */em*=mix(.34,1.,sat(uDay));
  vec3 r1=cross(dp2,N),r2=cross(N,dp1);float dd=dot(dp1,r1),hh=cr-L.y*.6;vec3 gr=(r1*dFdx(hh)+r2*dFdy(hh))*sign(dd);n=normalize(abs(dd)*N-gr*.16);if(nanV(n))n=N;rough=mix(.35,.85,cr);metal=0.;cav=1.;}
 else if(id==79.)em*=(1.6+.7*sin(uTime*1.1+vW.x*.5+vW.z*.7));
 else if(flame)em*=2.6+.9*sin(uTime*13.+vW.x*3.);
 else em*=id==86.?2.2:id==${T.SHOJI}.||id==${T.CHO_R}.||id==${T.CHO_W}.?mix(3.4,1.1,sat(uDay)):3.4;
 /* 泥土染色：牆腳飛濺、鄰接邊緣暈染 */
 if(!plant&&!leaf&&!flame&&uStain>.01){vec2 sq=abs(N.y)>.5?vW.xz:vec2(vW.x+vW.z,vW.y);float m=0.,sn=bits<511.5?0.:vnoise(sq*.9)*.55+vnoise(sq*2.7)*.3+vnoise(sq*8.)*.15;/* 旁邊沒有泥土就不必算泥痕 */if(mod(floor(bits/512.),2.)>.5){float y=fract(vW.y/BS+1e-4);m=smoothstep(.72,.10,y+(sn-.5)*1.0);m=max(m,step(.70+y*.22,vnoise(sq*6.3+3.))*smoothstep(.95,.15,y)*.8);}
  vec4 eb=mod(floor(bits/vec4(1024.,2048.,4096.,8192.)),2.);vec4 es=eb*smoothstep(vec4(.24),vec4(0.),ed+(sn-.5)*.42);m=max(m,max(max(es.x,es.y),max(es.z,es.w))*.8);mudOn(sq,m*min(uStain,1.3)*(.78+.42*uWet),uWet*vTr.w,alb,rough,metal);
  bool so=id==1.||id==2.||id==15.||id==16.||id==45.||id==96.;gTurb=so?.80:id==7.||id==77.||id==44.?.6:.10+dot(eb,vec4(.24));if(id==7.)gSilt=vec3(.26,.20,.115);else if(id==77.)gSilt=vec3(.25,.11,.05);}
 /* 濕潤與水窪 */
 {bool sol=!plant&&!leaf&&!flame;if(uSnowC>.01&&!flame&&id!=78.&&vTr.w>.5){float sc=smoothstep(.0,.28,uSnowC*1.25-(1.-smoothstep(.45,.9,N.y+(plant?.6:0.)))-vnoise(vW.xz*.9)*.32-(1.-sf.a)*.10);if(plant)sc*=.7;alb=mix(alb,vec3(.80,.85,.92),sc);rough=mix(rough,.72,sc);metal*=1.-sc;n=normalize(mix(n,N+(n-N)*.35,sc));if(sc>.5&&sol)kind=2.;}
  /* 拋光金屬：平坦處磨成鏡面，接縫與鉚釘保留凹凸 */if(metal>.6){float k=uMirror*smoothstep(.75,.25,sf.a);rough=mix(rough,rough*.10,k);n=normalize(mix(n,N,k*.93));}
  if(!flame&&id!=78.){float wt=max(vTr.w*uWet,soakAt(vW));if(sol&&vW.y<uSea+2.95)wt=max(wt,(1.-smoothstep(uSea+.15,uSea+1.5+vnoise(vW.xz*.7)*1.4,vW.y))*.9);vec2 wq=abs(N.y)>.6?vec2(0):vec2(abs(N.x)>.5?vW.z:vW.x,vW.y);if(!sol)wq=vec2(0);if(hand){/* 手持物不積水，在水下也不會反射天空 */sol=false;if(vW.y<uSea)wt=min(wt,.3);}wetSurf(wq,vW,N,wt,sf.a,sol?1.:0.,metal,alb,rough,n,micro);}}
 if(!plant&&!leaf){vec3 d1=dFdx(n),d2=dFdy(n);float a2=rough*rough;a2=sqrt(a2*a2+min(.5*(dot(d1,d1)+dot(d2,d2)),.20)*(1.-gPud*.97));rough=sqrt(a2);} /* 鏡面抗鋸齒：法線變化劇烈處提高粗糙度 */
 if(uForward>.5){gl_FragColor=vec4(forwardLight(alb,n,vW,vTr.w,em),1.);return;}
 if(hand&&dist<2.4)kind=3.;/* 手持物的深度是壓縮過的，走手部專用光照 */gout(em,n,N,alb,cav,clamp(rough,.035,1.),metal,micro,kind);
}`});
const grassMat=mat({side:THREE.DoubleSide,vs:`
attribute vec4 inst,itint;varying vec3 vRel,vN,vT,vW;varying float vH;uniform vec3 uEye;uniform float uGrassDist;
${WIND_VS}
void main(){float r=inst.w,a=r*40.;mat2 R=mat2(cos(a),sin(a),-sin(a),cos(a));vec3 p=position;p.xz=R*p.xz;vec3 w0=(modelMatrix*vec4(inst.xyz,1.)).xyz;float d=length(w0-uEye);float f=1.-smoothstep(uGrassDist*.62,uGrassDist,d+r*uGrassDist*.2);
 float h=uv.y;p*=vec3(1.15,.72+.75*fract(r*17.3),1.15)*vec3(f,f,f);vec3 w=w0+p;w+=windOffset(w0,h*h*1.15);vec2 q=w.xz-uPlayer.xz;float l=length(q);w.xz+=q/max(l,.1)*max(0.,1.-l/2.6)*h*1.1*step(abs(w.y-uPlayer.y),5.);w.y-=max(0.,1.-l/2.6)*h*.35*step(abs(w.y-uPlayer.y),5.);
 vN=normalize(vec3(R*normal.xz*.45,1.)).xzy;vH=h;vW=w;vRel=w-uEye;float v=.82+.36*fract(r*9.1);vT=itint.rgb*1.99*v*mix(vec3(1),vec3(1.25,1.12,.7),step(.86,fract(r*5.7)));gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);if(f<=.01)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+WET_LIB+`varying vec3 vRel,vN,vT,vW;varying float vH;void main(){vec3 a=mix(vec3(.035,.075,.014),vec3(.25,.47,.085),vH*vH*.8+vH*.2)*vT;float wt=sat(max(uWet,soakAt(vW))*uWetK);a*=1.-.38*wt;a=mix(a,vec3(.72,.76,.82),sat(uSnowC*1.4-.25)*smoothstep(.15,.9,vH));gout(vec3(0),normalize(vN),vec3(0,1,0),a,mix(.45,1.,vH),mix(.62,.20,wt),0.,1.,1.);}`,uniforms:{uGrassDist:u(110)}});
/* 不透明方塊的陰影：只寫深度、剔除背面，顯示卡可以走最快的路徑 */
const shadowOpq=mat({vs:CROWD_VS+`void main(){vec3 w=(objM()*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`,fs:'precision mediump float;void main(){gl_FragColor=vec4(1.);}'});shadowOpq.colorWrite=false;
/* 主畫面的深度預繪：略往後推，正式上色時同一個面一定會通過，被擋住的像素不必執行昂貴的材質著色 */
const preOpq=shadowOpq.clone();preOpq.uniforms=shadowOpq.uniforms;Object.assign(preOpq,{colorWrite:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:12});
const shadowMat=mat({/* 草葉與樹葉簇正反面各有一份，單面就夠 */side:THREE.FrontSide,vs:CROWD_VS+`attribute vec4 blockTransitions;varying vec2 vUv2;attribute vec4 tint;varying float vA,vTf;${WIND_VS}
void main(){vec3 w=(objM()*vec4(position,1.)).xyz;float b=floor(blockTransitions.z+.5);vA=mod(floor(b/32.),2.)+mod(floor(b/256.),2.);if(mod(floor(b/32.),2.)>.5&&mod(b,2.)>.5)w+=windOffset(w,.55);if(mod(floor(b/256.),2.)>.5)w+=windOffset(w,.16);vTf=mod(floor(b/256.),2.)*mod(floor(b/2.),2.);vUv2=uv;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);if(mod(floor(b/16.),2.)>.5)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:`precision highp float;uniform highp sampler2DArray uAtlasC;uniform float uTexLod;varying vec2 vUv2;varying float vA,vTf;${ATL_FN}void main(){if(vTf>.5){vec2 q=fract(vec2(vUv2.x,1.-vUv2.y)/vec2(${(TILE_STRIDE/ATLAS_WIDTH).toFixed(8)},${(TILE_STRIDE/ATLAS_HEIGHT).toFixed(8)}))-.5;if(dot(q,q)>.10)discard;}if(vA>.5&&textureLod(uAtlasC,atl(vUv2),uTexLod+1.).a<.4)discard;gl_FragColor=vec4(1.);}`});shadowMat.colorWrite=false;

/* ───── 水：折射、吸收、菲涅耳、SSR/RTR/平面反射、岸邊泡沫 ───── */
const uOpaque={uScene:u(null),gDep:u(null)};
const DEPTH_CUT=`uniform sampler2D gDep;void depthCut(){if(gl_FragCoord.z>texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r)discard;}`;
const WATER_FS=COMMON+SHADOW_LIB+CLOUD_LIB+SKY_SAMPLE+TRACE_LIB+`
#if WATER_RT==1
`+ENT_LIB+`
#endif
`+FOG_LIB+FROX_LIB+BRDF+DEPTH_CUT+`
uniform sampler2D uScene,uRefl;uniform mat4 uReflM;uniform float uReflY,uReflOn,uRtrOn;varying vec3 vW,vRel,vN;varying float vWt,vFlat;
void main(){
 depthCut();vec2 uv=gl_FragCoord.xy/uRes;float dist=length(vRel);vec3 V=-vRel/dist;bool top=vN.y>.5,still=!top&&vWt<-.5;
 vec2 sl;vec3 n;vec4 rp=vec4(0);if(top){sl=waveSlope(vW.xz,uTime)*mix(1.,.35,smoothstep(40.,260.,dist));if(uWet>.05){vec2 g=vW.xz*1.6;for(int i=0;i<2;i++){vec2 c=floor(g),f=fract(g)-.5;float h=hash12(c+float(i)*17.),t=fract(uTime*1.3+h);float r=length(f);sl+=f/max(r,.02)*sin((r-t*.5)*42.)*smoothstep(.06,0.,abs(r-t*.5))*(1.-t)*.5*uWet;g=g*1.31+3.7;}}rp=ripAt(vec3(vW.x,vFlat,vW.z));sl+=rp.xy*1.15;n=normalize(vec3(-sl.x,1.,-sl.y));}
 else{vec2 p=abs(vN.x)>.5?vW.zy:vW.xy;float a=vnoise(p*vec2(2.2,.6)+vec2(0,uTime*4.)),b=vnoise(p*vec2(4.,1.1)+vec2(3.,uTime*5.));sl=vec2(a-.5,b-.5)*(still?0.:.5);n=normalize(vN+vec3(sl.x,0,sl.y));}
 bool under=dot(vN,V)<0.;if(under)n=-n;
 float nv=max(dot(n,V),.001);
 /* 折射 */
 float zs=dot(vRel,-vec3(uView[0][2],uView[1][2],uView[2][2]));vec2 off=n.xz*(top?.055:.03)*vec2(1.,uRes.x/uRes.y)*sat(12./dist+.25);vec3 vn=mat3(uView)*n;off=vn.xy*.05*sat(14./dist+.15)*(top?1.:.6);
 vec2 ru=clamp(uv+off,.001,.999);float zd=linZ(texture(gDep,ru).r);if(zd<zs){ru=uv;zd=linZ(texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r);}
 vec3 bg=texture(uScene,ru).rgb;float thick=max(0.,(zd-zs)*dist/max(zs,.01));
 vec3 L=vec3(0);vec4 ir=uIrrOn>.5?irrSmooth(vW/BS+vec3(0,.55,0)):vec4(sampleSky(vec3(0,1,0),6.),1.);float sh=shadowHard(vW+vec3(0,.2,0))*cloudShadow(vW);
 /* 地底的湖照不到天空：改用該區的環境光 */bool deep=vW.y<-30.*BS;if(deep){vec3 d=uUnder*.9;ir.rgb=uIrrOn>.5&&ir.a>.5?mix(ir.rgb+d*.4,d,smoothstep(50.,110.,dist)):d;sh=0.;}
 vec3 absb=WATER_ABS*mix(1.12,2.2,uMist);vec3 body=vec3(.010,.055,.058)*(ir.rgb*1.7+uSunE*sh*.24*max(uSunDir.y,.1))+mix(vec3(0),vec3(.012,.02,.004),uMist);
 vec3 tr=exp(-absb*min(thick,80.)*(under?0.:1.));vec3 refr=bg*tr+body*(1.-tr)*1.6;
 /* 反射：RTR → 平面反射 → SSR → 天空 */
 vec3 R=reflect(-V,n);if(!under&&R.y<.02&&top)R=normalize(vec3(R.x,.02+abs(R.y)*.3,R.z));
 float F=.02+.98*pow(1.-nv,5.);if(under){float k=1.-1.77*(1.-nv*nv);F=k<0.?1.:.02+.98*pow(1.-sqrt(k),5.);}
 vec3 rf;float skyV=sat(luma(ir.rgb)/max(luma(sampleSky(vec3(0,1,0),6.))*.5,.02));rf=sampleSky(R,0.)*mix(.25,1.,skyV);if(deep)rf=uUnder*.5;bool done=false;
 if(under){/* 從水中往上看：臨界角以內是被壓縮的天空（斯涅爾窗），以外全反射出海底 */
  rf=vec3(.012,.06,.07)*(ir.rgb*2.+.05);
#if WATER_RT==0
  vec3 T=refract(-V,n,1.333);
  if(dot(T,T)>.1&&top){vec3 sk=sampleSky(vec3(T.x,max(T.y,.02),T.z),0.);float mu=dot(normalize(T),uTrueSun);sk+=uSunE*(smoothstep(.995,.9995,mu)*14.+pow(sat(mu),60.)*.8)*sh;refr=zd>zs+90.?sk:mix(sk,bg,.55);}
#endif
  done=true;}
#if WATER_RT==1
 /* 水面上的反射、水下的反射與折射共用同一次追蹤呼叫：D3D 編譯器會展開每個呼叫，寫三份要編譯十幾秒 */
 vec3 T=under?refract(-V,n,1.333):vec3(0);bool win=under&&top&&dot(T,T)>.1;int j0=under&&R.y>=0.?1:0,j1=win?2:1;
 for(int j=j0;j<j1;j++){bool up=j==1;vec3 D=up?normalize(T):R,o=vW+vec3(0,up?.06:under?-.06:.05,0),sk=vec3(0);Hit h;
  if(up){sk=sampleSky(vec3(T.x,max(T.y,.02),T.z),0.);float mu=dot(D,uTrueSun);sk+=uSunE*(smoothstep(.995,.9995,mu)*14.+pow(sat(mu),60.)*.8)*sh;}
  bool k=trace(o/BS,D,up?48.:under?20.:96.,up?44:under?34:72,up||!under,h),ent=false;float tm=k?h.t*BS:384.;vec3 c=vec3(0);
  if(!under){EHit e;if(traceEnt(o-uEye,D,tm,e)){ent=true;vec3 p=o+D*e.t;ivec3 ce=ivec3(floor((p+e.n)/BS));vec4 q=irrAt(ce);if(q.a<.5)q=irrAt(ce+ivec3(0,1,0));c=e.alb*(q.rgb+uSunE*sat(dot(e.n,uSunDir))*shadowHard(p+e.n*.2)+localAt(p,e.n,.5))+e.alb*e.glow*3.;tm=e.t;}}
  if(k&&!ent)c=shadeHit(h,o/BS+D*h.t,up?1.5:under?2.:1.+h.t*.05,true,up?.4:under?.3:.5);
  if(up)refr=k?c:sk;else if(under){if(k)rf=mix(rf*1.4,c,exp(-tm*.02))*exp(-WATER_ABS*tm);}else if(k||ent)rf=mix(rf,c,exp(-fogTau(vW,D,tm)));}
 done=true;
#endif
 if(!done&&top&&uReflOn>.5&&abs(vFlat-uReflY)<.6){vec4 c=uReflM*vec4(vW,1.);vec2 q=c.xy/c.w*.5+.5+n.xz*.045;vec2 e=min(q,1.-q);rf=mix(rf,texture(uRefl,clamp(q,0.,1.)).rgb,smoothstep(0.,.05,min(e.x,e.y)));done=true;}
#if WATER_SSR==1
 if(!done){float t=.6;for(int i=0;i<28;i++){vec3 p=vRel+R*t;vec3 s=project(p);if(s.z<=0.||any(lessThan(s.xy,vec2(.002)))||any(greaterThan(s.xy,vec2(.998))))break;float z=linZ(textureLod(gDep,s.xy,0.).r);float dz=s.z-z;if(dz>0.&&dz<1.5+t*.12){vec2 e=min(s.xy,1.-s.xy);rf=mix(rf,textureLod(uScene,s.xy,0.).rgb,smoothstep(0.,.08,min(e.x,e.y)));break;}t*=1.2;}}
#endif
 vec3 c=mix(refr,rf,F);
 if(!under){vec3 sp=specBRDF(n,V,uSunDir,vec3(.02),.055)*uSunE*sat(dot(n,uSunDir))*sh;c+=min(sp,vec3(28.));}
 /* 泡沫 */
 float foam=0.;if(top&&!under){float e=sat(1.-thick/2.6);float w=fbm2(vW.xz*1.3+vec2(uTime*.25,-uTime*.2));foam=smoothstep(.55,.95,e*.8+w*.55+sin(thick*3.2-uTime*1.7)*.09)*e;foam+=smoothstep(.70,.86,fbm2(vW.xz*.22+uTime*.04)+waveH(vW.xz,uTime)*.6)*.26*uGust*smoothstep(.34,.72,fbm2(vW.xz*1.9+vec2(-uTime*.12,uTime*.1)));foam+=smoothstep(.12,.9,rp.z*(.55+.9*fbm2(vW.xz*2.1-uTime*.1)));}else if(!top&&!still)foam=smoothstep(.5,.9,vnoise((abs(vN.x)>.5?vW.zy:vW.xy)*vec2(3.,.7)+vec2(0,uTime*4.5)))*.55;
 c=mix(c,vec3(.85)*(ir.rgb+uSunE*sh*.75),sat(foam)*.8);
 c=applyFog(c,uv,vRel);if(deep&&uCave>.5){c=mix(c,uUnder*.12,1.-exp(-max(dist-24.,0.)*.0022));if(uHallR>0.)c=mix(c,uUnder*.12,smoothstep(uHallR*.6,uHallR*.95,length(vRel.xz)));}gl_FragColor=vec4(c,1.);
}`;
const waterMat=mat({side:THREE.DoubleSide,uniforms:uOpaque,vs:`
attribute float waveWeight,waterDepth;varying vec3 vW,vRel,vN;varying float vWt,vFlat;uniform vec3 uEye;uniform float uTime;uniform vec2 uWF;
float waveH(vec2 p,float t){return sin(dot(p,vec2(.21,.11))-t*1.15)*.16+sin(dot(p,vec2(-.13,.33))-t*1.5)*.1+sin(dot(p,vec2(.47,-.29))+t*1.9)*.055;}
void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;vFlat=w.y;/* 靠近遠景交界時波浪漸平，兩邊才接得起來 */w.y+=waveH(w.xz,uTime)*max(waveWeight,0.)*(1.-smoothstep(uWF.x,uWF.y,length(w.xz-uEye.xz)));vW=w;vRel=w-uEye;vN=normal;vWt=waveWeight;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`,
 fs:WATER_FS},{WATER_RT:0,WATER_SSR:0});
/* 玻璃花紋：以世界座標計算，相鄰的玻璃會接成完整的圖案 */
const GLASS_LIB=`struct GP{vec3 tr,op,ref,n;float fr,F0,haze,bend;};
GP glassPat(int st,vec3 col,vec3 w,vec3 N,vec3 V){GP g;g.tr=vec3(.86,.96,.95);g.op=vec3(0);g.ref=vec3(1);g.n=N;g.fr=0.;g.F0=.13;g.haze=0.;g.bend=.02;if(st==0)return g;
 vec3 T=vec3(1,0,0),U=vec3(0,1,0);vec2 p=w.xy;if(abs(N.y)>.5){p=w.xz;U=vec3(0,0,1);}else if(abs(N.x)>.5){p=w.zy;T=vec3(0,0,1);}p/=BS;float fw=max(length(dFdx(p)),length(dFdy(p)));vec2 t=vec2(0);
 if(st==1){g.tr=col;g.ref=mix(vec3(1),col,.25);}
 else if(st==2){g.tr=mix(vec3(1),col,.5)*.9;g.haze=1.;g.F0=.05;t=(vec2(vnoise(p*46.),vnoise(p*46.+9.))-.5)*.10;}
 else if(st==3){vec2 q=p*3.5,b=floor(q),id=b;float d1=9.,d2=9.;vec2 c1=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=b+vec2(x,y),c=o+.5+(vec2(hash12(o+3.7),hash12(o+91.3))-.5)*.72;float d=length(q-c);if(d<d1){d2=d1;d1=d;id=o;c1=c;}else d2=min(d2,d);}
  float h=hash12(id+17.);vec3 c=.5+.5*cos(6.2831853*(h+vec3(0.,.36,.67)));g.tr=mix(c*c,vec3(1.,.9,.7),step(.88,hash12(id+5.))*.8)*1.05+.02;g.fr=1.-smoothstep(.05,.05+max(.04,fw*4.),d2-d1);g.op=vec3(.035,.034,.04);t=(vec2(hash12(id+1.3),hash12(id+8.1))-.5)*.22+(q-c1)*.10;g.bend=.05;}
 else if(st==4){vec2 f=fract(p)-.5;float r=length(f),a=atan(f.x,f.y)+3.1415927/5.,k=mod(a,1.2566371)-.6283185,ln=max(.012,fw);float R=.40*(1.-.42*abs(k)/.6283185*abs(k)/.6283185)-.055*smoothstep(.16,.0,abs(k));float in1=smoothstep(ln,-ln,r-R),core=smoothstep(ln,-ln,r-.07);
  vec3 petal=mix(vec3(.95,.22,.45),vec3(1.,.66,.80),smoothstep(.05,.36,r)),sky=mix(vec3(.10,.28,.66),vec3(.22,.60,.72),step(.5,fract(a/1.2566371*2.)));sky=mix(sky,vec3(.80,.62,.22),smoothstep(ln,-ln,abs(max(abs(f.x),abs(f.y))-.445)-.022));g.tr=mix(mix(sky,petal,in1),vec3(1.,.72,.18),core);
  float L=min(abs(r-R),abs(r-.07));L=min(L,max(.07-r,r*sin(max(0.,.6283185-abs(k)))));L=min(L,.5-max(abs(f.x),abs(f.y)));L=min(L,abs(max(abs(f.x),abs(f.y))-.415));if(in1>.5)L=min(L,max(0.,r*abs(sin(.6283185-abs(k)))));g.fr=1.-smoothstep(.010,.010+ln*1.4,L);g.op=vec3(.03,.028,.032);t=(vec2(vnoise(p*9.),vnoise(p*9.+5.))-.5)*.10;}
 else if(st==5){float s=dot(N,V)*1.15+vnoise(p*.8)*.30+(p.x+p.y)*.06;vec3 c=.5+.5*cos(6.2831853*(s+vec3(0.,.33,.67)));g.tr=mix(vec3(.12),vec3(1),c);g.ref=1.25-c*.95;g.F0=.38;}
 else if(st==6){float a=vnoise(p*3.)*6.;t=vec2(cos(p.x*34.+a)*.26,sin(p.y*13.+a*1.6)*.12)*smoothstep(.09,.02,fw);g.tr=mix(vec3(1),col,.5)*.95;g.bend=.11;}
 else if(st==7){vec2 f=fract(p*2.)-.5,d=f*2.;t=d*pow(abs(d),vec2(2.5))*.75+(vec2(vnoise(p*11.),vnoise(p*11.+7.))-.5)*.16;g.fr=smoothstep(.455-fw*2.,.47,max(abs(f.x),abs(f.y)));g.op=vec3(.74,.77,.75);g.tr=mix(vec3(1),col,.7)*.93;g.bend=.16;}
 else{g.tr=vec3(.03);g.F0=.93;g.ref=mix(vec3(1),col,.6);}
 g.n=normalize(N+T*t.x+U*t.y);return g;}
`;
const GLASS_VS=`
attribute vec4 tint,blockTransitions;varying vec2 vUv2;flat varying vec4 vG;varying vec3 vW,vRel,vN;uniform vec3 uEye;void main(){vec3 w=(modelMatrix*vec4(position,1.)).xyz;vUv2=uv;vG=vec4(pow(tint.rgb,vec3(2.2)),blockTransitions.z);vW=w;vRel=w-uEye;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`;
const uGlass={uPeel:u(0),uGlR:u(null),uGlS:u(V2(1,1)),uGlOn:u(0)};
const GLASS_FS=COMMON+SHADOW_LIB+CLOUD_LIB+SKY_SAMPLE+TRACE_LIB+FOG_LIB+FROX_LIB+BRDF+DEPTH_CUT+`
uniform sampler2D uScene,uGlR;uniform vec2 uGlS;uniform float uGlOn,uPeel;varying vec2 vUv2;flat varying vec4 vG;${ATL_FN}varying vec3 vW,vRel,vN;
#if HAND==1
varying vec3 vO,vON;
#endif
`+GLASS_LIB+`
void main(){
#if HAND==0
 depthCut();
#endif
 vec2 uv=gl_FragCoord.xy/uRes;float dist=length(vRel);vec3 V=-vRel/dist,N=normalize(vN);if(uPeel>.5){/* 先畫後面那一層：略過最近的玻璃與背面 */float k=texelFetch(uGlR,ivec2(clamp(uv*uGlS,vec2(0),uGlS-1.)),0).a,z=linZ(gl_FragCoord.z);if(k<.01||z<k+.12+z*.04||dot(N,V)<0.)discard;}if(dot(N,V)<0.)N=-N;int st=int(vG.a+.5);
#if HAND==1
 /* 手上的玻璃：花紋跟著方塊走，不用世界座標 */GP g=glassPat(st,vG.rgb,vO*12.82,vON,V);g.n=normalize(N+g.n-normalize(vON));
#else
 GP g=glassPat(st,vG.rgb,vW,N,V);
#endif
 vec4 t=texture(uAtlasC,atl(vUv2));t.rgb*=t.rgb;if(st<3){g.fr=smoothstep(.55,.95,t.a);g.op=t.rgb*(st==1?mix(vec3(1),vG.rgb,.6):vec3(1));}
 vec3 n=g.n,vn=mat3(uView)*N,dn=mat3(uView)*(n-N);vec2 q=clamp(uv+(vnoise(vW.xy*3.+vW.z*3.)-.5)*.0012+vn.xy*.006+dn.xy*g.bend*sat(16./dist+.15),.001,.999);vec3 bg;
 if(g.haze>0.){/* 毛玻璃：把後方景物散開 */bg=vec3(0);float a=ign(gl_FragCoord.xy,3)*6.2831853,R=.030*sat(20./dist+.1);for(int i=0;i<10;i++){float k=float(i),r=sqrt((k+.5)/10.)*R;vec2 o=vec2(cos(a+k*2.39996),sin(a+k*2.39996)*uRes.x/uRes.y)*r;bg+=min(textureLod(uScene,clamp(q+o,.001,.999),0.).rgb,vec3(8.));}bg*=.1;}
#if GLASS_RT==1
 else{/* 光追折射：光線在兩個面各偏折一次，再往後追到真正看見的東西；畫面上有的直接取用，被擋住或在畫面外的由光線著色 */
  vec3 T=refract(-V,n,1./1.5),D=refract(T,N,1.5);if(dot(D,D)<.1)D=-V;D=normalize(mix(-V,D,st==0||st==1?.35:1.));vec3 ex=vRel+T*(BS*(st==7||st==6?.5:.14)),sc;Hit k;bool h=trace((ex+uEye)/BS,D,72.,56,true,k);float tm=h?k.t*BS:420.;vec3 s=project(ex+D*tm);bool ok=s.z>0.&&all(greaterThan(s.xy,vec2(.002)))&&all(lessThan(s.xy,vec2(.998)));
  if(ok&&linZ(textureLod(gDep,s.xy,0.).r)<linZ(gl_FragCoord.z)+.05)ok=false;if(ok)bg=texture(uScene,s.xy).rgb;else if(h)bg=shadeHit(k,(ex+uEye)/BS+D*k.t,1.,true,.5);else bg=texture(uScene,q).rgb;}
#else
 else bg=texture(uScene,q).rgb;
#endif
 bg*=g.tr;
 vec3 R=reflect(-V,n);if(dot(R,N)<.02)R=normalize(R+N*(.03-dot(R,N)));float F0=st==8?g.F0*mix(.35,1.,uGlassR):mix(.04,g.F0,uGlassR),F=F0+(1.-F0)*pow(1.-sat(dot(n,V)),5.);
 vec4 ir=uIrrOn>.5?irrSmooth(vW/BS+N*.55):vec4(.5);vec3 rf=sampleSky(R,0.)*min(vec3(1),ir.rgb*2.5);
 /* 反射已先畫進反射圖；取四個相鄰點，只採用同一片玻璃的 */
 if(uGlOn>.5){vec2 h=uv*uGlS-.5,b=floor(h),f=h-b;float z=linZ(gl_FragCoord.z),W=0.;vec3 s=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec4 k=texelFetch(uGlR,ivec2(clamp(b+o,vec2(0),uGlS-1.)),0);vec2 m=mix(1.-f,f,o);float w=(m.x*m.y+.002)*step(abs(k.a-z),.06+z*.03)*step(.01,k.a);s+=k.rgb*w;W+=w;}if(W>.001)rf=s/W;}
 rf*=g.ref;float sh=shadowHard(vW+N*.2),fr=g.fr;vec3 c=mix(bg,rf,F)+min(specBRDF(n,V,uSunDir,vec3(.04),.05)*uSunE*sat(dot(n,uSunDir))*sh,vec3(20.));if(g.haze>0.)c+=vec3(.05)*(ir.rgb+uSunE*sh*.25);
 c=mix(c,g.op*(ir.rgb+uSunE*sh*sat(dot(N,uSunDir))),fr*(st<3?.92:1.));
 gl_FragColor=vec4(mix(c,applyFog(c,uv,vRel),fr*.9+F*(1.-fr)),1.);}`;
const glassMat=mat({side:THREE.DoubleSide,uniforms:{...uOpaque,...uGlass},vs:GLASS_VS,fs:GLASS_FS},{GLASS_RT:0,HAND:0});
/* 拿在手上的玻璃：背面不畫，深度由手部的深度範圍決定 */
const glassHand=mat({uniforms:{...uOpaque,...uGlass,uGlOn:u(0),uPeel:u(0)},vs:GLASS_VS.replace('varying vec3 vW','varying vec3 vO,vON,vW').replace('vW=w;','vW=w;vO=position;vON=normal;'),fs:GLASS_FS},{GLASS_RT:0,HAND:1});
/* 玻璃貼著水面時稍微往前，兩個面才不會重疊閃爍 */Object.assign(glassMat,{polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-4});
