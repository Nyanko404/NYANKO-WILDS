/* ───── 遠景地形 ─────
   視距以外的山海只用一次繪製：每 4 格取一根地形柱，畫成階梯狀的方塊，樹冠用整格的凸起表示。
   已載入的區塊用遮罩挖掉，遮罩邊緣剛好對齊區塊。計算分散到很多幀，不會造成卡頓。 */
/* 兩圈：內圈 2 格一柱、外圈 4 格一柱 */
const FAR_N=128,FAR_LEAF={oak:BLOCK.LEAF,pine:BLOCK.PINE_LEAF,snowpine:BLOCK.SNOW_LEAF,birch:BLOCK.BIRCH_LEAF,jungle:BLOCK.JUNGLE_LEAF,cherry:BLOCK.CHERRY_LEAF,acacia:BLOCK.ACACIA_LEAF,swamp:BLOCK.LEAF,matsu:BLOCK.PINE_LEAF,shroom:BLOCK.MUSHROOM_CAP};
const farMask=new THREE.DataTexture(new Uint8Array(64*64),64,64,THREE.RedFormat,THREE.UnsignedByteType);farMask.wrapS=farMask.wrapT=THREE.RepeatWrapping;farMask.minFilter=farMask.magFilter=THREE.NearestFilter;farMask.unpackAlignment=1;
const farMkM=()=>mat({uniforms:{uAtlasC:blockMat.uniforms.uAtlasC,uMask:u(farMask),uFO:u(V2()),uHole:u(V4(0,0,-1,-1))},vs:`attribute vec4 fp;attribute vec4 fc;uniform vec2 uFO;uniform sampler2D uMask;uniform vec4 uHole;varying vec3 vW,vT;flat varying vec2 vI;void main(){vec3 w=vec3(fp.x+uFO.x,fp.y,fp.z+uFO.y);float f=mod(fp.w,8.),c=floor(fp.w/8.);vW=w;vI=vec2(fc.a,f);vT=fc.rgb;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
 /* 每個面都知道自己屬於哪根地形柱；已有近景的整個面在這裡就收掉，像素階段不用丟棄，才能提前做深度剔除 */vec2 q=w.xz+vec2(mod(c,2.),floor(c/2.))*4.-2.;if(texelFetch(uMask,ivec2(floor(q/${CHUNK}.))&63,0).r>.5||all(greaterThan(q,uHole.xy))&&all(lessThan(q,uHole.zw)))gl_Position=vec4(2.,2.,2.,1.);}`,
 fs:COMMON+GOUT+`uniform sampler2DArray uAtlasC;varying vec3 vW,vT;flat varying vec2 vI;void main(){
 vec3 n=vI.y<.5?vec3(0,1,0):vI.y<1.5?vec3(1,0,0):vI.y<2.5?vec3(-1,0,0):vI.y<3.5?vec3(0,0,1):vec3(0,0,-1);
 float id=floor(vI.x*255.+.5);vec3 a;float r=.92,k=0.;if(id==${BLOCK.WATER}.){a=vec3(.018,.115,.135);r=.16;vec2 s=vec2(sin(vW.x*.21+uTime*.9+sin(vW.z*.13)),cos(vW.z*.19-uTime*.8+sin(vW.x*.11)))*.035;n=normalize(vec3(s.x,1.,s.y));gout(vec3(0),n,vec3(0,1,0),a,1.,r,0.,1.,0.);return;}
 /* 細節只在還看得清楚的距離保留一點深淺 */float m=.80+.40*vnoise(vec2(vW.x+vW.y*.7,vW.z+vW.y*.9)*.23);vec3 c=textureLod(uAtlasC,vec3(.5,.5,id-1.),7.).rgb;a=c*c*vT*1.9922*m;vec3 e=vec3(0);if(id==${BLOCK.LAVA}.)e=vec3(2.6,.55,.04);
 if(vT.b>0.&&(${[...new Set(Object.values(FAR_LEAF))].map(i=>`id==${i}.`).join('||')})){k=1.;a*=.66;n=normalize(n+vec3(0,.6,0));}gout(e,n,n,a,1.,r,0.,1.,k);}`});
