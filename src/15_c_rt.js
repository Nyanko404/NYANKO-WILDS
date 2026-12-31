/* ═════ 光追助手：網頁碰不到顯示卡的光追核心，改由本機小程式代為計算，再把體素輻照度傳回來 ═════
   只連 127.0.0.1；沒有執行小程式時完全不影響遊戲，繼續用著色器計算。 */
const RTX={ws:null,ok:false,name:'',hw:false,busy:false,sent:0,last:0,rtt:0,ms:0,rays:0,n:0,tryAt:0,wait:2e3,cols:new Set(),recv:[],pal:'',palAt:0,env:null,mask:new Int32Array(VH/2),
 t:new Float64Array(16*VH),pbo:null,sync:null,buf:new Float32Array(48*16*4),envAt:0,msg:'未啟動'};
const rtEnvRT=mkRT({type:THREE.FloatType,minFilter:NF,magFilter:NF}),rtEnvPass=pass(COMMON+SKY_SAMPLE+CLOUD_LIB+`uniform vec3 uC;void main(){vec2 g=gl_FragCoord.xy;if(g.x<32.){gl_FragColor=vec4(textureLod(uSkyMap,g/vec2(32.,16.),3.).rgb,1.);return;}vec3 w=vec3(uC.x+(g.x-40.)*32.,uC.y,uC.z+(g.y-8.)*32.);gl_FragColor=vec4(cloudShadow(w));}`,{uC:u(V3())});rtEnvRT.setSize(48,16);
/** 自動模式只在本機檔案或本機網址嘗試，公開網站不會主動去連使用者的電腦 */
const rtWanted=()=>!WEB_ED&&(cfg.rtHelper==='on'||cfg.rtHelper==='auto'&&(!!window.NyankoDesk||location.protocol==='file:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname)));
function rtStop(m){const w=RTX.ws;RTX.ws=null;RTX.ok=RTX.busy=false;RTX.recv.length=0;RTX.cols.clear();RTX.t.fill(0);RTX.mask.fill(0);RTX.msg=m;if(w){w.onopen=w.onclose=w.onmessage=w.onerror=null;try{w.close();}catch{}}}
function rtConnect(now){RTX.tryAt=now;let w;try{w=new WebSocket('ws://127.0.0.1:47811');}catch{RTX.msg='瀏覽器不允許連線';return;}
 RTX.ws=w;RTX.msg='尋找中';w.binaryType='arraybuffer';w.onclose=w.onerror=()=>{const had=RTX.ok;rtStop('沒有偵測到，使用著色器光追');RTX.tryAt=performance.now();if(had){RTX.wait=2e3;notify('光追助手已離線，改用著色器計算');}else RTX.wait=Math.min(6e4,RTX.wait*2);};
 w.onmessage=e=>{if(typeof e.data==='string'){let j;try{j=JSON.parse(e.data);}catch{return;}if(j.v!==2){rtStop('版本不符，請更新光追助手');RTX.wait=1e9;return;}RTX.ok=true;RTX.wait=2e3;RTX.name=String(j.name).slice(0,60);RTX.hw=!!j.hw;RTX.pal='';RTX.msg='已連線';window.NyankoDesk?.log?.(`已連上光追核心 ${RTX.name} 硬體 ${RTX.hw}`);for(const c of chunks.values())if(c.blocks)RTX.cols.add(chunkKey(c.cx,c.cz));notify('已啟用光追核心：'+RTX.name);return;}
  const d=new DataView(e.data);RTX.busy=false;RTX.rtt=mix(RTX.rtt||20,performance.now()-RTX.sent,.1);if(d.byteLength<16||d.getUint32(0,true)!==2)return;const n=d.getUint32(4,true);if(n>16||d.byteLength!==16+n*(12+32768))return;RTX.ms=mix(RTX.ms||5,d.getFloat32(8,true),.1);RTX.rays=d.getFloat32(12,true);RTX.n+=n;if(RTX.sec!==(RTX.sec=Math.floor(performance.now()/3e4)))window.NyankoDesk?.log?.(`光線 ${(RTX.rays/1e6).toFixed(2)} 百萬／批　顯示卡 ${RTX.ms.toFixed(2)} ms　往返 ${RTX.rtt.toFixed(1)} ms　累計 ${RTX.n} 區塊　${Math.round(fps)} FPS　${view.RW}x${view.RH}→${view.W}x${view.H}　DLSS ${dx.on?JSON.stringify(dx.st):'關'}`);
  for(let i=0;i<n;i++)RTX.recv.push(d.getInt32(16+i*12,true),d.getInt32(20+i*12,true),d.getInt32(24+i*12,true),new Uint16Array(e.data,16+n*12+i*32768,16384));};}
/** 體素有變動時由上傳流程呼叫（cx、cz 為 0～15 的環狀座標） */
function rtColumn(cx,cz){if(!RTX.ok)return;const px=Math.floor(camera.position.x/CHUNK),pz=Math.floor(camera.position.z/CHUNK),x=px+((cx-px+8)&15)-8,z=pz+((cz-pz+8)&15)-8;RTX.cols.add(chunkKey(x,z));}
/** 整欄重新產生時，舊的輻照度作廢 */
function rtInvalidate(cx,cz){for(let y=0;y<VH>>4;y++)RTX.t[y*256+cz*16+cx]=0;}
function rtPalette(){const A=new Float32Array(1+256*16),avg=[],av=id=>avg[id]??=(()=>{const c=atlasRT.icons[id];if(!c)return[.5,.5,.5];const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let r=0,g=0,b=0,n=0;for(let i=0;i<p.length;i+=4)if(p[i+3]>127){r+=p[i];g+=p[i+1];b+=p[i+2];n++;}const k=1/255/Math.max(1,n);return[r*k,g*k,b*k];})();
 const tint=U.uTintHere.value;for(let t=1;t<256;t++){const st=t===255?[3,3]:[sideTile[t],topTile[t]];for(let s=0;s<2;s++){const id=st[s];if(!id)continue;const c=av(id),o=1+t*16+s*4,q=id===1||id===5||id===25,bt=BTINT[VOX_ID[t]],mk=bt&&atlasRT.icons[id]?.tm?atlasRT.icons[id].tm.reduce((x,y)=>x+y,0)/4096/255:0;const a=c.map((v,i)=>v*v*(q?[tint.x??tint.r,tint.y??tint.g,tint.z??tint.b][i]:bt?1+(bt[i]/128-1)*mk:1));A.set(a,o);if(voxKind[t]===3)A.set(id===78?[5.2,1.25,.12].map(v=>v*(.6+a[1]*2)):id===79?[a[0]*3,a[1]*1.2,a[2]*.5]:[0,0,0],o+8);}}
 new Int32Array(A.buffer)[0]=1;return A;}
/** 天空與雲影以非同步方式讀回，不會讓主執行緒等待顯示卡 */
function rtEnv(now){if(RTX.sync){if(gl.clientWaitSync(RTX.sync,0,0)===gl.TIMEOUT_EXPIRED)return;gl.deleteSync(RTX.sync);RTX.sync=null;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,RTX.pbo);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,RTX.buf);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);RTX.env=RTX.buf;return;}
 if(now-RTX.envAt<200)return;RTX.envAt=now;rtEnvPass.uniforms.uC.value.copy(camera.position);drawQuad(rtEnvPass,rtEnvRT);RTX.pbo??=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,RTX.pbo);gl.bufferData(gl.PIXEL_PACK_BUFFER,RTX.buf.byteLength,gl.STREAM_READ);gl.readPixels(0,0,48,16,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);RTX.sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);}
