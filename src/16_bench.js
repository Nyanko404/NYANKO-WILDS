/* ───── 自動測試（電腦版以 --bench 啟動才會執行）：依序量幾種場景與設定，結果由外殼寫進紀錄檔 ───── */
/* DLSS 與光線追蹤專用測試。九項光追從全關開始，一次只開一項，和前後兩次全關的平均相比 */
async function benchRtx(M,{D,say,sl,Q,meas,turn}){let SN=0;const err=()=>{const e=gl.getError();return e?' WebGL 錯誤 '+e:'';},/* DLSS 模式的視窗內容是放大前的打包畫面，截圖沒有意義 */shot=n=>{if(!dx.on)D.bench('shot','-rt'+String(++SN).padStart(2,'0'));},still=()=>{yaw=.7;},
 /* 光追測試場景：圍著玩家一圈水池、彩色玻璃、鐵塊、樹葉與冰，轉到哪個方向都看得到 */
 scene=()=>{const X=Math.floor(player.pos.x/B),Z=Math.floor(player.pos.z/B),Y=Math.floor(player.pos.y/B)-4,W=[BLOCK.GLASS_RED,27,5,BLOCK.GLASS_GREEN,BLOCK.GLASS_SAKURA,27,5,BLOCK.GLASS_YELLOW];for(let x=-9;x<=9;x++)for(let z=-9;z<=9;z++){const m=Math.max(Math.abs(x),Math.abs(z));setBlock(X+x,Y-1,Z+z,3);setBlock(X+x,Y,Z+z,m>2&&m<7?6:3);for(let y=1;y<9;y++)setBlock(X+x,Y+y,Z+z,m===9&&y<6?W[((Math.atan2(z,x)/Math.PI+1)*8|0)%8]:0);}pitch=-.3;};
 const off={gi:'ssgi',refl:'ssr',shadow:'pcss',ao:'gtao',waterRt:false,rtGlass:false,rtCaustic:false,rtSss:false,rtVol:false,rtAudio:false};
 if(M===2){
  if(!dx.on){say('DLSS 顯示模式沒有啟用：'+D.info.dxWhy);return;}
  if(D.info.bench.quick){/* 找出是哪一道限制讓幀率上不去：同一個畫面，一次只放寬一項 */Q('high',{dlssAi:'on'});still();await sl(5000);say('— 逐項放寬限制（AI 優先、不補幀）—');
   for(const [n,x,o] of [['新版',{}],['1.4.2（頻繁計時）',{tq:true}],['提早開始',{e:true}],['提早開始，固定 3',{e:true,a:3}],['固定 3',{a:3}],['關閉計時',{},{perf:false,sched:false}],['新版（再測）',{}],['提早開始（再測）',{e:true}],['新版　極致效能',{},{scale:.333,dlssAi:'off'}]]){
    if(o)Q('high',{dlssAi:'on',...o});Object.assign(dx.x,{a:0,of:false,r:0,tq:false,e:false},x);dx.flow.reset();await sl(o?4000:1500);const c=dx.c;c.ack=c.fen=c.fw=c.ren=c.js=c.lost=0;const m=[],T=setInterval(()=>{if(c.mt)m.push(c.mt);},1000),t=performance.now();await meas(n,4,turn);clearInterval(T);const s=(performance.now()-t)/1e3,r=c.ren||1,av=k=>(m.reduce((a,b)=>a+b[k],0)/(m.length||1)).toFixed(1);
    say(`　分段 算圖 ${(c.ren/s).toFixed(1)}/秒｜處理器 ${(c.js/r).toFixed(1)} ms｜等顯示卡 ${(c.fw/r).toFixed(1)} ms（${(c.fen/r*100).toFixed(0)}%）｜被在途上限擋下 ${(c.ack/s).toFixed(0)}/秒｜漏掉 ${(c.lost/s).toFixed(1)}/秒｜離屏畫面 ${av('p')}/秒，丟 ${av('d')}，外殼到收回 ${av('h')} ms，最長間隔 ${av('g')} ms｜來回 ${dx.flow.s.toFixed(1)} ms`);if(o)Q('high',{dlssAi:'on'});}
   Object.assign(dx.x,{a:0,of:false,r:0,tq:false,e:false});}
  say(`— DLSS 模式 —　可用解析度 ${JSON.stringify(dx.caps.opt)}　驅動覆寫 ${dx.caps.ov}　自動會用 AI 優先：${(cfg.dlssAi='auto',dx.ai())}`);cfg.dlssAi='off';
  for(const [n,o] of [['品質',{scale:.667}],['平衡',{scale:.58}],['AI 優先',{dlssAi:'on'}],['極致效能',{scale:.333}],['DLAA',{scale:1}]]){Q('high',o);still();await sl(4000);await meas('DLSS '+n,4,turn);}
  say(`— 補幀 —　最多 ${(dx.caps.fgMax||0)+1} 倍，動態 ${dx.caps.fgDyn?'可用':'不可用'}${dx.caps.fg?'':'，無法使用：'+dx.caps.whyFG}`);Q('high',{dlssAi:'on'});
  if(dx.caps.fg){for(let k=2;k<=(D.info.bench.quick?3:(dx.caps.fgMax||1)+1);k++){cfg.dlssFg=String(k);await sl(3000);await meas(`補幀 ${k} 倍`,4,turn);}
   if(dx.caps.fgDyn){cfg.dlssFg='dynamic';await sl(4000);await meas('動態補幀',5,turn);}
   /* 補幀元件的卸載要連續 10 秒沒有補幀才會發生 */for(let i=1;i<=(D.info.bench.quick?0:2);i++){cfg.dlssFg='off';await sl(13000);const a=dx.st.fgL,r=dx.st.real;cfg.dlssFg='2';const t=performance.now();let w=0;while(performance.now()-t<6000){await sl(50);if(dx.st.fg>0&&dx.st.out>dx.st.real*1.5){w=performance.now()-t;break;}}say(`開關補幀 ${i}：關閉後元件${a?'仍載入':'已卸載'}，真實 ${r} FPS；重新開啟${w?`後 ${w|0} ms 開始補幀`:'失敗：6 秒內沒有補幀'}，元件${dx.st.fgL?'已載入':'未載入'}，狀態 ${dx.st.fgSt}`);}
   cfg.dlssFg='off';}
 }else{Q('high',{scale:.667});await sl(4000);await meas('FSR 3.1 品質',4,turn);Q('high',{scale:.5});await sl(4000);await meas('FSR 3.1 50%',4,turn);Q('high',{scale:1});await sl(4000);await meas('原生解析度',4,turn);}
 if(D.info.bench.quick)return;
 const base=M===2?{dlssAi:'on'}:{scale:.5};say(`— 光線追蹤（逐項）—　助手 ${RTX.ok?RTX.name+(RTX.hw?'，硬體光追':'，非硬體光追'):RTX.msg}`);
 const one=async(n,o,s)=>{Q('high',{...base,...off,...o});still();await sl(3500);if(s)shot('rt-'+n);await meas('光追 '+n,3,turn);const e=err();if(e)say(n+e);return gpuT.ms;};
 const a=(scene(),await sl(6000),await one('全部關閉',{},1)),R=[];for(const [n,o] of [['反射',{refl:'rtr'}],['陰影',{shadow:'rt'}],['環境光遮蔽',{ao:'rtao'}],['全域照明',{gi:'rtgi'}],['水面折射與反射',{waterRt:true}],['玻璃折射與透光',{rtGlass:true}],['焦散',{rtCaustic:true}],['次表面散射',{rtSss:true}],['體積光與霧',{rtVol:true}],['音效',{rtAudio:true}]])R.push([n,await one(n,o,1)]);
 const b=await one('全部關閉（再測）',{}),m=(a+b)/2;await one('全部開啟',{refl:'rtr',shadow:'rt',ao:'rtao',gi:'rtgi',waterRt:true,rtGlass:true,rtCaustic:true,rtSss:true,rtVol:true,rtAudio:true},1);
 say(`各項增加的顯示卡時間（全關 ${a.toFixed(1)}／${b.toFixed(1)} ms）：`+R.map(q=>`${q[0]} ${(q[1]-m>=0?'+':'')+(q[1]-m).toFixed(1)}`).join('｜'));}
