/* ───── 設定：預設組、偵測與儲存 ───── */
const CFG_KEY='blockwild-settings-v1';
const PRESETS={
 low:{rtCaustic:false,rtSss:false,rtVol:false,rtGlass:false,farLod:'low',scale:.67,upscaler:'fsr',aa:'fxaa',ao:'ssao',gi:'lpv',refl:'sky',reflRes:.5,shadow:'csm',shadowRes:1024,contact:false,fog:'height',clouds:'2d',sss:false,localShadow:false,tile:1024,pom:0,viewDistance:160,grass:40,grassDensity:.4,particles:.4,planar:false,waterRt:false,dof:false,motionBlur:0,flare:false,godrays:false,bloom:.5,giLayers:2,giRays:2,lights:8,ptRays:1,ptBounces:3,swe:true,fluid:0,leaf3d:false,dpr:1},
 medium:{rtCaustic:false,rtSss:false,rtVol:false,rtGlass:false,farLod:'medium',scale:.667,upscaler:'fsr3',aa:'taa',ao:'hbaop',gi:'probe',refl:'ssr',reflRes:.75,shadow:'csm',shadowRes:1536,contact:true,fog:'froxel',clouds:'2d',sss:false,localShadow:false,tile:1024,pom:8,viewDistance:192,grass:70,grassDensity:.7,particles:.7,planar:false,waterRt:false,dof:false,motionBlur:0,flare:true,godrays:false,bloom:.7,giLayers:4,giRays:3,lights:14,ptRays:1,ptBounces:3,swe:true,fluid:300,leaf3d:true,dpr:1.25},
 high:{rtCaustic:true,rtSss:true,rtVol:false,rtGlass:true,farLod:'high',scale:.667,upscaler:'fsr3',aa:'taa',ao:'gtao',gi:'ssgi',refl:'rtr',reflRes:1,shadow:'pcss',shadowRes:2048,contact:true,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:16,viewDistance:224,grass:100,grassDensity:1,particles:1,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.8,giLayers:4,giRays:4,lights:20,ptRays:1,ptBounces:4,swe:true,fluid:600,leaf3d:true,dpr:1.5},
 ultra:{rtCaustic:true,rtSss:true,rtVol:true,rtGlass:true,farLod:'ultra',scale:.667,upscaler:'fsr3',aa:'taa',ao:'gtao',gi:'rtgi',refl:'rtr',reflRes:1,shadow:'rt',shadowRes:2048,contact:true,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:24,viewDistance:256,grass:130,grassDensity:1,particles:1.3,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.85,giLayers:8,giRays:4,lights:24,ptRays:1,ptBounces:4,swe:true,fluid:900,leaf3d:true,dpr:2},
 path:{rtCaustic:true,rtSss:true,rtVol:true,rtGlass:true,farLod:'ultra',scale:.667,upscaler:'fsr3',aa:'taa',ao:'off',gi:'pt',refl:'rtr',reflRes:1,shadow:'rt',shadowRes:2048,contact:false,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:32,viewDistance:288,grass:150,grassDensity:1,particles:1.3,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.9,giLayers:8,giRays:6,lights:32,ptRays:2,ptBounces:6,swe:true,fluid:900,leaf3d:true,dpr:1.5}};
