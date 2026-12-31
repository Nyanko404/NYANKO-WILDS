/* ───── GPU 程序化 PBR 材質烘焙 ─────
   每個圖磚：家族、主色、次色、參數。高度→法線/凹蝕、粗糙度、金屬度、自發光都由著色器產生。 */
const FAM={soil:0,grass:1,edge:2,rock:3,cobble:4,brick:5,plank:6,bark:7,rings:8,leaf:9,sand:10,metal:11,gem:12,wool:13,glass:14,roof:15,books:16,ore:17,glow:18,torch:19,flame:20,cactus:21,plant:22,crate:23,lava:24,ice:25,smooth:26,snow:27,cap:28,ember:29,tnt:30,wsteel:40,wblade:41,wdamas:42,wpoly:43,wwood:44,wleath:45,wknurl:46,wpaint:47,wlens:48,wcloth:49,wclay:50,...NEW_FAM,...TILE_FAM};
const WM={STEEL:99,BLADE:100,DAMAS:101,POLY:102,WOOD:103,LEATHER:104,BRASS:105,KNURL:106,PAINT:107,LENS:108,CLOTH:109,CLAY:110,GOLD:111,SILVER:112};
const MATDEF={99:['wsteel',0x474a51,0,1,.36,1],100:['wblade',0xe2e6ea,0,1,.17,1],101:['wdamas',0xd9dde2,0x5b6068,1,.2,1],102:['wpoly',0x34363a,0,1,.62],103:['wwood',0x9a5c30,0x4a2812,1,.34],104:['wleath',0x6b4226,0x24140b,1,.62],105:['wblade',0xe0b45c,0,1,.22,1],106:['wknurl',0x2b2c2f,0,1,.58],107:['wpaint',0xd8d8d4,0,1,.5],108:['wlens',0x1a1030,0x0c2a3a,1,.03],109:['wcloth',0x55584f,0x2a2c28,1,.95],110:['wclay',0xd9cfae,0xb3a67e,1,.8],111:['wsteel',0xffc65a,0,1,.24,1],112:['wdamas',0xdfe3e8,0xa9b0ba,1,.16,1],
 /* id:[家族,主色,次色,尺度,粗糙度,金屬度,變體] */
 1:['grass',0x78a84b,0x4f7f2e,1,.86],25:['edge',0x7a5638,0x78a84b,1,.9,0,0],80:['edge',0x7a5638,0xe9f0f4,1,.8,0,1],2:['soil',0x7a5638,0x9a7c5c,1,.95],15:['soil',0x4f4032,0x2e251c,1,.42,0,1],16:['soil',0xa1845f,0xc2ab88,1,.92,0,2],44:['soil',0x8a8580,0xb3ada6,2,.9,0,3],96:['soil',0x74606e,0xa596a4,1,.9,0,4],45:['smooth',0xa3abb8,0x8d95a3,1,.62],
 3:['rock',0x8b8c86,0x63645f,1,.84],64:['rock',0x56555d,0x37363e,1,.78,0,1],43:['rock',0x4e4b51,0x2b292e,1,.82,0,1],36:['rock',0x2c2c31,0x141417,2,.55,0,2],48:['wool',0x64863a,0x8fae52,1,.95,0,1],
 37:['cobble',0x85877e,0x4d4f49,1,.82],65:['cobble',0x3f3b44,0x1c1a20,1,.74],79:['cobble',0x33211d,0xff5a14,1,.8,0,1],38:['brick',0x8f9187,0x5b5d56,2,.8,0,0],39:['brick',0x9c4f3e,0xb8aca0,4,.84,0,1],
 8:['plank',0xb98a52,0x7e5830,4,.62],49:['plank',0xd8bd8b,0xa98a58,4,.6],50:['plank',0x86633c,0x543a20,4,.66],51:['plank',0x5b4029,0x33220f,4,.6],10:['crate',0xa67a48,0x5d4226,1,.6,0,0],18:['crate',0x8f6034,0x4b3018,1,.5,0,1],17:['crate',0x7a5430,0x45301b,1,.55,0,2],
 4:['bark',0x6f5136,0x3a2818,1,.93],69:['bark',0xdcd8cb,0x2e2b28,1,.7,0,1],71:['bark',0x6d5a38,0x3b3420,1,.92,0,2],73:['bark',0x5b3841,0x2f1a20,1,.72,0,3],75:['bark',0x7d6e62,0x463b32,1,.92,0,0],26:['rings',0xc79b62,0x6b4a2c,1,.74],
 5:['leaf',0x68874a,0x33502a,1,.55,0,0],20:['leaf',0x2f6440,0x16331f,1,.62,0,1],70:['leaf',0x92a85a,0x566f30,1,.55,0,0],72:['leaf',0x41763a,0x1d4420,.7,.38,0,2],74:['leaf',0xf6b4cd,0xd1759c,1.2,.6,0,3],76:['leaf',0x93a640,0x5a6a20,1.4,.6,0,0],81:['leaf',0xf0f6fa,0x7f9c94,1,.6,0,4],9:['leaf',0x547f40,0x2a4c22,1,.5,0,5],
 7:['sand',0xdcc78e,0xb89c62,1,.94],77:['sand',0xbf6a34,0x8f4520,1,.94],14:['snow',0xf0f5f9,0xc9d9e8,1,.62],41:['smooth',0xd8c58c,0xb29a62,1,.86,0,1],46:['smooth',0xa76a50,0x7f4a36,1,.82,0,2],83:['smooth',0xb8682f,0x8a4417,1,.82,0,2],40:['smooth',0xeae5dd,0xc9c1b6,1,.22,0,3],85:['bark',0xdccfb6,0xab9b7e,1,.7,0,4],
 27:['metal',0xc9ced2,0x8e959b,1,.24,1,0],28:['metal',0xffcb52,0xb97c18,1,.17,1,0],29:['metal',0xe08a62,0x8e4a30,1,.24,1,0],30:['metal',0xd98a66,0x88492f,1,.26,1,1],31:['metal',0x5fa890,0x8a6a4a,1,.62,.3,2],32:['metal',0x4b4448,0x2a2528,1,.34,1,3],
 33:['gem',0x62dcd6,0xbffaf4,1,.07,0,0],34:['gem',0x24b45c,0x90f0ae,1,.07,0,0],35:['gem',0xb0211f,0xff5a40,1,.2,0,1],42:['gem',0x1a1424,0x4a3568,1,.06,0,2],60:['gem',0x2a4f9e,0x6f93dc,1,.26,0,1],89:['gem',0x8a55c8,0xdab4ff,1,.09,0,0],47:['ice',0x9fd0ea,0xe6f7ff,1,.06],82:['ice',0x74a4de,0xb9dcff,1,.1,0,1],
 52:['wool',0xb03c3c,0x7a2222,1,.96],53:['wool',0x3f5aa8,0x24356e,1,.96],54:['wool',0xe3e1d8,0xb5b2a6,1,.96],12:['glass',0xdfeeee,0x9fc0c4,1,.05],13:['roof',0x46525a,0x252c31,1,.5],55:['books',0x9e7247,0x5a3d22,1,.6],
 61:['ore',0x85867f,0xd8a98a,1,.8,.75,0],62:['ore',0x85867f,0xffcf4a,1,.8,1,0],63:['ore',0x5d5c64,0x6fe8e2,1,.8,0,1],87:['ore',0x85867f,0x1b1b1f,1,.8,0,0],88:['ore',0x85867f,0x35d573,1,.8,0,1],
 56:['glow',0xe8b25a,0xfff0b8,1,.4,0,0],57:['glow',0x9fd8d4,0xeafffb,1,.3,0,1],19:['glow',0x6e5a40,0xffd890,1,.35,.8,2],58:['torch',0x9a6835,0x5c3a1a,1,.85],59:['torch',0x453b33,0x231d18,1,.85],
 66:['flame',0xffc05a,0xff6a1a,1,.9,0,0],67:['flame',0x9cf4ff,0x2fb0ea,1,.9,0,0],68:['flame',0xffb040,0xe8430e,1,.9,0,1],11:['ember',0x2c1b13,0xff6a18,1,.9],21:['cactus',0x4f8f43,0xe8e6c8,1,.6],78:['lava',0x401008,0xff5a10,1,.6],84:['cap',0xb8322c,0xf3e6d6,1,.4],98:['tnt',0xb8382a,0xeae0cf,1,.7],
 22:['plant',0xc2b14a,0x7f9a3a,1,.7,0,0],23:['plant',0x6f9a58,0x7a5a34,1,.7,0,1],90:['plant',0xdc3226,0x3f7a2a,1,.6,0,2],91:['plant',0xf7cf2a,0x4a8a2c,1,.6,0,3],92:['plant',0x6a78ec,0x3f7a2a,1,.6,0,4],93:['plant',0x74a848,0x3f7a2a,1,.6,0,5],94:['plant',0x8a6a42,0x5c4426,1,.9,0,6],95:['plant',0xd23a30,0xe8dcc8,1,.5,0,7],86:['plant',0x5ff0e4,0xbfe8e0,1,.4,0,8],97:['plant',0x5f9a3e,0x35661f,1,.6,0,9],6:['ice',0x2a6f86,0x4fa0b4,1,.05,0,0]};
