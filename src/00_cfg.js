/* ───── 設定：預設組、偵測與儲存 ───── */
const CFG_KEY='blockwild-settings-v1';
const PRESETS={
 low:{scale:.67,upscaler:'fsr',aa:'fxaa',ao:'ssao',gi:'lpv',refl:'sky',reflRes:.5,shadow:'csm',shadowRes:1024,contact:false,fog:'height',clouds:'2d',sss:false,localShadow:false,tile:1024,pom:0,viewDistance:160,grass:40,grassDensity:.4,particles:.4,planar:false,waterRt:false,dof:false,motionBlur:0,flare:false,godrays:false,bloom:.5,giLayers:2,giRays:2,lights:8,ptRays:1,ptBounces:3,swe:true,fluid:0},
 medium:{scale:.667,upscaler:'fsr3',aa:'taa',ao:'hbaop',gi:'probe',refl:'ssr',reflRes:.75,shadow:'csm',shadowRes:1536,contact:true,fog:'froxel',clouds:'2d',sss:false,localShadow:false,tile:1024,pom:8,viewDistance:192,grass:70,grassDensity:.7,particles:.7,planar:false,waterRt:false,dof:false,motionBlur:0,flare:true,godrays:false,bloom:.7,giLayers:4,giRays:3,lights:14,ptRays:1,ptBounces:3,swe:true,fluid:300},
 high:{scale:.667,upscaler:'fsr3',aa:'taa',ao:'gtao',gi:'ssgi',refl:'rtr',reflRes:1,shadow:'pcss',shadowRes:2048,contact:true,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:16,viewDistance:256,grass:100,grassDensity:1,particles:1,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.8,giLayers:4,giRays:4,lights:20,ptRays:1,ptBounces:4,swe:true,fluid:600},
 ultra:{scale:.667,upscaler:'fsr3',aa:'taa',ao:'gtao',gi:'rtgi',refl:'rtr',reflRes:1,shadow:'rt',shadowRes:2048,contact:true,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:24,viewDistance:288,grass:130,grassDensity:1,particles:1.3,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.85,giLayers:8,giRays:4,lights:24,ptRays:1,ptBounces:4,swe:true,fluid:900},
 path:{scale:.667,upscaler:'fsr3',aa:'taa',ao:'off',gi:'pt',refl:'rtr',reflRes:1,shadow:'rt',shadowRes:2048,contact:false,fog:'froxel',clouds:'volumetric',sss:true,localShadow:true,tile:1024,pom:32,viewDistance:320,grass:150,grassDensity:1,particles:1.3,planar:false,waterRt:true,dof:false,motionBlur:0,flare:true,godrays:true,bloom:.9,giLayers:8,giRays:6,lights:32,ptRays:2,ptBounces:6,swe:true,fluid:900}};
