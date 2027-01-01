/* ───── 圖集座標 ───── */
const TILE_SIZE=256,ATLAS_COLS=14,ATLAS_WIDTH=TILE_SIZE*16,/* 直向 17 列，可放 238 種；超過就讓建置當場失敗，不會默默畫錯 */ATLAS_HEIGHT=TILE_SIZE*20,TILE_PADDING=TILE_SIZE/16,TILE_STRIDE=TILE_SIZE+2*TILE_PADDING;
if(LAYERS>ATLAS_COLS*Math.floor(ATLAS_HEIGHT/TILE_STRIDE))throw new Error('材質數量超過圖集容量');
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
function leafRow(c,z){const g=c.blocks,L=[],x0=c.cx*CS;for(let x=x0;x<x0+CS;x++)for(let i=(z-g.z0)*GW*WORLD_H+(x-g.x0)*WORLD_H,y=1;y<WORLD_H;y++){const t=g.d[i+y];if(t&&FALL_LEAF[t]&&!g.d[i+y-1]&&(x+z*2+y&3)===0)L.push(x,y+MIN_Y,z,t);}return L;}
/* 每個高度段 7 格：-x、-z、+y、其他、+x、+z、-y（從上往下看時，看得到的格子多半相鄰，能併成一段） */
const NCELL=63;
class Geo{
 constructor(n=4096){this.deepY=-1e9;this.cap=n;this.n=0;this.ni=0;this.p=new Float32Array(n*3);this.nr=new Int8Array(n*4);this.c=new Uint8Array(n*4);this.uv=new Uint16Array(n*2);this.t=new Uint16Array(n*4);this.i=new Uint32Array(n*2);}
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
  const I=this.i,m=this.ni,T=this.t,ix=n>65535?new Uint32Array(m):new Uint16Array(m),C=[0,0,0,0,0,0],P=this.p,dy=this.deepY;if(!this.gk||this.gk.length*3<m)this.gk=new Uint8Array(m);const gk=this.gk;let dc=false;/* 深層也有鏤空的東西（發光菇等） */
  for(let k=0,j=0;k<m;k+=3,j++){const a=I[k],f=T[a*4+2],v=f&16?5:!(f&288)?P[a*3+1]<dy&&P[I[k+1]*3+1]<dy&&P[I[k+2]*3+1]<dy?0:1:(f&258)===256?(f&1?3:2):4;gk[j]=v;C[v]+=3;if(v>1&&P[a*3+1]<dy)dc=true;}
  /* 不透明面再依「高度段（深層）→ 朝向」排序：背對鏡頭的整組面可以不送。朝向由三角形實際的繞序算出，歪斜的面歸到「其他」 */
  const nq=C[0]+C[1];if(!this.ck||this.ck.length*3<m)this.ck=new Uint8Array(m);const ck=this.ck,Q=new Int32Array(NCELL+1),lo=new Float32Array(NCELL).fill(1e9),hi=new Float32Array(NCELL).fill(-1e9);
  if(nq){for(let k=0,j=0;k<m;k+=3,j++){const v=gk[j];if(v>1)continue;const a=I[k]*3,b=I[k+1]*3,c=I[k+2]*3,ax=P[a],ay=P[a+1],az=P[a+2],bx=P[b],by=P[b+1],bz=P[b+2],cx=P[c],cy=P[c+1],cz=P[c+2];let d=3,pl=0;
    if(ay===by&&ay===cy){d=(bz-az)*(cx-ax)-(bx-ax)*(cz-az)>0?2:6;pl=ay;}else if(ax===bx&&ax===cx){d=(by-ay)*(cz-az)-(bz-az)*(cy-ay)>0?4:0;pl=ax;}else if(az===bz&&az===cz){d=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)>0?5:1;pl=az;}
    const q=(v?8:Math.max(0,Math.min(7,Math.floor((Math.min(ay,by,cy)/B-MIN_Y+.01)/16))))*7+d;ck[j]=q;Q[q+1]+=3;if(pl<lo[q])lo[q]=pl;if(pl>hi[q])hi[q]=pl;}
   for(let i=1;i<=NCELL;i++)Q[i]+=Q[i-1];}const W=Q.slice();
  const O=[0,C[0],nq,nq+C[2],nq+C[2]+C[3],m-C[5]];for(let k=0,t=0;k<m;k+=3,t++){const j=gk[t],o=j<2?W[ck[t]]:O[j];if(j<2)W[ck[t]]+=3;else O[j]+=3;ix[o]=I[k];ix[o+1]=I[k+1];ix[o+2]=I[k+2];}
  /* [深層＋地表不透明數, 鏤空總數, 樹冠外殼數, 樹冠內部數, 深層不透明數, 總數] */g.userData.cut=m?[nq,C[2]+C[3]+C[4],C[2],C[3],C[0],m]:null;g.userData.cell=nq?{Q,lo,hi}:null;g.userData.dc=dc;g.setIndex(new THREE.BufferAttribute(ix,1));let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,z0=1e9,z1=-1e9;for(let k=0,e=n*3;k<e;k+=3){const x=P[k],y=P[k+1],z=P[k+2];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;if(z<z0)z0=z;if(z>z1)z1=z;}g.boundingSphere=n?new THREE.Sphere(new THREE.Vector3((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),Math.hypot(x1-x0,y1-y0,z1-z0)/2):new THREE.Sphere();return g;}
 /** 從舊模型搬一段頂點過來（增量重建時沿用沒變的那幾排） */
 take(o,s,e){const k=e-s,n=this.n,A=o.attributes;if(k<=0)return;this.room(k,0);this.p.set(A.position.array.subarray(s*3,e*3),n*3);this.nr.set(A.normal.array.subarray(s*4,e*4),n*4);this.c.set(A.tint.array.subarray(s*4,e*4),n*4);this.uv.set(A.uv.array.subarray(s*2,e*2),n*2);this.t.set(A.blockTransitions.array.subarray(s*4,e*4),n*4);this.n+=k;}
 /** 沿用的三角形：索引加上各排的位移。keep＝[舊起點, 舊終點, 新起點]… */
 takeIndex(o,keep){const I=o.index.array,m=I.length,D=new Int32Array(o.attributes.position.count).fill(-2147483648);for(const [s,e,t] of keep)D.fill(t-s,s,e);this.room(0,m);const i=this.i;let q=this.ni;for(let k=0;k<m;k+=3){const d=D[I[k]];if(d===-2147483648)continue;i[q++]=I[k]+d;i[q++]=I[k+1]+d;i[q++]=I[k+2]+d;}this.ni=q;}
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
   }else{for(const [a,b,c] of face.v){P.push((x+a-x0)*B,(y+(b?corners[c][a]:0))*B,(z+c-z0)*B);N.push(dx,dy,dz);D.push(depth);W.push(nb?-1:0);/* -1：貼著玻璃等方塊，水是靜止的，不畫瀑布水花 */}I.push(s,s+1,s+2,s,s+2,s+3);}
  }}
 chunk.waterSurfaces=surfaces;
 if(chunk.water){transparentScene.remove(chunk.water);chunk.water.geometry.dispose();chunk.water=null;}
 if(!I.length)return;
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(P,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));geo.setAttribute('waveWeight',new THREE.Float32BufferAttribute(W,1));geo.setAttribute('waterDepth',new THREE.Float32BufferAttribute(D,1));geo.setIndex(I);geo.computeBoundingSphere();geo.boundingSphere.radius+=.6;
 chunk.water=new THREE.Mesh(geo,waterMat);chunk.water.position.set(cx*CHUNK,0,cz*CHUNK);chunk.water.renderOrder=2;chunk.water.layers.enable(LAYER_WATER);transparentScene.add(chunk.water);
}

