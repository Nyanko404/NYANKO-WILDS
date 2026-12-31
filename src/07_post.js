/* ───── 時間性反鋸齒／超解析（TAA、TXAA、TSR） ───── */
const taaPass=pass(COMMON+`uniform sampler2D uCur,uHist,gDep,gVel;uniform float uOn,uStill;uniform vec2 uSrc,uDst;
vec3 y2(vec3 c){c=c/(1.+luma(c));return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}
vec3 yi(vec3 c){float t=c.x-c.z;vec3 r=max(vec3(t+c.y,c.x+c.z,t-c.y),vec3(0));return r/max(1.-luma(r),.004);}
vec3 cub(sampler2D t,vec2 uv,vec2 sz){vec2 p=uv*sz,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,o=w2/w;vec2 a=(c-1.)/sz,b=(c+o)/sz,d=(c+2.)/sz;
 vec4 s=vec4(textureLod(t,vec2(b.x,a.y),0.).rgb,1.)*w.x*w0.y+vec4(textureLod(t,vec2(a.x,b.y),0.).rgb,1.)*w0.x*w.y+vec4(textureLod(t,b,0.).rgb,1.)*w.x*w.y+vec4(textureLod(t,vec2(d.x,b.y),0.).rgb,1.)*w3.x*w.y+vec4(textureLod(t,vec2(b.x,d.y),0.).rgb,1.)*w.x*w3.y;return max(s.rgb/s.a,vec3(0));}
uniform sampler2D uPZN,uPVel;uniform vec2 uGRes;uniform float uZok;/* 剛換過解析度時沒有上一幀的深度，不能拿來判斷 */
/* 歷史位置附近上一幀有沒有移動物體；鬼影幾乎都來自這裡 */
/* 現在的判斷取 3×3 最近的表面，會往外多一圈；會動的像素也要用同樣大小的範圍去比，否則輪廓外圍每幀都被當成剛露出來而閃爍 */
bool wasDyn(vec2 h,bool dyn){ivec2 b=ivec2(floor(h*uSrc)),g=ivec2(uSrc)-1;if(!dyn)return texelFetch(uPVel,clamp(b,ivec2(0),g),0).a>.5;for(int i=0;i<9;i++)if(texelFetch(uPVel,clamp(b+ivec2(i%3-1,i/3-1),ivec2(0),g),0).a>.5)return true;return false;}
/* 把歷史顏色沿著「往平均色」的方向夾回範圍內，比逐軸夾取更不會留下偏色的殘影 */
vec3 clipTo(vec3 p,vec3 c,vec3 e){vec3 v=p-c,a=abs(v)/max(e,vec3(1e-4));float m=max(a.x,max(a.y,a.z));return m>1.?c+v/m:p;}
#if UP==1
/* FSR 2／3.1 式時序升頻（自行移植的精簡版）：Lanczos2 重建、深度判斷露出區、逐像素累積權重 */
float lz2(float x){x=min(x,4.);float a=.4*x-1.,b=.25*x-1.;return (1.5625*a*a-.5625)*b*b;}
void main(){vec2 sp=(vq+uJitter)*uSrc;ivec2 ip=ivec2(floor(sp)),mx=ivec2(uSrc)-1,mq=ip;vec3 S9[9];float md=2.,rx=0.;vec3 m=vec3(0),m2=vec3(0),lo=vec3(9),hi=vec3(-9);
 for(int i=0;i<9;i++){ivec2 q=clamp(ip+ivec2(i%3-1,i/3-1),ivec2(0),mx);vec4 s4=texelFetch(uCur,q,0);rx=max(rx,1.-s4.a);vec3 s=y2(max(s4.rgb,vec3(0)));S9[i]=s;m+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);float z=texelFetch(gDep,q,0).r;if(z<md){md=z;mq=q;}}
 m/=9.;vec3 sd=sqrt(max(m2/9.-m*m,0.));vec3 rel=relPos(vq+uJitter,md);vec4 mv0=texelFetch(gVel,mq,0);bool dyn=mv0.a>.5;vec4 q=uPVP*vec4(rel+(uEye-uPrevEye)*(md>=1.?0.:1.),1.);vec2 h=q.xy/q.w*.5+.5-uJitter;if(dyn)h=vq-mv0.xy;
 bool ok=uOn>.5&&(dyn||q.w>0.)&&all(greaterThan(h,vec2(0)))&&all(lessThan(h,vec2(1)));float A=ok?textureLod(uHist,h,0.).a*16.:0.,mv=length((h-vq)*uDst);
 /* 露出區：上一幀那裡是更近的東西，歷史顏色不屬於這個表面 */
 if(ok&&!dyn&&md<1.&&uZok>.5){vec2 f=h*uGRes-.5;ivec2 b=ivec2(floor(f)),g=ivec2(uGRes)-1;float z=0.;for(int i=0;i<4;i++)z=max(z,texelFetch(uPZN,clamp(b+ivec2(i&1,i>>1),ivec2(0),g),0).x);A*=smoothstep(.04,.012,(q.w-z)/q.w);}
 /* 露出區（移動物體）：現在是靜態背景、上一幀卻是會動的東西，歷史整筆作廢；反之亦然 */
 if(ok&&A>0.&&wasDyn(h,dyn)!=dyn)A=0.;
 A=min(A,mix(mix(dyn?10.:16.,dyn?4.:6.,sat(mv*.05)),1.2,sat(rx*1.3)));
 /* 累積越多，重建核越窄，細節越銳利 */
 float kb=mix(1.,clamp(uDst.x/uSrc.x,1.,1.9),sat(A*.25)),w=0.;vec3 c=vec3(0);for(int i=0;i<9;i++){vec2 d=(vec2(ip+ivec2(i%3-1,i/3-1))+.5-sp)*kb;float k=lz2(dot(d,d));c+=S9[i]*k;w+=k;}
 c=w>.02?clamp(c/w,lo,hi):m;float wc=clamp(w,0.,1.);
 if(A<.05){gl_FragColor=vec4(yi(c),max(wc,.1)/16.);return;}
 vec3 p=y2(cub(uHist,h,uDst));float g=mix(1.9,GMV,sat(mv*.3));vec3 a=max(lo,m-sd*g),b=min(hi,m+sd*g),pc=clipTo(p,(a+b)*.5,(b-a)*.5+.002);if(uStill>6.)pc=mix(pc,p,.85);
 A*=1.-SHC*sat(abs(p.x-pc.x)/(sd.x+.02));float al=wc/(A+wc+1e-4);if(uStill>16.)al=min(al,1./(uStill*.5));
 gl_FragColor=vec4(yi(mix(pc,c,al)),min(A+wc,16.)/16.);if(nanV(gl_FragColor))gl_FragColor=vec4(yi(m),.05);}
#else
void main(){vec2 sp=(vq+uJitter)*uSrc;ivec2 ip=ivec2(floor(sp));ivec2 mx=ivec2(uSrc)-1;vec3 m=vec3(0),m2=vec3(0),lo=vec3(9),hi=vec3(-9),c=vec3(0);float w=0.,md=2.,rx=0.;ivec2 mq=ip;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=clamp(ip+ivec2(x,y),ivec2(0),mx);vec4 s4=texelFetch(uCur,q,0);rx=max(rx,1.-s4.a);vec3 s=y2(max(s4.rgb,vec3(0)));vec2 d=vec2(q)+.5-sp;float k=exp(-2.6*dot(d,d));c+=s*k;w+=k;m+=s;m2+=s*s;lo=min(lo,s);hi=max(hi,s);float zd=texelFetch(gDep,q,0).r;if(zd<md){md=zd;mq=q;}}c/=w;m/=9.;vec3 sd=sqrt(max(m2/9.-m*m,0.));
 vec3 rel=relPos(vq+uJitter,md);vec4 mv0=texelFetch(gVel,mq,0);bool dyn=mv0.a>.5;vec4 q=uPVP*vec4(rel+(uEye-uPrevEye)*(md>=1.?0.:1.),1.);vec2 h=q.xy/q.w*.5+.5-uJitter;if(dyn)h=vq-mv0.xy;
 if(uOn<.5||q.w<=0.||any(lessThan(h,vec2(0)))||any(greaterThan(h,vec2(1)))||wasDyn(h,dyn)!=dyn){gl_FragColor=vec4(yi(c),1.);return;}
 vec3 p=y2(cub(uHist,h,uDst));float mv=length((h-vq)*uDst);float g=mix(1.5,1.,sat(mv*.1));vec3 a=max(lo,m-sd*g),b=min(hi,m+sd*g);vec3 pc=clipTo(p,(a+b)*.5,(b-a)*.5+.002);
 float up=uSrc.x/uDst.x;vec2 nd=fract(sp)-.5;float cl=mix(1.,exp(-3.*dot(nd,nd)),sat(2.-up*2.));float al=mix(.055,.16,sat(mv*.04))*cl;if(uStill>8.)pc=mix(pc,p,.85);if(dyn)al=max(al,.10*cl);al=max(al,.45*sat(rx*1.3));al=uStill>8.?max(1./(uStill+2.),.012):al;
 gl_FragColor=vec4(yi(mix(pc,c,al)),1.);if(nanV(gl_FragColor))gl_FragColor=vec4(yi(c),1.);}
#endif
`,{uCur:u(null),uHist:u(null),gDep:G.gDep,gVel,uPVel:u(null),uPZN:u(null),uZok:u(1),uGRes:u(V2()),uOn:u(0),uStill:u(0),uSrc:u(V2()),uDst:u(V2())},{UP:0,GMV:'.8',SHC:'.7'});
/* 景深：依實際焦距的散景圓，金角螺旋取樣 */
const dofPass=pass(COMMON+`uniform sampler2D uCur,gDep;uniform float uFocus,uApt;float coc(vec2 q){float z=linZ(textureLod(gDep,q,0.).r);return clamp(abs(1./uFocus-1./z)*uApt,0.,1.)*(z<max(1.2,uFocus)?0.:1.);}void main(){float c0=coc(vq);vec3 s=textureLod(uCur,vq,0.).rgb;float w=1.;float z0=linZ(textureLod(gDep,vq,0.).r);float r=c0*.012;if(r*uRes.y>.6)for(int i=1;i<40;i++){float a=float(i)*2.39996;vec2 o=vec2(cos(a)*uRes.y/uRes.x,sin(a))*sqrt(float(i)/40.)*r;vec2 q=vq+o;float z=linZ(textureLod(gDep,q,0.).r);float k=z<z0?1.:coc(q)/max(c0,.001);k=z>z0?min(1.,k):sat(coc(q)*.012/max(length(o),1e-5));s+=min(textureLod(uCur,q,0.).rgb,vec3(20.))*k;w+=k;}gl_FragColor=vec4(s/w,1.);}`,{uCur:u(null),gDep:G.gDep,uFocus:u(30),uApt:u(4)});
/* 相機運動模糊 */
const mbPass=pass(COMMON+`uniform sampler2D uCur,gDep,gMat,gVel;uniform float uAmt;void main(){vec4 c=textureLod(uCur,vq,0.);if(abs(textureLod(gMat,vq,0.).a*255.-3.)<.4){gl_FragColor=c;return;}float d=textureLod(gDep,vq,0.).r;vec3 rel=relPos(vq,d);vec4 q=uPVP*vec4(rel+uEye-uPrevEye,1.);vec2 v=(vq-q.xy/q.w*.5-.5)*uAmt;{vec4 mv=textureLod(gVel,vq,0.);if(mv.a>.5)v=mv.xy*uAmt;}float l=length(v);v*=min(1.,.045/max(l,1e-5));if(l*uRes.x<.7||q.w<=0.){gl_FragColor=c;return;}vec3 s=vec3(0);float j=ign(gl_FragCoord.xy,3);for(int i=0;i<11;i++)s+=textureLod(uCur,clamp(vq+v*((float(i)+j)/11.-.5),0.,1.),0.).rgb;gl_FragColor=vec4(s/11.,1.);}`,{uCur:u(null),gDep:G.gDep,gMat:G.gMat,gVel,uAmt:u(.3)});
const bloomDown=pass(`uniform sampler2D uCur;uniform vec2 uT;uniform float uFirst;vec3 g(float x,float y){vec3 c=min(textureLod(uCur,vq+vec2(x,y)*uT,0.).rgb,vec3(60.));return c;}float k(vec3 c){return uFirst>.5?1./(1.+max(c.r,max(c.g,c.b))):1.;}
void main(){vec3 a=g(-2.,2.),b=g(0.,2.),c=g(2.,2.),d=g(-2.,0.),e=g(0.,0.),f=g(2.,0.),h=g(-2.,-2.),i=g(0.,-2.),j=g(2.,-2.),l=g(-1.,1.),m=g(1.,1.),n=g(-1.,-1.),o=g(1.,-1.);vec3 q0=(l+m+n+o)*.25,q1=(a+b+d+e)*.25,q2=(b+c+e+f)*.25,q3=(d+e+h+i)*.25,q4=(e+f+i+j)*.25;float w0=.5*k(q0),w1=.125*k(q1),w2=.125*k(q2),w3=.125*k(q3),w4=.125*k(q4);gl_FragColor=vec4((q0*w0+q1*w1+q2*w2+q3*w3+q4*w4)/(w0+w1+w2+w3+w4),1.);if(any(greaterThan(floatBitsToUint(gl_FragColor)&0x7fffffffu,uvec4(0x7f800000u))))gl_FragColor=vec4(0,0,0,1);}`,{uCur:u(null),uT:u(V2()),uFirst:u(0)});
const bloomUp=pass(`uniform sampler2D uCur,uBase;uniform vec2 uT;void main(){vec3 s=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)s+=textureLod(uCur,vq+vec2(x,y)*uT,0.).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(mix(textureLod(uBase,vq,0.).rgb,s/16.,.62),1.);}`,{uCur:u(null),uBase:u(null),uT:u(V2())});
/* 螢幕空間神光：以太陽為中心的徑向模糊 */
const godPass=pass(COMMON+`uniform sampler2D uCur,gDep;uniform vec2 uSunUV;void main(){vec2 d=(uSunUV-vq)*.9/40.;vec2 q=vq+d*ign(gl_FragCoord.xy,2);float w=1.;vec3 s=vec3(0);for(int i=0;i<40;i++){if(all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){float m=step(1.,textureLod(gDep,q,0.).r);vec2 e=(q-uSunUV)*vec2(uRes.x/uRes.y,1.);s+=min(textureLod(uCur,q,0.).rgb,vec3(6.))*m*w*exp(-dot(e,e)*9.);}w*=.955;q+=d;}gl_FragColor=vec4(s/40.,1.);}`,{uCur:u(null),gDep:G.gDep,uSunUV:u(V2())});
const lumPass=pass(COMMON+`uniform sampler2D uCur,uHist;uniform float uDt,uOn;void main(){float s=0.,w=0.;for(int y=0;y<14;y++)for(int x=0;x<20;x++){vec2 q=(vec2(x,y)+.5)/vec2(20.,14.);vec2 e=q-.5;float k=exp(-dot(e,e)*3.5);s+=log(max(luma(textureLod(uCur,q,0.).rgb),.0008))*k;w+=k;}float l=exp(s/w);float p=texelFetch(uHist,ivec2(0),0).r;if(badV(l))l=.2;if(uOn>.5&&p>0.)l=p*exp((log(l)-log(p))*(1.-exp(-uDt*(l>p?2.6:1.3))));gl_FragColor=vec4(l,0,0,1);}`,{uCur:u(null),uHist:u(null),uDt:u(.016),uOn:u(0)});
/* 鏡頭鬼影：內容很模糊，用四分之一解析度算好再放大 */
const flarePass=pass(COMMON+`uniform sampler2D uBloomHi;void main(){vec2 uv=vq,cc=uv-.5;vec2 g=1.-uv,d=(.5-g)*.33;vec3 f=vec3(0);for(int i=0;i<5;i++){vec2 o=fract(g+d*float(i));float w=pow(1.-min(1.,length(.5-o)/.707),6.);vec3 s;for(int k=0;k<3;k++)s[k]=textureLod(uBloomHi,o+normalize(d+1e-5)*(float(k)-1.)*.006,0.)[k];f+=min(max(s-3.5,vec3(0)),vec3(1.5))*w*mix(vec3(1.,.7,.5),vec3(.5,.7,1.),float(i)/4.);}vec2 h=normalize(.5-g+1e-5)*.42;float hw=pow(1.-min(1.,abs(length(cc)-.42)*5.),3.);f+=min(max(textureLod(uBloomHi,fract(g+h),0.).rgb-3.5,vec3(0)),vec3(1.2))*hw*.6;gl_FragColor=vec4(min(f,vec3(6e4)),1.);}`,{uBloomHi:u(null)});rt.flare??=mkRT();
const finalPass=pass(COMMON+`uniform sampler2D uFlareT,uCur,uBloom,uBloomHi,uGod,uLum,gDep;uniform vec2 uSunUV;uniform float uBloomK,uGodK,uFlareK,uCA,uVig,uExp,uSat,uCon,uTemp,uSunVis,uHurt,uDist;uniform vec3 uLift,uGain;uniform float uLutK;
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return sat(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b));}
vec3 agxC(vec3 x){vec3 a=x*x,b=a*a;return 15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;}
vec3 agx(vec3 c){c=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*c;c=clamp(log2(max(c,1e-7)),-12.47393,4.026069);c=agxC((c+12.47393)/16.5);float l=luma(c);c=pow(max(c,0.),vec3(1.12));c=l+(c-l)*1.22;c=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*c;return pow(sat(c),vec3(2.2));}
vec3 neutral(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;float g=1.-1./(.15*(p-n)+1.);return mix(c,vec3(n),g);}
vec3 uncharted(vec3 x){x*=2.;const float A=.15,B2=.5,C=.1,D=.2,E=.02,F=.3;vec3 r=((x*(A*x+C*B2)+D*E)/(x*(A*x+B2)+D*F))-E/F;float w=((11.2*(A*11.2+C*B2)+D*E)/(11.2*(A*11.2+B2)+D*F))-E/F;return sat(r/w);}
float srgb1(float c){return c<.0031308?12.92*c:1.055*pow(c,1./2.4)-.055;}
void main(){vec2 uv=vq;vec2 cc=uv-.5;if(uSub>.5)uv+=vec2(sin(uv.y*18.+uTime*1.6),cos(uv.x*15.+uTime*1.3))*.0016;vec3 c;if(uCA>.001){vec2 o=cc*dot(cc,cc)*uCA*.022;c=vec3(textureLod(uCur,uv-o,0.).r,textureLod(uCur,uv,0.).g,textureLod(uCur,uv+o,0.).b);}else c=textureLod(uCur,uv,0.).rgb;
 vec3 bl=textureLod(uBloom,uv,0.).rgb;c=mix(c,bl,uBloomK*.075);
 if(uGodK>0.)c+=textureLod(uGod,uv,0.).rgb*uGodK;
 float l=texelFetch(uLum,ivec2(0),0).r;float ex=uExp*clamp(.225/pow(max(l,.0015),.80),.18,5.);
 if(uFlareK>0.){vec3 f=textureLod(uFlareT,uv,0.).rgb;
  if(uSunVis>0.){vec2 a=vec2(uRes.x/uRes.y,1.);vec2 p=(uv-uSunUV)*a;f+=uSunE*uSunVis*(.10*exp(-abs(p.y)*170.)*exp(-abs(p.x)*3.2)*vec3(.45,.65,1.));for(int i=1;i<6;i++){vec2 e=(uv-mix(uSunUV,1.-uSunUV,float(i)*.27))*a;float r=.02+.035*fract(float(i)*.618);f+=uSunE*uSunVis*.022*smoothstep(r,r*.82,length(e))*(.4+.6*smoothstep(0.,r,length(e)))*(.5+.5*cos(vec3(0,2.1,4.2)+float(i)*1.7));}}c+=f*uFlareK*.09/max(1.,ex*1.4);/* 夜晚曝光拉高時，岩漿與燈火的光暈不跟著放大 */}
 c*=ex;
 c*=mix(vec3(1),vec3(1.+uTemp*.14,1.,1.-uTemp*.16),1.);
 #if TONEMAP==0
 c=agx(c*1.15);
 #elif TONEMAP==1
 c=aces(c*1.5);
 #elif TONEMAP==2
 c=neutral(c);
 #elif TONEMAP==3
 c=uncharted(c*1.4);
 #else
 c=c/(1.+luma(c));
 #endif
 c=vec3(srgb1(c.r),srgb1(c.g),srgb1(c.b));
 /* 調色（以程序函式取代 LUT 檔案）：陰影／亮部分離、對比、飽和 */
 float lu=luma(c);vec3 lt=c+uLift*(1.-lu)*(1.-lu);lt=lt*mix(vec3(1),uGain,lu);c=mix(c,lt,uLutK);c=mix(vec3(.5),c,uCon*mix(1.,1.09,uLutK));lu=luma(c);c=mix(vec3(lu),c,uSat*1.12);
 float v=dot(cc,cc)*2.;c*=1.-uVig*v*v*1.1-uVig*v*.25;c=mix(c,vec3(.55,.03,.05)*(.3+lu),uHurt*smoothstep(.18,.8,length(cc)*1.3));
 gl_FragColor=vec4(sat(c),luma(sat(c)));}`,{uCur:u(null),uBloom:u(null),uBloomHi:u(null),uGod:u(rt.god.texture),uFlareT:u(rt.flare.texture),uLum:u(null),gDep:G.gDep,uSunUV:godPass.uniforms.uSunUV,uBloomK:u(.8),uGodK:u(0),uFlareK:u(0),uCA:u(.2),uVig:u(.3),uExp:u(1),uSat:u(1),uCon:u(1),uTemp:u(0),uSunVis:u(0),uHurt:u(0),uDist:u(0),uLift:u(V3()),uGain:u(V3(1,1,1)),uLutK:u(1)},{TONEMAP:0});
