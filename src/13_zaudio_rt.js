/* ───── 光追音效：用射線判斷聲音怎麼傳到耳朵 ─────
   遮擋：從耳朵到聲源走過的方塊越多，聲音越悶、越小；旁邊有縫隙時會繞射，不會完全聽不到。
   回音：從頭部往四周射出光線，量空間大小與牆面吸音程度，決定殘響的長短與多寡。 */
const RTA={on:false,open:1,size:20,ref:.3,wet:0,i:0,D:[],hit:new Float32Array(32).fill(-1),abs:new Float32Array(32),g:null,c:0,t:0};
{const G=Math.PI*(3-Math.sqrt(5));for(let i=0;i<32;i++){const y=1-(i+.5)/16,r=Math.sqrt(1-y*y);RTA.D.push([Math.cos(i*G)*r,y,Math.sin(i*G)*r]);}}
/** 各材質讓聲音變弱的程度（每格）與牆面反射率 */
const SND_STOP={rock:1,metal:1.1,soil:.9,sand:.9,wood:.55,glass:.45,snow:.5,grass:.22},SND_REF={rock:.93,metal:.95,glass:.9,wood:.72,soil:.5,sand:.45,snow:.18,grass:.2};
const sndSolid=t=>t&&t!==BLOCK.AIR&&!isLiquidId(t)&&(T_OPAQUE[t]||isFoliage(t)||isGlass(t));
const isLiquidId=t=>t===BLOCK.WATER||t===BLOCK.LAVA;
/** 逐格走訪；f(方塊,走過的長度,起點距離) 回傳 true 就停止 */
function sndRay(ox,oy,oz,dx,dy,dz,max,f){let x=Math.floor(ox),y=Math.floor(oy),z=Math.floor(oz),t=0;const sx=dx>0?1:-1,sy=dy>0?1:-1,sz=dz>0?1:-1,ix=Math.abs(1/(dx||1e-9)),iy=Math.abs(1/(dy||1e-9)),iz=Math.abs(1/(dz||1e-9));
 let tx=(dx>0?x+1-ox:ox-x)*ix,ty=(dy>0?y+1-oy:oy-y)*iy,tz=(dz>0?z+1-oz:oz-z)*iz;
 for(let i=0;i<160&&t<max;i++){const n=Math.min(tx,ty,tz,max),b=getWorldBlock(x,y,z);if(sndSolid(b)&&f(b,n-t,t))return t;t=n;if(n===tx){x+=sx;tx+=ix;}else if(n===ty){y+=sy;ty+=iy;}else{z+=sz;tz+=iz;}}return -1;}
/** 兩點之間的遮擋量：0 暢通，越大越悶 */
function sndBlock(ax,ay,az,bx,by,bz){const dx=bx-ax,dy=by-ay,dz=bz-az,l=Math.hypot(dx,dy,dz);if(l<.6)return 0;let s=0;sndRay(ax,ay,az,dx/l,dy/l,dz/l,l-.55,(b,n)=>{s+=(SND_STOP[sndClass(b)]??1)*Math.min(n,1.2);return s>6;});return s;}
/** 聲源的遮擋：直線被擋住時，改試往旁邊與上方偏移的路徑（繞射） */
function sndOcc(at){const c=camera.position,ax=c.x/B,ay=c.y/B,az=c.z/B,bx=at.x/B,by=at.y/B+.3,bz=at.z/B,d=sndBlock(ax,ay,az,bx,by,bz);if(d<.15)return 0;let m=d;const l=Math.hypot(bx-ax,bz-az)||1,px=-(bz-az)/l*1.8,pz=(bx-ax)/l*1.8;
 for(const [x,y,z] of [[px,0,pz],[-px,0,-pz],[0,2.2,0]]){const mx=(ax+bx)/2+x,my=(ay+by)/2+y,mz=(az+bz)/2+z,q=sndBlock(ax,ay,az,mx,my,mz)+sndBlock(mx,my,mz,bx,by,bz)+.7;if(q<m)m=q;}return m;}
