/* 喵境荒野 電腦版外殼：離線載入遊戲、固定使用獨立顯示卡、保存著色器快取、自動啟動光追助手 */
const {app,BrowserWindow,Menu,ipcMain,protocol,screen,session,shell}=require('electron');
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const WWW=path.join(__dirname,'www'),/* d3d12：經由 D3D11On12 交給 Direct3D 12 驅動繪圖 */APIS=['d3d12','d3d11','vulkan'],ANG={d3d12:'d3d11on12',d3d11:'d3d11',vulkan:'vulkan'};
/* 自動測試：--bench 依序以各種繪圖介面開啟並量測。使用獨立的資料夾，不會碰到玩家的存檔與設定 */
/* [介面, DLSS, 完整項目, 不限幀率] *//* --rtxtest：只測 DLSS（各模式、各倍率補幀、反覆開關補幀）與逐項光線追蹤，第二輪關閉 DLSS 作對照 */const RT_T=process.argv.includes('--rtxtest'),BL=RT_T?[['d3d12',1,2],['d3d12',0,3,1]]:[['d3d11',1,1],['d3d12',1,1],['vulkan',0,0,1],['d3d11',0,1,1],['d3d12',0,0,1]],BA=process.argv.find(a=>/^--bench(=\d+)?$/.test(a)),BI=BA?+(BA.split('=')[1]||0):-1,BE=BL[BI];
app.setName('NYANKO WILDS');app.setPath('userData',process.env.NYANKO_DATA||path.join(app.getPath('appData'),BE?RT_T?'NYANKO WILDS rtxtest':'NYANKO WILDS bench':'NYANKO WILDS'));
if(!app.requestSingleInstanceLock())app.exit(0);
const SET=path.join(app.getPath('userData'),'desktop.json');
/* Linux：由 app/linux 的啟動腳本設定，圖形 DLL 已換成 DXVK 與 vkd3d-proton */const WINE=!!process.env.NYANKO_WINE;
let st={api:WINE?'d3d11':'d3d12',unlock:false,trying:'',note:'',dx:!WINE,dxTry:0,dxSkip:''};
try{const j=JSON.parse(fs.readFileSync(SET,'utf8'));/* 1.3 以前沒有 Direct3D 12，存下的 d3d11 只是當時的預設值 */if(APIS.includes(j.api)&&(j.v>=2||j.api!=='d3d11'))st.api=j.api;st.tryN=+j.tryN||0;st.unlock=j.unlock===true;st.trying=String(j.trying||'');st.dx=j.dx!==false;st.dxTry=+j.dxTry||0;st.dxSkip=String(j.dxSkip||'');}catch{/* 第一次開啟 */}
const save=()=>{try{fs.mkdirSync(path.dirname(SET),{recursive:true});fs.writeFileSync(SET,JSON.stringify({v:2,tryN:st.tryN|0,api:st.api,unlock:st.unlock,trying:st.trying,dx:st.dx,dxTry:st.dxTry,dxSkip:st.dxSkip}));}catch(e){console.error('設定存檔失敗',e.message);}};
if(BE){st.unlock=!!BE[3];st.api=BE[0];st.dx=!!BE[1];st.trying='';st.tryN=st.dxTry=0;st.dxSkip='';}
/* 啟動檔指定的繪圖介面：--api=d3d12｜d3d11｜vulkan，等同在設定中選擇 */
const argApi=(process.argv.find(a=>a.startsWith('--api='))||'').slice(6);if(APIS.includes(argApi)){if(argApi!==st.api){st.trying='';st.tryN=0;}st.api=argApi;}
/** 收尾後直接結束程序：離屏視窗與共用貼圖還在時，正常結束流程有機會卡住，重新開啟就不會動 */
let exiting=false;const hardExit=()=>{if(exiting)return;exiting=true;bye=true;stopRt();stopDx();for(const id of [...dxTex.keys()])dxFree(id);try{session.defaultSession.flushStorageData();}catch{/* 尚未建立 */}setTimeout(()=>process.kill(process.pid,'SIGKILL'),700);};
const relaunch=()=>app.relaunch({args:process.argv.slice(1).filter(a=>!a.startsWith('--api='))});
/* 上次用 Direct3D 12 或 Vulkan 沒有成功進到主選單：自動改回 Direct3D 11。
   載入途中自己關掉也會算一次，所以要連續兩次才改；確定是顯示卡出錯時（apiFail）會立刻改 */
