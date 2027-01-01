/* ───── GPU 粒子：狀態存在兩張浮點紋理，以片段著色器模擬（WebGL2 無 compute shader） ───── */
const P_STEAM=0,P_SMOKE=1,P_FIRE=2,P_EMBER=3,P_SPLASH=4,P_BUBBLE=5,P_DUST=6,P_SPARK=7,P_MAGIC=8,P_PETAL=9,P_SNOW=10,P_HIT=11,P_BLAST=12,P_HEART=13,P_LEAF=14,P_BIRCH=15,P_MAPLE=16,P_NEEDLE=17;
/* 會落葉的樹葉：[粒子, 相對數量] */
const FALL_LEAF=[];for(const [k,t,r] of [['CHERRY_LEAF',P_PETAL,1],['MAPLE_LEAF',P_MAPLE,.55],['LEAF',P_LEAF,.30],['BIRCH_LEAF',P_BIRCH,.34],['JUNGLE_LEAF',P_LEAF,.22],['ACACIA_LEAF',P_LEAF,.26],['PINE_LEAF',P_NEEDLE,.30],['SNOW_LEAF',P_SNOW,.22]])FALL_LEAF[BLOCK[k]]=[t,r];
/* 重力、阻力、捲曲雜訊強度、壽命 ｜ 起始尺寸、結束尺寸、自發光、造型（0 煙 flipbook、1 圓點、2 火 flipbook、3 花瓣） */
const PT=[[-3,1.2,2.2,2.2, .7,2.6,0,0, .85,.88,.9,.30],[-3.4,.8,3.2,3.4, .8,4,0,0, .10,.10,.11,.42],[-7,1.6,2.4,.75, 1.15,.35,1,2, 1,.55,.16,0],[-3,.7,7,2.4, .11,.03,1,1, 1,.38,.08,0],[22,.3,0,.9, .16,.08,0,1, .75,.88,.95,.6],[-6,2,2,1.6, .12,.2,0,1, .8,.95,1,.35],[3,2.2,1,.9, .35,.9,0,0, .55,.48,.40,.45],[20,.4,0,.7, .09,.02,1,1, 1,.72,.32,0],[-1,1.3,5,1.4, .16,.04,1,1, .55,.75,1,0],[6.4,1.5,2.4,15, .36,.36,0,3, .98,.74,.83,1],[4,2,1.5,1, .22,.35,0,0, .92,.96,1,.6],[14,1,0,.6, .2,.06,0,1, .75,.16,.14,.9],[-2,2.6,2,.7, 2.2,6.5,1,2, 1,.62,.25,.15],[-3,1.5,1,1.2, .35,.2,1,1, 1,.3,.45,0],[7.4,1.5,2.6,13, .38,.38,0,4, .50,.62,.22,1],[7.0,1.5,2.6,13, .34,.34,0,4, .80,.76,.28,1],[6.8,1.5,2.6,14, .44,.44,0,5, .86,.28,.14,1],[5.5,1.6,1.6,9, .30,.30,0,6, .40,.42,.20,1]];
const PN=128,PC=PN*PN;
const partRT=[0,1].map(()=>new THREE.WebGLMultipleRenderTargets(PN,PN,2,{type:THREE.FloatType,minFilter:NF,magFilter:NF,depthBuffer:false}));
const PTU={uT0:u(PT.map(t=>V4(t[0],t[1],t[2],t[3]))),uT1:u(PT.map(t=>V4(t[4],t[5],t[6],t[7]))),uT2:u(PT.map(t=>V4(t[8],t[9],t[10],t[11])))};
const PTD=`uniform vec4 uT0[${PT.length}],uT1[${PT.length}],uT2[${PT.length}];`;
const partSim=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+TRACE_LIB+PTD+`uniform sampler2D uP,uV;uniform float uDt;layout(location=1) out vec4 oV;
vec3 pot(vec3 p){return nz3(p*.021+vec3(0,uTime*.013,0)).rgb+nz3(p.zxy*.05).brg*.5;}
/* 捲曲雜訊：對向量勢取旋度，得到無散度的流場 */
vec3 curl(vec3 p){const float e=1.2;vec3 a=pot(p+vec3(e,0,0))-pot(p-vec3(e,0,0)),b=pot(p+vec3(0,e,0))-pot(p-vec3(0,e,0)),c=pot(p+vec3(0,0,e))-pot(p-vec3(0,0,e));return vec3(b.z-c.y,c.x-a.z,a.y-b.x)*1.6;}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 p=texelFetch(uP,q,0),v=texelFetch(uV,q,0);if(p.w<=0.){gl_FragColor=vec4(p.xyz,0.);oV=v;return;}int ty=int(v.w);vec4 a=uT0[ty];bool lf=ty==9||ty>=14;float ls=fract(v.w);
 /* 已落地的花瓣與葉子：停在原處，風大時偶爾再被捲起 */
 if(lf&&v.y==0.&&dot(v.xz,v.xz)<.01){vec4 g=voxAt(ivec3(floor((p.xyz-vec3(0.,.3,0.))/BS)));bool on=g.b>.5/255.||p.y<uSea+.4;if(on&&!(uGust>1.25&&fract(ls*91.+floor(uTime*2.)*.37)>.985)){gl_FragColor=vec4(p.xyz,p.w-uDt);oV=v;return;}if(on)v.xyz=vec3(uWind.x,1.6,uWind.y)*2.2;}
 /* 飄落：左右擺盪，擺到兩端時稍微停住 */
 if(lf){float t=uTime*(1.7+ls*1.6)+ls*60.,w=ls*40.;v.xyz+=vec3(cos(w)*cos(t),abs(sin(t))*.55,sin(w)*cos(t))*(ty==17?1.2:5.)*uDt;}
 v.xyz+=(curl(p.xyz)*a.z+vec3(0,-a.x,0)+vec3(uWind.x,0,uWind.y)*uGust*(lf?(ty==17?1.2:2.6):ty<2?1.1:.15))*uDt;v.xyz*=exp(-a.y*uDt);vec3 n=p.xyz+v.xyz*uDt;
 /* 以體素距離場碰撞並反彈 */
 vec3 b=n/BS;vec4 k=voxAt(ivec3(floor(b)));if(k.b>.5/255.&&k.b<1.5/255.&&ty!=5&&ty!=12){vec3 o=p.xyz/BS;vec3 d=floor(b)-floor(o);vec3 r=ty==4||ty==9||ty==10?vec3(.1,0.,.1):vec3(.6,-.35,.6);if(d.y!=0.&&lf){v.xyz=vec3(0);/* 落地後再停留一陣子才淡出 */p.w=max(p.w,a.w*(.35+.3*ls));p.y=d.y<0.?floor(p.y/BS)*BS+.05:p.y;if(d.y>0.)v.y=-1.;}else if(d.y!=0.)v.xyz*=r;else if(d.x!=0.)v.x*=-.4;else v.z*=-.4;n=p.xyz;if(ty==4)p.w=min(p.w,.05);}
 if(lf&&n.y<uSea+.08&&p.y>=uSea){n=vec3(p.x,uSea+.06,p.z);v.xyz=vec3(0);}if(ty==5&&n.y>uSea)p.w=0.;gl_FragColor=vec4(n,p.w-uDt);oV=v;}`,{uP:u(null),uV:u(null),uDt:u(.016),...PTU});
