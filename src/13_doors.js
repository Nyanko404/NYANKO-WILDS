/* ───── 門：薄門板繞鉸鏈轉動，開、關都有動畫 ───── */
const doorEnt=new Map(),DOOR_T=.09;
/** 門板方向：0 沿 X 軸、1 沿 Z 軸，依兩側牆面決定 */
function doorAxis(x,y,z){const s=(a,b)=>{const t=getWorldBlock(x+a,y,z+b);return t&&!passable(t)?1:0;};return s(0,1)+s(0,-1)>s(1,0)+s(-1,0)?1:0;}
const doorGeo=(()=>{const c={};return h=>c[h]??=(()=>{const G=new Geo(400),n={get:()=>0};for(let y=0;y<h;y++)for(const f of faceDefs){if(f.d[1]>0&&y<h-1||f.d[1]<0&&y>0)continue;appendFace(G,0,y,0,BLOCK.DOOR,f,0,0,n,[0,0,-DOOR_T,1,1,DOOR_T],WHITE_TINT,0);}
 const M=0xb8a070,I=0x4a4c50,b=[];for(const s of [-1,1])b.push([3.35,3.5*h/2,s*.36,3.62,3.95*h/2,s*.5,M,0,70],[3.05,3.68*h/2,s*.5,3.62,3.8*h/2,s*.62,M,0,70]);for(let i=0;i<h;i++)b.push([-.06,i*B+1.1,-.44,.5,i*B+1.5,.44,I,0,110],[-.06,i*B+2.6,-.44,.5,i*B+3,.44,I,0,110]);return[G.build(),boxGeo(b)];})();})();
function makeDoor(k,x,y,z,h,ax){const g=new THREE.Group();for(const q of doorGeo(h)){const m=new THREE.Mesh(q,blockMat);m.layers.enable(LAYER_SHADOW);g.add(m);}
 /* 鉸鏈在門板一端；ax＝1 時整扇門轉 90° */g.position.set((x+(ax?.5:0))*B,y*B,(z+(ax?1:.5))*B);scene.add(g);const e={g,x,y,z,h,ax,a:0,v:0,o:null};doorEnt.set(k,e);return e;}
function syncDoors(){doorsDirty=false;const want=new Map();for(const c of chunks.values())if(c.doors)for(const [x,y,z,h] of c.doors)if(getWorldBlock(x,y,z)===BLOCK.DOOR)want.set(coordKey(x,y,z),[x,y,z,getWorldBlock(x,y+1,z)===BLOCK.DOOR?2:1]);
 for(const [k,e] of doorEnt)if(!want.has(k)&&getWorldBlock(e.x,e.y,e.z)===BLOCK.DOOR&&getWorldBlock(e.x,e.y-1,e.z)!==BLOCK.DOOR)want.set(k,[e.x,e.y,e.z,getWorldBlock(e.x,e.y+1,e.z)===BLOCK.DOOR?2:1]);
 for(const [k,d] of openDoors){if(!chunks.has(chunkKey(Math.floor(d.x/CS),Math.floor(d.z/CS))))continue;/* 門洞被別的方塊佔用就不再保留 */const q=getWorldBlock(d.x,d.y,d.z);if(q&&!passable(q)){openDoors.delete(k);worldDirty=true;continue;}want.set(k,[d.x,d.y,d.z,d.height||1]);}
 for(const [k,e] of doorEnt){const w=want.get(k);if(!w||w[3]!==e.h){scene.remove(e.g);doorEnt.delete(k);}}
 for(const [k,[x,y,z,h]] of want)if(!doorEnt.has(k)){const d=openDoors.get(k),e=makeDoor(k,x,y,z,h,d?.ax??doorAxis(x,y,z));if(d)e.a=(d.s||1)*Math.PI/2;}
}
let doorT=0;
function stepDoors(dt){if((doorT-=dt)<0){doorT=.5;doorsDirty=true;}if(doorsDirty)syncDoors();
 for(const [k,e] of doorEnt){const d=openDoors.get(k),t=d?(d.s||1)*Math.PI/2*.97:0;if(!d&&!e.v&&!e.a){const x=doorAxis(e.x,e.y,e.z);if(x!==e.ax){e.ax=x;e.g.position.set((e.x+(x?.5:0))*B,e.y*B,(e.z+(x?1:.5))*B);}}
  const n=Math.max(1,Math.ceil(dt/.012)),q=dt/n;for(let i=0;i<n;i++){e.v+=((t-e.a)*46-e.v*(d?9.6:11.5))*q;e.a+=e.v*q;}
  if(!d&&e.s&&e.a*e.s<0){/* 關到門框時輕輕碰一下 */e.a=0;e.v=Math.abs(e.v)>.8?-e.v*.12:0;}if(Math.abs(e.v)<.004&&Math.abs(t-e.a)<.002){e.v=0;e.a=t;}if(d)e.s=Math.sign(t);
  e.g.rotation.y=(e.ax?Math.PI/2:0)+e.a;}}
/** 開門：往玩家的反方向轉 */
function openDoor(x,y,z){const ax=doorAxis(x,y,z),k=coordKey(x,y,z),h=getWorldBlock(x,y+1,z)===BLOCK.DOOR?2:1,p=player.pos,s=ax?(p.x>(x+.5)*B?1:-1):(p.z>(z+.5)*B?1:-1);
 if(!doorEnt.has(k))makeDoor(k,x,y,z,h,ax);openDoors.set(k,{x,y,z,height:h,ax,s});setBlock(x,y,z,0);if(h>1)setBlock(x,y+1,z,0);sfx('door');notify('門已打開，對著門按右鍵或互動鍵可以關上');}
/** 準心對著打開的門板時關門 */
function closeAimedDoor(){const o=aimO(),d=camDir;let b=null,bt=Math.min(22,aim?.t??1e9);for(const [k,e] of doorEnt){const q=openDoors.get(k);if(!q)continue;const s=e.a>0?1:-1,X=e.g.position.x,Z=e.g.position.z,H=e.h*B,lo=e.ax?[s>0?X-B:X,e.y*B,Z-.6]:[X-.6,e.y*B,s>0?Z-B:Z],hi=[lo[0]+(e.ax?B:1.2),lo[1]+H,lo[2]+(e.ax?1.2:B)];let a=0,c=bt,ok=true;const O=[o.x,o.y,o.z],D=[d.x,d.y,d.z];for(let i=0;i<3;i++){const v=1/(D[i]||1e-9);let t0=(lo[i]-O[i])*v,t1=(hi[i]-O[i])*v;if(t0>t1)[t0,t1]=[t1,t0];a=Math.max(a,t0);c=Math.min(c,t1);if(a>c){ok=false;break;}}if(ok&&a<bt){bt=a;b={key:k,...q};}}return b?closeDoor(b):false;}