/* Wine 下最後都是 Vulkan 繪圖，差別在由誰轉換 */const WINE_T='更換介面或垂直同步後要重新開啟遊戲；無法開啟時會改回 Direct3D 11。',WINE_ZH={d3d11:'目前是 Direct3D 11，由 DXVK 轉成 Vulkan 繪圖（Linux 版預設）。'+WINE_T,d3d12:'目前是 Direct3D 12，由 vkd3d-proton 與 DXVK 轉成 Vulkan 繪圖。'+WINE_T,vulkan:'目前直接使用 Vulkan 繪圖。更新率若偏低，請改用 Direct3D 11（DXVK）。'+WINE_T};
const API_ZH={d3d12:'Direct3D 12',d3d11:'Direct3D 11',vulkan:'Vulkan'};
if(st.trying&&st.trying===st.api&&st.api!=='d3d11'){if(++st.tryN>=2||st.api==='vulkan'){st.note=`上次以 ${API_ZH[st.api]} 開啟沒有成功，已改回 Direct3D 11。`;st.api='d3d11';st.tryN=0;st.dxTry=0;}}else st.tryN=0;
st.trying='';
/* DLSS 顯示模式：連續兩次沒能進到主選單，或上次中途失敗，這次先用一般視窗 */
const DXE=path.join(process.resourcesPath||'','dx','nyanko-dx.exe');let dxWhy='';
if(st.dxSkip){dxWhy=st.dxSkip;st.dxSkip='';}else if(WINE)dxWhy='Linux（Wine）版不含 DLSS 顯示程式，請使用 FSR';else if(!st.dx)dxWhy='設定為關閉';else if(st.api==='vulkan')dxWhy='Vulkan 不能和 DLSS 顯示程式共用畫面';else if(process.platform!=='win32'||!fs.existsSync(DXE))dxWhy='沒有顯示程式';else if(process.env.NYANKO_WINDOW)dxWhy='視窗模式';else if(st.dxTry>=2){dxWhy='前兩次沒有成功進入遊戲，已改用一般視窗';st.dx=false;st.dxTry=0;}
const dxOn=!dxWhy,EFF=st.api;if(dxOn)st.dxTry++;if(EFF!=='d3d11')st.trying=EFF;save();

const sw=(k,v)=>app.commandLine.appendSwitch(k,v);
sw('force_high_performance_gpu');           // 雙顯示卡電腦一律用獨立顯示卡
if(process.platform==='win32')sw('use-angle',ANG[EFF]);
sw('gpu-program-cache-size-kb','262144');   // 編譯好的著色器留在磁碟，下次直接使用
sw('gpu-disk-cache-size-kb','524288');
sw('autoplay-policy','no-user-gesture-required');
sw('disable-features','HardwareMediaKeyHandling');
if(dxOn)sw('force-color-profile','srgb');  // 深度與移動向量放在顏色裡傳送，不能被色彩管理改動
if(st.unlock&&!dxOn){sw('disable-frame-rate-limit');sw('disable-gpu-vsync');}

protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2'};
async function serve(req){
  const u=new URL(req.url),rel=decodeURIComponent(u.pathname).replace(/^\/+/,'')||'index.html',f=path.resolve(WWW,rel);
  if(u.host!=='game'||!f.startsWith(WWW+path.sep)||!MIME[path.extname(f)])return new Response('',{status:404});
  try{return new Response(await fs.promises.readFile(f),{headers:{'content-type':MIME[path.extname(f)]}});}catch{return new Response('',{status:404});}
}

