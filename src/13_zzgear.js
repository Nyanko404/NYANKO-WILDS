/* ───── 穿在身上的防具、第三人稱手上的工具、盾牌與龍翼 ───── */
const WORN_C=/* 大面積板甲用半霧面材質：純金屬在第三人稱只會反射深色天空，看起來像黑的 */[[WM.CLOTH,0x8a5a36,0x4e3220],[WM.PAINT,0xe8b83a,0x94661a],[WM.PAINT,0xc4c9cf,0x6a7078],[WM.PAINT,0x58d2cc,0x1f7c84],[WM.PAINT,0x54464e,0xc8963c]],wornG={},gear={k:'',L:[],t:null,tk:'',s:null,w:null,o:0,fs:null,fsk:0};
/** 每種材質各做一次幾何；座標沿用人物骨架，板甲一律比衣服大一圈，避免穿模 */
function wornGeo(mat,part){const key=mat+part;if(wornG[key])return wornG[key];const [m,c,d]=WORN_C[mat],P={m,c,b:.07},T={m:mat===0?WM.LEATHER:mat===4?WM.BRASS:m,c:d,b:.025},g=new WG();g.S=1.1;
 if(part==='head'){g.ext([[-.74,.26],[-.76,1.30],[-.50,1.62],[.34,1.64],[.66,1.42],[.69,1.02],[.46,.98],[.38,.60],[.34,.26]],1.38,{...P,b:.09});g.strip([[.70,1.04],[.68,1.44],[.35,1.68],[-.50,1.66],[-.78,1.32],[-.77,.60]],.05,.20,T);g.strip([[-.77,.34],[.40,.34]],.07,1.42,T);g.strip([[.44,1.01],[.71,1.05]],.08,1.43,T);for(const s of [-1,1])g.cyl(-.03,.03,.11,.11,{ax:'x',at:[-.10,.86,0],x:0,...T,n:12});}
 if(part==='chest'){g.ext([[-.54,.42],[-.56,1.60],[-.38,2.15],[.35,2.13],[.60,1.62],[.64,1.05],[.52,.42]],1.68,{...P,b:.12});for(const s of [-1,1])g.box(.54,.68,1.10,1.58,.60,{...P,b:.10,x:s*.36});g.box(.60,.70,.55,1.60,.09,T);for(const v of [.52,.74])g.strip([[-.58,v],[.58,v]],.07,1.74,T);g.strip([[.40,2.10],[.62,1.66]],.06,1.0,T);}
 if(part==='ua'){g.box(-.42,.42,-.16,.34,.74,{...P,b:.14});g.box(-.39,.39,-.38,-.10,.70,{...P,b:.08});g.box(-.44,.44,-.19,-.11,.78,T);}
 if(part==='fa'){g.box(-.33,.33,-.76,-.08,.60,{...P,b:.10});g.box(-.35,.35,-.80,-.70,.63,T);g.box(-.35,.35,-.16,-.06,.63,T);}
 if(part==='hips'){g.box(-.49,.49,.02,.32,1.50,{...P,b:.08});g.box(.44,.56,-.34,.26,.52,{...P,b:.07});g.box(-.50,.50,.20,.30,1.54,T);}
 if(part==='th'){g.box(-.42,.42,-1.16,-.12,.75,{...P,b:.12});g.box(.38,.48,-1.12,-.20,.12,T);}
 if(part==='sh'){g.box(-.38,.38,-.70,.02,.64,{...P,b:.10});g.box(.24,.50,-.20,.24,.48,{...P,b:.09});}
 if(part==='boot'){g.box(-.43,.43,-1.44,-.66,.68,{...P,b:.10});g.box(-.43,.70,-1.60,-1.20,.68,{...P,b:.12});g.box(.50,.74,-1.56,-1.26,.60,{...P,b:.09});g.box(-.46,.46,-.74,-.64,.72,T);g.box(-.45,.74,-1.72,-1.58,.72,T);}
 const q=g.build(),t=q.attributes.tint;if(mat===0)for(let i=0;i<t.count;i++)t.setXYZ(i,t.getX(i)*1.7,t.getY(i)*1.7,t.getZ(i)*1.7);return wornG[key]=q;}
