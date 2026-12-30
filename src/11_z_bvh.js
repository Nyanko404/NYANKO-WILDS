/* ═════ 兩層加速結構：讓反射光線打得到生物、村民、玩家與手上的武器 ═════
   下層（BLAS）：每個肢體的三角形 BVH，只建一次。上層（TLAS）：每幀只更新肢體的位置。 */
const BVH={w:1024,h:0,a:null,n:0,tex:null,wait:new Set(),lo:0,hi:0,full:false},TL_MAX=512,tlA=new Float32Array(TL_MAX*16),tlTex=new THREE.DataTexture(tlA,4,TL_MAX,THREE.RGBAFormat,THREE.FloatType);
function bvhRoom(n){let h=BVH.h||256;while(h*BVH.w<n)h*=2;if(h===BVH.h)return true;if(h>2048||h>renderer.capabilities.maxTextureSize){BVH.full=true;return false;}
 const a=new Float32Array(h*BVH.w*4);if(BVH.a)a.set(BVH.a);BVH.a=a;BVH.h=h;BVH.tex?.dispose();BVH.tex=new THREE.DataTexture(a,BVH.w,h,THREE.RGBAFormat,THREE.FloatType);BVH.tex.needsUpdate=true;U.uBvh.value=BVH.tex;BVH.lo=BVH.hi=0;return true;}
/** 中位數切割；節點 2 格、三角形 3 格。回傳 [起點, 終點] */
function blasBuild(g){
 const P=g.attributes.position,C=g.attributes.tint,E=g.attributes.blockTransitions,wl=g.attributes.wl,I=g.index?.array,m=(I?I.length:P.count)/3|0;if(!m||m>12000)return null;
 const px=P.array,col=C?.array,cn=C?.normalized?1:255,ids=new Uint32Array(m),ce=new Float32Array(m*3),bb=new Float32Array(m*6);
 for(let t=0;t<m;t++){ids[t]=t;for(let k=0;k<3;k++){let a=1e9,b=-1e9;for(let j=0;j<3;j++){const v=px[(I?I[t*3+j]:t*3+j)*3+k];if(v<a)a=v;if(v>b)b=v;}bb[t*6+k]=a;bb[t*6+3+k]=b;ce[t*3+k]=(a+b)/2;}}
 /* 先算節點數量才知道三角形放哪裡 */const cnt=n=>n<=4?1:1+cnt(n>>1)+cnt(n-(n>>1)),nodes=cnt(m),base=BVH.n,tb=base+nodes*2,end=tb+m*3;if(!bvhRoom(end))return null;const A=BVH.a;let no=base,to=tb;
 const rec=(s,e)=>{const me=no*4;no+=2;let x0=1e9,y0=1e9,z0=1e9,x1=-1e9,y1=-1e9,z1=-1e9;for(let i=s;i<e;i++){const o=ids[i]*6;x0=Math.min(x0,bb[o]);y0=Math.min(y0,bb[o+1]);z0=Math.min(z0,bb[o+2]);x1=Math.max(x1,bb[o+3]);y1=Math.max(y1,bb[o+4]);z1=Math.max(z1,bb[o+5]);}
  const p=1e-4;A[me]=x0-p;A[me+1]=y0-p;A[me+2]=z0-p;A[me+4]=x1+p;A[me+5]=y1+p;A[me+6]=z1+p;
  if(e-s<=4){A[me+7]=to*8+e-s;for(let i=s;i<e;i++){const t=ids[i],q=[0,1,2].map(j=>I?I[t*3+j]:t*3+j),o=to*4,v=q[0]*3;to+=3;let c=0;for(let k=0;k<3;k++){A[o+k]=px[v+k];A[o+4+k]=px[q[1]*3+k]-px[v+k];A[o+8+k]=px[q[2]*3+k]-px[v+k];c=c*256+(col?clamp(Math.round((col[q[0]*4+k]+col[q[1]*4+k]+col[q[2]*4+k])/3*cn),0,255):160);}A[o+3]=c;/* 發光：武器看材質編號，生物存在貼圖座標 */A[o+7]=wl?(wl.array[q[0]]<-.5?3:0):E?E.array[q[0]*4]/255:0;A[o+11]=0;}}
  else{A[me+7]=-1;const dx=x1-x0,dy=y1-y0,dz=z1-z0,k=dx>=dy&&dx>=dz?0:dy>=dz?1:2;ids.subarray(s,e).sort((a,b)=>ce[a*3+k]-ce[b*3+k]);const c=s+(e-s>>1);rec(s,c);rec(c,e);}
  A[me+3]=no;};
 rec(0,m);BVH.lo=Math.min(BVH.lo||base,base);BVH.hi=BVH.n=end;return[base,no];}
