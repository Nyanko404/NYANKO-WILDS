/* ───── 瓷磚的材質定義與烘焙著色器片段；所有圖案在一格內週期重複，相鄰方塊直接接上 ───── */
const TILE_FAM={tglaze:84,tline:85,tazul:86,tzell:87,tmosa:88,tcheck:89,tmarb:90,tterr:91,tgato:92,tcotta:93,tleafm:94,tantq:95,tnamako:96};
/* 會染色的底色取 0xbababa（線性約 0.5） */
const TILE_MAT=(()=>{const N=0xbababa,W=0xf4f2ea,m={
 TL_SQ:['tglaze',N,0xc9c4b8,4,.07,0,0],TL_SENTO:['tglaze',N,0xd4d6d2,8,.10,0,0],TL_HEX:['tglaze',N,0xb8b4aa,5,.16,0,1],TL_SCALE:['tglaze',N,0xd8d2c4,4,.07,0,2],TL_SUB:['tglaze',N,0xbcb8ae,3,.06,0,3],TL_HERR:['tglaze',N,0xa8a296,6,.34,0,4],
 TL_ASA:['tline',N,W,2,.09,0,0],TL_SHIP:['tline',N,W,2,.09,0,1],TL_ICHI:['tline',N,W,4,.10,0,2],TL_AZUL:['tazul',0x1d4c9e,0xf3f0e4,2,.09],TL_ZELL:['tzell',0x1f56a0,0xf0ead8,3,.12],TL_MOSA:['tmosa',0x2f86b8,0xcfc9bc,10,.10],TL_CHECK:['tcheck',0x202024,0xefece6,2,.06],
 TL_MARB:['tmarb',N,0x9a9896,1,.05],TL_TERR:['tterr',N,0x3a3a3e,1,.12],TL_GATO:['tgato',0x66717a,0x2c3338,2,.36,.25],TL_COTTA:['tcotta',0x9c5a3e,0xb0a48e,2,.70],TL_LEAF:['tleafm',N,0x4a1c12,2,.24,.59],TL_ANTQ:['tantq',N,0xbdb7a8,2,.86],TL_NAMAKO:['tnamako',0x464b50,0xf0ece2,2,.44]};
 const o={};for(const k in m)o[T[k]]=m[k];return o;})();
