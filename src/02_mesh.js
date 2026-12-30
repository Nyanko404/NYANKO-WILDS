/* ───── 圖集座標 ───── */
const TILE_SIZE=256,ATLAS_COLS=14,ATLAS_WIDTH=TILE_SIZE*16,ATLAS_HEIGHT=TILE_SIZE*16,TILE_PADDING=TILE_SIZE/16,TILE_STRIDE=TILE_SIZE+2*TILE_PADDING;
function tileOrigin(id){const index=id-1;return[(index%ATLAS_COLS)*TILE_STRIDE,ATLAS_HEIGHT-(Math.floor(index/ATLAS_COLS)+1)*TILE_STRIDE];}
const faceDefs=[
 {d:[1,0,0],v:[[1,0,0],[1,1,0],[1,1,1],[1,0,1]]},{d:[-1,0,0],v:[[0,0,1],[0,1,1],[0,1,0],[0,0,0]]},
 {d:[0,1,0],v:[[0,1,1],[1,1,1],[1,1,0],[0,1,0]]},{d:[0,-1,0],v:[[0,0,0],[1,0,0],[1,0,1],[0,0,1]]},
 {d:[0,0,1],v:[[1,0,1],[1,1,1],[0,1,1],[0,0,1]]},{d:[0,0,-1],v:[[0,0,0],[0,1,0],[1,1,0],[1,0,0]]}];
const campfireParts=[
 [BLOCK.DARK_OAK_PLANKS,[.15,.03,.19,.85,.16,.35]],[BLOCK.DARK_OAK_PLANKS,[.15,.03,.65,.85,.16,.81]],[BLOCK.LOG,[.19,.15,.14,.35,.26,.86]],[BLOCK.LOG,[.65,.15,.14,.81,.26,.86]],
 [BLOCK.CAMPFIRE,[.31,.16,.31,.69,.29,.69]],[CAMPFIRE_FLAME,[.29,.26,.39,.44,.58,.56]],[CAMPFIRE_FLAME,[.43,.25,.36,.57,.75,.58]],[CAMPFIRE_FLAME,[.57,.23,.46,.69,.61,.64]],[CAMPFIRE_FLAME,[.48,.27,.58,.59,.49,.72]]];
/* 頂點旗標（blockTransitions.z）：0–15 倒角、16 火焰、32 植物擺動、64 純色實體、128 手持、256 樹葉擺動 */
const F_FLAME=16,F_SWAY=32,F_PLAIN=64,F_HAND=128,F_LEAF=256,F_MUD=512;
/* 會把泥水濺到旁邊方塊的地面 */
const MUDDY=inSet(1,2,7,15,16,44,45,48,77,96);
/** 樹冠底面的位置（四格取一格），供落櫻與落葉使用 */
function leafList(c){const g=c.blocks,L=[],x0=c.cx*CS,z0=c.cz*CS;for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++)for(let i=(z-g.z0)*GW*WORLD_H+(x-g.x0)*WORLD_H,y=1;y<WORLD_H;y++){const t=g.d[i+y];if(t&&FALL_LEAF[t]&&!g.d[i+y-1]&&(x+z*2+y&3)===0)L.push(x,y+MIN_Y,z,t);}return L;}
class Geo{
 constructor(n=4096){this.cap=n;this.n=0;this.ni=0;this.p=new Float32Array(n*3);this.nr=new Int8Array(n*4);this.c=new Uint8Array(n*4);this.uv=new Uint16Array(n*2);this.t=new Uint16Array(n*4);this.i=new Uint32Array(n*2);}
 reset(){this.n=this.ni=0;return this;}
 room(v,i){while(this.n+v>this.cap){const g=a=>{const b=new a.constructor(a.length*2);b.set(a);return b;};this.cap*=2;this.p=g(this.p);this.nr=g(this.nr);this.c=g(this.c);this.uv=g(this.uv);this.t=g(this.t);}
  while(this.ni+i>this.i.length){const b=new Uint32Array(this.i.length*2);b.set(this.i);this.i=b;}}
 vert(x,y,z,nx,ny,nz,r,g,b,ao,u,v,t0,t1,t2,t3){const n=this.n,a=n*3,q=n*4;this.p[a]=x;this.p[a+1]=y;this.p[a+2]=z;this.nr[q]=nx*127;this.nr[q+1]=ny*127;this.nr[q+2]=nz*127;
  this.c[q]=r;this.c[q+1]=g;this.c[q+2]=b;this.c[q+3]=ao*255;this.uv[n*2]=u*65535+.5;this.uv[n*2+1]=v*65535+.5;this.t[q]=t0;this.t[q+1]=t1;this.t[q+2]=t2;this.t[q+3]=t3;this.n++;}
 quad(s,flip){const i=this.i;let k=this.ni;if(flip){i[k++]=s;i[k++]=s+1;i[k++]=s+3;i[k++]=s+1;i[k++]=s+2;i[k++]=s+3;}else{i[k++]=s;i[k++]=s+1;i[k++]=s+2;i[k++]=s;i[k++]=s+2;i[k++]=s+3;}this.ni=k;}
 build(){const g=new THREE.BufferGeometry(),n=this.n;
  g.setAttribute('position',new THREE.BufferAttribute(this.p.slice(0,n*3),3));g.setAttribute('normal',new THREE.BufferAttribute(this.nr.slice(0,n*4),4,true));
  g.setAttribute('tint',new THREE.BufferAttribute(this.c.slice(0,n*4),4,true));g.setAttribute('uv',new THREE.BufferAttribute(this.uv.slice(0,n*2),2,true));
  g.setAttribute('blockTransitions',new THREE.BufferAttribute(this.t.slice(0,n*4),4));
  /* 計數排序：索引依「不透明、樹冠外殼、樹冠內部、其他鏤空、不投影」分組，每個畫面階段只取自己需要的範圍 */
  const I=this.i,m=this.ni,T=this.t,ix=n>65535?new Uint32Array(m):new Uint16Array(m),C=[0,0,0,0,0],grp=f=>f&16?4:!(f&288)?0:(f&258)===256?(f&1?2:1):3;for(let k=0;k<m;k+=3)C[grp(T[I[k]*4+2])]+=3;
  const O=[0,C[0],C[0]+C[1],C[0]+C[1]+C[2],m-C[4]];for(let k=0;k<m;k+=3){const j=grp(T[I[k]*4+2]),o=O[j];O[j]+=3;ix[o]=I[k];ix[o+1]=I[k+1];ix[o+2]=I[k+2];}
  /* [不透明數, 鏤空總數, 樹冠外殼數, 樹冠內部數] */g.userData.cut=C[0]<m?[C[0],C[1]+C[2]+C[3],C[1],C[2]]:null;g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();return g;}
}
const solidGeo=new Geo(32768),glassGeo=new Geo(2048),bgSolid=new Geo(32768),bgGlass=new Geo(2048);
function faceTile(type,normal){
 if((type===BLOCK.GRASS||type===BLOCK.MYCELIUM)&&normal[1]<0)return BLOCK.DIRT;
 if(type===BLOCK.GRASS&&normal[1]===0)return GRASS_EDGE;
 if(type===BLOCK.MYCELIUM&&normal[1]===0)return BLOCK.DIRT;
 if(T_LOG[type]&&normal[1]!==0&&type!==BLOCK.BAMBOO)return LOG_END;
 if(type===BLOCK.CAT&&normal[1]!==0)return T.FUR;
 return TILE_OF[type];
}
const TINTED=inSet(BLOCK.GRASS,GRASS_EDGE,BLOCK.FERN,BLOCK.VINE,BLOCK.LEAF);
const WHITE_TINT=[128,128,128];
/** 生態系草色在 5×5 鄰域內平均，交界處平順過渡；128 為中性值 */
function blendedTint(x,z){let r=0,g=0,b=0,n=0;for(let dz=-4;dz<=4;dz+=4)for(let dx=-4;dx<=4;dx+=4){const t=BIOMES[column(x+dx,z+dz).b].tintRGB;r+=t[0];g+=t[1];b+=t[2];n++;}
 return[Math.min(255,r/n*128/120),Math.min(255,g/n*128/168),Math.min(255,b/n*128/75)];}
