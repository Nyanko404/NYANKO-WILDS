/* ───── 全域 uniform（所有材質共用同一組參考） ───── */
const u=v=>({value:v}),V2=(a=0,b=0)=>new THREE.Vector2(a,b),V3=(a=0,b=0,c=0)=>new THREE.Vector3(a,b,c),V4=(a=0,b=0,c=0,d=0)=>new THREE.Vector4(a,b,c,d);
const MAX_LIGHTS=32;
const U={uTime:u(0),uFrame:u(0),uRes:u(V2(1,1)),uIVP:u(new THREE.Matrix4()),uVPR:u(new THREE.Matrix4()),uPVP:u(new THREE.Matrix4()),uView:u(new THREE.Matrix4()),uProj:u(new THREE.Matrix4()),uIProj:u(new THREE.Matrix4()),
 uMipK:u(1),uEye:u(V3()),uPrevEye:u(V3()),uSunDir:u(V3(0,1,0)),uTrueSun:u(V3(0,1,0)),uSunE:u(new THREE.Color(3,3,3)),uDay:u(1),uJitter:u(V2()),uNF:u(V2(.1,900)),
 uCas:u([0,1,2,3].map(()=>new THREE.Matrix4())),uCasTexel:u(V4()),uCasSize:u(V4(1,1,1,1)),uCasRange:u(400),uShadowMap:u(null),uShadowOn:u(1),
 uVox:u(voxTex),uIrr:u(null),uIrrOn:u(0),uLpv:u(null),uLpvO:u(V3()),uLpvS:u(V3(1,1,1)),uLpvReady:u(0),uVx:u(null),
 uSkyMap:u(null),uNoise3:u(null),uAtlasC:u(null),uAtlasN:u(null),uAtlasS:u(null),uAtlasE:u(null),uTileTexel:u(1/256),uTexLod:u(0),uNrmK:u(1.5),uPomK:u(.1),uPom:u(16),uPixelStyle:u(0),
 uLPos:u(Array.from({length:MAX_LIGHTS},()=>V4())),uLCol:u(Array.from({length:MAX_LIGHTS},()=>V4())),uLCount:u(0),
 uWet:u(0),uWind:u(V2(1,.4)),uGust:u(1),uCloud:u(.45),uCloudOn:u(1),uTintHere:u(V3(1,1,1)),uSub:u(0),uSubY:u(0),uSea:u((SEA+.9)*B),uSnowing:u(0),
 uTopY:u(MAX_Y),uGlA:u(V3(1,1,1)),uGlB:u(V3()),uGlT:u([...Array(16)].map(()=>new THREE.Vector4(1,1,1,0))),uCave:u(0),uHallR:u(0),uUnder:u(new THREE.Vector3()),uFogD:u(1),uFogMode:u(2),uBiomeFog:u(1),uAsh:u(0),uMist:u(0),uFlash:u(0),uRefl:u(null),uWF:u(new THREE.Vector2(200,300)),uReflM:u(new THREE.Matrix4()),uReflY:u(-999),uReflOn:u(0),uProbe:u(null),uProbeOn:u(0),uForward:u(0),uClipY:u(-9999),uFrox:u(null),uFroxOn:u(0),uRtrOn:u(0),uPlayer:u(V3()),
 uBvh:u(null),uCrowd:u(null),uTlas:u(null),uEntLo:u(V3()),uEntHi:u(V3()),uEntN:u(0),uRip:u(null),uRipO:u(V3(0,0,1)),uRipY:u(-9999),uWetK:u(1),uPudK:u(1),uObjWet:u(0),uHandWet:u(0),uSnowC:u(0),uDust:u(0),uRainbow:u(0),uRainK:u(0),uMirror:u(1),uGlassR:u(1),uPudR:u(1),uPWave:u(1),uStain:u(1),uMudO:u(V2()),uPFlow:u(1),uSoak:u(Array.from({length:12},()=>V4())),uSoakN:u(0),
 uSpot:u(V4()),uSpotD:u(V3(0,0,-1)),uSpotC:u(V3()),uSpotK:u(V4(.885,.955,.965,.995)),uSpotM:u(V2(0,1e3)),uTyn:u(1),uVolSh:u(1),uGiK:u(1),uBleed:u(.9)};