for(const k in NEW_MAT)MATDEF[k]=NEW_MAT[k];
for(const k in TILE_MAT)MATDEF[k]=TILE_MAT[k];
const bakeFS=COMMON+`
in vec2 vq;layout(location=1) out vec4 oS;layout(location=2) out vec4 oE;
uniform vec4 uD,uC1,uC2;uniform float uId;
#define gx_ 1
vec2 h2(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float sd;
float pn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per)+sd,b=mod(i+1.,per)+sd;return mix(mix(hash12(a),hash12(vec2(b.x,a.y)),f.x),mix(hash12(vec2(a.x,b.y)),hash12(b),f.x),f.y);}
float pf(vec2 p,float per,int o){float s=0.,a=.5,n=0.;for(int i=0;i<o;i++){s+=a*pn(p*per+float(i)*3.7*0.,per);n+=a;per*=2.;a*=.52;sd+=11.3;}sd-=11.3*float(o);return s/n;}
/* 週期 Worley：x=F1、y=F2、zw=細胞雜湊 */
vec4 pw(vec2 p,float per,float j){p*=per;vec2 i=floor(p),f=fract(p);float a=9.,b=9.;vec2 id=vec2(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(x,y),c=mod(i+o,per);vec2 r=o+.5+(h2(c+sd)-.5)*j-f;float d=dot(r,r);if(d<a){b=a;a=d;id=c;}else if(d<b)b=d;}return vec4(sqrt(a),sqrt(b),h2(id+sd+7.));}
float ridge(float n){return 1.-abs(n*2.-1.);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*sat(dot(q,d)/dot(d,d)));}
float pn2(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec2 a=mod(i,per)+sd,b=mod(i+1.,per)+sd;return mix(mix(hash12(a),hash12(vec2(b.x,a.y)),f.x),mix(hash12(vec2(a.x,b.y)),hash12(b),f.x),f.y);}
/* 沿 x 方向拉長的雜訊：拉絲、木紋、刮痕 */
float pa(vec2 p,vec2 per,int o){float s=0.,a=.5,n=0.;for(int i=0;i<o;i++){s+=a*pn2(p*per,per);n+=a;per*=2.;a*=.55;sd+=7.7;}sd-=7.7*float(o);return s/n;}
float scratch(vec2 p){float s=0.;for(int i=0;i<3;i++){float k=float(i);vec2 q=mat2(1.,k-1.,1.-k,1.)*p;float l=pn2(q*vec2(3.,90.)+k*7.,vec2(3.,90.)),m=pn2(q*vec2(5.,5.)+k*3.,vec2(5.));s=max(s,smoothstep(.035,0.,abs(l-.5))*smoothstep(.62,.8,m));}return s;}
${NEW_BAKE_FN}${TILE_BAKE_FN}
void main(){
 gl_FragColor=vec4(0);oS=vec4(0);oE=vec4(0);vec2 p=vq;float idf=uId;
 vec4 D=uD;int fam=int(D.x+.5);float sc=D.y,rg=D.z,vr=floor(D.w+.5);vec3 c1=uC1.rgb,c2=uC2.rgb;float mt=uC1.a;sd=idf*1.37;
 vec3 c=c1,em=vec3(0);float h=.6,r=rg,m=mt,al=1.;
 float fine=pf(p,32.,4),mid=pf(p,8.,4),big=pf(p,3.,4);
 if(fam==0){vec2 q=p+(vec2(pf(p,6.,2),pf(p+.5,6.,2))-.5)*.06;vec4 w=pw(q,vr==3.?7.:9.,.95);vec4 w2=pw(q+.31,vr==3.?15.:21.,.95);float peb=vr==3.?1.:step(.72,w.z);float s1=smoothstep(.62,.2,w.x)*peb,s2=smoothstep(.55,.2,w2.x)*step(vr==3.?.2:.62,w2.z);
  h=.35+mid*.3+fine*.16+s1*.38*(vr==1.?.3:1.)+s2*.14;c=mix(c1*(.62+.7*mid),c2*(.65+.6*w.w),s1*.85);c=mix(c,c2*(.55+.6*w2.w),s2*.6);c*=.75+.5*fine;float cr=smoothstep(.06,.0,abs(pf(p+.2,5.,4)-.5));c*=1.-cr*.35;h-=cr*.12;
  if(vr==1.){float pud=smoothstep(.55,.42,big);h=mix(h,.28,pud);r=mix(.62,.06,pud);c=mix(c,c2*.7,pud*.8);}if(vr==4.){float t=pf(p,48.,2);c=mix(c,c2,smoothstep(.5,.7,t)*.7);h+=t*.1;}}
 else if(fam==1){float s=0.,b=0.;h=0.;for(int k=0;k<4;k++){float a=float(k)*.785+.3;mat2 M=mat2(1.,float(k%2),-float(k/2),1.);vec2 q=M*p;float n=pn(q*vec2(46.,9.)+float(k)*5.,9.*46.);float w=pw(p+float(k)*.17,16.+float(k)*4.,1.).x;float bl=smoothstep(.55,.0,abs(fract(q.x*(22.+float(k)*6.)+pf(p,8.,2)*2.4)-.5)*2.)*(1.-w*.6);h=max(h,bl*(.55+.12*float(k)));}
  float t=sat(h*.75+mid*.4);c=mix(c2*.62,c1*1.18,t);c=mix(c,vec3(.55,.50,.20),smoothstep(.62,.8,pf(p+.4,7.,3))*.35);c*=.72+.56*fine;h=.25+h*.6+mid*.12;}
 else if(fam==2){vec4 w=pw(p,9.,.95);float s1=smoothstep(.55,.2,w.x)*step(.7,w.z);h=.35+mid*.3+fine*.15+s1*.3;c=mix(c1*(.6+.7*mid),vec3(.42,.36,.29)*(.7+.5*w.w),s1*.8)*(.75+.5*fine);
  float bl=fract(p.x*26.),hh=hash12(vec2(floor(p.x*26.),sd)),h3=hash12(vec2(floor(p.x*13.+.5),sd+3.));float len=vr>.5?.24+.12*pf(vec2(p.x,.5),6.,2):.13+.17*hh+.12*h3;float e=1.-p.y;float g=smoothstep(len,len-.02-abs(bl-.5)*(vr>.5?.0:.12),e);vec3 gc=vr>.5?c2*(.86+.2*fine):mix(c2*.5,c2*1.15,sat(e/len*.2+hh*.7+.2))*(.75+.5*fine);c=mix(c,gc,g);h=mix(h,.72+.2*(1.-abs(bl-.5)*2.),g);c*=1.-.45*smoothstep(.05,0.,e-len)*step(len,e);r=mix(r,.7,g);}
 else if(fam==3){vec2 q=p+(vec2(mid,pf(p+.37,8.,3))-.5)*.09;vec4 w=pw(q,3.*sc,1.),w2=pw(q+.13,7.*sc,1.);float e=w.y-w.x,e2=w2.y-w2.x;float cr=smoothstep(.10,.0,e)*smoothstep(.3,.6,pf(p+.7,4.,2)),cr2=smoothstep(.07,0.,e2)*.5*smoothstep(.45,.7,pf(p+.2,5.,2));
  h=.5+(w.z-.5)*.3+(w2.z-.5)*.16+(mid-.5)*.45+(fine-.5)*.2;float str=vr==1.?ridge(pf(vec2(p.x+mid*.08,p.y*1.),1.,1))*0.+sin((p.y*7.+big*1.6)*6.2831)*.5+.5:.5;if(vr==1.)h+=(str-.5)*.22;h-=cr*.42+cr2*.2;
  c=mix(c2,c1,sat(h*1.05+.05))*(.78+.34*w.w)*(.8+.4*fine);c*=1.-cr*.55;c=mix(c,c*vec3(1.06,1.0,.9),smoothstep(.5,.75,big));if(vr==2.){c+=smoothstep(.75,.95,w2.w)*.05;r=mix(.25,.7,fine);}}
 else if(fam==4){vec2 q=p+(vec2(pf(p,6.,3),pf(p+.4,6.,3))-.5)*.07;vec4 w=pw(q,4.,.82);float e=w.y-w.x;float st=smoothstep(.02,.24,e);h=.12+st*(.52+.22*w.z)+(mid-.5)*.22*st+(fine-.5)*.12;c=mix(c2*.55,mix(c2,c1,.45+.55*w.w)*(.72+.5*mid),st)*(.8+.4*fine);r=mix(.95,rg,st);if(vr==1.){em=c2*(1.-st)*1.2+c2*smoothstep(.62,.9,mid)*.25*st;c=mix(vec3(.25,.03,.01),c1*(.6+mid),st);}else c=mix(c,vec3(.23,.29,.12),smoothstep(.58,.75,big)*.35*st);}
 else if(fam==5){float rows=vr==1.?8.:4.,cols=vr==1.?4.:2.;vec2 q=p+(vec2(pf(p,12.,2),pf(p+.3,12.,2))-.5)*.008;float ry=floor(q.y*rows);vec2 b=vec2(q.x*cols+mod(ry,2.)*.5,q.y*rows);vec2 f=fract(b),i=vec2(mod(floor(b.x),cols),ry);vec2 sz=vec2(1./cols,1./rows);vec2 ed=min(f,1.-f)*sz;float e=min(ed.x,ed.y);float st=smoothstep(.004,.022,e);float hr=hash12(i+sd);h=.15+st*(.6+.14*hr)+(mid-.5)*.2*st+(fine-.5)*.13;vec3 mor=vr==1.?c2*.72:c2*.55;float moss=vr==2.?smoothstep(.50,.66,big*.7+mid*.35+(1.-st)*.10):0.;c=mix(mor*(.7+.5*fine),c1*(.68+.5*hr)*(.72+.55*mid),st);if(vr==1.)c*=mix(vec3(1),vec3(1.12,.92,.85),hr);else{float cr=smoothstep(.03,0.,abs(pf(p+hr,5.,3)-.5))*step(.55,hr);h-=cr*.25*st;c*=1.-cr*.45*st;}c*=.85+.3*fine;r=mix(.96,rg,st);c=mix(c,vec3(.10,.17,.035)*(.55+.9*fine),moss*.9);h=mix(h,.55+fine*.4,moss*.7);r=mix(r,.95,moss);}
 else if(fam==6||fam==23){float n=fam==23?4.:sc;float rw=floor(p.y*n);float off=hash12(vec2(rw,sd))*1.;float f=fract(p.y*n);float gx=p.x+off;float kx=fract(gx)-.5,ky=f-.5;float kn=hash12(vec2(rw,sd+9.));float knot=exp(-(kx*kx*60.+ky*ky*22.))*step(.45,kn);
  float wv=pn(vec2(p.x*3.+rw*7.,rw),3.*n);float gr=pa(vec2(p.x+off,p.y+wv*.02+knot*.09),vec2(6.,24.),4);float ring=sin((p.y*n*8.+wv*2.5+knot*9.+off*20.)*3.);float seam=smoothstep(0.,.045,min(f,1.-f));float jx=abs(fract(p.x+off*.8)-.5);float js=smoothstep(.0,.007,jx);seam*=js;
  h=.12+seam*(.62+gr*.14+ring*.035-knot*.12);float tn=.72+.5*hash12(vec2(rw,sd+4.));c=mix(c2,c1,sat(.45+gr*.7+ring*.12-knot*.8))*tn*(.84+.3*fine);c*=mix(.28,1.,seam);r=rg+(.5-gr)*.18;
  vec2 nl=vec2(abs(fract(p.x+off*.8)-.5)-.03,ky);float nail=smoothstep(.008,.004,length(vec2(nl.x,nl.y*.25/1.)))*step(fam==23?9.:0.,1.);c=mix(c,vec3(.08),nail*.8);
  if(fam==23){vec2 q=abs(p-.5);float fr=max(q.x,q.y);float bd=smoothstep(.405,.415,fr);float g2=pf(q.x>q.y?p.yx*vec2(.3,1.):p*vec2(.3,1.),26.,3);h=mix(h*.72,.84+g2*.1,bd);c=mix(c,mix(c2,c1,.35+g2*.6)*(.85+.3*fine),bd);float gap=smoothstep(.012,0.,abs(fr-.41));c*=1.-gap*.7;h-=gap*.2;
   if(vr==1.){float ban=step(abs(p.y-.62),.018);c=mix(c,vec3(.05),ban*.7);float lk=step(abs(p.x-.5),.075)*step(abs(p.y-.60),.10);float hole=smoothstep(.022,.016,length((p-vec2(.5,.59))*vec2(1.,.8)));vec3 gd=vec3(.80,.58,.22);c=mix(c,gd*(.8+.3*fine),lk);m=lk;r=mix(r,.28,lk);h=mix(h,1.,lk);c*=1.-hole*.9;float cor=step(.40,q.x)*step(.40,q.y);c=mix(c,gd*.7,cor);m=max(m,cor);r=mix(r,.34,cor);}
   if(vr==2.){vec2 pn1=abs(p-vec2(.5,.72))-vec2(.27,.15),pn2=abs(p-vec2(.5,.27))-vec2(.27,.15);float pa=min(max(pn1.x,pn1.y),max(pn2.x,pn2.y));float in1=smoothstep(.0,.02,pa);h=mix(.35+gr*.1,h,in1);c*=mix(.8,1.,in1);float kb=smoothstep(.034,.028,length(p-vec2(.86,.48)));m=kb;c=mix(c,vec3(.75,.6,.3),kb);r=mix(r,.25,kb);h=mix(h,1.,kb);}
   if(vr==0.){vec2 g=fract(p*3.)-.5;float ln=smoothstep(.02,.008,min(.5-abs(g.x),.5-abs(g.y)))*(1.-bd);c*=1.-ln*.6;h-=ln*.15;}}}
 else if(fam==7){float wv=pf(p,5.,3);vec2 q=vec2(p.x+(wv-.5)*.09,p.y);float a=pa(q,vec2(16.,4.),4),b=ridge(pa(q+.3,vec2(8.,2.),3));vec4 w=pw(q*vec2(1.,1.)+vec2(0,.0),6.,.9);
  if(vr==1.){float ln=smoothstep(.62,.72,pa(p,vec2(5.,20.),2))*smoothstep(.4,.55,pf(p+.3,4.,2));float pe=smoothstep(.7,.8,pa(p,vec2(6.,12.),3));h=.7+(a-.5)*.12-ln*.2+pe*.1;c=mix(c1*(.86+.2*mid),c2,ln*.92);c=mix(c,vec3(.62,.42,.30),pe*.35);}
  else if(vr==3.){float ln=smoothstep(.55,.7,pa(p,vec2(5.,24.),2));h=.6+a*.16+ln*.16;c=mix(c1*(.7+.5*a),c2*1.5+.06,ln*.7);r=mix(.5,.8,fine);}
  else if(vr==4.){h=.55+a*.35;c=mix(c2,c1,sat(a*1.4))*(.85+.3*fine);}
  else{float gr=smoothstep(.30,.85,b);h=.88-gr*.66+(a-.5)*.4+(fine-.5)*.14;c=mix(c1*1.15,c2*.7,gr)*(.62+.75*a)*(.8+.4*fine);if(vr==2.){float ms=smoothstep(.52,.68,big);c=mix(c,vec3(.17,.26,.07)*(.6+.8*fine),ms*.75);h+=ms*.08;}else c=mix(c,vec3(.25,.29,.17),smoothstep(.6,.78,big)*.3);}}
 else if(fam==8){vec2 q=p-.5+(vec2(big,pf(p+.3,3.,3))-.5)*.07;float d=length(q*vec2(1.,1.06))*2.;float rn=sin(d*52.+mid*3.)*.5+.5;float ck=smoothstep(.035,.0,abs(sin(atan(q.y,q.x)*2.5+big*4.))*d)*smoothstep(.1,.5,d);float bk=smoothstep(.88,.95,max(abs(p.x-.5),abs(p.y-.5))*2.+(mid-.5)*.06);h=.68+rn*.09-ck*.35+(fine-.5)*.1;c=mix(c1*.82,c1*1.12,rn)*(.82+.34*mid)*(1.-ck*.6);c*=mix(1.12,.85,sat(d));c=mix(c,c2*(.6+.6*fine),bk);h=mix(h,.86+.12*mid,bk);}
 else if(fam==9){al=0.;h=.05;c=c2*.25;float n=vr==3.?11.:vr==1.||vr==4.?15.:9.;n=floor(n*sc+.5);for(int k=0;k<4;k++){float kk=float(k);vec2 q=p+vec2(kk*.137,kk*.291);vec2 g=q*n,i0=floor(g);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 i=i0+vec2(x,y),im=mod(i,n);vec2 rr=h2(im+sd+kk*31.);if(rr.x<.20)continue;float a=hash12(im+sd+kk*17.)*6.2831;vec2 d=g-i-.5-(rr-.5)*.8;d=mat2(cos(a),sin(a),-sin(a),cos(a))*d;
    float L=vr==1.||vr==4.?.95:vr==2.?.98:.72,W=vr==1.||vr==4.?.085:vr==2.?.30:vr==3.?.42:.34;float t=d.x/L;float wd=W*(vr==3.?sqrt(max(0.,1.-t*t))*(1.-.25*step(.75,t)):pow(max(0.,1.-t*t),.75)*(1.-.28*t));if(abs(t)<1.&&abs(d.y)<wd){float v=smoothstep(.0,.045,abs(d.y))*.5+.5;float ve=1.-.22*smoothstep(.75,.95,sin((t*9.+abs(d.y)*9.)*2.)*.5+.5);float hh=.34+kk*.17+(1.-abs(d.y)/max(wd,.01))*.1;if(hh>h){h=hh;al=1.;float sh=.55+.17*kk;c=mix(c2,c1,sat(rr.y*.75+kk*.14))*sh*(.7+.4*v)*ve*1.25;if(vr==3.)c=mix(c,vec3(1.,.86,.92),smoothstep(-.2,.9,t)*.5);if(vr==4.)c=mix(vec3(.09,.17,.11)*(.6+.6*rr.y),c1*(.86+.14*rr.x),step(.66,rr.y));}}}}
  if(vr==4.){float k=smoothstep(.40,.52,pf(p,4.,3));al=max(al,step(.25,k));h=mix(h,.82+.12*mid,k);c=mix(c,c1*(.80+.2*fine+.08*mid),k);}
  if(vr==5.){for(int k=0;k<7;k++){vec2 q=h2(vec2(float(k),sd))*.8+.1;float d=length(p-q);if(d<.052){float s=sqrt(max(0.,1.-d*d/.0027));c=mix(vec3(.35,.03,.05),vec3(.85,.10,.14),s);h=.9+.1*s;al=1.;r=.18;}}}
  c*=.86+.28*fine;}
 else if(fam==10){float w=sin((p.y*6.+(pf(p,3.,3)-.5)*1.7+sin(p.x*6.2831)*.12)*6.2831)*.5+.5;h=.38+pow(w,1.4)*.26+(mid-.5)*.18+(fine-.5)*.2;float g=hash12(floor(p*512.));c=mix(c2,c1,sat(.45+w*.35+mid*.35))*(.86+.22*g)*(.9+.2*fine);c=mix(c,c*vec3(.7,.62,.55),step(.985,g));}
 else if(fam==27){h=.5+(big-.5)*.4+(mid-.5)*.25+(fine-.5)*.10;c=mix(c2,c1,sat(.35+h*.9));float g=hash12(floor(p*400.));r=mix(rg,.18,step(.985,g));c*=.96+.06*g;}
 else if(fam==11){vec2 q=vr==1.?fract(p*2.):p;float cells=vr==1.?2.:1.;float e=min(min(q.x,1.-q.x),min(q.y,1.-q.y))/cells;float rim=smoothstep(.0,.03,e);float in2=smoothstep(.09,.105,e);float br=pa(p,vec2(3.,64.),3);float scr=smoothstep(.02,0.,abs(pf(p*vec2(1.,1.)+.3,6.,2)-.5))*.5;h=.25+rim*.55-in2*.12*step(vr,.5)+(br-.5)*.035-scr*.02;c=c1*(.86+.2*br+.1*(mid-.5));c=mix(c2*.5,c,rim);r=rg+(br-.5)*.14+(mid-.5)*.22+scr*.1;
  if(vr==0.){vec2 rv=abs(p-.5)-.40;float rd=length(rv);float ri=smoothstep(.036,.030,rd);h=mix(h,.8+.2*sqrt(max(0.,1.-rd*rd/.0013)),ri);c=mix(c,c1*1.05,ri);}
  if(vr==2.){float pa=smoothstep(.40,.62,pf(p+.6,4.,5));c=mix(c2*(.6+.6*mid),c1*(.7+.55*fine),pa);m=mix(.95,0.,pa);r=mix(.34,.82,pa);h+=pa*.08*mid;}if(vr==3.){float t=pf(p,10.,4);c=c1*(.6+.7*t);r=.28+t*.3;h+=(t-.5)*.2;}}
 else if(fam==12){vec4 w=pw(p,vr==2.?3.:4.,.95);float e=w.y-w.x;vec2 dr=(w.zw-.5);float fc=dot(fract(p*4.)-.5,dr)*.9;h=.55+(w.z-.5)*.5+fc-smoothstep(.05,0.,e)*.18;float t=sat(w.w*.7+fc*.8+.1);c=mix(c1*.55,mix(c1,c2,.55),t);c+=c2*smoothstep(.05,.0,e)*.22;r=rg+fine*.05;float rim=min(min(p.x,1.-p.x),min(p.y,1.-p.y));h=mix(.2,h,smoothstep(0.,.025,rim));if(vr==1.){c*=.75+.5*mid;r+=mid*.15;}if(vr==2.)c=mix(c1,c2,pow(t,3.)*.7);}
 else if(fam==25){float cr=0.;for(int k=0;k<2;k++){vec4 w=pw(p+(vec2(mid,big)-.5)*.10+float(k)*.31,3.+float(k)*3.,1.);cr=max(cr,smoothstep(.05,.0,w.y-w.x)*(1.-.45*float(k)));}h=.7-cr*.12+(big-.5)*.12;c=mix(c1*(.72+.4*big),c2,cr*.65+smoothstep(.55,.8,mid)*.35);float bub=smoothstep(.16,.10,pw(p,13.,1.).x)*step(.6,pf(p,5.,2)+.12);c=mix(c,c2,bub*.7);r=rg+cr*.2+fine*.05;}
 else if(fam==13){if(vr==1.){vec4 w=pw(p,18.,1.);h=.3+smoothstep(.7,0.,w.x)*.5+(mid-.5)*.35;c=mix(c1*.45,c2,sat(h*1.1-.15))*(.75+.5*w.w);}else{vec2 g=p*vec2(12.,12.);float row=floor(g.y);vec2 f=fract(vec2(g.x+mod(row,2.)*.0,g.y))-.5;float v=abs(f.x)*1.1;float k=1.-smoothstep(.0,.55,abs(f.y-v+.28));float st=sin((f.x*sign(f.x)*2.+f.y)*26.)*.5+.5;h=.3+k*.5+st*.07+(fine-.5)*.14;c=mix(c2,c1,sat(k*.8+.2+st*.1))*(.8+.36*fine)*(.88+.24*mid);}}
 else if(fam==14){vec2 q=min(p,1.-p);float e=min(q.x,q.y);float fr=smoothstep(.052,.046,e);h=mix(.5,.9,fr);al=mix(.42,1.,fr);c=mix(c1,c1*.86*(.9+.2*fine),fr);r=mix(.03,.4,fr);}
 else if(fam==15){float rw=floor(p.y*5.);vec2 f=vec2(fract(p.x*4.+mod(rw,2.)*.5),fract(p.y*5.));float id2=hash12(vec2(mod(floor(p.x*4.+mod(rw,2.)*.5),4.),rw)+sd);float cv=1.-pow(abs(f.x-.5)*2.,2.);float lip=smoothstep(.0,.10,f.y+cv*-.0);float ed=smoothstep(.0,.05,min(f.x,1.-f.x));h=.12+(1.-f.y)*.36+cv*.34*ed;h*=.35+.65*lip;c=mix(c2,c1,.35+.65*id2)*(.62+.45*mid)*(.86+.3*fine)*(.5+.5*lip)*(.55+.45*ed);c=mix(c,vec3(.24,.27,.17),smoothstep(.62,.8,big)*.35);}
 else if(fam==16){float sh=fract(p.y*2.);float bd=smoothstep(.10,.09,sh)+smoothstep(.945,.955,sh)+step(max(abs(p.x-.5),0.),.5)*step(.46,abs(p.x-.5));bd=sat(bd);float rw=floor(p.y*2.);float x=p.x*13.+rw*3.3;float bi=floor(x),bf=fract(x);float hr=hash12(vec2(bi,rw+sd));float bh=.66+.24*hash12(vec2(bi,rw+sd+2.));float bk=step(sh,.09+bh*.82)*(1.-bd);vec3 cv=.12+.55*vec3(hash12(vec2(hr,1.)),hash12(vec2(hr,2.)),hash12(vec2(hr,3.)))*vec3(.9,.7,.8);float rd=1.-pow(abs(bf-.5)*2.,3.);float gd=step(abs(sh-.28),.012)+step(abs(sh-.60),.012);h=.08+bk*(.35+rd*.3);c=mix(vec3(.02),cv*(.55+.5*rd)*(.85+.3*fine),bk);c=mix(c,vec3(.7,.52,.2),gd*bk*.8);m=gd*bk*.8;float g=pa(p,vec2(6.,24.),3);c=mix(c,mix(c2,c1,.3+g*.7),bd);h=mix(h,.86+g*.08,bd);}
 else if(fam==17){vec2 q=p+(vec2(mid,pf(p+.37,8.,3))-.5)*.09;vec4 w=pw(q,3.,1.);h=.5+(w.z-.5)*.26+(mid-.5)*.45+(fine-.5)*.18;c=c1*(.55+.5*h)*(.82+.3*w.w)*(.8+.4*fine);m=0.;vec4 k=pw(p+.2,6.,.9);float cl=smoothstep(.50,.62,pf(p+.55,3.,3));float o=smoothstep(.44,.36,k.x)*step(.35,k.z)*cl;float f=dot(fract(p*6.)-.5,k.zw-.5);h=mix(h,.86+f*.35,o);c=mix(c,c2*(.6+.7*k.w+f*.6),o);r=mix(r,vr==1.?.1:.32,o);m=mix(0.,mt,o);if(vr==1.)em=c2*o*.10;float rim=smoothstep(.10,.0,abs(k.x-.42))*step(.35,k.z)*cl*(1.-o);c*=1.-rim*.5;h-=rim*.18;}
 else if(fam==18){if(vr==0.){vec4 w=pw(p,5.,.95);float e=smoothstep(.0,.22,w.y-w.x);h=.2+e*.55+w.z*.15;c=mix(c1*.35,mix(c1,c2,w.w),e);em=mix(vec3(.5,.22,.05),c2*vec3(1.,.82,.5),e*(.35+.65*w.w))*(.4+.6*e);}
  else if(vr==1.){vec2 q=abs(p-.5);float fr=max(q.x,q.y);vec4 w=pw(p,4.,.9);float e=smoothstep(0.,.15,w.y-w.x);float bd=smoothstep(.445,.455,fr);h=mix(.4+e*.3,.88,bd);c=mix(mix(c1,c2,w.w)*(.5+.5*e),vec3(.55,.68,.66)*(.7+.4*mid),bd);em=mix(mix(c1*.4,c2,e*(.4+.6*w.w)),vec3(0),bd);}
  else{vec2 q=abs(p-.5);float fr=max(q.x,q.y);float br=max(smoothstep(.36,.37,fr),smoothstep(.035,.03,min(q.x,q.y)));h=mix(.3,.85+fine*.06,br);c=mix(c2,c1*(.7+.5*mid),br);m=mt*br;r=mix(.15,.36,br);float gl=exp(-dot(p-vec2(.5,.42),p-vec2(.5,.42))*7.);em=mix(vec3(1.,.66,.28)*(.35+.9*gl),vec3(0),br);}}
 else if(fam==19){float g=pa(p,vec2(20.,5.),4);h=.5+g*.4;c=mix(c2,c1,g)*(.8+.4*fine);c*=mix(1.,.3,smoothstep(.72,.95,p.y));}
 else if(fam==20){float n=pf(p*vec2(1.,1.)+.2,5.,4);float t=sat(1.1-p.y*.75+(n-.5)*.9);em=mix(c2*vec3(.9,.45,.2),mix(c1,vec3(1.,.95,.78),smoothstep(.65,1.,t)),smoothstep(.2,.75,t));c=vec3(.01);h=.5;}
 else if(fam==29){vec4 w=pw(p,6.,.9);float e=smoothstep(.0,.16,w.y-w.x);h=.2+e*.6;c=mix(vec3(.05,.01,.0),c1*(.5+.8*mid)+smoothstep(.6,.8,fine)*.18,e);em=c2*(1.-e)*.95+c2*smoothstep(.6,.85,mid)*.5;}
 else if(fam==21){float rb=cos(p.x*6.2831*6.);h=.45+rb*.32+(mid-.5)*.1;c=mix(c1*.45,c1*1.1,rb*.5+.5)*(.8+.35*mid);vec2 g=vec2(p.x*6.,p.y*8.+mod(floor(p.x*6.+.5),2.)*.5);vec2 f=fract(g+vec2(.5,0.))-.5;float s=0.;for(int k=0;k<5;k++){float a=float(k)*1.2566+.4;s=max(s,smoothstep(.05,.02,seg(f,vec2(0),vec2(cos(a),sin(a))*.32)));}c=mix(c,c2,s*.85);h=max(h,s*.98);}
 else if(fam==24){float a=pf(p,4.,5);float k=smoothstep(.4,.62,a);c=mix(c2,c1*.2,k);em=mix(vec3(.46,.15,.014),vec3(.07,.006,0),k);h=k*.6+.2;}
 else if(fam==26){float b=vr==1.?sin((p.y*4.+(mid-.5)*.6)*6.2831)*.5+.5:.5;float vn=smoothstep(.045,0.,abs(pf(p+(vec2(mid,big)-.5)*.2,3.,4)-.5));h=.62+(b-.5)*.14+(mid-.5)*.14+(fine-.5)*(vr==3.?.02:.12);c=mix(c2,c1,sat(.3+b*.35+mid*.65))*(.92+.16*fine);if(vr==3.){c=mix(c1*(.94+.08*big),c2*.86,vn*.55);r=rg+vn*.1;float e=min(min(p.x,1.-p.x),min(p.y,1.-p.y));h*=.7+.3*smoothstep(0.,.02,e);}if(vr==2.){float gz=smoothstep(.5,.8,big);c*=.88+.2*gz;h-=.05*vn;}}
 else if(fam==28){vec4 w=pw(p,3.,.8);float s=smoothstep(.36,.33,w.x)*step(.3,w.z);h=.55+s*.22+(mid-.5)*.12;c=mix(c1*(.7+.45*mid),c2*(.88+.2*fine),s);r=mix(rg,.75,s);}
 else if(fam==30){float bd=step(abs(p.y-.5),.17);float st=fract(p.x*8.)-.5;h=.45+(1.-st*st*4.)*.35;c=c1*(.55+.5*(1.-st*st*4.))*(.85+.3*mid);c=mix(c,c2*(.85+.2*fine),bd);h=mix(h,.92,bd);
  vec2 q=(p-vec2(.5))*vec2(1.,1.);float L=min(min(seg(q,vec2(-.28,.09),vec2(-.10,.09)),seg(q,vec2(-.19,.09),vec2(-.19,-.09))),min(min(seg(q,vec2(-.05,-.09),vec2(-.05,.09)),seg(q,vec2(-.05,.09),vec2(.06,-.09))),seg(q,vec2(.06,-.09),vec2(.06,.09))));L=min(L,min(seg(q,vec2(.11,.09),vec2(.29,.09)),seg(q,vec2(.20,.09),vec2(.20,-.09))));c=mix(c,vec3(.04),smoothstep(.02,.014,L)*bd);}
 else if(fam==22){al=0.;c=c2;h=.5;vec2 q=p-vec2(.5,0.);
  if(vr<2.){float n=vr==0.?7.:6.;for(float k=0.;k<n;k++){float x0=(k+.5)/n-.5,rr=hash12(vec2(k,sd)),t=p.y,hh=.72+.27*rr;float x=x0+(rr-.5)*.22*t*t;float w=(vr==0.?.012:.020)*(1.-t*.4);if(t<hh&&abs(q.x-x)<w){al=1.;c=mix(c2*.6,mix(c1,c2,vr==0.?.4:0.),t)*(.75+.5*rr);h=.6;}
    if(vr==0.){float a=t-hh*.72;if(a>0.&&a<hh*.28){float ww=.03*sin(a/(hh*.28)*3.14)*(1.+.5*sin(a*150.));if(abs(q.x-x)<ww){al=1.;c=c1*(.8+.5*fine);h=.8;}}float la=abs(q.x-x-(t-.3-rr*.2)*.6);if(t>.2+rr*.2&&t<.5+rr*.15&&la<.012){al=1.;c=c2*.9;}}
    else if(rr>.45){float a=(t-hh+.16)/.15;if(a>0.&&a<1.&&abs(q.x-x)<.030*sqrt(sin(a*3.14159))){al=1.;c=vec3(.23,.12,.05)*(.7+.6*fine);h=.9;}}else{float lx=x+(t-.35)*.28*(rr-.2)*4.;if(t>.35&&t<.8&&abs(q.x-lx)<.016*(1.-(t-.35)/.45)){al=1.;c=c1;}}}}
  else if(vr<5.){for(float k=0.;k<3.;k++){float rr=hash12(vec2(k,sd));vec2 tp=vec2((k-1.)*.24+(rr-.5)*.1,.62+.2*rr);float t=sat(p.y/tp.y);float x=mix((k-1.)*.05,tp.x,t*t);if(p.y<tp.y&&abs(q.x-x)<.012){al=1.;c=c2*(.6+.5*t);}for(float s=-1.;s<2.;s+=2.){vec2 d=q-vec2(x,.18+.08*k);d.x*=s;float a=d.x/.16;if(a>0.&&a<1.&&abs(d.y-d.x*.7)<.028*sin(a*3.14)){al=1.;c=c2*(.7+.6*a);}}
    vec2 d=q-tp;float an=atan(d.y,d.x),ln=length(d);float np=vr==3.?13.:vr==2.?4.:6.;float R=(vr==3.?.095:vr==2.?.125:.10)*(.72+.28*abs(cos(an*np*.5+rr*3.)));if(ln<R){al=1.;h=.9-ln*2.;float pt=abs(cos(an*np*.5+rr*3.));c=c1*(.45+.75*ln/R)*(.75+.35*pt)*(.9+.2*fine);if(ln<R*.28)c=vr==2.?vec3(.05,.04,.05):vr==3.?vec3(.85,.45,.06):vec3(.95,.85,.45);}}}
  else if(vr==5.){for(float k=0.;k<7.;k++){float a=(k-3.)*.36;vec2 dr=vec2(sin(a),cos(a));vec2 d=q-vec2(0.,.03);float t=dot(d,dr),s=dot(d,vec2(dr.y,-dr.x))+t*t*.35*sign(a)*step(.01,abs(a));float L=.88-abs(a)*.24;if(t>0.&&t<L){float tt=t/L;float w=.17*sin(pow(tt,.6)*3.1)*(1.-tt*.5);float lf=abs(fract(t*22.-abs(s)*5.)-.5);if(abs(s)<.008||(abs(s)<w&&lf<.34)){al=1.;c=mix(c2*.55,c1*1.1,tt*.6+hash12(vec2(k,3.))*.4)*(.8+.4*fine);h=.5+.1*k*.3;}}}}
  else if(vr==6.){for(float k=0.;k<7.;k++){float a=(k-3.)*.30+(hash12(vec2(k,sd))-.5)*.2;vec2 dr=vec2(sin(a),cos(a));float L=.5+.4*hash12(vec2(k,sd+1.));vec2 e=dr*L;float d=seg(q,vec2(0),e);if(d<.011){al=1.;c=mix(c2,c1,p.y);}for(float s=-1.;s<2.;s+=2.){vec2 b=e*.6;vec2 dd=vec2(sin(a+s*.6),cos(a+s*.6))*.24;if(seg(q,b,b+dd)<.007){al=1.;c=c1*(.8+.4*fine);}}}}
  else if(vr<9.){for(float k=0.;k<3.;k++){float rr=hash12(vec2(k,sd));vec2 tp=vec2((k-1.)*.27,.26+.36*rr);float s=.15+.07*rr;if(p.y<tp.y&&abs(q.x-tp.x)<.034-.012*p.y/tp.y){al=1.;c=c2*(.65+.4*p.y/tp.y);h=.6;}vec2 d=(q-tp)/vec2(s,s*.8);if(d.y>-.12&&dot(d,d)<1.){al=1.;h=.8+.2*(1.-length(d));c=c1*(.5+.6*(d.y+.3))*(.85+.3*mid);if(vr==7.){float sp=smoothstep(.36,.30,pw(q*.9+k*.3,7.,.7).x);c=mix(c,vec3(.9,.86,.8),sp);}else em=c1*(.25+.75*(1.-d.y))*.8;if(d.y<-.02){c*=.6;}}if(vr==8.&&al>0.)em=max(em,c1*.12);}}
  else{for(float k=0.;k<6.;k++){float rr=hash12(vec2(k,sd));float x=(k+.5)/6.-.5+sin(p.y*6.2831*1.+rr*6.)*.03;if(abs(q.x-x)<.007){al=1.;c=c2;}for(float j=0.;j<8.;j++){float y=(j+rr)/8.;float s=mod(j,2.)<.5?1.:-1.;vec2 d=vec2((q.x-x)*s,p.y-y);d.y-=d.x*-.35;float t=d.x/.10;if(t>0.&&t<1.&&abs(d.y)<.030*sin(pow(t,.7)*3.1)){al=1.;c=mix(c2,c1,hash12(vec2(j,k)))*(.7+.5*t);h=.7;}}}}}
 /* ── 武器材質 ── */
 else if(fam==40){float b=pf(p,96.,3),s=scratch(p),w=pf(p,5.,4);h=.55+(b-.5)*.34-s*.22;c=c1*(.72+.5*w)*(.9+.2*b)+s*vec3(.20,.20,.21);r=rg+(w-.5)*.22-s*.1;}
 else if(fam==41){float b=pa(p,vec2(5.,220.),3),s=scratch(p),w=pf(p,4.,4);h=.55+(b-.5)*.42-s*.35;c=c1*(.86+.18*b)*(.9+.2*w);r=rg+(b-.5)*.14+s*.14+smoothstep(.62,.8,w)*.12;}
 else if(fam==42){vec2 q=p+(vec2(pf(p,4.,4),pf(p+.37,4.,4))-.5)*.34;float l=sin(q.y*6.2831*26.+pf(q,6.,3)*13.)*.5+.5;float k=smoothstep(.3,.7,l),b=pa(p,vec2(6.,200.),2);h=.4+k*.42+(b-.5)*.1;c=mix(c2,c1,k)*(.9+.2*b);r=mix(.46,rg,k);}
 else if(fam==43){vec4 w=pw(p,30.,.55);float b=smoothstep(.62,.12,w.x);h=.22+b*.7+(fine-.5)*.06;c=c1*(.7+.45*b)*(.9+.2*fine);r=rg-b*.12;}
 else if(fam==44){float v=pf(p,3.,3);vec2 q=p+vec2(0.,(v-.5)*.16);float g=pa(q,vec2(3.,34.),4),ring=sin(q.y*6.2831*7.+v*9.)*.5+.5,po=smoothstep(.70,.86,pa(q,vec2(18.,150.),2));h=.62+(g-.5)*.4+(ring-.5)*.10-po*.3;c=mix(c2,c1,sat(g*1.1+ring*.35-.2))*(.86+.3*fine)*(1.-po*.55);r=rg+(1.-g)*.12+po*.25;}
 else if(fam==45){vec2 q=p*5.;float a=q.x+q.y,b=q.x-q.y;float f1=abs(fract(a)-.5)*2.,f2=abs(fract(b)-.5)*2.;float ov=step(.5,fract(floor(a)*.5+floor(b)*.5));float s1=smoothstep(.0,.35,1.-f1),s2=smoothstep(0.,.35,1.-f2);float st=mix(s1,s2,ov);float gr=pf(p,70.,3);h=.12+st*.66+(gr-.5)*.22;c=mix(c2*.45,c1,st)*(.72+.5*gr);r=rg+(.5-gr)*.2;}
 else if(fam==46){vec2 g=abs(fract(mat2(.7071,.7071,-.7071,.7071)*p*33.94113)-.5);float k=1.-max(g.x,g.y)*2.;h=.12+k*.84;c=c1*(.62+.55*k)*(.9+.2*fine);r=rg;}
 else if(fam==47){float w=pf(p,7.,4),ch=smoothstep(.655,.675,w*.75+pf(p,38.,3)*.25+.06),s=scratch(p+.21);float o=pf(p,110.,2);ch=max(ch,s*.8);h=.62+(o-.5)*.26-ch*.34;c=mix(c1*(.82+.26*mid),vec3(.42,.42,.43),ch);m=ch;r=mix(rg+(o-.5)*.1,.32,ch);}
 else if(fam==48){h=.5;c=mix(c1,c2,p.y);r=rg;}
 else if(fam==49){vec2 q=p*46.;vec2 i=floor(q),f=fract(q);float o=mod(i.x+i.y,2.);float t=o>.5?sin(f.x*3.14159):sin(f.y*3.14159);h=.15+t*.75;c=mix(c2,c1,t)*(.75+.5*pf(p,20.,3));}
 else if(fam==50){float w=pf(p,9.,4),cr=smoothstep(.05,0.,abs(pf(p,6.,4)-.5));h=.55+(w-.5)*.5-cr*.3+(fine-.5)*.2;c=mix(c2,c1,w*1.2)*(.85+.3*fine)*(1.-cr*.25);}
${NEW_BAKE}${TILE_BAKE}
 /* 1024 級微細節：毛孔、砂粒、纖維 */
 {float mic=pf(p,230.,2)-.5,ks=fam>=84?(rg<.5?.08:.8):fam==14||fam==48||fam==25||fam==20?0.:fam==12?.25:fam==11?.5:1.;h+=mic*.10*ks;c*=1.+mic*.30*ks;r+=mic*.10*ks;}
 h=sat(h);gl_FragColor=vec4(sqrt(sat(c)),al);oS=vec4(0,clamp(r,.03,1.),sat(m),1.-h);oE=vec4(sqrt(sat(em)),1.);
}`;
const normalFS=`precision highp float;in vec2 vq;uniform sampler2D uS;uniform float uTile;
void main(){float T=1./uTile;
 #define H(o) (1.-textureLod(uS,vq+(o)*T,0.).a)
 float h=H(vec2(0)),x=0.,y=0.,a=0.;for(int i=1;i<=4;i++){float s=pow(2.,float(i-1)),w=1./s;w*=i==1?.7:i==4?.9:1.;x+=(H(vec2(-s,0))-H(vec2(s,0)))*w;y+=(H(vec2(0,-s))-H(vec2(0,s)))*w;}
 for(int i=0;i<16;i++){float t=float(i)*.3927,s=uTile*(i%2==0?.014:.042);a+=max(0.,H(vec2(cos(t),sin(t))*s)-h);}
 vec3 n=normalize(vec3(vec2(x,y)*uTile*.0135,1.));gl_FragColor=vec4(n*.5+.5,clamp(1.-a/16.*2.8,.08,1.));}`;
