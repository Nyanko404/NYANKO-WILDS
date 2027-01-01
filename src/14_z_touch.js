/* ───── 手機與平板操作 ─────
   左手：搖桿（按哪裡就出現在哪裡，往前推過外圈會衝刺）。
   右手：拖曳轉視角；主要動作鍵按住後繼續拖曳也能轉視角，才能邊瞄準邊開火。
   所有按鍵都只改寫 keys／mouse／touch 這三個既有的輸入狀態，遊戲邏輯不另外分支。 */
/* 低幀率時，輕點可能在同一幀內按下又放開：由 pl／pr／pj 補足，至少作用一整幀 */
const TC={fd:-1,fp:-1,fj:-1,pj:0,use:new Set([10,11,18,22]),pl:0,pr:0,aim:false,lab:'',stick:null,more:false,hinted:false};
const canUse=()=>aimMob?.kind==='villager'&&aimMob.t<14||!!aim&&(TC.use.has(aim.id)||isDoor(aim.id)||[BLOCK.TNT,BLOCK.SAISEN,BLOCK.CHOZU,BLOCK.SUZU].includes(aim.id));
function setTouch(on){if(touch.on===on)return;touch.on=on;document.body.classList.toggle('touch',on);touchReset();applyTouch();if(on&&document.pointerLockElement)document.exitPointerLock();hudDirty=true;}
/** 畫面切換或手指離開時，把觸控造成的輸入全部放掉，避免角色自己一直走 */
function touchReset(){touch.f=touch.s=0;touch.jump=touch.sprint=false;TC.pl=TC.pr=TC.pj=0;TC.aim=false;TC.stick=null;const s=$('stick');s.classList.remove('on','run');s.firstElementChild.style.transform='';s.style.cssText='';for(const p of tLooks.values())clearTimeout(p.t);tLooks.clear();for(const b of document.querySelectorAll('#touch .on'))b.classList.remove('on');tMore(false);}
function tMore(v){TC.more=v;$('tmore').hidden=!v;$('tMore').setAttribute('aria-expanded',String(v));}
/** 按鍵大小、透明度與左右手配置 */
function applyTouch(){const r=document.documentElement.style;r.setProperty('--ts',cfg.touchSize);r.setProperty('--ta',cfg.touchAlpha);document.body.classList.toggle('lefty',cfg.touchLeft);}
/** 手機盡量用全螢幕橫向；瀏覽器不支援就維持原樣 */
function touchFull(){if(!touch.on||!cfg.touchFull||document.fullscreenElement)return;const e=document.documentElement;if(!e.requestFullscreen)return;e.requestFullscreen({navigationUI:'hide'}).then(()=>window.screen.orientation?.lock?.('landscape')?.catch(()=>{}),()=>{});}

/* 視角拖曳：每根手指各自記錄，兩指同時操作不會互相干擾 */
const tLooks=new Map();
function tLook(e,x,y){const s=cfg.touchSens*(1-.72*post.zoom)*mix(1,arm.fov,.9),k=.0052*s;yaw-=x*k;pitch=clamp(pitch-y*k*(cfg.invertY?-1:1),-1.54,1.54);hand.dx=(hand.dx||0)+x*1.6;hand.dy=(hand.dy||0)+y*1.6;}
function bindLook(el,down,up){
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button)return;e.preventDefault();audioInit();if(!playing())return;try{el.setPointerCapture(e.pointerId);}catch{}const p={x:e.clientX,y:e.clientY,m:0,t0:e.timeStamp,t:0,hold:false};tLooks.set(e.pointerId,p);down?.(p);});
 el.addEventListener('pointermove',e=>{const p=tLooks.get(e.pointerId);if(!p||!playing())return;const x=e.clientX-p.x,y=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;p.m+=Math.abs(x)+Math.abs(y);if(p.m>12&&!p.hold)clearTimeout(p.t);tLook(e,x,y);});
 const end=e=>{const p=tLooks.get(e.pointerId);if(!p)return;tLooks.delete(e.pointerId);clearTimeout(p.t);up?.(p,e.type==='pointerup',e.timeStamp-p.t0);};
 for(const n of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(n,end);
}
/** 點一下畫面：能互動就互動，指到生物就攻擊，否則放置手上的方塊 */
function tapWorld(){if(canUse()){interactTarget();return;}if(armHeld())return;if(aimMob){mouse.l=true;breakT=0;TC.pl=2;return;}if(aim){mouse.r=mouse.fresh=true;placeT=0;TC.pr=2;}}
bindLook($('look'),p=>{if(TC.more)tMore(false);if(photo||!cfg.touchTap||armHeld())return;/* 按住不動就開始挖掘，挖掘中仍可拖曳轉向 */p.t=setTimeout(()=>{if(tLooks.size&&playing()){p.hold=true;mouse.l=true;breakT=0;}},280);},
 (p,ok,ms)=>{/* 用事件本身的時間判斷：手機一時卡頓，計時器搶先觸發也不會把輕點誤判成長按 */if(p.hold)mouse.l=false;if(ok&&cfg.touchTap&&!photo&&p.m<=12&&ms<280)tapWorld();});
