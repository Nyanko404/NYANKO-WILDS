/* ───── 地下空洞的遠景 ─────
   空洞的地板、頂板只由 (x,z) 決定，所以載入範圍外也能先算出模型，和近處的真方塊無縫接上。
   每塊 64 格見方；近的 1 格精度，遠的 2 格精度。只有人在地底、而且看得到載入範圍外的深處時才畫。 */
const HALL_R={low:140,medium:170,high:205,ultra:240},hallMask=farMask.clone();hallMask.image={data:new Uint8Array(4096),width:64,height:64};
const hallMat=farMk(hallMask,1),hallWater=farWk(hallMask),hallT=new Map(),hallDraw=[];let hallJob=null,hallWant=[],hallAt=null,hallN='',hallSel=false;
const hallRad=()=>HALL_R[cfg.farLand?cfg.farLod:'low']??HALL_R.high,hallIn=()=>player.pos.y<-14*B,hallBusy=()=>!!(hallJob||hallWant.length);
/** 視線盡頭的距離（世界單位）；不在深處時為 0，維持地表的淡出方式 */
const hallRim=()=>camera.position.y<-30*B&&U.uCave.value>.5?hallDraw.length?hallRad()*B:cfg.viewDistance:0;
function* hallTile(X0,Z0,C){const N=64/C+2,x0=X0-C,z0=Z0-C,U_=new Array(N*N),G=new FarGeo(),W=new Uint8Array(N*N),cpc=CS/C,nb=[1,-1,N,-N];let t=performance.now(),any=false;const tick=()=>performance.now()-t>.6;
 for(let j=0,o=0;j<N;j++)for(let i=0;i<N;i++,o++){const q=underCol(x0+i*C,z0+j*C);U_[o]=q;if(q)any=true;if((i&15)===15&&tick()){yield;t=performance.now();}}
 if(!any)return null;const tl=(l,b)=>TINTED[l]?0x808080:T_T[b]??T_W;
 for(let j=1;j<N-1;j++){for(let i=1;i<N-1;i++){const o=j*N+i,u=U_[o],lx=(i-1)*C,lz=(j-1)*C,x=x0+i*C,z=z0+j*C,cw=((i-1)/cpc|0)<<3|((j-1)/cpc|0)<<7,b=u&&UNDER[u.b];
   const face=(f,y0,y1,id)=>{const l=faceTile(id,f===0?FACE_Y:f===5?[0,-1,0]:FACE_X);G.box(f,lx,y0,lz,lx+C,y1,lz+C,cw,tl(l,id),l);};
   if(u){face(0,u.f,u.f+1,underBlock(x,u.f,z,u));face(5,u.c,u.c+1,underBlock(x,u.c,z,u));
    if(u.w>u.f){if(u.b==='u_inferno')face(0,u.w,u.w+1,BLOCK.LAVA);else if(u.b==='u_ice')face(0,u.w,u.w+1,BLOCK.ICE);else W[o]=1;}}
   /* 側面：這一格的岩石露給隔壁空洞的部分。塊的邊緣多墊一段，不同精度相鄰時不會露縫 */
   for(let d=0;d<4;d++){const p=U_[o+nb[d]];if(!p)continue;const edge=d===0?i===N-2:d===1?i===1:d===2?j===N-2:j===1,s=edge?C*2:0;
    if(!u){face(d+1,p.f+1-s,p.c+s,BLOCK.DEEPSLATE);continue;}const a=Math.min(p.f,edge?u.f-s:p.f),e=Math.max(p.c,edge?u.c+s:p.c);if(a<u.f){face(d+1,u.f,u.f+1,underBlock(x,u.f,z,u));if(a+1<u.f)face(d+1,a+1,u.f,b.under);}if(e>u.c)face(d+1,u.c,e,b.roof);}
  }if(tick()){yield;t=performance.now();}}
 yield;if(!G.n)return null;const g=yield* G.build();g.userData.sea=farSea(W,N,C);return g;}
