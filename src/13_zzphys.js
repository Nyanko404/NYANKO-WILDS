/* ───── 破壞物理：材質係數、小碎塊的逐軸碰撞與堆疊、整塊墜落與樹木倒塌 ───── */
/* e 彈性、mu 摩擦、k 空氣阻力（除以邊長）、pw 噴散強度、spin 旋轉 */
const PHYS_M={rock:{e:.24,mu:.62,k:.0022,pw:.9,spin:1},metal:{e:.42,mu:.34,k:.0012,pw:.95,spin:1.3},glass:{e:.30,mu:.26,k:.0022,pw:1.2,spin:1.7},wood:{e:.32,mu:.5,k:.0065,pw:.9,spin:1.2},soil:{e:.05,mu:.95,k:.005,pw:.62,spin:.7},loose:{e:.02,mu:1.1,k:.008,pw:.45,spin:.5},soft:{e:.10,mu:.9,k:.06,pw:.55,spin:.8},hot:{e:.18,mu:.6,k:.0024,pw:1,spin:1},leaf:{e:.02,mu:.9,k:.22,pw:.7,spin:.9}};
const physCache=[],physOf=id=>physCache[id]??=isFoliage(id)||isPlant(id)?PHYS_M.leaf:PHYS_M[hitClass(id)]??PHYS_M.rock;
/* 碎石堆：水平 0.34 單位的雜湊格，記錄已停住碎塊的最高點與數量；帶步數戳記，不必每幀清空 */
const PILE_Q=.34,PILE_N=16384,pileK=new Int32Array(PILE_N),pileS=new Int32Array(PILE_N).fill(-9),pileT=new Float32Array(PILE_N),pileC=new Uint16Array(PILE_N),pileP=new Uint16Array(PILE_N);let physN=0;
const pileKey=(ix,iy,iz)=>Math.imul(ix,73856093)^Math.imul(iy,19349663)^Math.imul(iz,83492791);
function pileAdd(d,h){const k=pileKey(Math.floor(d.x/PILE_Q),Math.floor((d.y-h+.05)/B),Math.floor(d.z/PILE_Q)),i=(k^k>>>14)&PILE_N-1,t=d.y+h;
 if(pileS[i]===physN&&pileK[i]===k){pileC[i]++;if(t>pileT[i])pileT[i]=t;}else if(pileS[i]!==physN){pileP[i]=pileK[i]===k&&pileS[i]===physN-1?pileC[i]:0;pileK[i]=k;pileS[i]=physN;pileC[i]=1;pileT[i]=t;}}
