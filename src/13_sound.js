/* ───── SoundManager：匯流排、限制器、同時發聲上限與優先順序、節流、介面音效 ─────
   音效 fx → 水下濾波 ─┐
   山洞／室內回音 ─────┼→ sfx（SFX 滑桿）─┐
   介面 ui ───────────┘                 │
   環境音 env（爆炸時稍微壓低）───────────┼→ master（總音量／靜音／分頁隱藏）→ 去超低頻 → 限制器 → 柔性封頂 → 喇叭
   音樂 mus（BGM 滑桿，爆炸時壓低）──────┘ */
const Sound={n:0,max:44,voices:[],sfx:null,fx:null,wlp:null,ui:null,env:null,duckG:null,lim:null,last:new Map(),uiT:-1,uiP:0,hold:0,lv:-1,wet:null,foot:1,
 /** 建立匯流排；離線算圖測試也走這裡 */
 graph(){const g=v=>{const q=AC.createGain();q.gain.value=v;return q;},hp=AC.createBiquadFilter(),L=this.lim=AC.createDynamicsCompressor();hp.type='highpass';hp.frequency.value=24;hp.Q.value=.5;L.threshold.value=-9;L.knee.value=6;L.ratio.value=14;L.attack.value=.002;L.release.value=.18;
  const c=g(.64/4),W=AC.createWaveShaper(),N=4097,C=new Float32Array(N);/* 封頂：−4 dB 以下完全不變，以上平滑收斂到 −1 dB，瞬間衝擊也不會破音 */for(let i=0;i<N;i++){const x=(i/(N-1)*2-1)*4,a=Math.abs(x),k=.63,m=.885;C[i]=Math.sign(x)*(a<k?a:k+(m-k)*Math.tanh((a-k)/(m-k)));}W.curve=C;
  L.connect(c);/* 抵銷壓縮器內建的自動增益，平常音量不變 */c.connect(W);W.connect(AC.destination);master=g(0);master.connect(hp);hp.connect(L);
  this.sfx=g(cfg.sfxVol);this.sfx.connect(master);this.ui=g(1);this.ui.connect(this.sfx);this.fx=g(1);const w=this.wlp=AC.createBiquadFilter();w.type='lowpass';w.frequency.value=20000;w.Q.value=.4;this.fx.connect(w);w.connect(this.sfx);this.duckG=g(1);this.duckG.connect(master);this.env=g(1);this.env.connect(this.duckG);
  this.n=0;this.voices.length=0;this.last.clear();this.uiT=-1;this.lv=-1;this.sv=cfg.sfxVol;this.wet=null;},
 /** 首次互動時解鎖。瀏覽器規定一定要在使用者操作的事件裡呼叫 */
 unlock(){if(AC&&AC.state==='running'){return;}if(document.hidden)return;audioInit();if(AC&&AC.state!=='running')AC.resume().catch(()=>{});},
 /** 音量變化一律平滑，不會有爆音 */
 volume(){if(!AC)return;const v=cfg.mute||document.hidden?0:cfg.volume,t=AC.currentTime;if(v!==this.lv){this.lv=v;master.gain.setTargetAtTime(v,t,document.hidden?.04:.08);}if(cfg.sfxVol!==this.sv){this.sv=cfg.sfxVol;this.sfx.gain.setTargetAtTime(cfg.sfxVol,t,.03);}},
 /** 頭在水裡：外面的聲音變悶 */
 under(on){if(on===this.wet)return;this.wet=on;this.wlp.frequency.setTargetAtTime(on?760:20000,AC.currentTime,.06);},
 /** 大爆炸時把音樂與環境音壓低一下再慢慢回來 */
 duck(a,hold=.25){const p=this.duckG.gain,t=AC.currentTime;if(a<.05)return;p.cancelScheduledValues(t);p.setTargetAtTime(1-Math.min(.6,a),t,.025);p.setTargetAtTime(1,t+hold,.55);},
 /** 分頁隱藏：淡出後暫停整個音訊系統；回來再接續，不會殘留雨聲或疊音 */
 visible(){if(!AC)return;clearTimeout(this.hold);if(document.hidden){this.volume();this.hold=setTimeout(()=>{if(document.hidden)AC.suspend().catch(()=>{});},260);}else AC.resume().then(()=>this.volume()).catch(()=>{});},
 /** 同名音效節流；滿載時先捨棄腳步、彈著這類次要聲音 */
 ok(k){if(!AC||cfg.mute||cfg.volume<=0||cfg.sfxVol<=0)return false;const t=AC.currentTime,low=/^(step|dig|imp_|shell|ricochet|splash|flyby)/.test(k);if(low&&this.n>=this.max*.6)return false;const g=low?.035:.018,l=this.last.get(k);if(l!==undefined&&t-l<g&&t>=l)return false;this.last.set(k,t);return true;},
 /** 讓出一個發聲位置：先停重要性最低、已經播最久的 */
 steal(pri,key){const t=AC.currentTime,V=this.voices;let b=null,bs=1e9;for(const v of V){if(v.x||key&&v.key!==key||v.pri>pri)continue;const s=v.pri*100-(t-v.t)/v.d*60;if(s<bs){bs=s;b=v;}}if(!b)return false;b.x=1;b.g.gain.cancelScheduledValues(t);b.g.gain.setTargetAtTime(0,t,.008);b.s.stop(t+.05);this.n--;return true;},
 /** 播放一段取樣。v 音量、at 位置（世界座標）、rate 速度、pri 重要性 0～5、pan 左右 −1～1、lp 低通、bus 輸出、delay 延後秒數、cap 同名上限 */
 hit(name,v=1,{at=null,rate=1,pri=2,pan=0,lp=0,bus=this.fx,delay=0,cap=8,occ=true}={}){const b=Bank.pick(name);if(!b||v<.003)return null;let same=0;for(const q of this.voices)if(!q.x&&q.key===name)same++;if(same>=cap&&!this.steal(5,name))return null;if(this.n>=this.max&&!this.steal(pri))return null;
  const t=AC.currentTime,s=AC.createBufferSource(),g=AC.createGain(),N=[s,g];s.buffer=b;s.playbackRate.value=rate*(.96+Math.random()*.08);let f=lp||20000;
  if(at){const c=camera,dx=at.x-c.position.x,dy=at.y-c.position.y,dz=at.z-c.position.z,l=Math.hypot(dx,dy,dz),e=c.matrixWorld.elements;/* 距離越遠，空氣把高頻吸收得越多 */f=Math.min(f,20000*Math.exp(-l/B/85));if(l>2)pan=clamp((dx*e[0]+dy*e[1]+dz*e[2])/l,-1,1)*.72*Math.min(1,l/B/2);
   if(occ&&RTA.on){const o=rtaOcc(at,pri);if(o>0){f=Math.min(f,Math.max(190,9000*Math.exp(-o*1.35)));v*=Math.max(.10,Math.exp(-o*.36));}}}
  g.gain.value=v;s.connect(g);let o=g;if(f<15000){const q=AC.createBiquadFilter();q.type='lowpass';q.Q.value=.4;q.frequency.value=f;o.connect(q);o=q;N.push(q);}if(Math.abs(pan)>.02){const p=AC.createStereoPanner();p.pan.value=pan;o.connect(p);o=p;N.push(p);}o.connect(bus);
  const V={s,g,key:name,pri,t:t+delay,d:b.duration/rate,x:0};this.voices.push(V);this.n++;s.onended=()=>{for(const q of N)q.disconnect();const i=this.voices.indexOf(V);if(i>=0)this.voices.splice(i,1);if(!V.x)this.n--;};s.start(delay?t+delay:0);return V;},
 play(k,v=0){if(!this.ok('ui_'+k))return;const t=AC.currentTime,P=UISFX[k];
  /* 同一次操作只發一種聲音：優先度高的蓋過低的 */if(t-this.uiT<.07&&P<=this.uiP)return;this.uiT=t;this.uiP=P;this.hit('ui_'+k,1,{bus:this.ui,pri:4,cap:3,rate:k==='tick'?.8+v*.7:1});}};
/* 介面音效的優先度 */
const UISFX={hover:0,tick:1,click:2,on:3,off:3,back:4,equip:4,confirm:5,error:6};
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