/* ───── 網頁版：沒有光線追蹤與 DLSS，升頻只有 FSR ───── */
const WEB_ED=/*__WEB__*/false,noRt=c=>{if(!WEB_ED)return c;const M={gi:{rtgi:'ssgi',pt:'ssgi'},refl:{rtr:'ssr'},shadow:{rt:'pcss'},ao:{rtao:'gtao'}};for(const k in M)c[k]=M[k][c[k]]??c[k];for(const k of ['waterRt','rtCaustic','rtSss','rtVol','rtGlass','rtAudio'])c[k]=false;if(c.upscaler!=='fsr')c.upscaler='fsr3';if(c.preset==='path')c.preset='ultra';if('rtHelper' in c)c.rtHelper='off';return c;};
if(WEB_ED){delete PRESETS.path;for(const p of Object.values(PRESETS))noRt(p);PRESETS.ultra.planar=true;}
const cfgDefaults={bv:3,farLand:true,autoQ:false,rtHelper:'auto',fpsCap:0,vsync:true,assetCache:true,lowLat:'on',preset:'high',...PRESETS.high,sdsm:true,probe:false,dynRes:true,frameGen:'auto',dlssFg:'auto',dlssAi:'auto',reflex:'on',lateWarp:true,sched:true,targetFps:60,aoStrength:1,shadowSoft:1,exposure:1,tonemap:'agx',lut:'natural',saturation:1,contrast:1,temperature:0,vignette:.35,grain:.2,ca:.25,sharpen:.35,fogDensity:1,texStyle:'pbr',normalK:1.5,pomDepth:.1,
 mirror:1,glassRefl:1,puddleRefl:1,puddleWave:1,stain:1,puddleFlow:1,giPower:1,giBleed:.9,tyndall:1,volShadow:true,torchPower:1,torchFocus:.45,wet:1,puddle:1,snowCover:true,rainbow:true,lightning:true,boltDamage:true,windForce:true,rainAmt:1,footprints:true,blockBlend:1,blockAnim:true,blastGlow:1,debris:1,debrisTime:1,chipSize:1,impact:1,decals:400,ricochet:true,shockwave:true,scorch:true,collapse:true,fireSpread:true,terrainDamage:true,ragdoll:true,armSway:1,armSmooth:1,recoil:1,body:true,
 difficulty:2,keepInv:false,touchSens:1,touchTap:true,touchFloat:true,touchSize:1,touchAlpha:.85,touchLeft:false,touchFull:true,sensitivity:1,fov:74,invertY:false,bob:.6,sprintFov:true,flyBank:.7,autoJump:false,shake:true,shakeAmt:1,muzzle:1,perf:false,hudScale:1,showFps:false,showCoords:true,reducedMotion:false,volume:.7,music:.6,rtAudio:true,ambience:.7,sfxVol:.9,mute:false,dayLength:20,
 keys:{forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sprint:'ShiftLeft',sneak:'KeyX',interact:'KeyF',inventory:'KeyE',map:'KeyM',journal:'KeyJ',drop:'KeyQ',zoom:'KeyZ',photo:'F2',reload:'KeyR',view:'KeyT',torch:'KeyL',inspect:'KeyG',offhand:'KeyH',frameGen:'F8'}};
/* ───── 自動畫質：由顯示卡名稱、解析度與記憶體推估等級，再用短暫實測修正 ─────
   分數是概略的相對效能（RTX 5060＝100），只用來決定起點；最後以 autoTune() 的實測為準。 */
const NV={20:{50:38,60:62,70:75,80:90},30:{50:48,60:68,70:98,80:125,90:140},40:{50:62,60:85,70:135,80:190,90:240},50:{50:72,60:100,70:150,80:205,90:290}},NVMEM={50:4,60:8,70:8,80:10,90:24};
/** 手機 SoC 的顯示卡：依型號粗估，只決定起點，之後由實測往上或往下調 */
function socScore(n){let m;
 if(m=/Adreno\D*(\d{3})/i.exec(n)){const v=+m[1];return v>=830?22:v>=800?16:v>=750?18:v>=740?16:v>=730?13:v>=710?9:v>=650&&v<=695?8:v>=600?5:3;}
 if(/Immortalis/i.test(n))return +(/G(\d{3})/.exec(n)?.[1]??0)>=900?20:16;/* 有些驅動寫成 Mali-G715-Immortalis */
 if(m=/Mali-G(\d+)/i.exec(n)){const v=+m[1];return v>=700?11:v>=76&&v<=78?8:v>=71&&v<100?6:4;}
 if(m=/Xclipse\s*(\d+)/i.exec(n))return +m[1]>=900?17:7;
 return /Maleoon/i.test(n)?9:/PowerVR.*(DXT|BXM|CXT)/i.test(n)?6:4;}