/* 生成：以點繪製寫入狀態紋理 */
const SPAWN_MAX=2048,spGeo=new THREE.BufferGeometry(),spP=new Float32Array(SPAWN_MAX*4),spV=new Float32Array(SPAWN_MAX*4),spI=new Float32Array(SPAWN_MAX*3);
spGeo.setAttribute('position',new THREE.BufferAttribute(spI,3).setUsage(THREE.DynamicDrawUsage));spGeo.setAttribute('aP',new THREE.BufferAttribute(spP,4).setUsage(THREE.DynamicDrawUsage));spGeo.setAttribute('aV',new THREE.BufferAttribute(spV,4).setUsage(THREE.DynamicDrawUsage));
const spMat=new THREE.ShaderMaterial({vertexShader:`attribute vec4 aP,aV;varying vec4 a,b;void main(){a=aP;b=aV;gl_PointSize=1.;gl_Position=vec4((position.xy+.5)/${PN}.*2.-1.,0.,1.);}`,fragmentShader:`layout(location=1) out vec4 oV;varying vec4 a,b;void main(){gl_FragColor=a;oV=b;}`,depthTest:false,depthWrite:false,blending:THREE.NoBlending}),spScene=new THREE.Scene(),spPts=new THREE.Points(spGeo,spMat);spPts.frustumCulled=false;spScene.add(spPts);
let spN=0,spCur=0,partIdx=0;
function emit(x,y,z,vx,vy,vz,type,life=1){if(spN>=SPAWN_MAX)return;const i=spN++,c=spCur++%PC,o=i*4;spI[i*3]=c%PN;spI[i*3+1]=c/PN|0;spP[o]=x;spP[o+1]=y;spP[o+2]=z;spP[o+3]=PT[type][3]*life*(.7+Math.random()*.6);spV[o]=vx;spV[o+1]=vy;spV[o+2]=vz;spV[o+3]=type+Math.random()*.98;}
const rs=()=>Math.random()*2-1;
/** 在某點爆發 n 顆；sp 為速度、sz 為散佈半徑 */
function burstAt(x,y,z,type,n=12,sp=3,sz=1){n=Math.ceil(n*cfg.particles);for(let i=0;i<n;i++)emit(x+rs()*sz,y+rs()*sz*.5,z+rs()*sz,rs()*sp,Math.random()*sp,rs()*sp,type);}
/* 煙火 flipbook：8×8 幀；RG=密度與溫度、BA=到下一幀的位移（供運動向量混合） */
const flipRT=mkRT();flipRT.setSize(512,512);let flipReady=false;
const flipBake=pass(COMMON+CLOUD_LIB+`float D(vec2 p,float t){float r=length(p);vec2 q=p*(1.-.35*t);float n=nz3(vec3(q*.55+.5,t*.5)).r*.6+nz3(vec3(q*1.3-vec2(0,t*.35),t*.8+.3)).r*.4;return sat((1.05-r*(1.25-.2*t)+(n-.55)*1.9)*1.6)*smoothstep(1.,.72,r);}
void main(){vec2 g=vq*8.;vec2 c=floor(g);vec2 p=fract(g)*2.-1.;float t=((7.-c.y)*8.+c.x)/64.;float d=D(p,t);float h=sat(D(p*1.3+vec2(0,.18),t)*1.2-.15);vec2 mv=p*.012+vec2(0,.016);gl_FragColor=vec4(d,h,mv);}`);
const PVS=`attribute vec3 corner;uniform sampler2D uP,uV,gDep;uniform vec3 uEye;uniform vec2 uRes;uniform float uLod;varying vec2 vC;varying vec4 vCol;varying vec3 vRel;varying float vAge,vShape,vEm,vZ;varying vec3 vL;`;
const partMat=mat({side:THREE.DoubleSide,transparent:true,depthWrite:false,blending:THREE.CustomBlending,uniforms:{...uOpaque,uP:u(null),uV:u(null),uFlip:u(flipRT.texture),uLod:u(1),...PTU},vs:(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+TRACE_LIB+PTD).replace(/precision[^;]*;/g,'').replace(/^/,'precision highp sampler2D;precision highp sampler3D;')+`
uniform sampler2D uP,uV;uniform float uLod;varying vec2 vC;varying vec4 vCol;varying vec3 vRel,vL;varying float vAge,vShape,vEm;
void main(){ivec2 q=ivec2(gl_InstanceID%${PN},gl_InstanceID/${PN});vec4 p=texelFetch(uP,q,0),v=texelFetch(uV,q,0);gl_Position=vec4(2.,2.,2.,1.);if(p.w<=0.)return;int ty=int(v.w);float sd=fract(v.w);vec4 a=uT0[ty],b=uT1[ty],c=uT2[ty];vec3 rel=p.xyz-uEye;float d=length(rel);
 /* 遠處粒子降量並放大，減少重疊繪製 */
 float keep=clamp(1.6-d/90.,.25,1.)*uLod;if(sd>keep||d>190.||d<.35)return;float age=sat(1.-p.w/(a.w*(.7+sd*.6)));float s=mix(b.x,b.y,sqrt(age))*(.7+sd*.6)/sqrt(max(keep,.3));s=min(s,d*.55);
 vec3 R=vec3(uView[0][0],uView[1][0],uView[2][0]),Up=vec3(uView[0][1],uView[1][1],uView[2][1]);float an=sd*40.+(b.w>2.5?uTime*(1.+sd*2.):b.w<.5?age*(sd-.5)*2.:0.);if(b.w>1.5&&b.w<2.5)an=(sd-.5)*.6;vec2 k=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy;
 if(ty==4||ty==7||ty==3){vec3 vd=mat3(uView)*v.xyz;float l=length(vd.xy);if(l>.5){vec2 e=vd.xy/l;k=e*position.y*(1.+min(l*.12,3.5))+vec2(-e.y,e.x)*position.x;}}
 vec3 off=(R*k.x+Up*k.y)*s;if(b.w>2.5){/* 花瓣與葉子是真正的立體薄片：空中翻滾，落地後貼平 */float ld=v.y==0.&&dot(v.xz,v.xz)<.01?1.:0.;float A=sd*40.,T=uTime*(2.+sd*2.6)+sd*50.;vec3 ax=normalize(vec3(cos(A),.35*sin(A*1.7),sin(A))),e1=normalize(cross(ax,vec3(.13,1.,.07))),e2=cross(ax,e1);vec3 f1=ax,f2=e1*cos(T)+e2*sin(T);if(ld>.5){f1=vec3(cos(A),0.,sin(A));f2=vec3(-sin(A),0.,cos(A));}off=(f1*position.x+f2*position.y)*s;}vRel=rel+off;vC=position.xy*.5+.5;vAge=age;vShape=b.w;vEm=b.z;float fa=smoothstep(0.,b.w>2.5?.02:.08,age)*(1.-smoothstep(b.w>2.5?.85:.45,1.,age))*smoothstep(.4,2.2,d);if(b.w>2.5)fa=smoothstep(0.,1.6,p.w)*smoothstep(.4,2.2,d);vCol=vec4(c.rgb,c.a*fa);if(b.w>2.5){vec3 hs=vec3(1.+(fract(sd*7.)-.5)*(ty==9?.06:.34),1.+(fract(sd*13.)-.5)*(ty==9?.16:.30),1.+(fract(sd*23.)-.5)*.14);vCol.rgb*=hs;}vL=vec3(fa);
 if(b.z<.5){vec4 ir=uIrrOn>.5?irrAt(ivec3(floor(p.xyz/BS))):vec4(0);vec3 am=ir.a>.5?ir.rgb:sampleSky(vec3(0,1,0),6.)*.6;vL=am+uSunE*shadowHard(p.xyz)*cloudShadow(p.xyz)*.42;}
 gl_Position=projectionMatrix*viewMatrix*vec4(uEye+vRel,1.);}`,
 fs:COMMON+SKY_SAMPLE+CLOUD_LIB+FOG_LIB+FROX_LIB+DEPTH_CUT+`uniform sampler2D uFlip;varying vec2 vC;varying vec4 vCol;varying vec3 vRel,vL;varying float vAge,vShape,vEm;
vec4 flip(vec2 c,float t){float f=t*63.;float a=floor(f),k=f-a,b=min(a+1.,63.);vec2 A=vec2(mod(a,8.),7.-floor(a/8.)),B2=vec2(mod(b,8.),7.-floor(b/8.));vec2 m=textureLod(uFlip,(A+c)/8.,0.).ba;vec4 x=textureLod(uFlip,(A+clamp(c-m*k,.02,.98))/8.,0.),y=textureLod(uFlip,(B2+clamp(c+m*(1.-k),.02,.98))/8.,0.);return mix(x,y,k);}
void main(){vec3 rp=relPos(gl_FragCoord.xy/uRes,texelFetch(gDep,ivec2(gl_FragCoord.xy),0).r);float df=length(rp)-length(vRel);if(df<0.)discard;float soft=sat(df/(vShape<.5||vShape==2.?1.6:.25));vec2 p=vC*2.-1.;vec4 o;
 if(vShape<.5){float d=flip(vC,vAge).r;float a=d*vCol.a*soft;vec3 n=vec3(p,sqrt(max(0.,1.-dot(p,p))));o=vec4(vCol.rgb*vL*(.75+.35*n.y)*a,a);}
 else if(vShape<1.5){float r=dot(p,p);float a=exp(-r*3.5)*smoothstep(1.,.6,r)*soft;o=vEm>.5?vec4(vCol.rgb*vL.x*a*9.,0.):vec4(vCol.rgb*vL*a*vCol.a,a*vCol.a);}
 else if(vShape<2.5){vec4 f=flip(vC,sat(vAge*.85+.05));float h=f.g*(1.-vAge*.75);vec3 c=mix(vec3(1.6,.16,.02),vec3(7.,3.1,.75),h*h)*smoothstep(.05,.6,h)*3.2;float sm=f.r*sat(vAge*1.6-.5)*vCol.a*3.;o=vec4(c*soft*vL.x+vec3(.05)*sm,sm*soft);}
 else{float e,sh=1.;vec3 cc=vCol.rgb*vCol.rgb;
  if(vShape<3.5){/* 櫻花瓣：前端有缺口，基部顏色較深 */float y=p.y*.5+.5,w=.60*pow(sat(y*1.06),.55)*(1.-smoothstep(.72,1.02,y)*.55);e=smoothstep(.0,.07,w-abs(p.x))*step(.02,y);e*=smoothstep(-.02,.05,abs(p.x)*.62+.93-y);cc=mix(cc*vec3(.98,.62,.74),mix(cc,vec3(1.),.35),smoothstep(.0,.65,y));sh=.90+.10*smoothstep(.0,.5,abs(p.x)/max(w,.05));}
  else if(vShape<4.5){/* 闊葉：葉脈與葉柄 */float y=p.y*.5+.5,w=.52*sin(pow(sat(y*1.02),.72)*3.1416);e=max(smoothstep(.0,.06,w-abs(p.x)),smoothstep(.05,.03,abs(p.x))*step(y,.16));float v2=min(abs(p.x),abs(fract((y-abs(p.x)*.55)*5.)-.5)*.35);sh=.72+.38*smoothstep(.01,.06,v2);}
  else if(vShape<5.5){/* 楓葉：七裂 */vec2 q=p-vec2(0.,-.18);float r=length(q),a=atan(q.x,q.y),lb=abs(cos(a*2.55)),R=mix(.30,1.02-abs(a)*.16,pow(lb,2.6));e=max(smoothstep(.0,.06,R-r)*step(abs(a),2.35),smoothstep(.045,.025,abs(p.x))*step(p.y,-.1));sh=.78+.34*smoothstep(.0,.25,1.-lb)*step(.08,r);}
  else{/* 兩根一束的松針 */float y=p.y*.5+.5;e=smoothstep(.035,.015,abs(abs(p.x)-.16*y));}
  if(e<.4)discard;e=smoothstep(.0,.9,vCol.a);o=vec4(cc*sh*vL*e,e);}
 vec3 z=applyFog(vec3(0),gl_FragCoord.xy/uRes,vRel);float tr=sat(luma(applyFog(vec3(1),gl_FragCoord.xy/uRes,vRel)-z));gl_FragColor=vec4(o.rgb*tr+z*o.a,o.a);}`});
