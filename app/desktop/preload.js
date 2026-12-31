/* 頁面只拿得到這幾個功能，碰不到檔案系統與 Node */
const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('NyankoDesk',{
  /** {api, unlock, hz, rt, note} */
  info:ipcRenderer.sendSync('info'),
  /** 存下繪圖介面或垂直同步，重新開啟後生效 */
  set:o=>ipcRenderer.invoke('set',{api:String(o?.api??''),unlock:o?.unlock}),
  ready:()=>ipcRenderer.send('ready'),
  restart:()=>ipcRenderer.send('restart'),
  quit:()=>ipcRenderer.send('quit')
});