/* FXAA 3.11（精簡品質版） */
const fxaaPass=pass(`uniform sampler2D uCur;uniform vec2 uT;float L(vec2 o){return textureLod(uCur,vq+o*uT,0.).a;}void main(){vec4 c=textureLod(uCur,vq,0.);float m=c.a,n=L(vec2(0,1)),s=L(vec2(0,-1)),e=L(vec2(1,0)),w=L(vec2(-1,0));float hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),r=hi-lo;if(r<max(.0312,hi*.11)){gl_FragColor=c;return;}
 float nw=L(vec2(-1,1)),ne=L(vec2(1,1)),sw=L(vec2(-1,-1)),se=L(vec2(1,-1));float sp=clamp(abs((2.*(n+s+e+w)+nw+ne+sw+se)/12.-m)/r,0.,1.);sp=sp*sp*(3.-2.*sp);sp=sp*sp*.75;float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool h=eh>=ev;float a=h?s:w,b=h?n:e;float ga=abs(a-m),gb=abs(b-m);bool neg=ga>=gb;float len=h?uT.y:uT.x;if(neg)len=-len;float av=.5*((neg?a:b)+m),gr=max(ga,gb)*.25;vec2 q=vq;if(h)q.y+=len*.5;else q.x+=len*.5;vec2 of=h?vec2(uT.x,0):vec2(0,uT.y);vec2 p1=q,p2=q;float d1=0.,d2=0.;bool k1=false,k2=false;float st=1.;
 for(int i=0;i<10;i++){if(!k1){p1-=of*st;d1=textureLod(uCur,p1,0.).a-av;k1=abs(d1)>=gr;}if(!k2){p2+=of*st;d2=textureLod(uCur,p2,0.).a-av;k2=abs(d2)>=gr;}if(k1&&k2)break;st=i>3?min(st*1.5,8.):1.;}
 float x1=h?vq.x-p1.x:vq.y-p1.y,x2=h?p2.x-vq.x:p2.y-vq.y;bool cl=x1<x2;float eo=((cl?d1:d2)<0.)!=(m-av<0.)?.5-min(x1,x2)/(x1+x2):0.;eo=max(eo,sp);vec2 f=vq;if(h)f.y+=eo*len;else f.x+=eo*len;gl_FragColor=textureLod(uCur,f,0.);}`,{uCur:u(null),uT:u(V2())});