bindLook($('tDig'),()=>{TC.fd=frameNo;TC.pl=0;mouse.l=true;breakT=0;$('tDig').classList.add('on');},()=>{if(frameNo-TC.fd<2)TC.pl=2;else mouse.l=false;mineK=0;$('tDig').classList.remove('on');});

/* 搖桿 */
{const zone=$('stz'),st=$('stick'),kn=st.firstElementChild;
 const mv=e=>{const r=TC.stick;let x=(e.clientX-r.x)/r.R,y=(e.clientY-r.y)/r.R;const l=Math.hypot(x,y),k=l>1?1/l:1;touch.sprint=y<-.6&&l>1.15;x*=k;y*=k;const d=l<.14?0:1;touch.s=x*d;touch.f=-y*d;st.classList.toggle('run',touch.sprint);kn.style.transform=`translate(${x*r.R*.72}px,${y*r.R*.72}px)`;};
 zone.addEventListener('pointerdown',e=>{if(TC.stick||!playing())return;e.preventDefault();audioInit();try{zone.setPointerCapture(e.pointerId);}catch{}const b=st.getBoundingClientRect(),R=b.width/2;let x=b.left+R,y=b.top+R;
  if(cfg.touchFloat){x=clamp(e.clientX,R+6,innerWidth-R-6);y=clamp(e.clientY,R+6,innerHeight-R-6);st.style.cssText=`left:${x-R}px;top:${y-R}px;right:auto;bottom:auto`;}
  TC.stick={id:e.pointerId,x,y,R};st.classList.add('on');mv(e);});
 zone.addEventListener('pointermove',e=>{if(TC.stick?.id===e.pointerId)mv(e);});
 const end=e=>{if(TC.stick?.id!==e.pointerId)return;TC.stick=null;touch.f=touch.s=0;touch.sprint=false;st.classList.remove('on','run');st.style.cssText='';kn.style.transform='';};
 for(const n of ['pointerup','pointercancel','lostpointercapture'])zone.addEventListener(n,end);}

/* 按鍵 */
{const hold=(id,a,b)=>{const e=$(id);let pid=null;e.addEventListener('pointerdown',v=>{v.preventDefault();audioInit();if(!playing()||pid!==null)return;pid=v.pointerId;try{e.setPointerCapture(pid);}catch{}e.classList.add('on');a(v);});const end=v=>{if(v.pointerId!==pid)return;pid=null;e.classList.remove('on');b?.();};for(const n of ['pointerup','pointercancel','lostpointercapture'])e.addEventListener(n,end);};
 hold('tJump',v=>{TC.fj=frameNo;TC.pj=0;touch.jump=true;const t=v.timeStamp;/* 用觸控事件的時間，畫面卡頓時連點仍算數 */if(t-lastSpace<310&&gameMode==='creative'){toggleFly();lastSpace=0;}else lastSpace=t;},()=>{if(frameNo-TC.fj<2)TC.pj=2;else touch.jump=false;});
 /* 地面上點一下切換潛行；飛行與游泳時按住往下 */
 hold('tDown',()=>{if(player.fly||player.water)keys.ShiftRight=true;else keys[cfg.keys.sneak]=!keys[cfg.keys.sneak];},()=>{keys.ShiftRight=false;});
 /* 能開鏡的武器點一下切換瞄準，其他情況按住作用 */
 hold('tPlace',()=>{const w=armHeld();if(w?.z){TC.aim=!TC.aim;mouse.r=TC.aim;return;}TC.fp=frameNo;TC.pr=0;mouse.r=mouse.fresh=true;placeT=0;},()=>{if(armHeld()?.z)return;if(frameNo-TC.fp<2)TC.pr=2;else mouse.r=false;});
 hold('tUse',()=>interactTarget());hold('tReload',()=>startReload());
 /* 瀏覽器只替第一根手指產生 click；邊走邊點時要自己判斷，並擋掉之後的 click，免得點穿到剛開的畫面 */
 const tapEl=(e,f)=>{let pid=null;e.addEventListener('pointerdown',v=>{v.preventDefault();audioInit();pid=v.pointerId;e.classList.add('dn');});e.addEventListener('pointerup',v=>{if(v.pointerId!==pid)return;pid=null;e.classList.remove('dn');const r=e.getBoundingClientRect();if(v.clientX<r.left-12||v.clientX>r.right+12||v.clientY<r.top-12||v.clientY>r.bottom+12||!playing())return;sfx('click');f();});e.addEventListener('pointercancel',()=>{pid=null;e.classList.remove('dn');});},tap=(id,f)=>tapEl($(id),f);
 $('touch').addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
 tap('tMenu',()=>openScreen('pause'));tap('tBag',()=>openScreen('inventory'));tap('tMore',()=>tMore(!TC.more));tap('tShot',()=>savePhoto());tap('tExit',()=>togglePhoto());
 const act={map:()=>openScreen('map'),journal:()=>openScreen('journal'),view:()=>toggleView(),torch:()=>toggleTorch(),fly:()=>toggleFly(),drop:()=>dropHeld(),off:()=>swapOff(),photo:()=>togglePhoto(),inspect:()=>inspectArm(),focus:()=>torchCycle(),zoom:()=>{keys[cfg.keys.zoom]=!keys[cfg.keys.zoom];}};
 for(const b of $('tmore').children)tapEl(b,()=>{const k=b.dataset.k;if(!['view','torch','zoom','focus'].includes(k))tMore(false);act[k]();});}

