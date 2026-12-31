/* 喵境荒野 電腦版外殼：離線載入遊戲、固定使用獨立顯示卡、保存著色器快取、自動啟動光追助手 */
const {app,BrowserWindow,Menu,ipcMain,protocol,screen,session,shell}=require('electron');
const fs=require('fs'),path=require('path'),{spawn}=require('child_process');
const WWW=path.join(__dirname,'www'),APIS=['d3d11','vulkan'];
app.setName('NYANKO WILDS');app.setPath('userData',process.env.NYANKO_DATA||path.join(app.getPath('appData'),'NYANKO WILDS'));
if(!app.requestSingleInstanceLock())app.exit(0);
const SET=path.join(app.getPath('userData'),'desktop.json');
let st={api:'d3d11',unlock:false,trying:'',note:''};
try{const j=JSON.parse(fs.readFileSync(SET,'utf8'));if(APIS.includes(j.api))st.api=j.api;st.unlock=j.unlock===true;st.trying=String(j.trying||'');}catch{/* 第一次開啟 */}
const save=()=>{try{fs.mkdirSync(path.dirname(SET),{recursive:true});fs.writeFileSync(SET,JSON.stringify({api:st.api,unlock:st.unlock,trying:st.trying}));}catch(e){console.error('設定存檔失敗',e.message);}};
/* 上次用 Vulkan 沒有成功進到主選單：自動改回 Direct3D 11 */
if(st.trying==='vulkan'&&st.api==='vulkan'){st.api='d3d11';st.note='上次以 Vulkan 開啟沒有成功，已改回 Direct3D 11。';}
st.trying=st.api==='vulkan'?'vulkan':'';save();

const sw=(k,v)=>app.commandLine.appendSwitch(k,v);
sw('force_high_performance_gpu');           // 雙顯示卡電腦一律用獨立顯示卡
if(process.platform==='win32')sw('use-angle',st.api);
sw('gpu-program-cache-size-kb','262144');   // 編譯好的著色器留在磁碟，下次直接使用
sw('gpu-disk-cache-size-kb','524288');
sw('autoplay-policy','no-user-gesture-required');
sw('disable-features','HardwareMediaKeyHandling');
if(st.unlock){sw('disable-frame-rate-limit');sw('disable-gpu-vsync');}

protocol.registerSchemesAsPrivileged([{scheme:'app',privileges:{standard:true,secure:true,supportFetchAPI:true,codeCache:true}}]);
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.woff2':'font/woff2'};
async function serve(req){
  const u=new URL(req.url),rel=decodeURIComponent(u.pathname).replace(/^\/+/,'')||'index.html',f=path.resolve(WWW,rel);
  if(u.host!=='game'||!f.startsWith(WWW+path.sep)||!MIME[path.extname(f)])return new Response('',{status:404});
  try{return new Response(await fs.promises.readFile(f),{headers:{'content-type':MIME[path.extname(f)]}});}catch{return new Response('',{status:404});}
}

/* 光追助手：跟著遊戲啟動與結束。沒有光追顯示卡時它會自己結束，遊戲改用著色器計算 */
let rt=null,rtMsg='未啟動';
function startRt(){
  const exe=[path.join(process.resourcesPath,'nyanko-rt.exe'),path.join(process.resourcesPath,'nyanko-rt')].find(f=>fs.existsSync(f));
  if(!exe||process.env.NYANKO_NO_RT){rtMsg='沒有光追助手';return;}
  try{rt=spawn(exe,['--no-open','--child',...(process.env.NYANKO_RT_ANY?['--any-gpu']:[])],{windowsHide:true,stdio:['pipe','pipe','ignore']});}catch(e){rtMsg=e.message;return;}
  rtMsg='執行中';rt.stdin.on('error',()=>{});rt.stdout.setEncoding('utf8');rt.stdout.on('data',d=>{const l=d.trim().split('\n').pop();if(l)rtMsg=l.slice(0,120);});
  rt.on('error',e=>{rtMsg=e.message;rt=null;});rt.on('exit',()=>{rt=null;});
}
const stopRt=()=>{const p=rt;rt=null;if(p){try{p.stdin.end();p.kill();}catch{/* 已結束 */}}};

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
app.on('second-instance',()=>{if(win){if(win.isMinimized())win.restore();win.focus();}});
app.on('window-all-closed',()=>app.quit());app.on('will-quit',stopRt);
ipcMain.on('info',e=>{e.returnValue={api:st.api,unlock:st.unlock,hz:screen.getPrimaryDisplay().displayFrequency||60,note:st.note,rt:rtMsg};});
ipcMain.handle('set',(e,o)=>{if(APIS.includes(o?.api))st.api=o.api;if(typeof o?.unlock==='boolean')st.unlock=o.unlock;save();return{api:st.api,unlock:st.unlock};});
ipcMain.on('ready',()=>{if(st.trying){st.trying='';save();}});
ipcMain.on('restart',()=>{st.trying='';save();stopRt();app.relaunch();app.quit();});
ipcMain.on('quit',()=>app.quit());
app.whenReady().then(()=>{
  Menu.setApplicationMenu(null);protocol.handle('app',serve);const s=session.defaultSession;
  const allow=new Set(['pointerLock','fullscreen','keyboardLock']);s.setPermissionRequestHandler((w,p,cb)=>cb(allow.has(p)));s.setPermissionCheckHandler((w,p)=>allow.has(p));
  /* 遊戲不連外網：只放行本機檔案與光追助手 */
  s.webRequest.onBeforeRequest((d,cb)=>cb({cancel:!/^(app:\/\/game\/|blob:|data:|devtools:|ws:\/\/127\.0\.0\.1:47811)/.test(d.url)}));
  s.on('will-download',(e,i)=>{const dir=path.join(app.getPath('pictures'),'NYANKO WILDS');try{fs.mkdirSync(dir,{recursive:true});i.setSavePath(path.join(dir,path.basename(i.getFilename())));i.once('done',(x,r)=>{if(r==='completed')shell.showItemInFolder(i.getSavePath());});}catch{/* 交給系統詢問位置 */}});
  startRt();open();
});
