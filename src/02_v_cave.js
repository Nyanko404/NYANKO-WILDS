/* ───── 洞穴遮蔽剔除：入口視錐收窄 ─────
   世界切成 16×16×16 的區段。每個區段先找出碰得到外側的空氣團，記下它在六個面上開口的範圍；
   每幀從相機出發往外搜尋，把開口投影到螢幕，和目前還看得到的矩形取交集，交集是空的就不再往下走。
   概念同 Minecraft／Sodium 的洞穴剔除，再加上入口（portal）收窄。矩形一律取外框並留邊，所以只會多畫、不會少畫。
   面的編號：0 −X、1 ＋X、2 −Y、3 ＋Y、4 −Z、5 ＋Z；對面的面就是 編號^1 */
const CC_N=12,CC_S=25,cave={on:true,far:true,deep:false,sun:true,hid:[],W:0,gen:0,stamp:new Int32Array(0),r:new Float32Array(0),Q:new Int32Array(0),cnt:0,cKey:'',cC:null};
/* 遠景只有地表（y ≥ −12）：從更深的地方離開載入範圍，前面一定是岩石 */const CAVE_TOP=(-12-MIN_Y)>>4;
const ccSeen=new Uint8Array(4096),ccSt=new Int16Array(4096),ccB=new Uint8Array(CC_S),ccOut=new Uint8Array(CC_N*CC_S);
/* 一個空氣團佔 25 位元組：[碰到哪些面, 每面 4 個數字（開口的最小、最大格）] */
const CC_FULL=new Uint8Array(CC_S);CC_FULL[0]=63;for(let f=0;f<6;f++){CC_FULL[f*4+3]=CC_FULL[f*4+4]=15;}
const ccLoad=(c,s)=>{const d=c.blocks.d,base=s<<4;let n=0;for(let z=0,i=0;z<CS;z++)for(let x=0;x<CS;x++){let o=((z+PAD)*GW+x+PAD)*WORLD_H+base;for(let y=0;y<16;y++,i++,o++)n+=ccSeen[i]=T_OPAQUE[d[o]];}return n;};
const ccPut=(f,a,b)=>{const o=f*4+1;if(!(ccB[0]>>f&1)){ccB[0]|=1<<f;ccB[o]=ccB[o+2]=a;ccB[o+1]=ccB[o+3]=b;return;}if(a<ccB[o])ccB[o]=a;else if(a>ccB[o+2])ccB[o+2]=a;if(b<ccB[o+1])ccB[o+1]=b;else if(b>ccB[o+3])ccB[o+3]=b;};
/** 從第 i 格填滿整個空氣團，結果放在 ccB。索引＝z*256＋x*16＋y */
function ccFlood(i){ccB.fill(0);let n=0;ccSt[n++]=i;ccSeen[i]=1;while(n){const j=ccSt[--n],y=j&15,x=j>>4&15,z=j>>8;
  if(x){if(!ccSeen[j-16]){ccSeen[j-16]=1;ccSt[n++]=j-16;}}else ccPut(0,y,z);if(x<15){if(!ccSeen[j+16]){ccSeen[j+16]=1;ccSt[n++]=j+16;}}else ccPut(1,y,z);
  if(y){if(!ccSeen[j-1]){ccSeen[j-1]=1;ccSt[n++]=j-1;}}else ccPut(2,x,z);if(y<15){if(!ccSeen[j+1]){ccSeen[j+1]=1;ccSt[n++]=j+1;}}else ccPut(3,x,z);
  if(z){if(!ccSeen[j-256]){ccSeen[j-256]=1;ccSt[n++]=j-256;}}else ccPut(4,x,y);if(z<15){if(!ccSeen[j+256]){ccSeen[j+256]=1;ccSt[n++]=j+256;}}else ccPut(5,x,y);}}