/* 光追助手：跟著遊戲啟動與結束。沒有光追顯示卡時它會自己結束，遊戲改用著色器計算 */
let rt=null,rtMsg='未啟動';
/* 光追狀態寫進紀錄檔，出問題時可以直接查看 */
const rtLog=m=>{try{fs.appendFileSync(path.join(app.getPath('userData'),'rt.log'),new Date().toISOString()+' '+m+'\n');}catch{/* 寫不進去就算了 */}};
try{fs.rmSync(path.join(app.getPath('userData'),'rt.log'),{force:true});}catch{/* 沒有舊檔 */}
function startRt(){
  const exe=[path.join(process.resourcesPath,'nyanko-rt.exe'),path.join(process.resourcesPath,'nyanko-rt')].find(f=>fs.existsSync(f));
  if(!exe||process.env.NYANKO_NO_RT){rtMsg='沒有光追助手';return;}
  try{rt=spawn(exe,['--no-open','--child',...(process.env.NYANKO_RT_ANY?['--any-gpu']:[])],{windowsHide:true,stdio:['pipe','pipe','ignore']});}catch(e){rtMsg=e.message;return;}
  rtMsg='執行中';rt.stdin.on('error',()=>{});rt.stdout.setEncoding('utf8');rt.stdout.on('data',d=>{const l=d.trim().split('\n').pop();if(l)rtMsg=l.slice(0,120);rtLog(d.trim());});
  rt.on('error',e=>{rtMsg=e.message;rtLog(e.message);rt=null;});rt.on('exit',c=>{rtLog('結束 '+c);rt=null;});
}
const stopRt=()=>{const p=rt;rt=null;if(p){try{p.stdin.end();p.kill();}catch{/* 已結束 */}}};