async function benchRun(){const D=window.NyankoDesk,say=m=>D.bench('log',m),sl=ms=>new Promise(r=>setTimeout(r,ms));
 const meas=async(name,sec,step)=>{if(screenName)openScreen('');if(dx.on&&!dx.lock)renderer.domElement.requestPointerLock();await sl(300);const n0=frameNo;const L=[];let last=0,run=true;const st=performance.now();const f=t=>{if(!run)return;if(last){L.push(t-last);step?.((t-st)/1000,(t-last)/1000);}last=t;requestAnimationFrame(f);};requestAnimationFrame(f);const S=[];for(let i=0;i<sec;i++){await sl(1000);if(dx.on)S.push(dx.st);}run=false;{const P=Object.entries(gpuT.sec).map(([k,v])=>[k,+(v?.ms??v)]).filter(q=>q[1]>.05).sort((a,b)=>b[1]-a[1]);if(P.length)say('　階段 '+P.map(q=>q[0]+' '+q[1].toFixed(2)).join('｜'));}L.sort((a,b)=>a-b);const sum=L.reduce((a,b)=>a+b,0),q=k=>L[Math.min(L.length-1,L.length*k|0)]||0,sg=k=>(S[S.length-1]?.[k]||[]).map((_,i)=>(S.reduce((a,b)=>a+(b[k]?.[i]||0),0)/S.length).toFixed(1)).join('+'),av=k=>S.length?S.reduce((a,b)=>a+(b[k]||0),0)/S.length:0;
  say(`${name}｜頁面 ${(L.length*1000/sum).toFixed(1)} FPS，中位 ${q(.5).toFixed(1)} ms，99% ${q(.99).toFixed(1)} ms，最長 ${q(1).toFixed(0)} ms（實際算圖 ${((frameNo-n0)*1000/sum).toFixed(1)}）｜顯示卡 ${gpuT.ms.toFixed(1)} ms`+(dx.on?`｜真實 ${av('real').toFixed(1)} 顯示 ${av('out').toFixed(1)} 倍率 ${av('mul').toFixed(2)} 延遲 ${av('lat').toFixed(1)} ms 顯示程式 ${sg('g')}／${sg('c')} 在途 ${dx.ahead} 來回 ${dx.flow.s.toFixed(1)}／${dx.flow.base.toFixed(1)} ms VRAM ${dx.st.vram} 狀態 ${dx.st.fgSt} DLSS ${dx.st.dlss}`:'')+`｜${U.uRes.value.x}x${U.uRes.value.y} 光追 ${RTX.ok?RTX.rtt.toFixed(0)+' ms':RTX.msg}`);};
 try{say(`介面 ${gfxName.api}｜${gfxName.raw}｜DLSS 模式 ${dx.on?JSON.stringify(dx.caps):'關 '+D.info.dxWhy}｜${innerWidth}x${innerHeight}`);
  const Q=(p,o)=>{const a=JSON.parse(JSON.stringify(cfg));Object.assign(cfg,PRESETS[p],{preset:p,autoQ:false,dynRes:false,vsync:false,fpsCap:0,frameGen:'off',dlssFg:'off',dlssAi:'off',perf:true},o);applyQuality(a);};
  gameStarted=true;freeLook=true;Q('high');newWorld('NYANKO','creative');openScreen('');wxAuto=false;setWeather('clear');dayClock=9.5*3600;player.fly=true;pitch=-.12;await sl(1500);
  {const x=Math.floor(player.pos.x/B),z=Math.floor(player.pos.z/B);player.pos.y=(heightBlock(x,z)+7)*B;}const p0=player.pos.clone();
  await sl(12000);const turn=(t,d)=>{yaw+=d*.7;},move=(t,d)=>{yaw=.7;player.pos.x+=Math.sin(-.7)*d*26;player.pos.z-=Math.cos(.7)*d*26;player.pos.y=p0.y+20;};
  if(D.info.bench.mode>1){await benchRtx(D.info.bench.mode,{D,say,sl,Q,meas,turn});await sl(400);D.bench('next');return;}
  await meas('高　站著',5);D.bench('shot','a');await meas('高　轉頭',5,turn);await meas('高　快速飛行',6,move);player.pos.copy(p0);
  /* 內部 50%：比較 AI 優先與 FSR */Q('high',dx.on?{dlssAi:'on'}:{scale:.5});await sl(4000);await meas(dx.on?'高　AI 優先':'高　FSR 50%',5,turn);Q('high');await sl(3000);
  if(D.info.bench.full){if(dx.on){cfg.dlssFg='2';await sl(2500);await meas('高　補幀 2 倍',6,turn);cfg.dlssFg='off';await sl(500);}
   Q('high',{gi:'vxgi'});await sl(4000);await meas('高　VXGI',4,turn);
   Q('ultra');await sl(8000);await meas('極致　光追',6,turn);D.bench('shot','b');await meas('極致　飛行',5,move);player.pos.copy(p0);
   dayClock=0;slots[0]=102;selected=0;torchOn=true;yaw=.7;Q('high');await sl(5000);await meas('夜晚　登山手電筒',4,turn);D.bench('shot','c');}
 }catch(e){say('錯誤 '+e.stack);}
 await sl(400);D.bench('next');}