const rtCol=new Uint8Array(12+CS*CS*VH),rtColI=new Int32Array(rtCol.buffer,0,3),rtMsg=new ArrayBuffer(116+576*16+64*32),rtI=new Int32Array(rtMsg),rtF=new Float32Array(rtMsg);
/** 送出一次計算請求：相機位置、太陽、手電筒、天空、雲影與燈光 */
function rtRequest(now){const p=camera.position,x=Math.floor(p.x/B),y=clamp(Math.floor(p.y/B)-MIN_Y,0,VH-1),z=Math.floor(p.z/B),ox=Math.floor(x/16)*16,oz=Math.floor(z/16)*16,F=rtF,E=RTX.env,n=Math.min(U.uLCount.value,MAX_LIGHTS);
 const pos=(o,v)=>{F[o]=v.x/B-ox;F[o+1]=v.y/B-MIN_Y;F[o+2]=v.z/B-oz;};rtI[0]=3;rtI[1]=x;rtI[2]=y;rtI[3]=z;rtI[4]=n;const s=U.uSunDir.value,e=U.uSunE.value,q=U.uSpot.value,d=U.uSpotD.value,c=U.uSpotC.value;
 F[5]=s.x;F[6]=s.y;F[7]=s.z;F[8]=0;F[9]=e.x??e.r;F[10]=e.y??e.g;F[11]=e.z??e.b;F[12]=0;pos(13,q);F[16]=q.w;F[17]=d.x;F[18]=d.y;F[19]=d.z;F[21]=c.x??c.r;F[22]=c.y??c.g;F[23]=c.z??c.b;
 let r=0,g=0,b=0;for(let Y=8;Y<16;Y++)for(let X=0;X<32;X++){const o=(Y*48+X)*4;r+=E[o];g+=E[o+1];b+=E[o+2];}F[25]=r/256*.3;F[26]=g/256*.3;F[27]=b/256*.3;
 for(let Y=0;Y<16;Y++){for(let X=0;X<32;X++){const o=(Y*48+X)*4,t=29+(Y*32+X)*4;F[t]=E[o];F[t+1]=E[o+1];F[t+2]=E[o+2];}for(let X=0;X<16;X++)F[29+2048+Y*16+X]=E[(Y*48+32+X)*4];}
 for(let i=0;i<n;i++){const l=U.uLPos.value[i],k=U.uLCol.value[i],t=29+2304+i*8;pos(t,l);F[t+3]=l.w;F[t+4]=k.x;F[t+5]=k.y;F[t+6]=k.z;}
 RTX.ws.send(new Uint8Array(rtMsg,0,116+576*16+n*32));RTX.busy=true;RTX.sent=RTX.last=now;}
