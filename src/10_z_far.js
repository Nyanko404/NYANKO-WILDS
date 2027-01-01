/* ───── 遠景地形 ─────
   視距以外的世界用四元樹 LOD 畫：
     第 0 級  64 格見方，1 格精度。真正的方塊：地形、樹、鳥居、村莊與玩家改過的地方，和近景用同一套放置函式
     第 1 級 128 格見方，2 格精度；第 2 級 256 格見方，4 格精度。地面加一層「上方物件」（樹冠、屋頂底下是空的）
   越近越細；較細的一級還沒算好時先畫粗的，不會破洞。每塊算好就留著，走動時只補新的，不用整圈重算。
   已載入的區塊用遮罩挖掉；計算分散到很多幀。 */
const FAR_R={low:[0,160,288],medium:[96,208,360],high:[160,304,460],ultra:[224,400,540]};
const farMask=new THREE.DataTexture(new Uint8Array(64*64),64,64,THREE.RedFormat,THREE.UnsignedByteType);farMask.wrapS=farMask.wrapT=THREE.RepeatWrapping;farMask.minFilter=farMask.magFilter=THREE.NearestFilter;farMask.unpackAlignment=1;
/* fp.xyz：以 1/8 單位存的座標；fp.w：朝向 3 位元＋所屬區塊 4＋4 位元＋上方是否有遮蔽 1 位元。fc：染色與貼圖層 */
const farMk=(M,K)=>mat({uniforms:{uAtlasC:blockMat.uniforms.uAtlasC,uMask:u(M),uHk:u(K)},vs:`attribute vec4 fp;attribute vec4 fc;uniform sampler2D uMask;varying vec3 vW,vT;flat varying vec4 vI;void main(){vec3 o=modelMatrix[3].xyz,w=fp.xyz*.125+o;int k=int(fp.w+.5);vW=w;vT=fc.rgb;vI=vec4(floor(fc.a*255.+.5),float(k&7),float(k>>11&1),0.);gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);
 /* 每個面都知道自己屬於哪個區塊；已有近景的整個面在這裡就收掉，像素階段不用丟棄，才能提前做深度剔除 */if(texelFetch(uMask,(ivec2(floor(o.xz/${CHUNK}.+.5))+ivec2(k>>3&15,k>>7&15))&63,0).r>.5)gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+`uniform float uHk;uniform sampler2DArray uAtlasC;varying vec3 vW,vT;flat varying vec4 vI;void main(){float id=vI.x,f=vI.y;
 vec3 n=f<.5?vec3(0,1,0):f<1.5?vec3(1,0,0):f<2.5?vec3(-1,0,0):f<3.5?vec3(0,0,1):f<4.5?vec3(0,0,-1):vec3(0,-1,0);if(f>5.5){n=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(n,vW-uEye)>0.)n=-n;}
 vec3 a;float r=.92,k=0.,cv=mix(1.,.62,vI.z);
 /* 材質與近景同一張，靠 mipmap 自然變平 */vec3 q=mod(vW,${CHUNK}.)/BS,an=abs(n);vec2 uv=an.y>.5?q.xz:an.x>.5?q.zy:q.xy;vec3 g=vW/BS;vec2 gu=an.y>.5?g.xz:an.x>.5?g.zy:g.xy;vec2 d1=dFdx(gu),d2=dFdy(gu);
 bool lf=${[...new Set(Object.keys(names).map(Number).filter(i=>isFoliage(i)).map(i=>TILE_OF[i]))].map(i=>`id==${i}.`).join('||')};if(lf){d1*=2.;d2*=2.;}
 vec4 c=textureGrad(uAtlasC,vec3(uv,id-1.),d1,d2);a=c.rgb*c.rgb*(id>${T.TL_SQ-.5}?mix(vec3(1),vT*1.9922,sat(c.a*2.-1.)):vT*1.9922);vec3 e=vec3(0);if(id==${TILE_OF[BLOCK.LAVA]}.)e=vec3(2.6,.55,.04);
 if(uHk>.5){cv=.25;if(${[BLOCK.GLOWSTONE,BLOCK.SEA_LANTERN].map(i=>`id==${TILE_OF[i]}.`).join('||')})e=a*3.;}
 if(lf){k=1.;a*=.72;n=normalize(n+vec3(0,.6,0));}gout(e,n,n,a*mix(1.,.8,vI.z),cv,r,0.,1.,k);}`}),farMat=farMk(farMask,0);
/* 遠海：和近海用同一支水面著色器（折射、吸收、反射一致），只是沒有起伏的頂點 */
const farWk=M=>mat({side:THREE.DoubleSide,uniforms:{...uOpaque,uMask:u(M)},vs:`attribute vec4 fp;uniform sampler2D uMask;varying vec3 vW,vRel,vN;varying float vWt,vFlat;uniform vec3 uEye;void main(){vec3 o=modelMatrix[3].xyz,w=vec3(fp.x*4.+o.x,${((SEA+.9)*B).toFixed(3)}+o.y,fp.y*4.+o.z);int k=int(fp.z+.5);vW=w;vFlat=w.y;vRel=w-uEye;vN=vec3(0,1,0);vWt=0.;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(w-cameraPosition),1.);
 if(texelFetch(uMask,(ivec2(floor(o.xz/${CHUNK}.+.5))+ivec2(k&15,k>>4&15))&63,0).r>.5)gl_Position=vec4(2.,2.,2.,1.);}`,fs:WATER_FS},{WATER_RT:0,WATER_SSR:0}),farWater=farWk(farMask);
/** 把水面格子（每區塊 n×n 格）併成矩形；W 為 1 表示有水 */
function farSea(W,N,C){const n=CS/C,P=[];for(let cj=0;cj<(N-2)/n;cj++)for(let ci=0;ci<(N-2)/n;ci++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=(cj*n+j+1)*N+ci*n+i+1;if(!W[o])continue;let w=1,h=1;while(i+w<n&&W[o+w])w++;grow:for(;j+h<n;h++)for(let a=0;a<w;a++)if(!W[o+h*N+a])break grow;for(let b=0;b<h;b++)W.fill(0,o+b*N,o+b*N+w);
  const x=(ci*n+i)*C,z=(cj*n+j)*C,X=x+w*C,Z=z+h*C,k=ci|cj<<4;P.push(x,Z,k,0,X,Z,k,0,X,z,k,0,x,z,k,0);}
 if(!P.length)return null;const g=new THREE.BufferGeometry(),q=P.length/16,X=new Uint16Array(q*6);for(let v=0,k=0;v<q*4;v+=4){X[k++]=v;X[k++]=v+1;X[k++]=v+2;X[k++]=v;X[k++]=v+2;X[k++]=v+3;}g.setAttribute('fp',new THREE.BufferAttribute(new Int16Array(P),4));g.setIndex(new THREE.BufferAttribute(X,1));return g;}
/* ── 網格收集 ── */
const FAR_O=[2,4,0,5,1,6,3];/* 順序 -x、-z、+y、斜面、+x、+z、-y */
function farRange(r,s,c,g){const {Q,dn}=g.userData,p=c.position,e=this.position,S=this.userData.S,X=p.x-e.x,Z=p.z-e.z;mdN=0;mdOn=true;if(X<S)mdAdd(Q[0],Q[1]);if(Z<S)mdAdd(Q[1],Q[2]);mdAdd(Q[2],Q[4]);if(X>0)mdAdd(Q[4],Q[5]);if(Z>0)mdAdd(Q[5],Q[6]);if(p.y<dn)mdAdd(Q[6],Q[7]);}
function farRangeEnd(){mdOn=false;}
class FarGeo{
 constructor(){this.p=new Int16Array(1<<17);this.c=new Uint8Array(1<<17);this.n=0;}
 room(){if(this.n*4+16<=this.p.length)return;const g=a=>{const b=new a.constructor(a.length*2);b.set(a);return b;};this.p=g(this.p);this.c=g(this.c);}
 v(x,y,z,w,t,l){const i=this.n++*4,p=this.p,c=this.c;p[i]=x;p[i+1]=y;p[i+2]=z;p[i+3]=w;c[i]=t&255;c[i+1]=t>>8&255;c[i+2]=t>>16;c[i+3]=l;}
 /** 軸對齊的面：f 朝向，(x0..x1, y0..y1, z0..z1) 以格為單位 */
 box(f,x0,y0,z0,x1,y1,z1,w,t,l){this.room();const k=B*8,s=this.n;x0*=k;y0*=k;z0*=k;x1*=k;y1*=k;z1*=k;w|=f;
  if(f===0){this.v(x0,y1,z1,w,t,l);this.v(x1,y1,z1,w,t,l);this.v(x1,y1,z0,w,t,l);this.v(x0,y1,z0,w,t,l);}else if(f===5){this.v(x0,y0,z0,w,t,l);this.v(x1,y0,z0,w,t,l);this.v(x1,y0,z1,w,t,l);this.v(x0,y0,z1,w,t,l);}
  else if(f===1){this.v(x1,y0,z1,w,t,l);this.v(x1,y0,z0,w,t,l);this.v(x1,y1,z0,w,t,l);this.v(x1,y1,z1,w,t,l);}else if(f===2){this.v(x0,y0,z0,w,t,l);this.v(x0,y0,z1,w,t,l);this.v(x0,y1,z1,w,t,l);this.v(x0,y1,z0,w,t,l);}
  else if(f===3){this.v(x0,y0,z1,w,t,l);this.v(x1,y0,z1,w,t,l);this.v(x1,y1,z1,w,t,l);this.v(x0,y1,z1,w,t,l);}else{this.v(x1,y0,z0,w,t,l);this.v(x0,y0,z0,w,t,l);this.v(x0,y1,z0,w,t,l);this.v(x1,y1,z0,w,t,l);}return s;}
 *build(){const g=new THREE.BufferGeometry(),n=this.n,X=n>65535?new Uint32Array(n*1.5):new Uint16Array(n*1.5),P=this.p.slice(0,n*4);
  /* 依朝向排序，背對鏡頭的整組不送（同近景的作法） */const Q=[0,0,0,0,0,0,0,0];let dn=-1e9;for(let v=0;v<n;v+=4){const f=P[v*4+3]&7;Q[FAR_O[f]+1]+=6;if(f===5&&P[v*4+1]>dn)dn=P[v*4+1];}for(let i=1;i<8;i++)Q[i]+=Q[i-1];yield;const W=Q.slice();for(let v=0;v<n;v+=4){const o=FAR_O[P[v*4+3]&7];let k=W[o];W[o]+=6;X[k++]=v;X[k++]=v+1;X[k++]=v+2;X[k++]=v;X[k++]=v+2;X[k++]=v+3;}g.userData.Q=Q;g.userData.dn=dn/8;yield;
  g.setAttribute('fp',new THREE.BufferAttribute(P,4));g.setAttribute('fc',new THREE.BufferAttribute(this.c.slice(0,n*4),4,true));g.setIndex(new THREE.BufferAttribute(X,1));
  let a=1e9,b=-1e9;for(let i=1;i<P.length;i+=4){if(P[i]<a)a=P[i];if(P[i]>b)b=P[i];}g.userData.y=[a/8,b/8];return g;}
}
const farG=new FarGeo(),FNC=66,FYO=-12,FHT=MAX_Y-FYO+1;let farD=null;
const FAR_SKIP=new Uint8Array(512);for(let i=0;i<512;i++)FAR_SKIP[i]=!i||T_PLANT[i]||T_TORCH[i]||i===BLOCK.PETALS||i===BLOCK.VINE?1:0;
const farTint=b=>{const q=b.tintRGB;return Math.min(255,q[0]*128/120)&252|(Math.min(255,q[1]*128/168)&252)<<8|(Math.min(255,q[2]*128/75)&252)<<16;},T_W=0x808080,T_T=BTINT.map(q=>q[0]|q[1]<<8|q[2]<<16);
/** 把樹、村莊、地標、路邊小景與玩家的改動放進 map（和 populateGen 相同的順序） */
function* farPlace(x0,z0,x1,z1,map){const put=(x,y,z,t)=>map.set(x,y,z,t),lo=v=>Math.floor((v-6)/TREE_CELL),hi=v=>Math.floor((v+6)/TREE_CELL);let t=performance.now();const tick=()=>performance.now()-t>.6;
 /* 先把建築的位置與地基高度分批算好（結果會快取），後面放置時就不會一次卡太久 */
 for(let vz=Math.floor((z0-26)/72);vz<=Math.floor((z1+26)/72);vz++)for(let vx=Math.floor((x0-26)/72);vx<=Math.floor((x1+26)/72);vx++){const v=villageSpec(vx,vz);if(tick()){yield;t=performance.now();}if(v)for(let c=-20;c<=20;c++){for(let a=-20;a<=20;a++)column(v.x+a,v.z+c);if(tick()){yield;t=performance.now();}}}
 for(let vz=Math.floor((z0-26)/88);vz<=Math.floor((z1+26)/88);vz++)for(let vx=Math.floor((x0-26)/88);vx<=Math.floor((x1+26)/88);vx++){landmarkSpec(vx,vz);if(tick()){yield;t=performance.now();}}
 if(worldGen>1)for(let cz=Math.floor((z0-8)/ST_C);cz<=Math.floor((z1+8)/ST_C);cz++)for(let cx=Math.floor((x0-8)/ST_C);cx<=Math.floor((x1+8)/ST_C);cx++){siteSpec(cx,cz);if(tick()){yield;t=performance.now();}}
 for(let tz=lo(z0);tz<=hi(z1);tz++)for(let tx=lo(x0);tx<=hi(x1);tx++){const tr=treeCell(tx,tz);if(tr)growTree(tr,map);if(performance.now()-t>.6){yield;t=performance.now();}}
 for(let vz=Math.floor((z0-20)/72);vz<=Math.floor((z1+20)/72);vz++)for(let vx=Math.floor((x0-20)/72);vx<=Math.floor((x1+20)/72);vx++){const v=villageSpec(vx,vz);if(v){buildVillage(v,put,map);yield;}}
 for(let vz=Math.floor((z0-20)/88);vz<=Math.floor((z1+20)/88);vz++)for(let vx=Math.floor((x0-20)/88);vx<=Math.floor((x1+20)/88);vx++){const v=landmarkSpec(vx,vz);if(v){buildLandmark(v,put,map);yield;}}
 if(worldGen>1){for(let z=z0;z<=z1;z+=32){buildSites(x0,z,x1,Math.min(z1,z+15),put,map);yield;}}
 for(const s of pitsNear(x0,z0,x1,z1,13))buildPit(s,put,map);
 for(let cz=Math.floor(z0/CS);cz<=Math.floor(z1/CS);cz++)for(let cx=Math.floor(x0/CS);cx<=Math.floor(x1/CS);cx++){const E=chunkEdits.get(chunkKey(cx,cz));if(E)for(const [k,t] of E){const [x,y,z]=blockCoordinates(k);map.set(x,y,z,t);}}
}
/** 第 0 級：真正的方塊。地面以下只在露出側面時才查地層 */
function* farTile0(X0,Z0){const x0=X0-1,z0=Z0-1,D=farD??new Uint16Array(FNC*FNC*FHT);farD=null;const SOLID=65535,H=new Int16Array(FNC*FNC),M=new Int16Array(FNC*FNC),Lo=new Int16Array(FNC*FNC),Bi=new Array(FNC*FNC),Tn=new Int32Array(FNC*FNC);D.fill(0);let t=performance.now();
 for(let j=0,o=0;j<FNC;j++)for(let i=0;i<FNC;i++,o++){const x=x0+i,z=z0+j,c=computeColumn(x,z),b=BIOMES[c.b],q=o*FHT-FYO,wet=c.h<SEA;let h=c.h;h=Math.max(h,FYO+2);D.fill(SOLID,q+FYO,q+h);D[q+h]=c.l?BLOCK.LAVA:topBlock(x,z,c);if(wet){D.fill(BLOCK.WATER,q+h+1,q+SEA+1);if(b.cold)D[q+SEA]=BLOCK.ICE;}H[o]=Lo[o]=h;M[o]=wet&&b.cold?SEA:h;Bi[o]=c.b;Tn[o]=farTint(b);if((i&7)===7&&performance.now()-t>.6){yield;t=performance.now();}}
 yield;const at=(x,y,z)=>{const i=x-x0,j=z-z0;if(i<0||j<0||i>=FNC||j>=FNC||y<FYO||y>MAX_Y)return 0;const o=j*FNC+i,v=D[o*FHT+y-FYO];return v===SOLID?groundLayer(x,y,z,H[o],Bi[o]):v;};
 yield* farPlace(x0,z0,x0+FNC-1,z0+FNC-1,{get:at,x0,z0,set(x,y,z,v){const i=x-x0,j=z-z0;if(i<0||j<0||i>=FNC||j>=FNC||y<FYO||y>MAX_Y)return;const o=j*FNC+i;D[o*FHT+y-FYO]=v;if(v){if(y>M[o])M[o]=y;}if(y<Lo[o])Lo[o]=y;}});
 const G=farG;G.n=0;const nb=[FNC*0+1,-1,FNC,-FNC],rQ=new Int32Array(FHT),rE=new Int32Array(FHT);const RK=new Int32Array(FHT);t=performance.now();
 for(let j=1;j<FNC-1;j++){rE.fill(-1);for(let i=1;i<FNC-1;i++){const o=j*FNC+i,q=o*FHT-FYO,x=x0+i,z=z0+j,cw=(i-1>>4)<<3|(j-1>>4)<<7,lx=i-1,lz=j-1;let lo=Math.min(H[o],Lo[o]);for(const d of nb)lo=Math.min(lo,H[o+d]+1,Lo[o+d]);lo=Math.max(FYO+1,lo);const last=[-1,-1,-1,-1],lk=[0,0,0,0],ly=[-9,-9,-9,-9];
   for(let y=lo;y<=M[o];y++){let id=D[q+y];if(!id||id===BLOCK.WATER)continue;if(id===SOLID)id=groundLayer(x,y,z,H[o],Bi[o]);if(FAR_SKIP[id])continue;const sh=y<M[o]?1:0;
    if(MODEL[id]){for(const e of modelOf(id,at,x,y,z).q){if(e.b>=0){const n=FACES[e.b].d,a=at(x+n[0],y+n[1],z+n[2]);if(T_OPAQUE[a])continue;}const n=e.n[0],f=n[1]>.95?0:n[0]>.95?1:n[0]<-.95?2:n[2]>.95?3:n[2]<-.95?4:n[1]<-.95?5:6;G.room();for(let k=0;k<4;k++){const p=e.p[k];G.v((lx+p[0])*32,(y+p[1])*32,(lz+p[2])*32,cw|f|sh<<11,e.c[0]|e.c[1]<<8|e.c[2]<<16,e.t);}}continue;}
    const leaf=isFoliage(id),open=v=>v!==SOLID&&!T_OPAQUE[v]&&v!==id&&!(leaf&&isFoliage(v)),tl=l=>TINTED[l]?Tn[o]:T_T[id]??T_W;
    if(y===MAX_Y||open(D[q+y+1])){const l=faceTile(id,FACE_Y),c=tl(l),yi=y-FYO,w=cw|sh<<11,key=l|c<<8^w;/* 同一排相同的頂面併成一長條 */
     if(rE[yi]===lx&&RK[yi]===key&&G.p[rQ[yi]*4+3]===w){const s=rQ[yi]*4;G.p[s+4]+=32;G.p[s+8]+=32;}else rQ[yi]=G.box(0,lx,y,lz,lx+1,y+1,lz+1,w,c,l);rE[yi]=lx+1;RK[yi]=key;}
    if(y>H[o]&&open(D[q+y-1])){const l=faceTile(id,[0,-1,0]);G.box(5,lx,y,lz,lx+1,y+1,lz+1,cw|1<<11,tl(l),l);}
    for(let d=0;d<4;d++){const p=o+nb[d];if(!open(D[p*FHT-FYO+y]))continue;const l=faceTile(id,FACE_X),c=tl(l),s2=y<M[p]?1:0,w=cw|s2<<11,key=l|c<<8^w;
     /* 同一柱相同的側面往上併 */if(ly[d]===y-1&&lk[d]===key){const s=last[d]*4;G.p[s+9]+=32;G.p[s+13]+=32;}else last[d]=G.box(d+1,lx,y,lz,lx+1,y+1,lz+1,w,c,l);ly[d]=y;lk[d]=key;}}
   }if(performance.now()-t>.6){yield;t=performance.now();}}
 const W=new Uint8Array(FNC*FNC);for(let o=0;o<FNC*FNC;o++)W[o]=D[o*FHT-FYO+SEA]===BLOCK.WATER?1:0;farD=D;yield;const g=yield* G.build();g.userData.sea=farSea(W,FNC,1);return g;}
/** 第 1、2 級：高度場加一層上方物件。C＝每格幾個方塊 */
function* farTileN(X0,Z0,C){const N=FNC,x0=X0-C,z0=Z0-C,H=new Int16Array(N*N),I=new Uint16Array(N*N),S=new Uint8Array(N*N),T=new Int32Array(N*N),Hi=new Int16Array(N*N).fill(-99),Lw=new Int16Array(N*N).fill(999),Ui=new Uint16Array(N*N),Ls=new Uint16Array(N*N),Bm=new Uint16Array(N*N),W=new Uint8Array(N*N);let t=performance.now();
 for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++,o++){const x=x0+i*C+(C>>1),z=z0+j*C+(C>>1),c=computeColumn(x,z),b=BIOMES[c.b];T[o]=farTint(b);if(c.h<SEA&&b.cold){H[o]=SEA+1;I[o]=S[o]=BLOCK.ICE;}else{if(c.h<SEA){W[o]=1;c.h=Math.max(c.h,FYO+2);}H[o]=c.h+1;I[o]=c.l?BLOCK.LAVA:topBlock(x,z,c);S[o]=b.under;}if((i&7)===7&&performance.now()-t>.6){yield;t=performance.now();}}
 yield* farPlace(x0,z0,x0+N*C-1,z0+N*C-1,{get:()=>0,x0,z0,set(x,y,z,v){if(FAR_SKIP[v])return;const a=x-x0,b=z-z0;if(a<0||b<0)return;const i=a/C|0,j=b/C|0;if(i>=N||j>=N)return;const o=j*N+i;if(y<H[o]){if(y===H[o]-1&&a%C===C>>1&&b%C===C>>1)I[o]=v;return;}Bm[o]|=1<<(b%C*4+a%C);if(y>=Hi[o]){Hi[o]=y+1;Ui[o]=v;}if(y<Lw[o]){Lw[o]=y;Ls[o]=v;}}});
 /* 細柱子在粗格子裡會變成大方塊，佔的面積太小就不畫 */if(C===4)for(let o=0;o<N*N;o++){let b=Bm[o],n=0;while(b){n+=b&1;b>>=1;}if(n<4)Hi[o]=-99;}
 const G=farG;G.n=0;const nb=[1,-1,N,-N],cpc=CS/C;t=performance.now();
 for(let j=1;j<N-1;j++){let rq=-1,rk=0,re=-1;for(let i=1;i<N-1;i++){const o=j*N+i,lx=(i-1)*C,lz=(j-1)*C,cw=((i-1)/cpc|0)<<3|((j-1)/cpc|0)<<7,h=H[o],has=Hi[o]>h,lw=has?Math.max(h,Lw[o]):0,tl=(l,b)=>TINTED[l]?T[o]:T_T[b]??T_W;
   if(!(has&&lw===h)){const l=faceTile(I[o],FACE_Y),c=tl(l,I[o]),w=cw|(has?1<<11:0),k=l|c<<8^w^h<<20;if(re===i&&rk===k&&G.p[rq*4+3]===w&&G.p[rq*4+1]===h*32){G.p[rq*4+4]+=C*32;G.p[rq*4+8]+=C*32;}else rq=G.box(0,lx,h-1,lz,lx+C,h,lz+C,w,c,l);re=i+1;rk=k;}
   for(let d=0;d<4;d++){const p=o+nb[d],edge=d===0?i===N-2:d===1?i===1:d===2?j===N-2:j===1;/* 不同級相鄰時高度可能對不上，邊緣往下多墊一段 */const q=edge?Math.min(H[p],h-C*2):H[p];
    if(q<h){const l=faceTile(S[o],FACE_X);G.box(d+1,lx,q,lz,lx+C,h,lz+C,cw,tl(l),l);}
    if(has){const ph=Hi[p]>H[p],a=ph?Math.max(H[p],Lw[p]):0,b=ph?Hi[p]:0,l=faceTile(Ui[o],FACE_X),c=tl(l,Ui[o]),Y=Hi[o];if(!ph||a>=Y||b<=lw){G.box(d+1,lx,lw,lz,lx+C,Y,lz+C,cw,c,l);}else{if(b<Y)G.box(d+1,lx,b,lz,lx+C,Y,lz+C,cw,c,l);if(a>lw)G.box(d+1,lx,lw,lz,lx+C,a,lz+C,cw,c,l);}}}
   if(has){const l=faceTile(Ui[o],FACE_Y);G.box(0,lx,Hi[o]-1,lz,lx+C,Hi[o],lz+C,cw,tl(l,Ui[o]),l);if(lw>h){const m=faceTile(Ls[o],FACE_X);G.box(5,lx,lw,lz,lx+C,lw+1,lz+C,cw|1<<11,tl(m,Ls[o]),m);}}}
  if(performance.now()-t>.6){yield;t=performance.now();}}
 yield;const g=yield* G.build();for(let o=0;o<N*N;o++)if(Hi[o]>SEA&&Lw[o]<=SEA)W[o]=0;g.userData.sea=farSea(W,N,C);return g;}
/* ── 選擇與快取 ── */
const farT=new Map(),farDraw=[],farDirty=new Set();let farJob=null,farWant=[],farAt=null,farMaskN=-1,farUse=0,farSel=0;
const farSize=l=>64<<l,farLoaded=(x,z)=>{for(let j=0;j<4;j++)for(let i=0;i<4;i++)if(!chunks.has(chunkKey(x/CS+i,z/CS+j)))return false;return true;};
function farPick(){const R=FAR_R[cfg.farLod]??FAR_R.high,px=player.pos.x/B,pz=player.pos.z/B,W=[],out=[];farUse++;
 const dist=(l,x,z)=>{const s=farSize(l);return Math.hypot(Math.max(x-px,0,px-x-s),Math.max(z-pz,0,pz-z-s));},key=(l,x,z)=>l+','+x+','+z,
 get=(l,x,z)=>{const t=farT.get(key(l,x,z));if(t)t.use=farUse;return t;},want=(l,x,z)=>W.push({l,x,z,p:(l===2?0:1000)+dist(l,x,z)}),
 /* 近景全載入的 64 格區域不需要遠景 */ready=(l,x,z)=>{const t=get(l,x,z);if(!t&&!(l===0&&farLoaded(x,z))){want(l,x,z);return false;}return true;},
 vis=(l,x,z)=>{if(l&&dist(l,x,z)<R[l-1]){const h=farSize(l-1),K=[[x,z],[x+h,z],[x,z+h],[x+h,z+h]];let ok=true;for(const [a,b] of K)if(!ready(l-1,a,b))ok=false;const me=get(l,x,z);if(ok||!me){for(const [a,b] of K)if(ok||get(l-1,a,b))vis(l-1,a,b);if(!ok)want(l,x,z);return;}out.push(me);return;}
  const t=get(l,x,z);if(l===0&&farLoaded(x,z))return;if(!t){want(l,x,z);return;}if(farDirty.has(key(l,x,z)))want(l,x,z);out.push(t);};
 const s=256,r=R[2];for(let z=Math.floor((pz-r)/s)*s;z<=pz+r;z+=s)for(let x=Math.floor((px-r)/s)*s;x<=px+r;x+=s)if(dist(2,x,z)<r)vis(2,x,z);
 for(const t of farDraw)farShow(t,false);farDraw.length=0;for(const t of out){farShow(t,true);farDraw.push(t);}farWant=W.sort((a,b)=>a.p-b.p);
 if(farT.size>220)for(const [k,t] of farT)if(t.use<farUse-2){farDrop(t);farT.delete(k);if(farT.size<=180)break;}
 farAt=[px,pz];farSel=0;}
const farShow=(t,v)=>{t.m.visible=v;if(t.w)t.w.visible=v;};
function farDrop(t){scene.remove(t.m);t.m.geometry.dispose();if(t.w){transparentScene.remove(t.w);t.w.geometry.dispose();}}
function farStore(j,g){const k=j.l+','+j.x+','+j.z,o=farT.get(k);if(o)farDrop(o);const m=new THREE.Mesh(g,farMat),s=farSize(j.l)*B/2,[a,b]=g.userData.y;g.boundingSphere=new THREE.Sphere(new THREE.Vector3(s,(a+b)/2,s),Math.hypot(s,s,(b-a)/2));
 m.position.set(j.x*B,0,j.z*B);m.renderOrder=5;m.matrixAutoUpdate=false;m.updateMatrix();m.updateMatrixWorld(true);m.visible=false;m.userData.S=s*2;m.onBeforeRender=farRange;m.onAfterRender=farRangeEnd;scene.add(m);
 let w=null;const e=g.userData.sea;if(e){w=new THREE.Mesh(e,farWater);e.boundingSphere=new THREE.Sphere(new THREE.Vector3(s,SEA*B,s),s*1.5);w.position.copy(m.position);w.matrixAutoUpdate=false;w.updateMatrix();w.updateMatrixWorld(true);w.renderOrder=1;w.layers.enable(LAYER_WATER);w.visible=false;transparentScene.add(w);g.userData.sea=null;}farT.set(k,{m,w,use:farUse,l:j.l});farDirty.delete(k);farSel=1;}
/** 玩家改了方塊：那一塊遠景等離開後重算 */
const farEdit=(x,z)=>{const X=Math.floor(x/64)*64,Z=Math.floor(z/64)*64,k='0,'+X+','+Z;if(farT.has(k))farDirty.add(k);};
function farReset(){hallReset();farJob=null;farAt=null;farWant=[];farDraw.length=0;farDirty.clear();for(const t of farT.values())farDrop(t);farT.clear();}
const farOn=()=>cfg.farLand&&farDraw.length>0;
function stepFar(ms=1.2){stepHall(ms);U.uWF.value.set(cfg.viewDistance*(cfg.farLand?.55:4),cfg.viewDistance*(cfg.farLand?.85:5));if(!cfg.farLand){for(const t of farDraw)farShow(t,false);farDraw.length=0;farAt=null;return;}
 const px=player.pos.x/B,pz=player.pos.z/B;if(!farAt||farSel||Math.hypot(px-farAt[0],pz-farAt[1])>=12)farPick();
 const t=performance.now();while(performance.now()-t<ms){if(!farJob){const j=farWant.shift();if(!j)break;farJob={...j,it:j.l?farTileN(j.x,j.z,1<<j.l):farTile0(j.x,j.z)};}
  const r=farJob.it.next();if(r.done){const j=farJob;farJob=null;farStore(j,r.value);farPick();}}
 if(farMaskN!==chunkRev){farMaskN=chunkRev;const d=farMask.image.data;d.fill(0);for(const c of chunks.values())d[(c.cz&63)*64+(c.cx&63)]=255;farMask.needsUpdate=true;farSel=1;}}