const uvOf=(material,u,v)=>{const [tx,ty]=tileOrigin(material);return[(tx+TILE_PADDING+u*TILE_SIZE)/ATLAS_WIDTH,(ty+TILE_PADDING+v*TILE_SIZE)/ATLAS_HEIGHT];};
const TILE_UV=[];for(let id=0;id<=LAYERS;id++)TILE_UV[id]=id?[...uvOf(id,0,0),...uvOf(id,1,1)]:[0,0,0,0];
function faceUvCorner(i,vertex,normal){if(normal[1]===0)return[i<2?0:1,vertex[1]];return[i===0||i===3?0:1,i<2?0:1];}
/* 每個面對應 uv 邊緣（-u,+u,-v,+v）的世界方向 */
for(const f of faceDefs){f.uvc=f.v.map((v,i)=>faceUvCorner(i,v,f.d));const c=[];f.v.forEach((v,i)=>c[f.uvc[i][0]+f.uvc[i][1]*2]=v);const u=c[1].map((q,i)=>q-c[0][i]),w=c[2].map((q,i)=>q-c[0][i]);
 f.edges=[u.map(q=>-q),u,w.map(q=>-q),w];f.axisU=f.d[0]===0?0:1;f.axisV=f.d[2]===0?2:1;}
/* 只有天然地表會互相過渡；磚、木板、金屬保持銳利交界 */
const BLENDS=inSet(1,2,3,7,14,15,16,43,44,45,48,64,77,83,96);
const occl=t=>T_OPAQUE[t]===1||isFoliage(t);
function appendFace(G,x,y,z,type,face,x0,z0,map,shape,tint,sky,extra=0){
 const n=face.d,px=(x-x0)*B,py=y*B,pz=(z-z0)*B,material=faceTile(type,n),uvr=TILE_UV[material],s=G.n;
 let t0=0,t1=0,t2=extra;G.room(4,6);
 if(!shape&&!isFoliage(type)&&!isGlass(type)&&type!==BLOCK.LAVA){const til=[0,0,0,0];
  for(let i=0;i<4;i++){const e=face.edges[i],nb=map.get(x+e[0],y+e[1],z+e[2]);
   if(!T_OPAQUE[nb]&&!isFoliage(nb))t2|=1<<i;
   else if(BLENDS[type]&&BLENDS[nb]){const c=faceTile(nb,n);if(c!==material&&!T_OPAQUE[map.get(x+e[0]+n[0],y+e[1]+n[1],z+e[2]+n[2])])til[i]=c;}}
  /* 泥痕：牆腳緊鄰泥土，或同平面旁邊就是泥土 */if(!MUDDY[type]){if(n[1]===0&&MUDDY[map.get(x+n[0],y-1,z+n[2])])t2|=F_MUD;for(let i=0;i<4;i++){const e=face.edges[i];if(MUDDY[map.get(x+e[0],y+e[1],z+e[2])])t2|=1024<<i;}}
  t0=til[0]+128*til[1];t1=til[2]+128*til[3];}
 const lit=[1,1,1,1],cx=x+n[0],cy=y+n[1],cz=z+n[2];
 for(let i=0;i<4;i++){const v=face.v[i];
  const dy=shape?mix(shape[1],shape[4],v[1]):v[1],dx=shape?mix(shape[0],shape[3],v[0])+(shape[6]??0)*dy:v[0],dz=shape?mix(shape[2],shape[5],v[2])+(shape[7]??0)*dy:v[2];
  if(!shape){const a=[0,0,0],b=[0,0,0];a[face.axisU]=v[face.axisU]?1:-1;b[face.axisV]=v[face.axisV]?1:-1;
   const su=occl(map.get(cx+a[0],cy+a[1],cz+a[2])),sv=occl(map.get(cx+b[0],cy+b[1],cz+b[2]));
   lit[i]=1-(su&&sv?3:su+sv+occl(map.get(cx+a[0]+b[0],cy+a[1]+b[1],cz+a[2]+b[2])))*.22;}
  const c=face.uvc[i];G.vert(px+dx*B,py+dy*B,pz+dz*B,n[0],n[1],n[2],tint[0],tint[1],tint[2],lit[i],c[0]?uvr[2]:uvr[0],c[1]?uvr[3]:uvr[1],t0,t1,t2,sky);}
 G.quad(s,lit[0]+lit[2]<=lit[1]+lit[3]?1:0);
}
/** 立體枝葉：在樹冠表層的方塊外圍斜插一片帶葉的面，輪廓不再是方塊；e 為露在外面的方向總和 */
function appendTuft(G,x,y,z,type,x0,z0,tint,sky,e){
 const r=rand3(x,y,z,91),q=rand3(x,y,z,92),uvr=TILE_UV[TILE_OF[type]],yaw=r*6.283,tilt=(q-.5)*1.3,s=.80+.16*q,l=Math.hypot(e[0],e[1]+.45,e[2])||1,N=[e[0]/l,(e[1]+.45)/l,e[2]/l];
 for(let k=0;k<(q>.55?2:1);k++){const a=yaw+k*1.5708,c=Math.cos(a),d=Math.sin(a),st=Math.sin(tilt*(k?-1:1)),ct=Math.cos(tilt*(k?-1:1)),ux=[c,0,d],uy=[-d*st,ct,c*st],o=[x-x0+.5+e[0]*.10+(r-.5)*.24,y+.5+e[1]*.10,z-z0+.5+e[2]*.10+(q-.5)*.24];
  for(const w of [1,-1]){G.room(4,6);const b=G.n;for(let i=0;i<4;i++){const u=i===0||i===3?0:1,v=i<2?0:1,U=(u*2-1)*s*w,V=(v*2-1)*s;G.vert((o[0]+ux[0]*U+uy[0]*V)*B,(o[1]+uy[1]*V)*B,(o[2]+ux[2]*U+uy[2]*V)*B,N[0],N[1],N[2],tint[0],tint[1],tint[2],.94,u?uvr[2]:uvr[0],v?uvr[3]:uvr[1],0,0,F_LEAF|2,sky);}G.quad(b,0);}}
}
function appendCross(G,x,y,z,type,x0,z0,tint,sky){
 const uvr=TILE_UV[TILE_OF[type]],r=rand2(x,z,55),h=type===BLOCK.PAMPAS?1.25:type===BLOCK.REED||type===BLOCK.VINE||type===BLOCK.LILY?1:type===BLOCK.CROP||type===BLOCK.FERN?.86:.74,w=type===BLOCK.VINE?.5:.46,ox=type===BLOCK.VINE||type===BLOCK.CROP?0:(r-.5)*.24,oz=type===BLOCK.VINE||type===BLOCK.CROP?0:(rand2(x,z,56)-.5)*.24,a=type===BLOCK.CROP?0:.785+(type===BLOCK.VINE?0:(r-.5)*.8);
 const sets=type===BLOCK.CROP?[[0,.25],[0,-.25],[1.5708,.25],[1.5708,-.25]]:[[a,0],[a+1.5708,0]];
 for(const [ang,off] of sets){const c=Math.cos(ang),s=Math.sin(ang);for(const side of [1,-1]){G.room(4,6);const st=G.n;
  for(let i=0;i<4;i++){const u=i===0||i===3?0:1,v=i<2?0:1,e=(u-.5)*2*w*side;G.vert((x-x0+.5+ox+c*e-s*off)*B,(y+v*h)*B,(z-z0+.5+oz+s*e+c*off)*B,-s*side*.35,.93,c*side*.35,tint[0],tint[1],tint[2],v?1:.62,u?uvr[2]:uvr[0],v?uvr[3]:uvr[1],0,0,F_SWAY|(type===BLOCK.VINE?0:v),sky);}
  G.quad(st,0);}}
}