function hallDrop(t){if(t.m){scene.remove(t.m);t.m.geometry.dispose();}if(t.w){transparentScene.remove(t.w);t.w.geometry.dispose();}}
function hallStore(j,g){const k=j.x+','+j.z,o=hallT.get(k);if(o)hallDrop(o);if(!g){hallT.set(k,{m:null,w:null,C:j.C});return;}const s=32*B,[a,b]=g.userData.y,m=new THREE.Mesh(g,hallMat);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(s,(a+b)/2,s),Math.hypot(s,s,(b-a)/2));
 m.position.set(j.x*B,0,j.z*B);m.renderOrder=5;m.matrixAutoUpdate=false;m.updateMatrix();m.updateMatrixWorld(true);m.visible=false;m.userData.S=s*2;m.onBeforeRender=farRange;m.onAfterRender=farRangeEnd;scene.add(m);
 let w=null;const e=g.userData.sea;if(e){w=new THREE.Mesh(e,hallWater);e.boundingSphere=new THREE.Sphere(new THREE.Vector3(s,SEA*B,s),s*1.5);w.position.set(j.x*B,(U_LAKE-SEA)*B,j.z*B);w.matrixAutoUpdate=false;w.updateMatrix();w.updateMatrixWorld(true);w.renderOrder=1;w.layers.enable(LAYER_WATER);w.visible=false;transparentScene.add(w);g.userData.sea=null;}
 hallT.set(k,{m,w,C:j.C});}
function hallPick(){const R=hallRad(),px=player.pos.x/B,pz=player.pos.z/B,s=64,W=[],near=cfg.viewDistance/B+32,D=(x,z)=>Math.hypot(Math.max(x-px,0,px-x-s),Math.max(z-pz,0,pz-z-s));
 for(const t of hallDraw)farShow(t,false);hallDraw.length=0;
 for(let z=Math.floor((pz-R)/s)*s;z<=pz+R;z+=s)for(let x=Math.floor((px-R)/s)*s;x<=px+R;x+=s){const d=D(x,z);if(d>=R)continue;const t=hallT.get(x+','+z);let full=true;for(let j=0;j<4&&full;j++)for(let i=0;i<4;i++)if(!chunks.get(chunkKey(x/CS+i,z/CS+j))?.deepRdy){full=false;break;}
  const C=d<near?1:2;/* 先有粗的就先畫，靠近再換細的；離開一段距離才換回粗的 */if(!t||t.C>C||t.C<C&&d>near+48)W.push({x,z,C,p:d+(t?500:0)});if(t?.m&&!full){farShow(t,true);hallDraw.push(t);}}
 hallWant=W.sort((a,b)=>a.p-b.p);for(const [k,t] of hallT){const [x,z]=k.split(',').map(Number);if(D(x,z)>R+96){hallDrop(t);hallT.delete(k);}}hallAt=[px,pz];hallSel=false;}
function hallReset(){hallJob=null;hallWant=[];hallAt=null;hallN='';hallDraw.length=0;for(const t of hallT.values())hallDrop(t);hallT.clear();}
/** 每幀呼叫：人在地面時只做一次判斷就離開 */
function stepHall(ms){if(!hallIn()){if(hallT.size&&player.pos.y>8*B)hallReset();else if(hallDraw.length){for(const t of hallDraw)farShow(t,false);hallDraw.length=0;hallAt=null;}return;}
 const n=chunkRev+','+hallRev;if(n!==hallN){hallN=n;const d=hallMask.image.data;d.fill(0);for(const c of chunks.values())if(c.deepRdy)d[(c.cz&63)*64+(c.cx&63)]=255;hallMask.needsUpdate=true;hallSel=true;}
 if(!hallAt||hallSel||Math.hypot(player.pos.x/B-hallAt[0],player.pos.z/B-hallAt[1])>=8)hallPick();
 const t=performance.now();while(performance.now()-t<ms){if(!hallJob){const j=hallWant.shift();if(!j)break;hallJob={...j,it:hallTile(j.x,j.z,j.C)};}
  const r=hallJob.it.next();if(r.done){const j=hallJob;hallJob=null;hallStore(j,r.value);hallPick();}}}
