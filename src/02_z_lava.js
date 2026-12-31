/* ───── 液態岩漿：會流動、往低處走、遇水凝固、燒掉花草，並點燃旁邊的木頭 ─────
   和水用同一種做法（來源方塊＋流動等級），但較慢、較濃，最多向外流三格；流動部分不寫進存檔，由來源重新算出 */
const lavaFlows=new Map(),lavaPending=new Map(),lavaDirty=new Map(),LAVA_STEP=.42,LAVA_DEC=2,lavaGeo=new Geo(512),HN=[[1,0],[-1,0],[0,1],[0,-1]];let lavaT=0;
const lavaLv=(x,y,z)=>lavaFlows.get(chunkKey(Math.floor(x/CS),Math.floor(z/CS)))?.get(coordKey(x,y,z))??0;
function lavaLevel(x,y,z){const b=getBaseBlock(x,y,z);return b===BLOCK.LAVA?WATER_SOURCE:b===BLOCK.AIR?lavaLv(x,y,z):0;}
function queueLava(x,y,z){if(y>MIN_Y)lavaPending.set(coordKey(x,y,z),[x,y,z]);}
function queueLavaAround(x,y,z){queueLava(x,y,z);queueLava(x,y-1,z);queueLava(x,y+1,z);for(const [a,b] of HN)queueLava(x+a,y,z+b);}
const lavaOpen=(x,y,z)=>{const b=getBaseBlock(x,y,z);return b===BLOCK.AIR||T_PLANT[b]===1||b===BLOCK.PETALS;};
/** 岩漿會往最近的落差流，像河一樣，不會鋪滿整片山坡；回傳可以流的方向（位元），沒有落差就四面都流 */
function lavaDirs(x,y,z){let best=9,m=0;HN.forEach(([a,b],i)=>{for(let k=1;k<=3;k++){if(!lavaOpen(x+a*k,y,z+b*k))return;if(lavaOpen(x+a*k,y-1,z+b*k)){if(k<best){best=k;m=0;}if(k===best)m|=1<<i;return;}}});return m||15;}
function desiredLava(x,y,z){
 if(!lavaOpen(x,y,z)||waterLevel(x,y,z))return 0;if(lavaLevel(x,y+1,z))return WATER_SOURCE;let lv=0;
 for(let i=0;i<4;i++){const nx=x+HN[i][0],nz=z+HN[i][1],n=lavaLevel(nx,y,nz);if(n<=LAVA_DEC||n-LAVA_DEC<=lv)continue;
  if(getBaseBlock(nx,y,nz)!==BLOCK.LAVA&&(lavaOpen(nx,y-1,nz)||getBaseBlock(nx,y-1,nz)===BLOCK.LAVA))continue;/* 懸空的只往下落 */
  if(!(lavaDirs(nx,y,nz)&1<<(i^1)))continue;lv=n-LAVA_DEC;}
 return lv;
}
const wetBy=(x,y,z)=>{for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]])if(waterLevel(x+a,y+b,z+c))return true;return false;};
function hiss(x,y,z){burstAt((x+.5)*B,(y+1)*B,(z+.5)*B,P_STEAM,14);sfx('sizzle',{x:x*B,y:y*B,z:z*B});}
function stepLava(dt){
 lavaT+=dt;
 if(lavaT>=LAVA_STEP&&lavaPending.size){lavaT=0;const batch=[];for(const [k,p] of lavaPending){lavaPending.delete(k);batch.push([k,p]);if(batch.length===96)break;}
  for(const b of batch){b.push(desiredLava(...b[1]));}
  for(const [k,[x,y,z],next] of batch){const cx=Math.floor(x/CS),cz=Math.floor(z/CS),ck=chunkKey(cx,cz),base=getBaseBlock(x,y,z);
   /* 來源碰到水變黑曜石 */if(base===BLOCK.LAVA){if(wetBy(x,y,z)){setBlock(x,y,z,BLOCK.OBSIDIAN);hiss(x,y,z);}continue;}
   let f=lavaFlows.get(ck);if((f?.get(k)??0)===next)continue;
   if(next){if(!chunks.has(ck))continue;
    /* 流動的岩漿碰到水變鵝卵石；從上方落進水裡，水變成玄武岩 */if(wetBy(x,y,z)){if(f?.delete(k)&&!f.size)lavaFlows.delete(ck);setBlock(x,y,z,BLOCK.COBBLE);hiss(x,y,z);continue;}
    if(waterLevel(x,y-1,z)){setBlock(x,y-1,z,BLOCK.BASALT);hiss(x,y-1,z);}
    if(base){setBlock(x,y,z,0);burstAt((x+.5)*B,(y+.4)*B,(z+.5)*B,P_FIRE,8);}
    if(!f){f=new Map();lavaFlows.set(ck,f);}f.set(k,next);
    for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]]){const id=getBaseBlock(x+a,y+b,z+c);if((isFoliage(id)||T_WOOD[id])&&Math.random()<.35)addFire(x+a,y+b,z+c);}
   }else{f.delete(k);if(!f.size)lavaFlows.delete(ck);}
   voxelWriteBlock(x,y,z,next?BLOCK.LAVA:getBaseBlock(x,y,z));probeDirty=true;queueLavaAround(x,y,z);
   for(let b=Math.floor((z-1)/CS);b<=Math.floor((z+1)/CS);b++)for(let a=Math.floor((x-1)/CS);a<=Math.floor((x+1)/CS);a++){const i=chunkKey(a,b);if(chunks.has(i))lavaDirty.set(i,[a,b]);}}
 }
 const j=lavaDirty.entries().next().value;if(j){const c=chunks.get(j[0]);lavaDirty.delete(j[0]);if(c)buildLavaMesh(c,...j[1]);}
}
/** 體素光追與區塊重建時，把流動中的岩漿補回去 */
function lavaVoxels(cx,cz){const f=lavaFlows.get(chunkKey(cx,cz));if(f)for(const k of f.keys()){const [x,y,z]=blockCoordinates(k);voxMirror[mi(x,y-MIN_Y,z)]=BLOCK.LAVA;}}
function lavaCorners(at,x,y,z){return[0,1].map(dz=>[0,1].map(dx=>{let h=0;for(let oz=-1;oz<=0;oz++)for(let ox=-1;ox<=0;ox++){const X=x+dx+ox,Z=z+dz+oz;if(at(X,y,Z)!==BLOCK.LAVA)continue;if(at(X,y+1,Z)===BLOCK.LAVA)return 1;h=Math.max(h,(lavaLv(X,y,Z)||WATER_SOURCE)/WATER_SOURCE*.88);}return h;}));}
/** 相機或物體在岩漿裡時回傳液面高度 */
function lavaAtPoint(x,y,z){const X=Math.floor(x/B),Y=Math.floor(y/B),Z=Math.floor(z/B);if(getWorldBlock(X,Y,Z)!==BLOCK.LAVA)return null;const c=lavaCorners(getWorldBlock,X,Y,Z),u=x/B-X,v=z/B-Z,t=(Y+mix(mix(...c[0],u),mix(...c[1],u),v))*B;return y<t?t:null;}
/* 岩漿或實心方塊：這一面不會露出來 */const T_NOLV=T_OPAQUE.map((v,i)=>v||i===BLOCK.LAVA?1:0);
function buildLavaMesh(chunk,cx,cz){
 const g=chunk.blocks,flows=[],cells=[],x0=cx*CS,z0=cz*CS,ck=chunkKey(cx,cz),G=lavaGeo.reset(),L=[],E=[];for(let z=cz-1;z<=cz+1;z++)for(let x=cx-1;x<=cx+1;x++){const f=lavaFlows.get(chunkKey(x,z));if(f?.size)flows.push(f);}
 const at=(x,y,z)=>{const b=g.get(x,y,z);if(b||!flows.length)return b;const k=coordKey(x,y,z);for(const f of flows)if(f.has(k))return BLOCK.LAVA;return 0;};
 for(let z=z0;z<z0+CS;z++)for(let x=x0;x<x0+CS;x++){const o=((z-g.z0)*GW+(x-g.x0))*WORLD_H;for(let y=chunk.deepOn===false?Math.max(0,chunk.deepY-MIN_Y):0;y<WORLD_H;y++)if(g.d[o+y]===BLOCK.LAVA&&!(g.d[o+y+1]===BLOCK.LAVA&&T_NOLV[g.d[o+y-1]]&&T_NOLV[g.d[o+y+WORLD_H]]&&T_NOLV[g.d[o+y-WORLD_H]]&&T_NOLV[g.d[o+y+GW*WORLD_H]]&&T_NOLV[g.d[o+y-GW*WORLD_H]]))cells.push(x,y+MIN_Y,z);}
 const own=lavaFlows.get(ck);if(own)for(const k of own.keys()){const [x,y,z]=blockCoordinates(k);if(!g.get(x,y,z))cells.push(x,y,z);}
 const uv=TILE_UV[BLOCK.LAVA];
 for(let q=0;q<cells.length;q+=3){const x=cells[q],y=cells[q+1],z=cells[q+2],up=at(x,y+1,z);let c=null,dx=0,dz=0;
  for(const face of faceDefs){const [a,b,d]=face.d,nb=at(x+a,y+b,z+d);if(nb===BLOCK.LAVA||T_OPAQUE[nb]||y===MIN_Y&&b<0)continue;
   if(!c){c=lavaCorners(at,x,y,z);/* 流向：指向較低的一側，或旁邊有落差的方向 */dx=c[0][0]+c[1][0]-c[0][1]-c[1][1];dz=c[0][0]+c[0][1]-c[1][0]-c[1][1];for(const [i,j] of HN)if(!at(x+i,y,z+j)&&!T_OPAQUE[at(x+i,y-1,z+j)]){dx+=i*.7;dz+=j*.7;}const l=Math.max(1,Math.hypot(dx,dz));dx/=l;dz/=l;}
   G.room(4,6);const s=G.n;for(let i=0;i<4;i++){const v=face.v[i],w=face.uvc[i];G.vert((x-x0+v[0])*B,(y+(v[1]?c[v[2]][v[0]]:0))*B,(z-z0+v[2])*B,a,b,d,128+dx*127,128+dz*127,128,1,w[0]?uv[2]:uv[0],w[1]?uv[3]:uv[1],0,0,0,up?0:1);}G.quad(s,0);}
  if(!up||!T_OPAQUE[up]&&up!==BLOCK.LAVA){if((x+z*3+y)%5===0)L.push({x,y,z,type:BLOCK.LAVA});if(rand2(x,z,6)<.3)E.push(x,y,z,3);if(chunk.vent&&chunk.vent[0]===x&&chunk.vent[1]===z)E.push(x,y,z,6);}}
 if(chunk.lava){chunk.group.remove(chunk.lava);chunk.lava.geometry.dispose();chunk.lava=null;}
 chunk.lights=(chunk.lights??[]).filter(l=>l.type!==BLOCK.LAVA).concat(L);chunk.emBase??=chunk.emitters;chunk.emitters=E.length?chunk.emBase.concat(E):chunk.emBase;
 if(!G.n)return;const m=chunk.lava=new THREE.Mesh(G.build(),blockMat);m.layers.enable(LAYER_SHADOW);m.layers.enable(LAYER_PRE);m.matrixAutoUpdate=false;setCut(m);chunk.group.add(m);m.updateMatrixWorld(true);
}
/* ───── 火山活動：火口冒煙，偶爾噴發（只有視覺、聲音與輕微震動，不破壞地形） ───── */
const volc={t:9,on:0,q:0,s:null};
function stepVolcano(dt){
 volc.t-=dt;if(volc.t<0){volc.t=1.5;const p=player.pos;volc.s=volcanoNear(p.x/B,p.z/B,46);if(volc.s&&volc.on<=0&&Math.random()<.055){volc.on=5+Math.random()*4;sfx('rumble',{x:volc.s.x*B,y:volc.s.lake*B,z:volc.s.z*B});}}
 const s=volc.s;if(!s||volc.on<=0)return;volc.on-=dt;volc.q+=dt*38*Math.max(.3,Math.min(1.4,cfg.particles));const X=(s.x+.5)*B,Y=(s.lake+1)*B,Z=(s.z+.5)*B,d=Math.hypot(X-player.pos.x,Z-player.pos.z);
 while(volc.q>1){volc.q--;const a=Math.random()*6.283,r=Math.random();emit(X+Math.cos(a)*r*6,Y,Z+Math.sin(a)*r*6,Math.cos(a)*(3+r*13),20+Math.random()*24,Math.sin(a)*(3+r*13),Math.random()<.3?P_SMOKE:P_EMBER,1.5);}
 if(d<170)shake=Math.max(shake,.10*(1-d/170));
}
