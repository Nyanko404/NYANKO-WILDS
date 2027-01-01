/* ───── 主迴圈 ───── */
let bgMs=0,farWait=0,dtS=1/60,dtE=0,lastT=0,fps=60,stopped=false,dynT=0,exT=0,sunT=0,bootN=0,menuYaw=.6;
function simulate(dt,active){
 flashLights.length=0;
 if(active||screenName==='inventory'){stepWater(dt);stepLava(dt);if(!dim)stepVolcano(dt);stepPlayer(dt,active);updateAim(active);if(!photo)stepActions(dt,active);spawnStep(dt);stepMobs(dt);if(!dim)stepFish(dt);stepVillagers(dt,performance.now());stepFelling(dt);exT-=dt;if(exT<0){exT=.7;explore();}}
 stepCubes(dt);if(active||screenName==='inventory')stepSurv(dt,active);const t=U.uTime.value;stepDrops(dt,t);stepFallers(dt);stepFuses(dt,t);stepDoors(dt);stepArmsFx(dt);stepFx(dt);
}
/** 動態解析度：看顯示卡實際花的時間，不看會被垂直同步鎖住的幀率。以 5% 為一格，並留緩衝避免來回跳 */
let dynWait=0,dynBad=0;
function dynStep(dt){dynT-=dt;if(dynT>0||frameNo<60)return;dynT=.5;const bud=1000/goalFps()*(fg.run?1.6:.9),ms=gpuT.ms,has=gpuT.ext&&ms>0,r=has?bud/ms:(fg.run?fg.out:fps)/goalFps()/.97;let s=dynScale;
 /* 先放寬看不太出來的項目，再降解析度；恢復時相反 */const L=cfg.sched?sched.lv:0;
 if(r<.97){dynWait=6;if(cfg.sched&&L<1||cfg.sched&&(dx.on||dynScale<=.75)&&L<3){schedSet(L+1);dynT=.8;return;}s=dynScale*Math.max(.75,Math.sqrt(r*.97));if(cfg.sched&&L<3)s=Math.max(s,.75);}
 else if((dynWait-=1)<0&&(has?r>1.3:r>1)){if(L>1||L&&dynScale>=1){dynWait=has?6:16;schedSet(L-1);return;}if(dynScale<1){s=dynScale+.05;dynWait=has?4:16;}}
 if(dx.on){/* DLSS 模式只往下降一檔就停住：換解析度會重建資源，不能來回跳。算圖超過 24 毫秒才考慮 */if(cfg.dynRes&&has&&ms>24&&L>=3&&dynScale>.7&&!dx.force){if(++dynBad>5){dynBad=0;const b=dx.sc(),k=b*dynScale,n=k>.62?.58:k>.54?.5:k>.45&&ms>40?.333:0;if(n){dynScale=n/b;gpuT.n=0;resizeTargets();}}}else dynBad=0;return;}s=clamp(Math.round(s*20)/20,.5,1);if(s!==dynScale){dynScale=s;gpuT.n=0;resizeTargets();}}
/** 主選單攝影機高度：平常在出生點上方 27，路徑前方有山壁或樹冠時提早升高，不會穿進地裡 */
let menuH=NaN,menuNeed=0,menuT=0;
function menuEye(p,dt){
 if((menuT-=dt)<=0||menuH!==menuH){menuT=.4;let top=-1e9;const lo=Math.floor(p.y/B);
  for(const a of [0,.05,.1,.15])for(const r of [22,28,34,40]){const x=Math.floor((p.x+Math.sin(menuYaw+a)*r)/B),z=Math.floor((p.z+Math.cos(menuYaw+a)*r)/B);for(let y=MIN_Y+WORLD_H-1;y>lo&&y>top;y--)if(getWorldBlock(x,y,z)){top=y;break;}}
  menuNeed=Math.max(p.y+27,(top+1)*B+6);}
 /* 區塊剛載入時可能已經在石頭裡：直接跳到定點，其餘時候慢慢移動 */
 if(!(Math.abs(menuNeed-menuH)<60)||getWorldBlock(Math.floor(camera.position.x/B),Math.floor(menuH/B),Math.floor(camera.position.z/B)))menuH=Math.max(menuNeed,menuH||0);else menuH=mix(menuH,menuNeed,1-Math.exp(-dt*.8));return menuH;}