/* ───── 水面 ───── */
const flowingLevel=(x,y,z)=>waterFlows.get(chunkKey(Math.floor(x/CS),Math.floor(z/CS)))?.get(coordKey(x,y,z))??0;
function waterCorners(at,x,y,z){
 return[0,1].map(dz=>[0,1].map(dx=>{let height=0;for(let oz=-1;oz<=0;oz++)for(let ox=-1;ox<=0;ox++){const wx=x+dx+ox,wz=z+dz+oz;if(at(wx,y,wz)!==BLOCK.WATER)continue;if(at(wx,y+1,wz)===BLOCK.WATER)return 1;
  const level=flowingLevel(wx,y,wz)||WATER_SOURCE;height=Math.max(height,level/WATER_SOURCE*.9);}return height;}));
}
function waterAtPoint(x,y,z){
 const bx=Math.floor(x/B),by=Math.floor(y/B),bz=Math.floor(z/B);if(getWorldBlock(bx,by,bz)!==BLOCK.WATER)return null;
 const c=waterCorners(getWorldBlock,bx,by,bz),u=x/B-bx,v=z/B-bz,top=(by+mix(mix(...c[0],u),mix(...c[1],u),v))*B;return y<top?top:null;
}
/** 往上找到水體的真正水面 */
function waterSurf(x,y,z){let w=waterAtPoint(x,y,z);if(w===null)return null;for(let i=0;i<12;i++){const n=waterAtPoint(x,Math.floor(w/B+.02)*B+.05,z);if(n===null||n<=w+.01)break;w=n;}return w;}
function buildWaterMesh(chunk,cx,cz){
 const g=chunk.blocks,flows=[];for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){const f=waterFlows.get(chunkKey(x,z));if(f&&f.size)flows.push(f);}
 const at=(x,y,z)=>{const b=g.get(x,y,z);if(b||!flows.length)return b;const k=coordKey(x,y,z);for(const f of flows)if(f.has(k))return BLOCK.WATER;return 0;};
 const P=[],N=[],W=[],D=[],I=[],surfaces=new Map(),x0=cx*CS,z0=cz*CS,cells=[];
 for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){let o=((z-g.z0)*GW+(x-g.x0))*WORLD_H;for(let y=0;y<WORLD_H;y++)if(g.d[o+y]===BLOCK.WATER)cells.push(x,y+MIN_Y,z);}
 const own=waterFlows.get(chunkKey(cx,cz));if(own)for(const k of own.keys()){const [x,y,z]=blockCoordinates(k);if(!g.get(x,y,z))cells.push(x,y,z);}
 for(let q=0;q<cells.length;q+=3){const x=cells[q],y=cells[q+1],z=cells[q+2];let corners=null;
  for(const face of faceDefs){const [dx,dy,dz]=face.d,nb=at(x+dx,y+dy,z+dz);
   if(nb===BLOCK.WATER||T_OPAQUE[nb]||(dy===-1&&nb))continue;if(dy===1&&nb===BLOCK.ICE)continue;
   corners??=waterCorners(at,x,y,z);let depth=B;for(let l=y-1;depth<32&&at(x,l,z)===BLOCK.WATER;l--)depth+=B;
   const s=P.length/3;
   if(dy===1){const open=(a,b)=>at(x+a,y,z+b)===BLOCK.WATER&&at(x+a,y+1,z+b)!==BLOCK.WATER,seg=4,w=open(-1,0),e=open(1,0),n=open(0,-1),so=open(0,1);
    for(let j=0;j<=seg;j++)for(let i=0;i<=seg;i++){const u=i/seg,v=1-j/seg,h=mix(mix(...corners[0],u),mix(...corners[1],u),v),xb=i===0||i===seg,zb=j===0||j===seg;
     P.push((x-x0+u)*B,(y+h)*B,(z-z0+v)*B);N.push(0,1,0);D.push(depth);W.push((xb&&zb&&!(w&&e&&n&&so))||(i===0&&!w)||(i===seg&&!e)||(j===0&&!so)||(j===seg&&!n)?0:h);}
    for(let j=0;j<seg;j++)for(let i=0;i<seg;i++){const a=s+j*5+i;I.push(a,a+1,a+6,a,a+6,a+5);}
    if(g.get(x,y,z)===BLOCK.WATER&&corners[0][0]>.89&&corners[1][1]>.89){const height=(y+.9)*B;let sf=surfaces.get(height);if(!sf){sf={count:0,minX:x,maxX:x,minZ:z,maxZ:z};surfaces.set(height,sf);}sf.count++;sf.minX=Math.min(sf.minX,x);sf.maxX=Math.max(sf.maxX,x);sf.minZ=Math.min(sf.minZ,z);sf.maxZ=Math.max(sf.maxZ,z);}
   }else{for(const [a,b,c] of face.v){P.push((x+a-x0)*B,(y+(b?corners[c][a]:0))*B,(z+c-z0)*B);N.push(dx,dy,dz);D.push(depth);W.push(0);}I.push(s,s+1,s+2,s,s+2,s+3);}
  }}
 chunk.waterSurfaces=surfaces;
 if(chunk.water){transparentScene.remove(chunk.water);chunk.water.geometry.dispose();chunk.water=null;}
 if(!I.length)return;
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('waveWeight',new THREE.Float32BufferAttribute(W,1));geo.setAttribute('waterDepth',new THREE.Float32BufferAttribute(D,1));geo.setIndex(I);geo.computeBoundingSphere();geo.boundingSphere.radius+=.6;
 chunk.water=new THREE.Mesh(geo,waterMat);chunk.water.position.set(cx*CHUNK,0,cz*CHUNK);chunk.water.renderOrder=2;transparentScene.add(chunk.water);
}

