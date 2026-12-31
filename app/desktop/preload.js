/* 頁面只拿得到這幾個功能，碰不到檔案系統與 Node */
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('NyankoDesk',{
  /** {api, unlock, hz, rt, note, dx, dxWant, dxWhy} */
  info:ipcRenderer.sendSync('info'),
  /** 存下繪圖介面或垂直同步，重新開啟後生效 */
  set:o=>ipcRenderer.invoke('set',{api:String(o?.api??''),unlock:o?.unlock}),
  log:m=>ipcRenderer.send('log',String(m)),
  ready:()=>ipcRenderer.send('ready'),
  restart:()=>ipcRenderer.send('restart'),
  bench:(t,m)=>ipcRenderer.send('bench',String(t),String(m)),
  quit:()=>ipcRenderer.send('quit'),
  /** DLSS 顯示模式：開關（重新開啟後生效）、送出指令、接收顯示程式的事件 */
  dxMode:v=>ipcRenderer.send('dx-mode',!!v),
  dx:(t,a,b)=>ipcRenderer.send('dx',String(t),a,b),
  onDx:f=>{ipcRenderer.on('dx',(e,l)=>f(l));}
});