/* ───── 區塊網格 ───── */
const grassBlade=(()=>{ /* 一叢 5 片彎曲草葉；position.x/z 為根部偏移，uv.y 為高度 */
 const p=[],uv=[],n=[],idx=[];for(let b=0;b<5;b++){const a=b*2.4+.3,r=.18+.55*((b*37%11)/11),bx=Math.cos(a*1.7)*r*1.3,bz=Math.sin(a*1.7)*r*1.3,dx=Math.cos(a),dz=Math.sin(a),lean=.22+.3*((b*53%7)/7),H=.75+.5*((b*29%5)/5),s=p.length/3;
  for(let k=0;k<4;k++){const t=k/3,w=.07*(1-t*t*.85),h=H*t,l=lean*t*t;if(k<3){p.push(bx-dz*w+dx*l,h,bz+dx*w+dz*l,bx+dz*w+dx*l,h,bz-dx*w+dz*l);uv.push(0,t,1,t);n.push(dx,.6,dz,dx,.6,dz);}else{p.push(bx+dx*l,h,bz+dz*l);uv.push(.5,1);n.push(dx,.6,dz);}}
  idx.push(s,s+1,s+3,s,s+3,s+2,s+2,s+3,s+5,s+2,s+5,s+4,s+4,s+5,s+6);}
 return{p:new THREE.Float32BufferAttribute(p,3),uv:new THREE.Float32BufferAttribute(uv,2),n:new THREE.Float32BufferAttribute(n,3),i:new THREE.Uint16BufferAttribute(idx,1),/* 手機用：同樣的草葉，每片 5 個三角形減為 3 個 */l:new THREE.Uint16BufferAttribute([0,1,2,3,4].flatMap(b=>{const s=b*7;return[s,s+1,s+3,s,s+3,s+2,s+2,s+3,s+6];}),1)};})();
const LAYER_SHADOW=1,LAYER_CUT=2,LAYER_PRE=3,LAYER_GLASS=4,LAYER_WATER=5;let shFar=false;
/** 有鏤空面的模型：陰影分兩批畫，各自只取自己的索引範圍 */
/** 地表與深層分開畫，看不到的那一半直接跳過：0＝全部、1＝只畫地表、2＝只畫深層。
    人在地面時遠處洞穴一定被地面擋住；人在地底時遠處地表同樣看不到，只有陰影仍需要它來擋太陽 */
let deepPart=(o,g,sh)=>{const u=g.userData.cut,y=g.userData.deepY;if(!u[4]||y===undefined)return 0;const p=camera.position,e=o.parent?.position;if(!e)return 0;const d=Math.hypot(e.x+CHUNK/2-p.x,e.z+CHUNK/2-p.z);
 if(sh)return d>88||p.y>y+8*B?1:0;if(p.y>=y+8*B)return d>168?1:0;return p.y<y-3*B&&d>112?2:0;};
/** 要畫的索引段落。深層以 16 格為一段做視錐剔除；每段再依朝向略過背對鏡頭（或背對太陽）的面。
    做法參考 Sodium 的 block face culling 與 binary-greedy-meshing；結果與硬體的背面剔除相同，但省下頂點運算 */
const caveF=new THREE.Frustum(),caveBox=new THREE.Box3(),caveM4=new THREE.Matrix4(),mdExt=gl.getExtension('WEBGL_multi_draw'),mdS=new Int32Array(80),mdC=new Int32Array(80);let caveFr=-1,mdN=0,mdOn=false;
{const f=gl.drawElements;gl.drawElements=function(mode,count,type,offset){if(!mdOn)return f.call(gl,mode,count,type,offset);if(!mdN)return;const z=type===gl.UNSIGNED_INT?4:2;if(mdN===1)return f.call(gl,mode,mdC[0],type,mdS[0]*z);
  if(mdExt){for(let i=0;i<mdN;i++)mdS[i]*=z;mdExt.multiDrawElementsWEBGL(mode,mdC,0,type,mdS,0,mdN);}else for(let i=0;i<mdN;i++)f.call(gl,mode,mdC[i],type,mdS[i]*z);};}