/* 壓縮：在顯示卡上把每個 4×4 區塊編成 BC3（顏色＋透明、AO／粗糙／金屬＋高度）與 BC5（法線） */
const encFS=c=>`precision highp float;precision highp int;precision highp sampler2D;in vec2 vq;uniform sampler2D tC,tS,tN;uniform int uL,uS;
${c?'layout(location=0) out uvec4 o0;layout(location=1) out uvec4 o1;layout(location=2) out uvec4 o2;':'layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;'}
vec4 surf(ivec2 p){vec4 s=texelFetch(tS,p,uL);return vec4(texelFetch(tN,p,uL).a,s.gba);}
${c?`uvec2 bc4(float v[16]){float a=0.,b=1.;for(int i=0;i<16;i++){a=max(a,v[i]);b=min(b,v[i]);}uint A=uint(a*255.+.5),B=uint(b*255.+.5);uvec2 o=uvec2(A|(B<<8),0u);if(A==B)return o;float hi=float(A)/255.,k=7./(float(A)-float(B))*255.;
 for(int i=0;i<16;i++){int t=int(clamp((hi-v[i])*k+.5,0.,7.));uint x=t==0?0u:t==7?1u:uint(t+1);int s=16+i*3;if(s<32){o.x|=x<<uint(s);if(s>29)o.y|=x>>uint(32-s);}else o.y|=x<<uint(s-32);}return o;}