const COMMON=`/* 直接看位元判斷 NaN／Inf：Windows 的 HLSL 編譯器會把 isnan() 當成多餘而刪掉 */
#define EB(x) (floatBitsToUint(x)&0x7fffffffu)
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;precision highp sampler2DArray;
#define PI 3.14159265359
bool nanV(vec3 v){return any(greaterThan(EB(v),uvec3(0x7f800000u)));}
bool nanV(vec4 v){return any(greaterThan(EB(v),uvec4(0x7f800000u)));}
bool badV(vec4 v){return any(greaterThanEqual(EB(v),uvec4(0x7f800000u)));}
bool badV(float v){return EB(v)>=0x7f800000u;}
#define sat(x) clamp(x,0.,1.)
const float BS=4.;
uniform float uTime,uDay,uWet,uGust,uCloud,uCloudOn,uSub,uSubY,uSea,uFogD,uBiomeFog,uAsh,uMist,uFlash,uSnowing,uDust,uRainbow,uRainK,uMirror,uGlassR,uPudR,uPWave,uPFlow,uStain;uniform int uFrame;
uniform vec2 uRes,uJitter,uNF,uWind;uniform mat4 uIVP,uVPR,uPVP,uView,uProj,uIProj;uniform float uMipK;uniform vec3 uEye,uPrevEye,uSunDir,uTrueSun,uSunE;
float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
float linZ(float d){return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));}
float ign(vec2 p,int k){return fract(52.9829189*fract(dot(p+5.588238*float((uFrame*TEMPORAL+k*7)%64),vec2(.06711056,.00583715))));}
uint hashu(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
uint rngState;
void seedRng(vec2 p,int s){rngState=hashu(uint(p.x)+hashu(uint(p.y)+hashu(uint(uFrame*TEMPORAL)*31u+uint(s))));}
float rnd(){rngState=rngState*747796405u+2891336453u;uint w=((rngState>>((rngState>>28)+4u))^rngState)*277803737u;return float((w>>22)^w)/4294967296.;}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hash13(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+1.),f.x),f.y);}
float fbm2(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vnoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);}
vec3 octD(vec2 e){vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));float t=max(-n.z,0.);n.xy+=vec2(n.x>=0.?-t:t,n.y>=0.?-t:t);return normalize(n);}
mat3 basis(vec3 n){float s=n.z>=0.?1.:-1.,a=-1./(s+n.z),b=n.x*n.y*a;return mat3(vec3(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3(b,s+n.y*n.y*a,-n.y),n);}
vec3 cosDir(vec3 n,vec2 r){float a=6.2831853*r.x,s=sqrt(r.y);return normalize(basis(n)*vec3(cos(a)*s,sin(a)*s,sqrt(max(0.,1.-r.y))));}
/* 由深度還原「相對於相機」的世界座標，避免遠離原點時的浮點誤差 */
vec3 relPos(vec2 uv,float d){vec4 p=uIVP*vec4(uv*2.-1.,d*2.-1.,1.);return p.xyz/p.w;}
vec3 project(vec3 rel){vec4 c=uVPR*vec4(rel,1.);return vec3(c.xy/c.w*.5+.5,c.w);}
float hgPhase(float c,float g){float k=1.-g*g;return k/(12.566371*pow(max(1.+g*g-2.*g*c,1e-4),1.5));}
float waveH(vec2 p,float t){return sin(dot(p,vec2(.21,.11))-t*1.15)*.16+sin(dot(p,vec2(-.13,.33))-t*1.5)*.1+sin(dot(p,vec2(.47,-.29))+t*1.9)*.055;}
vec2 waveSlope(vec2 p,float t){
 vec2 s=vec2(.21,.11)*cos(dot(p,vec2(.21,.11))-t*1.15)*.16+vec2(-.13,.33)*cos(dot(p,vec2(-.13,.33))-t*1.5)*.1+vec2(.47,-.29)*cos(dot(p,vec2(.47,-.29))+t*1.9)*.055;
 float a=.05,f=.9;vec2 q=p;for(int i=0;i<5;i++){vec2 d=vec2(cos(float(i)*2.4+.4),sin(float(i)*2.4+.4));float ph=dot(q,d)*f+t*(1.1+float(i)*.45)+sin(dot(q,d.yx)*f*.63);s+=d*cos(ph)*a*f;q+=d.yx*sin(ph)*.12;f*=1.72;a*=.52;}
 return s;}
uniform sampler2D uRip;uniform vec3 uRipO;uniform float uRipY;
/** 淺水方程水面：回傳 (dh/dx, dh/dz, 泡沫, 曲率) */
vec4 ripAt(vec3 w){if(abs(w.y-uRipY)>1.6)return vec4(0);vec2 q=(w.xz-uRipO.xy)/uRipO.z;vec2 e=min(q,1.-q);if(min(e.x,e.y)<.004)return vec4(0);vec2 t=1./vec2(textureSize(uRip,0));vec4 c=textureLod(uRip,q,0.);float a=textureLod(uRip,q+vec2(t.x,0),0.).r,b=textureLod(uRip,q-vec2(t.x,0),0.).r,d=textureLod(uRip,q+vec2(0,t.y),0.).r,f=textureLod(uRip,q-vec2(0,t.y),0.).r;float k=smoothstep(.004,.06,min(e.x,e.y)),dx=uRipO.z*t.x;return vec4((a-b)/(2.*dx),(d-f)/(2.*dx),c.a,a+b+d+f-4.*c.r)*k;}
float caustic(vec2 p,float t){float c=0.;vec2 q=p*.42;for(int i=0;i<3;i++){float k=float(i)*1.7+t*(.8+.2*float(i));q+=vec2(cos(k-q.x)+sin(k+q.y),sin(k-q.y)+cos(k+q.x))*.35;c+=1./length(vec2(p.x*.42/(sin(q.x+k)/.16),p.y*.42/(cos(q.y+k)/.16)));}c=1.17-pow(max(c,.0001)/3.*6.,1.4);return pow(abs(c),7.);}
`;
/* ───── 光追擴充：彩色玻璃透光、焦散、次表面散射 ───── */
const RAY_LIB=`uniform vec3 uGlA,uGlB;uniform vec4 uGlT[16];
/** 陽光照到 w 之前穿過的彩色玻璃。只在玻璃所在的範圍內逐格走訪，附近沒有彩色玻璃時立刻結束。
    hp、hn、hs：最靠近的那片玻璃的命中點、法線與編號，用來投影花紋 */
vec3 sunGlass(vec3 w,out vec3 hp,out vec3 hn,out int hs){hp=vec3(0);hn=vec3(0,1,0);hs=0;vec3 c=vec3(1);if(uGlB.x<=uGlA.x)return c;vec3 o=w/BS,d=uSunDir;d=vec3(abs(d.x)<1e-4?1e-4:d.x,abs(d.y)<1e-4?1e-4:d.y,abs(d.z)<1e-4?1e-4:d.z);
 vec3 inv=1./d,t0=(uGlA-o)*inv,t1=(uGlB-o)*inv,mn=min(t0,t1),mx=max(t0,t1);float a=max(max(mn.x,mn.y),max(mn.z,0.)),b=min(mx.x,min(mx.y,mx.z));if(b<=a||a>40.)return c;
 a+=.002;vec3 p=o+d*a,st=sign(d),dl=abs(inv);ivec3 q=ivec3(floor(p)),is=ivec3(st);vec3 tm=(vec3(q)+step(0.,d)-o)*inv,n=mn.x>mn.y&&mn.x>mn.z?vec3(-st.x,0,0):mn.y>mn.z?vec3(0,-st.y,0):vec3(0,0,-st.z);float t=a;
 for(int i=0;i<44;i++){vec4 v=voxAt(q);if(v.a<.5/255.)break;int g=int(v.r*255.+.5);if(g>0&&g<16){if(hs==0){hs=g;hp=o+d*t;hn=n;}c*=uGlT[g].rgb;if(max(c.r,max(c.g,c.b))<.02)break;}
  if(tm.x<=tm.y&&tm.x<=tm.z){t=tm.x;tm.x+=dl.x;q.x+=is.x;n=vec3(-st.x,0,0);}else if(tm.y<=tm.z){t=tm.y;tm.y+=dl.y;q.y+=is.y;n=vec3(0,-st.y,0);}else{t=tm.z;tm.z+=dl.z;q.z+=is.z;n=vec3(0,0,-st.z);}
  if(t>b)break;}
 return c;}
vec3 sunGlass(vec3 w){vec3 a,b;int s;return sunGlass(w,a,b,s);}
/** 水面把平行光聚成的亮紋：q 是光線穿過（或被反射）的水面位置，h 是到受光面的垂直距離；亮度等於光束截面積縮小的倍數 */
vec2 cauSlope(vec2 p,float t){vec2 s=vec2(0);float a=.05,f=.9;vec2 q=p;for(int i=0;i<3;i++){vec2 d=vec2(cos(float(i)*2.4+.4),sin(float(i)*2.4+.4)),d2=vec2(-d.y,d.x)*.94+d*.34;float g=t*(1.1+float(i)*.45),ph=dot(q,d)*f+g+sin(dot(q,d.yx)*f*.63),p2=dot(q,d2)*f*1.13-g*.8+1.7;s+=(d*cos(ph)+d2*cos(p2)*.8)*a*f;q+=d.yx*sin(ph)*.12;f*=1.55;a*=.56;}return s;}
vec2 cauMap(vec2 q,vec3 L,float h,bool up){vec2 s=cauSlope(q,uTime)*1.7+ripAt(vec3(q.x,uRipY,q.y)).xy;vec3 n=normalize(vec3(-s.x,1.,-s.y)),D=up?reflect(-L,n):refract(-L,n,.75);return q+D.xz/max(abs(D.y),.15)*h;}
float cauRay(vec2 p,vec3 L,float h,bool up,out vec2 q){vec3 D=up?vec3(-L.x,L.y,-L.z):refract(-L,vec3(0,1,0),.75);q=p-D.xz/max(abs(D.y),.15)*h;float e=.34+h*.010;vec2 a=cauMap(q,L,h,up);q+=p-a;a=cauMap(q,L,h,up);vec2 u=(cauMap(q+vec2(e,0),L,h,up)-a)/e,v=(cauMap(q+vec2(0,e),L,h,up)-a)/e;return min(1./max(abs(u.x*v.y-u.y*v.x),.14),6.);}
/** 光穿過樹葉、雪、冰的厚度：沿著陽光方向累計走過的長度，碰到不透光的方塊就是 0 */
float sssRay(vec3 w,vec3 gn,vec3 L,int kind){vec3 o=(w-gn*.10)/BS,d=vec3(abs(L.x)<1e-4?1e-4:L.x,abs(L.y)<1e-4?1e-4:L.y,abs(L.z)<1e-4?1e-4:L.z),inv=1./d,dl=abs(inv);ivec3 q=ivec3(floor(o)),is=ivec3(sign(d));vec3 tm=(vec3(q)+step(0.,d)-o)*inv;float r0=voxAt(q).r,t=0.,l=0.;
 for(int i=0;i<12;i++){vec4 v=voxAt(q);float n=min(tm.x,min(tm.y,tm.z));if(v.a<.5/255.){if(abs(v.b*255.-2.)<.5)l+=(n-t)*.62;else if(kind==2&&abs(v.r-r0)<.5/255.)l+=(n-t)*1.25;else return 0.;if(l>4.)return 0.;}
  t=n;if(tm.x<=tm.y&&tm.x<=tm.z){tm.x+=dl.x;q.x+=is.x;}else if(tm.y<=tm.z){tm.y+=dl.y;q.y+=is.y;}else{tm.z+=dl.z;q.z+=is.z;}}
 return l<.05?0./* 草葉與花：沒有穿過任何方塊，原本的透光項就夠了 */:exp(-l*(kind==1?1.15:.85));}
`;
/* 近似的可磨損焦散改用脊狀雜訊，穩定且不會閃爍 */
const CAUSTIC=`float caustics(vec2 p){float t=uTime;float a=vnoise(p*.55+vec2(t*.35,t*.2)),b=vnoise(p*.55*mat2(.8,.6,-.6,.8)-vec2(t*.3,-t*.24)+7.);float r=1.-abs(a+b-1.)*2.2;float c=vnoise(p*1.2-t*.4),d=vnoise(p*1.2+t*.35+3.);float s=1.-abs(c+d-1.)*2.4;return pow(sat(r),6.)*2.6+pow(sat(s),5.)*.8;}`;
/* ───── 濕潤：雨淋與潑濺共用。多孔材質變深、表面變亮、凹處先積水、垂直面有水痕與水珠 ───── */
const WET_LIB=`uniform float uWetK,uPudK,uObjWet,uHandWet,uSnowC;uniform vec4 uSoak[12];uniform int uSoakN;
float soakAt(vec3 w){float s=0.;for(int i=0;i<uSoakN;i++){float R=floor(uSoak[i].w),a=fract(uSoak[i].w)/.98;float l=length(w-uSoak[i].xyz)/R;if(l<1.2)s=max(s,a*smoothstep(1.,.62,l+(vnoise(w.xz*1.6+w.y*1.3)-.5)*.35));}return s;}
vec2 dropRing(vec2 g){vec2 s=vec2(0);for(int i=0;i<2;i++){vec2 c=floor(g),f=fract(g)-.5;float h=hash12(c+float(i)*17.),t=fract(uTime*1.25+h);f+=(vec2(hash12(c+5.),hash12(c+9.))-.5)*.4;float r=length(f);s+=f/max(r,.02)*sin((r-t*.42)*46.)*smoothstep(.07,0.,abs(r-t*.42))*(1.-t);g=g*1.37+3.7;}return s;}
/* 水膜高度：往下流的水痕＋停留的水珠 */
float wetH(vec2 q,float wet){float x=q.x*3.2+vnoise(vec2(q.x*2.,q.y*.6))*.7;float c=floor(x),h=hash12(vec2(c,3.)),f=abs(fract(x)-.5);float run=smoothstep(.13,.02,f)*smoothstep(.45,.75,vnoise(vec2(c*7.3,q.y*.55+uTime*(.5+h*1.3))))*step(1.-wet*.75,h+.12);
 vec2 g=q*7.;vec2 b=floor(g),o=vec2(hash12(b+2.),hash12(b+8.))*.6+.2;float r=hash12(b+13.);float bd=sqrt(max(0.,1.-pow(length(fract(g)-o)/(.10+.17*r),2.)))*step(1.-wet*.7,r);return max(run,bd*.8);}
float gTurb=.22,gPud=0.;vec3 gSilt=vec3(.17,.105,.058);uniform vec2 uMudO;
/* 泥漬：a 為 0～1 的程度，乾掉的泥較亮、濕泥較深 */
void mudOn(vec2 q,float a,float wet,inout vec3 alb,inout float ro,inout float me){if(a<.01)return;float n=vnoise(q*5.)*.6+vnoise(q*15.)*.4;a=sat(a*(.55+.8*n));alb=mix(alb,vec3(.20,.125,.07)*(.65+.6*n)*mix(1.,.55,wet),a*.92);ro=mix(ro,mix(.95,.45,wet),a);me*=1.-a;}
/* 角色與生物：由腳底往上沾泥 */
void mudBody(vec3 w,float wet,inout vec3 alb,inout float ro,inout float me){if(uMudO.x<.02)return;float h=w.y-uMudO.y,n=vnoise(w.xz*3.+h*2.3)*.7+vnoise(w.zy*7.)*.5;float a=smoothstep(uMudO.x*3.4+.1,0.,h+n*1.1-.3)+step(.80-uMudO.x*.10,vnoise(vec2(w.x+w.z,h)*6.5))*smoothstep(uMudO.x*5.,.4,h)*.8;mudOn(w.xy*2.+w.zz,sat(a)*sat(uMudO.x*2.5)*sat(uStain),wet,alb,ro,me);}
/* 積水：雙相位流動貼圖，水波沿流場前進又不會無限拉伸 */
float pudN(vec2 x){return vnoise(x*.85)*.60+vnoise(x*2.1+11.)*.29+vnoise(x*4.6+5.)*.11;}
vec3 pudFlow(vec2 x){vec2 f=((vec2(vnoise(x*.085+3.),vnoise(x*.085+17.))-.5)*2.4+uWind*.55)*uPFlow;float a=fract(uTime*.30),b=fract(a+.5),k=abs(a*2.-1.);const float e=.10;vec2 A=x-f*a*3.2,C=x-f*b*3.2+4.7;
 float h0=pudN(A),h1=pudN(C);vec2 g=mix(vec2(pudN(A+vec2(e,0))-h0,pudN(A+vec2(0,e))-h0),vec2(pudN(C+vec2(e,0))-h1,pudN(C+vec2(0,e))-h1),k)/e;return vec3(g*(1.+k*(1.-k)*1.2),mix(h0,h1,k));}
void wetSurf(vec2 q,vec3 w,vec3 N,float wet,float dep,float pool,float metal,inout vec3 alb,inout float ro,inout vec3 n,inout float mi){
 wet=sat(wet*uWetK);if(wet<.01)return;float up=sat(N.y),por=(1.-metal)*sat(ro*1.4);
 float lvl=pool*wet*uPudK*smoothstep(.40,.60,fbm2(w.xz*.11+3.)+wet*.10),pud=pool*up*smoothstep(-.08,.10,dep-1.+lvl*1.2);
 float l=luma(alb);alb=mix(alb,max(vec3(0),mix(vec3(l),alb,1.22))*.58,por*wet*(.55+.45*up));ro=mix(ro,max(.07,ro*.38),wet*(.55+.35*up));
 if(up<.6&&length(q)>0.){vec3 T=normalize(cross(vec3(0,1,0),N)+vec3(1e-4,0,0)),Bt=cross(N,T);const float e=.022;float h=wetH(q,wet),hx=wetH(q+vec2(e,0),wet),hy=wetH(q+vec2(0,e),wet);n=normalize(n-(T*(hx-h)+Bt*(hy-h))*1.5*wet);ro=mix(ro,.05,sat(h*1.5)*wet);alb*=1.-.18*sat(h)*por;}
 if(pud>.001){vec2 r=(uRainK>.02?dropRing(w.xz*1.15)*uRainK*.42:vec2(0));vec3 fw=pudFlow(w.xz);vec4 rp=ripAt(w);r+=(fw.xy*(.095+.035*uGust)+rp.xy*1.1)*uPWave;float tb=sat(gTurb*(.30+1.1*fw.z))*sat(uStain);float rg=pow(1.-abs(fw.z*2.-1.),7.);alb*=mix(1.,.86+.16*smoothstep(.3,.7,fw.z)+rg*.42,pud*sat(uPWave));alb=mix(alb,gSilt*(.45+.9*fw.z)*1.15,tb*pud);gPud=pud;n=normalize(mix(n,normalize(N+vec3(-r.x,0,-r.y)),pud));ro=mix(ro,.04,pud);alb*=mix(1.,.45,pud);mi=mix(mi,1.,pud);}
}
`;
const SHADOW_LIB=`
uniform sampler2D uShadowMap;uniform mat4 uCas[4];uniform vec4 uCasTexel,uCasSize;uniform float uCasRange,uShadowOn;
int cascadeOf(vec3 w,float margin,out vec3 c){for(int i=0;i<4;i++){c=(uCas[i]*vec4(w,1.)).xyz;vec2 e=min(c.xy,1.-c.xy);if(min(e.x,e.y)>margin&&c.z>0.&&c.z<1.)return i;}return -1;}
float smRaw(int i,vec2 uv){return textureLod(uShadowMap,(clamp(uv,.0008,.9992)+vec2(i&1,i>>1))*.5,0.).r;}
/** 單次取樣：體積光、粒子與前向通道使用 */
float shadowHard(vec3 w){if(uShadowOn<.5)return 1.;vec3 c;int i=cascadeOf(w,.004,c);if(i<0)return 1.;return step(c.z-.0009,smRaw(i,c.xy));}
float cloudShadow(vec3 w);
`;
const CLOUD_LIB=`
uniform highp sampler3D uNoise3;
vec4 nz3(vec3 p){return textureLod(uNoise3,p,0.);}
const float CL0=330.,CL1=470.;
float cloudCover(vec2 p){float n=nz3(vec3(p*.00072+uTime*.00022*uWind,.37)).r*.55+nz3(vec3(p*.0024+uTime*.0005*uWind,.71)).r*.45;return sat((n-1.+uCloud*1.05)/max(uCloud*.52,.05));}
float cloudDensity(vec3 p,bool hi){float h=(p.y-CL0)/(CL1-CL0);if(h<0.||h>1.)return 0.;float cv=cloudCover(p.xz);if(cv<=0.)return 0.;
 float prof=smoothstep(0.,.12,h)*smoothstep(1.,.35+cv*.3,h);vec3 q=p*vec3(.0062,.0085,.0062)+vec3(uTime*.004*uWind.x,0.,uTime*.004*uWind.y);
 float b=nz3(q).r;float d=sat((b*.75+.25)*prof*1.5-(1.-cv));if(hi&&d>0.){float e=nz3(q*4.3+vec3(0,uTime*.012,0)).g;d=sat(d-(1.-e)*.32*(1.-d));}return d*.075;}
float cloudShadow(vec3 w){if(uCloudOn<.5)return 1.;vec3 q=w+uSunDir*((CL0+45.)-w.y)/max(uSunDir.y,.12);return mix(1.,mix(.42,.22,smoothstep(.5,.75,uCloud)),smoothstep(.12,.62,cloudCover(q.xz)));}
`;
/* 體素光線追蹤：DDA + 距離場跳躍 */
const TRACE_LIB=`
uniform highp sampler3D uVox,uIrr;uniform sampler2DArray uAtlasC;uniform float uTexLod;uniform vec3 uTintHere;uniform float uIrrOn;
uniform vec4 uLPos[${MAX_LIGHTS}],uLCol[${MAX_LIGHTS}];uniform int uLCount;
struct Hit{float t;vec3 n;ivec3 c;vec4 v;};
uniform int uTopY;
ivec3 vtc(ivec3 c){return ivec3(c.x&255,c.z&255,c.y-(${MIN_Y}));}
vec4 voxAt(ivec3 c){int y=c.y-(${MIN_Y});if(y<0)return vec4(3./255.,3./255.,1./255.,0.);if(y>=${VH})return vec4(0,0,0,float(min(8,y-${VH-1}))/255.);return texelFetch(uVox,ivec3(c.x&255,c.z&255,y),0);}
vec3 tileUV(float id,vec2 f){return vec3(f,id-1.);}
vec2 faceUV(vec3 n,vec3 f){return abs(n.y)>.5?vec2(f.x,n.y>0.?1.-f.z:f.z):abs(n.x)>.5?vec2(n.x>0.?f.z:1.-f.z,f.y):vec2(n.z>0.?1.-f.x:f.x,f.y);}
float hitTile(Hit h){float s=h.v.r*255.,t=h.v.g*255.;return floor((h.n.y>.5?t:s)+.5);}
/* 回傳是否命中；cut=true 時樹葉以貼圖透明度判斷穿透 */
bool trace(vec3 ro,vec3 rd,float tmax,int steps,bool cut,out Hit h){
 rd=vec3(abs(rd.x)<1e-5?1e-5:rd.x,abs(rd.y)<1e-5?1e-5:rd.y,abs(rd.z)<1e-5?1e-5:rd.z);
 vec3 inv=1./rd,pos=step(0.,rd);ivec3 cell=ivec3(floor(ro));float t=0.;vec3 n=-sign(rd)*vec3(0,1,0);
 for(int i=0;i<steps;i++){
  vec4 v=voxAt(cell);int d=int(v.a*255.+.5);
  if(d==0){
   h.t=t;h.n=n;h.c=cell;h.v=v;
   if(!cut||v.b<1.5/255.||v.b>2.5/255.||i==0&&t==0.)return t>0.||!cut;
   vec3 f=ro+rd*t-vec3(cell);float a=textureLod(uAtlasC,tileUV(hitTile(h),faceUV(n,sat(f))),uTexLod).a;
   if(a>.4)return true;d=1;
  }
  vec3 lo=vec3(cell-(d-1)),hi=vec3(cell+d),tt=(mix(lo,hi,pos)-ro)*inv;t=min(tt.x,min(tt.y,tt.z));
  if(t>tmax||(cell.y>uTopY&&rd.y>0.))return false;
  vec3 p=ro+rd*t;ivec3 q=clamp(ivec3(floor(p)),ivec3(lo),ivec3(hi)-1);
  if(tt.x<=tt.y&&tt.x<=tt.z){q.x=rd.x>0.?int(hi.x):int(lo.x)-1;n=vec3(-sign(rd.x),0.,0.);}
  else if(tt.y<=tt.z){q.y=rd.y>0.?int(hi.y):int(lo.y)-1;n=vec3(0.,-sign(rd.y),0.);}
  else{q.z=rd.z>0.?int(hi.z):int(lo.z)-1;n=vec3(0.,0.,-sign(rd.z));}
  cell=q;
 }
 return false;
}
bool occluded(vec3 ro,vec3 rd,float tmax,int steps){Hit h;return trace(ro,rd,tmax,steps,true,h);}
vec4 irrAt(ivec3 c){return c.y<(${MIN_Y})||c.y>=${MIN_Y+VH}?vec4(0):texelFetch(uIrr,vtc(c),0);}
/** 輻照度體積：八格手動三線性內插，略過實心格以避免漏光 */
vec4 irrSmooth(vec3 p){vec3 q=p-.5,b=floor(q),f=q-b;vec4 s=vec4(0);for(int i=0;i<8;i++){ivec3 o=ivec3(i&1,(i>>1)&1,i>>2);vec3 w=mix(1.-f,f,vec3(o));vec4 v=irrAt(ivec3(b)+o);s+=vec4(v.rgb,1.)*(w.x*w.y*w.z+.0005)*step(.5,v.a);}return s.w>0.?vec4(s.rgb/s.w,1.):vec4(0);}
vec3 sampleSky(vec3 d,float lod);
/* 種類 ≥4 是會染色的瓷磚；貼圖透明度＝染色遮罩 */uniform vec3 uVT[${VT_N}];
vec3 albedoOf(Hit h,vec3 p,float lod){float id=hitTile(h);vec4 q=textureLod(uAtlasC,tileUV(id,faceUV(h.n,sat(p-vec3(h.c)))),lod+uTexLod);vec3 a=q.rgb*q.rgb;if(id==1.||id==5.||id==25.)a*=uTintHere;int k=int(h.v.b*255.+.5)-4;if(k>=0)a*=mix(vec3(1),uVT[k],sat(q.a*2.-1.));return a;}
vec3 emissionOf(Hit h,vec3 alb,bool all){if(h.v.b<2.5/255.||h.v.b>3.5/255.)return vec3(0);float id=hitTile(h);if(id==78.)return vec3(5.2,1.25,.12)*(.6+alb.g*2.);if(id==79.)return alb*vec3(3.,1.2,.5);return all?alb*3.2:vec3(0);}
uniform vec4 uSpot;uniform vec3 uSpotD,uSpotC;uniform vec4 uSpotK;uniform vec2 uSpotM;/* x：光束移動量，用來淘汰霧裡的殘影；y：離燈頭多近開始變淡 */
/** 手電筒：回傳未遮蔽的照度與方向。uSpotK＝外圈與中心光斑的邊界（餘弦值） */
#define SPOT_N (40+int(max(0.,uSpot.w-150.)*.3))
vec3 spotI(vec3 w,out vec3 d,out float l){d=uSpot.xyz-w;l=length(d);d/=max(l,.001);if(uSpot.w<=0.||l>uSpot.w)return vec3(0);float c=dot(-d,uSpotD);if(c<=uSpotK.x)return vec3(0);float k=smoothstep(uSpotK.x,uSpotK.y,c)*.8+smoothstep(uSpotK.z,uSpotK.w,c)*1.1;return uSpotC*k*pow(sat(1.-pow(l/uSpot.w,4.)),2.)/(l*l*.35+3.);}
vec3 spotAt(vec3 w,vec3 n){vec3 d;float l;vec3 e=spotI(w,d,l);float c=dot(n,d);if(c<=0.||e.r+e.g+e.b<.0004)return vec3(0);return occluded((w+n*.03)/BS,d,max(0.,l/BS-.2),SPOT_N)?vec3(0):e*c;}
/** 重採樣重要性取樣（RIS）：依未遮蔽貢獻挑一盞燈，只追一條陰影光線 */
vec3 localAt(vec3 w,vec3 n,float r){vec3 S=spotAt(w,n);float sum=0.,pk=0.;int k=-1;vec3 pe=vec3(0),pd=vec3(0);float pl=0.;
 for(int i=0;i<uLCount;i++){vec3 d=uLPos[i].xyz-w;float l=length(d),R=uLPos[i].w;if(l>R)continue;d/=l;float c=dot(n,d);if(c<=0.)continue;vec3 e=uLCol[i].rgb*c*pow(sat(1.-pow(l/R,4.)),2.)/(l*l+1.);float q=luma(e);if(q<=1e-5)continue;sum+=q;if(r*sum<=q){k=i;pk=q;pe=e;pd=d;pl=l;r=r*sum/q;}else r=(r*sum-q)/max(sum-q,1e-6);}
 if(k<0||occluded((w+n*.02)/BS,pd,max(0.,pl/BS-.75),28))return S;return S+pe*(sum/pk);}
vec3 shadeHit(Hit h,vec3 p,float lod,bool all,float r){
 vec3 alb=albedoOf(h,p,lod),L=vec3(0);vec3 q=p+h.n*.002;float nl=dot(h.n,uSunDir);
 if(nl>0.&&luma(uSunE)>.001&&!occluded(q,uSunDir,90.,48))L+=uSunE*nl*cloudShadow(p*BS);
 vec4 ir=irrAt(h.c+ivec3(h.n));L+=ir.rgb;L+=localAt(p*BS,h.n,r);
 return alb*L+emissionOf(h,alb,all);}
`;
const SKY_SAMPLE=`
uniform sampler2D uSkyMap;
vec2 skyUV(vec3 d){float v=.5+.5*sign(d.y)*sqrt(abs(d.y));return vec2(atan(d.z,d.x)*.15915494+.5,clamp(v,.004,.996));}
vec3 sampleSky(vec3 d,float lod){return textureLod(uSkyMap,skyUV(d),lod).rgb;}
`;
/* ───── 大氣散射（瑞利 + 米氏 + 臭氧，單次散射） ───── */
const ATMOS=`
const vec3 bR=vec3(5.802e-3,13.558e-3,33.1e-3),bO=vec3(.650e-3,1.881e-3,.085e-3);const float bM=3.996e-3;
float raySphere(vec3 o,vec3 d,float r){float b=dot(o,d),c=dot(o,o)-r*r,q=b*b-c;return q<0.?-1.:-b+sqrt(q);}
vec3 dens(float h){return vec3(exp(-h/8.),exp(-h/1.2),max(0.,1.-abs(h-25.)/15.));}
vec3 atmosphere(vec3 rd,vec3 sd,float mie){
 vec3 ro=vec3(0,6360.4,0);float tb=-dot(ro,rd),dg=dot(ro,ro)-tb*tb;float tm=raySphere(ro,rd,6420.);if(rd.y<0.&&dg<6360.*6360.)tm=tb-sqrt(6360.*6360.-dg);
 float mu=dot(rd,sd),pr=.0596831*(1.+mu*mu),pm=mix(hgPhase(mu,.78),hgPhase(mu,.3),.35);vec3 od=vec3(0),sum=vec3(0);float pt=0.;
 for(int i=0;i<16;i++){float t=tm*pow((float(i)+.5)/16.,1.6),nt=tm*pow((float(i)+1.)/16.,1.6),dt=nt-pt;pt=nt;vec3 p=ro+rd*t;float h=length(p)-6360.;vec3 dn=dens(h)*dt;od+=dn*.5;
  float ts=raySphere(p,sd,6420.);vec3 ol=vec3(0);float b=dot(p,sd);float q=dot(p,p)-b*b;float vis=(b<0.&&q<6360.*6360.)?exp(-(6360.-sqrt(q))*.12):1.;
  for(int j=0;j<5;j++){vec3 s=p+sd*ts*(float(j)+.5)/5.;ol+=dens(max(0.,length(s)-6360.))*ts/5.;}
  vec3 tau=bR*(od.x+ol.x)+bM*mie*1.11*(od.y+ol.y)+bO*(od.z+ol.z);vec3 tr=exp(-tau);
  sum+=tr*vis*(bR*pr*dn.x+bM*mie*pm*dn.y+(bR*dn.x+bM*mie*dn.y)*.012);od+=dn*.5;}
 return sum;}
`;
/* ───── 霧密度場：指數高度霧 + 低地濕氣 + 流動雜訊（以程序密度取代 VDB 稀疏檔） ───── */
const FOG_LIB=`
const vec3 WATER_ABS=vec3(.046,.0165,.0125);
uniform float uFogMode;
/* 晴天空氣要通透：一般地區只留三成多的霧，沼澤、雨、起霧天才逐漸回到原本的濃度 */
float fogK(){return uFogD*uBiomeFog*mix(.34,1.,smoothstep(1.4,3.2,uBiomeFog));}
uniform vec3 uUnder;/* 地下世界各區的環境光 */uniform float uCave,uHallR;/* 地底看向遠方：只有抬頭往洞口看才有天光 */
float caveSky(vec3 rd){return 1.-uCave*(1.-smoothstep(.35,.9,rd.y));}
float fogBase(float y){float h=max(y-10.,0.);return fogK()*(1.-.9*uCave)*(.00010+.00026*exp(-h*.009)+.0010*exp(-h*.03));}
float fogI(float y0,float ry,float t,float k){float dy=ry*k,e=exp(-y0*k);return min(max(abs(dy)<1e-4?e*t:e*(1.-exp(clamp(-dy*t,-60.,60.)))/dy,0.),t);}
float fogDensity(vec3 p){float b=fogBase(p.y);float m=uMist*exp(-abs(p.y-14.)*.075)*.006;vec3 q=p*vec3(.011,.02,.011)+vec3(uTime*.012*uWind.x,uTime*.004,uTime*.012*uWind.y);float n=nz3(q).r,n2=nz3(q*2.7+.3).g;float k=smoothstep(.25,.8,n*.7+n2*.3);return b*(.55+.9*k)+m*uFogD*k*k*1.8;}
float fogTau(vec3 ro,vec3 rd,float t){float y0=max(ro.y-10.,0.);return fogK()*(1.-.9*uCave)*(.00010*t+.00026*fogI(y0,rd.y,t,.009)+.0010*fogI(y0,rd.y,t,.03));}
`;
const FROX_LIB=`
uniform sampler2D uFrox;uniform float uFroxOn;
const vec3 FD=vec3(160.,90.,64.);const float FZ=420.;
float froxZ(float d){return sqrt(sat(d/FZ));}
vec4 froxSample(vec2 uv,float d){float z=froxZ(d)*64.-.5;float a=clamp(floor(z),0.,63.),b=min(a+1.,63.),f=sat(z-a);uv=clamp(uv,.5/FD.xy,1.-.5/FD.xy);vec4 A=textureLod(uFrox,(vec2(mod(a,8.),floor(a/8.))+uv)/8.,0.),B=textureLod(uFrox,(vec2(mod(b,8.),floor(b/8.))+uv)/8.,0.);vec4 r=mix(A,B,f);return z<0.?mix(vec4(0,0,0,1),A,sat(z*2.+2.)):r;}
/** 透明物件共用的霧：有 froxel 時查表，否則用解析高度霧 */
vec3 applyFog(vec3 c,vec2 uv,vec3 rel){float d=length(rel);vec3 rd=rel/max(d,.001);
 if(uSub>1.5)return mix(vec3(2.4,.42,.03),c,exp(-d*1.6));if(uSub>.5){/* 水中：紅光先被吸收，散射光由體積霧提供（含一道道水中光束） */vec3 tr=exp(-WATER_ABS*d*1.15);if(uFroxOn>.5){vec4 f=froxSample(uv,d);return c*tr*f.a+f.rgb;}float dep=max(uSubY-uEye.y-rd.y*d*.5,0.);vec3 w=vec3(.020,.095,.118)*(.05+uDay)*exp(-WATER_ABS*dep*1.6);return c*tr+w*(1.-tr);}
 if(uFroxOn>.5){vec4 f=froxSample(uv,d);return c*f.a+f.rgb;}
 if(uFogMode<.5)return c;float tau=uFogMode<1.5?uFogD*uBiomeFog*d*.0012:fogTau(uEye,rd,d);return mix(sampleSky(normalize(vec3(rd.x,abs(rd.y)*.4+.03,rd.z)),2.),c,exp(-tau));}
`;
const BRDF=`
float dGGX(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(PI*d*d+1e-6);}
float vSmith(float nv,float nl,float a){float a2=a*a;return .5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-5);}
vec3 fSchlick(vec3 f0,float vh){return f0+(1.-f0)*pow(1.-vh,5.);}
/* 太陽/點光鏡面項；輸出已乘 PI 以配合「輻照度/PI」的單位 */
vec3 specBRDF(vec3 n,vec3 v,vec3 l,vec3 f0,float r){vec3 h=normalize(v+l);float a=max(r*r,.0025);return dGGX(sat(dot(n,h)),a)*vSmith(abs(dot(n,v))+1e-4,sat(dot(n,l)),a)*fSchlick(f0,sat(dot(v,h)))*PI;}
vec2 envAB(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
`;
const GBUF=`
uniform sampler2D gEmi,gNrm,gAlb,gMat,gDep;
struct Surf{float d,cov,rough,metal,micro,cav;int kind;vec3 rel,w,n,gn,alb,emi;};
float depthAt(vec2 uv){return texture(gDep,uv).r;}
Surf surfAt(ivec2 p,vec2 uv){Surf s;vec4 e=texelFetch(gEmi,p,0),a=texelFetch(gAlb,p,0),m=texelFetch(gMat,p,0),n=texelFetch(gNrm,p,0);s.cov=e.a;float k=1./max(e.a,.001);s.d=texelFetch(gDep,p,0).r;
 if(s.d>=1.&&e.a>0.){for(int i=0;i<4;i++){ivec2 o=ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0);float q=texelFetch(gDep,clamp(p+o,ivec2(0),ivec2(uRes)-1),0).r;if(q<s.d)s.d=q;}}
 s.emi=e.rgb;s.alb=pow(sat(a.rgb*k),vec3(2.));s.cav=sat(a.a*k);m*=k;s.rough=clamp(m.r,.03,1.);s.metal=sat(m.g);s.micro=sat(m.b);s.kind=int(m.a*255.+.5);s.n=octD(n.xy*k);s.gn=octD(n.zw*k);s.rel=relPos(uv,s.d);s.w=s.rel+uEye;return s;}
`;