const mdAdd=(a,b)=>{if(b<=a)return;if(mdN&&mdS[mdN-1]+mdC[mdN-1]===a)mdC[mdN-1]+=b-a;else{mdS[mdN]=a;mdC[mdN++]=b-a;}};
/** w：0 全部、1 只有地表、2 只有深層。c 是目前的相機 */
function cellRanges(o,u,L,w,c,sh){const {Q,lo,hi}=L,e=o.parent.position,p=c.position;let X,Y,Z;
 if(sh){const d=U.uSunDir.value;X=d.x*1e6;Y=d.y*1e6;Z=d.z*1e6;}else{X=p.x-e.x;Y=p.y;Z=p.z-e.z;
  if(caveFr!==U.uFrame.value){caveFr=U.uFrame.value;caveF.setFromProjectionMatrix(caveM4.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}caveBox.min.x=e.x-B;caveBox.min.z=e.z-B;caveBox.max.x=e.x+CHUNK+B;caveBox.max.z=e.z+CHUNK+B;}
 const V=sh?511:o.userData.ch?.vis??511;for(let s=w===1?8:0,n=w===2?8:9;s<n;s++){if(!(V>>s&1))continue;const q=s*7;if(Q[q+7]===Q[q])continue;if(!sh&&s<8){caveBox.min.y=(s*16+MIN_Y-1)*B;caveBox.max.y=(s*16+17+MIN_Y)*B;if(!caveF.intersectsBox(caveBox))continue;}
  if(X<hi[q])mdAdd(Q[q],Q[q+1]);if(Z<hi[q+1])mdAdd(Q[q+1],Q[q+2]);if(Y>lo[q+2])mdAdd(Q[q+2],Q[q+3]);mdAdd(Q[q+3],Q[q+4]);if(X>lo[q+4])mdAdd(Q[q+4],Q[q+5]);if(Z>lo[q+5])mdAdd(Q[q+5],Q[q+6]);if(Y<hi[q+6])mdAdd(Q[q+6],Q[q+7]);}}
const o_vis=o=>o.userData.ch?.vis??511;
function cutRange(r,s,c,g,m){const u=g.userData.cut;if(!u)return;const sh=m===shadowOpq,w=deepPart(this,g,sh),d=w===1?u[4]:0,L=g.userData.cell,pre=m===preOpq;
 if(m===shadowMat){g.setDrawRange(u[0],u[1]);return;}
 if(L&&g.userData.deepY!==undefined&&(sh?c===casCam:c===camera)&&(sh||pre||m===blockMat)){mdN=0;mdOn=true;cellRanges(this,u,L,w,c,sh);if(sh&&shFar)mdAdd(u[0],u[0]+u[2]);else if(!sh&&!pre&&w!==2&&(g.userData.dc?o_vis(this):o_vis(this)&256))mdAdd(u[0],u[5]);return;}
 if(sh)g.setDrawRange(d,(shFar?u[0]+u[2]:u[0])-d);else if(pre)g.setDrawRange(d,u[0]-d);else if(w)g.setDrawRange(d,u[5]-d);}
function cutDone(r,s,c,g,m){mdOn=false;if(g.userData.cut)g.setDrawRange(0,Infinity);}
function setCut(m){const u=m.geometry.userData.cut;if(u){m.onBeforeRender=cutRange;m.onAfterRender=cutDone;}if(u&&u[1])m.layers.enable(LAYER_CUT);else m.layers.disable(LAYER_CUT);return m;}
/** 深層要不要建網格：人在附近，或人也到了地下。其餘區塊只建地表，省下約三分之二的頂點與記憶體 */
const deepNeed=(c,m=0)=>{const p=camera.position,d=Math.hypot((c.cx+.5)*CHUNK-p.x,(c.cz+.5)*CHUNK-p.z);return d<112+m||p.y<(c.deepY+14)*B+m&&d<Math.max(320,cfg.viewDistance+CHUNK*1.5)+m;};
let deepT=0,hallRev=0;
/** 每隔幾幀挑一個最近、該補上深層的區塊，交給背景協程慢慢建 */
/* 人在地底時深層優先於新區塊，也不再隔幀等待：眼前缺一塊岩壁就會直接看穿 */
const deepIn=()=>camera.position.y<-20*B;
function stepDeep(){if(building||deepT++%4&&!deepIn())return;let best=null,bd=1e9;for(const c of chunks.values())if(!c.deepOn&&deepNeed(c)){const d=(c.cx*CHUNK-camera.position.x)**2+(c.cz*CHUNK-camera.position.z)**2;if(d<bd){bd=d;best=c;}}
 if(best)building={deep:best,k:null,it:deepGenMesh(best)};}
function* deepGenMesh(c){c.deepOn=true;yield* meshGen(c,c.cx,c.cz,bgSolid,bgGlass);buildLavaMesh(c,c.cx,c.cz);c.group.updateMatrixWorld(true);return null;}
/** 立刻建好整個網格（玩家改變方塊時） */
function meshChunk(chunk,cx,cz,mask=65535){const it=meshGen(chunk,cx,cz,solidGeo,glassGeo,mask);while(!it.next().done);}
/** 協程版：每處理一排就讓出一次，建造可以分散到很多幀 */
/* mask 的每個位元代表一排（z）；沒標記的排直接沿用上次的結果 */
function* meshGen(chunk,cx,cz,solidGeo,glassGeo,mask=65535){
 const g=chunk.blocks,d=g.d,x0=cx*CS,z0=cz*CS,lights=[],reflectors=[],emit=[],tufts=[],doors=[];let mir=false,high=0;solidGeo.reset();
 /* 深層與地表的分界：本區塊最低地表往下 10 格；玩家挖開的地方再往下移 */
 let dY=SEA;for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++)dY=Math.min(dY,column(x,z).h);dY-=10;const ed=chunkEdits.get(chunkKey(cx,cz));if(ed)for(const [k,t] of ed)if(!t){const y=blockCoordinates(k)[1];if(y<dY+2)dY=y-2;}
 chunk.deepY=dY;const lowY=(chunk.deepOn??=deepNeed(chunk))?0:Math.max(0,dY-MIN_Y);glassGeo.reset();
 const at=(x,y,z)=>g.get(x,y,z),map=g,old=chunk.rows,oS=chunk.solid?.geometry,oG=chunk.glass?.geometry,part=mask!==65535&&old&&old.lowY===lowY&&old.leaf===cfg.leaf3d&&oS,rows={lowY,leaf:cfg.leaf3d,R:[]},kS=[],kG=[],leaves=[];
 for(let z=z0;z<z0+CS;z++){const zi=z-z0,r={v:solidGeo.n,g:glassGeo.n},n0=[lights.length,reflectors.length,emit.length,doors.length,tufts.length];
 if(part&&!(mask>>zi&1)){const q=old.R[zi];solidGeo.take(oS,q.v,q.ve);kS.push([q.v,q.ve,r.v]);if(q.ge>q.g){glassGeo.take(oG,q.g,q.ge);kG.push([q.g,q.ge,r.g]);}for(const l of q.lights)lights.push(l);for(const l of q.reflectors)reflectors.push(l);for(const l of q.emit)emit.push(l);for(const l of q.doors)doors.push(l);for(let i=0;i<q.tufts.length;i++)tufts.push(q.tufts[i]);for(const l of q.leaves)leaves.push(l);mir||=q.mir;high=Math.max(high,q.high);rows.R.push({...q,v:r.v,ve:solidGeo.n,g:r.g,ge:glassGeo.n});continue;}
 const mir0=mir,high0=high;mir=false;high=0;
 for(let x=x0;x<x0+CS;x++){
  const o=((z-g.z0)*GW+(x-g.x0))*WORLD_H;let top=WORLD_H-1;while(top>=0&&!d[o+top])top--;if(top>high)high=top;let tint=null,open=1;
  for(let yi=top;yi>=lowY;yi--){const type=d[o+yi];if(!type||type===BLOCK.WATER){continue;}
   /* 四面八方都被實心方塊包住：沒有任何看得到的面，直接略過 */if(yi>0&&yi<top&&T_OPAQUE[type]&&T_OPAQUE[d[o+yi+1]]&&T_OPAQUE[d[o+yi-1]]&&T_OPAQUE[d[o+yi+WORLD_H]]&&T_OPAQUE[d[o+yi-WORLD_H]]&&T_OPAQUE[d[o+yi+GW*WORLD_H]]&&T_OPAQUE[d[o+yi-GW*WORLD_H]]&&!MODEL[type]){open=0;continue;}
   const y=yi+MIN_Y,sky=open;if(T_OPAQUE[type]||isFoliage(type)||type===BLOCK.LAVA||T_COVER[type])open=0;
   if(luminousBlocks.has(type))lights.push({x,y,z,type});
   const style=STYLE[type];if(style==='metal'||style==='gem'||style==='patina')reflectors.push({x,y,z});
   if(TINTED[type]&&!tint)tint=blendedTint(x,z);const tc=TINTED[type]?tint:BTINT[type]??WHITE_TINT;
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
  }if(worldGen>1)seaDecor(solidGeo,g,x,z,x0,z0,tufts);}
 Object.assign(r,{ve:solidGeo.n,ge:glassGeo.n,lights:lights.slice(n0[0]),reflectors:reflectors.slice(n0[1]),emit:emit.slice(n0[2]),doors:doors.slice(n0[3]),tufts:Float32Array.from(tufts.slice(n0[4])),leaves:leafRow(chunk,z),mir,high});for(const l of r.leaves)leaves.push(l);mir||=mir0;high=Math.max(high,high0);rows.R.push(r);yield;}
 if(kS.length)solidGeo.takeIndex(oS,kS);if(kG.length)glassGeo.takeIndex(oG,kG);
 solidGeo.deepY=(dY+.01)*B;const built=solidGeo.build();built.userData.deepY=dY*B;chunk.high=high;yield;if(!lowY&&!chunk.deepRdy){chunk.deepRdy=true;hallRev++;}/* 以下一次做完，中途不會留下半成品 */
 if(chunk.solid)chunk.solid.geometry.dispose();else{chunk.solid=new THREE.Mesh(undefined,blockMat);chunk.solid.layers.enable(LAYER_SHADOW);chunk.solid.layers.enable(LAYER_PRE);chunk.solid.matrixAutoUpdate=false;chunk.solid.userData.ch=chunk;chunk.group.add(chunk.solid);}
 chunk.solid.geometry=built;setCut(chunk.solid);chunk.lights=lights;chunk.reflectors=reflectors;chunk.emitters=chunk.emBase=emit;chunk.leaves=leaves;chunk.rows=rows;if(doors.length||chunk.doors?.length)doorsDirty=true;chunk.doors=doors;
 if(chunk.glass){glassN--;transparentScene.remove(chunk.glass);chunk.glass.geometry.dispose();chunk.glass=null;}
 if(mir)mirCh.add(chunk);else mirCh.delete(chunk);if(glassGeo.n){chunk.glass=new THREE.Mesh(glassGeo.build(),glassMat);chunk.glass.position.set(cx*CHUNK,0,cz*CHUNK);chunk.glass.renderOrder=3;chunk.glass.layers.enable(LAYER_GLASS);glassN++;transparentScene.add(chunk.glass);}
 /* 草沒有變就沿用原本的 */if(part&&chunk.grass&&chunk.grass.userData.count===tufts.length/7&&rows.R.every((r,i)=>{const a=r.tufts,b=old.R[i].tufts;if(a===b)return true;if(a.length!==b.length)return false;for(let k=0;k<a.length;k++)if(a[k]!==b[k])return false;return true;}))return;
 if(chunk.grass){chunk.group.remove(chunk.grass);chunk.grass.geometry.dispose();chunk.grass=null;}
 if(tufts.length){const n=tufts.length/7,ge=new THREE.InstancedBufferGeometry(),a=new Float32Array(n*4),c=new Uint8Array(n*4),order=shuffled(n);
  order.forEach((s,i)=>{for(let k=0;k<4;k++)a[i*4+k]=tufts[s*7+k];for(let k=0;k<3;k++)c[i*4+k]=tufts[s*7+4+k];});
  ge.setAttribute('position',grassBlade.p);ge.setAttribute('uv',grassBlade.uv);ge.setAttribute('normal',grassBlade.n);ge.setIndex(LITE?grassBlade.l:grassBlade.i);ge.setAttribute('inst',new THREE.InstancedBufferAttribute(a,4));ge.setAttribute('itint',new THREE.InstancedBufferAttribute(c,4,true));
  ge.boundingSphere=chunk.solid.geometry.boundingSphere;ge.instanceCount=Math.ceil(n*Math.min(1,cfg.grassDensity));chunk.grass=new THREE.Mesh(ge,grassMat);chunk.grass.userData.count=n;chunk.grass.userData.dp=tufts.some((v,i)=>i%7===1&&v<dY*B);chunk.group.add(chunk.grass);}
}
function createChunk(cx,cz){const it=createGen(cx,cz);for(;;){const r=it.next();if(r.done)return r.value;}}
/** job 有值時，建造途中發生的方塊變動會同步寫進它的資料 */
function* createGen(cx,cz,job){
 const blocks=yield* populateGen(cx,cz);if(job)job.blocks=blocks;yield;const group=new THREE.Group();group.position.set(cx*CHUNK,0,cz*CHUNK);
 const chunk={cx,cz,group,solid:null,glass:null,water:null,lava:null,grass:null,blocks,vent:ventIn(cx,cz),npcs:[],lights:[],reflectors:[],emitters:[],born:performance.now()};
 if(job){for(let s=0;s<16;s++){caveComps(chunk,s);if(s%4===3)yield;}job.part=chunk;yield* meshGen(chunk,cx,cz,bgSolid,bgGlass);if(chunk.glass)chunk.glass.visible=false;yield;}else meshChunk(chunk,cx,cz);buildLavaMesh(chunk,cx,cz);if(job)yield;buildWaterMesh(chunk,cx,cz);if(job){if(chunk.water)chunk.water.visible=false;yield;}scene.add(group);group.updateMatrixWorld(true);
 voxelWriteChunk(chunk);spawnVillagers(cx,cz);return chunk;
}
/** 固定順序的打散（依 p*7919 除以 n 的餘數排序）；7919 是質數，n 不是它的倍數時剛好是一對一，不必真的排序 */
function shuffled(n){if(n%7919===0)return[...Array(n).keys()].sort((p,q)=>((p*7919)%n)-((q*7919)%n));const o=new Uint32Array(n);for(let p=0,k=0;p<n;p++){o[k]=p;k=(k+7919)%n;}return o;}
let doorsDirty=false;
const mirCh=new Set();
/** 蓋到一半就不需要的區塊：已經做好的部分要還給顯示卡 */
function dropPart(job){const c=job.part;job.part=null;if(!c||job.deep)return;mirCh.delete(c);if(c.glass)glassN--;for(const m of [c.water,c.glass])if(m){transparentScene.remove(m);m.geometry.dispose();}for(const m of [c.solid,c.lava,c.grass])m?.geometry.dispose();}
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
const pendingSolidify=[],dirtyMeshes=new Set(),remesh=c=>{c.rowMask=65535;c.wDirty=true;dirtyMeshes.add(c);};
/** 改動處附近有沒有水：沒有的話水面模型不必重建 */
function waterNear(x,y,z){if(waterFlows.size)for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)if(waterFlows.has(chunkKey(Math.floor((x+i)/CS),Math.floor((z+j)/CS))))return true;for(let b=-1;b<=9;b++)for(let c=-1;c<=1;c++)for(let a=-1;a<=1;a++)if(getBaseBlock(x+a,y+b,z+c)===BLOCK.WATER)return true;return false;}
/** 改變方塊：就地更新資料，只重建受影響的網格；同一幀的多次修改合併處理 */
function setBlock(x,y,z,t,mount){
 if(y<MIN_Y||y>MAX_Y)return;
 const k=coordKey(x,y,z),cx=Math.floor(x/CS),cz=Math.floor(z/CS),ck=chunkKey(cx,cz),old_=getBaseBlock(x,y,z);if(META_M[old_]&&old_!==t)blockMeta.delete(k);if(META_M[t]&&typeof mount==='number')blockMeta.set(k,mount);
 const wNear=t===BLOCK.WATER||waterNear(x,y,z);overrides.set(k,t);if(lpvField)lpvField.dirty=true;worldDirty=true;probeDirty=true;
 if(isTorch(t)&&Array.isArray(mount))torchMounts.set(k,mount);else torchMounts.delete(k);
 if(t===BLOCK.CHEST&&!chestStores.has(k))chestStores.set(k,{});
 let ed=chunkEdits.get(ck);if(!ed){ed=new Map();chunkEdits.set(ck,ed);}ed.set(k,t);
 for(let oz=-1;oz<=1;oz++)for(let ox=-1;ox<=1;ox++){const c=chunks.get(chunkKey(cx+ox,cz+oz));if(!c)continue;c.blocks.set(x,y,z,t);if(!ox&&!oz)caveEdit(c,y);
  const X=c.cx*CS,Z=c.cz*CS;if(x>=X-1&&x<=X+CS&&z>=Z-1&&z<=Z+CS){c.rowMask|=7<<(z-Z+1)>>2&65535;dirtyMeshes.add(c);if(wNear&&!c.wDirty)c.wDirty=true;if(building?.deep===c)building=null;}}
 if(building?.blocks&&Math.abs(building.x-cx)<2&&Math.abs(building.z-cz)<2){building.blocks.set(x,y,z,t);building.stale=true;}
 farEdit(x,z);voxelWriteBlock(x,y,z,t);
 queueWaterAround(x,y,z);queueLavaAround(x,y,z);for(const [dx,dz] of horizontalWaterNeighbors){queueWater(x+dx,y+1,z+dz);queueLava(x+dx,y+1,z+dz);}
 if(passable(t)){const up=getBaseBlock(x,y+1,z);
  if((isTorch(up)&&!torchMounts.has(coordKey(x,y+1,z)))||(isPlant(up)&&up!==BLOCK.VINE))setBlock(x,y+1,z,BLOCK.AIR);
  if(getBaseBlock(x,y-1,z)===BLOCK.VINE&&t!==BLOCK.VINE)setBlock(x,y-1,z,BLOCK.AIR);
  for(const [dx,dz] of horizontalWaterNeighbors){const a=torchMounts.get(coordKey(x+dx,y,z+dz));if(a&&a[0]===dx&&a[1]===dz)setBlock(x+dx,y,z+dz,BLOCK.AIR);}}
 checkGravityAround(x,y,z);survChanged(x,y,z,t,old_,k);
}
function flushDirtyMeshes(limit=6,ms=1e9){let n=0;const t0=performance.now();for(const c of dirtyMeshes){dirtyMeshes.delete(c);if(chunks.get(chunkKey(c.cx,c.cz))!==c)continue;const m=c.rowMask||65535;meshChunk(c,c.cx,c.cz,m);if(c.wDirty||m===65535)buildWaterMesh(c,c.cx,c.cz);c.rowMask=0;c.wDirty=false;buildLavaMesh(c,c.cx,c.cz);c.group.updateMatrixWorld(true);if(++n>=limit||performance.now()-t0>ms)break;}return n;}
function updateChunks(force=false){
 const pcx=Math.floor(camera.position.x/CHUNK),pcz=Math.floor(camera.position.z/CHUNK);if(!force&&pcx===lastChunkX&&pcz===lastChunkZ)return;lastChunkX=pcx;lastChunkZ=pcz;wanted.clear();queue.length=0;
 const vd=cfg.viewDistance,radius=Math.ceil(vd/CHUNK)+1,dist=(x,z)=>Math.hypot((x+.5)*CHUNK-camera.position.x,(z+.5)*CHUNK-camera.position.z);
 for(let z=pcz-radius;z<=pcz+radius;z++)for(let x=pcx-radius;x<=pcx+radius;x++){const d=dist(x,z);if(d>vd+CHUNK*.65)continue;const k=chunkKey(x,z);wanted.add(k);if(!chunks.has(k))queue.push({x,z,k,d});}
 for(const [k,c] of chunks)if(!wanted.has(k)&&dist(c.cx,c.cz)>vd+CHUNK*1.5){chunkRev++,chunks.delete(k);lcC=null;disposeChunk(c);}
 queue.sort((a,b)=>a.d-b.d);
}
/** 每幀在時間預算內建立區塊 */
let building=null;
function buildChunkStep(budget=6){const t=performance.now();stepDeep();do{let job=building;if(job&&(job.deep?chunks.get(chunkKey(job.deep.cx,job.deep.cz))!==job.deep:!wanted.has(job.k)||chunks.has(job.k))){dropPart(job);job=building=null;}if(!job&&deepIn()){stepDeep();job=building;}if(!job){job=queue.shift();if(!job)return;if(!wanted.has(job.k)||chunks.has(job.k))continue;job.it=createGen(job.x,job.z,job);building=job;}
 const r=job.it.next();if(!r.done)continue;building=null;if(job.deep)continue;const c=r.value;chunkRev++,chunks.set(job.k,c);if(job.stale){c.air=null;c.wDirty=true;remesh(c);}if(lavaFlows.has(job.k))for(const key of lavaFlows.get(job.k).keys())queueLavaAround(...blockCoordinates(key));const flow=waterFlows.get(job.k);if(flow)for(const key of flow.keys())queueWaterAround(...blockCoordinates(key));}while(performance.now()-t<budget);}