/* ───── DLSS 顯示模式：遊戲在看不見的離屏視窗算圖，由 nyanko-dx.exe 做 DLSS、補幀、Reflex 並顯示 ───── */
let dx=null,dxInfo=null,dxLock=false,dxTex=new Map(),dxId=0,hi='';
const LOG=path.join(app.getPath('userData'),'dx.log');
const dxSay=l=>{if(dx&&dx.stdin.writable)dx.stdin.write(l+'\n');};
const dxFree=id=>{const t=dxTex.get(id);if(t){dxTex.delete(id);try{t.release();}catch{/* 已釋放 */}}};
const VK={8:'Backspace',9:'Tab',13:'Return',16:'Shift',17:'Control',18:'Alt',20:'Capslock',27:'Escape',32:'Space',33:'PageUp',34:'PageDown',35:'End',36:'Home',37:'Left',38:'Up',39:'Right',40:'Down',45:'Insert',46:'Delete',106:'nummult',107:'numadd',109:'numsub',110:'numdec',111:'numdiv',186:';',187:'=',188:',',189:'-',190:'.',191:'/',192:'`',219:'[',220:'\\',221:']',222:"'"};
const vkey=v=>VK[v]||(v>=48&&v<=57||v>=65&&v<=90?String.fromCharCode(v):v>=96&&v<=105?'num'+(v-96):v>=112&&v<=123?'F'+(v-111):'');
/** 顯示程式的一行事件。滑鼠鎖定時整行交給頁面；選單中轉成一般的滑鼠與鍵盤輸入 */
let mb=0,lastDn=[0,0,0,0],clicks=1;
/* 自動測試：每秒統計離屏畫面的張數、丟掉的張數，以及交給顯示程式到收回的時間 */const pT=new Map(),pS={p:0,d:0,h:0,n:0,g:0,l:0};if(BE)setInterval(()=>{if(win&&!win.isDestroyed())win.webContents.send('dx','T '+JSON.stringify({p:pS.p,d:pS.d,h:+(pS.h/(pS.n||1)).toFixed(1),g:Math.round(pS.g)}));pS.p=pS.d=pS.h=pS.n=pS.g=0;},1000);
function dxLine(l){
  const a=l.split(' '),t=a[0],n=a.slice(1).map(Number),c=win&&!win.isDestroyed()?win.webContents:null;
  if(t==='R'){if(BE){const s=pT.get(n[0]);if(s){pT.delete(n[0]);pS.h+=performance.now()-s;pS.n++;}}dxFree(n[0]);return;}if(t==='S'&&!shown&&/"real":(?!0\.0\b)/.test(l))shown=true;if(t==='X'){app.quit();return;}if(!c)return;const k=dxInfo?.k||1;
  if(t==='A'||t==='S'||t==='M'||t==='E'||t==='D'||dxLock&&t!=='P'){if(t==='F'&&!n[0])dxLock=false;c.send('dx',l);return;}
  const mods=[...(mb&1?['leftButtonDown']:[]),...(mb&2?['middleButtonDown']:[]),...(mb&4?['rightButtonDown']:[])];
  if(t==='P')c.sendInputEvent({type:'mouseMove',x:n[0]/k,y:n[1]/k,modifiers:mods});
  else if(t==='B'){const b=['left','middle','right'][n[0]],x=n[2]/k,y=n[3]/k;if(n[1]){const now=Date.now(),L=lastDn;clicks=L[0]===n[0]&&now-L[1]<500&&Math.hypot(x-L[2],y-L[3])<5?clicks%3+1:1;lastDn=[n[0],now,x,y];mb|=1<<n[0];}else mb&=~(1<<n[0]);c.sendInputEvent({type:n[1]?'mouseDown':'mouseUp',x,y,button:b,clickCount:clicks,modifiers:mods});}
  else if(t==='W')c.sendInputEvent({type:'mouseWheel',x:n[1]/k,y:n[2]/k,deltaX:0,deltaY:n[0],canScroll:true});
  else if(t==='K'){const q=vkey(n[1]);if(!q)return;const m=[...(n[5]&1?['shift']:[]),...(n[5]&2?['control']:[]),...(n[5]&4?['alt']:[]),...(n[4]?['isautorepeat']:[])];c.sendInputEvent({type:n[0]?'keyDown':'keyUp',keyCode:q,modifiers:m});if(n[0]&&n[1]===13)c.sendInputEvent({type:'char',keyCode:'\r'});}
  else if(t==='H'){const u=n[0];if(u>=0xd800&&u<0xdc00){hi=String.fromCharCode(u);return;}c.sendInputEvent({type:'char',keyCode:hi+String.fromCharCode(u)});hi='';}
  else if(t==='F'){if(n[0])c.focus();mb=0;c.send('dx',l);}
}
/** 啟動顯示程式並等它回報能力；不支援就回傳 null，改開一般視窗 */
function startDx(){return new Promise(done=>{
  let buf='',said=false;const end=(v,w)=>{if(said)return;said=true;clearTimeout(to);if(!v){dxWhy=w||'顯示程式沒有回應';const p=dx;dx=null;try{p?.kill();}catch{/* 已結束 */}}done(v);};
  const to=setTimeout(()=>end(null),15000);
  try{dx=spawn(DXE,['--pid',String(process.pid),'--log',LOG],{stdio:['pipe','pipe','ignore'],cwd:path.dirname(DXE)});}catch(e){end(null,e.message);return;}
  const p=dx;p.stdin.on('error',()=>{});p.stdout.setEncoding('utf8');p.on('error',e=>{if(dx===p)dx=null;end(null,e.message);});
  /* 用 close：等輸出都讀完才判斷，才拿得到它回報的失敗原因 */p.on('close',c=>{for(const id of [...dxTex.keys()])dxFree(id);if(dx!==p)return;dx=null;if(!said)end(null,'顯示程式無法啟動（代碼 '+c+'）');else if(!bye)fallback('顯示程式中斷');});
  p.stdout.on('data',d=>{buf+=d;let i;while((i=buf.indexOf('\n'))>=0){const l=buf.slice(0,i).trim();buf=buf.slice(i+1);
    if(!said){if(l[0]==='I'){let j;try{j=JSON.parse(l.slice(2));}catch{end(null);return;}if(!j.dlss&&!j.fg&&!j.reflex){end(null,j.whySR||'不支援');return;}j.k=screen.getPrimaryDisplay().scaleFactor||1;dxInfo=j;end(j);}else if(l[0]==='E')end(null,l.slice(2));}
    else if(l[0]==='E'){console.error(l);if(!bye)fallback(l.slice(2));}else if(l)dxLine(l);}});
});}
/** 中途失敗：請頁面存檔，再以一般視窗重新開啟 */
let falling=false,upOk=false,texN=0,shown=false;/* shown：顯示程式確實收到過正確的遊戲畫面 */
/** Direct3D 12 或 Vulkan 確定出錯：存下 Direct3D 11 後重新開啟。回傳 true 表示已處理 */
function apiFail(why){if(BE){bLog('失敗：'+why);bNext();return true;}if(EFF==='d3d11'||bye||falling)return false;falling=true;rtLog(API_ZH[EFF]+' 失敗：'+why);st.api='d3d11';st.trying='';st.tryN=0;st.dxTry=0;save();const go=()=>{bye=true;stopRt();stopDx();relaunch();hardExit();};if(win&&!win.isDestroyed()&&upOk){win.webContents.send('dx','E '+why);setTimeout(go,2500);}else go();return true;}
function fallback(why){if(BE){bLog('中斷：'+why);bNext();return;}if(falling||!upOk&&apiFail(why))return;falling=true;st.dxSkip='上次中途失敗（'+String(why).slice(0,80)+'）';st.dxTry=0;save();const go=()=>{bye=true;stopRt();stopDx();relaunch();hardExit();};if(win&&!win.isDestroyed()){win.webContents.send('dx','E '+why);setTimeout(go,2500);}else go();}
const stopDx=()=>{const p=dx;dx=null;if(p){try{p.stdin.write('Q\n');p.stdin.end();}catch{/* 已結束 */}setTimeout(()=>{try{p.kill();}catch{/* 已結束 */}},1500).unref?.();}};
function openDx(){
  const {w,h,k}=dxInfo;
  win=new BrowserWindow({width:Math.ceil(w/k),height:Math.ceil(h/k),show:false,frame:false,thickFrame:false,transparent:true,backgroundColor:'#00000000',enableLargerThanScreen:true,title:'NYANKO WILDS',
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false,backgroundThrottling:false,devTools:!!process.env.NYANKO_DEV,offscreen:{useSharedTexture:true,deviceScaleFactor:k}}});
  const c=win.webContents;c.setWindowOpenHandler(()=>({action:'deny'}));c.on('will-navigate',e=>{if(!e.url.startsWith('app://game/'))e.preventDefault();});
  if(process.env.NYANKO_LOG)c.on('console-message',e=>console.log('[頁面]',e.message));
  c.setFrameRate(60);c.on('paint',(e)=>{const t=e.texture;if(!t)return;if(t.textureInfo.widgetType==='popup'){t.release();return;}const H=t.textureInfo.handle?.ntHandle??t.textureInfo.sharedTextureHandle;if(!dx||!H||dxTex.size>7){pS.d++;t.release();return;}texN++;if(BE){const w=performance.now();pS.p++;pS.g=Math.max(pS.g,w-pS.l);pS.l=w;pT.set(dxId+1,w);}
    const id=++dxId;dxTex.set(id,t);dxSay(`F ${id} ${(H.length>=8?H.readBigUInt64LE(0):BigInt(H.readUInt32LE(0))).toString(16)}`);});
  c.on('cursor-changed',(e,t)=>dxSay('C '+(t==='hand'?1:t==='text'?2:0)));
  c.on('render-process-gone',(e,d)=>{if(d.reason!=='clean-exit'&&!bye)fallback('頁面程序結束');});
  /* 頁面載入後一直沒有共用畫面送來，代表這個繪圖介面不能和顯示程式共用 */
  c.on('did-finish-load',()=>{c.focus();setTimeout(()=>{if(!texN&&dx&&!bye)apiFail('沒有收到共用畫面');},30000);});win.on('closed',()=>{win=null;});win.loadURL('app://game/index.html');
}
ipcMain.on('dx',(e,t,a,b)=>{if(!dxInfo||!win||e.sender!==win.webContents)return;
  if(t==='lock'){dxLock=!!a;mb=0;dxSay('L '+(a?1:0));}
  else if(t==='ime')dxSay('I '+(a?1:0));
  else if(t==='rate')win.webContents.setFrameRate(Math.max(20,Math.min(240,Math.round(+a)||60)));
  else if(t==='size'){const k=dxInfo.k,W=Math.min(16384,Math.max(dxInfo.w,+a|0)),H=Math.min(16384,Math.max(dxInfo.h,+b|0));win.setBounds({x:0,y:0,width:Math.ceil(W/k),height:Math.ceil(H/k)});}
  else if(t==='lost')fallback(String(a));
  else if(t==='drs')drsFix();});