/* ───── 會動的物件的光線追蹤：兩層加速結構（上層＝肢體實例，下層＝每個肢體的三角形 BVH） ───── */
const ENT_LIB=`
uniform highp sampler2D uBvh,uTlas;uniform vec3 uEntLo,uEntHi;uniform int uEntN;
struct EHit{float t;vec3 n,alb;float glow;};
vec4 bvAt(int i){return texelFetch(uBvh,ivec2(i&1023,i>>10),0);}
bool boxHit(vec3 o,vec3 inv,vec3 lo,vec3 hi,float tm){vec3 a=(lo-o)*inv,b=(hi-o)*inv,n=min(a,b),f=max(a,b);return max(max(n.x,n.y),max(n.z,0.))<=min(min(f.x,f.y),min(f.z,tm));}
vec3 safeInv(vec3 d){return 1./vec3(abs(d.x)<1e-6?1e-6:d.x,abs(d.y)<1e-6?1e-6:d.y,abs(d.z)<1e-6?1e-6:d.z);}
/** o 為相對於鏡頭的位置（世界單位）。節點依深度優先排列並附「沒打中就跳到哪」，不需要堆疊 */
bool traceEnt(vec3 o,vec3 d,float tmax,out EHit e){
 e.t=tmax;e.n=vec3(0,1,0);e.alb=vec3(0);e.glow=0.;if(uEntN==0||!boxHit(o,safeInv(d),uEntLo,uEntHi,tmax))return false;
 int ht=-1,hi=0;
 for(int i=0;i<uEntN;){
  vec4 m=texelFetch(uTlas,ivec2(3,i),0),a=texelFetch(uTlas,ivec2(0,i),0);
  if(m.z<0.){vec3 q=a.xyz-o;float b=dot(q,d),c=dot(q,q)-a.w,k=b*b-c;i=(c>0.&&(b<0.||k<0.||b-sqrt(max(k,0.))>e.t))?int(m.x):i+1;continue;}
  vec4 r1=texelFetch(uTlas,ivec2(1,i),0),r2=texelFetch(uTlas,ivec2(2,i),0),O=vec4(o,1.);vec3 lo=vec3(dot(a,O),dot(r1,O),dot(r2,O)),ld=vec3(dot(a.xyz,d),dot(r1.xyz,d),dot(r2.xyz,d)),iv=safeInv(ld);
  int n=int(m.x),end=int(m.y);
  for(int k=0;k<160&&n<end;k++){vec4 A=bvAt(n),C=bvAt(n+1);if(!boxHit(lo,iv,A.xyz,C.xyz,e.t)){n=int(A.w);continue;}
   if(C.w>=0.){int s=int(C.w),q=s&7;s>>=3;for(int j=0;j<q;j++,s+=3){vec3 v=bvAt(s).xyz,e1=bvAt(s+1).xyz,e2=bvAt(s+2).xyz,P=cross(ld,e2);float D=dot(e1,P);if(abs(D)<1e-12)continue;D=1./D;vec3 T=lo-v;float u=dot(T,P)*D;if(u<0.||u>1.)continue;vec3 Q=cross(T,e1);float w=dot(ld,Q)*D;if(w<0.||u+w>1.)continue;float t=dot(e2,Q)*D;if(t>.01&&t<e.t){e.t=t;ht=s;hi=i;}}}
   n+=2;}
  i++;
 }
 if(ht<0)return false;
 vec4 v=bvAt(ht),e1=bvAt(ht+1),e2=bvAt(ht+2);vec3 n=cross(e1.xyz,e2.xyz);e.n=normalize(n.x*texelFetch(uTlas,ivec2(0,hi),0).xyz+n.y*texelFetch(uTlas,ivec2(1,hi),0).xyz+n.z*texelFetch(uTlas,ivec2(2,hi),0).xyz);if(dot(e.n,d)>0.)e.n=-e.n;
 int c=int(v.w);e.alb=vec3(c>>16&255,c>>8&255,c&255)/255.;e.alb*=e.alb*texelFetch(uTlas,ivec2(3,hi),0).z;e.glow=e1.w;return true;}
`;
/* ───── 高反射表面共用：先追世界求命中點，畫面裡看得到就直接借用算好的顏色 ───── */
const REFL_LIB=ENT_LIB+`
uniform sampler2D uRefSrc;uniform sampler2DArray uAtlasS;
float scrEdge(vec2 k){vec2 e=min(k,1.-k);return smoothstep(0.,.06,min(e.x,e.y));}
/** 命中點若正好在畫面上，回傳可借用的程度 */
float reuse(vec3 rel,vec3 R,float tol,out vec3 c){c=vec3(0);vec3 k=project(rel);if(k.z<.12||any(lessThan(k.xy,vec2(.002)))||any(greaterThan(k.xy,vec2(.998))))return 0.;float zd=textureLod(gDep,k.xy,0.).r;if(zd>=1.||abs(linZ(zd)-k.z)>tol+k.z*.004||dot(octD(textureLod(gNrm,k.xy,0.).zw),R)>.3)return 0.;c=textureLod(uRefSrc,k.xy,0.).rgb;return scrEdge(k.xy);}
/** 體素裡沒有的東西（草、半磚、門）用短程螢幕步進補上 */
float ssShort(vec3 o,vec3 R,float mx,float jit,out vec3 c){c=vec3(0);float t=.08+.06*jit,pt=0.;for(int i=0;i<REFL_SS;i++){if(t>mx)return 0.;vec3 k=project(o+R*t);if(k.z<.12||any(lessThan(k.xy,vec2(.002)))||any(greaterThan(k.xy,vec2(.998))))return 0.;float dz=k.z-linZ(textureLod(gDep,k.xy,0.).r);
  if(dz>0.){float lo=pt,hi=t;for(int j=0;j<4;j++){float m=(lo+hi)*.5;vec3 q=project(o+R*m);if(q.z-linZ(textureLod(gDep,q.xy,0.).r)>0.)hi=m;else lo=m;}k=project(o+R*hi);float zd=textureLod(gDep,k.xy,0.).r;if(zd<1.&&abs(k.z-linZ(zd))<.10+hi*.02&&dot(octD(textureLod(gNrm,k.xy,0.).zw),R)<.2&&(REFL_LIT==1||textureLod(gMat,k.xy,0.).g<.5)){c=textureLod(uRefSrc,k.xy,0.).rgb;return scrEdge(k.xy);}}
  pt=t;t=t*REFL_SG+.05;}return 0.;}
/** w：世界座標；gn：幾何法線；回傳顏色與第一次命中的距離（世界單位） */
vec4 reflWorld(vec3 w,vec3 gn,vec3 R,float rough,float far,float r){
 vec3 o=w/BS+gn*.006,thr=vec3(1),c=vec3(0);float first=-1.;
 for(int b=0;b<REFL_BOUNCE;b++){
  Hit k;EHit e;bool h=trace(o,R,far,80,true,k);float tm=(h?k.t:far)*BS;bool eh=traceEnt(o*BS-uEye,R,tm,e);if(eh)tm=e.t;if(first<0.)first=eh||h?tm:240.;
  vec3 rel=o*BS-uEye,sc;
  if(b==0){float f=ssShort(rel,R,min(tm-.6,60.),r,sc);if(f>.5){c=sc;break;}}
  if(!eh&&!h){c+=thr*sampleSky(R,rough*3.);break;}
  vec3 n=eh?e.n:k.n,p=o+R*tm/BS,alb,emi=vec3(0);bool mir=false;
  if(eh){alb=e.alb;emi=alb*e.glow*3.;}
  else{float lod=min(6.,max(0.,rough-.05)*7.+k.t*.02);alb=albedoOf(k,p,lod);emi=emissionOf(k,alb,true);mir=textureLod(uAtlasS,tileUV(hitTile(k),faceUV(n,sat(p-vec3(k.c)))),lod+uTexLod+1.).b>.6;}
  if(mir&&b+1<REFL_BOUNCE){/* 金屬照出金屬：帶著金屬色繼續追 */thr*=alb+(1.-alb)*pow(1.-sat(-dot(R,n)),5.);if(luma(thr)<.03)break;R=reflect(R,n);o=p+n*.006;far*=.7;rough=max(rough,.05);continue;}
  float f=mir&&REFL_LIT==0?0.:reuse(rel+R*tm,R,.12+tm*.004,sc);
  if(f<.98){vec3 q=p+n*.004,L=vec3(0);float nl=dot(n,uSunDir);if(nl>0.&&luma(uSunE)>.001&&!occluded(q,uSunDir,90.,48))L=uSunE*nl*cloudShadow(p*BS);ivec3 ce=eh?ivec3(floor(p+n*.2)):k.c+ivec3(n);vec4 ir=irrAt(ce);if(ir.a<.5&&eh)ir=irrAt(ce+ivec3(0,1,0));L+=ir.rgb+localAt(p*BS,n,r);
   if(mir)L=mix(L,sampleSky(reflect(R,n),2.)*sat(luma(ir.rgb)*2.),.6);sc=mix(alb*L+emi,sc,f);}
  c+=thr*sc;break;}
 return vec4(c,first);}
`;