/* ───── 區塊網格 ───── */
const grassBlade=(()=>{ /* 一叢 5 片彎曲草葉；position.x/z 為根部偏移，uv.y 為高度 */
 const p=[],uv=[],n=[],idx=[];for(let b=0;b<5;b++){const a=b*2.4+.3,r=.18+.55*((b*37%11)/11),bx=Math.cos(a*1.7)*r*1.3,bz=Math.sin(a*1.7)*r*1.3,dx=Math.cos(a),dz=Math.sin(a),lean=.22+.3*((b*53%7)/7),H=.75+.5*((b*29%5)/5),s=p.length/3;
  for(let k=0;k<4;k++){const t=k/3,w=.07*(1-t*t*.85),h=H*t,l=lean*t*t;if(k<3){p.push(bx-dz*w+dx*l,h,bz+dx*w+dz*l,bx+dz*w+dx*l,h,bz-dx*w+dz*l);uv.push(0,t,1,t);n.push(dx,.6,dz,dx,.6,dz);}else{p.push(bx+dx*l,h,bz+dz*l);uv.push(.5,1);n.push(dx,.6,dz);}}
  idx.push(s,s+1,s+3,s,s+3,s+2,s+2,s+3,s+5,s+2,s+5,s+4,s+4,s+5,s+6);}
 return{p:new THREE.Float32BufferAttribute(p,3),uv:new THREE.Float32BufferAttribute(uv,2),n:new THREE.Float32BufferAttribute(n,3),i:new THREE.Uint16BufferAttribute(idx,1)};})();
