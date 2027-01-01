/* ───── 自動畫質的實測與修正 ─────
   在目前場景實際算幾幀，太慢就先降升頻倍率、再降等級；很有餘裕才升一級（不會自動用到路徑追蹤）。 */
const AUTO_SC=[.667,.58,.5];
/** 一次決策：ms 為每幀毫秒、bud 為目標。回傳新的 {lv,sc} 或 null（不用再改） */
function autoNext(lv,sc,ms,bud,went,maxLv){const r=ms/bud,i=LEVELS.indexOf(lv);if(r>1){if(r>1.6&&i>0)return{lv:LEVELS[i-1],sc,d:-1};if(sc>.5)return{lv,sc:AUTO_SC.find(q=>q<sc-.01)??.5,d:-1};return i>0?{lv:LEVELS[i-1],sc,d:-1}:null;}
 if(r<.38&&went>=0&&i<Math.min(3,maxLv))return{lv:LEVELS[i+1],sc,d:1};return null;}
/** 連續送出幾幀再等顯示卡做完，取平均；重複三次取中位數 */
async function autoMeasure(){let t=performance.now();const one=async n=>{const a=performance.now();for(let i=0;i<n;i++){t+=16;frame(t,true);}await gpuIdle();return(performance.now()-a)/n;};await one(1);/* 剛換設定的頭幾幀含有編譯與建立資源的時間，不能當成實際速度：慢的話多量幾次取最小 */let f=await one(1);for(let i=0;i<4&&f>140;i++)f=Math.min(f,await one(1));if(f>140)return f;await one(4);const L=[];for(let i=0;i<3;i++)L.push(await one(5));return L.sort((a,b)=>a-b)[1];}
/** 手機的調整順序：先把解析度加到螢幕能看出差別的程度，仍有很大餘裕才升到「中」。
    ms 是目前每幀毫秒，像素變多時預估會變慢多少（固定成本約佔一半） */
const LITE_SC=[.5,.58,.667,.75,.85,1];
function autoLite(lv,sc,ms,bud,went){const r=ms/bud,i=Math.max(0,LITE_SC.findIndex(v=>v>=sc-.01));
 if(r>1){if(lv!=='low')return{lv:'low',sc:.75,d:-1};return i>0?{lv,sc:LITE_SC[Math.max(0,i-(r>1.5?2:1))],d:-1}:null;}
 if(went<0||lv!=='low')return null;let j=i;while(j<LITE_SC.length-1&&r*(.5+.5*(LITE_SC[j+1]/sc)**2)<.8)j++;
 return j>i?{lv,sc:LITE_SC[j],d:1}:r<.3&&i===LITE_SC.length-1?{lv:'medium',sc:.667,d:1}:null;}
let autoBusy=false;
async function autoTune(byUser=false,measure=autoMeasure){
 if(autoBusy||stopped)return;autoBusy=true;const el=$('boot'),dynR=dynScale,id=++holdId;holding=true;const log=[];
 try{if(byUser){delete autoRec.cap;Object.assign(device,detectDevice());}
  const go=async()=>{const prev=qualPrev??JSON.parse(JSON.stringify(cfg));qualPrev=null;clearTimeout(qualT);return prev;};
  let prev=await go();applyPlan(cfg,device.plan);dynScale=1;const force=cfg.dynRes,use=async p=>{const a=uiReady;uiReady=false;if(p.leaf3d!==cfg.leaf3d)for(const c of chunks.values())dirtyMeshes.add(c);applyQuality(p);uiReady=a;cfg.dynRes=false;resizeTargets();await precompile((d,n)=>{say(`正在測試顯示卡 ${d}／${n}`);bar(d/n);});while(atlasJob){advanceAtlas(1);bar(atlasK);await gpuIdle();await wait(0);}flushDirtyMeshes(400);};
  if(!autoRec.cap||byUser)el.classList.remove('off');guard.set('自動畫質測試');say('正在測試顯示卡');await wait(30);await use(prev);
  const bud=1000/clamp(goalFps(),30,200)*.85,maxLv=device.kind==='dgpu'&&device.mem>=7&&!autoRec.cap?3:device.kind==='igpu'&&device.s>=40?2:autoRec.cap?LEVELS.indexOf(autoRec.cap):2;let went=0,last=0,back=null;
  for(let k=0;k<5;k++){last=await measure();log.push([cfg.preset,cfg.scale,+last.toFixed(1)]);
   if(back&&last>bud){/* 升級後太慢：退回上一組 */const p=JSON.parse(JSON.stringify(cfg));Object.assign(cfg,back.c);await use(p);last=back.ms;log.push([cfg.preset,cfg.scale,+last.toFixed(1)]);break;}
   const n=(LITE?autoLite:autoNext)(cfg.preset,cfg.scale,last,bud,went,maxLv);if(!n)break;went=n.d;const p=JSON.parse(JSON.stringify(cfg));back=n.d>0?{c:p,ms:last}:null;Object.assign(cfg,PRESETS[n.lv],{preset:n.lv,scale:n.sc,...LITE&&n.lv==='low'?{shadowRes:768}:{},tile:Math.min(p.tile,1024),viewDistance:n.d<0?Math.min(p.viewDistance,PRESETS[n.lv].viewDistance):PRESETS[n.lv].viewDistance});await use(p);}
  cfg.dynRes=force;cfg.autoQ=true;Object.assign(autoRec,{key:device.key,ms:+last.toFixed(1),log});saveAuto();saveCfg();resizeTargets();resetHistory();
  notify(`自動畫質：「${LEVEL_ZH[cfg.preset]}」，每幀約 ${last.toFixed(1)} 毫秒`);
 }catch(e){if(!gl.isContextLost()){console.error(e);notify('自動測試沒有完成，沿用推薦設定');}}
 cfg.dynRes=true;autoBusy=false;gpuT.n=0;if(id===holdId)holding=false;if(!stopped){el.classList.add('off');guard.clear();}lastT=performance.now();if(screenName==='settings')drawRows();return log;}
/** 設定頁顯示的裝置與推薦結果 */
function autoText(){const n=gpuName.replace(/^ANGLE \(|\)$/g,'').split(',').slice(0,2).join('，').replace(/ Direct3D.*$/,'').slice(0,80),d=device,m=deviceInfo.mem();
 return(d.kind==='soft'?'目前由處理器代替顯示卡繪圖，會非常慢。請更新系統的 WebView（或瀏覽器），並確認硬體加速已開啟。':'')+`顯示卡：${n}。螢幕 ${d.W}×${d.H}（約 ${pace.hz} Hz），處理器 ${deviceInfo.cores()} 執行緒${m?`，記憶體 ${m>=8?'8 GB 以上':m+' GB'}`:''}。推薦等級「${LEVEL_ZH[d.plan.lv]}」${autoRec.ms?`，實測每幀約 ${autoRec.ms} 毫秒`:''}。`+(cfg.autoQ?`目前使用自動模式，套用「${LEVEL_ZH[cfg.preset]??'自訂'}」；再按一次「自動」會重新測試。`:'按「自動」會測試幾秒並套用適合的設定。');}