/** 只上傳新增的那幾列 */
function bvhUpload(){if(!BVH.hi||!BVH.tex)return;const r0=Math.floor(BVH.lo/BVH.w),r1=Math.ceil(BVH.hi/BVH.w);BVH.lo=BVH.hi=0;const T=renderer.properties.get(BVH.tex);if(!T.__webglTexture||BVH.tex.version!==T.__version){renderer.initTexture(BVH.tex);return;}
 renderer.state.activeTexture(gl.TEXTURE0);renderer.state.bindTexture(gl.TEXTURE_2D,T.__webglTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.texSubImage2D(gl.TEXTURE_2D,0,0,r0,BVH.w,r1-r0,gl.RGBA,gl.FLOAT,BVH.a.subarray(r0*BVH.w*4,r1*BVH.w*4));}
/** 遊戲中遇到新形狀時排隊，每幀最多建 2 個 */
function blasOf(g){const b=g.userData.blas;if(b===undefined)BVH.wait.add(g);return b;}
function blasFlush(ms=2){const t=performance.now();for(const g of BVH.wait){BVH.wait.delete(g);if(g.userData.blas===undefined)g.userData.blas=blasBuild(g);if(performance.now()-t>ms)break;}bvhUpload();}
const blasMat=m=>m===blockMat||m.uniforms?.uKind!==undefined,_im=new THREE.Matrix4(),_bs=new THREE.Sphere(),_el=V3(),_eh=V3(),entList=[];let tlN=0;
function tlasMesh(o,S){if(!o.visible)return;if(o.isMesh&&!o.isInstancedMesh&&blasMat(o.material)&&tlN<TL_MAX){const g=o.userData.low??o.geometry,b=blasOf(g);if(b){const p=camera.position,e=_im.copy(o.matrixWorld).elements;if(!g.boundingSphere)g.computeBoundingSphere();_bs.copy(g.boundingSphere).applyMatrix4(_im);
  if(_bs.radius>0){const x=_bs.center.x-p.x,y=_bs.center.y-p.y,z=_bs.center.z-p.z,r=_bs.radius;S.x0=Math.min(S.x0,x-r);S.y0=Math.min(S.y0,y-r);S.z0=Math.min(S.z0,z-r);S.x1=Math.max(S.x1,x+r);S.y1=Math.max(S.y1,y+r);S.z1=Math.max(S.z1,z+r);
   e[12]-=p.x;e[13]-=p.y;e[14]-=p.z;if(Math.abs(_im.determinant())>1e-9){_im.invert();const q=tlN++*16;for(let i=0;i<3;i++){tlA[q+i*4]=e[i];tlA[q+i*4+1]=e[4+i];tlA[q+i*4+2]=e[8+i];tlA[q+i*4+3]=e[12+i];}tlA[q+12]=b[0];tlA[q+13]=b[1];tlA[q+14]=o.material===blockMat?1:.6;tlA[q+15]=0;}}}}
 for(const c of o.children)tlasMesh(c,S);}
const tlS={x0:0,y0:0,z0:0,x1:0,y1:0,z1:0};
function tlasEnt(root,extra){if(tlN>=TL_MAX-2)return;const h=tlN++,S=tlS;S.x0=S.y0=S.z0=1e9;S.x1=S.y1=S.z1=-1e9;tlasMesh(root,S);if(extra)tlasMesh(extra,S);if(tlN===h+1){tlN--;return;}
 const q=h*16;tlA[q]=(S.x0+S.x1)/2;tlA[q+1]=(S.y0+S.y1)/2;tlA[q+2]=(S.z0+S.z1)/2;tlA[q+3]=((S.x1-S.x0)**2+(S.y1-S.y0)**2+(S.z1-S.z0)**2)/4;tlA[q+12]=tlN;tlA[q+13]=0;tlA[q+14]=-1;
 _el.set(Math.min(_el.x,S.x0),Math.min(_el.y,S.y0),Math.min(_el.z,S.z0));_eh.set(Math.max(_eh.x,S.x1),Math.max(_eh.y,S.y1),Math.max(_eh.z,S.z1));}
/** 每幀更新上層：由近到遠放入，超過容量的遠處物件略過 */
function entStep(){U.uEntN.value=0;if(cfg.refl!=='rtr'&&!cfg.waterRt)return;if(BVH.wait.size)blasFlush();tlN=0;_el.setScalar(1e9);_eh.setScalar(-1e9);const p=camera.position,L=entList;L.length=0;
 for(const m of mobs){m.eD=(m.x-p.x)**2+(m.z-p.z)**2;if(m.eD<25600)L.push(m);}for(const v of villagers.values()){v.eD=(v.x-p.x)**2+(v.z-p.z)**2;if(v.eD<25600)L.push(v);}L.sort((a,b)=>a.eD-b.eD);
 if(body.root.visible)tlasEnt(body.root,body.wg);for(const e of L)tlasEnt(e.root);
 if(!tlN||!BVH.tex)return;U.uTlas.value=tlTex;tlTex.needsUpdate=true;U.uEntLo.value.copy(_el);U.uEntHi.value.copy(_eh);U.uEntN.value=tlN;}
/** 預載：把會用到的形狀先建好 */
function blasPreload(L){for(const g of L)if(g?.attributes?.tint&&g.attributes.position&&g.userData.blas===undefined&&!g.isInstancedBufferGeometry)g.userData.blas=blasBuild(g);bvhUpload();}
