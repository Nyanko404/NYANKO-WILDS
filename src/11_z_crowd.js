/* ───── 群體繪製：同一種生物整群一次畫完 ─────
   每隻動物由 6～17 個會動的部位組成，以前每個部位在每個階段（陰影、場景、位移）各送一次繪圖指令。
   現在把部位合併成一份網格，部位的位置矩陣寫進貼圖，由頂點著色器讀取；畫面與以前相同，指令數只剩幾分之一。
   場景裡原本的部位物件仍保留（圖層清空、不繪製），給光追反射、布娃娃與碰撞使用。 */
const CR_W=384,CR_H=48,CR_MAX=CR_W*CR_H/6,CR_I=64,crowdA=new Float32Array(CR_W*CR_H*4),crowdTex=new THREE.DataTexture(crowdA,CR_W,CR_H,THREE.RGBAFormat,THREE.FloatType),crowdG=new Map(),crowdL=[];let crowdN=0,crowdInit=false;
U.uCrowd.value=crowdTex;
/** 合併一種生物的全部部位；aPart＝部位編號＋1 */
function crowdMerge(parts,low){const L=Object.values(parts).map(p=>low?p[2]:p[1]);let nv=0,ni=0,R=0;Object.values(parts).forEach((p,i)=>{const g=L[i];if(!g.boundingSphere)g.computeBoundingSphere();const c=g.boundingSphere;nv+=g.attributes.position.count;ni+=g.index.count;R=Math.max(R,Math.hypot(...p[0])+c.center.length()+Math.max(0,c.radius));});
 const O={aPart:new THREE.BufferAttribute(new Float32Array(nv),1)};for(const k in L[0].attributes){const a=L[0].attributes[k];O[k]=new THREE.BufferAttribute(new a.array.constructor(nv*a.itemSize),a.itemSize,a.normalized);}
 const I=nv>65535?new Uint32Array(ni):new Uint16Array(ni);let v=0,k=0;L.forEach((g,i)=>{for(const n in g.attributes)O[n].array.set(g.attributes[n].array,v*g.attributes[n].itemSize);const c=g.attributes.position.count,x=g.index.array;O.aPart.array.fill(i+1,v,v+c);for(let j=0;j<x.length;j++)I[k++]=x[j]+v;v+=c;});
 return{at:O,ix:new THREE.BufferAttribute(I,1),R};}
function crowdGroup(key){let G=crowdG.get(key);if(G)return G;const parts=modelCache.get(key),M=[crowdMerge(parts,false),crowdMerge(parts,true)];
 /* 0 完整、1 簡化、2 簡化且不投影 */G=[0,1,2].map(l=>{const q=M[l?1:0],g=new THREE.InstancedBufferGeometry();for(const n in q.at)g.setAttribute(n,q.at[n]);g.setIndex(q.ix);const ia=new THREE.InstancedBufferAttribute(new Float32Array(CR_I*4),4).setUsage(THREE.DynamicDrawUsage);g.setAttribute('iCrowd',ia);g.instanceCount=0;g.boundingSphere=new THREE.Sphere(V3(),1e9);
  const e={g,ia,R:q.R,all:0,vis:0,tail:[]},mk=(mt,s)=>{const m=new THREE.Mesh(g,mt);m.frustumCulled=false;m.matrixAutoUpdate=m.matrixWorldAutoUpdate=false;m.visible=false;/* 主畫面只畫看得到的（排在前面），陰影與倒影畫全部 */m.onBeforeRender=(_r,_s,c)=>{g.instanceCount=c===camera?e.vis:e.all;};s.add(m);return m;};
  e.m=mk(blockMat,scene);if(l<2)e.m.layers.enable(LAYER_SHADOW);velInit();e.v=mk(velMat,velScene[0]);crowdL.push(e);return e;});
 crowdG.set(key,G);return G;}
const _cs=new THREE.Sphere();
function crowdPut(m){const r=m.root;if(!r.visible||!r.parent)return;const G=crowdGroup(m.key)[m.lod],P=m.pl,n=P.length;if(crowdN+n>CR_MAX||G.all>=CR_I)return;
 const W=r.matrixWorld.elements,s=Math.max(Math.hypot(W[0],W[1],W[2]),Math.hypot(W[4],W[5],W[6]));_cs.center.set(W[12],W[13],W[14]);_cs.radius=G.R*s;const vis=_vf.intersectsSphere(_cs);
 /* 上一幀沒有記錄（剛出現）就當作沒有移動 */const old=m.crF===frameNo-1;m.crF=frameNo;let H=m.crH;if(!H||H.length!==n*12)H=m.crH=new Float32Array(n*12);
 let o=crowdN*24;for(let i=0;i<n;i++,o+=24){const q=P[i],e=q.matrixWorld.elements,h=i*12,z=q.visible?1:0;for(let k=0;k<3;k++){const a=e[k]*z,b=e[4+k]*z,c=e[8+k]*z,d=e[12+k],j=o+k*4,w=h+k*4;crowdA[j]=a;crowdA[j+1]=b;crowdA[j+2]=c;crowdA[j+3]=d;
   if(old){crowdA[j+12]=H[w];crowdA[j+13]=H[w+1];crowdA[j+14]=H[w+2];crowdA[j+15]=H[w+3];}else{crowdA[j+12]=a;crowdA[j+13]=b;crowdA[j+14]=c;crowdA[j+15]=d;}H[w]=a;H[w+1]=b;H[w+2]=c;H[w+3]=d;}}
 const u=r.userData,A=G.ia.array;if(vis){/* 看得到的往前排 */const a=G.vis*4,b=G.all*4;if(a!==b)for(let k=0;k<4;k++)A[b+k]=A[a+k];A[a]=crowdN;A[a+1]=u.wet??0;A[a+2]=u.mud??0;A[a+3]=u.foot??-999;G.vis++;}else{const b=G.all*4;A[b]=crowdN;A[b+1]=u.wet??0;A[b+2]=u.mud??0;A[b+3]=u.foot??-999;}
 G.all++;crowdN+=n;}
/** 每幀在所有繪圖之前呼叫一次 */
function crowdStep(){crowdN=0;for(const e of crowdL)e.all=e.vis=0;_vf.setFromProjectionMatrix(_vm.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
 for(const m of mobs)crowdPut(m);for(const v of villagers.values())crowdPut(v);
 for(const e of crowdL){e.m.visible=e.all>0;e.v.visible=e.vis>0;if(e.all)e.ia.needsUpdate=true;}
 if(!crowdN)return;if(!crowdInit){crowdInit=true;crowdTex.needsUpdate=true;renderer.initTexture(crowdTex);return;}
 const t=renderer.properties.get(crowdTex).__webglTexture;if(!t){crowdTex.needsUpdate=true;return;}renderer.state.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);
 gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,CR_W,Math.ceil(crowdN*6/CR_W),gl.RGBA,gl.FLOAT,crowdA);}