/** 回傳 {s 分數, mem 顯示記憶體 GB（保守推估）, kind: dgpu／igpu／mobile／soft／unknown} */
function gpuClass(n){let m;const lap=/laptop|mobile|max-q/i.test(n)?.75:1,ti=/\d\s?Ti\b/i.test(n)?1.15:1,su=/super/i.test(n)?1.08:1,R=(s,mem,kind='dgpu')=>({s:Math.round(s),mem,kind});
 if(/swiftshader|llvmpipe|softpipe|software|basic render/i.test(n))return R(0,0,'soft');
 if(m=/RTX\s*([2-9])0([5-9])0/i.exec(n)){const g=m[1]*10,c=m[2]*10,q=NV[Math.min(g,50)]??NV[20];return R((q[c]??q[80]??60)*(g>50?1.3:1)*ti*su*lap,g>=40&&c>=70?(c===70?12:16)+(c===90?8:0):g>=40?8:NVMEM[c]);}
 if(/RTX\s*(PRO|A\d|\d{4}\s*Ada)|Quadro RTX/i.test(n))return R(90,8);
 if(m=/GTX\s*(9|10|16)([5-8])0/i.exec(n)){const g=+m[1],c=+m[2];return R((g===16?{5:30,6:45}:g===10?{5:22,6:42,7:55,8:70}:{5:16,6:22,7:34,8:42})[c]*ti*su*lap||30,g===9||c===5?4:c===6?6:8);}
 if(/GeForce\s*(MX|GT\s)/i.test(n))return R(11,2);
 if(m=/RX\s*(\d)(\d)(\d)\d\s*(XTX?|GRE|S|M)?/i.exec(n)){const g=+m[1],c=+m[2],x=/XT/i.test(m[4]??'')?1.1:/^[SM]$/i.test(m[4]??'')?.8:1,q={9:{0:c&&m[3]==='6'?98:150},7:{6:80,7:115,8:135,9:180},6:{4:25,5:30,6:65,7:88,8:120,9:135},5:{3:30,5:38,6:58,7:68}}[g];return R((q?.[c]??70)*x*lap,g===9?m[3]==='6'?8:16:c>=8?16:c===7?g>5?12:8:c===6?g===5?6:8:4);}
 if(/RX\s*(Vega|5[5-9]0|4[78]0)/i.test(n))return R(/vega\s*(56|64)/i.test(n)?50:30,/Vega/i.test(n)?8:4);
 if(/Arc.*\b[AB]\d{3}M?\b/i.test(n)&&(m=/\b([AB])(\d)(\d)\d(M?)\b/i.exec(n))){const b=/B/i.test(m[1]);return R((b?80:+m[2]>=7?68:+m[2]>=5?58:25)*(m[4]?.7:1),b?10:+m[2]>=5?8:4);}
 if(m=/Radeon\D*(\d{3})M/i.exec(n))return R({890:25,880:22,860:18,780:20,760:16,740:10,680:16,660:11}[m[1]]??10,2,'igpu');
 if(/Radeon/i.test(n))return R(8,2,'igpu');if(/Arc|140[VT]|130[VT]/i.test(n))return R(20,2,'igpu');if(/Iris/i.test(n))return R(9,2,'igpu');if(/Intel|UHD|HD Graphics/i.test(n))return R(4,1,'igpu');
 if(m=/Apple M(\d+)\s*(Pro|Max|Ultra)?/i.exec(n))return R((21+7*Math.min(8,+m[1]))*({pro:1.9,max:3.4,ultra:6}[m[2]?.toLowerCase()]??1),m[2]?12:5,'igpu');
 if(/Adreno|Mali|Immortalis|PowerVR|Xclipse|Maleoon/i.test(n))return R(socScore(n),1,'mobile');
 if(/Apple/i.test(n))return deviceInfo.touch()?R(14,2,'mobile'):R(30,4,'igpu');
 return deviceInfo.touch()?R(6,1,'mobile'):R(30,4,'unknown');}