const LAYER_SHADOW=1,LAYER_CUT=2,LAYER_PRE=3,LAYER_GLASS=4;let shFar=false;
/** 有鏤空面的模型：陰影分兩批畫，各自只取自己的索引範圍 */
function cutRange(r,s,c,g,m){const u=g.userData.cut;if(!u)return;if(m===shadowOpq)g.setDrawRange(0,shFar?u[0]+u[2]:u[0]);else if(m===preOpq)g.setDrawRange(0,u[0]);else if(m===shadowMat)g.setDrawRange(u[0],u[1]);}
function cutDone(r,s,c,g,m){if(g.userData.cut&&m!==blockMat)g.setDrawRange(0,Infinity);}
function setCut(m){const u=m.geometry.userData.cut;if(u){m.onBeforeRender=cutRange;m.onAfterRender=cutDone;}if(u&&u[1])m.layers.enable(LAYER_CUT);else m.layers.disable(LAYER_CUT);return m;}
/** 立刻建好整個網格（玩家改變方塊時） */
function meshChunk(chunk,cx,cz){const it=meshGen(chunk,cx,cz,solidGeo,glassGeo);while(!it.next().done);}
/** 協程版：每處理一排就讓出一次，建造可以分散到很多幀 */
function* meshGen(chunk,cx,cz,solidGeo,glassGeo){
 const g=chunk.blocks,d=g.d,x0=cx*CS,z0=cz*CS,lights=[],reflectors=[],emit=[],tufts=[],doors=[];let mir=false;solidGeo.reset();glassGeo.reset();
 const at=(x,y,z)=>g.get(x,y,z),map=g;
 for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){
  const o=((z-g.z0)*GW+(x-g.x0))*WORLD_H;let top=WORLD_H-1;while(top>=0&&!d[o+top])top--;let tint=null,open=1;
  for(let yi=top;yi>=0;yi--){const type=d[o+yi];if(!type||type===BLOCK.WATER){continue;}
   const y=yi+MIN_Y,sky=open;if(T_OPAQUE[type]||isFoliage(type)||type===BLOCK.LAVA||T_COVER[type])open=0;
   if(luminousBlocks.has(type))lights.push({x,y,z,type});
   const style=STYLE[type];if(style==='metal'||style==='gem'||style==='patina')reflectors.push({x,y,z});
   if(TINTED[type]&&!tint)tint=blendedTint(x,z);const tc=TINTED[type]?tint:WHITE_TINT;
   if(isDoor(type)){let q=0;while(at(x,y-1-q,z)===type)q++;if(q%2===0)doors.push([x,y,z,at(x,y+1,z)===type?2:1,type]);continue;}
   if(MODEL[type]){appendModel(solidGeo,x,y,z,type,x0,z0,at,sky);continue;}
   if(type===BLOCK.CAMPFIRE){for(const [m,s] of campfireParts)for(const f of faceDefs)appendFace(solidGeo,x,y,z,m,f,x0,z0,map,s,WHITE_TINT,sky,m===CAMPFIRE_FLAME?F_FLAME:0);emit.push(x,y,z,0);continue;}
   if(isTorch(type)){const [mx,mz]=torchMounts.get(coordKey(x,y,z))??[0,0],wall=!!(mx||mz);
    const stem=wall?[.43-.39*mx,.16,.43-.39*mz,.57-.39*mx,.69,.57-.39*mz,.31*mx,.31*mz]:[.43,.02,.43,.57,.62,.57],fl=wall?[stem[0]-.04,.67,stem[2]-.04,stem[3]+.04,.87,stem[5]+.04,stem[6],stem[7]]:[.39,.61,.39,.61,.83,.61];
    for(const f of faceDefs){appendFace(solidGeo,x,y,z,type,f,x0,z0,map,stem,WHITE_TINT,sky);appendFace(solidGeo,x,y,z,type===BLOCK.TORCH?TORCH_FLAME:SOUL_FLAME,f,x0,z0,map,fl,WHITE_TINT,sky,F_FLAME);}emit.push(x+(wall?-.16*mx:0),y,z+(wall?-.16*mz:0),type===BLOCK.TORCH?1:2);continue;}
   if(isPlant(type)){appendCross(solidGeo,x,y,z,type,x0,z0,tc,sky);if(type===BLOCK.GLOW_SHROOM)emit.push(x,y,z,4);continue;}
   if(type===BLOCK.LAVA)continue;/* 岩漿有自己的網格 */if(type===BLOCK.MAGMA&&at(x,y+1,z)===BLOCK.WATER&&!at(x,y+2,z))emit.push(x,y+1,z,5);
   const leaf=isFoliage(type),glass=isGlass(type);if(GLASS_ST[type]===8)mir=true;
   let tx=0,ty=0,tz=0,tn=0;for(const f of faceDefs){const n=f.d;if(y===MIN_Y&&n[1]<0)continue;const nb=at(x+n[0],y+n[1],z+n[2]);
    if(T_OPAQUE[nb])continue;if(glass&&isGlass(nb))continue;if(leaf&&!nb){tx+=n[0];ty+=n[1];tz+=n[2];tn++;}if(leaf&&isFoliage(nb)&&(n[0]+n[1]+n[2]<0))continue;
    appendFace(glass?glassGeo:solidGeo,x,y,z,type,f,x0,z0,map,null,glass?GLASS_TC[type]:tc,n[1]===1?(yi===top||sky?1:0):sky,glass?GLASS_ST[type]:leaf?(isFoliage(nb)?F_LEAF|1:F_LEAF):0);}
   if(tn&&cfg.leaf3d)appendTuft(solidGeo,x,y,z,type,x0,z0,tc,sky,[tx,ty,tz]);
   if(type===BLOCK.GRASS&&yi<WORLD_H-1){const up=d[o+yi+1];if(!up||isPlant(up)){const b=BIOMES[column(x,z).b],dens=(b.grass??.6)*(.45+.55*clamp01(noise(x*.11,z*.11)+.75));const cnt=Math.round(9*dens);
     for(let k=0;k<cnt;k++)tufts.push((x-x0+rand2(x+k*31,z,71))*B,(y+1)*B,(z-z0+rand2(x,z+k*31,72))*B,rand2(x+k,z-k,73),tint[0],tint[1],tint[2]);}}
  }if(worldGen>1)seaDecor(solidGeo,g,x,z,x0,z0,tufts);if(x===x0+CS-1)yield;}
 const built=solidGeo.build();yield;/* 以下一次做完，中途不會留下半成品 */
 if(chunk.solid)chunk.solid.geometry.dispose();else{chunk.solid=new THREE.Mesh(undefined,blockMat);chunk.solid.layers.enable(LAYER_SHADOW);chunk.solid.layers.enable(LAYER_PRE);chunk.solid.matrixAutoUpdate=false;chunk.group.add(chunk.solid);}
 chunk.solid.geometry=built;setCut(chunk.solid);chunk.lights=lights;chunk.reflectors=reflectors;chunk.emitters=chunk.emBase=emit;chunk.leaves=leafList(chunk);if(doors.length||chunk.doors?.length)doorsDirty=true;chunk.doors=doors;
 if(chunk.glass){glassN--;transparentScene.remove(chunk.glass);chunk.glass.geometry.dispose();chunk.glass=null;}
 if(mir)mirCh.add(chunk);else mirCh.delete(chunk);if(glassGeo.n){chunk.glass=new THREE.Mesh(glassGeo.build(),glassMat);chunk.glass.position.set(cx*CHUNK,0,cz*CHUNK);chunk.glass.renderOrder=3;chunk.glass.layers.enable(LAYER_GLASS);glassN++;transparentScene.add(chunk.glass);}
 if(chunk.grass){chunk.group.remove(chunk.grass);chunk.grass.geometry.dispose();chunk.grass=null;}
 if(tufts.length){const n=tufts.length/7,ge=new THREE.InstancedBufferGeometry(),a=new Float32Array(n*4),c=new Uint8Array(n*4),order=[...Array(n).keys()].sort((p,q)=>((p*7919)%n)-((q*7919)%n));
  order.forEach((s,i)=>{for(let k=0;k<4;k++)a[i*4+k]=tufts[s*7+k];for(let k=0;k<3;k++)c[i*4+k]=tufts[s*7+4+k];});
  ge.setAttribute('position',grassBlade.p);ge.setAttribute('uv',grassBlade.uv);ge.setAttribute('normal',grassBlade.n);ge.setIndex(grassBlade.i);ge.setAttribute('inst',new THREE.InstancedBufferAttribute(a,4));ge.setAttribute('itint',new THREE.InstancedBufferAttribute(c,4,true));
  ge.boundingSphere=chunk.solid.geometry.boundingSphere;ge.instanceCount=Math.ceil(n*Math.min(1,cfg.grassDensity));chunk.grass=new THREE.Mesh(ge,grassMat);chunk.grass.userData.count=n;chunk.group.add(chunk.grass);}
}
function createChunk(cx,cz){const it=createGen(cx,cz);for(;;){const r=it.next();if(r.done)return r.value;}}
/** job 有值時，建造途中發生的方塊變動會同步寫進它的資料 */
function* createGen(cx,cz,job){
 const blocks=yield* populateGen(cx,cz);if(job)job.blocks=blocks;yield;const group=new THREE.Group();group.position.set(cx*CHUNK,0,cz*CHUNK);
 const chunk={cx,cz,group,solid:null,glass:null,water:null,lava:null,grass:null,blocks,vent:ventIn(cx,cz),npcs:[],lights:[],reflectors:[],emitters:[],born:performance.now()};
 if(job)yield* meshGen(chunk,cx,cz,bgSolid,bgGlass);else meshChunk(chunk,cx,cz);buildWaterMesh(chunk,cx,cz);buildLavaMesh(chunk,cx,cz);scene.add(group);group.updateMatrixWorld(true);
 voxelWriteChunk(chunk);spawnVillagers(cx,cz);return chunk;
}
let doorsDirty=false;
const mirCh=new Set();
function disposeChunk(chunk){mirCh.delete(chunk);if(chunk.doors?.length)doorsDirty=true;
 scene.remove(chunk.group);chunk.solid.geometry.dispose();chunk.lava?.geometry.dispose();chunk.grass?.geometry.dispose();
 if(chunk.glass)glassN--;for(const m of [chunk.water,chunk.glass])if(m){transparentScene.remove(m);m.geometry.dispose();}
 voxelClearChunk(chunk.cx,chunk.cz);
}