function getGround(x,z,fromWorldY=NaN){const bx=Math.floor(x/B),bz=Math.floor(z/B),start=Number.isFinite(fromWorldY)?Math.ceil(fromWorldY/B-1e-6)-1:heightBlock(bx,bz)+14;for(let y=start;y>=MIN_Y;y--){const id=getWorldBlock(bx,y,bz);if(passable(id))continue;if(!MODEL[id])return(y+1)*B;let h=-1;const u=x/B-bx,w=z/B-bz;for(const b of boxesAt(id,bx,y,bz))if(u>=b[0]&&u<=b[3]&&w>=b[2]&&w<=b[5])h=Math.max(h,b[4]);if(h>=0)return(y+h)*B;}return MIN_Y*B;}

/* ───── 體素光追體積：紋理座標為 (x mod 256, z mod 256, y) ─────
   R=側面圖磚、G=頂面圖磚、B=種類（1 實心、2 樹葉、3 自發光）、A=到最近實心格的棋盤距離（SDF 加速） */
const VN=256,VH=WORLD_H,SDF_MAX=8;
const voxData=new Uint8Array(CS*CS*VH*4),voxMirror=new Uint8Array(VN*VN*VH),voxDirty=new Map();
const voxTex=new THREE.Data3DTexture(new Uint8Array(VN*VN*VH*4),VN,VN,VH);voxTex.minFilter=voxTex.magFilter=THREE.NearestFilter;voxTex.unpackAlignment=1;
for(let i=3;i<voxTex.image.data.length;i+=4)voxTex.image.data[i]=SDF_MAX;voxTex.needsUpdate=true;
const voxSolid=t=>T_OPAQUE[t]===1||isFoliage(t)||t===BLOCK.LAVA||t>=217&&t<=228;
const mi=(x,y,z)=>(((z&255)<<8)|(x&255))*VH+y;
/* 彩色玻璃不擋光，所以不算進距離場；另外記下位置，讓陽光射線知道會穿過哪一種玻璃 */
const glCells=new Map(),glCode=t=>t>=256&&t<=270?t-255:0;let glDirty=true,glAt=0;
/** 附近彩色玻璃的包圍盒，每四分之一秒更新 */
function glassBox(now){if(!glDirty&&now-glAt<250)return;glDirty=false;glAt=now;const a=U.uGlA.value.set(1e9,1e9,1e9),b=U.uGlB.value.set(-1e9,-1e9,-1e9),px=camera.position.x/B,pz=camera.position.z/B;if(cfg.rtGlass){/* 由近到遠合併；範圍太大時每個像素都要多走很多格，所以長寬限制在 40 格內 */const L=[];for(const g of glCells.values()){const d=Math.max(g.a[0]-px,px-g.b[0],g.a[2]-pz,pz-g.b[2],0);if(d<56)L.push([d,g]);}if(L.length>1)L.sort((p,q)=>p[0]-q[0]);
 for(const [,g] of L){const x0=Math.min(a.x,g.a[0]),x1=Math.max(b.x,g.b[0]),z0=Math.min(a.z,g.a[2]),z1=Math.max(b.z,g.b[2]);if(x1-x0>40||z1-z0>40)continue;a.set(x0,Math.min(a.y,g.a[1]),z0);b.set(x1,Math.max(b.y,g.b[1]),z1);}}if(b.x<a.x){a.set(1,1,1);b.set(0,0,0);}}
