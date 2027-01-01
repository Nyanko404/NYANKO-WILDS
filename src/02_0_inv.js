/* ───── 生存背包的真正資料：36 格＋4 件防具＋副手 ─────
   疊＝{id,n,d 已損耗,e 附魔,nm 自訂名稱}。舊程式用的 inventory[id]、slots[i] 在生存模式是它的檢視，
   創造模式的 inventory 維持計數物件，快捷列則同步到 inv 的前幾格，物品、附魔與功能方塊共用同一套程式。 */
const INV_N=36,HOT_N=9,inv=new Array(INV_N).fill(null),worn=[null,null,null,null],off=[null];
const isSurv=()=>gameMode==='survival';
/** 不可堆疊與特殊堆疊上限（13_ 系列填入） */
const MAXN={},maxStack=id=>MAXN[id]??64;
const mk=(id,n=1,x)=>({id,n,...x}),cpy=s=>s&&{...s,e:s.e&&{...s.e}},plain=s=>!s.d&&!s.e&&!s.nm;
const sameE=(a,b)=>{const p=Object.keys(a??{}),q=Object.keys(b??{});return p.length===q.length&&p.every(k=>a[k]===b[k]);};
const canMerge=(a,b)=>!!a&&!!b&&a.id===b.id&&(a.d||0)===(b.d||0)&&(a.nm||'')===(b.nm||'')&&sameE(a.e,b.e)&&maxStack(a.id)>1;
const countOf=id=>{let n=0;for(const s of inv)if(s&&s.id===id)n+=s.n;if(off[0]?.id===id)n+=off[0].n;return n;};
/** 放進一排格子，回傳放不下的數量 */
function addTo(L,st,from=0,to=L.length){let n=st.n;const M=maxStack(st.id);for(let i=from;i<to&&n>0;i++)if(canMerge(L[i],st)&&L[i].n<M){const k=Math.min(n,M-L[i].n);L[i].n+=k;n-=k;}for(let i=from;i<to&&n>0;i++)if(!L[i]){const k=Math.min(n,M);L[i]={...cpy(st),n:k};n-=k;}return n;}
/** 放進背包：先補滿同類，再用空格；放不下的掉在腳邊 */
function addInv(st){const n=addTo(inv,st);worldDirty=hudDirty=true;if(n>0)dropStack({...cpy(st),n});return st.n-n;}
function takeInv(id,n){/* 先扣手上那疊 */const L=[selected,...inv.keys()];for(const i of L){const s=inv[i];if(n<=0)break;if(s&&s.id===id){const k=Math.min(n,s.n);s.n-=k;n-=k;if(s.n<=0)inv[i]=null;}}if(n>0&&off[0]?.id===id){const k=Math.min(n,off[0].n);off[0].n-=k;n-=k;if(off[0].n<=0)off[0]=null;}worldDirty=hudDirty=true;return n;}
function invIds(){const o=new Set();for(const s of inv)if(s)o.add(String(s.id));if(off[0])o.add(String(off[0].id));return[...o];}
/** 創造模式一格放幾個：武器一把，其他放滿 */
const fullN=id=>isArm(id)?1:maxStack(id);
const heldStack=()=>inv[selected]??null;
/** 創造模式：inv 的前幾格改變後，更新快捷列 */
function hotPull(){if(isSurv())return;for(let i=0;i<slots.length;i++)slots[i]=inv[i]?.id??0;renderHotbar();hand.key='';}
/** 創造模式：從方塊庫拿一疊到手上；e＝附魔 */
function pickCr(id,e){inv[selected]=id?mk(id,fullN(id),e&&{e:{...e}}):null;hotPull();worldDirty=true;}
function makeInvProxy(init){return new Proxy({...init},{
 get:(t,k)=>isSurv()&&typeof k==='string'&&/^\d+$/.test(k)?countOf(+k)||undefined:t[k],
 set(t,k,v){if(!isSurv()){t[k]=v;return true;}const id=+k,c=countOf(id),d=(Number.isFinite(v)?Math.floor(v):0)-c;if(d>0)addInv(mk(id,d));else if(d<0)takeInv(id,-d);return true;},
 deleteProperty(t,k){if(isSurv())takeInv(+k,1e9);else delete t[k];return true;},
 has:(t,k)=>isSurv()?countOf(+k)>0:k in t,ownKeys:t=>isSurv()?invIds():Reflect.ownKeys(t),
 getOwnPropertyDescriptor:(t,k)=>isSurv()?countOf(+k)>0?{value:countOf(+k),writable:true,enumerable:true,configurable:true}:undefined:Reflect.getOwnPropertyDescriptor(t,k)});}
function makeSlotProxy(init){const t=init.slice();return new Proxy(t,{
 get:(o,k)=>{if(typeof k==='string'&&isSurv()){if(k==='length')return HOT_N;if(/^\d+$/.test(k))return inv[+k]?.id??0;}return o[k];},
 set(o,k,v){if(isSurv()&&/^\d+$/.test(k)){/* 指定快捷列：把背包裡那一疊換過來 */const i=+k;if(i<HOT_N&&v&&inv[i]?.id!==v){const j=inv.findIndex(s=>s?.id===v);if(j>=0){const q=inv[i];inv[i]=inv[j];inv[j]=q;}}return true;}o[k]=v;if(typeof k==='string'&&/^\d+$/.test(k)&&+k<INV_N&&(inv[k]?.id??0)!==v)inv[k]=v?mk(v,fullN(v)):null;return true;}});}
function clearInv(){inv.fill(null);worn.fill(null);off[0]=null;}