/** 殘響：從音效匯流排分出一份，經過小房間與大山洞兩種脈衝再混回來（介面音效不會有回音） */
function rtaGraph(){if(RTA.ctx===AC)return RTA.g;RTA.ctx=AC;const G=v=>{const g=AC.createGain();g.gain.value=v;return g;},s=G(1),dl=AC.createDelay(.2),A=AC.createConvolver(),Z=AC.createConvolver(),a=G(0),z=G(0);for(const [c,k] of [[A,'room'],[Z,'cave']])Bank.then('r:'+k+':'+AC.sampleRate,b=>{c.buffer=b;});Sound.wlp.connect(s);s.connect(dl);dl.connect(A);dl.connect(Z);A.connect(a);Z.connect(z);a.connect(Sound.sfx);z.connect(Sound.sfx);return RTA.g={dl,a,z};}
/** 每一幀追幾條光線，約四分之一秒更新一輪；網頁版與關閉時不作用 */
function rtaStep(dt){const on=!WEB_ED&&cfg.rtAudio&&gameStarted&&!!AC;if(!on){if(RTA.on&&RTA.g&&AC){const t=AC.currentTime;RTA.g.a.gain.setTargetAtTime(0,t,.1);RTA.g.z.gain.setTargetAtTime(0,t,.1);}RTA.on=false;RTA.open=1;return;}RTA.on=true;
 const c=camera.position,ox=c.x/B,oy=c.y/B,oz=c.z/B;for(let k=0;k<2;k++){const i=RTA.i=(RTA.i+11)%32,[x,y,z]=RTA.D[i];let m='rock';const h=sndRay(ox,oy,oz,x,y,z,42,b=>{if(isFoliage(b))return false;m=sndClass(b);return true;});RTA.hit[i]=h;RTA.abs[i]=h<0?0:SND_REF[m]??.5;}
 if((RTA.t-=dt)>0)return;RTA.t=.2;let o=0,s=0,r=0,n=0;for(let i=0;i<32;i++){if(RTA.hit[i]<0)o++;else{s+=RTA.hit[i];r+=RTA.abs[i];n++;}}RTA.open=o/32;RTA.size=n?s/n:40;RTA.ref=n?r/n:0;
 /* 開闊處只剩地面反射，幾乎沒有殘響；完全封閉的岩洞最多 */const enc=Math.pow(Math.max(0,1-RTA.open*1.7),1.4),w=RTA.wet=enc*Math.max(0,RTA.ref-.15)*1.15,big=clamp01((RTA.size-2.2)/9),g=rtaGraph(),t=AC.currentTime;g.a.gain.setTargetAtTime(w*(1-big)*1.7,t,.25);g.z.gain.setTargetAtTime(w*(.25+big*2.1),t,.3);g.dl.delayTime.setTargetAtTime(clamp(RTA.size*2/343,.004,.12),t,.3);}
/** 遮擋量：同一處短時間內共用結果；一幀最多追 3 個聲源，次要音效超過時沿用附近的結果 */
const occC=[];let occF=-1,occN=0;
function rtaOcc(at,pri=2){const t=performance.now();let b=null,bd=1e9;for(let i=occC.length-1;i>=0;i--){const q=occC[i];if(t-q[4]>400){occC.splice(i,1);continue;}const d=Math.abs(q[0]-at.x)+Math.abs(q[1]-at.y)+Math.abs(q[2]-at.z);if(d<bd){bd=d;b=q;}}if(b&&bd<B)return b[3];if(occF!==frameNo){occF=frameNo;occN=0;}if(occN>=(pri>3?5:3))return b&&bd<B*6?b[3]:0;occN++;const o=sndOcc(at);occC.push([at.x,at.y,at.z,o,t]);return o;}