partMat.blending=THREE.CustomBlending;partMat.blendSrc=THREE.OneFactor;partMat.blendDst=THREE.OneMinusSrcAlphaFactor;/* 目標的 alpha 當作反應遮罩：有粒子的地方變小，時序升頻就少用歷史 */partMat.blendSrcAlpha=THREE.ZeroFactor;partMat.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;
const quadI=n=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=n;return g;};
const premul=m=>{m.blending=THREE.CustomBlending;m.blendSrc=THREE.OneFactor;m.blendDst=THREE.OneMinusSrcAlphaFactor;m.blendSrcAlpha=THREE.OneFactor;m.blendDstAlpha=THREE.OneMinusSrcAlphaFactor;return m;};
const addT=(g,m,order)=>{const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=order;transparentScene.add(o);return o;};
const partMesh=addT(quadI(PC),partMat,10);

/* ───── 天氣與環境粒子：以時間直接推算位置，不佔用狀態；降水以體素追蹤判斷遮蔽 ───── */
const makeWx=()=>premul(mat({side:THREE.DoubleSide,transparent:true,depthWrite:false,uniforms:{...uOpaque,uKind:u(0),uAmt:u(0),uWxO:u(V2()),uLv:u(.6)},vs:(COMMON+SKY_SAMPLE+CLOUD_LIB+SHADOW_LIB+TRACE_LIB).replace(/precision[^;]*;/g,'').replace(/^/,'precision highp sampler2D;precision highp sampler3D;')+`
uniform float uKind,uAmt,uLv;uniform vec2 uWxO;varying vec2 vC;varying vec3 vRel,vL;varying float vA;
void main(){float id=float(gl_InstanceID);vec3 h=fract(vec3(id*.618034,id*.754878,id*.569840));float r=fract(sin(id*12.9898+4.1)*43758.5453);gl_Position=vec4(2.,2.,2.,1.);if(r>uAmt)return;
 int kd=int(uKind+.5);vec3 box=kd==0?vec3(56.,46.,56.):kd==3?vec3(70.,30.,70.):vec3(60.,40.,60.);float wk=kd==0?1.:kd==1?1.15:kd==2?.35:kd==5?3.6:kd==6?.8:kd==4?.2:0.,fy=kd==0?-62.-r*16.:kd==1?-6.-r*3.-uLv*3.:kd==2?-3.4-r*2.:kd==4?-.25:kd==5?-1.5-r*2.:kd==6?-46.-r*10.:0.;vec3 vel=vec3(uWind.x*uGust*6.*wk,fy,uWind.y*uGust*6.*wk);
 vec3 p=h*box+vec3(uWxO.x*wk,fy*uTime,uWxO.y*wk);if(kd>=1&&kd<5){float t=uTime*(.7+r)+id;p+=vec3(sin(t)*1.2,sin(t*.7)*.5,cos(t*.83)*1.2)*(kd==3?2.2:1.);}
 vec3 c=mod(p-uEye+box*.5,box)-box*.5;vec3 w=uEye+c;float d=length(c);if(d<.9)return;ivec3 cell=ivec3(floor(w/BS));if(voxAt(cell).b>0.||w.y<uSea&&kd!=4)return;
 if(kd<3||kd>4){Hit q;if(trace(w/BS,kd==0||kd==6?normalize(-vel):normalize(vec3(-vel.x*.05,1.,-vel.z*.05)),46.,26,false,q))return;}
 float s=kd==0?.032:kd==1?.10+.08*r+.03*uLv:kd==2?.07:kd==3?.09:kd==5?.036:kd==6?.10+.13*r:.035;s*=1.+d*.02;float rk=1.;if(kd==0){/* 雨絲：實際寬度很細，遠處至少佔 1.3 像素避免閃爍，不足的部分改用透明度補 */float w0=.0085*(1.+uLv*.35),w1=max(w0,1.3*d/(projectionMatrix[1][1]*uRes.y));s=w1;rk=max(w0/w1,.42)*smoothstep(2.,10.,d);}vec3 R=vec3(uView[0][0],uView[1][0],uView[2][0]),U2=vec3(uView[0][1],uView[1][1],uView[2][1]);vec3 o;if(kd==0||kd==5){vec3 a=normalize(vel);vec3 sd=normalize(cross(a,c));o=a*position.y*(kd==5?.7:.7+uLv*1.1)+sd*position.x*s*1.;}else o=(R*position.x+U2*position.y)*s;
 vRel=c+o;vC=position.xy;vA=smoothstep(.9,3.,d)*(1.-smoothstep(box.x*.36,box.x*.5,max(abs(c.x),abs(c.z))))*rk;vec4 ir=uIrrOn>.5?irrAt(cell):vec4(0);vL=(ir.a>.5?ir.rgb:sampleSky(vec3(0,1,0),6.)*.7)+uSunE*shadowHard(w)*(kd==4?1.6:kd==6?.9:.4);for(int i=0;i<min(uLCount,6);i++){vec3 q=uLPos[i].xyz-w;float l=dot(q,q);if(l<uLPos[i].w*uLPos[i].w)vL+=uLCol[i].rgb*.5/(l+3.)*sat(1.-l/(uLPos[i].w*uLPos[i].w));}{vec3 q;float l;vL+=spotI(w,q,l)*.35;}
 if(kd==3){float bl=sin(uTime*(1.4+r*1.3)+id*2.4);vL=vec3(1.1,1.7,.28)*smoothstep(.1,.9,bl)*5.;float gy=w.y/BS;Hit q;if(!trace(w/BS,vec3(.001,-1.,.001),4.5,10,false,q))return;}
 gl_Position=projectionMatrix*viewMatrix*vec4(uEye+vRel,1.);}`,
 fs:COMMON+DEPTH_CUT+`uniform float uKind;varying vec2 vC;varying vec3 vRel,vL;varying float vA;void main(){depthCut();float a;int k=int(uKind+.5);if(k==0){a=(1.-abs(vC.x))*(1.-vC.y*vC.y)*.8;gl_FragColor=vec4(vL*vec3(.80,.88,1.)*a*vA,a*vA*.7);}else if(k==1){a=smoothstep(1.,.35,length(vC))*.9*vA;gl_FragColor=vec4(vL*1.7*a,a);}else if(k==2){a=smoothstep(1.,.4,length(vC))*.75*vA;gl_FragColor=vec4(vL*.10*a,a);}else if(k==5){a=(1.-abs(vC.x))*(1.-vC.y*vC.y)*vA;gl_FragColor=vec4(vL*vec3(1.25,.84,.44)*a,a*.8);}else if(k==6){float r=length(vC);a=smoothstep(1.,.75,r)*vA;gl_FragColor=vec4(vL*(2.-.9*r)*a,a);}else if(k==3){a=exp(-dot(vC,vC)*4.)*vA;gl_FragColor=vec4(vL*a,0.);}else{a=exp(-dot(vC,vC)*3.)*vA*.5;gl_FragColor=vec4(vL*vec3(1.,.95,.7)*a*.6,a*.25);}}`}));