/** 這一格碎石堆的頂端；沒有則為 -1e9 */
function pileTop(x,y,z){const k=pileKey(Math.floor(x/PILE_Q),Math.floor((y+.05)/B),Math.floor(z/PILE_Q)),i=(k^k>>>14)&PILE_N-1;return pileK[i]===k&&pileS[i]>=physN-1?pileT[i]:-1e9;}
function pileCount(x,y,z){const k=pileKey(Math.floor(x/PILE_Q),Math.floor((y+.05)/B),Math.floor(z/PILE_Q)),i=(k^k>>>14)&PILE_N-1;return pileK[i]!==k||pileS[i]<physN-1?0:pileS[i]===physN?Math.max(pileC[i],pileP[i]):pileC[i];}
/** 堆頂的碎塊旁邊突然變空（牆被拆掉）：重新滑落 */
function pileSlip(d,h){const b=d.y-h;if(pileTop(d.x,b,d.z)>d.y+h+.03)return false;const fl=Math.floor((b+.05)/B)*B;if(b-fl<.3)return false;for(const q of SLOPE){const X=d.x+q[0]*PILE_Q,Z=d.z+q[1]*PILE_Q;if(!solidPt(X,b,Z)&&Math.max(pileTop(X,b,Z),fl)<b-.3)return true;}return false;}
const SLOPE=[[1,0],[-1,0],[0,1],[0,-1]];
/** 小碎塊：半隱式積分，三軸分開用前緣判定，所以不會嵌進牆裡；落地用庫侖摩擦，並帶動滾動 */
function stepChip(d,dt){const s=d.s,h=s*.5,M=d.m??=physOf(d.id),w=d.w;
 if(!d.inW)d.vy-=32*dt;const sp=len3(d.vx,d.vy,d.vz),f=1/(1+M.k/s*sp*dt);d.vx*=f;d.vy*=f;d.vz*=f;
 if(M===PHYS_M.leaf&&!d.gr){const a=d.l*6+d.u*40;d.vx+=Math.sin(a)*9*dt;d.vz+=Math.cos(a*.83)*9*dt;}
 if(solidPt(d.x,d.y,d.z)){/* 被埋住：往上浮出，出不來就消失 */d.y+=6*dt;d.vx=d.vz=0;d.vy=0;d.l-=dt*4;return;}
 let nx=d.x+d.vx*dt;if(solidPt(nx+(d.vx>0?h:-h),d.y,d.z)){d.vx*=-M.e;d.vz*=1-M.mu*.3;w[1]=-w[1]*.6;}else d.x=nx;
 let nz=d.z+d.vz*dt;if(solidPt(d.x,d.y,nz+(d.vz>0?h:-h))){d.vz*=-M.e;d.vx*=1-M.mu*.3;w[1]=-w[1]*.6;}else d.z=nz;
 let ny=d.y+d.vy*dt;d.gr=0;
 if(d.vy>0){if(solidPt(d.x,ny+h,d.z))d.vy*=-M.e;else d.y=ny;}
 else{const b=ny-h,T=pileTop(d.x,b,d.z);let g=-1e9,pile=0;if(solidPt(d.x,b,d.z)){g=(Math.floor(b/B)+1)*B;if(g-b>.5||g-b<0)g=d.y-h;/* 半磚等非整格的面：停在原位 */}if(T>b&&T<d.y-h+s*.6&&T>g){g=T;pile=1;}
  if(g<-1e8)d.y=ny;else{d.gr=1;const vn=-d.vy;d.y=g+h;const e=pile?M.e*.35:M.e,bo=vn>2.4;d.vy=bo?vn*e:0;
   /* 摩擦衝量不超過 μ·正向衝量，也不會讓方向反轉 */const tv=Math.sqrt(d.vx*d.vx+d.vz*d.vz);if(tv>1e-4){const k=Math.max(0,1-M.mu*(bo?(1+e)*vn:34*dt)/tv);d.vx*=k;d.vz*=k;const c=bo?.75:Math.min(1,dt*14);w[0]+=(d.vz/h*.5-w[0])*c;w[2]+=(-d.vx/h*.5-w[2])*c;w[1]*=1-c*.5;}
   if(bo){if(vn>7&&e>.2){const q=Math.min(vn,26)*.3*M.spin;w[0]+=rs()*q;w[1]+=rs()*q;w[2]+=rs()*q;}}
   else if(pile&&(d.sl|0)<14){/* 超過安息角就往低處滑 */let lo=g-.24,ax=0,az=0;for(const q of SLOPE){const X=d.x+q[0]*PILE_Q,Z=d.z+q[1]*PILE_Q;if(solidPt(X,g-.1,Z))continue;const t=Math.max(pileTop(X,b,Z),(Math.floor((b+.05)/B))*B);if(t<lo){lo=t;ax=q[0];az=q[1];}}if(ax||az){d.sl=(d.sl|0)+1;d.vx+=ax*2.6;d.vz+=az*2.6;d.vy=.8;d.st=0;}}
   if(d.vy===0&&tv<.7){d.st=(d.st||0)+dt;if(d.st>.12){d.slp=1;d.vx=d.vz=0;w[0]=w[1]=w[2]=0;}}else d.st=0;}}
 const a=len3(w[0],w[1],w[2]);if(a>.05){const c=d.q;_dq.setFromAxisAngle(_dw.set(w[0]/a,w[1]/a,w[2]/a),Math.min(a,30)*dt);_q.set(c[0],c[1],c[2],c[3]).premultiply(_dq).normalize();c[0]=_q.x;c[1]=_q.y;c[2]=_q.z;c[3]=_q.w;}
 if(d.gr&&d.vy===0)layFlat(d.q,Math.min(1,dt*16),d.slp);}