const ccJoin=(A,o)=>{for(let f=0;f<6;f++){if(!(ccB[0]>>f&1))continue;const q=o+f*4+1,k=f*4+1;if(!(A[o]>>f&1)){for(let i=0;i<4;i++)A[q+i]=ccB[k+i];continue;}A[q]=Math.min(A[q],ccB[k]);A[q+1]=Math.min(A[q+1],ccB[k+1]);A[q+2]=Math.max(A[q+2],ccB[k+2]);A[q+3]=Math.max(A[q+3],ccB[k+3]);}A[o]|=ccB[0];};
const CC_NONE=new Uint8Array(0);
/** 區段裡所有碰得到外側的空氣團；太多時多出來的併成一團（只會變寬，不會漏） */
function caveComps(c,s){const L=c.air??(c.air=new Array(16).fill(null));if(L[s])return L[s];const solid=ccLoad(c,s);if(solid===4096)return L[s]=CC_NONE;if(!solid)return L[s]=CC_FULL;
 let n=0;for(let i=0;i<4096;i++){if(ccSeen[i])continue;const y=i&15,x=i>>4&15,z=i>>8;if(y&&y<15&&x&&x<15&&z&&z<15)continue;ccFlood(i);if(n<CC_N)ccOut.set(ccB,n++*CC_S);else ccJoin(ccOut,(CC_N-1)*CC_S);}
 return L[s]=n?ccOut.slice(0,n*CC_S):CC_NONE;}
/** 方塊改變：該區段作廢，下一幀重算 */
function caveEdit(c,y){if(c.air)c.air[(y-MIN_Y)>>4]=null;cave.cKey='';}
function caveAll(){for(const c of chunks.values())c.vis=511;cave.far=cave.sun=true;cave.deep=camera.position.y<-20*B;}
const CDX=[-1,1,0,0,0,0],CDY=[0,0,-1,1,0,0],CDZ=[0,0,0,0,-1,1],caveM=new THREE.Matrix4(),caveR=new Float32Array(4);
/** 把開口（外擴一格）投影到螢幕；有一角在鏡頭後面就當作整個畫面。回傳是否與 r 有交集，交集放在 caveR */
function cavePort(f,X,Y,Z,a0,b0,a1,b1,r,k){const m=caveM.elements,g=B;let x0,x1,y0,y1,z0,z1;
 if(f<2){x0=x1=X+(f?16:0);y0=Y+a0;y1=Y+a1+1;z0=Z+b0;z1=Z+b1+1;}else if(f<4){y0=y1=Y+(f===3?16:0);x0=X+a0;x1=X+a1+1;z0=Z+b0;z1=Z+b1+1;}else{z0=z1=Z+(f===5?16:0);x0=X+a0;x1=X+a1+1;y0=Y+b0;y1=Y+b1+1;}
 x0=(x0-1)*g;x1=(x1+1)*g;y0=(y0-1)*g;y1=(y1+1)*g;z0=(z0-1)*g;z1=(z1+1)*g;let u0=1e9,v0=1e9,u1=-1e9,v1=-1e9;
 for(let i=0;i<8;i++){const x=i&1?x1:x0,y=i&2?y1:y0,z=i&4?z1:z0,w=m[3]*x+m[7]*y+m[11]*z+m[15];if(w<.05){u0=v0=-9;u1=v1=9;if(i<7){/* 全部都在後面才算看不到 */let any=false;for(let j=0;j<8;j++)if(m[3]*(j&1?x1:x0)+m[7]*(j&2?y1:y0)+m[11]*(j&4?z1:z0)+m[15]>=.05){any=true;break;}if(!any)return false;}break;}
  const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;if(u<u0)u0=u;if(u>u1)u1=u;if(v<v0)v0=v;if(v>v1)v1=v;}
 u0=Math.max(u0-.01,r[k]);v0=Math.max(v0-.01,r[k+1]);u1=Math.min(u1+.01,r[k+2]);v1=Math.min(v1+.01,r[k+3]);if(u0>=u1||v0>=v1)return false;caveR[0]=u0;caveR[1]=v0;caveR[2]=u1;caveR[3]=v1;return true;}