const wxMat=makeWx(),wxMesh=addT(quadI(18000),wxMat,11);wxMesh.visible=false;
const ambMat=makeWx();ambMat.uniforms.uKind.value=4;const ambMesh=addT(quadI(900),ambMat,11);ambMesh.visible=false;

/* ───── 熱浪扭曲（UV distortion + flow map）：營火、熔岩、火把上方 ───── */
const heatGeo=quadI(0),heatPos=new THREE.InstancedBufferAttribute(new Float32Array(24*4),4).setUsage(THREE.DynamicDrawUsage);heatGeo.setAttribute('inst',heatPos);
const heatMat=premul(mat({transparent:true,depthWrite:false,uniforms:uOpaque,vs:`attribute vec4 inst;uniform mat4 uView;uniform vec3 uEye;varying vec2 vC;void main(){vC=position.xy;vec3 R=vec3(uView[0][0],uView[1][0],uView[2][0]);vec3 w=inst.xyz+(R*position.x*.8+vec3(0,1.,0)*(position.y+.9)*1.5)*inst.w;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`,fs:COMMON+CLOUD_LIB+DEPTH_CUT+`uniform sampler2D uScene;varying vec2 vC;void main(){depthCut();float m=smoothstep(1.,.1,length(vC*vec2(1.1,.95)));vec2 fl=nz3(vec3(vC*.35-vec2(0,uTime*.55),uTime*.05)).rg-.5;vec2 f2=nz3(vec3(vC*.35+fl*.2-vec2(0,uTime*.9),.4)).rg-.5;vec2 uv=gl_FragCoord.xy/uRes+(fl+f2)*.012*m;gl_FragColor=vec4(textureLod(uScene,uv,0.).rgb*m,m);}`}));
const heatMesh=addT(heatGeo,heatMat,9);

/* ───── 緞帶拖尾：隨風飄動的氣流線與流星 ───── */
const RB=26,RN=9,ribGeo=(()=>{const p=[],ix=[];for(let r=0;r<RN;r++)for(let i=0;i<RB;i++){const s=p.length/3;p.push(i/(RB-1),-1,r,i/(RB-1),1,r);if(i<RB-1)ix.push(s,s+1,s+2,s+1,s+3,s+2);}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);return g;})();
const ribMat=premul(mat({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{...uOpaque,uRib:u(1),uMeteor:u(V4()),uMeteorD:u(V3())},vs:`uniform vec3 uEye,uMeteorD;uniform vec4 uMeteor;uniform float uTime,uGust,uRib;uniform vec2 uWind;varying float vK,vS,vM;varying vec3 vRel;
vec3 path(float s,float r,float t){float h=fract(r*.618+floor(t)*.377);vec3 b=vec3(fract(h*7.13)*90.-45.,fract(h*3.71)*22.+2.,fract(h*11.7)*90.-45.);float q=(fract(t)*1.7-s*.42)*70.;vec2 w=normalize(uWind);vec3 p=b+vec3(w.x,0,w.y)*(q-34.);p.y+=sin(q*.13+r)*1.8+sin(q*.31+r*2.)*.6;p.xz+=vec2(-w.y,w.x)*sin(q*.09+r*3.)*3.2;return p;}
void main(){float s=position.x,r=position.z;vec3 a,b;vS=s;vK=position.y;if(r>7.5){vM=1.;vec3 o=uMeteor.xyz-uMeteorD*s*70.;a=o;b=o-uMeteorD;vRel=a;}else{vM=0.;float t=uTime*.11+r*.37;a=path(s,r,t);b=path(s+.01,r,t);vRel=a;float f=fract(t);vS=mix(s,1.,1.-smoothstep(0.,.12,f)*smoothstep(1.,.85,f));}
 vec3 sd=normalize(cross(b-a,vRel));vRel+=sd*position.y*(vM>.5?.55*(1.-s):.045*sin(s*3.14)+.004);gl_Position=projectionMatrix*viewMatrix*vec4(uEye+vRel,1.);}`,
 fs:COMMON+SKY_SAMPLE+DEPTH_CUT+`uniform float uRib;uniform vec4 uMeteor;varying float vK,vS,vM;varying vec3 vRel;void main(){depthCut();float e=1.-vK*vK;if(vM>.5){gl_FragColor=vec4(vec3(2.4,2.8,3.6)*uMeteor.w*pow(1.-vS,2.5)*e,0.);return;}float a=sin(vS*3.14159)*e*.17*uRib;gl_FragColor=vec4(sampleSky(vec3(0,1,0),6.)*1.6*a,a*.6);}`}));
const ribMesh=addT(ribGeo,ribMat,12);let meteorT=-1,meteorNext=20;