/** 轉到最近的一面貼地 */
function layFlat(q,k,done){_q.set(q[0],q[1],q[2],q[3]);let bx=0,by=0,bz=0;for(const A of AX3){_dw.set(A[0],A[1],A[2]).applyQuaternion(_q);if(Math.abs(_dw.y)>Math.abs(by)){bx=_dw.x;by=_dw.y;bz=_dw.z;}}const g=by<0?-1:1,sn=Math.sqrt(bx*bx+bz*bz);if(sn>.002){_dw.set(-bz*g/sn,0,bx*g/sn);_q.premultiply(_dq.setFromAxisAngle(_dw,Math.asin(Math.min(1,sn))*(done?1:k))).normalize();q[0]=_q.x;q[1]=_q.y;q[2]=_q.z;q[3]=_q.w;}}

/* ───── 整塊物體：斷掉的結構與倒下的樹共用 ─────
   c 方塊清單 [相對重心 x,y,z, 編號, 顏色]；p 重心位置；o 樹木的支點（自由墜落時為 null） */
const hulks=[],_hq=new THREE.Quaternion(),_hv=V3(),_ha=V3();let hulkN=0;const HULK_MAX=1500;
function makeHulk(cells,o){let x=0,y=0,z=0;for(const c of cells){x+=c[0];y+=c[1];z+=c[2];}const n=cells.length,X=(x/n+.5)*B,Y=(y/n+.5)*B,Z=(z/n+.5)*B,C=[];let r2=0;
 for(const [a,b,c,id] of cells){const u=(a+.5)*B-X,v=(b+.5)*B-Y,w=(c+.5)*B-Z;r2+=u*u+v*v+w*w;C.push([u,v,w,id,tintOf(id,a*B,c*B),0]);}
 /* 碰撞取樣：硬方塊中等距取最多 40 個 */const hard=C.filter(c=>!isFoliage(c[3])&&!passable(c[3])),st=Math.max(1,Math.ceil(hard.length/40)),S=hard.filter((c,i)=>i%st===0);hulkN+=n;
 const g={C,S,x:X,y:Y,z:Z,vx:0,vy:0,vz:0,ax:0,az:0,w:0,th:0,q:new THREE.Quaternion(),t:0,g2:r2/n+B*B/6,...o};hulks.push(g);return g;}
/** 撞擊後散開：每一格依落點變成原本的墜落方塊或碎裂 */
function crumble(g,hit){hulkN-=g.C.length;const near=Math.hypot(g.x-player.pos.x,g.y-player.pos.y,g.z-player.pos.z),lin=Math.hypot(g.vx,g.vy,g.vz);let n=0;
 for(const c of g.C){if(c[5])continue;const id=c[3];_hv.set(c[0],c[1],c[2]).applyQuaternion(g.q);const X=g.x+_hv.x,Y=g.y+_hv.y,Z=g.z+_hv.z;let bx=Math.floor(X/B),by=Math.floor(Y/B),bz=Math.floor(Z/B);
  /* 速度 = 平移 + 角速度 × 半徑 */const r=g.o?Math.hypot(X-g.o[0],Y-g.o[1],Z-g.o[2]):Math.hypot(_hv.x,_hv.y,_hv.z),v=lin+Math.abs(g.w)*r;
  for(let k=0;k<4&&!passable(getWorldBlock(bx,by,bz));k++)by++;
  if(g.tree){const leaf=isFoliage(id)||id===BLOCK.VINE,at={x:(bx+.5)*B,y:Y,z:(bz+.5)*B};if(leaf){if(n++<90)burstBlock(bx,by,bz,id,Math.random()<.5?4:2,.5+v*.012);}else burstBlock(bx,by,bz,id,9,.6+Math.min(.8,v*.02));treeLoot(id,bx,by,bz);continue;}
  if(!passable(getWorldBlock(bx,by,bz))||isFoliage(id)&&Math.random()<.6||isTorch(id)||v>30&&Math.random()<.5||fallers.length>360){burstBlock(bx,by,bz,id,n++<60?8:2,.8+Math.min(.8,v*.02));if(gameMode==='survival'&&Math.random()<.5&&DROP[id]!==0)dropItem(DROP[id]??id,X,Y+1,Z,1,true);continue;}
  fallers.push({x:bx,z:bz,y:Y-B/2,v:Math.max(0,-g.vy)*.6,id,rub:1,q0:[g.q.x,g.q.y,g.q.z,g.q.w],rx:rs()*.5,rz:rs()*.5,ox:X-(bx+.5)*B,oz:Z-(bz+.5)*B});}
 if(hit>5){const at={x:g.x,y:g.y,z:g.z};asfx('rubble',at);sfx('break',at,g.S[0]?.[3]??g.C[0][3]);const m=Math.min(1,g.C.length/60)*Math.min(1,hit/26)*Math.max(0,1-near/110);if(m>.05)shake=Math.max(shake,.32*m);for(let i=0;i<Math.min(26,g.S.length);i++){const c=g.S[i];_hv.set(c[0],c[1],c[2]).applyQuaternion(g.q);burstAt(g.x+_hv.x,g.y+_hv.y-1,g.z+_hv.z,P_DUST,3,5,1.8);}}}
