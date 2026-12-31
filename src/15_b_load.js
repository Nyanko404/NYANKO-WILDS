/* ───── 預載：玩到一半才會產生的東西，全部在進遊戲前做完 ───── */
const preRT=new THREE.WebGLRenderTarget(4,4),preMat=new THREE.MeshBasicMaterial(),preScene=new THREE.Scene(),preMesh=new THREE.Mesh(quadGeo,preMat);preMesh.frustumCulled=false;preScene.add(preMesh);
/** 把幾何資料送進顯示卡記憶體；畫進 4×4 的小圖，不影響畫面 */
function uploadGeos(L){const o=renderer.getRenderTarget(),a=renderer.autoClear;renderer.setRenderTarget(preRT);renderer.autoClear=false;for(const g of L)if(g?.attributes?.position){preMesh.geometry=g;renderer.render(preScene,camera);}preMesh.geometry=quadGeo;renderer.setRenderTarget(o);renderer.autoClear=a;}
const treeGeos=o=>{const L=[];o.traverse(q=>{if(q.geometry&&!q.isInstancedMesh)L.push(q.geometry);});return L;};
/** onStep(完成, 總數)；每一批最多佔用約 12 毫秒，畫面上的進度不會卡住 */
async function preloadAll(onStep){
 const T=[];
 for(const k in SPECIES)T.push(()=>{const m=makeModel(k,SPECIES[k].model),L=crowdGroup(k).map(e=>e.g);blasPreload(Object.values(m.parts).map(q=>q.userData.low));uploadGeos(L);freeModel(k,m);});
 for(let i=0;i<3;i++)T.push(()=>{const k='v'+i,m=makeModel(k,villagerModel(i)),L=crowdGroup(k).map(e=>e.g);blasPreload(Object.values(m.parts).map(q=>q.userData.low));uploadGeos(L);freeModel(k,m);});
 for(const k in ARMS_MODEL)T.push(()=>armsIcon(k));
 for(const i in ARM)T.push(()=>{const w=ARM[i];if(w.rh)uploadGeos([gloveGeo(w.rh,0)]);if(w.lh)uploadGeos([gloveGeo(w.lh,1)]);});
 for(const i in names){const id=+i;if(!names[id])continue;T.push(()=>{iconOf(id,40);if(MODEL[id]&&!isGear(id))uploadGeos([itemGeo(id)]);});}
 T.push(()=>{const L=treeGeos(body.root);uploadGeos(L);blasPreload(L);});T.push(()=>uploadGeos([...treeGeos(scene),...treeGeos(transparentScene),...treeGeos(handScene)]));
 const n=T.length;let t=performance.now();for(let i=0;i<n;i++){try{T[i]();}catch(e){console.warn('預載略過',e);}if(performance.now()-t>12){onStep?.(i+1,n);await wait(0);if(gl.isContextLost())throw new Error('lost');t=performance.now();}}onStep?.(n,n);
}
/* ───── 進入世界：地形、光照與畫面都準備好才開始 ───── */
const WARM_ID=BLOCK.STONE;let entering=false;
async function enterWorld(f){touchFull();
 if(entering)return;entering=true;const el=$('boot'),old=holding,t0=performance.now();let ok=false;
 el.classList.remove('off');bar(0);say('正在讀取世界');await wait(30);holding=true;
 try{f?.();worldLoaded=true;
  /* 相機放到玩家的位置，讓周圍的地形先產生 */const eye=()=>{camera.position.set(player.pos.x,player.pos.y+player.eye,player.pos.z);camera.rotation.set(pitch,yaw,0,'YXZ');camera.updateMatrixWorld(true);};eye();updateChunks(true);
  const all=Math.max(1,wanted.size),have=()=>{let n=0;for(const k of wanted)if(chunks.has(k))n++;return n;};
  while(queue.length&&performance.now()-t0<20000){buildChunkStep(24);voxelUploadStep(4);const n=have();say(`正在產生地形 ${n}／${all}`);bar(.6*n/all);await wait(0);if(gl.isContextLost())throw new Error('lost');}
  for(let i=0;i<400&&voxDirty.size;i++){voxelUploadStep(4,12);if(i%4===3)await wait(0);}
  /* 遠景也先算好，開玩後才不必邊走邊補 */{const h0=performance.now();stepHall(1);while(hallBusy()&&performance.now()-h0<4000){stepHall(24);await new Promise(r=>setTimeout(r));}}if(cfg.farLand){let tot=1;const f0=performance.now();stepFar(1);while((farWant.length||farJob)&&performance.now()-f0<9000){stepFar(24);const r=farWant.length+1;tot=Math.max(tot,r);say(`正在產生遠景 ${tot-r}／${tot}`);bar(.6+.15*(1-r/tot));await wait(0);}}
  /* 先畫幾幀：陰影、間接光與各種物件的繪圖路徑都走過一次 */say('正在準備光影');uploadGeos(treeGeos(scene));const gs=gameStarted;let t=performance.now(),m=null,slow=0;lastT=t;
  try{const d=camF(),p=player.pos;m=addMob('cow',p.x+d.x*9,p.y,p.z+d.z*9)??mobs[mobs.length-1];
   for(let i=0;i<14;i++){eye();putWarm=i<4;if(i===4&&m){const q=mobs.indexOf(m);if(q>=0)removeMob(q);m=null;}t+=16;gameStarted=true;frame(t,true);slow=await gpuIdle();bar(.75+.25*(i+1)/14);await wait(0);if(slow>400&&i>4)break;}
  }finally{putWarm=false;gameStarted=gs;if(m){const q=mobs.indexOf(m);if(q>=0)removeMob(q);}}
  ok=gameWarm=true;
 }catch(e){if(gl.isContextLost())throw e;console.error(e);notify('讀取世界失敗：'+e.message);}
 finally{holding=old;entering=false;lastT=performance.now();resetHistory();}
 if(!ok){el.classList.add('off');openScreen('menu');return;}
 const go=()=>{el.classList.add('off');play();};bar(1);
 /* 瀏覽器規定鎖定滑鼠要有剛按下的動作；載入太久就請玩家再按一次 */
 if(touch.on||freeLook||!navigator.userActivation||navigator.userActivation.isActive){go();return;}
 say('準備完成');const b=btn('進入世界',()=>{b.remove();removeEventListener('keydown',key,true);go();},'main hero');b.style.marginTop='18px';b.style.maxWidth='420px';const key=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();b.click();}};addEventListener('keydown',key,true);el.append(b);b.focus();
}
let putWarm=false;