/** 每幀更新：短按脈衝、依手上物品改變按鍵文字 */
const T_ACT={melee:['攻擊','格擋'],gun:['射擊',''],flame:['噴火',''],arc:['放電',''],bow:['拉弓',''],throw:['投擲',''],c4:['投擲','引爆'],mine:['埋設',''],use:['使用',''],hook:['發射','放開'],glide:['',''],light:['開關','']};
function stepTouch(){
 if(!touch.on)return;if(TC.pl&&!--TC.pl)mouse.l=false;if(TC.pr&&!--TC.pr)mouse.r=false;if(TC.pj&&!--TC.pj)touch.jump=false;
 const w=armHeld(),id=slots[selected],sv=gameMode==='survival';if(TC.aim&&(!w?.z||!playing())){TC.aim=false;mouse.r=false;}
 const L=w?T_ACT[w.t]??['攻擊','']:['挖掘',FOOD[id]&&sv&&player.food<19.5?'吃':'放置'],r=w?.z?'瞄準':w?.spin?'預轉':w?.fan?'三連':L[1],u=canUse(),d=player.fly?'下降':player.water?'下潛':'潛行',j=player.fly?'上升':player.water?'上浮':'跳',sn=!!keys[cfg.keys.sneak]&&!player.fly&&!player.water,k=[L[0],r,u,d,j,sn,TC.aim,!!w?.mag,sv,torchOn,!!keys[cfg.keys.zoom],player.fly,!!w,w?.t==='light'&&torchOn?torchFi():-1].join();
 if(k===TC.lab)return;TC.lab=k;const T=(e,t)=>{$(e).textContent=t;};T('tDig',L[0]);$('tDig').hidden=!L[0];T('tPlace',r);$('tPlace').hidden=!r;$('tPlace').classList.toggle('on',TC.aim);T('tDown',d);$('tDown').classList.toggle('on',sn);T('tJump',j);$('tUse').classList.toggle('dim',!u);
 for(const b of $('tmore').children){const q=b.dataset.k;b.hidden=q==='fly'?sv:q==='drop'||q==='off'?!sv:q==='inspect'?!w:q==='focus'?!(torchOn&&w?.t==='light'):false;if(q==='focus')b.textContent='聚光 '+TORCH_F[torchFi()][1];b.classList.toggle('on',q==='torch'?!!torchOn:q==='zoom'?!!keys[cfg.keys.zoom]:q==='fly'?player.fly:false);}
}
/* 有滑鼠的觸控筆電：最後用哪種裝置就顯示哪種介面 */
addEventListener('touchstart',()=>setTouch(true),{passive:true,capture:true});
addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')setTouch(false);},{capture:true});
/* iPhone 的放大手勢與長按選單會打斷操作 */
for(const n of ['gesturestart','dblclick'])document.addEventListener(n,e=>{if(touch.on&&e.target.closest?.('#touch,#hud'))e.preventDefault();},{passive:false});
$('touch').addEventListener('contextmenu',e=>e.preventDefault());
applyTouch();if(deviceInfo.touch())setTouch(true);

/** 安卓返回鍵：回傳 0 代表已在主選單、可以離開；1 代表遊戲自己處理了 */
window.nyankoBack=()=>{const d=$('dlg');if(d){d.querySelector('button:last-of-type')?.click();return 1;}if(popClose){popClose();return 1;}if(photo){togglePhoto();return 1;}if(TC.more){tMore(false);return 1;}
 if(!gameStarted&&(!screenName||screenName==='menu'))return 0;if(screenName==='dead')return 1;if(screenName)closeOverlay();else openScreen('pause');return 1;};

/** App 切到背景：存檔並暫停（和瀏覽器的隱藏事件重複執行也沒關係） */
window.nyankoPause=()=>{if(!gameStarted)return;landAll();saveWorld();if(playing())openScreen('pause');};

/** 手機 App 回報的安全區（瀏海、挖孔、圓角）；轉向或摺疊時更新 */
window.nyankoInsets=()=>{const a=window.NyankoApp?.insets?.();if(!a)return;const v=String(a).split(',').map(Number);if(v.length!==4||!v.every(Number.isFinite))return;['--al','--at','--ar','--ab'].forEach((k,i)=>document.documentElement.style.setProperty(k,clamp(v[i],0,120)+'px'));};
nyankoInsets();addEventListener('resize',nyankoInsets);