/** 使用者按下「建立設定檔」後才執行：只替 nyanko-dx.exe 建立驅動設定檔，不動全域與其他遊戲 */
let drsBusy=false;
function drsFix(){if(drsBusy)return;drsBusy=true;let p;const end=c=>{if(!drsBusy)return;drsBusy=false;rtLog('驅動設定檔：'+(c===0?'已建立':'失敗 '+c));
    if(c===0){bye=true;st.trying='';st.tryN=0;st.dxTry=0;save();stopRt();stopDx();relaunch();app.quit();}
    else if(win&&!win.isDestroyed())win.webContents.send('dx','N 無法自動建立設定檔。請到 NVIDIA App 的「圖形」全域設定，把 DLSS 覆寫的超解析度模式改回預設值。');};
  try{p=spawn(DXE,['--drs-fix','--log',path.join(app.getPath('userData'),'drs.log')],{windowsHide:true,stdio:'ignore',cwd:path.dirname(DXE)});}catch(e){end(e.message);return;}
  p.on('error',e=>end(e.message));p.on('close',end);setTimeout(()=>{if(drsBusy){try{p.kill();}catch{/* 已結束 */}end('逾時');}},15000);}
const bLog=m=>{try{fs.appendFileSync(path.join(app.getPath('userData'),'bench.txt'),new Date().toISOString().slice(11,19)+' '+m+'\n');}catch{/* 寫不進去就算了 */}};
let bDone=false;function bNext(){if(!BE||bDone)return;bDone=true;bye=true;stopRt();stopDx();const n=BI+1;if(BL[n])app.relaunch({args:process.argv.slice(1).filter(a=>!a.startsWith('--bench')).concat('--bench='+n)});else{bLog('全部測試完成');if(RT_T)try{fs.writeFileSync(path.join(app.getPath('userData'),'done.txt'),'ok');}catch{/* 批次檔會改用逾時 */}}setTimeout(hardExit,600);}
if(BE){if(BI===0)try{fs.rmSync(path.join(app.getPath('userData'),'bench.txt'),{force:true});}catch{/* 沒有舊檔 */}bLog(`===== ${BI+1}／${BL.length}　${BE[0]}　DLSS ${BE[1]?'開':'關'} =====`);setTimeout(()=>{bLog('逾時，跳到下一項');bNext();},RT_T?600000:240000);}
ipcMain.on('bench',async(e,t,m)=>{if(!BE)return;if(t==='log')bLog(m);else if(t==='next')bNext();else if(t==='shot'&&win&&!win.isDestroyed()){try{const i=await win.webContents.capturePage();fs.writeFileSync(path.join(app.getPath('userData'),`bench-${BI+1}${m}.jpg`),i.toJPEG(82));}catch(x){bLog('截圖失敗 '+x.message);}}});
ipcMain.on('log',(e,m)=>rtLog('遊戲：'+String(m).slice(0,300)));
ipcMain.on('dx-mode',(e,v)=>{st.dx=v;st.dxTry=0;save();});