/* ───── VAT（頂點動畫紋理）：鳥群與蝴蝶 ───── */
const VF=16,vatIdx=[],vatPts=(()=>{const v=[[0,0,-1],[0,.12,.9],[0,-.1,0], [.25,0,-.35],[.25,0,.4],[1.05,0,-.25],[1.05,0,.25],[1.9,0,.05], [-.25,0,-.35],[-.25,0,.4],[-1.05,0,-.25],[-1.05,0,.25],[-1.9,0,.05],[.3,.02,-1.5],[-.3,.02,-1.5]];vatIdx.push(0,3,4,0,4,1,0,8,9,0,9,1,3,5,6,3,6,4,5,7,6,8,10,11,8,11,9,10,12,11,0,13,14,0,1,2);return v;})();
const vatTex=(()=>{const n=vatPts.length,d=new Float32Array(n*VF*4);for(let f=0;f<VF;f++){const a=f/VF*Math.PI*2;for(let i=0;i<n;i++){const [x,y,z]=vatPts[i],ax=Math.abs(x),k=ax>.2&&z>-1?1:0,w1=Math.sin(a)*.75,w2=Math.sin(a-.9)*.8;let X=x,Y=y;if(k){const s=Math.sign(x),in1=Math.min(ax,1.05)-.25,out=Math.max(0,ax-1.05);X=s*(.25+in1*Math.cos(w1)+out*Math.cos(w1+w2*.6));Y=y+in1*Math.sin(w1)+out*Math.sin(w1+w2*.6);}else Y=y-Math.sin(a)*.08;d.set([X,Y,z,0],(f*n+i)*4);}}const t=new THREE.DataTexture(d,n,VF,THREE.RGBAFormat,THREE.FloatType);t.needsUpdate=true;return t;})();
const birdGeo=new THREE.InstancedBufferGeometry();birdGeo.setAttribute('position',new THREE.Float32BufferAttribute(vatPts.flatMap((v,i)=>[i,0,0]),3));birdGeo.setIndex(vatIdx);const BIRDS=30,FLIES=22;birdGeo.instanceCount=BIRDS+FLIES;
const birdMat=mat({side:THREE.DoubleSide,uniforms:{uVat:u(vatTex),uBird:u(V4(0,60,0,1)),uFly:u(0)},vs:`uniform highp sampler2D uVat;uniform vec4 uBird;uniform vec3 uEye,uPlayer;uniform float uTime,uFly;varying vec3 vN,vC2;varying float vK;
vec3 at(float f){float a=floor(f);int i=int(position.x+.5);return mix(texelFetch(uVat,ivec2(i,int(mod(a,${VF}.))),0).xyz,texelFetch(uVat,ivec2(i,int(mod(a+1.,${VF}.))),0).xyz,fract(f));}
void main(){float id=float(gl_InstanceID);float r=fract(id*.618),r2=fract(id*.7548);bool fly=gl_InstanceID>=${BIRDS};vec3 c,dir;float sc,rate;
 if(!fly){float g=floor(id/10.);float t=uTime*(.055+.01*g)+g*2.1;float R=70.+30.*g;vec3 b=uBird.xyz+vec3(cos(t)*R,14.*g+sin(t*1.7)*6.,sin(t)*R);dir=normalize(vec3(-sin(t),cos(t*1.7)*.12,cos(t)));vec3 s=vec3(dir.z,0,-dir.x);float k=mod(id,10.);float sd=mod(k,2.)*2.-1.;c=b-dir*ceil(k/2.)*4.2+s*sd*ceil(k/2.)*3.4+vec3(sin(uTime+id),cos(uTime*.8+id),0)*.7;sc=1.1*uBird.w;rate=uTime*(9.+r*3.)+id*3.;rate=mix(rate,2.,smoothstep(.3,.8,sin(uTime*.5+id)));}
 else{float t=uTime*(.5+r*.4)+id*5.;vec3 a=vec3(floor(uPlayer.x/40.+r)*40.+r2*40.-20.,uPlayer.y-1.5,floor(uPlayer.z/40.+r2)*40.+r*40.-20.);c=a+vec3(sin(t)*5.+sin(t*2.3)*2.,sin(t*1.9)*1.3+1.+r*2.,cos(t*.9)*5.);dir=normalize(vec3(cos(t),0.,-sin(t*.9)));sc=.20*uFly;rate=uTime*22.+id*9.;}
 vec3 p=at(rate)*sc,s=normalize(vec3(dir.z,0,-dir.x)),up=cross(dir,s);if(fly)p.xy*=vec2(.7,1.4);vec3 w=c+s*p.x+up*p.y+dir*p.z;vN=normalize(up+s*sign(p.x)*.35);vK=fly?1.:4.;vC2=fly?mix(vec3(.9,.35,.05),vec3(.15,.4,.9),step(.5,r)):vec3(.045,.05,.06)*(1.+r);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);if(sc<.01)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+`varying vec3 vN,vC2;varying float vK;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;gout(vec3(0),n,n,vC2,1.,.7,0.,1.,vK);}`});
const birdMesh=new THREE.Mesh(birdGeo,birdMat);birdMesh.frustumCulled=false;scene.add(birdMesh);

/* ───── 魚群：每群由 CPU 帶路避開地形，群內隊形與擺尾在頂點著色器 ───── */
const SCH=16,FPS_N=12,schools=[],FISH_BIO={warm_ocean:[0,1,2,3,4],ocean:[4,4,5,3],frozen_ocean:[5,4],river:[6,7],marsh:[6,7]};
const fishGeo=(()=>{const P=[],I=[],R=[[-1,.03,.12],[-.62,.09,.20],[-.2,.15,.36],[.25,.17,.40],[.62,.13,.29],[.9,.06,.13],[1,.01,.02]],n=8;R.forEach(([z,w,h],i)=>{for(let k=0;k<n;k++){const a=k/n*6.2832;P.push(Math.cos(a)*w,Math.sin(a)*h,z);if(i<R.length-1){const s=i*n+k,t=i*n+(k+1)%n;I.push(s,t,s+n,t,t+n,s+n);}}});const tri=(...v)=>{const s=P.length/3;for(const q of v)P.push(...q);for(let i=1;i<v.length-1;i++)I.push(s,s+i,s+i+1);};tri([0,.06,-.95],[0,.42,-1.48],[0,.05,-1.26],[0,-.42,-1.48],[0,-.06,-.95]);tri([0,.34,.32],[0,.58,-.02],[0,.44,-.46],[0,.24,-.42]);tri([0,-.30,.10],[0,-.48,-.16],[0,-.24,-.36]);for(const s of [-1,1])tri([s*.15,-.06,.40],[s*.40,-.20,.10],[s*.17,-.14,.14]);const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.instanceCount=0;return g;})();
const fishMat=mat({side:THREE.DoubleSide,uniforms:{uSchP:u(Array.from({length:SCH},()=>V4())),uSchD:u(Array.from({length:SCH},()=>V4()))},vs:`uniform vec4 uSchP[${SCH}],uSchD[${SCH}];uniform float uTime;varying vec3 vN,vL,vQ;flat varying vec2 vI;
void main(){int s=gl_InstanceID/${FPS_N};float id=float(gl_InstanceID),k=float(gl_InstanceID%${FPS_N});vec4 P=uSchP[s],D=uSchD[s];float kind=mod(D.w,16.),r=fract(id*.618),r2=fract(id*.7548),r3=fract(id*.5698);vec3 f=normalize(D.xyz),x=normalize(vec3(f.z,0.,-f.x)),y=cross(f,x);float a=uTime*(.25+.2*r)+id*2.4,R=P.w;
 vec3 o=x*sin(a)*R*(.35+.65*r2)+y*sin(a*.7+r*6.)*R*.42*(.4+.6*r3)+f*cos(a*.8+r2*6.)*R*(.5+.6*r);vec3 dv=x*cos(a)*.35+y*cos(a*.7+r*6.)*.12;vec3 F=normalize(f+dv*.55),X=normalize(vec3(F.z,0.,-F.x)),Y=cross(F,X);
 float sc=kind<.5?.34:kind<1.5?.42:kind<2.5?.40:kind<3.5?.52:kind<4.5?.36:kind<5.5?.80:.72;sc*=.8+.45*r3;vec3 q=position;if(kind>3.5&&kind<5.5)q.y*=.66;else if(kind>.5&&kind<3.5)q.y*=1.22;if(kind>5.5){q.y*=.8;q.x*=1.25;}
 float w=sin(uTime*(7.+4.*r)-q.z*2.6+id*1.7)*.17*(.55-q.z*.75);q.x+=w*smoothstep(.8,-1.4,q.z)*1.6;vL=q;vI=vec2(kind,r);vec3 n=normalize(vec3(position.x*3.,position.y,position.z*.25)+vec3(1e-4,0,0));vN=X*n.x+Y*n.y+F*n.z;vec3 W=P.xyz+o+(X*q.x+Y*q.y+F*q.z)*sc;vQ=W;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);if(P.w<=0.)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+`varying vec3 vN,vL,vQ;flat varying vec2 vI;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float k=vI.x,z=vL.z,y=vL.y;vec3 c;float r=.35,m=0.;
 if(k<.5){float b=min(abs(z-.42),min(abs(z+.12),abs(z+.72)));c=mix(vec3(.95,.93,.9),vec3(.92,.26,.02),smoothstep(.07,.10,b));c=mix(vec3(.02),c,smoothstep(.10,.13,b)+step(b,.085));}
 else if(k<1.5){c=vec3(.03,.10,.75);float s=abs(y-.10+z*.12);c=mix(c,vec3(.01,.01,.03),smoothstep(.16,.10,s)*step(-.8,z));if(z<-.92)c=vec3(.95,.72,.03);}
 else if(k<2.5){c=vec3(.95,.78,.04);if(z<-.95)c*=.95;}
 else if(k<3.5){c=mix(vec3(.93,.90,.78),vec3(.03,.03,.05),step(.55,fract(z*1.9+.2)));if(y>.35)c=vec3(.95,.75,.1);}
 else if(k<5.5){c=mix(vec3(.80,.86,.90),vec3(.10,.22,.30),smoothstep(-.02,.14,y+sin(z*26.)*.02*step(4.5,k)));r=.16;m=.55;}
 else if(k<6.5){float q=vnoise(vec2(z*2.6+vI.y*40.,y*3.+vI.y*17.));c=mix(vec3(.94,.92,.88),vec3(.88,.14,.03),step(.52,q));if(vI.y>.7)c=mix(c,vec3(.03),step(.66,vnoise(vec2(z*3.+9.,y*3.+vI.y*70.))));if(vI.y<.14)c=vec3(.95,.55,.06);}
 else c=mix(vec3(.42,.40,.28),vec3(.16,.17,.10),smoothstep(-.1,.2,y));
 vec2 e=vec2(z-.70,y-.07);if(abs(vL.x)>.03&&dot(e,e)<.0055){c=dot(e,e)<.0022?vec3(.01):vec3(.85);r=.1;}gout(vec3(0),n,n,c*c*.4+c*.6,1.,r,m,1.,0.);}`});