function treeLoot(id,x,y,z){const X=(x+.5)*B,Y=(y+.5)*B,Z=(z+.5)*B;if(isFoliage(id)){if(gameMode==='survival'&&(id===BLOCK.BERRY||Math.random()<.05))dropItem(BLOCK.BERRY,X,Y,Z);}else if(id!==BLOCK.VINE){if(gameMode==='survival')dropItem(id,X,Y,Z);else inventory[id]=(inventory[id]??0)+1;}}
const settleQ=[];
function stepHulks(dt){for(const q of settleQ)q.t-=dt;if(settleQ[0]?.t<=0){const q=settleQ.shift();if(q.n+settle(q.c)>=200)goal('demolish');}
 for(let i=hulks.length-1;i>=0;i--){const g=hulks[i];g.t+=dt;let hit=-1;const n=Math.max(1,Math.min(4,Math.ceil((Math.hypot(g.vx,g.vy,g.vz)+Math.abs(g.w)*Math.sqrt(g.g2)*2)*dt/1.6))),H=dt/n;
  for(let k=0;k<n&&hit<0;k++){
   if(g.o){/* 物理擺：角加速度 = g·L·sinθ ／ (回轉半徑² + L²) */g.w+=32*g.L*Math.sin(g.th+g.th0)/(g.g2+g.L*g.L)*H;g.w*=1-g.drag*H;g.th+=g.w*H;_ha.set(g.ax,0,g.az);g.q.setFromAxisAngle(_ha,g.th);_hv.set(g.r[0],g.r[1],g.r[2]).applyQuaternion(g.q);g.x=g.o[0]+_hv.x;g.y=g.o[1]+_hv.y;g.z=g.o[2]+_hv.z;}
   else{g.vy=Math.max(-60,g.vy-34*H);g.x+=g.vx*H;g.y+=g.vy*H;g.z+=g.vz*H;if(g.w){_hq.setFromAxisAngle(_ha.set(g.ax,0,g.az),g.w*H);g.q.premultiply(_hq).normalize();}}
   for(const c of g.S){_hv.set(c[0],c[1]-(g.o?0:B*.46),c[2]).applyQuaternion(g.o?g.q:_hq.copy(g.q));if(g.o&&g.th<.5&&_hv.y+g.y<g.o[1]+B*1.5)continue;const X=g.x+_hv.x,Y=g.y+_hv.y,Z=g.z+_hv.z;if(g.o&&Y>g.o[1]-B*30){const id=getWorldBlock(Math.floor(X/B),Math.floor(Y/B),Math.floor(Z/B));if(passable(id)||isFoliage(id))continue;}else if(!solidPt(X,Y,Z))continue;
    hit=g.o?Math.abs(g.w)*Math.hypot(X-g.o[0],Y-g.o[1],Z-g.o[2]):-g.vy;break;}}
  /* 倒下時樹葉掃過地面：碰到的先碎，並拖慢樹幹 */
  if(g.o&&hit<0&&g.th>.35){let q=0;for(let j=(g.scan|0);q<40&&j<g.C.length;j++,q++){const c=g.C[j];g.scan=j+1;if(c[5]||!isFoliage(c[3]))continue;_hv.set(c[0],c[1],c[2]).applyQuaternion(g.q);const X=Math.floor((g.x+_hv.x)/B),Y=Math.floor((g.y+_hv.y)/B),Z=Math.floor((g.z+_hv.z)/B);const id=getWorldBlock(X,Y,Z);if(passable(id))continue;c[5]=1;g.w*=.992;if(Math.random()<.6)burstBlock(X,Y+1,Z,c[3],3,.6);treeLoot(c[3],X,Y+1,Z);}if(g.scan>=g.C.length)g.scan=0;}
  if(hit>=0||g.t>9||g.y<MIN_Y*B||g.o&&g.th>2.6){hulks.splice(i,1);/* 輕輕落下又沒傾斜：整塊放回去 */crumble(g,Math.max(0,hit));continue;}
  const q=g.q,Q=g.Q??=[0,0,0,1],P=g.P??={x:g.x,y:g.y,z:g.z,q:g.q.clone()};Q[0]=q.x;Q[1]=q.y;Q[2]=q.z;Q[3]=q.w;for(const c of g.C){if(c[5])continue;_hv.set(c[0],c[1],c[2]);_ha.copy(_hv).applyQuaternion(P.q);_hv.applyQuaternion(q);const X=g.x+_hv.x,Y=g.y+_hv.y,Z=g.z+_hv.z;putCube(X,Y,Z,B*.998,Q,c[3],0,1,c[4],0,X-P.x-_ha.x,Y-P.y-_ha.y,Z-P.z-_ha.z);}P.x=g.x;P.y=g.y;P.z=g.z;P.q.copy(q);}}