function rtStep(){const now=performance.now();if(!rtWanted()||cfg.gi==='lpv'&&cfg.refl!=='rtr'){if(RTX.ws)rtStop('關閉');else RTX.msg='關閉';return;}
 if(!RTX.ws){if(!bootN||bootN<0)if(now-RTX.tryAt>RTX.wait||!RTX.tryAt)rtConnect(now);return;}if(!RTX.ok)return;
 if(RTX.busy&&now-RTX.sent>8e3){rtStop('沒有回應，改用著色器光追');RTX.tryAt=now;RTX.wait=3e4;return;}
 if(!atlasJob&&atlasRT&&tileLut&&now-RTX.palAt>1500){RTX.palAt=now;const v=U.uTintHere.value,k=[v.x??v.r,v.y??v.g,v.z??v.b].map(q=>q.toFixed(2)).join()+cfg.texStyle;if(k!==RTX.pal){RTX.pal=k;const A=rtPalette();RTX.ws.send(new Uint8Array(A.buffer,0,4+256*64));}}
 if(!RTX.pal)return;let n=0;for(const k of RTX.cols){RTX.cols.delete(k);const c=chunks.get(k);if(!c||voxDirty.get((c.cx&15)*16+(c.cz&15))===1)continue;rtColI[0]=2;rtColI[1]=c.cx;rtColI[2]=c.cz;for(let z=0;z<CS;z++){const m=mi(c.cx*CS,0,c.cz*CS+z);rtCol.set(voxMirror.subarray(m,m+CS*VH),12+z*CS*VH);}RTX.ws.send(rtCol);if(++n>=6)break;}
 rtEnv(now);if(!RTX.busy&&RTX.env&&now-RTX.last>45)rtRequest(now);
 /* 收到的區塊每幀最多上傳 6 個，避免頓一下 */
 if(!irrFull)RTX.recv.length=0;else if(RTX.recv.length){const t=renderer.properties.get(irrVol.texture).__webglTexture,px=camera.position.x/64,pz=camera.position.z/64;renderer.state.activeTexture(gl.TEXTURE0);renderer.state.bindTexture(gl.TEXTURE_3D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_IMAGE_HEIGHT,0);
  for(let i=0;i<6&&RTX.recv.length;i++){const [x,y,z,d]=RTX.recv.splice(0,4);if(Math.abs(x+.5-px)>7||Math.abs(z+.5-pz)>7||y<0||y>=VH>>4)continue;const a=x&15,b=z&15;gl.texSubImage3D(gl.TEXTURE_3D,0,a*16,b*16,y*16,16,16,16,gl.RGBA,gl.HALF_FLOAT,d);RTX.t[y*256+b*16+a]=now;}}
 /* 剛由助手算過的區塊，著色器就不再重算 */
 const M=RTX.mask;for(let i=0;i<VH>>1;i++){let m=0;for(let j=0;j<32;j++)if(now-RTX.t[i*32+j]<4e3)m|=1<<j;M[i]=m;}
}
irrPass.uniforms.uRtM.value=RTX.mask;
const rtInfo=()=>RTX.ok?`${RTX.name}${RTX.hw?'':'（軟體模擬）'}　每批 ${RTX.ms.toFixed(1)} ms`:RTX.msg;