/* SMAA 1x（three.js 內附的 MIT 授權移植版；MLAA 的改良後繼） */
const smaaMk=(vs,fs,defs,un)=>new THREE.ShaderMaterial({vertexShader:vs,fragmentShader:fs,defines:defs,uniforms:un,depthTest:false,depthWrite:false,blending:THREE.NoBlending});
const smaaTex=src=>{const t=new THREE.Texture();const i=new Image();i.onload=()=>{t.needsUpdate=true;};i.src=src;t.image=i;t.generateMipmaps=false;t.flipY=false;return t;};
const smaaArea=smaaTex(SMAA_AREA),smaaSearch=smaaTex(SMAA_SEARCH);smaaArea.minFilter=LF;smaaSearch.minFilter=smaaSearch.magFilter=NF;
const smaaRes=u(V2());
const smaaEdge=smaaMk(SMAA_VS1,SMAA_FS1,{SMAA_THRESHOLD:'0.1'},{tDiffuse:u(null),resolution:smaaRes}),smaaWeight=smaaMk(SMAA_VS2,SMAA_FS2,{SMAA_MAX_SEARCH_STEPS:'16',SMAA_AREATEX_MAX_DISTANCE:'16',SMAA_AREATEX_PIXEL_SIZE:'( 1.0 / vec2( 160.0, 560.0 ) )',SMAA_AREATEX_SUBTEX_SIZE:'( 1.0 / 7.0 )'},{tDiffuse:u(rt.smaaE.texture),tArea:u(smaaArea),tSearch:u(smaaSearch),resolution:smaaRes}),smaaBlend=smaaMk(SMAA_VS3,SMAA_FS3,{},{tDiffuse:u(rt.smaaW.texture),tColor:u(null),resolution:smaaRes});
/* AMD FSR 1.0：EASU 邊緣自適應放大（MIT，依公開演算法移植） */
const easuPass=pass(`precision highp float;uniform sampler2D uCur;uniform vec2 uIn;
void tap(inout vec3 aC,inout float aW,vec2 off,vec2 dir,vec2 len,float lob,float clp,vec3 c){vec2 v=vec2(off.x*dir.x+off.y*dir.y,-off.x*dir.y+off.y*dir.x)*len;float d2=min(dot(v,v),clp);float wB=.4*d2-1.,wA=lob*d2-1.;wB*=wB;wA*=wA;wB=1.5625*wB-.5625;float w=wB*wA;aC+=c*w;aW+=w;}
void sett(inout vec2 dir,inout float len,float w,float lA,float lB,float lC,float lD,float lE){float dc=lD-lC,cb=lC-lB;float lx=max(abs(dc),abs(cb));lx=lx<3.05e-5?0.:1./lx;float dx=lD-lB;dir.x+=dx*w;lx=clamp(abs(dx)*lx,0.,1.);lx*=lx;len+=lx*w;float ec=lE-lC,ca=lC-lA;float ly=max(abs(ec),abs(ca));ly=ly<3.05e-5?0.:1./ly;float dy=lE-lA;dir.y+=dy*w;ly=clamp(abs(dy)*ly,0.,1.);ly*=ly;len+=ly*w;}
vec3 F(ivec2 p){return texelFetch(uCur,clamp(p,ivec2(0),ivec2(uIn)-1),0).rgb;}float Y(vec3 c){return c.b*.5+c.r*.5+c.g;}
void main(){vec2 pp=vq*uIn-.5;vec2 fp=floor(pp);pp-=fp;ivec2 o=ivec2(fp);vec3 b=F(o+ivec2(0,-1)),c=F(o+ivec2(1,-1)),e=F(o+ivec2(-1,0)),f=F(o),g=F(o+ivec2(1,0)),h=F(o+ivec2(2,0)),i=F(o+ivec2(-1,1)),j=F(o+ivec2(0,1)),k=F(o+ivec2(1,1)),l=F(o+ivec2(2,1)),n=F(o+ivec2(0,2)),q=F(o+ivec2(1,2));float bL=Y(b),cL=Y(c),eL=Y(e),fL=Y(f),gL=Y(g),hL=Y(h),iL=Y(i),jL=Y(j),kL=Y(k),lL=Y(l),nL=Y(n),qL=Y(q);
 vec2 dir=vec2(0);float len=0.;sett(dir,len,(1.-pp.x)*(1.-pp.y),bL,eL,fL,gL,jL);sett(dir,len,pp.x*(1.-pp.y),cL,fL,gL,hL,kL);sett(dir,len,(1.-pp.x)*pp.y,fL,iL,jL,kL,nL);sett(dir,len,pp.x*pp.y,gL,jL,kL,lL,qL);float dr=dot(dir,dir);bool z=dr<3.05e-5;dr=inversesqrt(z?1.:dr);dir.x=z?1.:dir.x;dir*=dr;len=len*.5;len*=len;float st=dot(dir,dir)/max(abs(dir.x),abs(dir.y));vec2 len2=vec2(1.+(st-1.)*len,1.-.5*len);float lob=.5-.29*len,clp=1./lob;vec3 mn=min(min(f,g),min(j,k)),mx=max(max(f,g),max(j,k));vec3 aC=vec3(0);float aW=0.;
 tap(aC,aW,vec2(0,-1)-pp,dir,len2,lob,clp,b);tap(aC,aW,vec2(1,-1)-pp,dir,len2,lob,clp,c);tap(aC,aW,vec2(-1,1)-pp,dir,len2,lob,clp,i);tap(aC,aW,vec2(0,1)-pp,dir,len2,lob,clp,j);tap(aC,aW,-pp,dir,len2,lob,clp,f);tap(aC,aW,vec2(-1,0)-pp,dir,len2,lob,clp,e);tap(aC,aW,vec2(1,1)-pp,dir,len2,lob,clp,k);tap(aC,aW,vec2(2,1)-pp,dir,len2,lob,clp,l);tap(aC,aW,vec2(2,0)-pp,dir,len2,lob,clp,h);tap(aC,aW,vec2(1,0)-pp,dir,len2,lob,clp,g);tap(aC,aW,vec2(1,2)-pp,dir,len2,lob,clp,q);tap(aC,aW,vec2(0,2)-pp,dir,len2,lob,clp,n);gl_FragColor=vec4(clamp(aC/aW,mn,mx),1.);}`,{uCur:u(null),uIn:u(V2())});