/* ───── 方塊存取 ───── */
/* 快取上一次查到的區塊：物理與光線步進多半連續查同一塊 */
let lcX=1e9,lcZ=1e9,lcC=null;
function getBaseBlock(x,y,z){
 if(y<MIN_Y)return BLOCK.AIR;const qx=Math.floor(x/CS),qz=Math.floor(z/CS);if(lcC&&qx===lcX&&qz===lcZ)return lcC.blocks.get(x,y,z);const chunk=chunks.get(chunkKey(qx,qz));if(chunk){lcC=chunk;lcX=qx;lcZ=qz;}if(chunk)return chunk.blocks.get(x,y,z);
 const o=overrides.get(coordKey(x,y,z));return o!==undefined?o:terrainBlockAt(x,y,z);
}
function getWorldBlock(x,y,z){const block=getBaseBlock(x,y,z);if(block!==BLOCK.AIR||!waterFlows.size&&!lavaFlows.size)return block;if(flowingLevel(x,y,z))return BLOCK.WATER;return lavaFlows.size&&lavaLv(x,y,z)?BLOCK.LAVA:BLOCK.AIR;}
function waterLevel(x,y,z){const block=getBaseBlock(x,y,z);if(block===BLOCK.WATER)return WATER_SOURCE;return block===BLOCK.AIR?flowingLevel(x,y,z):0;}
function queueWater(x,y,z){if(y>MIN_Y)waterPending.set(coordKey(x,y,z),[x,y,z]);}
function queueWaterAround(x,y,z){queueWater(x,y,z);queueWater(x,y-1,z);queueWater(x,y+1,z);for(const [dx,dz] of horizontalWaterNeighbors)queueWater(x+dx,y,z+dz);}
function desiredWaterLevel(x,y,z){
 if(getBaseBlock(x,y,z)!==BLOCK.AIR)return 0;if(waterLevel(x,y+1,z))return WATER_SOURCE;let level=0;
 for(const [dx,dz] of horizontalWaterNeighbors){const nx=x+dx,nz=z+dz,neighbor=waterLevel(nx,y,nz);if(neighbor<=1)continue;
  /* 落水碰到地面才向外擴散；水源可漫過邊緣 */
  if(getBaseBlock(nx,y,nz)!==BLOCK.WATER&&getBaseBlock(nx,y-1,nz)===BLOCK.AIR)continue;level=Math.max(level,neighbor-1);}
 return level;
}
function stepWater(dt){
 waterStepTime+=dt;
 if(waterStepTime>=WATER_STEP){waterStepTime%=WATER_STEP;const batch=[];
  for(const [key,pos] of waterPending){batch.push([key,pos,desiredWaterLevel(...pos)]);waterPending.delete(key);if(batch.length===128)break;}
  for(const [key,[x,y,z],next] of batch){const cx=Math.floor(x/CS),cz=Math.floor(z/CS),owner=chunkKey(cx,cz);let flow=waterFlows.get(owner);if((flow?.get(key)??0)===next)continue;
   if(next){if(!flow){flow=new Map();waterFlows.set(owner,flow);}flow.set(key,next);{const lf=lavaFlows.get(owner);if(lf?.has(key)){lf.delete(key);pendingSolidify.push([x,y,z,BLOCK.COBBLE]);}}for(const [a,b] of horizontalWaterNeighbors)if(lavaFlows.size&&lavaLv(x+a,y,z+b))queueLava(x+a,y,z+b);
    /* 水遇熔岩凝固 */
    for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,-1,0]])if(getBaseBlock(x+a,y+b,z+c)===BLOCK.LAVA)pendingSolidify.push([x+a,y+b,z+c]);
   }else{flow.delete(key);if(!flow.size)waterFlows.delete(owner);}
   queueWaterAround(x,y,z);
   for(let nz=Math.floor((z-1)/CS);nz<=Math.floor((z+1)/CS);nz++)for(let nx=Math.floor((x-1)/CS);nx<=Math.floor((x+1)/CS);nx++){const id=chunkKey(nx,nz);if(chunks.has(id))waterDirtyChunks.set(id,[nx,nz]);}}
 }
 const job=waterDirtyChunks.entries().next().value;if(job){const [key,[cx,cz]]=job,chunk=chunks.get(key);waterDirtyChunks.delete(key);if(chunk)buildWaterMesh(chunk,cx,cz);}
 while(pendingSolidify.length){const p=pendingSolidify.pop();setBlock(p[0],p[1],p[2],p[3]??BLOCK.OBSIDIAN);burstAt((p[0]+.5)*B,(p[1]+1)*B,(p[2]+.5)*B,P_STEAM,14);}
}
const pendingSolidify=[],dirtyMeshes=new Set();
/** 改變方塊：就地更新資料，只重建受影響的網格；同一幀的多次修改合併處理 */
function setBlock(x,y,z,t,mount){
 if(y<MIN_Y||y>MAX_Y)return;
 const k=coordKey(x,y,z),cx=Math.floor(x/CS),cz=Math.floor(z/CS),ck=chunkKey(cx,cz);
 overrides.set(k,t);if(lpvField)lpvField.dirty=true;worldDirty=true;probeDirty=true;
 if(isTorch(t)&&mount)torchMounts.set(k,mount);else torchMounts.delete(k);
 if(t===BLOCK.CHEST&&!chestStores.has(k))chestStores.set(k,{});
 let ed=chunkEdits.get(ck);if(!ed){ed=new Map();chunkEdits.set(ck,ed);}ed.set(k,t);
 for(let oz=-1;oz<=1;oz++)for(let ox=-1;ox<=1;ox++){const c=chunks.get(chunkKey(cx+ox,cz+oz));if(!c)continue;c.blocks.set(x,y,z,t);
  const X=c.cx*CS,Z=c.cz*CS;if(x>=X-1&&x<=X+CS&&z>=Z-1&&z<=Z+CS)dirtyMeshes.add(c);}
 if(building?.blocks&&Math.abs(building.x-cx)<2&&Math.abs(building.z-cz)<2){building.blocks.set(x,y,z,t);building.stale=true;}
 voxelWriteBlock(x,y,z,t);
 queueWaterAround(x,y,z);queueLavaAround(x,y,z);for(const [dx,dz] of horizontalWaterNeighbors){queueWater(x+dx,y+1,z+dz);queueLava(x+dx,y+1,z+dz);}
 if(passable(t)){const up=getBaseBlock(x,y+1,z);
  if((isTorch(up)&&!torchMounts.has(coordKey(x,y+1,z)))||(isPlant(up)&&up!==BLOCK.VINE))setBlock(x,y+1,z,BLOCK.AIR);
  if(getBaseBlock(x,y-1,z)===BLOCK.VINE&&t!==BLOCK.VINE)setBlock(x,y-1,z,BLOCK.AIR);
  for(const [dx,dz] of horizontalWaterNeighbors){const a=torchMounts.get(coordKey(x+dx,y,z+dz));if(a&&a[0]===dx&&a[1]===dz)setBlock(x+dx,y,z+dz,BLOCK.AIR);}}
 checkGravityAround(x,y,z);
}
function flushDirtyMeshes(limit=6,ms=1e9){let n=0;const t0=performance.now();for(const c of dirtyMeshes){dirtyMeshes.delete(c);if(chunks.get(chunkKey(c.cx,c.cz))!==c)continue;meshChunk(c,c.cx,c.cz);buildWaterMesh(c,c.cx,c.cz);buildLavaMesh(c,c.cx,c.cz);c.group.updateMatrixWorld(true);if(++n>=limit||performance.now()-t0>ms)break;}return n;}
function updateChunks(force=false){
 const pcx=Math.floor(camera.position.x/CHUNK),pcz=Math.floor(camera.position.z/CHUNK);if(!force&&pcx===lastChunkX&&pcz===lastChunkZ)return;lastChunkX=pcx;lastChunkZ=pcz;wanted.clear();queue.length=0;
 const vd=cfg.viewDistance,radius=Math.ceil(vd/CHUNK)+1,dist=(x,z)=>Math.hypot((x+.5)*CHUNK-camera.position.x,(z+.5)*CHUNK-camera.position.z);
 for(let z=pcz-radius;z<=pcz+radius;z++)for(let x=pcx-radius;x<=pcx+radius;x++){const d=dist(x,z);if(d>vd+CHUNK*.65)continue;const k=chunkKey(x,z);wanted.add(k);if(!chunks.has(k))queue.push({x,z,k,d});}
 for(const [k,c] of chunks)if(!wanted.has(k)&&dist(c.cx,c.cz)>vd+CHUNK*1.5){chunkRev++,chunks.delete(k);lcC=null;disposeChunk(c);}
 queue.sort((a,b)=>a.d-b.d);
}
/** 每幀在時間預算內建立區塊 */
let building=null;
function buildChunkStep(budget=6){const t=performance.now();do{let job=building;if(job&&(!wanted.has(job.k)||chunks.has(job.k)))job=building=null;if(!job){job=queue.shift();if(!job)return;if(!wanted.has(job.k)||chunks.has(job.k))continue;job.it=createGen(job.x,job.z,job);building=job;}
 const r=job.it.next();if(!r.done)continue;building=null;const c=r.value;chunkRev++,chunks.set(job.k,c);if(job.stale)dirtyMeshes.add(c);if(lavaFlows.has(job.k))for(const key of lavaFlows.get(job.k).keys())queueLavaAround(...blockCoordinates(key));const flow=waterFlows.get(job.k);if(flow)for(const key of flow.keys())queueWaterAround(...blockCoordinates(key));}while(performance.now()-t<budget);}