/* 龍翼：三根骨、翼膜，收起時貼在背後 */
function wingGeo(){if(wornG.wing)return wornG.wing;const g=new WG();g.S=1;const D={m:WM.LEATHER,c:0x6a6080};for(const [a,b] of [[[0,0],[-.35,-3.1]],[[0,0],[-1.15,-2.6]],[[0,0],[-1.7,-1.6]]])g.strip([a,b],.11,.11,{m:WM.LEATHER,c:0x3a3046,b:.02});g.ext([[0,.10],[-.10,-.2],[-.35,-3.1],[-.80,-2.45],[-1.15,-2.6],[-1.38,-1.85],[-1.7,-1.6],[-1.0,-.35]],.05,{...D,b:.01});return wornG.wing=g.build();}
/* 垂手時盾面朝外，舉起時盾面朝前、長邊朝上 */const SHQ=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(0,1,0),V3(0,0,-1),V3(-1,0,0)));
const wearing=()=>isSurv()?worn:[null,null,null,null];
function stepGear(dt){const w=wearing(),fp=body.view===0,B4=body,near=!fp&&body.cd<1.5;if(!B4.root)return;
 const k=w.map(s=>s?.id??0).join();if(gear.k!==k){gear.k=k;for(const m of gear.L){m.parent.remove(m);const i=body.all.indexOf(m);if(i>=0)body.all.splice(i,1);}gear.L=[];gear.w=null;const add=(g,p,hide)=>{const m=new THREE.Mesh(g,armBody);m.layers.enable(LAYER_SHADOW);m.userData.hide=hide;wetHook(m,armBody,body.root);p.add(m);gear.L.push(m);body.all.push(m);return m;};
  const mat=i=>ARMOR[w[i]?.id]?.mat??-1,[h,c,l,f]=[0,1,2,3].map(mat);if(h>=0)add(wornGeo(h,'head'),body.head,1);if(c>=0){add(wornGeo(c,'chest'),body.torso,0);for(const a of body.ua){add(wornGeo(c,'ua'),a[0],1);add(wornGeo(c,'fa'),a[1],1);}}if(l>=0){add(wornGeo(l,'hips'),body.hips,0);for(const a of body.lg){add(wornGeo(l,'th'),a[0],0);add(wornGeo(l,'sh'),a[1],0);}}if(f>=0)for(const a of body.lg)add(wornGeo(f,'boot'),a[1],0);
  if(w[1]?.id===IT.ELYTRA)gear.w=[-1,1].map(s=>{const m=add(wingGeo(),body.torso,1);m.position.set(s*.32,1.95,.60);m.scale.x=s;return m;});
  body.hairMesh??=body.all.find(m=>m.geometry===PB.hair);body.packMesh??=body.all.find(m=>m.geometry===PB.pack);/* 戴頭盔時收起頭髮、披龍翼時收起背包，避免互相穿模 */body.hairMesh.visible=h<0&&w[0]?.id!==BLOCK.PUMPKIN;body.packMesh.visible=!gear.w;resetHistory();}
 if(gear.w){const o=gear.o=mix(gear.o,player.gl??0,1-Math.exp(-dt*6));gear.w.forEach((m,i)=>{const s=i?1:-1;m.rotation.set(.12+o*.5,s*(.15+o*1.1),s*(.10+o*1.25+Math.sin(body.t*3)*.03*o));});}
 /* 第三人稱手上的工具與物品 */
 const id=slots[selected],show=!fp&&!arm.id&&isItemM(id)&&!player.dead&&(gameMode!=='survival'||inventory[id]>0),tk=show?id:0;if(gear.tk!==tk){gear.tk=tk;if(gear.t){gear.t.parent.remove(gear.t);gear.t=null;}if(tk){const lg=!!TOOLI[id]||LONG_ITEM(ITEM_KEY(id)),g=armsMesh(ITEM_KEY(id),armBody);g.scale.setScalar(lg?2.7:1.9);g.position.set(0,-1.24,lg?.25:-.25);g.rotation.set(lg?-.35:0,0,0);body.ua[1][1].add(g);gear.t=g;}}
 /* 副手或手上的盾牌 */
 const sh=isSurv()&&(off[0]?.id===IT.SHIELD),up=shielding()?1:0;if(!!gear.s!==sh){if(gear.s){gear.s.parent.remove(gear.s);gear.s=null;}else{const g=armsMesh(ITEM_KEY(IT.SHIELD),armBody);g.scale.setScalar(3.6);body.ua[0][1].add(g);gear.s=g;}}if(gear.s){gear.s.position.set(-.34,-.62,-.05);gear.sq=mix(gear.sq??0,up,1-Math.exp(-dt*12));gear.s.quaternion.identity().slerp(SHQ,gear.sq);}for(const g of [gear.t,gear.s])if(g)for(const m of g.children)if(fp||near)m.layers.disable(0);else m.layers.enable(0);
 /* 第一人稱舉盾 */
 gear.fsk=mix(gear.fsk,up,1-Math.exp(-dt*16));const vis=fp&&gear.fsk>.02&&!photo;if(vis&&!gear.fs){gear.fs=armsMesh(ITEM_KEY(IT.SHIELD),armHand);gear.fs.scale.setScalar(1.25);handScene.add(gear.fs);}if(gear.fs){gear.fs.visible=vis;/* 手部場景用世界座標，要跟著鏡頭 */const k=clamp(camera.aspect,.6,1.9);gear.fs.position.set(-.30*k,-1.05+.72*gear.fsk,-.95).applyQuaternion(camera.quaternion).add(camera.position);gear.fs.quaternion.copy(camera.quaternion).multiply(_qa.setFromEuler(_le.set(.06,Math.PI/2+.30,.10)));}}
/* 趁空檔逐件建好物品模型，第一次打開背包或配方清單時才不會停頓；一次只做一件 */
{const L=Object.values(IT).map(ITEM_KEY),idle=window.requestIdleCallback??(f=>setTimeout(()=>f({timeRemaining:()=>9}),120)),go=d=>{if(d.timeRemaining()>7&&L.length)armsGeo(L.pop());if(L.length)idle(go);};setTimeout(()=>idle(go),4000);}