const cfgDefaults={bv:3,preset:'high',...PRESETS.high,sdsm:true,probe:false,dynRes:true,sched:true,targetFps:60,aoStrength:1,shadowSoft:1,exposure:1,tonemap:'agx',lut:'natural',saturation:1,contrast:1,temperature:0,vignette:.35,grain:.2,ca:.25,sharpen:.35,fogDensity:1,texStyle:'pbr',normalK:1.5,pomDepth:.1,
 mirror:1,glassRefl:1,puddleRefl:1,puddleWave:1,stain:1,puddleFlow:1,giPower:1,giBleed:.9,tyndall:1,volShadow:true,torchPower:1,wet:1,puddle:1,snowCover:true,rainbow:true,lightning:true,boltDamage:true,windForce:true,rainAmt:1,footprints:true,blockBlend:1,blockAnim:true,blastGlow:1,debris:1,debrisTime:1,chipSize:1,impact:1,decals:400,ricochet:true,shockwave:true,scorch:true,collapse:true,fireSpread:true,terrainDamage:true,ragdoll:true,armSway:1,armSmooth:1,recoil:1,body:true,
 sensitivity:1,fov:74,invertY:false,bob:.6,sprintFov:true,autoJump:false,shake:true,shakeAmt:1,muzzle:1,perf:false,hudScale:1,showFps:false,showCoords:true,reducedMotion:false,volume:.7,music:.6,ambience:.7,dayLength:20,
 keys:{forward:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',jump:'Space',sprint:'ShiftLeft',sneak:'KeyX',interact:'KeyF',inventory:'KeyE',map:'KeyM',journal:'KeyJ',drop:'KeyQ',zoom:'KeyZ',photo:'F2',reload:'KeyR',view:'KeyT',torch:'KeyL',inspect:'KeyG'}};
function detectPreset(){const g=renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info'),n=String(e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER));
 gpuName=n;if(/swiftshader|llvmpipe|software|basic render/i.test(n))return'low';if(/RTX\s?\d0[789]0|RX\s?(7[89]|9\d)\d\d|Apple M\d+ (Max|Ultra)/i.test(n))return'ultra';if(/RTX|RX\s?[67]\d\d\d|Apple M\d+ Pro/i.test(n))return'high';if(/GTX 1[06]|RX\s?5\d\d|Arc|Apple/i.test(n))return'high';return innerWidth<800?'low':'medium';}
let gpuName='';
const cfg=(()=>{const c=JSON.parse(JSON.stringify(cfgDefaults));let s=null;try{s=JSON.parse(localStorage.getItem(CFG_KEY));}catch{}
 const p=detectPreset();if(!s||typeof s!=='object'){Object.assign(c,PRESETS[p],{preset:p});return c;}
 for(const k of Object.keys(c)){if(k==='keys'){for(const a of Object.keys(c.keys))if(typeof s.keys?.[a]==='string')c.keys[a]=s.keys[a];}else if(typeof s[k]===typeof c[k]&&(typeof c[k]!=='number'||Number.isFinite(s[k])))c[k]=s[k];}/* 舊版自動選的極致會讓部分顯示卡中斷，升級時先回到偵測值 */if(!(s.bv>=2)&&(c.preset==='ultra'||c.preset==='path')){Object.assign(c,PRESETS[p],{preset:p,dynRes:true});}if(!(s.bv>=3)){/* 第 4 版：關掉會糊掉動態物件的效果，改用新的升頻倍率 */c.motionBlur=0;c.dof=false;if(PRESETS[c.preset])Object.assign(c,PRESETS[c.preset]);}c.bv=3;return c;})();
function saveCfg(){try{localStorage.setItem(CFG_KEY,JSON.stringify(cfg));}catch{}}
/* ───── 啟動保護：記錄進行到哪一步；上次若中斷，自動降一級畫質再開 ───── */
const BOOT_KEY='blockwild-boot',LEVELS=['low','medium','high','ultra','path'],LEVEL_ZH={low:'低',medium:'中',high:'高',ultra:'極致',path:'路徑追蹤'};
const guard={stage:'',lost:false,n:0,note:'',
 set(st){this.stage=st;try{localStorage.setItem(BOOT_KEY,JSON.stringify({st,n:this.n}));}catch{}},
 clear(){if(this.lost)return;this.n=0;try{localStorage.removeItem(BOOT_KEY);}catch{}}};
{let b=null;try{b=JSON.parse(localStorage.getItem(BOOT_KEY));}catch{}
 /* 儲存空間可能來不及寫入，所以網址也帶一份 */const m=/^#retry=(.+)$/.exec(location.hash);if(m){try{b={...b,...JSON.parse(decodeURIComponent(m[1]))};}catch{}history.replaceState(null,'',location.pathname+location.search);}
 if(b&&typeof b.st==='string'){guard.n=(+b.n||0)+1;const i=LEVELS.indexOf(b.p??cfg.preset),to=LEVELS[Math.max(0,(i<0?3:i)-1)];
  Object.assign(cfg,PRESETS[to],{preset:to,dynRes:true});if(guard.n>2||i===0)Object.assign(cfg,{tile:512,scale:.5});saveCfg();
  guard.note=`上次在「${b.st}」時顯示卡中斷，已改用「${LEVEL_ZH[to]}」畫質`;}}
addEventListener('pagehide',()=>guard.clear());