/** 斷掉的結構：整塊往失去支撐的一側傾倒 */
function dropHulk(cells,at){const g=makeHulk(cells,{o:null}),dx=g.x-(at[0]+.5)*B,dz=g.z-(at[2]+.5)*B,l=Math.hypot(dx,dz),R=Math.sqrt(g.g2)+2;/* 缺口在哪一側，哪一側先沉 */if(l>.6){g.ax=-dz/l;g.az=dx/l;g.w=-Math.min(1.1,l/R)*.9/(1+cells.length/260);}else{const a=Math.random()*6.283;g.ax=Math.cos(a);g.az=Math.sin(a);g.w=.12;}}
/** 樹：以斷面為支點往遠離玩家（或本來就偏重）的方向倒 */
function dropTree(cells,x,y,z){const g=makeHulk(cells,{tree:1}),o=[(x+.5)*B,(y+.9)*B,(z+.5)*B],r=[g.x-o[0],g.y-o[1],g.z-o[2]];let dx=(x+.5)*B-player.pos.x,dz=(z+.5)*B-player.pos.z;const l=Math.hypot(dx,dz)||1;dx=dx/l+r[0]*.12+rs()*.3;dz=dz/l+r[2]*.12+rs()*.3;const m=Math.hypot(dx,dz)||1;g.o=o;g.r=r;g.L=Math.max(3,Math.hypot(r[0],r[1],r[2]));g.ax=dz/m;g.az=-dx/m;g.w=.28;g.th0=.05;g.drag=.12;}
/** 離開或切到背景時：把還在空中的方塊直接放到落點，存檔才不會少東西 */
function landAll(){while(settleQ.length)settle(settleQ.shift().c);while(hulks.length)crumble(hulks.pop(),0);for(const f of fallers){let y=Math.floor(f.y/B);while(y>MIN_Y+1&&passable(getWorldBlock(f.x,y-1,f.z)))y--;while(!passable(getWorldBlock(f.x,y,f.z))&&y<MAX_Y)y++;setBlock(f.x,y,f.z,f.id);}fallers.length=0;for(const f of felling)for(const [x,y,z,id] of f.q)if(getWorldBlock(x,y,z)===id){setBlock(x,y,z,0);treeLoot(id,x,y,z);}felling.length=0;}