/** 每幀呼叫一次，算出每個區塊的 vis（0～7 深層、8 地表）與遠景看不看得到 */
function caveStep(){
 const p=camera.position,px=p.x/B,py=p.y/B-MIN_Y,pz=p.z/B,cx=Math.floor(px/CS),cz=Math.floor(pz/CS),sy=Math.floor(py/16),c0=chunks.get(chunkKey(cx,cz));
 if(!cave.on||sy<0||sy>15||!c0){caveAll();return;}
 const R=Math.ceil(cfg.viewDistance/CHUNK)+2,W=2*R+1,N=W*W*16*CC_N,x0=cx-R,z0=cz-R,grid=cave.grid??=[];grid.length=0;if(cave.stamp.length!==N){cave.stamp=new Int32Array(N);cave.r=new Float32Array(N*4);cave.Q=new Int32Array(N);cave.gen=0;}
 for(let z=0;z<W;z++)for(let x=0;x<W;x++){const c=chunks.get(chunkKey(x0+x,z0+z))??null;grid.push(c);if(c)c.sv=0;}
 const {stamp,r,Q}=cave,G=++cave.gen;caveM.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);let h=0,t=0,far=false,deep=false;
 /* 起點：相機所在的那一團空氣。同一格裡沿用上次的結果；相機卡在方塊裡就當作四面都通 */
 const bx=Math.floor(px),by=Math.floor(py),bz=Math.floor(pz),ck=bx+','+by+','+bz+','+chunkRev;if(ck!==cave.cKey){const i=(bz-cz*CS)*256+(bx-cx*CS)*16+by-sy*16;ccLoad(c0,sy);if(ccSeen[i])cave.cC=CC_FULL;else{ccFlood(i);cave.cC=ccB.slice();}cave.cKey=ck;}
 const n0=((R*W+R)*16+sy)*CC_N;stamp[n0]=G;r[n0*4]=r[n0*4+1]=-1;r[n0*4+2]=r[n0*4+3]=1;Q[t++]=n0;c0.sv|=1<<sy;
 while(h<t){const n=Q[h++],sec=n/CC_N|0,s=sec&15,ci=sec>>4,gx=ci%W,gz=ci/W|0,c=grid[ci],A=h===1?cave.cC:c?caveComps(c,s):CC_FULL,o=h===1?0:(n-sec*CC_N)*CC_S,mask=A[o],X=(x0+gx)*CS,Y=s*16+MIN_Y,Z=(z0+gz)*CS,k=n*4;
  for(let f=0;f<6;f++){if(!(mask>>f&1))continue;
   /* 只能往遠離相機的方向穿過開口；相機剛好在交界面上時算在編號大的那側，兩側的條件必須互補 */if(f===0?px<X:f===1?px>=X+16:f===2?p.y/B<Y:f===3?p.y/B>=Y+16:f===4?pz<Z:pz>=Z+16)continue;
   const e=o+f*4+1,a0=A[e],b0=A[e+1],a1=A[e+2],b1=A[e+3];if(!cavePort(f,X,Y,Z,a0,b0,a1,b1,r,k))continue;
   const NX=gx+CDX[f],NY=s+CDY[f],NZ=gz+CDZ[f];if(NY<0)continue;if(NY>15){far=true;continue;}const out=NX<0||NZ<0||NX>=W||NZ>=W,nc=out?null:grid[NZ*W+NX];if(!nc){if(s>=CAVE_TOP)far=true;else deep=true;}if(out||/* 沒載入的地方一律當作岩盤頂，不能從底下穿上地表 */!c&&f===3&&NY>=CAVE_TOP)continue;
   if(nc)nc.sv|=1<<NY;const T=nc?caveComps(nc,NY):CC_FULL,ns=((NZ*W+NX)*16+NY)*CC_N,g=f^1;
   for(let j=0,q=0;q<T.length;j++,q+=CC_S){if(!(T[q]>>g&1))continue;const w=q+g*4+1,A0=Math.max(a0,T[w]),B0=Math.max(b0,T[w+1]),A1=Math.min(a1,T[w+2]),B1=Math.min(b1,T[w+3]);if(A0>A1||B0>B1)continue;
    if(!cavePort(f,X,Y,Z,A0,B0,A1,B1,r,k))continue;const m=ns+j,z=m*4;if(stamp[m]!==G){stamp[m]=G;r[z]=caveR[0];r[z+1]=caveR[1];r[z+2]=caveR[2];r[z+3]=caveR[3];Q[t++]=m;}
    else{if(caveR[0]<r[z])r[z]=caveR[0];if(caveR[1]<r[z+1])r[z+1]=caveR[1];if(caveR[2]>r[z+2])r[z+2]=caveR[2];if(caveR[3]>r[z+3])r[z+3]=caveR[3];}}}}
 /* 地底三十格以下看不到地表遠景：載入範圍邊緣若有缺口，也不會從底下看到地面與海面 */if(p.y<-30*B)far=false;cave.cnt=t;cave.far=far;cave.deep=deep;let hid=0;for(const c of grid){if(!c)continue;const v=c.sv;c.vis=v&255|(v>>clamp((c.deepY??MIN_Y)-MIN_Y>>4,0,15)?256:0);if(!c.vis)hid++;}cave.hidden=hid;
 /* 陽光照不照得到看得見的空氣團：從它們往太陽的方向走，能通到外面才需要陰影圖 */
 let sun=far||t>1500;if(!sun){const sd=U.uSunDir.value,D=[sd.x>0?1:0,3,sd.z>0?5:4];h=0;while(h<t&&!sun){const n=Q[h++],sec=n/CC_N|0,s=sec&15,ci=sec>>4,gx=ci%W,gz=ci/W|0,c=grid[ci];if(!c)continue;const A=h===1?cave.cC:caveComps(c,s),o=h===1?0:(n-sec*CC_N)*CC_S;
   for(const f of D){if(!(A[o]>>f&1))continue;const NX=gx+CDX[f],NY=s+CDY[f],NZ=gz+CDZ[f],nc=grid[NZ*W+NX];if(NY>15||s>=CAVE_TOP&&(NX<0||NZ<0||NX>=W||NZ>=W||!nc)){sun=true;break;}if(NX<0||NZ<0||NX>=W||NZ>=W||!nc)continue;
    const e=o+f*4+1,T=caveComps(nc,NY),ns=((NZ*W+NX)*16+NY)*CC_N,g=f^1;for(let j=0,q=0;q<T.length;j++,q+=CC_S){const w=q+g*4+1,m=ns+j;if(!(T[q]>>g&1)||stamp[m]===G||Math.max(A[e],T[w])>Math.min(A[e+2],T[w+2])||Math.max(A[e+1],T[w+1])>Math.min(A[e+3],T[w+3]))continue;stamp[m]=G;Q[t++]=m;}}}}
 if(sun!==cave.sun){cave.sun=sun;casAge.fill(0);}
}
/** 區塊是高柱子，外接球半徑大到幾乎剔除不掉；改用貼身的方盒。葉叢與草會超出方塊邊界，四周多留一格 */
const boxF=new THREE.Frustum(),boxM=new THREE.Matrix4(),boxC=new THREE.Box3();
function boxSet(c){boxF.setFromProjectionMatrix(boxM.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));}
function boxOut(c,sh){const g=c.solid.geometry,x=c.cx*CHUNK,z=c.cz*CHUNK,top=(c.high+MIN_Y+3)*B;if(!(top>-1e9))return false;const lo=c.solid.geometry.userData.cut&&deepPart(c.solid,g,sh)===1?g.userData.deepY-2*B:MIN_Y*B;boxC.min.set(x-B,lo,z-B);boxC.max.set(x+CHUNK+B,top,z+CHUNK+B);return !boxF.intersectsBox(boxC);}
/** 陰影圖用：關掉照不到這一層的區塊，畫完還原 */
const casHid=[];
function casHide(c){boxSet(c);for(const k of chunks.values())if(k.solid.visible&&boxOut(k,true)){k.solid.visible=false;casHid.push(k.solid);}}
function casShow(){for(const o of casHid)o.visible=true;casHid.length=0;}
/** 主畫面開始前把看不到的東西關掉，畫完立刻還原：陰影、平面反射與探針仍看得到全部 */
function caveHide(){const H=cave.hid;H.length=0;const off=o=>{if(o&&o.visible){o.visible=false;H.push(o);}};
 /* 草只在 uGrassDist 內看得到，整塊都超出範圍就不必送進顯示卡 */const gd=grassMat.uniforms.uGrassDist.value+B,px=camera.position.x,pz=camera.position.z;boxSet(camera);
 for(const c of chunks.values()){const v=c.vis??511;if(c.grass){const x=c.cx*CHUNK,z=c.cz*CHUNK,dx=Math.max(x-px,0,px-x-CHUNK),dz=Math.max(z-pz,0,pz-z-CHUNK);if(dx*dx+dz*dz>gd*gd)off(c.grass);}if(!v){off(c.solid);off(c.lava);}else if(boxOut(c,false)){off(c.solid);off(c.grass);}if(!(c.grass?.userData.dp?v:v&256))off(c.grass);for(const m of [c.water,c.glass])if(m)m.visible=v>0;}
 if(!cave.far)for(const t of farDraw)off(t.m);for(const t of farDraw)if(t.w)t.w.visible=cave.far;if(!cave.deep)for(const t of hallDraw)off(t.m);for(const t of hallDraw)if(t.w)t.w.visible=cave.deep;}
function caveShow(){for(const o of cave.hid)o.visible=true;cave.hid.length=0;}
