/* ───── DLSS 顯示模式：畫面交給 nyanko-dx.exe（Direct3D 12）做 DLSS、補幀與 Reflex ─────
   頁面在離屏視窗執行：左上角是介面，介面下方放一塊畫布，裝著低解析度的顏色、深度與移動向量（排法見 o.lays）。
   網頁版與一般電腦版 dx.on 為 false，下面的內容完全不作用。 */
const dx=(()=>{const D=window.NyankoDesk,i=D?.info.dx;if(!i)return{on:false,lock:false,fgN:()=>0};
 const k=i.k||1,cw=i.w/k,ch=i.h/k,o={on:true,W:i.w,H:i.h,k,hz:i.hz||60,caps:i,lock:false,md:0,force:false,lockd:false,sx:0,sy:0,ack:-1,sentT:0,ahead:2,st:{},rt:0,vw:0,vh:0,n:0,auto:0,autoT:0,autoN:0,asked:false,cv:null,lay:[0,0,1]};
 /* 介面固定在 W×H 的範圍內；vw、vh 改用這個範圍計算 */
 Object.defineProperty(window,'innerWidth',{get:()=>cw});Object.defineProperty(window,'innerHeight',{get:()=>ch});
 const U1={vw:cw,vh:ch,vmin:Math.min(cw,ch),vmax:Math.max(cw,ch)};for(const s of document.querySelectorAll('style'))s.textContent=s.textContent.replace(/(\d*\.?\d+)(vw|vh|vmin|vmax)\b/g,(m,a,b)=>(a*U1[b]/100).toFixed(3)+'px');
 const s=document.createElement('style');s.textContent=`html,body{background:transparent!important}html{overflow:hidden}body{position:absolute;left:0;top:0;width:${cw}px!important;height:${ch}px!important;overflow:hidden;transform:translateZ(0)}#dxc{position:absolute;left:0;top:${ch}px;image-rendering:pixelated;pointer-events:none}`;document.head.append(s);
 /* 離屏視窗改變大小後，由顯示卡繪製的 2D 畫布（物品圖示、地圖）會變成空白；改用一般記憶體的畫布就不受影響 */
 const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,q){return t==='2d'?gc.call(this,t,{...q,willReadFrequently:true}):gc.call(this,t,q);};
 o.attach=c=>{o.cv=c;c.id='dxc';document.documentElement.append(c);};
 /** 三塊圖怎麼排最省像素：m>0 是橫排成一長條再切成 m 段、由上往下疊；m<0 是直排成一長條再切成 −m 欄。回傳 [畫布寬,內容高,m]
     整張離屏畫面每一幀都要合成並複製兩次，所以挑「介面＋畫布」總面積最小的；切段後相鄰像素仍然相鄰，不影響快取 */
 o.lays=(w,h)=>{let b=null,ba=1e18;for(const m of[1,-3,-2,-1,2,3]){const n=Math.abs(m),C=m>0?Math.ceil(w*3/n):w*n,R=m>0?h*n:Math.ceil(h*3/n),a=Math.max(i.w,C)*(i.h+2+R);if(C>=160&&a<ba){ba=a;b=[C,R,m];}}return b||[w*3,h,1];};
 /** 內部解析度改變（傳入三塊橫排的寬與高＋2 列附加資料）：決定排法、設定畫布，並請外殼調整離屏視窗 */
 o.size=(w,h)=>{o.lay=o.lays(w/3,h-2);[w,h]=[o.lay[0],o.lay[1]+2];renderer.setSize(w,h,false);if(o.ack>=0)o.ack=o.n;F.reset();/* 換尺寸時舊的回報不再適用 */o.cv.style.width=w/k+'px';o.cv.style.height=h/k+'px';const a=Math.max(i.w,w),b=i.h+h;if(a!==o.vw||b!==o.vh){o.vw=a;o.vh=b;D.dx('size',a,b);}};
 /** DLSS 只接受各模式規定的解析度：依倍率選最接近的一檔。回傳 [寬,高,模式]；模式 0 表示這一幀不做 DLSS */
 const opt=(i.opt||[]).filter(q=>q[1]>15&&q[1]<i.w*.95&&q[2]<i.h*.95),LK=[[.667,3],[.58,2],[.5,1],[.333,4]];/* ov：驅動的模式覆寫，3 是由遊戲決定、4 是固定 DLAA */o.force=!!i.dlss&&(i.ov===4||!opt.length&&!!i.opt);o.lockd=!!i.dlss&&i.ov>=0&&i.ov!==3;
 o.pick=s=>{if(!i.dlss)return[Math.round(i.w*s),Math.round(i.h*s),0];if(o.force||s>.82)return[i.w,i.h,6];let b=null,bd=9;for(const [k,m] of LK){const q=opt.find(q=>q[0]===m),d=Math.abs(k-s);if(q&&d<bd){bd=d;b=q;}}return b?[b[1],b[2],b[0]]:[i.w,i.h,6];};
 /** AI 優先：內部只算一半寬高，其餘像素交給 Tensor Core。官方資料中 RTX 40／50 執行這一檔的新模型仍很快，所以「自動」只在這兩代啟用；極致與已選更低倍率時不介入 */
 o.ai=()=>!!i.dlss&&!o.force&&(cfg.dlssAi==='on'||cfg.dlssAi==='auto'&&cfg.preset!=='ultra'&&cfg.scale>.5&&cfg.scale<.82&&/RTX\s*[45]0\d0/i.test(gpuName));
 o.sc=()=>o.ai()?.5:cfg.scale;
 o.rate=f=>{f=clamp(Math.round(o.x.r||f),20,240);if(f!==o.rt){o.rt=f;D.dx('rate',f);}return f;};
 /* 滑鼠鎖定由顯示程式負責，這裡提供相同的介面給遊戲使用 */
 const chg=()=>document.dispatchEvent(new Event('pointerlockchange')),free=()=>{if(!o.lock)return;o.lock=false;D.dx('lock',0);chg();};
 /* 輸入法只在文字欄位輸入時開啟，中文鍵盤下也能直接操作角色 */const txt=e=>!!e?.matches?.('textarea,input:not([type]),input[type=text],input[type=search]');document.addEventListener('focusin',e=>D.dx('ime',txt(e.target)?1:0));document.addEventListener('focusout',e=>{if(txt(e.target)&&!txt(e.relatedTarget))D.dx('ime',0);});
 Object.defineProperty(document,'pointerLockElement',{get:()=>o.lock?o.cv:null});document.exitPointerLock=free;HTMLCanvasElement.prototype.requestPointerLock=()=>{if(!o.lock){o.lock=true;D.dx('lock',1);queueMicrotask(chg);}return Promise.resolve();};
 /** 同時在路上的張數。畫面從算完到顯示程式回報要經過合成、複製與跨程式傳遞，固定要一二十毫秒；只准兩張在路上時，幀率就被鎖在「2÷來回時間」，顯示卡反而閒著。
     做法和網路的 TCP Vegas 相同：來回時間沒變長代表沒有排隊，可以多送；變長代表顯示卡已經滿載，就收回，不拿延遲換幀率 */
 const TX=new Float64Array(64),F={base:0,s:0,k:0,lost:0,last:-1,hold:false,gap:0,till:0,bad:0,up:0};o.flow=F;/* x：自動測試用來逐一放寬限制（a 在途張數、of 照舊等顯示卡、tq 照舊頻繁計時、e 收到回報就提早算、r 更新率）；c：各段計數與時間 */o.x={a:0,of:false,r:0,tq:false,e:false};o.c={ack:0,fen:0,fw:0,ren:0,js:0,lost:0,mt:null};
 F.send=(n,t)=>{TX[n&63]=t;};F.reset=()=>{F.base=F.s=F.k=F.lost=F.gap=F.till=F.bad=0;F.last=-1;F.hold=false;o.ahead=2;};
 F.ack=(n,t)=>{const r=t-TX[n&63],d=F.last<0?1:n-F.last;F.last=n;if(!(r>0&&r<250)||d<1)return;F.lost+=Math.min(d-1,4);o.c.lost+=d-1;F.s=F.s?F.s+(r-F.s)*.2:r;
  /* 只有兩張在路上時不會有多餘的排隊，這時的時間才當作基準 */F.base=!F.base?r:o.ahead<=2?F.base+(F.s-F.base)*.1:Math.min(F.base,F.s);
  if(++F.k<12)return;const q=o.ahead*(1-F.base/F.s);if(F.lost>1||q>.75){if(o.ahead>2)o.ahead--;/* 多送沒有用：隔一陣子才再試，越試越久（1～8 秒）；負擔明顯變輕就馬上再試 */F.gap=Math.min(8e3,(F.gap||500)*2);F.till=t+F.gap;F.bad=F.base;}
  else if(F.hold&&q<.35&&(t>=F.till||F.s<F.bad*.8)){o.ahead=Math.min(5,o.ahead+1);F.up=t;}else if(o.ahead>2&&t-F.up>2e3)F.gap=0;F.k=F.lost=0;F.hold=false;};
 const C='.Escape.Digit1.Digit2.Digit3.Digit4.Digit5.Digit6.Digit7.Digit8.Digit9.Digit0.Minus.Equal.Backspace.Tab.KeyQ.KeyW.KeyE.KeyR.KeyT.KeyY.KeyU.KeyI.KeyO.KeyP.BracketLeft.BracketRight.Enter.ControlLeft.KeyA.KeyS.KeyD.KeyF.KeyG.KeyH.KeyJ.KeyK.KeyL.Semicolon.Quote.Backquote.ShiftLeft.Backslash.KeyZ.KeyX.KeyC.KeyV.KeyB.KeyN.KeyM.Comma.Period.Slash.ShiftRight.NumpadMultiply.AltLeft.Space.CapsLock.F1.F2.F3.F4.F5.F6.F7.F8.F9.F10.NumLock.ScrollLock.Numpad7.Numpad8.Numpad9.NumpadSubtract.Numpad4.Numpad5.Numpad6.NumpadAdd.Numpad1.Numpad2.Numpad3.Numpad0.NumpadDecimal....F11.F12'.split('.');
 const X={28:'NumpadEnter',29:'ControlRight',53:'NumpadDivide',56:'AltRight',71:'Home',72:'ArrowUp',73:'PageUp',75:'ArrowLeft',77:'ArrowRight',79:'End',80:'ArrowDown',81:'PageDown',82:'Insert',83:'Delete'};
 let bt=0;const mse=(t,q)=>o.cv.dispatchEvent(new (t==='wheel'?WheelEvent:MouseEvent)(t,{bubbles:true,cancelable:true,view:window,buttons:bt,clientX:cw/2,clientY:ch/2,...q}));
 /** 顯示程式送來的一行事件；鎖定滑鼠時的操作都走這裡 */
 o.input=l=>{const a=l.split(' '),t=a[0],n=a.slice(1).map(Number);
  if(t==='A'){if(n[0]<=o.n){o.ack=n[0];F.ack(n[0],performance.now());pace.early();}/* 比目前還大的是重新載入或編號繞回前留下的 */return;}
  if(t==='M'){o.sx+=n[0];o.sy+=n[1];if(o.lock)mse('mousemove',{movementX:n[0],movementY:n[1]});}
  else if(t==='B'){const b=1<<[0,2,1][n[0]];bt=n[1]?bt|b:bt&~b;mse(n[1]?'mousedown':'mouseup',{button:n[0]});}
  else if(t==='W')mse('wheel',{deltaY:-n[0]*100/120});
  else if(t==='K'){const c=(n[3]?X[n[2]]:C[n[2]])||'';if(c==='Escape'){if(n[0]&&!n[4])free();return;}if(c)o.cv.dispatchEvent(new KeyboardEvent(n[0]?'keydown':'keyup',{bubbles:true,cancelable:true,view:window,code:c,key:c,repeat:!!n[4],shiftKey:!!(n[5]&1),ctrlKey:!!(n[5]&2),altKey:!!(n[5]&4)}));}
  else if(t==='F'){bt=0;if(!n[0]){window.dispatchEvent(new Event('blur'));if(o.lock){o.lock=false;chg();}}}
  else if(t==='T')try{o.c.mt=JSON.parse(l.slice(2));}catch{/* 略過 */}
  else if(t==='S')try{const q=o.st=JSON.parse(l.slice(2));/* 啟用後才問得到的上限 */if(q.fgMax>i.fgMax)i.fgMax=q.fgMax;if('fgDyn' in q)i.fgDyn=q.fgDyn;}catch{/* 格式不完整就等下一次 */}
  else if(t==='D')o.fail?.(n[0]);
  else if(t==='N')notify(l.slice(2));
  else if(t==='E')o.lost?.(l.slice(2));};
 D.onDx(l=>o.input(l));
 return o;})();