const deviceInfo={touch:()=>navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse)').matches,/* 用 window.screen：頁面內有同名元素時，screen 會指到別的東西 */px:()=>{const s=window.screen,r=devicePixelRatio||1,W=Math.round((s&&+s.width||innerWidth)*r),H=Math.round((s&&+s.height||innerHeight)*r);return W>0&&H>0?[W,H]:[1920,1080];},mem:()=>navigator.deviceMemory||0,cores:()=>navigator.hardwareConcurrency||4};
/** 由裝置資料推薦設定：{lv 等級, over 與預設組不同的項目} */
function autoPlan(g,W,H,mem,cores,dpr=1){
 const lim=l=>Math.min(1,PRESETS[l].dpr/dpr)**2,big=W*H/2073600,sc=big>3?.5:big>1.6?.58:.667;let lv='low';
 for(const [l,need] of [['medium',22],['high',52],['ultra',135]]){const px=Math.max(.5,big*lim(l)*(sc/.667)**2);if(g.s/Math.pow(px,.8)>=need&&(l!=='ultra'||g.mem>=10)&&g.kind!=='mobile')lv=l;else break;}
 const o={scale:sc,tile:g.mem>=7&&g.s>=60?1024:g.mem>=4&&g.s>=22?512:256};
 if(lv==='low')o.scale=g.s<12?.5:.58;if(g.s<7)Object.assign(o,{viewDistance:96,grass:0,particles:.3,shadow:g.s<3?'off':'csm',lights:4});if(g.kind==='mobile'){/* 高更新率手機跑到 120 只會更快發熱降頻 */o.fpsCap=60;if(lv==='low')o.shadowRes=768;if(g.s>=12)o.scale=g.s>=16?.75:.667;}
 const cap=mem&&mem<=4||cores<=2?128:cores<=4?192:999,v=o.viewDistance??PRESETS[lv].viewDistance;if(v>cap)o.viewDistance=cap;return{lv,over:o};}
