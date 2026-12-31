/* ───── 素材快取：第一次開啟時烘焙好的材質存進瀏覽器資料庫，下次直接讀取 ─────
   鍵值含烘焙程式與材質定義的雜湊，改版後會自動重做；讀寫失敗一律退回重新烘焙，不影響遊戲。
   著色器的編譯結果由瀏覽器與顯示卡驅動保存（網頁不能自己存著色器機器碼）。 */
const AC_DB='nyanko-wilds-cache',acS={db:null,ver:'',hit:'',pend:0,err:'',load:0,bytes:0};
const acKey=(tile,style)=>`${acS.ver}|${tile}|${style==='pixel'?'p':'s'}|${BCOK?'bc':'raw'}`;
const acReq=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const acTx=(mode,...n)=>acS.db.transaction(n,mode);
function acHash(){let h=2166136261;const s=bakeFS+normalFS+encFS(true)+encFS(false)+JSON.stringify(MATDEF)+JSON.stringify(FAM)+LAYERS+'e'+EMI_IDS;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36);}
function acOpen(){return acS.open??=(async()=>{if(!('indexedDB' in window)||location.hash==='#dev'&&!window.__cache)throw new Error('不使用快取');acS.ver=acHash();
 const r=indexedDB.open(AC_DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('layer');r.result.createObjectStore('meta');};
 acS.db=await Promise.race([acReq(r),new Promise((_,no)=>setTimeout(()=>no(new Error('資料庫沒有回應')),2500))]);})();}
const acTile=()=>atlasTile(cfg.texStyle==='pixel'?32:cfg.tile);
/** 有沒有現成的材質 */
async function acProbe(tile=acTile(),style=cfg.texStyle){acS.hit='';if(!cfg.assetCache)return false;try{await acOpen();const k=acKey(tile,style),m=await acReq(acTx('readonly','meta').objectStore('meta').get(k));if(m?.done)acS.hit=k;return!!m?.done;}catch(e){acS.err=e?.message??String(e);return false;}}
const acZip=async(b,un)=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new (un?DecompressionStream:CompressionStream)('deflate-raw'))).arrayBuffer());
/** 讀回全部材質並上傳；alive() 為 false 時中止 */
async function acLoad(tile,style,onStep,alive=()=>true){
 const key=acKey(tile,style),t0=performance.now(),pix=style==='pixel',A=atlasAlloc(tile,pix),{bc,levels,es,fm,arr,em}=A,icons=[],ids=[];for(let i=1;i<=LAYERS;i++)if(MATDEF[i])ids.push(i);
 try{const get=async id=>{const v=await acReq(acTx('readonly','layer').objectStore('layer').get(key+'|'+id));if(!v)throw new Error('缺少第 '+id+' 層');return v.z?acZip(v.d,true):new Uint8Array(v.d);};
  const Q=ids.slice(0,6).map(get);let next=Q.length;
  for(let n=0;n<ids.length;n++){const d=await Q[n];Q[n]=null;if(next<ids.length)Q.push(get(ids[next++]));if(!alive())throw new Error('已取消');const id=ids[n];let o=0;
   gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
   for(let l=0;l<levels;l++){const s=tile>>l,c=bc?Math.max(1,s/4)**2*16:s*s*4;for(let k=0;k<3;k++){useArr(arr[k]);const b=d.subarray(o,o+=c);if(b.length!==c)throw new Error('第 '+id+' 層長度不符');if(bc)gl.compressedTexSubImage3D(gl.TEXTURE_2D_ARRAY,l,0,0,id-1,s,s,1,fm[k],b);else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,l,0,0,id-1,s,s,1,gl.RGBA,gl.UNSIGNED_BYTE,b);}}
   const eL=EMI_IDS.indexOf(id);if(eL>=0){useArr(em);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,eL,es,es,1,gl.RGBA,gl.UNSIGNED_BYTE,d.subarray(o,o+=es*es*4));}
   if(isTile(id))icons[id]=iconFrom(d.subarray(o,o+=16384),id>=T.TL_SQ);acS.bytes+=d.length;
   if(n%8===7||n===ids.length-1){onStep?.((n+1)/ids.length);gl.flush();await wait(0);}}
  useArr(em);gl.generateMipmap(gl.TEXTURE_2D_ARRAY);acS.load=performance.now()-t0;return{color:arr[0],surface:arr[1],normals:arr[2],emissive:em,icons,tile,bc,free:A.free};
 }catch(e){A.free();acS.hit='';if(e.message!=='已取消'){acS.err=e.message;acDrop(key);}throw e;}}
function acDrop(key){try{const t=acTx('readwrite','layer','meta');t.objectStore('meta').delete(key);t.objectStore('layer').delete(IDBKeyRange.bound(key+'|',key+'|\uffff'));}catch{}}
/** 烘焙時逐層寫入；空間不夠或寫入失敗就停用這一輪 */
function acSink(tile,style){if(!cfg.assetCache||!acS.db)return null;const key=acKey(tile,style),S={ok:true,n:0,size:0};
 const bc=BCOK&&style!=='pixel'&&tile>=64,need=tile*tile*(bc?4:16)*LAYERS;S.ready=(async()=>{const q=await navigator.storage?.estimate?.();if(q&&q.quota-q.usage<need*1.6){S.ok=false;acS.err='剩餘空間不足';}/* 舊版本或其他尺寸的材質：最多再留一份 */
   const M=acTx('readonly','meta').objectStore('meta'),ks=await acReq(M.getAllKeys());const old=ks.filter(k=>k!==key&&!k.startsWith(acS.ver)),same=ks.filter(k=>k!==key&&k.startsWith(acS.ver));for(const k of [...old,...same.slice(0,-1)])acDrop(k);acDrop(key);await acReq(acTx('readwrite','meta').objectStore('meta').put({done:false},key));})().catch(()=>{S.ok=false;});
 S.put=(id,d)=>{if(!S.ok)return;acS.pend++;S.n++;(async()=>{try{await S.ready;if(!S.ok)return;const z=!bc&&'CompressionStream' in window,v=z?await acZip(d,false):d;S.size+=v.length;const t=acTx('readwrite','layer');t.objectStore('layer').put({d:v,z},key+'|'+id);await new Promise((ok,no)=>{t.oncomplete=ok;t.onerror=t.onabort=()=>no(t.error);});}catch(e){S.ok=false;acS.err=e?.message??'寫入失敗';acDrop(key);}finally{acS.pend--;}})();};
 S.done=async()=>{while(acS.pend)await wait(30);if(S.ok)try{await acReq(acTx('readwrite','meta').objectStore('meta').put({done:true,size:S.size,at:Date.now()},key));}catch{}};return S;}
/** 設定頁：目前佔用的大小與清除 */
async function acInfo(){try{await acOpen();const v=await acReq(acTx('readonly','meta').objectStore('meta').getAll());return v.reduce((a,m)=>a+(m.done?m.size:0),0);}catch{return 0;}}
async function acClear(){try{await acOpen();const t=acTx('readwrite','layer','meta');t.objectStore('layer').clear();t.objectStore('meta').clear();return true;}catch{return false;}}