const fishMesh=new THREE.Mesh(fishGeo,fishMat);fishMesh.frustumCulled=false;fishMesh.visible=false;scene.add(fishMesh);
let schT=0;
function stepFish(dt){const p=player.pos;schT-=dt;if(schT<=0&&schools.length<SCH&&cfg.particles>.05){schT=.25;for(let t=0;t<4;t++){const a=Math.random()*6.283,r=schools.length<5?14+Math.random()*50:30+Math.random()*60,x=p.x+Math.cos(a)*r,z=p.z+Math.sin(a)*r,X=Math.floor(x/B),Z=Math.floor(z/B);if(!chunks.has(chunkKey(Math.floor(X/CS),Math.floor(Z/CS))))continue;const c=column(X,Z),L=FISH_BIO[c.b]??(c.h<SEA-1?[6,7]:null);if(!L||c.h>SEA-2)continue;const lo=(c.h+1)*B+1.6,hi=(SEA+.9)*B-1.5;if(hi<=lo)continue;const k=L[Math.floor(Math.random()*L.length)];schools.push({x,y:lo+Math.random()*(hi-lo),z,a:Math.random()*6.28,ta:0,k,sp:k===4||k===5?5:2.4,s:0,qt:0,ty:0,pt:0,R:Math.min(4.2,(hi-lo)*.45+.6)*(k===4?1.15:.85)});schools[schools.length-1].ta=schools[schools.length-1].a;break;}}
 const P=fishMat.uniforms.uSchP.value,D=fishMat.uniforms.uSchD.value;for(let i=schools.length-1;i>=0;i--){const s=schools[i],dx=s.x-p.x,dz=s.z-p.z,d=Math.hypot(dx,dz);if(d>112||s.dead>1){schools.splice(i,1);continue;}s.s=Math.min(1,s.s+dt*1.5);
  s.qt-=dt;if(s.qt<=0){s.qt=.35+Math.random()*.3;const ok=(a,l)=>wetAt(s.x+Math.sin(a)*l,s.y,s.z+Math.cos(a)*l)&&wetAt(s.x+Math.sin(a)*l,s.y-1.2,s.z+Math.cos(a)*l);if(!wetAt(s.x,s.y,s.z))s.dead=(s.dead??0)+.4;if(!ok(s.ta,s.R+5)){let f=0;for(const q of [.7,-.7,1.4,-1.4,2.2,-2.2,3.1])if(ok(s.a+q,s.R+4)){s.ta=s.a+q;f=1;break;}if(!f)s.ta+=2;}else if(Math.random()<.25)s.ta+=rs()*1.2;const c=column(Math.floor(s.x/B),Math.floor(s.z/B)),lo=(c.h+1)*B+1.5+s.R*.3,hi=(SEA+.9)*B-1.2-s.R*.3;if(Math.random()<.3||s.y<lo||s.y>hi)s.ty=lo+Math.random()*Math.max(.1,hi-lo);}
  /* 玩家靠近時四散游開 */const fr=d<11&&Math.abs(p.y+2-s.y)<9?1:0;s.f=mix(s.f??0,fr,1-Math.exp(-dt*4));if(fr)s.ta=Math.atan2(dx,dz)+Math.sin(i)*.5;const w=wrapPi(s.ta-s.a);s.a+=clamp(w*2,-1.6-s.f*3,1.6+s.f*3)*dt;const v=s.sp*(1+s.f*2.2),vy=clamp((s.ty-s.y)*.6,-1.2,1.2);const nx=s.x+Math.sin(s.a)*v*dt,nz=s.z+Math.cos(s.a)*v*dt;if(wetAt(nx,s.y,nz)){s.x=nx;s.z=nz;}s.y+=vy*dt;s.pt=mix(s.pt,vy/v,1-Math.exp(-dt*3));P[i].set(s.x,s.y,s.z,s.R*(1+s.f*.4)*s.s);D[i].set(Math.sin(s.a),s.pt,Math.cos(s.a),s.k);}
 fishGeo.instanceCount=schools.length*FPS_N;fishMesh.visible=schools.length>0;}