function getGround(x,z,fromWorldY=NaN){const bx=Math.floor(x/B),bz=Math.floor(z/B),start=Number.isFinite(fromWorldY)?Math.ceil(fromWorldY/B-1e-6)-1:heightBlock(bx,bz)+14;for(let y=start;y>=MIN_Y;y--){const id=getWorldBlock(bx,y,bz);if(passable(id))continue;if(!MODEL[id])return(y+1)*B;let h=-1;const u=x/B-bx,w=z/B-bz;for(const b of boxesAt(id,bx,y,bz))if(u>=b[0]&&u<=b[3]&&w>=b[2]&&w<=b[5])h=Math.max(h,b[4]);if(h>=0)return(y+h)*B;}return MIN_Y*B;}

/* ───── 體素光追體積：紋理座標為 (x mod 256, z mod 256, y) ─────
   R=側面圖磚、G=頂面圖磚、B=種類（1 實心、2 樹葉、3 自發光）、A=到最近實心格的棋盤距離（SDF 加速） */
const VN=256,VH=WORLD_H,SDF_MAX=8;
const voxData=new Uint8Array(CS*CS*VH*4),voxMirror=new Uint8Array(VN*VN*VH),voxDirty=new Map();
const voxTex=new THREE.Data3DTexture(new Uint8Array(VN*VN*VH*4),VN,VN,VH);voxTex.minFilter=voxTex.magFilter=THREE.NearestFilter;voxTex.unpackAlignment=1;
for(let i=3;i<voxTex.image.data.length;i+=4)voxTex.image.data[i]=SDF_MAX;voxTex.needsUpdate=true;
const voxSolid=t=>T_OPAQUE[t]===1||isFoliage(t)||t===BLOCK.LAVA||t>=217&&t<=228;
const mi=(x,y,z)=>(((z&255)<<8)|(x&255))*VH+y;
function voxelWriteChunk(c){const g=c.blocks,x0=c.cx*CS,z0=c.cz*CS;for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){const o=((z0+z-g.z0)*GW+(x0+x-g.x0))*WORLD_H,m=mi(x0+x,0,z0+z);for(let y=0;y<VH;y++){const t=g.d[o+y];voxMirror[m+y]=voxSolid(t)?t:0;}}lavaVoxels(c.cx,c.cz);markVox(c.cx,c.cz,true,true);}
function voxelClearChunk(cx,cz){for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){const m=mi(cx*CS+x,0,cz*CS+z);voxMirror.fill(0,m,m+VH);}markVox(cx,cz,true,true);}
function voxelWriteBlock(x,y,z,t){voxMirror[mi(x,y-MIN_Y,z)]=voxSolid(t)?t:0;const cx=Math.floor(x/CS),cz=Math.floor(z/CS);markVox(cx,cz,false,false);for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if((a||b)&&Math.floor((x+a*SDF_MAX)/CS)===cx+a&&Math.floor((z+b*SDF_MAX)/CS)===cz+b)markVox(cx+a,cz+b,false,false);}
function markVox(cx,cz,around,fresh){for(let b=around?-1:0;b<=(around?1:0);b++)for(let a=around?-1:0;a<=(around?1:0);a++){const x=(cx+a)&15,z=(cz+b)&15,k=x*16+z,f=fresh&&!a&&!b;voxDirty.set(k,f?1:voxDirty.get(k)||(around?0:2));}}
const DW=CS+2*(SDF_MAX-1),distBuf=new Uint8Array(DW*DW*VH);
const uploadSrc=new THREE.Data3DTexture(voxData,CS,CS,VH),uploadBox=new THREE.Box3(new THREE.Vector3(),new THREE.Vector3(CS-1,CS-1,VH-1)),uploadPos=new THREE.Vector3();
/* 距離場以位元平行計算：每一柱 96 格壓成 3 個 32 位元整數，膨脹 7 次就得到 0～8 的棋盤距離（結果與逐格掃描相同） */
const WH=VH>>5,bitA=new Uint32Array(DW*DW*WH),bitB=new Uint32Array(DW*DW*WH),sideTile=new Uint8Array(256),topTile=new Uint8Array(256),voxKind=new Uint8Array(256);let tileLut=false;
function voxelDistance(bx,bz){const A=bitA,T=bitB,R=DW*WH,top=distBuf;for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++)for(let w=0,m=mi(bx+x,0,bz+z);w<WH;w++,o++){let v=0;for(let y=0;y<32;y++,m++)if(voxMirror[m])v|=1<<y;A[o]=v;}
 const M=SDF_MAX-1,N=CS*CS*VH;top.fill(0,0,N);
 for(let l=0;;l++){/* 每一層還沒被碰到的格子距離加一 */for(let z=0,o=0;z<CS;z++)for(let x=0;x<CS;x++){const a=((z+M)*DW+x+M)*WH;for(let w=0;w<WH;w++){let v=~A[a+w];if(v===-1)for(let y=0;y<32;y++)top[o++]++;else for(let y=0;y<32;y++,v>>>=1)top[o++]+=v&1;}}
  if(l===M)break;/* 膨脹一格：先 X、再 Z、最後 Y */
  for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++)for(let w=0;w<WH;w++,o++)T[o]=A[o]|(x?A[o-WH]:0)|(x<DW-1?A[o+WH]:0);
  for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++){let lo=0,c=T[o]|(z?T[o-R]:0)|(z<DW-1?T[o+R]:0);for(let w=0;w<WH;w++,o++){const n=w<WH-1?T[o+1]|(z?T[o+1-R]:0)|(z<DW-1?T[o+1+R]:0):0;A[o]=c|c<<1|c>>>1|lo>>>31|n<<31;lo=c;c=n;}}}
 return top;}