function glSet(x,y,z,t){const k=chunkKey(Math.floor(x/CS),Math.floor(z/CS));let g=glCells.get(k);const i=(y<<8)|((z&15)<<4)|(x&15),c=glCode(t);if(!c){if(g?.m.delete(i)){if(!g.m.size)glCells.delete(k);glDirty=true;}return;}if(!g)glCells.set(k,g={m:new Map(),a:[1e9,1e9,1e9],b:[-1e9,-1e9,-1e9]});g.m.set(i,c);const w=[x,y+MIN_Y,z];for(let j=0;j<3;j++){g.a[j]=Math.min(g.a[j],w[j]);g.b[j]=Math.max(g.b[j],w[j]+1);}glDirty=true;}
function voxelWriteChunk(c){glCells.delete(chunkKey(c.cx,c.cz));const g=c.blocks,x0=c.cx*CS,z0=c.cz*CS;for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){const o=((z0+z-g.z0)*GW+(x0+x-g.x0))*WORLD_H,m=mi(x0+x,0,z0+z);for(let y=0;y<VH;y++){const t=g.d[o+y];voxMirror[m+y]=voxSolid(t)?VOX_CODE[t]:0;if(t>255&&t<271)glSet(x0+x,y,z0+z,t);}}lavaVoxels(c.cx,c.cz);markVox(c.cx,c.cz,true,true);}
function voxelClearChunk(cx,cz){if(glCells.delete(chunkKey(cx,cz)))glDirty=true;for(let z=0;z<CS;z++)for(let x=0;x<CS;x++){const m=mi(cx*CS+x,0,cz*CS+z);voxMirror.fill(0,m,m+VH);}markVox(cx,cz,true,true);}
/* 玩家改了方塊：下一次上傳不能延後 */let voxEdit=false;
function voxelWriteBlock(x,y,z,t){voxEdit=true;if(t&&y>U.uTopY.value)U.uTopY.value=y;voxMirror[mi(x,y-MIN_Y,z)]=voxSolid(t)?VOX_CODE[t]:0;glSet(x,y-MIN_Y,z,t);const cx=Math.floor(x/CS),cz=Math.floor(z/CS);markVox(cx,cz,false,false);for(let b=-1;b<=1;b++)for(let a=-1;a<=1;a++)if((a||b)&&Math.floor((x+a*SDF_MAX)/CS)===cx+a&&Math.floor((z+b*SDF_MAX)/CS)===cz+b)markVox(cx+a,cz+b,false,false);}
function markVox(cx,cz,around,fresh){for(let b=around?-1:0;b<=(around?1:0);b++)for(let a=around?-1:0;a<=(around?1:0);a++){const x=(cx+a)&15,z=(cz+b)&15,k=x*16+z,f=fresh&&!a&&!b;voxDirty.set(k,f?1:voxDirty.get(k)||(around?0:2));}}
const DW=CS+2*(SDF_MAX-1);
const uploadSrc=new THREE.Data3DTexture(voxData,CS,CS,VH),uploadBox=new THREE.Box3(new THREE.Vector3(),new THREE.Vector3(CS-1,CS-1,VH-1)),uploadPos=new THREE.Vector3();
/* 距離場以位元平行計算：每一柱 96 格壓成 3 個 32 位元整數，膨脹 7 次就得到 0～8 的棋盤距離（結果與逐格掃描相同） */
const WH=VH>>5,bitA=new Uint32Array(DW*DW*WH),bitB=new Uint32Array(DW*DW*WH),sideTile=new Uint8Array(256),topTile=new Uint8Array(256),voxKind=new Uint8Array(256);let tileLut=false;
/* 0～8 的距離用 4 個位元平面計數（一次加 32 格），最後才一次解開 */
const cn0=new Uint32Array(CS*CS*WH),cn1=new Uint32Array(CS*CS*WH),cn2=new Uint32Array(CS*CS*WH),cn3=new Uint32Array(CS*CS*WH),vox32=new Uint32Array(voxData.buffer),tile32=new Uint32Array(256);
function voxelDistance(bx,bz){const A=bitA,T=bitB,R=DW*WH;for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++)for(let w=0,m=mi(bx+x,0,bz+z);w<WH;w++,o++){let v=0;for(let y=0;y<32;y+=4,m+=4){if(voxMirror[m])v|=1<<y;if(voxMirror[m+1])v|=2<<y;if(voxMirror[m+2])v|=4<<y;if(voxMirror[m+3])v|=8<<y;}A[o]=v;}
 const M=SDF_MAX-1;cn0.fill(0);cn1.fill(0);cn2.fill(0);cn3.fill(0);
 for(let l=0;;l++){/* 每一層還沒被碰到的格子距離加一 */for(let z=0,o=0;z<CS;z++)for(let x=0;x<CS;x++){const a=((z+M)*DW+x+M)*WH;for(let w=0;w<WH;w++,o++){let v=~A[a+w],t=cn0[o]&v;if(!v)continue;cn0[o]^=v;if(!(v=t))continue;t=cn1[o]&v;cn1[o]^=v;if(!(v=t))continue;t=cn2[o]&v;cn2[o]^=v;cn3[o]^=t;}}
  if(l===M)break;/* 膨脹一格：先 X、再 Z、最後 Y */
  for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++)for(let w=0;w<WH;w++,o++)T[o]=A[o]|(x?A[o-WH]:0)|(x<DW-1?A[o+WH]:0);
  for(let z=0,o=0;z<DW;z++)for(let x=0;x<DW;x++){let lo=0,c=T[o]|(z?T[o-R]:0)|(z<DW-1?T[o+R]:0);for(let w=0;w<WH;w++,o++){const n=w<WH-1?T[o+1]|(z?T[o+1-R]:0)|(z<DW-1?T[o+1+R]:0):0;A[o]=c|c<<1|c>>>1|lo>>>31|n<<31;lo=c;c=n;}}}}
