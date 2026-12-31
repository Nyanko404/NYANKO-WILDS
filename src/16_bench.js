/* ───── 自動測試（電腦版以 --bench 啟動才會執行）：依序量幾種場景與設定，結果由外殼寫進紀錄檔 ───── */
async function benchRun(){const D=window.NyankoDesk,say=m=>D.bench('log',m),sl=ms=>new Promise(r=>setTimeout(r,ms));
 const meas=async(name,sec,step)=>{if(screenName)openScreen('');if(dx.on&&!dx.lock)renderer.domElement.requestPointerLock();await sl(300);const n0=frameNo;const L=[];let last=0,run=true;const st=performance.now();const f=t=>{if(!run)return;if(last){L.push(t-last);step?.((t-st)/1000,(t-last)/1000);}last=t;requestAnimationFrame(f);};requestAnimationFrame(f);const S=[];for(let i=0;i<sec;i++){await sl(1000);if(dx.on)S.push(dx.st);}run=false;{const P=Object.entries(gpuT.sec).map(([k,v])=>[k,+(v?.ms??v)]).filter(q=>q[1]>.05).sort((a,b)=>b[1]-a[1]);if(P.length)say('　階段 '+P.map(q=>q[0]+' '+q[1].toFixed(2)).join('｜'));}L.sort((a,b)=>a-b);const sum=L.reduce((a,b)=>a+b,0),q=k=>L[Math.min(L.length-1,L.length*k|0)]||0,sg=k=>(S[S.length-1]?.[k]||[]).map((_,i)=>(S.reduce((a,b)=>a+(b[k]?.[i]||0),0)/S.length).toFixed(1)).join('+'),av=k=>S.length?S.reduce((a,b)=>a+(b[k]||0),0)/S.length:0;
  say(`${name}｜頁面 ${(L.length*1000/sum).toFixed(1)} FPS，中位 ${q(.5).toFixed(1)} ms，99% ${q(.99).toFixed(1)} ms，最長 ${q(1).toFixed(0)} ms（實際算圖 ${((frameNo-n0)*1000/sum).toFixed(1)}）｜顯示卡 ${gpuT.ms.toFixed(1)} ms`+(dx.on?`｜真實 ${av('real').toFixed(1)} 顯示 ${av('out').toFixed(1)} 倍率 ${av('mul').toFixed(2)} 延遲 ${av('lat').toFixed(1)} ms 顯示程式 ${sg('g')}／${sg('c')} VRAM ${dx.st.vram} 狀態 ${dx.st.fgSt} DLSS ${dx.st.dlss}`:'')+`｜${U.uRes.value.x}x${U.uRes.value.y} 光追 ${RTX.ok?RTX.rtt.toFixed(0)+' ms':RTX.msg}`);};
 try{say(`介面 ${gfxName.api}｜${gfxName.raw}｜DLSS 模式 ${dx.on?JSON.stringify(dx.caps):'關 '+D.info.dxWhy}｜${innerWidth}x${innerHeight}`);
  const Q=(p,o)=>{const a=JSON.parse(JSON.stringify(cfg));Object.assign(cfg,PRESETS[p],{preset:p,autoQ:false,dynRes:false,vsync:false,fpsCap:0,frameGen:'off',dlssFg:'off',dlssAi:'off',perf:true},o);applyQuality(a);};
  gameStarted=true;freeLook=true;Q('high');newWorld('NYANKO','creative');openScreen('');wxAuto=false;setWeather('clear');dayClock=9.5*3600;player.fly=true;pitch=-.12;await sl(1500);
  {const x=Math.floor(player.pos.x/B),z=Math.floor(player.pos.z/B);player.pos.y=(heightBlock(x,z)+7)*B;}const p0=player.pos.clone();
  await sl(12000);const turn=(t,d)=>{yaw+=d*.7;},move=(t,d)=>{yaw=.7;player.pos.x+=Math.sin(-.7)*d*26;player.pos.z-=Math.cos(.7)*d*26;player.pos.y=p0.y+20;};
  await meas('高　站著',5);D.bench('shot','a');await meas('高　轉頭',5,turn);await meas('高　快速飛行',6,move);player.pos.copy(p0);
  /* 內部 50%：比較 AI 優先與 FSR */Q('high',dx.on?{dlssAi:'on'}:{scale:.5});await sl(4000);await meas(dx.on?'高　AI 優先':'高　FSR 50%',5,turn);Q('high');await sl(3000);
  if(D.info.bench.full){if(dx.on){cfg.dlssFg='2';await sl(2500);await meas('高　補幀 2 倍',6,turn);cfg.dlssFg='off';await sl(500);}
   Q('high',{gi:'vxgi'});await sl(4000);await meas('高　VXGI',4,turn);
   Q('ultra');await sl(8000);await meas('極致　光追',6,turn);D.bench('shot','b');await meas('極致　飛行',5,move);player.pos.copy(p0);
   dayClock=0;slots[0]=102;selected=0;torchOn=true;yaw=.7;Q('high');await sl(5000);await meas('夜晚　登山手電筒',4,turn);D.bench('shot','c');}
 }catch(e){say('錯誤 '+e.stack);}
 await sl(400);D.bench('next');}