uint p5(vec3 c){uvec3 q=uvec3(clamp(c,0.,1.)*vec3(31.,63.,31.)+.5);return(q.r<<11)|(q.g<<5)|q.b;}
vec3 u5(uint c){return vec3(float(c>>11)/31.,float((c>>5)&63u)/63.,float(c&31u)/31.);}
uvec2 bc1(vec3 v[16]){vec3 m=vec3(0),lo=vec3(1),hi=vec3(0);for(int i=0;i<16;i++){m+=v[i];lo=min(lo,v[i]);hi=max(hi,v[i]);}m/=16.;vec3 ax=hi-lo+1e-4;
 for(int k=0;k<3;k++){vec3 s=vec3(0);for(int i=0;i<16;i++){vec3 d=v[i]-m;s+=d*dot(d,ax);}float l=length(s);if(l<1e-7)break;ax=s/l;}ax=normalize(ax);
 float a=-9.,b=9.;for(int i=0;i<16;i++){float t=dot(v[i]-m,ax);a=max(a,t);b=min(b,t);}float in_=(a-b)/32.;uint A=p5(m+ax*(a-in_)),B=p5(m+ax*(b+in_));vec3 ca=u5(A),cb=u5(B),d=ca-cb;float dd=dot(d,d);uint ix=0u;
 if(dd>0.)for(int i=0;i<16;i++){int t=int(clamp(dot(ca-v[i],d)/dd*3.+.5,0.,3.));ix|=uint(t==0?0:t==3?1:t+1)<<uint(i*2);}return uvec2(A|(B<<16),ix);}