function frame(now,manual){
 if(stopped)return;if(manual!==true){pace.schedule();if(!pace.ok(now))return;}/* 暫停或開著選單時約 30 幀就夠，讓電腦休息 */if(manual!==true&&!holding&&gameStarted&&!playing()&&screenName!=='inventory'&&!photo&&now-lastT<30)return;if(holding&&manual!==true){lastT=now;fg.pend=false;return;}if(manual!==true){fg.tick(now);/* 補幀乙拍：只把算好的這一幀顯示出來 */if(fg.pend){fg.pend=false;if(fg.run){renderer.info.reset();fg.show();return;}}}const raw=Math.max(.001,(now-lastT)/1000);lastT=now;fps+=(1/raw-fps)*.06;
 /* 幀時間平滑：畫面間隔忽長忽短時，動作仍等速前進；誤差會慢慢補回，不影響總時間 */
 if(raw>.12||manual===true){dtS=Math.min(raw,.05);dtE=0;}else{dtE+=raw;dtS+=(raw-dtS)*.12;dtS=clamp(dtS+(dtE-dtS)*.08,.001,.05);dtE=clamp(dtE-dtS,-.1,.1);}const dt=dtS;
 const active=playing(),idle=!gameStarted;
 if(idle){/* 主選單：在出生點上空緩慢環視 */menuYaw+=dt*(cfg.reducedMotion?0:.018);const p=player.pos;camera.position.set(p.x+Math.sin(menuYaw)*34,menuEye(p,dt),p.z+Math.cos(menuYaw)*34);camera.rotation.set(-.16,menuYaw,0,'YXZ');if(camera.fov!==64){camera.fov=64;camera.updateProjectionMatrix();}post.zoom=post.hurt=0;aim=aimMob=null;stepVillagers(dt,now);}
 const live=active||idle||screenName==='inventory',sdt=live?dt:0;
 const c0=performance.now();updateChunks();const edits=dirtyMeshes.size;if(chunks.size<30)buildChunkStep(14);else if(!edits)/* 額度隨幀率縮放；一般移動每秒只需十幾毫秒，剛傳送時才放寬 */buildChunkStep(Math.min(sched.budget*.6,(queue.length>60?300:140)/Math.max(30,fps)));/* 背景工作互相讓路：這一幀已經蓋了區塊，遠景與體素上傳就延到下一幀，最多延 3 幀 */bgMs=performance.now()-c0;if(!building&&queue.length<4&&(bgMs<sched.budget*.3||++farWait>3)){farWait=0;if(!dim)stepFar(Math.min(1.2,sched.budget*.4));}const bg=bgMs=performance.now()-c0;stepWeather(sdt,active||screenName==='inventory');if(gameStarted){const n=Math.max(1,Math.ceil(sdt/.034));for(let i=0;i<n;i++)simulate(sdt/n,active);}else{cubeN=0;flashLights.length=0;}
 ambientEmit(sdt,now/1000);stepParticles(sdt,now);flushDirtyMeshes(6,Math.max(4,sched.budget));updateOutline(active&&!photo&&!aimMob?aim:null);stepHand(sdt);stepBody(sdt);stepGear(sdt);drawLine();/* 等手與身體的姿勢算完，光束才不會慢一幀 */stepTorch(sdt);stepAudio(dt);
 /* 自動對焦與太陽遮蔽 */
 sunT-=dt;if(sunT<0){sunT=.12;const f=aim?.t??pick(false,150)?.t??90;post.target=f;sunBlocked=false;const s=U.uTrueSun.value,o=camera.position;if(s.y>0)for(let i=1;i<44;i++){const k=i*4.5;if(T_OPAQUE[getWorldBlock(Math.floor((o.x+s.x*k)/B),Math.floor((o.y+s.y*k)/B),Math.floor((o.z+s.z*k)/B))]){sunBlocked=true;break;}}}
 post.focus=mix(post.focus,post.target??30,1-Math.exp(-dt*5));
 if(!cfg.sched&&sched.lv)schedSet(0);if(cfg.dynRes)dynStep(dt);else if(dynScale!==1){dynScale=1;resizeTargets();}
 U.uPlayer.value.copy(player.pos);if(manual!==true||fg.force)fg.decide(raw);renderFrame(now,dt);schedCpu(performance.now()-c0,bg);
 if(screenName==='map')drawMap();if(gameStarted)stepHud(dt,fps);
 if(gameStarted&&worldDirty&&now-lastSave>5000){lastSave=now;saveWorld();}
}
/* ───── 啟動 ───── */
$('bootmsg').textContent='正在產生地形與材質';
/* 隨附 NVIDIA 元件的 Windows 版：依授權在啟動畫面標示 */if(NV_MARK)$('boot').append(h('p',{style:'position:absolute;right:28px;bottom:22px;margin:0;font-size:12px;opacity:.75'},NV_MARK));
{let l=null;try{l=localStorage.getItem(savePrefix+'latest');}catch{}const w=l&&readWorld(l);if(w){restoreWorld(w);worldLoaded=true;}else{clearWorld(seedText);player.pos.set(...findSpawn());activateWorld();dayClock=8.6*3600;}}
applyQuality(null);applyUi();uiReady=true;openScreen('menu');
const bar=p=>$('boot')?.querySelector('i').style.setProperty('--p',p),say=t=>{const e=$('bootmsg');if(e)e.textContent=t;},wait=ms=>new Promise(r=>setTimeout(r,ms));
/** 等顯示卡把已送出的工作做完，回傳毫秒；避免工作堆積到被系統重置 */
async function gpuIdle(){const t=performance.now(),f=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();while(f){if(gl.isContextLost())throw new Error('lost');const s=gl.clientWaitSync(f,0,0);if(s===gl.ALREADY_SIGNALED||s===gl.CONDITION_SATISFIED||s===gl.WAIT_FAILED)break;await wait(3);}gl.deleteSync(f);return performance.now()-t;}
/** 目前畫質會用到的所有材質：[材質, 攝影機] */
function usedMats(){
 const L=[],on=(c,...m)=>{if(c)for(const q of m)L.push([q,quadCam]);},A=atlasMats();
 on(!acS.hit,...A.bm,A.nm,A.enc[BCOK&&cfg.texStyle!=='pixel'?1:0],A.cp);
 on(1,skyPass,sunPass,znPass,giPass,temporalPass,atrousPass,lightPass,reflPass,refTemporal,compPass,copyPass,lumPass,bloomDown,bloomUp,finalPass,outPass,partSim,spMat,flipBake);on(cfg.swe,ripA,ripB);on(cfg.planar||cfg.probe,bgPass);
 on(cfg.gi!=='lpv'||cfg.refl==='rtr',irrPass,layPass);on(vxVol,vxPass);on(cfg.sss,sssPass);on(cfg.fog==='froxel',froxPass,froxInt,froxInt2);on(cfg.fog==='raymarch'||cfg.fog==='epipolar',volPass,volBlur,volTemp);on(cfg.fog==='epipolar',epiPass);on(cfg.clouds==='volumetric',cloudPass);on(dx.on,dxPack);on(temporalOn(),taaPass);on(1,dofPass);on(cfg.motionBlur>0,mbPass);on(cfg.godrays,godPass);on(cfg.flare,flarePass);on(cfg.aa==='fxaa',fxaaPass);on(cfg.upscaler==='fsr',easuPass);on(cfg.sdsm,redPass);on(rtWanted(),rtEnvPass);if(cfg.frameGen!=='off'){on(1,fgMix,fgShow);L.push([fgSplat,quadCam]);}on(cfg.fluid>0,flComp);velInit();L.push([velMat,camera],[velCube.material,camera]);
 for(const m of [blockMat,grassMat,waterMat,glassMat,glassHand,...(cfg.farLand?[farMat,farWater]:[]),hallMat,hallWater,...(cfg.refl!=='sky'?[glassRefMat]:[]),cubeMat,armHand,armWorld,armIcon,shadowOpq,preOpq,shadowMat,birdMat,flMat])L.push([m,camera]);for(const sc of [scene,transparentScene,handScene])sc.traverse(o=>{if(o.material&&!L.some(q=>q[0]===o.material))L.push([o.material,camera]);});return L;
}
/** 分批平行編譯；同時最多 4 支，完成才送下一支。onStep(完成, 總數) */
async function precompile(onStep){
 const L=usedMats(),n=L.length,s=new THREE.Scene(),q=new THREE.Mesh(quadGeo,null),ready=m=>renderer.properties.get(m).currentProgram?.isReady()!==false;q.frustumCulled=false;s.add(q);let fly=[],i=0,d=0;
 while(d<n){if(gl.isContextLost())throw new Error('lost');
  while(fly.length<4&&i<n){const [m,c]=L[i++];q.material=m;renderer.compile(s,c);fly.push(m);}
  const k=fly.length;fly=fly.filter(m=>!ready(m));d+=k-fly.length;onStep?.(d,n);if(d<n)await wait(fly.length<k?0:12);}
}
/* 改設定後若有新著色器，先在背景編好再繼續畫 */
let holding=false,holdId=0;
function holdForCompile(){if(location.hash==='#dev'||bootN>=0)return;const id=++holdId;holding=true;const t=performance.now(),el=$('boot');precompile((d,n)=>{if(d<n&&performance.now()-t>350){el.classList.remove('off');say(`正在編譯光影 ${d}／${n}`);bar(d/n);}}).catch(()=>{}).then(()=>{if(id!==holdId)return;holding=false;el.classList.add('off');});}
/** 啟動：編譯 → 烘焙材質 → 地形 → 由低解析度逐步加到目標，每一步都等顯示卡完成 */
async function bootRun(){
 await pace.probe();
 await acProbe();guard.set('編譯光影');await precompile((d,n)=>{say(`正在編譯光影 ${d}／${n}${acS.hit?'':'，第一次開啟會比較久'}`);bar(.5*d/n);});
 guard.set('製作材質');if(acS.hit)try{const a=await acLoad(acTile(),cfg.texStyle,k=>{say(`正在讀取材質 ${Math.round(k*100)}%`);bar(.5+.25*k);});atlasJob=null;atlasK=1;applyAtlas(a);}catch{/* 快取損毀：照常烘焙 */}
 while(atlasJob){advanceAtlas(1);say(`正在製作材質 ${Math.round(atlasK*LAYERS)}／${LAYERS}`);bar(.5+.25*atlasK);await gpuIdle();await wait(0);}
 guard.set('產生地形');updateChunks();const need=Math.min(24,wanted.size||1);while(chunks.size<need&&queue.length){buildChunkStep(12);voxelUploadStep(2);say('正在產生地形');bar(.75+.10*chunks.size/need);await wait(0);}
 guard.set('預載模型');await preloadAll((d,n)=>{say(`正在預載模型與圖示 ${d}／${n}`);bar(.85+.06*d/n);});
 guard.set('第一次繪圖');say('正在準備畫面');let t=performance.now(),ms=0;lastT=t-16;
 for(const k of [.3,.5,.75,1]){softK=k;resizeTargets();let best=1e9;for(let i=0;i<4;i++){t+=16;frame(t,true);const g=await gpuIdle();if(i)best=Math.min(best,g);await wait(0);}ms=best;bar(.91+.09*k);/* 下一級像素約 2 倍，預估過重就停在這裡 */if(k<1&&best>120){cfg.dynRes=true;dynScale=k;break;}}
 softK=1;resizeTargets();guard.gpuMs=ms;bootN=-1;window.NyankoDesk?.ready();$('boot').classList.add('off');guard.set('遊戲畫面');setTimeout(()=>{if(!stopped)guard.clear();},12000);if(guard.note)notify(guard.note);setTimeout(()=>{if(screenName==='menu'&&!$('dlg'))vkAsk();},2600);lastT=performance.now();requestAnimationFrame(frame);
 if(window.NyankoDesk?.info.bench){benchRun();return;}
 if(cfg.autoQ&&autoRec.ms===undefined)await autoTune();if(dx.force||dx.lockd)dx.askFix();
}
if(location.hash==='#dev')window.__bw={eval:s=>eval(s)};else bootRun().catch(e=>{if(!gl.isContextLost()&&!guard.lost){console.error(e);say('啟動失敗：'+e.message);}});