/* 一律無邊框全螢幕；NYANKO_WINDOW 只給自動測試用 */
const FULL=!process.env.NYANKO_WINDOW;
let win=null,bye=false;app.on('before-quit',()=>{bye=true;});
function open(){
  const area=screen.getPrimaryDisplay().bounds;
  win=new BrowserWindow({...(FULL?{...area,frame:false,thickFrame:false,roundedCorners:false,hasShadow:false,fullscreen:true}:{width:1600,height:900}),minWidth:800,minHeight:480,show:false,backgroundColor:'#262524',title:'NYANKO WILDS',autoHideMenuBar:true,icon:path.join(__dirname,'icon.png'),
    webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:true,nodeIntegration:false,spellcheck:false,devTools:!!process.env.NYANKO_DEV}});
  const show=()=>{if(win&&!win.isDestroyed()&&!win.isVisible()){win.show();win.focus();keep();}};win.once('ready-to-show',show);setTimeout(show,1500); /* 載入較慢時先顯示底色，不讓人以為沒開起來 */
  /* 被系統或其他程式帶離全螢幕時（例如從最小化還原），立刻回到全螢幕 */
  const keep=()=>{if(FULL&&!bye&&win&&!win.isDestroyed()&&!win.isMinimized()&&!win.isFullScreen())win.setFullScreen(true);};
  win.on('leave-full-screen',()=>setTimeout(keep,60));win.on('restore',()=>setTimeout(keep,60));win.on('focus',keep);win.on('close',()=>{bye=true;});
  const c=win.webContents;c.setWindowOpenHandler(()=>({action:'deny'}));c.on('will-navigate',e=>{if(!e.url.startsWith('app://game/'))e.preventDefault();});
  c.on('before-input-event',(e,i)=>{if(i.type==='keyDown'&&i.key==='F11'){keep();e.preventDefault();}});
  if(process.env.NYANKO_LOG)c.on('console-message',e=>console.log('[頁面]',e.message));
  let crash=0;c.on('render-process-gone',(e,d)=>{console.error('頁面程序結束',d.reason);if(d.reason!=='clean-exit'&&crash++<2)win.reload();});
  win.on('closed',()=>{win=null;});win.loadURL('app://game/index.html');
}
app.on('second-instance',()=>{if(win&&!dxInfo){if(win.isMinimized())win.restore();win.focus();}});
app.on('window-all-closed',()=>app.quit());app.on('will-quit',e=>{e.preventDefault();hardExit();});
ipcMain.on('info',e=>{e.returnValue={bench:BE?{n:BI,full:!!BE[2],mode:BE[2]|0,quick:process.argv.includes('--dlssonly')}:null,api:st.api,eff:EFF,unlock:st.unlock,hz:screen.getPrimaryDisplay().displayFrequency||60,note:st.note||(WINE?WINE_ZH[EFF]:''),rt:rtMsg,dx:dxInfo,dxWant:st.dx,dxWhy};});
ipcMain.handle('set',(e,o)=>{if(APIS.includes(o?.api))st.api=o.api;if(typeof o?.unlock==='boolean')st.unlock=o.unlock;save();return{api:st.api,unlock:st.unlock};});
ipcMain.on('ready',()=>{upOk=true;if(dxInfo)setTimeout(()=>{if(!shown&&dx&&!bye)apiFail('顯示程式收不到遊戲畫面');},15000);if(st.trying||st.dxTry||st.tryN){st.trying='';st.tryN=0;st.dxTry=0;save();}});
/* 顯示卡程序中斷：還沒進主選單就直接換回 Direct3D 11；遊戲中第二次中斷才換 */
let gpuDead=0;app.on('child-process-gone',(e,d)=>{if(d.type!=='GPU'||d.reason==='clean-exit'||bye)return;rtLog('顯示卡程序中斷 '+d.reason+' '+d.exitCode);if(!upOk||++gpuDead>=2)apiFail('顯示卡程序中斷');});
ipcMain.on('restart',()=>{bye=true;st.trying='';st.tryN=0;st.dxTry=0;save();stopRt();stopDx();relaunch();app.quit();});
ipcMain.on('quit',()=>app.quit());
app.whenReady().then(async()=>{
  Menu.setApplicationMenu(null);protocol.handle('app',serve);const s=session.defaultSession;
  const allow=new Set(['pointerLock','fullscreen','keyboardLock']);s.setPermissionRequestHandler((w,p,cb)=>cb(allow.has(p)));s.setPermissionCheckHandler((w,p)=>allow.has(p));
  /* 遊戲不連外網：只放行本機檔案與光追助手 */
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!/^(app:\/\/game\/|blob:|data:|devtools:|ws:\/\/127\.0\.0\.1:47811)/.test(d.url)}));
  s.on('will-download',(e,i)=>{const dir=path.join(app.getPath('pictures'),'NYANKO WILDS');try{fs.mkdirSync(dir,{recursive:true});i.setSavePath(path.join(dir,path.basename(i.getFilename())));i.once('done',(x,r)=>{if(r==='completed')shell.showItemInFolder(i.getSavePath());});}catch{/* 交給系統詢問位置 */}});
  if(dxOn){await startDx();rtLog('DLSS 顯示模式：'+(dxInfo?JSON.stringify(dxInfo):'未啟用，'+dxWhy));}else rtLog('DLSS 顯示模式：未啟用，'+dxWhy);startRt();if(dxInfo)openDx();else open();
});