const TILE_BAKE_FN=`
float hc(vec2 c){return hash12(floor(fract(c+.0041)*97.)+sd);}
/* 磁磚排列：x＝到縫中心的距離（整塊方塊為 1）、y＝該片的雜湊、zw＝片內座標 */
vec4 tlay(vec2 p,int k,float n){
 if(k==0){vec2 q=p*n,f=fract(q)-.5,a=.5-abs(f);return vec4(min(a.x,a.y)/n,hash12(mod(floor(q),n)+sd),f);}
 if(k==1){vec2 q=p*vec2(n,n+1.);float b=9.;vec4 o=vec4(0);for(float s=0.;s<2.;s++){float j=floor(q.y)+s,ox=mod(j,2.)*.5,i=floor(q.x-ox+.5);vec2 d=vec2(q.x-ox-i,(q.y-j)*.866),a=abs(d);float hd=max(a.x,a.x*.5+a.y*.866);if(hd<b){b=hd;o=vec4((.5-hd)/n,hash12(vec2(mod(i,n),mod(j,n+1.))+sd),d);}}return o;}
 if(k==2){vec2 q=p*n;float j=ceil(q.y*2.),ox=mod(j,2.)*.5,i=floor(q.x-ox+.5);vec2 d=vec2(q.x-ox-i,q.y-j*.5);float l=length(d);if(l<.5)return vec4((.5-l)/n,hash12(vec2(mod(i,n),mod(j,n*2.))+sd),d);
  float o2=mod(j-1.,2.)*.5,i2=floor(q.x-o2+.5);return vec4((l-.5)/n,hash12(vec2(mod(i2,n),mod(j-1.,n*2.))+sd),q.x-o2-i2,q.y-(j-1.)*.5);}
 if(k==3){float j=floor(p.y*n*2.);vec2 q=vec2(p.x*n+mod(j,2.)*.5,p.y*n*2.),f=fract(q)-.5,a=(.5-abs(f))*vec2(1.,.5);return vec4(min(a.x,a.y)/n,hash12(vec2(mod(floor(q.x),n),mod(j,n*2.))+sd),f);}
 vec2 g=vec2(p.x+p.y,p.x-p.y)*n,i=floor(g),f=fract(g),l,c;float m=mod(i.x-i.y,6.),e;/* 45° 人字拼，長寬 3:1 */
 if(m<2.5){l=vec2(m+f.x,f.y);c=vec2(i.x-m+1.5,i.y+.5);}else{float t=5.-m;l=vec2(t+f.y,f.x);c=vec2(i.x+.5,i.y-t+1.5);}
 e=min(min(l.x,3.-l.x),min(l.y,1.-l.y));return vec4(e/(n*1.4142),hc(vec2(c.x+c.y,c.x-c.y)/(2.*n)),l.x/3.-.5,l.y-.5);}
/* 燒製的微微起伏：每片傾角略有不同，反光才不會像一整片玻璃 */
float tilt(vec4 t){return dot(t.zw,h2(vec2(t.y*91.7,t.y*37.1+3.))-.5);}
float vein(vec2 p,float s){float a=pf(p,4.,3),b=pf(p+.37,4.,3);return smoothstep(s,0.,abs(pf(p+(vec2(a,b)-.5)*.34,3.,4)-.5));}`;
const TILE_BAKE=`
 else if(fam==84){int k=int(vr);vec4 t=tlay(p,k,sc);float g=k==0&&sc>5.?.0065:k==4?.005:.0085,st=smoothstep(g*.55,g*1.25,t.x),pl=smoothstep(g,g+(k==4?.012:.030),t.x);h=mix(.44+fine*.08,.74+.12*pl+tilt(t)*.075+(t.y-.5)*.035+(mid-.5)*.05,st);
  c=mix(c2*(.72+.36*fine),c1*(.84+.24*t.y)*(.95+.10*big)*mix(.80,1.,pl),st);if(k==4)c*=mix(1.,.86+.28*pf(p,24.,3),st);r=mix(.90,rg+.06*t.y+(k==4?(mid-.5)*.18:0.),st);al=.5+.5*st;}
 else if(fam==85){vec4 t=tlay(p,0,sc);float g=.0065,st=smoothstep(g*.55,g*1.25,t.x),pl=smoothstep(g,g+.024,t.x),ln=0.,md=0.;vec2 q=t.zw;
  if(vr==0.){vec2 a=abs(q);float d=min(seg(a,vec2(0),vec2(.5)),min(seg(a,vec2(0),vec2(0.,.5)),seg(a,vec2(0),vec2(.5,0.))));d=min(d,min(seg(a,vec2(.5),vec2(0.,.27)),seg(a,vec2(.5),vec2(.27,0.))));d=min(d,min(seg(a,vec2(.25),vec2(0.,.27)),seg(a,vec2(.25),vec2(.27,0.))));ln=1.-smoothstep(.013,.021,d);}
  else if(vr==1.){vec2 a=abs(q);float l0=length(a)-.5,l1=length(a-.5)-.5,o=max(l0,l1);/* 兩個圓重疊處＝花瓣 */ln=smoothstep(-.016,-.024,o);md=smoothstep(.052,.040,min(a.x+a.y,abs(a.x-.5)+abs(a.y-.5)));}
  else{vec2 i=floor(p*sc);ln=mod(i.x+i.y,2.);}
  h=mix(.44+fine*.08,.74+.12*pl+tilt(t)*.06+(mid-.5)*.045+(vr<2.?ln*.035:0.),st);vec3 gd=vec3(.66,.42,.11);c=mix(c1*(.86+.20*t.y)*(.90+.18*big),c2*(.92+.10*mid),ln);c=mix(c,gd,md);c=mix(vec3(.44,.42,.37)*(.75+.35*fine),c*mix(.82,1.,pl),st);r=mix(.9,rg+.03*t.y,st);al=.5+.5*st*(1.-ln)*(1.-md);}
 else if(fam==86){vec4 t=tlay(p,0,sc);vec2 q=t.zw,a=abs(q);float g=.006,st=smoothstep(g*.55,g*1.25,t.x),pl=smoothstep(g,g+.02,t.x),L=length(q),an=atan(q.y,q.x);vec2 v=.5-a;float D=length(v),a2=atan(v.y,v.x),mx=max(a.x,a.y),mn=min(a.x,a.y);
  float w=(pf(p,14.,2)-.5)*.012,B=0.,Lb=0.,Y=0.;float p1=.175*(.60+.40*abs(cos(an*4.))),p2=.165*(.58+.42*abs(cos(a2*4.)));
  B=smoothstep(.005,-.005,L-p1+w);Lb=smoothstep(.005,-.005,L-p1+.040+w);B=max(B,smoothstep(.005,-.005,D-p2+w));Lb=max(Lb,smoothstep(.005,-.005,D-p2+.038+w));
  B=max(B,smoothstep(.0125,.0060,abs(L-.212+w)));B=max(B,smoothstep(.0125,.0060,abs(D-.200+w)));vec2 lf=vec2(.5-mx,mn);B=max(B,smoothstep(1.08,.92,length((lf-vec2(.04,0.))/vec2(.115,.050))));Lb=max(Lb,smoothstep(1.1,.9,length((lf-vec2(.04,0.))/vec2(.082,.026))));
  B=max(B,smoothstep(.022,.015,length(vec2(mx-.345,mn-.120))));B=max(B,smoothstep(.010,.005,abs(length(vec2(mx-.30,mn-.17))-.040)));Y=max(smoothstep(.048,.040,L),smoothstep(.042,.034,D));
  float ink=.70+.55*pf(p+.21,10.,3);c=mix(c2*(.94+.08*mid),c1*ink,B);c=mix(c,mix(c1,c2,.30)*(.9+.2*ink),Lb);c=mix(c,vec3(.72,.40,.07),Y);h=mix(.46,.76+.10*pl+tilt(t)*.05+(mid-.5)*.05,st);c=mix(vec3(.46,.44,.38)*(.75+.3*fine),c,st);r=mix(.9,rg+B*.03,st);}
 else if(fam==87){vec2 q=p*sc,i=mod(floor(q),sc),a=abs(fract(q)-.5);float sq=max(a.x,a.y),di=(a.x+a.y)*.7071,s=min(sq,di),R=.3536,e=abs(s-R)/sc,g=.0052;bool star=s<R;vec2 cj=mod(floor(q+.5),sc);float hs=star?hash12(i+sd):hash12(cj+sd+40.);
  float st=smoothstep(g*.6,g*1.3,e);
  vec3 k=hs<.34?c1:hs<.60?vec3(.020,.235,.135):hs<.82?vec3(.60,.30,.035):vec3(.38,.055,.030);float pl=smoothstep(g,g+.016,e);
  if(star){float i1=smoothstep(.008,.004,abs(s-R*.66)/1.-.012),i2=step(s,R*.36);c=k;c=mix(c,c2,i1);c=mix(c,mix(vec3(.60,.30,.035),c1,step(.60,hs)*step(hs,.82)),i2);}else c=mix(c2,vec3(.055,.32,.36),smoothstep(.09,.075,length(a-.5)));
  float hn=hash12(floor(p*sc*4.)+3.);c*=(.80+.34*pf(p,22.,3))*(.92+.14*hs);h=mix(.44,.74+.10*pl+(mid-.5)*.11+(hs-.5)*.05+(hn-.5)*.012,st);c=mix(vec3(.40,.37,.31)*(.75+.35*fine),c,st);r=mix(.92,rg+(mid-.5)*.10,st);}
 else if(fam==88){vec2 q=p*sc,i=mod(floor(q),sc),f=fract(q)-.5;vec2 rn=h2(i+sd);float an=(rn.x-.5)*.26;f=mat2(cos(an),sin(an),-sin(an),cos(an))*(f-(h2(i+sd+5.)-.5)*.07);vec2 a=abs(f);float e=(.435-.05*rn.y)-max(a.x,a.y),st=smoothstep(-.02,.03,e),pl=smoothstep(.0,.12,e);float hs=hash12(i+sd+9.);
  vec3 k=hs<.20?c1:hs<.36?vec3(.055,.48,.50):hs<.50?vec3(.82,.80,.72):hs<.62?vec3(.86,.50,.07):hs<.73?vec3(.62,.06,.05):hs<.84?vec3(.10,.42,.13):hs<.93?vec3(.03,.075,.26):vec3(.90,.62,.20);
  h=mix(.40+fine*.08,.68+.18*pl+dot(f,rn-.5)*.22,st);c=mix(c2*(.70+.36*fine),k*(.78+.40*rn.y)*mix(.80,1.,pl),st);m=step(.93,hs)*st;r=mix(.92,m>.5?.22:rg+.05*rn.x,st);}
 else if(fam==89){vec4 t=tlay(p,0,sc);vec2 i=floor(p*sc);float b=mod(i.x+i.y,2.),g=.0036,st=smoothstep(g*.5,g*1.4,t.x),v=vein(p,.050),v2=vein(p+.43,.030);h=mix(.44,.80+(t.y-.5)*.012+tilt(t)*.010,st);c=b>.5?mix(c2*(.93+.09*big),vec3(.34,.34,.36),v*.45+v2*.16):mix(c1*(.8+.6*big),vec3(.55,.52,.46),v*.34+v2*.42);c=mix(vec3(.22,.21,.20),c,st);r=mix(.8,rg+v*.04,st);}
 else if(fam==90){vec2 e2=min(p,1.-p);float e=min(e2.x,e2.y),g=.0034,st=smoothstep(g*.5,g*1.5,e),v=vein(p,.036),v2=vein(p+.31,.012),cl=smoothstep(.35,.75,big);h=mix(.46,.80,st);c=c1*(.86+.22*cl)*(.97+.05*fine);float k=sat(v*.50+v2*.62);c=mix(c,c2,k);c=mix(vec3(.24,.23,.22),c,st);r=mix(.8,rg+k*.05,st);al=.5+.5*st*(1.-k*.85);}
 else if(fam==91){float chip=0.;vec3 k=vec3(0);for(int j=0;j<3;j++){float n=j==0?9.:j==1?17.:33.;vec4 w=pw(p+float(j)*.137,n,.95);float on=step(j==0?.80:j==1?.70:.58,w.z)*smoothstep(.10,.17,w.y-w.x);float u=w.w;vec3 q=u<.26?vec3(.80,.77,.69):u<.46?c2:u<.64?vec3(.52,.27,.10):u<.80?vec3(.34,.11,.07):u<.92?vec3(.16,.25,.19):vec3(.46,.45,.47);q*=.82+.30*fine;if(on>chip){k=q;}chip=max(chip,on);}
  c=mix(c1*(.92+.12*fine)*(.96+.08*big),k,chip);h=.78+chip*.012;r=rg+(1.-chip)*.05+(fine-.5)*.05;al=1.-.5*chip;}
 else if(fam==92){vec2 q=fract(p*sc)-.5;float L=length(q),an=atan(q.y,q.x),dsk=smoothstep(.470,.455,L),rim=smoothstep(.375,.390,L)*dsk;h=.10+dsk*.34+rim*.26;float bd=0.;{float s=an/6.28318*18.,f=(fract(s)-.5)/18.*6.28318*.325;bd=sqrt(max(0.,1.-dot(vec2(f,L-.325),vec2(f,L-.325))/.00050));}
  float tm=0.;for(int j=0;j<3;j++){float a0=float(j)*2.0944+.5;vec2 cc=vec2(cos(a0),sin(a0))*.110;tm=max(tm,smoothstep(.072,.056,length(q-cc)));float th=mod(an-a0,6.28318);float u=th/2.55;if(u<1.)tm=max(tm,smoothstep(.0,.014,.060*pow(1.-u,.75)-abs(L-(.122+.110*u))));}
  h+=bd*.20+tm*.26;float ir=pf(p,5.,3);c=mix(c2,c1,sat(h*1.05))*(.74+.44*mid)*(.88+.24*fine);c=mix(c,c1*1.35,smoothstep(.60,.80,ir)*.30*dsk);c*=mix(.42,1.,dsk);h+=(fine-.5)*.06;r=rg+(1.-dsk)*.4+(mid-.5)*.18;m=mt*dsk;}
 else if(fam==93){vec2 w=(vec2(pf(p,9.,2),pf(p+.4,9.,2))-.5)*.014;vec4 t=tlay(fract(p+w),0,sc);float g=.012,st=smoothstep(g*.55,g*1.7,t.x),pl=smoothstep(g,g+.05,t.x),pt=smoothstep(.70,.80,pf(p,60.,2));h=mix(.18+fine*.16,.62+.18*pl+(mid-.5)*.16+tilt(t)*.06-pt*.14,st);c=mix(c1*vec3(.80,.74,.70),c1*vec3(1.16,1.20,1.22),sat(t.y*.75+(mid-.3)*.5))*(.80+.30*fine);c=mix(c,vec3(.60,.46,.34),smoothstep(.62,.80,big)*.22);c*=mix(.74,1.,pl)*(1.-pt*.35);c=mix(c2*(.66+.4*fine),c,st);r=mix(.95,rg-.10*t.y+(mid-.5)*.12,st);}
 else if(fam==94){vec4 t=tlay(p,0,sc);float g=.0055,st=smoothstep(g*.5,g*1.3,t.x),pl=smoothstep(g,g+.02,t.x),wr=pf(p+(vec2(mid,big)-.5)*.10,11.,4),cr=smoothstep(.016,.004,abs(pf(p+.6,6.,4)-.5))*smoothstep(.50,.62,mid);vec2 lp=abs(fract(p*sc*2.+vec2(t.y*.7,t.y*.3))-.5);float lap=smoothstep(.49,.497,max(lp.x,lp.y));
  h=mix(.46,.76+.08*pl+(wr-.5)*.12+tilt(t)*.05+lap*.012,st);c=c1*(.86+.22*wr)*(1.+lap*.10);c=mix(c,c2,cr);float k=st*(1.-cr);c=mix(vec3(.10,.07,.05),c,st);/* 金屬度低於 0.6：箔面是柔亮的，不套用拋光金屬的鏡面 */m=mt*k;r=mix(.8,rg+(wr-.5)*.22,k);al=.5+.5*k;}
 else if(fam==95){vec2 w=(vec2(pf(p,14.,3),pf(p+.4,14.,3))-.5)*.016;vec4 t=tlay(fract(p+w),3,sc);float g=.010,ch=(pf(p,20.,3)-.5)*.014,st=smoothstep(g*.6,g*1.8,t.x+ch),pl=smoothstep(g,g+.035,t.x+ch),pt=smoothstep(.64,.76,pf(p,44.,3)),ef=smoothstep(.56,.78,big*.6+mid*.4)*.42;
  h=mix(.20+fine*.18,.60+.16*pl+(mid-.5)*.22+(fine-.5)*.12+tilt(t)*.06-pt*.16,st);c=c1*(.66+.52*t.y)*(.78+.42*mid)*(.86+.26*fine)*mix(.78,1.,pl)*(1.-pt*.35);c=mix(c,vec3(.56,.55,.50),ef*.6);c=mix(c2*(.62+.45*fine),c,st);r=mix(.96,rg+(mid-.5)*.1,st);al=.5+.5*st*(1.-ef*.6);}
 else if(fam==96){vec2 g=vec2(p.x+p.y,p.x-p.y)*sc,i=floor(g),f=abs(fract(g)-.5);float d=(.5-max(f.x,f.y))/(sc*1.4142),wd=.040+(mid-.5)*.006,k=sqrt(max(0.,1.-d*d/wd/wd)),on=smoothstep(0.,.35,k),hs=hc(vec2(i.x+i.y+1.,i.x-i.y)/(2.*sc)),nl=smoothstep(.013,.009,abs(length(fract(g)-.5)));
  h=mix(.30+(mid-.5)*.05+(hs-.5)*.02,.34+.60*k+(fine-.5)*.04,on);c=mix(c1*(.72+.50*hs)*(.82+.32*mid),c2*(.88+.14*mid)*(.94+.08*fine),on);c*=mix(1.,.70,smoothstep(wd+.018,wd,d)*(1.-on));r=mix(rg+(mid-.5)*.2,.88,on);}`;