/* ───── 網格實例：方塊碎屑、掉落物、落下中的方塊 ───── */
const MAXC=7000,cubeGeo=new THREE.InstancedBufferGeometry(),cPos=new THREE.InstancedBufferAttribute(new Float32Array(MAXC*4),4).setUsage(THREE.DynamicDrawUsage),cRot=new THREE.InstancedBufferAttribute(new Float32Array(MAXC*4),4).setUsage(THREE.DynamicDrawUsage),cMat=new THREE.InstancedBufferAttribute(new Float32Array(MAXC*4),4).setUsage(THREE.DynamicDrawUsage),cTint=new THREE.InstancedBufferAttribute(new Float32Array(MAXC*4),4).setUsage(THREE.DynamicDrawUsage),cVel=new THREE.InstancedBufferAttribute(new Float32Array(MAXC*4),4).setUsage(THREE.DynamicDrawUsage);
{const b=new THREE.BoxGeometry(1,1,1);cubeGeo.setAttribute('position',b.attributes.position);cubeGeo.setAttribute('normal',b.attributes.normal);cubeGeo.setAttribute('uv',b.attributes.uv);cubeGeo.setIndex(b.index);cubeGeo.setAttribute('iPos',cPos);cubeGeo.setAttribute('iRot',cRot);cubeGeo.setAttribute('iMat',cMat);cubeGeo.setAttribute('iTint',cTint);cubeGeo.setAttribute('iVel',cVel);cubeGeo.instanceCount=0;}
const CUBE_VS=`attribute vec4 iPos,iRot,iMat,iTint;varying vec3 vU,vN,vT,vP;varying float vG,vFr;vec3 qr(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){float t=normal.y>.5?iMat.y:iMat.x;vec2 o=vec2(fract(iMat.z),fract(iMat.z*7.31))*(1.-iMat.w);vU=vec3((o+uv*iMat.w)*.98+.01,t-1.);vN=qr(iRot,normal);vT=iTint.rgb;vG=iTint.a;vec3 lp=position;vFr=0.;vec3 w=iPos.xyz+qr(iRot,lp*iPos.w);vP=w;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);}`;
const cubeMat=mat({vs:CUBE_VS,fs:COMMON+GOUT+WET_LIB+`uniform sampler2DArray uAtlasC,uAtlasS,uAtlasE,uAtlasN;uniform float uNrmK;varying vec3 vU,vN,vT,vP;varying float vG,vFr;
${LUT_LIB}void main(){vec4 c=texture(uAtlasC,vU,-.6);if(c.a<.4)discard;vec4 s=texture(uAtlasS,vU,-.6);vec3 e=vec3(0),d1=dFdx(vP),d2=dFdy(vP);vec3 g=normalize(vN);if(vFr>.5){g=normalize(cross(d1,d2));}
 vec2 a=dFdx(vU.xy),b=dFdy(vU.xy);float eL=lut(uEmi,vU.z);if(eL<254.)e=textureGrad(uAtlasE,vec3(vU.xy,eL),a*.66,b*.66).rgb;vec3 q1=cross(d2,g),q0=cross(g,d1),T=q1*a.x+q0*b.x,Bt=q1*a.y+q0*b.y;float k=max(dot(T,T),dot(Bt,Bt));vec2 m=(texture(uAtlasN,vU,-.6).xy*2.-1.)*uNrmK;vec3 n=k>0.?normalize((T*m.x+Bt*m.y)*inversesqrt(k)+g*sqrt(max(.05,1.-dot(m,m)*.5))):g;if(nanV(n))n=g;
 vec3 al=c.rgb*c.rgb*(vU.z>${T.TL_SQ-1.5}?mix(vec3(1),vT,sat(c.a*2.-1.)):vT);float ro=s.g,mi=1.;wetSurf(vU.xy*3.,vP,g,max(uWet*.8,soakAt(vP)),s.a,0.,s.b,al,ro,n,mi);gout(e*e*3.+c.rgb*c.rgb*vG,n,g,al,s.r,ro,s.b,1.,0.);}`});
const cubeMesh=new THREE.Mesh(cubeGeo,cubeMat);cubeMesh.frustumCulled=false;scene.add(cubeMesh);
const debris=[],drops=[],fallers=[];let cubeN=0;
const tintOf=(id,x,z)=>{if(!TINTED[id])return BTINT[id]?.map(v=>v/128)??[1,1,1];const t=blendedTint(Math.floor(x/B),Math.floor(z/B));return t.map(v=>v/128);};
/** vx,vy,vz：這一幀的位移（給時序超解析的動態向量） */
function putCube(x,y,z,s,q,id,uvSeed,uvS,tint,glow=0,vx=0,vy=0,vz=0){if(MODEL[id]&&s>.9){putModel(x,y,z,s,q,id);return;}if(cubeN>=MAXC)return;const o=cubeN++*4,e=cVel.array;e[o]=vx;e[o+1]=vy;e[o+2]=vz;const a=cPos.array,b=cRot.array,c=cMat.array,d=cTint.array;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=s;b[o]=q[0];b[o+1]=q[1];b[o+2]=q[2];b[o+3]=q[3];c[o]=faceTile(id,FACE_X);c[o+1]=faceTile(id,FACE_Y);c[o+2]=uvSeed;c[o+3]=uvS;d[o]=tint[0];d[o+1]=tint[1];d[o+2]=tint[2];d[o+3]=glow;}
const FACE_X=[1,0,0],FACE_Y=[0,1,0];
/** 碎塊直接從物件讀數值寫進緩衝區；用參數傳浮點數會讓引擎替每個數字配置記憶體 */
function putDebris(d){const p=camera.position,ax=d.x-p.x,ay=d.y-p.y,az=d.z-p.z,nr=Math.min(1,Math.max(.12,(Math.sqrt(ax*ax+ay*ay+az*az)-1)/5)),s=d.s*Math.min(1,d.l*2)*nr,id=d.id;
 if(MODEL[id]&&s>.9)putModel(d.x,d.y,d.z,s,d.q,id);
 else if(cubeN<MAXC){const o=cubeN++*4,e=cVel.array,a=cPos.array,b=cRot.array,c=cMat.array,g=cTint.array,q=d.q,t=d.t;if(d.px!==undefined){e[o]=d.x-d.px;e[o+1]=d.y-d.py;e[o+2]=d.z-d.pz;}else e[o]=e[o+1]=e[o+2]=0;
  a[o]=d.x;a[o+1]=d.y;a[o+2]=d.z;a[o+3]=s;b[o]=q[0];b[o+1]=q[1];b[o+2]=q[2];b[o+3]=q[3];c[o]=faceTile(id,FACE_X);c[o+1]=faceTile(id,FACE_Y);c[o+2]=d.u;c[o+3]=d.uS??.22;g[o]=t[0];g[o+1]=t[1];g[o+2]=t[2];g[o+3]=d.hot?Math.max(0,d.l-3)*.16:0;}
 d.px=d.x;d.py=d.y;d.pz=d.z;}
const eq=(e)=>{const q=_q.setFromEuler(_e.set(e[0],e[1],e[2]));return[q.x,q.y,q.z,q.w];},_e=new THREE.Euler();
/** 方塊碎裂：剛體小方塊 + 粉塵 */
/** 一顆小方塊碎塊：邊長約為原方塊的 1/16～1/7 */
function chip(x,y,z,vx,vy,vz,id,t,s,l){if(debris.length>=debCap())return null;s*=cfg.chipSize;const d={x,y,z,vx,vy,vz,r:[rs()*.5,rs()*3,rs()*.5],w:[rs()*12,rs()*12,rs()*12],s,id,u:.05+Math.random()*.9,uS:s/B,t,l};debris.push(d);return d;}
/** 把方塊拆成 8×8×8 的格子，抽出 n 格往外飛散（from 為受力點） */
function shatter(x,y,z,id,n,out=4,up=5,life=3,from){const X=x*B,Y=y*B,Z=z*B,t=tintOf(id,X,Z),q=B/8,r=[],M=physOf(id),fx=from?from.x:X+B/2,fy=from?from.y:Y+B/2,fz=from?from.z:Z+B/2;n=Math.min(n,512);
 /* 四周哪幾面是實心的：碎塊不會往那裡噴 */const S=[1,-1].map(a=>[T_OPAQUE[getWorldBlock(x+a,y,z)],T_OPAQUE[getWorldBlock(x,y+a,z)],T_OPAQUE[getWorldBlock(x,y,z+a)]]),wall=(v,a)=>S[v>0?0:1][a]?-v*.3:v;
 let c=Math.random()*512|0;for(let i=0;i<n;i++){c=c+197&511;/* 197 與 512 互質，取到的格子不重複 */const a=(c&7)*q+q/2,b=(c>>3&7)*q+q/2,e=(c>>6)*q+q/2,dx=X+a-fx,dy=Y+b-fy,dz=Z+e-fz,l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1,k=out*M.pw*(.35+Math.random()*.9)*(from?1:Math.min(1.25,.45+l*.4));
  const d=chip(X+a,Y+b,Z+e,wall(dx/l*k+rs()*1.6,0),wall(dy/l*k*.6+up*M.pw*Math.random(),1),wall(dz/l*k+rs()*1.6,2),id,t,.15+Math.pow(Math.random(),1.6)*.27,life*(.6+Math.random()*.8));if(!d)break;const w=k*M.spin*1.4;d.w=[rs()*w,rs()*w,rs()*w];d.r=[0,0,0];r.push(d);}return r;}