const farMk=m=>{const q=new THREE.Mesh(new THREE.BufferGeometry(),m);q.frustumCulled=false;q.renderOrder=5;q.visible=false;q.matrixAutoUpdate=false;scene.add(q);return q;},farMat=farMkM(),farMat2=farMkM();
const farMesh=farMk(farMat),farNear=farMk(farMat2);
let farJob=null,farAt=null,farMaskN=-1;
function* farGen(cx,cz,FAR_C,mesh){const ox=cx-FAR_N*FAR_C/2,oz=cz-FAR_N*FAR_C/2;/* ox,oz：西北角的方塊座標 */
 const N=FAR_N+2,H=new Int16Array(N*N),I=new Uint8Array(N*N),S=new Uint8Array(N*N),T=new Uint8Array(N*N*3);let t=performance.now();
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=ox+(i-1)*FAR_C+(FAR_C>>1),z=oz+(j-1)*FAR_C+(FAR_C>>1),c=computeColumn(x,z),b=BIOMES[c.b],o=j*N+i;let h=(c.h+1)*B,id=c.l?BLOCK.LAVA:topBlock(x,z,c),side=b.under,g=TINTED[id];
  if(c.h<SEA){h=(SEA+.9)*B;id=side=b.cold&&c.b==='frozen_ocean'&&rand2(x,z,411)<.4?BLOCK.ICE:BLOCK.WATER;g=0;}else{const tr=b.tree,L=tr&&FAR_LEAF[tr[0]];if(L&&!c.l&&!c.k&&rand2(x>>2,z>>2,921)<tr[1]*.62){h+=B*(4+Math.floor(rand2(x>>2,z>>2,413)*(tr[0]==='jungle'?6:4))+(rand2(x,z,411)<.3?1:0));id=side=L;g=TINTED[L];}}
  H[o]=h;I[o]=id;S[o]=side;const q=b.tintRGB;T[o*3]=g?Math.min(255,q[0]*128/120):128;T[o*3+1]=g?Math.min(255,q[1]*128/168):128;T[o*3+2]=g?Math.min(255,q[2]*128/75):128;
  if((i&7)===7&&performance.now()-t>1.1){yield;t=performance.now();}}
 yield;let nv=0;for(let j=1;j<=FAR_N;j++)for(let i=1;i<=FAR_N;i++){const o=j*N+i;nv+=4;for(const d of [1,-1,N,-N])if(H[o+d]<H[o])nv+=4;}
 let cx0=0,cz0=0;const P=new Int16Array(nv*4),C=new Uint8Array(nv*4),X=new Uint32Array(nv*1.5);let v=0,k=0;yield;t=performance.now();
 const put=(x,y,z,f,o,id,tint)=>{P[v*4]=x;P[v*4+1]=y;P[v*4+2]=z;P[v*4+3]=f+(x===cx0?8:0)+(z===cz0?16:0);C[v*4]=tint?T[o*3]:128;C[v*4+1]=tint?T[o*3+1]:128;C[v*4+2]=tint?T[o*3+2]:128;C[v*4+3]=id;v++;},quad=()=>{const s=v-4;X[k++]=s;X[k++]=s+1;X[k++]=s+2;X[k++]=s;X[k++]=s+2;X[k++]=s+3;},w=FAR_C*B;
 for(let j=1;j<=FAR_N;j++){for(let i=1;i<=FAR_N;i++){const o=j*N+i,x=(i-1)*w,z=(j-1)*w,y=H[o],a=I[o],s=S[o],lf=a===s;cx0=x;cz0=z;put(x,y,z+w,0,o,a,1);put(x+w,y,z+w,0,o,a,1);put(x+w,y,z,0,o,a,1);put(x,y,z,0,o,a,1);quad();
   let q=H[o+1];if(q<y){put(x+w,q,z+w,1,o,s,lf);put(x+w,q,z,1,o,s,lf);put(x+w,y,z,1,o,s,lf);put(x+w,y,z+w,1,o,s,lf);quad();}q=H[o-1];if(q<y){put(x,q,z,2,o,s,lf);put(x,q,z+w,2,o,s,lf);put(x,y,z+w,2,o,s,lf);put(x,y,z,2,o,s,lf);quad();}
   q=H[o+N];if(q<y){put(x,q,z+w,3,o,s,lf);put(x+w,q,z+w,3,o,s,lf);put(x+w,y,z+w,3,o,s,lf);put(x,y,z+w,3,o,s,lf);quad();}q=H[o-N];if(q<y){put(x+w,q,z,4,o,s,lf);put(x,q,z,4,o,s,lf);put(x,y,z,4,o,s,lf);put(x+w,y,z,4,o,s,lf);quad();}}
  if(performance.now()-t>1.1){yield;t=performance.now();}}
 yield;const g=new THREE.BufferGeometry();g.setAttribute('fp',new THREE.BufferAttribute(P,4));g.setAttribute('fc',new THREE.BufferAttribute(C,4,true));g.setIndex(new THREE.BufferAttribute(X,1));mesh.geometry.dispose();mesh.geometry=g;mesh.material.uniforms.uFO.value.set(ox*B,oz*B);if(FAR_C===2)farMat.uniforms.uHole.value.set(ox*B,oz*B,(ox+FAR_N*2)*B,(oz+FAR_N*2)*B);
}
function* farBoth(cx,cz){yield* farGen(cx,cz,2,farNear);yield* farGen(cx,cz,4,farMesh);}
function farReset(){farJob=null;farAt=null;farMesh.visible=farNear.visible=false;}
const farOn=()=>cfg.farLand&&farMesh.visible;
function stepFar(ms=1.2){if(!cfg.farLand){farMesh.visible=farNear.visible=false;return;}
 const p=player.pos,q=CS*4,cx=Math.round(p.x/B/q)*q,cz=Math.round(p.z/B/q)*q;if(farAt&&!farMesh.visible)farMesh.visible=farNear.visible=true;if(!farJob&&(!farAt||Math.hypot(cx-farAt[0],cz-farAt[1])>=q))farJob={x:cx,z:cz,it:farBoth(cx,cz)};
 if(farJob){const t=performance.now();do{if(farJob.it.next().done){farAt=[farJob.x,farJob.z];farJob=null;farMesh.visible=farNear.visible=true;break;}}while(performance.now()-t<ms);}
 if(farMaskN!==chunkRev){farMaskN=chunkRev;const d=farMask.image.data;d.fill(0);for(const c of chunks.values())d[(c.cz&63)*64+(c.cx&63)]=255;farMask.needsUpdate=true;}}