/** 體素上傳：玩家造成的變動與新區塊優先；鄰居的距離場更新等串流空檔再做，避免同一區塊重算很多次 */
function voxelUploadStep(limit=2,ms=1e9){
 if(!voxDirty.size)return;if(!tileLut){tileLut=true;for(let i=1;i<256;i++)if(names[i]||T_OPAQUE[i]){sideTile[i]=faceTile(i,[1,0,0]);topTile[i]=faceTile(i,[0,1,0]);voxKind[i]=isFoliage(i)?2:i===BLOCK.LAVA||i===BLOCK.MAGMA||luminousBlocks.has(i)?3:1;}}
 const t0=performance.now();let n=0;for(let pass=0;pass<2;pass++){if(pass&&n&&queue.length)return;for(const [k,flag] of voxDirty){if(!pass&&!flag)continue;if(pass&&queue.length&&frameNo%6)return;const fresh=flag===1||flag===true;voxDirty.delete(k);const cx=k>>4,cz=k&15,M=SDF_MAX-1,D=voxelDistance(cx*CS-M,cz*CS-M);
  for(let z=0,q=0;z<CS;z++)for(let x=0;x<CS;x++){let m=mi(cx*CS+x,0,cz*CS+z),o=(z*CS+x)*4;for(let y=0;y<VH;y++,m++,q++,o+=CS*CS*4){const t=voxMirror[m];if(t){voxData[o]=sideTile[t];voxData[o+1]=topTile[t];voxData[o+2]=voxKind[t];voxData[o+3]=0;}else{voxData[o]=voxData[o+1]=voxData[o+2]=0;voxData[o+3]=y===0||y===VH-1?1:D[q]||1;}}}
  uploadPos.set(cx*CS,cz*CS,0);/* 直接呼叫 WebGL 上傳：three 內建的版本每次會做 5 次同步查詢 */renderer.initTexture(voxTex);renderer.state.bindTexture(gl.TEXTURE_3D,renderer.properties.get(voxTex).__webglTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texSubImage3D(gl.TEXTURE_3D,0,cx*CS,cz*CS,0,CS,CS,VH,gl.RGBA,gl.UNSIGNED_BYTE,voxData);
  if(flag)rtColumn(cx,cz);if(fresh)irradianceInvalidate(cx,cz);
  if(++n>=limit||performance.now()-t0>ms)return;}}
}