/** 方塊碎裂：小方塊 + 粉塵 */
function burstBlock(x,y,z,id,n=14,pow=1,N){/* N：受力面的法線，碎塊往這一面噴出 */
 const X=(x+.5)*B,Y=(y+.5)*B,Z=(z+.5)*B;shatter(x,y,z,id,Math.round(n*3.4*cfg.debris),(N?7.5:5.5)*pow,(N?4.5:8)*pow,3.4,N&&{x:X-N[0]*B*.5,y:Y-N[1]*B*.5,z:Z-N[2]*B*.5});
 burstAt(X,Y,Z,STYLE[id]==='metal'||STYLE[id]==='gem'?P_SPARK:id===BLOCK.SNOW||id===BLOCK.ICE?P_SNOW:P_DUST,8,3,1.5);
}
const solidPt=pointSolid;
function stepCubes(dt){cubeN=0;resetModels();stepDebris(dt);if(putWarm){const d=camF();putCube(camera.position.x+d.x*7,camera.position.y+d.y*7,camera.position.z+d.z*7,.4,[0,0,0,1],WARM_ID,0,1,[1,1,1]);}}
function stepParticles(dt,now){
 if(!flipReady){drawQuad(flipBake,flipRT);flipReady=true;for(const r of partRT){renderer.setRenderTarget(r);renderer.setClearColor(0,0);renderer.clear(true,false,false);}}
 let a=partRT[partIdx],b=partRT[1-partIdx];partSim.uniforms.uP.value=a.texture[0];partSim.uniforms.uV.value=a.texture[1];partSim.uniforms.uDt.value=dt;drawQuad(partSim,b);
 if(spN){for(const k of ['position','aP','aV'])spGeo.attributes[k].needsUpdate=true;spGeo.setDrawRange(0,spN);renderer.setRenderTarget(b);renderer.render(spScene,quadCam);spN=0;}
 partIdx=1-partIdx;partMat.uniforms.uP.value=b.texture[0];partMat.uniforms.uV.value=b.texture[1];partMat.uniforms.uLod.value=Math.min(1,cfg.particles+.2);
 for(const g of [cPos,cRot,cMat,cTint,cVel])g.needsUpdate=true;cubeGeo.instanceCount=cubeN;
 /* 流星：晴朗夜空 */
 if(meteorT<0){meteorNext-=dt;if(meteorNext<0&&U.uDay.value<.3){meteorT=0;meteorNext=9+Math.random()*26;const an=Math.random()*6.28;ribMat.uniforms.uMeteor.value.set(Math.cos(an)*420,300+Math.random()*120,Math.sin(an)*420,1);ribMat.uniforms.uMeteorD.value.set(rs(),-.35,rs()).normalize();}}
 else{meteorT+=dt;const m=ribMat.uniforms.uMeteor.value;m.addScaledVector(ribMat.uniforms.uMeteorD.value,dt*330);m.w=meteorT<0?0:Math.max(0,Math.sin(Math.min(1,meteorT/1.1)*Math.PI))*(1-smooth(U.uCloud.value,.5,.8));if(meteorT>1.1){meteorT=-1;m.w=0;}}
 ribMat.uniforms.uRib.value=cfg.particles>.5?smooth(U.uGust.value,.7,1.5)*(U.uSub.value?0:1):0;
}
/** 由附近的火焰、熔岩、樹木持續發射粒子 */
let emAcc=0;
/** 落櫻與落葉：從附近樹冠的底面落下。粒子池大小固定（環狀覆寫），每秒生成量有上限 */
let leafAcc=0;const LEAF_RATE=240;
function fallLeaves(k,t,p){
 let near=0;for(const c of chunks.values()){const L=c.leaves;if(!L?.length){c.leafN=0;continue;}const d=Math.hypot(c.group.position.x+32-p.x,c.group.position.z+32-p.z);c.leafN=d>120?0:L.length/4*3/(1+d*d/900);near+=c.leafN;}
 if(!near)return;const gust=.55+.75*clamp01(U.uGust.value-.5)+.35*Math.max(0,Math.sin(t*.21)+Math.sin(t*.13+2)-.9);
 leafAcc+=Math.min(LEAF_RATE,near*5)*gust*cfg.particles*k;
 for(let g=0;leafAcc>=1&&g<24;g++){leafAcc--;let r=Math.random()*near;for(const c of chunks.values()){if(!c.leafN)continue;r-=c.leafN;if(r>0)continue;const L=c.leaves,i=(Math.random()*(L.length>>2)|0)*4,f=FALL_LEAF[L[i+3]];if(f&&Math.random()<f[1])emit((L[i]+Math.random())*B,L[i+1]*B-.25,(L[i+2]+Math.random())*B,rs()*.8,-.6,rs()*.8,f[0]);break;}}
}
function ambientEmit(dt,t){
 emAcc+=dt;if(emAcc<.05)return;const k=emAcc;emAcc=0;const p=camera.position,heat=[];for(const c of chunks.values()){if(!c.emitters.length||Math.hypot(c.group.position.x+32-p.x,c.group.position.z+32-p.z)>(c.vent?300:130))continue;for(let ei=0;ei<c.emitters.length;ei+=4){const x=c.emitters[ei],y=c.emitters[ei+1],z=c.emitters[ei+2],kind=c.emitters[ei+3],X=(x+.5)*B,Y=y*B,Z=(z+.5)*B,d=Math.hypot(X-p.x,Y-p.y,Z-p.z);if(d>(kind===6?260:95))continue;const q=cfg.particles*(d>50?.4:1);
  if(kind===0){if(Math.random()<14*k*q)emit(X+rs()*.7,Y+1.4,Z+rs()*.7,rs()*.4,2,rs()*.4,P_FIRE);if(Math.random()<5*k*q)emit(X+rs()*.5,Y+3.6,Z+rs()*.5,rs()*.3,1.4,rs()*.3,P_SMOKE);if(Math.random()<7*k*q)emit(X+rs()*.6,Y+2,Z+rs()*.6,rs()*1.6,3.4,rs()*1.6,P_EMBER);if(d<60)heat.push([X,Y+3,Z,1.5,d]);}
  else if(kind===1){if(Math.random()<3*k*q)emit(X,Y+3.4,Z,rs()*.2,1.1,rs()*.2,P_EMBER,.5);if(Math.random()<1.4*k*q)emit(X,Y+3.6,Z,0,.9,0,P_SMOKE,.35);}
  else if(kind===2){if(Math.random()<4*k*q)emit(X+rs()*.2,Y+3.3,Z+rs()*.2,rs()*.4,1,rs()*.4,P_MAGIC);}
  else if(kind===3){if(Math.random()<1.6*k*q)emit(X+rs()*1.8,Y+4,Z+rs()*1.8,rs()*2,6,rs()*2,P_EMBER);if(Math.random()<.4*k*q)emit(X,Y+4.4,Z,0,1.4,0,P_SMOKE);if(d<55)heat.push([X,Y+4.5,Z,2,d]);}
  else if(kind===5){if(Math.random()<2.4*k*q)emit(X+rs()*1.6,Y+B,Z+rs()*1.6,rs()*.3,1.6,rs()*.3,P_STEAM,.8);}else if(kind===6){if(Math.random()<7*k*cfg.particles)emit(X+rs()*9,Y+5,Z+rs()*9,rs()*1.2,7+Math.random()*5,rs()*1.2,P_SMOKE,3.2);if(Math.random()<4*k*cfg.particles)emit(X+rs()*7,Y+4,Z+rs()*7,rs()*3,11,rs()*3,P_EMBER);}
  else if(kind===4&&Math.random()<.5*k*q)emit(X+rs(),Y+1.6,Z+rs(),0,.5,0,P_MAGIC);}}
 heat.sort((a,b)=>a[4]-b[4]);const n=Math.min(24,heat.length);for(let i=0;i<n;i++)heatPos.array.set(heat[i].slice(0,4),i*4);heatPos.needsUpdate=true;heatGeo.instanceCount=n;
 fallLeaves(k,t,p);
}
