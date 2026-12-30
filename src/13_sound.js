/* ───── SoundManager：匯流排、限制器、同時發聲上限、節流、介面音效 ─────
   音效 fx ─┐
   介面 ui ─┴→ sfx（SFX 滑桿）─┐
   環境音 ───────────────────┼→ master（總音量／靜音／分頁隱藏）→ 限制器 → 喇叭
   音樂 bus（BGM 滑桿）───────┘ */
const Sound={n:0,max:64,sfx:null,ui:null,lim:null,out:null,last:new Map(),uiT:-1,uiP:0,hold:0,lv:-1,
 /** 建立匯流排；離線算圖測試也走這裡 */
 graph(){const g=v=>{const q=AC.createGain();q.gain.value=v;return q;};const L=this.lim=AC.createDynamicsCompressor();L.threshold.value=-9;L.knee.value=6;L.ratio.value=14;L.attack.value=.002;L.release.value=.18;{const c=g(.64);/* 抵銷壓縮器內建的自動增益，平常音量不變 */L.connect(c);c.connect(AC.destination);}master=g(0);master.connect(L);this.sfx=g(cfg.sfxVol);this.sfx.connect(master);this.ui=g(1);this.ui.connect(this.sfx);this.out=this.sfx;this.n=0;this.last.clear();this.uiT=-1;this.lv=-1;},
 /** 首次互動時解鎖。瀏覽器規定一定要在使用者操作的事件裡呼叫 */
 unlock(){if(AC&&AC.state==='running'){return;}if(document.hidden)return;audioInit();if(AC&&AC.state!=='running')AC.resume().catch(()=>{});},
 /** 音量變化一律平滑，不會有爆音 */
 volume(){if(!AC)return;const v=cfg.mute||document.hidden?0:cfg.volume,t=AC.currentTime;if(v!==this.lv){this.lv=v;master.gain.setTargetAtTime(v,t,document.hidden?.04:.08);}if(cfg.sfxVol!==this.sv){this.sv=cfg.sfxVol;this.sfx.gain.setTargetAtTime(cfg.sfxVol,t,.03);}},
 /** 分頁隱藏：淡出後暫停整個音訊系統；回來再接續，不會殘留雨聲或疊音 */
 visible(){if(!AC)return;clearTimeout(this.hold);if(document.hidden){this.volume();this.hold=setTimeout(()=>{if(document.hidden)AC.suspend().catch(()=>{});},260);}else AC.resume().then(()=>this.volume()).catch(()=>{});},
 /** 同名音效節流；滿載時先捨棄腳步、彈著這類次要聲音 */
 ok(k){if(!AC||cfg.mute||cfg.volume<=0||cfg.sfxVol<=0)return false;const t=AC.currentTime,low=/^(step|dig|imp_|shell|ricochet|splash)/.test(k);if(this.n>=(low?this.max*.55:this.max))return false;const g=low?.035:.018,l=this.last.get(k);if(l!==undefined&&t-l<g&&t>=l)return false;this.last.set(k,t);return true;},
 play(k,v=0){if(!this.ok('ui_'+k))return;const t=AC.currentTime,o=this.out;this.out=this.ui;const P=UISFX[k];
  /* 同一次操作只發一種聲音：優先度高的蓋過低的 */if(t-this.uiT<.07&&P[0]<=this.uiP){this.out=o;return;}this.uiT=t;this.uiP=P[0];P[1](t,v);this.out=o;}};
/* 介面音效：[優先度, 合成方式] */
const UISFX={
 hover:[0,t=>tone(t,2500,2850,.013,.03)],
 tick:[1,(t,v)=>tone(t,1150+v*900,1100+v*900,.017,.02,'triangle')],
 click:[2,t=>{tone(t,880,600,.06,.05,'triangle');nz(t,3400,1.6,.05,.02);}],
 on:[3,t=>{tone(t,620,640,.05,.05,'triangle');tone(t+.045,930,950,.05,.07,'triangle');}],
 off:[3,t=>{tone(t,820,800,.05,.05,'triangle');tone(t+.045,560,540,.05,.07,'triangle');}],
 back:[4,t=>tone(t,560,330,.075,.13)],
 equip:[4,t=>{nz(t,2600,3,.10,.03);tone(t,260,420,.035,.04,'square');nz(t+.055,1500,3.2,.13,.045);}],
 confirm:[5,t=>{tone(t,659,660,.075,.14,'triangle');tone(t+.075,988,989,.08,.26,'triangle');tone(t+.075,1319,1320,.025,.22);}],
 error:[6,t=>{tone(t,165,120,.10,.12,'triangle');tone(t,110,92,.10,.13);nz(t,240,1,.06,.06,'lowpass');}]};
const uiSnd=(k,v)=>Sound.play(k,v);
/* 全介面共用：事件委派，之後新增的按鈕也會自動有聲音 */
{const SEL='button,[role=option]',off=b=>b.disabled||b.getAttribute('aria-disabled')==='true',D=(n,f,o=true)=>document.addEventListener(n,f,o);let hov=null,hT=0,kb=false,sl=0;
 for(const n of ['pointerdown','mousedown','touchend','click','keydown'])D(n,()=>Sound.unlock(),{capture:true,passive:true});
 const hover=b=>{const t=performance.now();if(b===hov)return;hov=b;if(!b||off(b)||t-hT<55)return;hT=t;uiSnd('hover');};
 D('pointerover',e=>{if(e.pointerType==='touch'||document.pointerLockElement)return;hover(e.target.closest?.(SEL)??null);});
 D('keydown',e=>{kb=e.key==='Tab'||e.key.startsWith('Arrow');});D('focusin',e=>{if(kb)hover(e.target.closest?.(SEL)??null);});
 D('click',e=>{const b=e.target.closest?.(SEL);if(!b)return;if(off(b)){uiSnd('error');return;}if(b.getAttribute('role')==='switch')return;const s=b.dataset.snd;uiSnd(s||(b.classList.contains('main')?'confirm':/^(返回|取消)/.test(b.textContent)?'back':'click'));});
 D('input',e=>{const r=e.target;if(r.type!=='range')return;const t=performance.now();if(t-sl<38)return;sl=t;uiSnd('tick',(r.value-r.min)/(r.max-r.min||1));});
 D('visibilitychange',()=>Sound.visible());}