/** 把一個區塊的方塊與距離排成要上傳的格式（voxData） */
function voxelPack(cx,cz){voxelDistance(cx*CS-SDF_MAX+1,cz*CS-SDF_MAX+1);const S=CS*CS,V=vox32;
 for(let z=0,q=0;z<CS;z++)for(let x=0;x<CS;x++){let m=mi(cx*CS+x,0,cz*CS+z),o=z*CS+x;for(let w=0;w<WH;w++,q++){const a=cn0[q],b=cn1[q],c=cn2[q],d=cn3[q];if(d===4294967295){for(let y=0;y<32;y++,o+=S)V[o]=134217728;m+=32;continue;}
   for(let y=0;y<32;y++,m++,o+=S){const t=voxMirror[m];V[o]=t?tile32[t]:((a>>>y&1|(b>>>y&1)<<1|(c>>>y&1)<<2|(d>>>y&1)<<3)||1)<<24;}}
  for(const k of [0,(VH-1)*S]){const g=z*CS+x+k;if(V[g]>>>24)V[g]=16777216;}}
 /* 玻璃格：距離照舊，紅色分量放玻璃編號 */for(const g of glCells.values()){const q=g.a;if((Math.floor(q[0]/CS)&15)!==(cx&15)||(Math.floor(q[2]/CS)&15)!==(cz&15))continue;for(const [i,c] of g.m){const o=(i>>8)*S+(i&255);if(V[o]>>>24)V[o]=(V[o]&0xff000000|c)>>>0;}}}