const AUTO_KEY='blockwild-auto-v1';
const autoRec=(()=>{try{const r=JSON.parse(localStorage.getItem(AUTO_KEY));if(r&&typeof r==='object')return r;}catch{}return{};})();
const saveAuto=()=>{try{localStorage.setItem(AUTO_KEY,JSON.stringify(autoRec));}catch{}};
let gpuName='';
/** 偵測這台裝置；key 用來判斷是否換了顯示卡或螢幕 */
function detectDevice(){const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');gpuName=String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER));const c=gpuClass(gpuName),[W,H]=deviceInfo.px();return{...c,W,H,plan:autoPlan(c,W,H,deviceInfo.mem(),deviceInfo.cores(),devicePixelRatio),key:gpuName+'|'+W+'x'+H};}
/** 套用推薦設定；曾經中斷過的等級以上不再使用 */
function applyPlan(c,plan){let l=plan.lv;const cap=['low','medium','high','ultra','path'].indexOf(autoRec.cap);if(cap>=0)l=['low','medium','high','ultra','path'][Math.min(cap,['low','medium','high','ultra','path'].indexOf(l))];Object.assign(c,PRESETS[l],plan.over,{preset:l,dynRes:true,autoQ:true});}
const detectPreset=()=>device.plan.lv,device=detectDevice();
/** 手機顯示卡（圖塊式繪圖）：固定成本另外處理，見各處 LITE */
const LITE=device.kind==='mobile';
const cfg=(()=>{const c=JSON.parse(JSON.stringify(cfgDefaults));let s=null;try{s=JSON.parse(localStorage.getItem(CFG_KEY));}catch{}
 if(typeof s?.dlssFg==='number')s.dlssFg=String(s.dlssFg);const p=detectPreset();if(!s||typeof s!=='object'){applyPlan(c,device.plan);if(deviceInfo.touch())c.autoJump=true;if(LITE){autoRec.pv=2;saveAuto();}return c;}
 for(const k of Object.keys(c)){if(k==='keys'){for(const a of Object.keys(c.keys))if(typeof s.keys?.[a]==='string')c.keys[a]=s.keys[a];}else if(typeof s[k]===typeof c[k]&&(typeof c[k]!=='number'||Number.isFinite(s[k])))c[k]=s[k];}/* 舊版自動選的極致會讓部分顯示卡中斷，升級時先回到偵測值 */if(!(s.bv>=2)&&(c.preset==='ultra'||c.preset==='path')){Object.assign(c,PRESETS[p],{preset:p,dynRes:true});}if(!(s.bv>=3)){/* 第 4 版：關掉會糊掉動態物件的效果，改用新的升頻倍率 */c.motionBlur=0;c.dof=false;if(PRESETS[c.preset])Object.assign(c,PRESETS[c.preset]);}if(![0,30,60,90,120,144,165,200].includes(c.fpsCap))c.fpsCap=0;noRt(c);c.bv=3;/* 自動模式：換了顯示卡或螢幕就重新推薦 */if(c.autoQ&&autoRec.key!==device.key){applyPlan(c,device.plan);delete autoRec.ms;}/* 手機的推薦值與測試方式改過：自動模式重新推薦並重測一次。舊版會把切到背景誤判成當機，留下的上限也一起清掉 */else if(c.autoQ&&LITE&&autoRec.pv!==2){delete autoRec.cap;delete autoRec.ms;applyPlan(c,device.plan);}if(LITE){autoRec.pv=2;saveAuto();}return c;})();
function saveCfg(){try{localStorage.setItem(CFG_KEY,JSON.stringify(cfg));}catch{}}
/* ───── 啟動保護：記錄進行到哪一步；上次若中斷，自動降一級畫質再開 ───── */
const BOOT_KEY='blockwild-boot',LEVELS=['low','medium','high','ultra','path'].filter(l=>PRESETS[l]),LEVEL_ZH={low:'低',medium:'中',high:'高',ultra:'極致',path:'路徑追蹤'};
const guard={stage:'',lost:false,n:0,note:'',
 set(st){this.stage=st;try{localStorage.setItem(BOOT_KEY,JSON.stringify({st,n:this.n}));}catch{}},
 clear(){if(this.lost)return;this.n=0;try{localStorage.removeItem(BOOT_KEY);}catch{}}};
{let b=null;try{b=JSON.parse(localStorage.getItem(BOOT_KEY));}catch{}
 /* 儲存空間可能來不及寫入，所以網址也帶一份 */const m=/^#retry=(.+)$/.exec(location.hash);if(m){try{b={...b,...JSON.parse(decodeURIComponent(m[1]))};}catch{}history.replaceState(null,'',location.pathname+location.search);}
 if(b&&typeof b.st==='string'){guard.n=(+b.n||0)+1;const i=LEVELS.indexOf(b.p??cfg.preset),to=LEVELS[Math.max(0,(i<0?3:i)-1)];
  Object.assign(cfg,PRESETS[to],{preset:to,dynRes:true});if(guard.n>2||i===0)Object.assign(cfg,{tile:Math.min(cfg.tile,512),scale:.5});if(cfg.autoQ){autoRec.cap=to;autoRec.key=device.key;autoRec.ms??=0;saveAuto();}saveCfg();
  guard.note=`上次在「${b.st}」時顯示卡中斷，已改用「${LEVEL_ZH[to]}」畫質`;}}
addEventListener('pagehide',()=>guard.clear());