/* RCAS 銳化 + 膠片顆粒 + 抖色（輸出到螢幕） */
const outPass=pass(COMMON+`uniform sampler2D uCur;uniform vec2 uIn;uniform float uSharp,uGrain;void main(){vec3 e=textureLod(uCur,vq,0.).rgb;if(uSharp>.001){vec2 t=1./uIn;vec3 b=textureLod(uCur,vq+vec2(0,-t.y),0.).rgb,d=textureLod(uCur,vq+vec2(-t.x,0),0.).rgb,f=textureLod(uCur,vq+vec2(t.x,0),0.).rgb,h=textureLod(uCur,vq+vec2(0,t.y),0.).rgb;vec3 mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h));vec3 a=min(mn,e)/(4.*max(mx,vec3(1e-4))),c=(1.-max(mx,e))/min(4.*min(mn,vec3(.9999))-4.,vec3(-1e-4));vec3 l3=max(-a,c);float l=max(-.1875,min(max(l3.r,max(l3.g,l3.b)),0.))*uSharp;e=(l*(b+d+f+h)+e)/(4.*l+1.);}
 float n=hash12(gl_FragCoord.xy+float(uFrame%997)*vec2(5.3,7.1))+hash12(gl_FragCoord.xy+float(uFrame%991)*vec2(3.7,1.9))-1.;e+=n*(uGrain*.055*(1.-luma(e)*.6)+.0035);gl_FragColor=vec4(sat(e),1.);}`,{uCur:u(null),uIn:u(V2()),uSharp:u(.3),uGrain:u(.2)});
/* 深度縮減（SDSM）：每 8×8 取最小／最大 */
const redPass=pass(COMMON+`uniform sampler2D gDep;void main(){vec2 mm=vec2(1e9,0.);ivec2 b=ivec2(gl_FragCoord.xy);ivec2 st=ivec2(uRes)/ivec2(32,18);for(int y=0;y<8;y++)for(int x=0;x<8;x++){ivec2 q=b*st+ivec2(x,y)*max(st/8,ivec2(1));float d=texelFetch(gDep,min(q,ivec2(uRes)-1),0).r;if(d<1.){float z=linZ(d);if(z>1.4){mm.x=min(mm.x,z);mm.y=max(mm.y,z);}}}gl_FragColor=vec4(mm,0,1);}`,{gDep:G.gDep});rt.red.setSize(32,18);
