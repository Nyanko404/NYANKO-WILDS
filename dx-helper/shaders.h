/* 執行時以 d3dcompiler 編譯的著色器 */
static const char*HLSL=R"H(
cbuffer C:register(b0){
 row_major float4x4 uPrev;      // 這一幀的裁切座標 → 上一幀（含鏡頭移動）
 row_major float4x4 uPrevSky;   // 只有轉動，給天空用
 row_major float4x4 uWarp;      // 新視角方向 → 算圖當下的方向（前 3×3）
 uint2 uR;uint2 uO;             // 算圖解析度、圖塊起點
 float2 uJ;float2 uTan;         // 抖動（像素，y 向下）、半視角正切
 uint2 uOut;float uSharp;float uWarpOn;
 float uHand;float uFade;float uSwap;float uPad;
 int4 uLay;};                   // 畫布寬、內容高、切段：正數是橫排後切成幾段疊起來，負數是直排後切成幾欄
Texture2D<float4> tA:register(t0);Texture2D<float> tD:register(t1);Texture2D<float4> tU:register(t2);
SamplerState sL:register(s0);
RWTexture2D<unorm float4> oC:register(u0);RWTexture2D<float> oD:register(u1);RWTexture2D<float2> oM:register(u2);
uint3 b3(float4 c){return uint3(round(saturate(c.rgb)*255.));}
/* 第 k 塊的 p 在圖集的哪裡（和 08_zz_dx.js 的 dxPack 互為反運算） */
float4 at(uint k,uint2 p){if(uLay.z>0){p.x+=k*uR.x;uint s=p.x/uint(uLay.x);p.x-=s*uint(uLay.x);p.y+=s*uR.y;}else{p.y+=k*uR.y;uint s=p.y/uint(uLay.y);p.y-=s*uint(uLay.y);p.x+=s*uR.x;}return tA.Load(int3(uO+p,0));}
[numthreads(8,8,1)]void unpack(uint3 id:SV_DispatchThreadID){
 uint2 p=id.xy;if(any(p>=uR))return;
 oC[p]=float4(at(0,p).rgb,1);
 uint3 d=b3(at(1,p)),m=b3(at(2,p));
 float z=float(d.x*65536+d.y*256+d.z)/16777215.;oD[p]=z;
 uint mv=m.x*65536+m.y*256+m.z;
 if(mv){float2 s=(float2(mv>>12,mv&4095)-2048.)/2047.;oM[p]=sign(s)*s*s*.5;}
 else{float2 uv=(float2(p)+.5-uJ)/float2(uR);float4 c=float4(uv.x*2-1,1-uv.y*2,z,1),q=mul(c,z>=1?uPrevSky:uPrev);
  oM[p]=q.w>1e-5?float2(q.x/q.w*.5+.5,.5-q.y/q.w*.5)-uv:float2(0,0);}
}
struct V{float4 p:SV_Position;float2 uv:T;};
V vs(uint i:SV_VertexID){V o;o.uv=float2((i<<1)&2,i&2);o.p=float4(o.uv*float2(2,-2)+float2(-1,1),0,1);return o;}
bool hand(float2 uv){return uHand>.5&&tD.Load(int3(uint2(saturate(uv)*float2(uR)*.99999),0))<.3;}
/* 延遲補正：用最新的滑鼠位置，把畫面轉到現在的視角；手上的武器不動 */
float2 warp(float2 uv){
 if(uWarpOn<.5||hand(uv))return uv;
 float3 d=mul(float3((uv.x*2-1)*uTan.x,(1-uv.y*2)*uTan.y,-1),(float3x3)uWarp);if(d.z>-.05)return uv;
 float2 q=float2(d.x/-d.z/uTan.x*.5+.5,.5-d.y/-d.z/uTan.y*.5);
 q=clamp(q,.5/float2(uOut),1-.5/float2(uOut));return hand(q)?uv:q;}
float3 S(float2 uv){return saturate(tU.SampleLevel(sL,uv,0).rgb);}
float4 scene(V i):SV_Target{
 float2 uv=warp(i.uv),t=1./float2(uOut);float3 e=S(uv);
 if(uSharp>.001){float3 b=S(uv-float2(0,t.y)),d=S(uv-float2(t.x,0)),f=S(uv+float2(t.x,0)),h=S(uv+float2(0,t.y)),mn=min(min(b,d),min(f,h)),mx=max(max(b,d),max(f,h));
  float3 a=min(mn,e)/(4*max(mx,1e-4)),c=(1-max(mx,e))/min(4*min(mn,.9999)-4,-1e-4),l3=max(-a,c);
  float l=max(-.1875,min(max(l3.r,max(l3.g,l3.b)),0))*uSharp;e=(l*(b+d+f+h)+e)/(4*l+1);}
 if(uPad>0){float2 q=frac(i.p.xy*float2(.1031,.1030)+uSwap*.0137);q+=dot(q,q.yx+33.33);float g=frac((q.x+q.y)*q.x)+frac((q.x+q.y)*q.y+.37)-1;e+=g*(uPad*.055*(1-dot(e,float3(.2126,.7152,.0722))*.6)+.0035);}
 return float4(saturate(e)*uFade,1);}
/* 介面是預乘透明 */
float4 final(V i):SV_Target{int3 p=int3(i.p.xy,0);float4 u=tA.Load(p);return float4(tU.Load(p).rgb*(1-u.a)+u.rgb,1);}
)H";