/** 體素上傳：玩家造成的變動與新區塊優先；鄰居的距離場更新等串流空檔再做，避免同一區塊重算很多次 */
function voxelUploadStep(limit=2,ms=1e9){
 voxEdit=false; if(!voxDirty.size)return;if(!tileLut){tileLut=true;for(let i=1;i<256;i++)if(names[VOX_ID[i]]||T_OPAQUE[i]){const b=VOX_ID[i];sideTile[i]=faceTile(b,[1,0,0]);topTile[i]=faceTile(b,[0,1,0]);voxKind[i]=isFoliage(b)?2:b===BLOCK.LAVA||b===BLOCK.MAGMA||luminousBlocks.has(b)?3:VTINT[b]??1;tile32[i]=sideTile[i]|topTile[i]<<8|voxKind[i]<<16;}}
 const t0=performance.now();let n=0;for(let pass=0;pass<2;pass++){if(pass&&n&&queue.length)return;for(const [k,flag] of voxDirty){if(!pass&&!flag)continue;if(pass&&queue.length&&frameNo%6)return;const fresh=flag===1||flag===true;voxDirty.delete(k);const cx=k>>4,cz=k&15;voxelPack(cx,cz);
  uploadPos.set(cx*CS,cz*CS,0);/* 直接呼叫 WebGL 上傳：three 內建的版本每次會做 5 次同步查詢 */if(voxTex.image.data){renderer.initTexture(voxTex);voxTex.image.data=null;/* 第一次上傳後記憶體裡這份 64 MB 就用不到了 */}renderer.state.bindTexture(gl.TEXTURE_3D,renderer.properties.get(voxTex).__webglTexture);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);gl.texSubImage3D(gl.TEXTURE_3D,0,cx*CS,cz*CS,0,CS,CS,VH,gl.RGBA,gl.UNSIGNED_BYTE,voxData);
  if(flag)rtColumn(cx,cz);if(fresh)irradianceInvalidate(cx,cz);
  if(++n>=limit||performance.now()-t0>ms)return;}}
}