void main(){ivec2 o=ivec2(gl_FragCoord.xy)*4;vec3 a[16],b[16];float c[16],d[16],e[16],f[16];for(int i=0;i<16;i++){ivec2 p=min(o+ivec2(i&3,i>>2),ivec2(uS-1));vec4 q=texelFetch(tC,p,uL),r=surf(p);vec2 n=texelFetch(tN,p,uL).xy;a[i]=q.rgb;c[i]=q.a;b[i]=r.rgb;d[i]=r.a;e[i]=n.x;f[i]=n.y;}
 o0=uvec4(bc4(c),bc1(a));o1=uvec4(bc4(d),bc1(b));o2=uvec4(bc4(e),bc4(f));}`:`void main(){ivec2 p=ivec2(gl_FragCoord.xy);o0=texelFetch(tC,p,uL);o1=surf(p);o2=vec4(texelFetch(tN,p,uL).xy,0.,1.);}`}`;
const fsVS=`varying vec2 vq;void main(){vq=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/* 烘焙著色器依材質家族拆成 6 支：單支小、可平行編譯，不會讓顯示卡程序卡住 */
let atlasM=null;
function atlasMats(){
 if(atlasM)return atlasM;const Q=(fs,uniforms,raw)=>new THREE.ShaderMaterial({vertexShader:fsVS,fragmentShader:fs,uniforms,defines:{TEMPORAL:0},depthTest:false,depthWrite:false,blending:THREE.NoBlending,glslVersion:raw?THREE.GLSL3:null});
 const a=bakeFS.indexOf('\n if(fam==0)')+1,b=bakeFS.indexOf(' /* 1024 級微細節'),seg=bakeFS.slice(a,b).split(/\n(?= else if\(fam==)/),max=seg.reduce((s,q)=>s+q.length,0)/6,groups=[],of={};
 let cur=[],len=0;for(const q of seg){if(len&&len+q.length>max*1.15&&groups.length<5){groups.push(cur);cur=[];len=0;}cur.push(q);len+=q.length;for(const m of q.slice(0,40).matchAll(/fam==(\d+)/g))of[m[1]]=groups.length;}groups.push(cur);
 const un={uD:u(V4()),uC1:u(V4()),uC2:u(V4()),uId:u(0)},bm=groups.map(g=>Q(bakeFS.slice(0,a)+g.map((q,i)=>i?q:q.replace(/^ (else )?/,' ')).join('\n')+'\n'+bakeFS.slice(b),un));
 return atlasM={un,bm,of,nm:Q(normalFS,{uS:u(null),uTile:u(1)}),enc:[0,1].map(c=>Q(encFS(!!c),{tC:u(null),tS:u(null),tN:u(null),uL:u(0),uS:u(1)},true)),cp:Q('precision highp float;in vec2 vq;uniform sampler2D t;uniform float l;void main(){gl_FragColor=textureLod(t,vq,l);}',{t:u(null),l:u(0)})};
}
const quadGeo=new THREE.PlaneGeometry(2,2),quadScene=new THREE.Scene(),quadCam=new THREE.OrthographicCamera(-1,1,1,-1,0,1),quadMesh=new THREE.Mesh(quadGeo,null);quadMesh.frustumCulled=false;quadScene.add(quadMesh);
function drawQuad(m,target,layer){quadMesh.material=m;renderer.setRenderTarget(target??null,layer??0);renderer.render(quadScene,quadCam);}
const atlases={color:null,normals:null,surface:null,emissive:null};
let atlasJob=null,iconCache=new Map(),iconPixels=null,atlasRT=null;
function genMips(tex){const t=renderer.properties.get(tex).__webglTexture;renderer.state.bindTexture(tex.isData3DTexture?gl.TEXTURE_3D:gl.TEXTURE_2D,t);gl.generateMipmap(tex.isData3DTexture?gl.TEXTURE_3D:gl.TEXTURE_2D);}
const S3=gl.getExtension('WEBGL_compressed_texture_s3tc'),RG=gl.getExtension('EXT_texture_compression_rgtc'),AF=gl.getExtension('EXT_texture_filter_anisotropic'),BCOK=!!(S3&&RG);
/** 以原生 WebGL 建立紋理陣列，再包成 three 可用的貼圖物件 */
function rawArray(fmt,size,levels,near,n=LAYERS){const t=new THREE.DataArrayTexture(null,1,1,1),g=gl.createTexture(),A=gl.TEXTURE_2D_ARRAY;renderer.state.activeTexture(gl.TEXTURE0);renderer.state.bindTexture(A,g);gl.texStorage3D(A,levels,fmt,size,size,n);gl.texParameteri(A,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(A,gl.TEXTURE_MAG_FILTER,near?gl.NEAREST:gl.LINEAR);gl.texParameteri(A,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(A,gl.TEXTURE_WRAP_T,gl.REPEAT);if(AF)gl.texParameterf(A,AF.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(AF.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));const p=renderer.properties.get(t);p.__webglTexture=g;p.__webglInit=true;t.free=()=>{gl.deleteTexture(g);};t.gl=g;return t;}
const useArr=t=>{renderer.state.activeTexture(gl.TEXTURE0);renderer.state.bindTexture(gl.TEXTURE_2D_ARRAY,t.gl);};
/** 配置四個紋理陣列（烘焙與讀快取共用） */
function atlasAlloc(tile,pix){const bc=BCOK&&!pix&&tile>=64,levels=bc?Math.log2(tile)-1:Math.log2(tile)+1,es=Math.min(256,tile),F3=S3?.COMPRESSED_RGBA_S3TC_DXT5_EXT,F5=RG?.COMPRESSED_RED_GREEN_RGTC2_EXT,fm=bc?[F3,F3,F5]:[gl.RGBA8,gl.RGBA8,gl.RGBA8],arr=fm.map(f=>rawArray(f,tile,levels,pix)),em=rawArray(gl.RGBA8,es,Math.log2(es)+1,pix,EMI_IDS.length);return{bc,levels,es,fm,arr,em,free(){for(const t of [...arr,em])t.free();}};}
/** 64×64 的圖磚像素轉成畫布（背包圖示用） */
function iconFrom(ib,tl){const c=document.createElement('canvas');c.width=c.height=64;if(tl)c.tm=new Uint8Array(4096);const g=c.getContext('2d'),im=g.createImageData(64,64);for(let j=0;j<64;j++)for(let i=0;i<64;i++){const a=((63-j)*64+i)*4,b=(j*64+i)*4;if(tl)c.tm[b>>2]=Math.max(0,ib[a+3]*2-255);im.data[b]=ib[a];im.data[b+1]=ib[a+1];im.data[b+2]=ib[a+2];im.data[b+3]=ib[a+3]>100?255:0;}g.putImageData(im,0,0);return c;}
/** 染色瓷磚的圖示：依遮罩（取自烘焙結果的透明度）乘上顏色 */
function tintIcon(id,l=faceTile(id,[0,1,0])){const s=tilePixels(l),k=BTINT[id];if(!k||!s.tm)return s;const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),im=s.getContext('2d').getImageData(0,0,64,64),d=im.data;for(let i=0;i<4096;i++){const m=s.tm[i]/255;for(let j=0;j<3;j++)d[i*4+j]=Math.min(255,d[i*4+j]*Math.sqrt(1+(k[j]/128-1)*m));}g.putImageData(im,0,0);return c;}
/** 每一層＝一種材質；一次只烘焙一層，避免畫面停住 */
function* bakeGpuAtlas(tile,style){
 const pix=style==='pixel',A=atlasAlloc(tile,pix),{bc,levels,es,fm,arr,em}=A,sink=bakeOnly?null:acSink(tile,style),opt={minFilter:THREE.LinearMipmapLinearFilter,magFilter:THREE.LinearFilter,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,generateMipmaps:false,depthBuffer:false};
 const rt=new THREE.WebGLMultipleRenderTargets(tile,tile,3,opt),nr=new THREE.WebGLRenderTarget(tile,tile,{...opt,type:THREE.HalfFloatType}),near={minFilter:THREE.NearestFilter,magFilter:THREE.NearestFilter,depthBuffer:false};
 const er=new THREE.WebGLMultipleRenderTargets(bc?tile/4:tile,bc?tile/4:tile,3,bc?{...near,type:THREE.UnsignedIntType,format:THREE.RGBAIntegerFormat,internalFormat:'RGBA32UI'}:near),sr=new THREE.WebGLRenderTarget(es,es,near),ir=new THREE.WebGLRenderTarget(64,64,near);
 const icons=[];let size=16384;for(let l=0;l<levels;l++){const s=tile>>l;size+=(bc?Math.max(1,s/4)**2*16:s*s*4)*3;}
 const hex=v=>{const c=[(v>>16)&255,(v>>8)&255,v&255].map(q=>Math.pow(q/255,2.2));return V4(...c,0);};
 const AM=atlasMats(),{un,nm,cp}=AM,enc=AM.enc[bc?1:0];nm.uniforms.uS.value=rt.texture[1];nm.uniforms.uTile.value=tile;enc.uniforms.tC.value=rt.texture[0];enc.uniforms.tS.value=rt.texture[1];enc.uniforms.tN.value=nr.texture;
 const buf=new Uint32Array(tile*tile/4),ib=new Uint8Array(64*64*4);
 for(let id=1;id<=LAYERS;id++){const m=MATDEF[id];if(!m||bakeOnly&&!bakeOnly.includes(id))continue;const U1=un,bm=AM.bm[AM.of[FAM[m[0]]]];U1.uD.value.set(FAM[m[0]],m[3],m[4],m[6]??0);U1.uC1.value.copy(hex(m[1]));U1.uC1.value.w=m[5]??0;U1.uC2.value.copy(hex(m[2]));U1.uId.value=id;const eL=EMI_IDS.indexOf(id),pk=sink?.ok?new Uint8Array(size+(eL<0?0:es*es*4)):null;let po=0;
  drawQuad(bm,rt);for(const t of rt.texture)genMips(t);drawQuad(nm,nr);genMips(nr.texture);
  for(let l=0;l<levels;l++){const s=tile>>l,n=bc?Math.max(1,s/4):s;enc.uniforms.uL.value=l;enc.uniforms.uS.value=s;er.viewport.set(0,0,n,n);drawQuad(enc,er);
   for(let k=0;k<3;k++){gl.readBuffer(gl.COLOR_ATTACHMENT0+k);useArr(arr[k]);if(bc){const v=buf.subarray(0,n*n*4);gl.readPixels(0,0,n,n,gl.RGBA_INTEGER,gl.UNSIGNED_INT,v);gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,l,0,0,id-1,s,s,1,fm[k],new Uint8Array(v.buffer,0,n*n*16));if(pk){pk.set(new Uint8Array(v.buffer,0,n*n*16),po);po+=n*n*16;}}else{gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,l,0,0,id-1,0,0,s,s);if(pk){gl.readPixels(0,0,s,s,gl.RGBA,gl.UNSIGNED_BYTE,pk.subarray(po,po+=s*s*4));}}}gl.readBuffer(gl.COLOR_ATTACHMENT0);}
  if(eL>=0){cp.uniforms.t.value=rt.texture[2];cp.uniforms.l.value=Math.log2(tile/es);drawQuad(cp,sr);useArr(em);gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,eL,0,0,es,es);if(pk)gl.readPixels(0,0,es,es,gl.RGBA,gl.UNSIGNED_BYTE,pk.subarray(po,po+=es*es*4));}
  if(isTile(id)){cp.uniforms.t.value=rt.texture[0];cp.uniforms.l.value=Math.log2(tile/64);drawQuad(cp,ir);gl.readPixels(0,0,64,64,gl.RGBA,gl.UNSIGNED_BYTE,ib);icons[id]=iconFrom(ib,id>=T.TL_SQ);if(pk)pk.set(ib,po);}
  if(pk)sink.put(id,pk);
  yield id/LAYERS;}
 useArr(em);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);renderer.setRenderTarget(null);for(const o of [rt,nr,er,sr,ir])o.dispose();sink?.done();
 return{color:arr[0],surface:arr[1],normals:arr[2],emissive:em,icons,tile,bc,free:A.free};
}
let atlasK=0,bakeOnly=null;
/** 比較圖磚兩側的落差與內部平均落差，找出上下或左右接不起來的圖案 */
function tileSeams(icons){const X=blockMat.uniforms.uMirX.value,Y=blockMat.uniforms.uMirY.value;X.fill(0);Y.fill(0);for(let id=1;id<256;id++){const c=icons[id];if(!c)continue;const d=c.getContext('2d').getImageData(0,0,64,64).data,f=(x,y,u,v)=>{let s=0;for(let k=0;k<3;k++)s+=Math.abs(d[(y*64+x)*4+k]-d[(v*64+u)*4+k]);return s;};let sx=0,sy=0,ix=0,iy=0;
 for(let i=0;i<64;i++){sy+=f(i,0,i,63);sx+=f(0,i,63,i);for(const j of [8,20,33,47]){iy+=f(i,j,i,j+1)/4;ix+=f(j,i,j+1,i)/4;}}if(sx>3.5*(ix+200))X[id>>5]|=1<<(id&31);if(sy>3.5*(iy+200))Y[id>>5]|=1<<(id&31);}}
function applyAtlas(a){
 const old=atlasRT;atlasRT=a;atlases.color=a.color;atlases.normals=a.normals;atlases.surface=a.surface;atlases.emissive=a.emissive;
 U.uAtlasC.value=a.color;U.uAtlasN.value=a.normals;U.uAtlasS.value=a.surface;U.uAtlasE.value=a.emissive;U.uTileTexel.value=1/a.tile;tileSeams(a.icons);U.uTexLod.value=Math.max(0,Math.log2(a.tile/256));
 if(old&&old!==a)old.free();
 iconCache.clear();iconPixels=null;probeDirty=true;resetHistory();if(uiReady){renderHotbar();if(packOpen)renderBlockCatalog();}
}
/* 沒有 BC 壓縮的裝置（多半是手機）最高 256，避免塞滿記憶體 */
const atlasTile=t=>Math.min(t,renderer.capabilities.maxTextureSize,BCOK?4096:256);let atlasWait=false,atlasId=0;
/** 換材質大小或風格：有快取就讀快取，否則逐層烘焙 */
function startAtlas(tile,style){atlasK=0;tile=atlasTile(tile);const id=++atlasId;atlasJob=bakeGpuAtlas(tile,style);atlasWait=false;
 if(bootN===-1&&cfg.assetCache&&location.hash!=='#dev'){atlasWait=true;acProbe(tile,style).then(h=>h&&id===atlasId?acLoad(tile,style,null,()=>id===atlasId):null).then(a=>{if(!a)return;if(id!==atlasId)return a.free();atlasJob=null;atlasK=1;applyAtlas(a);}).catch(()=>{}).then(()=>{if(id===atlasId)atlasWait=false;});}}
function advanceAtlas(n=1){if(!atlasJob||atlasWait||acS.pend>8)return;for(let i=0;i<n;i++){const r=atlasJob.next();if(r.done){atlasJob=null;applyAtlas(r.value);return;}atlasK=r.value;}}
/* 圖示：自烘焙結果讀回單一圖磚，再畫成等角方塊 */
const tilePixels=id=>atlasRT.icons[id]??atlasRT.icons[3];
/** 玻璃圖示的花紋 */
function glassTile(id){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),st=GLASS_ST[id],[r,q,b]=GLASS_TC[id],a=st===8?.95:st===2?.85:.72,line=(w,s)=>{g.lineWidth=w;g.strokeStyle=s;};g.fillStyle=`rgba(${r},${q},${b},${a})`;g.fillRect(0,0,64,64);
 if(st===3){const P=['#d8323a','#f2cf45','#3466d8','#3fae62','#8a55d0','#f08a2c'];for(let i=0;i<16;i++){const x=i%4*16,y=(i>>2)*16;g.fillStyle=P[(i*7+(i>>2)*3)%6];g.beginPath();g.moveTo(x+2,y+3);g.lineTo(x+14-(i%3),y+1);g.lineTo(x+15,y+13+(i%2));g.lineTo(x+1+(i%3),y+15);g.fill();}line(1.5,'#1c1c20');g.strokeRect(1,1,62,62);}
 else if(st===4){g.fillStyle='#6fa0d8';g.fillRect(0,0,64,64);g.fillStyle='#f7a8c8';line(2,'#2a2028');for(let i=0;i<5;i++){g.save();g.translate(32,32);g.rotate(i*1.2566);g.beginPath();g.ellipse(0,-14,8,13,0,0,7);g.fill();g.stroke();g.restore();}g.fillStyle='#f2cf45';g.beginPath();g.arc(32,32,5,0,7);g.fill();g.strokeRect(1,1,62,62);}
 else if(st===5){const l=g.createLinearGradient(0,0,64,64);['#ff7ac0','#ffd76a','#6affc0','#6ab8ff','#c07aff'].forEach((k,i)=>l.addColorStop(i/4,k));g.fillStyle=l;g.fillRect(0,0,64,64);}
 else if(st===6){line(3,'rgba(255,255,255,.65)');for(let i=0;i<5;i++){g.beginPath();for(let y=0;y<=64;y+=4)g.lineTo(6+i*13+Math.sin(y*.2+i)*3,y);g.stroke();}}
 else if(st===7){line(4,'#f4f8f6');for(const x of [0,32,64])for(const v of [0,1]){g.beginPath();v?(g.moveTo(0,x),g.lineTo(64,x)):(g.moveTo(x,0),g.lineTo(x,64));g.stroke();}}
 else if(st===8){const l=g.createLinearGradient(0,0,64,64);l.addColorStop(0,'#fff');l.addColorStop(.45,'#9fb0c0');l.addColorStop(.55,'#f2f6fa');l.addColorStop(1,'#8896a6');g.fillStyle=l;g.fillRect(0,0,64,64);}
 if(st<3||st>5&&st!==7){line(3,'rgba(255,255,255,.85)');g.strokeRect(2,2,60,60);}return c;}
function blockIcon(id,size=40){
 const el=document.createElement('canvas');el.width=el.height=size*2;el.className='blockicon';el.style.width=el.style.height=size+'px';if(!atlasRT)return el;
 let base=iconCache.get(id);
 if(!base){base=document.createElement('canvas');base.width=base.height=96;const c=base.getContext('2d'),flat=isPlant(id)||isTorch(id)||id===BLOCK.COOKED_BERRY;id=baseOf(id);
  if(id===BLOCK.COOKED_BERRY){c.fillStyle='#a0522d';c.beginPath();c.arc(38,52,18,0,7);c.arc(60,56,16,0,7);c.fill();}
  else if(isTorch(id)){c.drawImage(tilePixels(id),42,30,12,58);const g=c.createRadialGradient(48,24,2,48,24,20);g.addColorStop(0,id===BLOCK.TORCH?'#fff2b8':'#e8ffff');g.addColorStop(.5,id===BLOCK.TORCH?'#ff9a30':'#35c4ea');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(20,0,56,52);}
  else if(flat){c.drawImage(tilePixels(TILE_OF[id]),6,4,84,88);}
  else if(MODEL[id])modelIcon(c,id);
  else{const gt=GLASS_ST[id]?glassTile(id):null,top=gt??tintIcon(id),side=gt??tintIcon(id,faceTile(id,[1,0,0]));const f=(im,a,b,cc,d,e,g,dark)=>{c.setTransform(a,b,cc,d,e,g);c.drawImage(im,0,0);if(dark){c.globalCompositeOperation='source-atop';c.fillStyle=`rgba(0,0,0,${dark})`;c.fillRect(0,0,64,64);c.globalCompositeOperation='source-over';}};
   const k=40/64;f(side,k,k*.5,0,k*1.1,8,26,.18);f(side,k,-k*.5,0,k*1.1,48,46,.42);f(top,k,-k*.5,k,k*.5,8,26,0);c.setTransform(1,0,0,1,0,0);}
  iconCache.set(id,base);}
 el.getContext('2d').drawImage(base,0,0,size*2,size*2);return el;
}
/* 3D 雜訊（可平鋪）：R=Perlin-Worley、G=Worley fBm，用於雲、霧與粒子流場 */
const noise3Tex=(()=>{const N=48,d=new Uint8Array(N*N*N*4);let s=1234567;const R=()=>{s=Math.imul(s,1664525)+1013904223|0;return(s>>>8)/16777216;};
 const pts=[4,8,16].map(c=>({c,p:Float32Array.from({length:c*c*c*3},R)})),lat=[4,8,16].map(c=>({c,p:Float32Array.from({length:c*c*c},R)}));
 const wor=(q,x,y,z)=>{const c=q.c,X=x*c,Y=y*c,Z=z*c,ix=X|0,iy=Y|0,iz=Z|0;let m=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++)for(let e=-1;e<2;e++){const i=(((iz+a+c)%c)*c+((iy+b+c)%c))*c+((ix+e+c)%c),dx=ix+e+q.p[i*3]-X,dy=iy+b+q.p[i*3+1]-Y,dz=iz+a+q.p[i*3+2]-Z,v=dx*dx+dy*dy+dz*dz;if(v<m)m=v;}return 1-Math.min(1,Math.sqrt(m));};
 const val=(q,x,y,z)=>{const c=q.c,X=x*c,Y=y*c,Z=z*c,ix=X|0,iy=Y|0,iz=Z|0,fx=fade(X-ix),fy=fade(Y-iy),fz=fade(Z-iz),g=(a,b,e)=>q.p[(((iz+a)%c)*c+((iy+b)%c))*c+((ix+e)%c)];return mix(mix(mix(g(0,0,0),g(0,0,1),fx),mix(g(0,1,0),g(0,1,1),fx),fy),mix(mix(g(1,0,0),g(1,0,1),fx),mix(g(1,1,0),g(1,1,1),fx),fy),fz);};
 let i=0;for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++,i+=4){const a=x/N,b=y/N,c=z/N,w=wor(pts[0],a,b,c)*.55+wor(pts[1],a,b,c)*.3+wor(pts[2],a,b,c)*.15,p=val(lat[0],a,b,c)*.55+val(lat[1],a,b,c)*.3+val(lat[2],a,b,c)*.15;d[i]=clamp01((p*.62+w*.55-.2)*1.25)*255;d[i+1]=clamp01(w*1.25)*255;d[i+2]=p*255;d[i+3]=255;}
 const t=new THREE.Data3DTexture(d,N,N,N);t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.minFilter=t.magFilter=THREE.LinearFilter;t.needsUpdate=true;return t;})();
U.uNoise3.value=noise3Tex;
