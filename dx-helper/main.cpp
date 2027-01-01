/* 喵境荒野 顯示程式（Direct3D 12）
   遊戲在 Electron 離屏算圖，把低解析度的顏色、深度、移動向量與介面放進同一張共用貼圖；
   這支程式讀出來，用 NVIDIA Streamline 執行 DLSS 超解析、DLSS 補幀與 Reflex，再顯示到螢幕。
   This software contains source code provided by NVIDIA Corporation. */
#define WIN32_LEAN_AND_MEAN
#define NOMINMAX
#define WIDL_EXPLICIT_AGGREGATE_RETURNS
#include <windows.h>
#include <windowsx.h>
#include <imm.h>
#include <shellapi.h>
#include <d3d12.h>
#include <d3d11_4.h>
#include <dxgi1_6.h>
#include <d3dcompiler.h>
#include <cstdio>
#include <cstdarg>
#include <cstdint>
#include <cmath>
#include <cstring>
#include <string>
#include <map>
#include <vector>
#include <deque>
#include <mutex>
#include <atomic>
#include <thread>
#include <algorithm>
#include <sl.h>
#include <sl_consts.h>
#include <sl_dlss.h>
#include "nvsal.h"
#include <nvapi.h>
#include <NvApiDriverSettings.h>
#include <sl_dlss_g.h>
#include <sl_reflex.h>
#include <sl_pcl.h>
#include "shaders.h"

/* ───── 與外殼溝通：標準輸入收指令、標準輸出送事件 ───── */
static std::mutex outMx;
static void say(const char*f,...){char b[1600];va_list a;va_start(a,f);int n=vsnprintf(b,sizeof b-2,f,a);va_end(a);if(n<0)return;n=std::min<int>(n,sizeof b-2);b[n++]='\n';std::lock_guard<std::mutex> l(outMx);DWORD w;WriteFile(GetStdHandle(STD_OUTPUT_HANDLE),b,n,&w,nullptr);}
static FILE*logF=nullptr;static std::mutex logMx;
static void lg(const char*f,...){if(!logF)return;std::lock_guard<std::mutex> l(logMx);SYSTEMTIME t;GetLocalTime(&t);fprintf(logF,"%02d:%02d:%02d.%03d ",t.wHour,t.wMinute,t.wSecond,t.wMilliseconds);va_list a;va_start(a,f);vfprintf(logF,f,a);va_end(a);fputc('\n',logF);fflush(logF);}
[[noreturn]] static void die(const char*w,HRESULT h=0){lg("停止：%s 0x%08lx",w,(unsigned long)h);say("E %s 0x%08lx",w,(unsigned long)h);TerminateProcess(GetCurrentProcess(),3);for(;;);}
#define CK(x) do{HRESULT _h=(x);if(FAILED(_h))die(#x,_h);}while(0)
static double nowMs(){static LARGE_INTEGER f=[]{LARGE_INTEGER q;QueryPerformanceFrequency(&q);return q;}();LARGE_INTEGER c;QueryPerformanceCounter(&c);return c.QuadPart*1000.0/f.QuadPart;}
template<class T>static void rel(T*&p){if(p){p->Release();p=nullptr;}}

/* ───── Streamline：動態載入，沒有它也能以一般放大顯示 ───── */
static HMODULE slm=nullptr;
#define SLF(n) static PFun_##n*p_##n=nullptr;
SLF(slInit)SLF(slShutdown)SLF(slIsFeatureSupported)SLF(slGetFeatureRequirements)SLF(slGetFeatureVersion)SLF(slEvaluateFeature)SLF(slSetTagForFrame)SLF(slSetConstants)SLF(slGetFeatureFunction)SLF(slGetNewFrameToken)SLF(slSetD3DDevice)SLF(slFreeResources)SLF(slSetFeatureLoaded)
extern "C" sl::Result slGetFeatureFunction(sl::Feature f,const char*n,void*&p){return p_slGetFeatureFunction?p_slGetFeatureFunction(f,n,p):sl::Result::eErrorNotInitialized;}
static bool hasSR=false,hasFG=false,hasRX=false;static int fgMax=0;static bool fgDyn=false;static std::string whySR="沒有 Streamline",whyFG="沒有 Streamline",whyRX="沒有 Streamline";
/* Streamline 的 slEvaluateFeature 就算 NGX 失敗也回傳成功，只能從紀錄得知；沒處理的話畫面會停在最後一張 */
static std::atomic<int> ngxBad{0};
static void slLog(sl::LogType t,const char*m){if(strstr(m,"NGX evaluate feature failed"))ngxBad++;/* 同一種訊息只記前 6 次，避免每幀寫檔 */{static std::mutex mx;static std::map<std::string,int> cnt;const char*q=strrchr(m,']');std::string k(q?q+1:m);k=k.substr(0,60);std::lock_guard<std::mutex> l(mx);int c=++cnt[k];if(c>6){if(c%1000==0)lg("[SL] 同樣的訊息已出現 %d 次：%s",c,k.c_str());return;}}if(t!=sl::LogType::eInfo||getenv("NYANKO_DX_VERBOSE")){std::string s(m);while(!s.empty()&&s.back()=='\n')s.pop_back();lg("[SL%d] %s",(int)t,s.c_str());}}
static std::string why(sl::Result r){switch(r){case sl::Result::eOk:return "";case sl::Result::eErrorDriverOutOfDate:return "顯示卡驅動程式太舊";case sl::Result::eErrorOSOutOfDate:return "Windows 版本太舊";case sl::Result::eErrorOSDisabledHWS:return "請在 Windows 設定開啟「硬體加速 GPU 排程」後重新開機";case sl::Result::eErrorNoSupportedAdapterFound:case sl::Result::eErrorAdapterNotSupported:return "這張顯示卡不支援";case sl::Result::eErrorNoPlugins:case sl::Result::eErrorMissingOrInvalidAPI:return "缺少元件";default:return "代碼 "+std::to_string((int)r);}}
static bool slStart(const std::wstring&dir){
 slm=LoadLibraryExW((dir+L"\\sl.interposer.dll").c_str(),nullptr,LOAD_WITH_ALTERED_SEARCH_PATH);if(!slm){lg("沒有 sl.interposer.dll %lu",GetLastError());return false;}
#define G(n) p_##n=(PFun_##n*)(void*)GetProcAddress(slm,#n);if(!p_##n){lg("缺少 " #n);return false;}
 G(slInit)G(slShutdown)G(slIsFeatureSupported)G(slGetFeatureRequirements)G(slGetFeatureVersion)G(slEvaluateFeature)G(slSetTagForFrame)G(slSetConstants)G(slGetFeatureFunction)G(slGetNewFrameToken)G(slSetD3DDevice)G(slFreeResources)G(slSetFeatureLoaded)
#undef G
 static const wchar_t*dirs[1];static std::wstring d=dir;dirs[0]=d.c_str();static const sl::Feature ft[]={sl::kFeatureDLSS,sl::kFeatureDLSS_G,sl::kFeatureReflex,sl::kFeaturePCL};
 sl::Preferences p{};p.showConsole=false;p.logLevel=sl::LogLevel::eDefault;p.logMessageCallback=slLog;p.pathsToPlugins=dirs;p.numPathsToPlugins=1;p.featuresToLoad=ft;p.numFeaturesToLoad=4;
 p.flags=sl::PreferenceFlags::eDisableCLStateTracking|sl::PreferenceFlags::eUseFrameBasedResourceTagging;p.engine=sl::EngineType::eCustom;p.engineVersion="1.3";p.projectId="7b1f6a52-3c0e-4a8e-9b57-2f6f0d1c9a13";p.renderAPI=sl::RenderAPI::eD3D12;
 sl::Result r=p_slInit(p,sl::kSDKVersion);lg("slInit %d",(int)r);if(r!=sl::Result::eOk){whySR=whyFG=whyRX=why(r);return false;}return true;}
static void slCaps(LUID luid){
 sl::AdapterInfo ai{};ai.deviceLUID=(uint8_t*)&luid;ai.deviceLUIDSizeInBytes=sizeof luid;
 auto q=[&](sl::Feature f,bool&ok,std::string&w){sl::Result r=p_slIsFeatureSupported(f,ai);ok=r==sl::Result::eOk;w=why(r);sl::FeatureVersion v{};p_slGetFeatureVersion(f,v);sl::FeatureRequirements q{};p_slGetFeatureRequirements(f,q);lg("功能 %u：結果 %d NGX %u.%u.%u 需要驅動 %u.%u 現有 %u.%u 旗標 0x%x",f,(int)r,v.versionNGX.major,v.versionNGX.minor,v.versionNGX.build,q.driverVersionRequired.major,q.driverVersionRequired.minor,q.driverVersionDetected.major,q.driverVersionDetected.minor,(unsigned)q.flags);};
 q(sl::kFeatureDLSS,hasSR,whySR);q(sl::kFeatureReflex,hasRX,whyRX);q(sl::kFeatureDLSS_G,hasFG,whyFG);if(hasFG&&!hasRX){hasFG=false;whyFG="需要 Reflex";}}

/* ───── NVIDIA 驅動的 DLSS 覆寫：全域若鎖定 DLAA 等模式，遊戲自己選的倍率會全部失敗 ─────
   只讀寫「本程式」的設定檔，不動全域與其他遊戲 */
template<class F>static F nvq(NvU32 id){static void*(*q)(NvU32)=nullptr;static bool t=false;if(!t){t=true;HMODULE h=LoadLibraryW(L"nvapi64.dll");if(h)q=(void*(*)(NvU32))(void*)GetProcAddress(h,"nvapi_QueryInterface");}return q?(F)q(id):nullptr;}
#define NVF(n,id) auto n=nvq<decltype(&NvAPI_##n)>(id);if(!n)return -1
static void ustr(NvAPI_UnicodeString&d,const wchar_t*s){memset(d,0,sizeof d);for(int i=0;s[i]&&i<NVAPI_UNICODE_STRING_MAX-1;i++)d[i]=(NvU16)s[i];}
/** fix=false：回傳目前生效的 DLSS 模式覆寫（3 為由遊戲決定）；fix=true：替本程式建立設定檔並改回由遊戲決定。負值為失敗 */
static int drs(bool fix){
 NVF(Initialize,0x0150e828);NVF(DRS_CreateSession,0x0694d52e);NVF(DRS_DestroySession,0xdad9cff8);NVF(DRS_LoadSettings,0x375dbd6b);NVF(DRS_SaveSettings,0xfcbc7e14);NVF(DRS_FindProfileByName,0x7e4a9a0b);NVF(DRS_CreateProfile,0xcc176068);NVF(DRS_CreateApplication,0x4347a9de);NVF(DRS_FindApplicationByName,0xeee566b2);NVF(DRS_SetSetting,0x577dd202);NVF(DRS_GetSetting,0x73bf8338);NVF(DRS_GetBaseProfile,0xda8466a0);
 NvAPI_Status e=Initialize();if(e!=NVAPI_OK){lg("NVAPI 初始化 %d",(int)e);return -2;}
 NvDRSSessionHandle h=nullptr;NvDRSProfileHandle p=nullptr;if((e=DRS_CreateSession(&h))!=NVAPI_OK||(e=DRS_LoadSettings(h))!=NVAPI_OK){lg("讀取驅動設定 %d",(int)e);if(h)DRS_DestroySession(h);return -3;}
 static NVDRS_APPLICATION a;static NVDRS_SETTING t;memset(&a,0,sizeof a);a.version=NVDRS_APPLICATION_VER;NvAPI_UnicodeString exe,nm;ustr(exe,L"nyanko-dx.exe");ustr(nm,L"NYANKO WILDS");
 bool own=DRS_FindApplicationByName(h,exe,&p,&a)==NVAPI_OK&&p;int v=3;
 auto get=[&](NvDRSProfileHandle q,NvU32 id,int def){memset(&t,0,sizeof t);t.version=NVDRS_SETTING_VER;return DRS_GetSetting(h,q,id,&t)==NVAPI_OK&&t.settingType==NVDRS_DWORD_TYPE?(int)t.u32CurrentValue:def;};
 if(!fix){if(own)v=get(p,NGX_DLSS_SR_MODE_ID,3);else if(DRS_GetBaseProfile(h,&p)==NVAPI_OK)v=get(p,NGX_DLSS_SR_MODE_ID,3);lg("驅動的 DLSS 模式覆寫：%d（%s）",v,own?"本程式":"全域");DRS_DestroySession(h);return v;}
 if(!own&&DRS_FindProfileByName(h,nm,&p)!=NVAPI_OK){static NVDRS_PROFILE d;memset(&d,0,sizeof d);d.version=NVDRS_PROFILE_VER;memcpy(d.profileName,nm,sizeof nm);if((e=DRS_CreateProfile(h,&d,&p))!=NVAPI_OK)lg("建立設定檔 %d",(int)e);}
 if(e==NVAPI_OK&&!own){memset(&a,0,sizeof a);a.version=NVDRS_APPLICATION_VER;memcpy(a.appName,exe,sizeof exe);memcpy(a.userFriendlyName,nm,sizeof nm);if((e=DRS_CreateApplication(h,p,&a))!=NVAPI_OK)lg("加入程式 %d",(int)e);}
 if(e==NVAPI_OK){memset(&t,0,sizeof t);t.version=NVDRS_SETTING_VER;t.settingId=NGX_DLSS_SR_MODE_ID;t.settingType=NVDRS_DWORD_TYPE;t.settingLocation=NVDRS_CURRENT_PROFILE_LOCATION;t.u32CurrentValue=NGX_DLSS_SR_MODE_NGX_DLSS_SR_MODE_SNIPPET_CONTROLLED;if((e=DRS_SetSetting(h,p,&t))!=NVAPI_OK)lg("寫入設定 %d",(int)e);else if((e=DRS_SaveSettings(h))!=NVAPI_OK)lg("儲存設定 %d",(int)e);}
 DRS_DestroySession(h);lg("本程式的 DLSS 改由遊戲決定：%s",e==NVAPI_OK?"完成":"失敗");return e==NVAPI_OK?3:-4;}

/* ───── 遊戲每幀附在畫面裡的資料（一像素存 3 個位元組）───── */
struct Meta{float magic,n,RW,RH,W,H,jx,jy,play,reset,znear,zfar,tanX,tanY,hand,sharp,fg,rx,warp,vsync,cap,kx,ky,pitch,sumX,sumY,pMax,fade,ck0,ck1;float eyeHi[3],eyeLo[3];float right[3],up[3],fwd[3];float vp[16],proj[16];float pad[3],lay[3];/* 三塊圖的排法：畫布寬、內容高、切段（見 shaders.h） */float pad2[37];};
static_assert(sizeof(Meta)==480,"meta");
#define MAGIC 20261.f
/* 4×4（列向量右乘；與 three.js 的記憶體排列相同） */
struct M4{double m[16];};
static M4 mul(const M4&a,const M4&b){M4 r;for(int i=0;i<4;i++)for(int j=0;j<4;j++){double s=0;for(int k=0;k<4;k++)s+=a.m[i*4+k]*b.m[k*4+j];r.m[i*4+j]=s;}return r;}
static M4 inv(const M4&A){double a[4][8]={};for(int i=0;i<4;i++){for(int j=0;j<4;j++)a[i][j]=A.m[i*4+j];a[i][4+i]=1;}for(int c=0;c<4;c++){int p=c;for(int r=c+1;r<4;r++)if(fabs(a[r][c])>fabs(a[p][c]))p=r;if(p!=c)for(int k=0;k<8;k++)std::swap(a[p][k],a[c][k]);double d=a[c][c];if(fabs(d)<1e-300)d=1e-300;for(int k=0;k<8;k++)a[c][k]/=d;for(int r=0;r<4;r++)if(r!=c){double f=a[r][c];for(int k=0;k<8;k++)a[r][k]-=f*a[c][k];}}M4 r;for(int i=0;i<4;i++)for(int j=0;j<4;j++)r.m[i*4+j]=a[i][4+j];return r;}
static M4 toM(const float*f){M4 r;for(int i=0;i<16;i++)r.m[i]=f[i];return r;}
static void put(float*d,const M4&s){for(int i=0;i<16;i++)d[i]=(float)s.m[i];}
static sl::float4x4 slM(const M4&s){sl::float4x4 r;for(int i=0;i<4;i++)r.setRow(i,{(float)s.m[i*4],(float)s.m[i*4+1],(float)s.m[i*4+2],(float)s.m[i*4+3]});return r;}

/* ───── 視窗與輸入 ───── */
static HWND wnd=nullptr;static int SW=0,SH=0,HZ=60;static std::atomic<bool> quit{false},locked{false},focus{true};static std::atomic<int64_t> rawX{0},rawY{0};static int64_t sentX=0,sentY=0;static HANDLE evt=nullptr;static bool windowed=false;static HCURSOR curNow=nullptr;static std::atomic<int> curWant{0};
#define WM_LOCK (WM_APP+1)
#define WM_CUR (WM_APP+2)
#define WM_IMEON (WM_APP+3)
static void flushMouse(){int64_t x=rawX,y=rawY;if(x!=sentX||y!=sentY){say("M %lld %lld",(long long)(x-sentX),(long long)(y-sentY));sentX=x;sentY=y;}}
static void clip(bool on){if(on){RECT r;GetClientRect(wnd,&r);POINT c{r.right/2,r.bottom/2};ClientToScreen(wnd,&c);RECT k{c.x,c.y,c.x+1,c.y+1};SetCursorPos(c.x,c.y);ClipCursor(&k);}else ClipCursor(nullptr);}
static LRESULT CALLBACK proc(HWND h,UINT m,WPARAM w,LPARAM l){
 switch(m){
 case WM_INPUT:{RAWINPUT r;UINT n=sizeof r;if(locked&&GetRawInputData((HRAWINPUT)l,RID_INPUT,&r,&n,sizeof(RAWINPUTHEADER))!=(UINT)-1&&r.header.dwType==RIM_TYPEMOUSE&&!(r.data.mouse.usFlags&MOUSE_MOVE_ABSOLUTE)){rawX+=r.data.mouse.lLastX;rawY+=r.data.mouse.lLastY;SetEvent(evt);}break;}
 case WM_MOUSEMOVE:if(!locked)say("P %d %d %u",GET_X_LPARAM(l),GET_Y_LPARAM(l),(unsigned)(w&0x13));return 0;
 case WM_LBUTTONDOWN:case WM_RBUTTONDOWN:case WM_MBUTTONDOWN:case WM_LBUTTONUP:case WM_RBUTTONUP:case WM_MBUTTONUP:{int b=m==WM_LBUTTONDOWN||m==WM_LBUTTONUP?0:m==WM_MBUTTONDOWN||m==WM_MBUTTONUP?1:2;bool dn=m==WM_LBUTTONDOWN||m==WM_RBUTTONDOWN||m==WM_MBUTTONDOWN;if(dn)SetCapture(h);else if(!(w&0x13))ReleaseCapture();flushMouse();say("B %d %d %d %d",b,dn?1:0,GET_X_LPARAM(l),GET_Y_LPARAM(l));return 0;}
 case WM_MOUSEWHEEL:{POINT p{GET_X_LPARAM(l),GET_Y_LPARAM(l)};ScreenToClient(h,&p);say("W %d %ld %ld",GET_WHEEL_DELTA_WPARAM(w),p.x,p.y);return 0;}
 case WM_KEYDOWN:case WM_SYSKEYDOWN:case WM_KEYUP:case WM_SYSKEYUP:{bool dn=m==WM_KEYDOWN||m==WM_SYSKEYDOWN;if(m==WM_SYSKEYDOWN&&w==VK_F4){PostMessageW(h,WM_CLOSE,0,0);return 0;}
  /* 中文等輸入法會把按鍵換成 VK_PROCESSKEY；鎖定滑鼠時仍照掃描碼送出，角色才會動 */if(w==VK_PROCESSKEY){if(!locked)break;w=MapVirtualKeyW((UINT)((l>>16)&255),MAPVK_VSC_TO_VK);}unsigned st=(GetKeyState(VK_SHIFT)<0?1:0)|(GetKeyState(VK_CONTROL)<0?2:0)|(GetKeyState(VK_MENU)<0?4:0);say("K %d %u %u %d %d %u",dn?1:0,(unsigned)w,(unsigned)((l>>16)&255),(int)((l>>24)&1),dn?(int)((l>>30)&1):0,st);if(m==WM_SYSKEYDOWN||m==WM_SYSKEYUP)return 0;break;}
 case WM_SYSCHAR:return 0;
 case WM_CHAR:if(w>=32&&w!=127&&!locked)say("H %u",(unsigned)w);return 0;
 case WM_SETFOCUS:focus=true;say("F 1");return 0;
 case WM_KILLFOCUS:focus=false;if(locked){locked=false;clip(false);while(ShowCursor(TRUE)<0);}say("F 0");return 0;
 /* 只有文字欄位在輸入時才開輸入法，其餘時間按鍵直接給遊戲 */case WM_IMEON:if(w)ImmAssociateContextEx(h,nullptr,IACE_DEFAULT);else ImmAssociateContext(h,nullptr);return 0;
 case WM_LOCK:{if(w)ImmAssociateContext(h,nullptr);bool on=w&&GetFocus()==h;if(on!=locked){flushMouse();locked=on;clip(on);if(on)while(ShowCursor(FALSE)>=0);else while(ShowCursor(TRUE)<0);}if(w&&!on)say("F 0");return 0;}
 case WM_CUR:{const LPCWSTR id=w==1?(LPCWSTR)IDC_HAND:w==2?(LPCWSTR)IDC_IBEAM:(LPCWSTR)IDC_ARROW;curNow=LoadCursorW(nullptr,id);if(!locked)SetCursor(curNow);return 0;}
 case WM_SETCURSOR:if(LOWORD(l)==HTCLIENT){SetCursor(locked?nullptr:curNow);return TRUE;}break;
 case WM_ERASEBKGND:return 1;
 case WM_PAINT:ValidateRect(h,nullptr);return 0;
 case WM_SYSCOMMAND:if((w&0xfff0)==SC_SCREENSAVE||(w&0xfff0)==SC_MONITORPOWER||(w&0xfff0)==SC_KEYMENU)return 0;break;
 case WM_SIZE:SetEvent(evt);return 0;
 case WM_CLOSE:say("X");return 0;
 case WM_DESTROY:PostQuitMessage(0);return 0;}
 return DefWindowProcW(h,m,w,l);}

/* ───── 收到的畫面 ───── */
struct Job{int id;HANDLE h;};static std::mutex jobMx;static std::deque<Job> jobs;static HANDLE parent=nullptr;
static void reader(){
 std::string buf;char b[4096];DWORD n;HANDLE in=GetStdHandle(STD_INPUT_HANDLE);
 while(ReadFile(in,b,sizeof b,&n,nullptr)&&n){buf.append(b,n);size_t p;while((p=buf.find('\n'))!=std::string::npos){std::string s=buf.substr(0,p);buf.erase(0,p+1);
   if(s[0]=='F'){int id;unsigned long long h;if(sscanf(s.c_str(),"F %d %llx",&id,&h)==2){HANDLE d=nullptr;if(!parent||!DuplicateHandle(parent,(HANDLE)(uintptr_t)h,GetCurrentProcess(),&d,0,FALSE,DUPLICATE_SAME_ACCESS)){static int e=0;if(e++<5)lg("複製貼圖控制代碼失敗 %lu",GetLastError());say("R %d",id);continue;}{std::lock_guard<std::mutex> l(jobMx);jobs.push_back({id,d});}SetEvent(evt);}}
   else if(s[0]=='L')PostMessageW(wnd,WM_LOCK,s.size()>2&&s[2]=='1',0);
   else if(s[0]=='I')PostMessageW(wnd,WM_IMEON,s.size()>2&&s[2]=='1',0);
   else if(s[0]=='C')PostMessageW(wnd,WM_CUR,s.size()>2?s[2]-'0':0,0);
   else if(s[0]=='Q'){quit=true;SetEvent(evt);PostMessageW(wnd,WM_NULL,0,0);}
 }}
 quit=true;SetEvent(evt);PostMessageW(wnd,WM_NULL,0,0);}/* 外殼結束時一起結束 */

/* ───── D3D12 ───── */
#define NF 3
static IDXGIFactory6*fac=nullptr;static IDXGIAdapter1*ada=nullptr;static ID3D12Device*dev=nullptr;static ID3D12CommandQueue*que=nullptr;static ID3D12GraphicsCommandList*cl=nullptr;static ID3D12CommandAllocator*al[NF];static ID3D12Fence*fen=nullptr;static uint64_t fv=0,fAt[NF]={};static HANDLE fEv=nullptr;static IDXGISwapChain3*sc=nullptr;static ID3D12Resource*bb[NF];static ID3D12DescriptorHeap*hS=nullptr,*hR=nullptr;static UINT dS=0,dR=0;static ID3D12RootSignature*rs=nullptr;static ID3D12PipelineState*psU=nullptr,*psS=nullptr,*psF=nullptr;static ID3D12Resource*cbR=nullptr;static uint8_t*cbP=nullptr;static bool tear=false;
static ID3D11Device5*d11=nullptr;static ID3D11DeviceContext4*c11=nullptr;static ID3D11Fence*f11=nullptr;static ID3D12Fence*f12=nullptr;static uint64_t sv=0;static HANDLE sEv=nullptr;static ID3D11Texture2D*stg=nullptr;
struct Tex{ID3D12Resource*r=nullptr;D3D12_RESOURCE_STATES s=D3D12_RESOURCE_STATE_COMMON;UINT w=0,h=0;DXGI_FORMAT f=DXGI_FORMAT_UNKNOWN;};
struct Atl{Tex t;ID3D11Texture2D*x=nullptr;};static Atl atl[NF];static int ai=0;
static Tex tC,tD,tM,tUp,tH,tUI;
static void waitF(uint64_t v){if(fen->GetCompletedValue()<v){CK(fen->SetEventOnCompletion(v,fEv));WaitForSingleObject(fEv,3000);}}
static void idle(){fv++;CK(que->Signal(fen,fv));waitF(fv);}
static void mk(Tex&t,UINT w,UINT h,DXGI_FORMAT f,D3D12_RESOURCE_FLAGS fl,const wchar_t*nm,bool sh=false){
 if(t.r&&t.w==w&&t.h==h&&t.f==f)return;rel(t.r);D3D12_HEAP_PROPERTIES hp{};hp.Type=D3D12_HEAP_TYPE_DEFAULT;D3D12_RESOURCE_DESC d{};d.Dimension=D3D12_RESOURCE_DIMENSION_TEXTURE2D;d.Width=w;d.Height=h;d.DepthOrArraySize=1;d.MipLevels=1;d.Format=f;d.SampleDesc.Count=1;d.Flags=fl;
 HRESULT r=dev->CreateCommittedResource(&hp,sh?D3D12_HEAP_FLAG_SHARED:D3D12_HEAP_FLAG_NONE,&d,D3D12_RESOURCE_STATE_COMMON,nullptr,IID_ID3D12Resource,(void**)&t.r);if(FAILED(r))die("建立貼圖",r);t.r->SetName(nm);t.w=w;t.h=h;t.f=f;t.s=D3D12_RESOURCE_STATE_COMMON;}
static void to(Tex&t,D3D12_RESOURCE_STATES s){if(t.s==s){if(s==D3D12_RESOURCE_STATE_UNORDERED_ACCESS){D3D12_RESOURCE_BARRIER b{};b.Type=D3D12_RESOURCE_BARRIER_TYPE_UAV;b.UAV.pResource=t.r;cl->ResourceBarrier(1,&b);}return;}D3D12_RESOURCE_BARRIER b{};b.Type=D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;b.Transition.pResource=t.r;b.Transition.Subresource=D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;b.Transition.StateBefore=t.s;b.Transition.StateAfter=s;cl->ResourceBarrier(1,&b);t.s=s;}
static D3D12_CPU_DESCRIPTOR_HANDLE cpu(ID3D12DescriptorHeap*h,UINT i,UINT d){D3D12_CPU_DESCRIPTOR_HANDLE a;h->GetCPUDescriptorHandleForHeapStart(&a);a.ptr+=(SIZE_T)i*d;return a;}
static D3D12_GPU_DESCRIPTOR_HANDLE gpu(UINT i){D3D12_GPU_DESCRIPTOR_HANDLE a;hS->GetGPUDescriptorHandleForHeapStart(&a);a.ptr+=(UINT64)i*dS;return a;}
static void srv(UINT i,const Tex&t){D3D12_SHADER_RESOURCE_VIEW_DESC d{};d.Format=t.r?t.f:DXGI_FORMAT_R8G8B8A8_UNORM;d.ViewDimension=D3D12_SRV_DIMENSION_TEXTURE2D;d.Shader4ComponentMapping=D3D12_DEFAULT_SHADER_4_COMPONENT_MAPPING;d.Texture2D.MipLevels=1;dev->CreateShaderResourceView(t.r,&d,cpu(hS,i,dS));}
static void uav(UINT i,const Tex&t){D3D12_UNORDERED_ACCESS_VIEW_DESC d{};d.Format=t.f;d.ViewDimension=D3D12_UAV_DIMENSION_TEXTURE2D;dev->CreateUnorderedAccessView(t.r,nullptr,&d,cpu(hS,i,dS));}
static ID3DBlob*comp(const char*e,const char*t){ID3DBlob*b=nullptr,*er=nullptr;HRESULT r=D3DCompile(HLSL,strlen(HLSL),nullptr,nullptr,nullptr,e,t,D3DCOMPILE_OPTIMIZATION_LEVEL3,0,&b,&er);if(FAILED(r)){lg("%s: %s",e,er?(char*)er->GetBufferPointer():"?");die("編譯著色器",r);}rel(er);return b;}
struct Cb{float prev[16],sky[16],warp[16];uint32_t R[2],O[2];float J[2],T[2];uint32_t Out[2];float sharp,warpOn,hand,fade,swap,pad;int32_t lay[4];};
#define CBS 512
static bool anyGpu=false;

static void initGpu(const std::wstring&dir){
 bool sl=!getenv("NYANKO_DX_NOSL")&&slStart(dir);
 typedef HRESULT(WINAPI*PF)(UINT,REFIID,void**);typedef HRESULT(WINAPI*PD)(IUnknown*,D3D_FEATURE_LEVEL,REFIID,void**);
 PF cf=(PF)(void*)GetProcAddress(sl?slm:LoadLibraryW(L"dxgi.dll"),"CreateDXGIFactory2");PD cd=(PD)(void*)GetProcAddress(sl?slm:LoadLibraryW(L"d3d12.dll"),"D3D12CreateDevice");if(!cf||!cd)die("找不到 Direct3D 12");
 CK(cf(0,IID_IDXGIFactory6,(void**)&fac));
 for(UINT i=0;SUCCEEDED(fac->EnumAdapterByGpuPreference(i,DXGI_GPU_PREFERENCE_HIGH_PERFORMANCE,IID_IDXGIAdapter1,(void**)&ada));i++){DXGI_ADAPTER_DESC1 d;ada->GetDesc1(&d);char nm[256];WideCharToMultiByte(CP_UTF8,0,d.Description,-1,nm,256,nullptr,nullptr);lg("顯示卡 %u：%s %04x %llu MB",i,nm,d.VendorId,(unsigned long long)(d.DedicatedVideoMemory>>20));if(d.VendorId==0x10DE||anyGpu){if(sl)slCaps(d.AdapterLuid);say("G %s",nm);break;}rel(ada);}
 if(!ada)die("沒有 NVIDIA 顯示卡");
 CK(cd(ada,anyGpu?D3D_FEATURE_LEVEL_11_0:D3D_FEATURE_LEVEL_12_0,IID_ID3D12Device,(void**)&dev));if(sl)p_slSetD3DDevice(dev);
 BOOL t=FALSE;if(SUCCEEDED(fac->CheckFeatureSupport(DXGI_FEATURE_PRESENT_ALLOW_TEARING,&t,sizeof t)))tear=t;
 if(hasFG){sl::DLSSGState s{};if(slDLSSGGetState(sl::ViewportHandle(0),s,nullptr)==sl::Result::eOk){fgMax=std::max(1,(int)s.numFramesToGenerateMax);fgDyn=s.bIsDynamicMFGSupported==sl::Boolean::eTrue;}else fgMax=1;lg("補幀上限 %d 倍，動態補幀 %d",fgMax+1,fgDyn);}
/* 各模式的建議解析度交給遊戲使用；尺寸不在允許範圍內時 NGX 會拒絕執行 */
 std::string opt;int ov=3;if(hasSR){ov=drs(false);const sl::DLSSMode md[]={sl::DLSSMode::eMaxQuality,sl::DLSSMode::eBalanced,sl::DLSSMode::eMaxPerformance,sl::DLSSMode::eUltraPerformance};for(auto m:md){sl::DLSSOptions o{};o.mode=m;o.outputWidth=SW;o.outputHeight=SH;o.colorBuffersHDR=sl::Boolean::eFalse;sl::DLSSOptimalSettings q{};sl::Result r=slDLSSGetOptimalSettings(o,q);lg("DLSS 模式 %d 建議 %u×%u 範圍 %u×%u～%u×%u：%d",(int)m,q.optimalRenderWidth,q.optimalRenderHeight,q.renderWidthMin,q.renderHeightMin,q.renderWidthMax,q.renderHeightMax,(int)r);if(r==sl::Result::eOk&&q.optimalRenderWidth>=16){char b[96];snprintf(b,sizeof b,"%s[%d,%u,%u]",opt.empty()?"":",",(int)m,q.optimalRenderWidth,q.optimalRenderHeight);opt+=b;}}}
 say("I {\"opt\":[%s],\"ov\":%d,\"dlss\":%d,\"fg\":%d,\"fgMax\":%d,\"fgDyn\":%d,\"reflex\":%d,\"tear\":%d,\"whySR\":\"%s\",\"whyFG\":\"%s\",\"whyRX\":\"%s\",\"w\":%d,\"h\":%d,\"hz\":%d}",opt.c_str(),ov,hasSR,hasFG,fgMax,fgDyn,hasRX,tear,whySR.c_str(),whyFG.c_str(),whyRX.c_str(),SW,SH,HZ);}

/** 建立交換鏈。補幀元件只要載入，就算關著也會多一條佇列、一次整張複製與跨佇列同步，所以沒補幀時要卸載並重建（Streamline 補幀指南 18.0） */
static bool swFg=true;static double fgIdle=0;
static void mkSwap(bool fg){
 if(sc){idle();for(auto&b:bb)rel(b);rel(sc);}
 if(hasFG&&fg!=swFg){sl::Result r=p_slSetFeatureLoaded(sl::kFeatureDLSS_G,fg);lg("補幀元件%s → %d",fg?"載入":"卸載",(int)r);if(r==sl::Result::eOk)swFg=fg;else if(fg){hasFG=false;whyFG="補幀元件無法載入";}}
 DXGI_SWAP_CHAIN_DESC1 sd{};sd.Width=SW;sd.Height=SH;sd.Format=DXGI_FORMAT_R8G8B8A8_UNORM;sd.SampleDesc.Count=1;sd.BufferUsage=DXGI_USAGE_RENDER_TARGET_OUTPUT;sd.BufferCount=NF;sd.SwapEffect=DXGI_SWAP_EFFECT_FLIP_DISCARD;sd.Scaling=DXGI_SCALING_STRETCH;sd.Flags=tear?DXGI_SWAP_CHAIN_FLAG_ALLOW_TEARING:0;IDXGISwapChain1*s1=nullptr;CK(fac->CreateSwapChainForHwnd(que,wnd,&sd,nullptr,nullptr,&s1));fac->MakeWindowAssociation(wnd,DXGI_MWA_NO_ALT_ENTER|DXGI_MWA_NO_WINDOW_CHANGES);CK(s1->QueryInterface(IID_IDXGISwapChain3,(void**)&sc));rel(s1);
 for(UINT i=0;i<NF;i++){CK(sc->GetBuffer(i,IID_ID3D12Resource,(void**)&bb[i]));dev->CreateRenderTargetView(bb[i],nullptr,cpu(hR,i,dR));}}
/* 分段計時：顯示卡花在拆解畫面、DLSS、合成輸出的毫秒數，以及處理器各段等待 */
static ID3D12QueryHeap*tq=nullptr;static ID3D12Resource*tqR=nullptr;static uint64_t*tqP=nullptr;static double tqK=0;static bool tqOn[NF]={};static double gT[3]={},cT[4]={};static int gN=0,cN=0;
static void tqInit(){UINT64 f=0;if(FAILED(que->GetTimestampFrequency(&f))||!f)return;D3D12_QUERY_HEAP_DESC q{};q.Type=D3D12_QUERY_HEAP_TYPE_TIMESTAMP;q.Count=NF*4;if(FAILED(dev->CreateQueryHeap(&q,IID_ID3D12QueryHeap,(void**)&tq))){tq=nullptr;return;}
 D3D12_HEAP_PROPERTIES hp{};hp.Type=D3D12_HEAP_TYPE_READBACK;D3D12_RESOURCE_DESC b{};b.Dimension=D3D12_RESOURCE_DIMENSION_BUFFER;b.Width=NF*32;b.Height=1;b.DepthOrArraySize=1;b.MipLevels=1;b.SampleDesc.Count=1;b.Layout=D3D12_TEXTURE_LAYOUT_ROW_MAJOR;if(FAILED(dev->CreateCommittedResource(&hp,D3D12_HEAP_FLAG_NONE,&b,D3D12_RESOURCE_STATE_COPY_DEST,nullptr,IID_ID3D12Resource,(void**)&tqR))||FAILED(tqR->Map(0,nullptr,(void**)&tqP))){rel(tq);tqP=nullptr;return;}tqK=1000.0/(double)f;}
static void tqAt(int f,int k){if(tq)cl->EndQuery(tq,D3D12_QUERY_TYPE_TIMESTAMP,f*4+k);}
/** 這一格上次的繪圖已經做完，讀回結果 */
static void tqGet(int f){if(!tq||!tqOn[f])return;tqOn[f]=false;const uint64_t*t=tqP+f*4;if(t[0]&&t[1]>=t[0]&&t[2]>=t[1]&&t[3]>=t[2]){for(int i=0;i<3;i++)gT[i]+=(double)(t[i+1]-t[i])*tqK;gN++;}}

static void initPipe(){
 D3D12_COMMAND_QUEUE_DESC q{};q.Type=D3D12_COMMAND_LIST_TYPE_DIRECT;q.Priority=D3D12_COMMAND_QUEUE_PRIORITY_HIGH;CK(dev->CreateCommandQueue(&q,IID_ID3D12CommandQueue,(void**)&que));
 for(auto&a:al)CK(dev->CreateCommandAllocator(D3D12_COMMAND_LIST_TYPE_DIRECT,IID_ID3D12CommandAllocator,(void**)&a));CK(dev->CreateCommandList(0,D3D12_COMMAND_LIST_TYPE_DIRECT,al[0],nullptr,IID_ID3D12GraphicsCommandList,(void**)&cl));cl->Close();
 CK(dev->CreateFence(0,D3D12_FENCE_FLAG_NONE,IID_ID3D12Fence,(void**)&fen));fEv=CreateEventW(nullptr,FALSE,FALSE,nullptr);sEv=CreateEventW(nullptr,FALSE,FALSE,nullptr);
 D3D12_DESCRIPTOR_HEAP_DESC h{};h.Type=D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV;h.NumDescriptors=NF*24;h.Flags=D3D12_DESCRIPTOR_HEAP_FLAG_SHADER_VISIBLE;CK(dev->CreateDescriptorHeap(&h,IID_ID3D12DescriptorHeap,(void**)&hS));h.Type=D3D12_DESCRIPTOR_HEAP_TYPE_RTV;h.NumDescriptors=NF+NF;h.Flags=D3D12_DESCRIPTOR_HEAP_FLAG_NONE;CK(dev->CreateDescriptorHeap(&h,IID_ID3D12DescriptorHeap,(void**)&hR));dS=dev->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_CBV_SRV_UAV);dR=dev->GetDescriptorHandleIncrementSize(D3D12_DESCRIPTOR_HEAP_TYPE_RTV);
 D3D12_DESCRIPTOR_RANGE r[2]{};r[0].RangeType=D3D12_DESCRIPTOR_RANGE_TYPE_SRV;r[0].NumDescriptors=3;r[1].RangeType=D3D12_DESCRIPTOR_RANGE_TYPE_UAV;r[1].NumDescriptors=3;D3D12_ROOT_PARAMETER p[3]{};p[0].ParameterType=D3D12_ROOT_PARAMETER_TYPE_CBV;for(int i=0;i<2;i++){p[i+1].ParameterType=D3D12_ROOT_PARAMETER_TYPE_DESCRIPTOR_TABLE;p[i+1].DescriptorTable.NumDescriptorRanges=1;p[i+1].DescriptorTable.pDescriptorRanges=&r[i];}
 D3D12_STATIC_SAMPLER_DESC s{};s.Filter=D3D12_FILTER_MIN_MAG_MIP_LINEAR;s.AddressU=s.AddressV=s.AddressW=D3D12_TEXTURE_ADDRESS_MODE_CLAMP;s.MaxLOD=D3D12_FLOAT32_MAX;D3D12_ROOT_SIGNATURE_DESC rd{};rd.NumParameters=3;rd.pParameters=p;rd.NumStaticSamplers=1;rd.pStaticSamplers=&s;
 typedef HRESULT(WINAPI*PS)(const D3D12_ROOT_SIGNATURE_DESC*,D3D_ROOT_SIGNATURE_VERSION,ID3DBlob**,ID3DBlob**);PS sr=(PS)(void*)GetProcAddress(LoadLibraryW(L"d3d12.dll"),"D3D12SerializeRootSignature");ID3DBlob*b=nullptr,*e=nullptr;CK(sr(&rd,D3D_ROOT_SIGNATURE_VERSION_1,&b,&e));CK(dev->CreateRootSignature(0,b->GetBufferPointer(),b->GetBufferSize(),IID_ID3D12RootSignature,(void**)&rs));rel(b);
 {ID3DBlob*c=comp("unpack","cs_5_1");D3D12_COMPUTE_PIPELINE_STATE_DESC d{};d.pRootSignature=rs;d.CS={c->GetBufferPointer(),c->GetBufferSize()};CK(dev->CreateComputePipelineState(&d,IID_ID3D12PipelineState,(void**)&psU));rel(c);}
 ID3DBlob*v=comp("vs","vs_5_1");for(int i=0;i<2;i++){ID3DBlob*c=comp(i?"final":"scene","ps_5_1");D3D12_GRAPHICS_PIPELINE_STATE_DESC d{};d.pRootSignature=rs;d.VS={v->GetBufferPointer(),v->GetBufferSize()};d.PS={c->GetBufferPointer(),c->GetBufferSize()};for(auto&x:d.BlendState.RenderTarget)x.RenderTargetWriteMask=15;d.SampleMask=~0u;d.RasterizerState.FillMode=D3D12_FILL_MODE_SOLID;d.RasterizerState.CullMode=D3D12_CULL_MODE_NONE;d.PrimitiveTopologyType=D3D12_PRIMITIVE_TOPOLOGY_TYPE_TRIANGLE;d.NumRenderTargets=1;d.RTVFormats[0]=DXGI_FORMAT_R8G8B8A8_UNORM;d.SampleDesc.Count=1;CK(dev->CreateGraphicsPipelineState(&d,IID_ID3D12PipelineState,(void**)(i?&psF:&psS)));rel(c);}rel(v);
 D3D12_HEAP_PROPERTIES hp{};hp.Type=D3D12_HEAP_TYPE_UPLOAD;D3D12_RESOURCE_DESC bd{};bd.Dimension=D3D12_RESOURCE_DIMENSION_BUFFER;bd.Width=CBS*NF;bd.Height=1;bd.DepthOrArraySize=1;bd.MipLevels=1;bd.SampleDesc.Count=1;bd.Layout=D3D12_TEXTURE_LAYOUT_ROW_MAJOR;CK(dev->CreateCommittedResource(&hp,D3D12_HEAP_FLAG_NONE,&bd,D3D12_RESOURCE_STATE_GENERIC_READ,nullptr,IID_ID3D12Resource,(void**)&cbR));D3D12_RANGE no{0,0};CK(cbR->Map(0,&no,(void**)&cbP));
#ifdef DXTEST
 for(UINT i=0;i<NF;i++){Tex t;mk(t,SW,SH,DXGI_FORMAT_R8G8B8A8_UNORM,D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET,L"bb");bb[i]=t.r;dev->CreateRenderTargetView(bb[i],nullptr,cpu(hR,i,dR));}
#else
 mkSwap(false);/* 先不載入補幀，真的要補幀時才換 */
#endif
#ifdef SWAPTEST
 return;/* 模擬環境沒有共用圍欄 */
#endif
 tqInit();
 /* 開啟共用貼圖用的 D3D11 裝置（與官方離屏範例相同的做法），用圍欄與 D3D12 同步 */
 ID3D11Device*d0=nullptr;ID3D11DeviceContext*c0=nullptr;D3D_FEATURE_LEVEL lv=D3D_FEATURE_LEVEL_11_1;HRESULT hr=D3D11CreateDevice(ada,D3D_DRIVER_TYPE_UNKNOWN,nullptr,D3D11_CREATE_DEVICE_BGRA_SUPPORT,&lv,1,D3D11_SDK_VERSION,&d0,nullptr,&c0);
 if(FAILED(hr)){if(anyGpu){lg("沒有 D3D11 0x%08lx（測試模式）",(unsigned long)hr);return;}die("建立 D3D11",hr);}
 if(FAILED(hr=d0->QueryInterface(__uuidof(ID3D11Device5),(void**)&d11))){if(anyGpu){lg("D3D11 版本不足（測試模式）");return;}die("Direct3D 11.4",hr);}CK(c0->QueryInterface(__uuidof(ID3D11DeviceContext4),(void**)&c11));IDXGIDevice*xd=nullptr;if(SUCCEEDED(d0->QueryInterface(IID_IDXGIDevice,(void**)&xd))){xd->SetGPUThreadPriority(7);rel(xd);}
 CK(dev->CreateFence(0,D3D12_FENCE_FLAG_SHARED,IID_ID3D12Fence,(void**)&f12));HANDLE fh=nullptr;CK(dev->CreateSharedHandle(f12,nullptr,GENERIC_ALL,nullptr,&fh));CK(d11->OpenSharedFence(fh,__uuidof(ID3D11Fence),(void**)&f11));CloseHandle(fh);}

/* ───── 每幀 ───── */
static Meta cur{},prv{};static bool have=false,meta=false,exact=true;static int lastN=-1;static uint32_t frame=0;static std::atomic<int> nIn{0},nOut{0},nPres{0};static bool upOk=false,srcOk=false;static int badEval=0,srHide=0;static bool vramLow=false;
/** 三塊圖都要放得進宣告的範圍，不然會讀到別塊 */
static bool layOk(const Meta&x){const int w=(int)x.RW,h=(int)x.RH,C=(int)x.lay[0],R=(int)x.lay[1],m=(int)x.lay[2];return m>0?C*m>=w*3&&R>=h*m:m<0&&C>=w*-m&&R*-m>=h*3;}
/** 取進一張共用貼圖；回傳有沒有新的 3D 畫面 */
static bool take(const Job&j){
 ID3D11Texture2D*t=nullptr;HRESULT h=d11->OpenSharedResource1(j.h,IID_ID3D11Texture2D,(void**)&t);CloseHandle(j.h);if(FAILED(h)){static int e=0;if(e++<5)lg("開啟共用貼圖失敗 0x%08lx",(unsigned long)h);say("R %d",j.id);return false;}
 D3D11_TEXTURE2D_DESC d;t->GetDesc(&d);int k=(ai+1)%NF;Atl&a=atl[k];waitF(fAt[k]);/* 上次用這張的繪圖要先做完 */
 if(!a.x||a.t.w!=d.Width||a.t.h!=d.Height||a.t.f!=d.Format){lg("共用貼圖 %u×%u 格式 %u 旗標 0x%x",d.Width,d.Height,d.Format,d.MiscFlags);idle();rel(a.x);mk(a.t,d.Width,d.Height,d.Format,D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET|D3D12_RESOURCE_FLAG_ALLOW_SIMULTANEOUS_ACCESS,L"atlas",true);HANDLE s=nullptr;CK(dev->CreateSharedHandle(a.t.r,nullptr,GENERIC_ALL,nullptr,&s));CK(d11->OpenSharedResource1(s,IID_ID3D11Texture2D,(void**)&a.x));CloseHandle(s);}
 IDXGIKeyedMutex*mx=nullptr;if(d.MiscFlags&D3D11_RESOURCE_MISC_SHARED_KEYEDMUTEX)t->QueryInterface(IID_IDXGIKeyedMutex,(void**)&mx);if(mx&&mx->AcquireSync(0,100)!=S_OK)rel(mx);
 c11->CopyResource(a.x,t);
 bool m=(int)d.Height>=SH+2&&(int)d.Width>=160;if(m){D3D11_TEXTURE2D_DESC sd{};if(stg)stg->GetDesc(&sd);if(!stg||sd.Format!=d.Format){rel(stg);sd={};sd.Width=160;sd.Height=1;sd.MipLevels=sd.ArraySize=1;sd.Format=d.Format;sd.SampleDesc.Count=1;sd.Usage=D3D11_USAGE_STAGING;sd.CPUAccessFlags=D3D11_CPU_ACCESS_READ;CK(d11->CreateTexture2D(&sd,nullptr,&stg));}D3D11_BOX b{0,(UINT)SH,0,160,(UINT)SH+1,1};c11->CopySubresourceRegion(stg,0,0,0,0,t,0,&b);}
 if(mx){mx->ReleaseSync(0);rel(mx);}
 sv++;CK(c11->Signal(f11,sv));c11->Flush();if(f11->GetCompletedValue()<sv){CK(f11->SetEventOnCompletion(sv,sEv));WaitForSingleObject(sEv,2000);}
 rel(t);say("R %d",j.id);ai=k;nIn++;meta=false;
 if(!m)return false;D3D11_MAPPED_SUBRESOURCE q;if(FAILED(c11->Map(stg,0,D3D11_MAP_READ,0,&q)))return false;Meta x;{const uint8_t*s=(const uint8_t*)q.pData;uint8_t*o=(uint8_t*)&x;bool bgr=d.Format==DXGI_FORMAT_B8G8R8A8_UNORM||d.Format==DXGI_FORMAT_B8G8R8A8_UNORM_SRGB;for(int i=0;i<160;i++){o[i*3]=s[i*4+(bgr?2:0)];o[i*3+1]=s[i*4+1];o[i*3+2]=s[i*4+(bgr?0:2)];}}c11->Unmap(stg,0);
 /* 核對遊戲寫入的固定值：顏色只要被轉換過就會不同，這時不能相信深度與移動向量 */
 if(x.magic!=MAGIC){uint8_t*o=(uint8_t*)&x;static int e=0;if((o[0]|o[1]|o[2])&&e++<5)lg("附加資料不符 %02x %02x %02x %02x",o[0],o[1],o[2],o[3]);return false;}
 if(x.ck0!=-1.2345678e-5f||x.ck1!=8.7654321e7f){if(exact){exact=false;lg("附加資料的核對值不符");say("E 畫面數值被轉換");}return false;}
 meta=true;if((int)x.n!=lastN)say("A %d",(int)x.n);/* 告訴遊戲這一張已收下，可以算下一張 */if((int)x.n==lastN){/* 只有介面更新：開關照樣生效 */cur.play=x.play;cur.fg=x.fg;cur.rx=x.rx;cur.warp=x.warp;cur.vsync=x.vsync;cur.cap=x.cap;cur.fade=x.fade;cur.pad[2]=x.pad[2];return false;}
 /* 畫布與視窗尺寸剛改變、還沒對上：這一張不完整，沿用上一張 */if(x.RW<16||x.RH<16||!layOk(x)||(double)d.Width<x.lay[0]||(double)d.Height<SH+2+x.lay[1])return false;
 bool gap=!have||(int)x.RW!=(int)cur.RW||(int)x.RH!=(int)cur.RH;prv=gap?x:cur;cur=x;if(gap)cur.reset=1;lastN=(int)x.n;have=true;return true;}

static M4 relPrev(bool sky){M4 t{{1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1}};if(!sky)for(int i=0;i<3;i++)t.m[12+i]=((double)cur.eyeHi[i]-prv.eyeHi[i])+((double)cur.eyeLo[i]-prv.eyeLo[i]);return mul(mul(inv(toM(cur.vp)),t),toM(prv.vp));}
static sl::Constants consts(){
 sl::Constants c{};M4 pj=toM(cur.proj),p=relPrev(false);c.cameraViewToClip=slM(pj);c.clipToCameraView=slM(inv(pj));M4 I{{1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1}};c.clipToLensClip=slM(I);c.clipToPrevClip=slM(p);c.prevClipToClip=slM(inv(p));
 c.jitterOffset={cur.jx,cur.jy};c.mvecScale={1,1};c.cameraPinholeOffset={0,0};c.cameraPos={cur.eyeHi[0]+cur.eyeLo[0],cur.eyeHi[1]+cur.eyeLo[1],cur.eyeHi[2]+cur.eyeLo[2]};c.cameraUp={cur.up[0],cur.up[1],cur.up[2]};c.cameraRight={cur.right[0],cur.right[1],cur.right[2]};c.cameraFwd={cur.fwd[0],cur.fwd[1],cur.fwd[2]};
 c.cameraNear=cur.znear;c.cameraFar=cur.zfar;c.cameraFOV=2*atanf(cur.tanY);c.cameraAspectRatio=cur.tanX/cur.tanY;c.motionVectorsInvalidValue=-1e9f;c.depthInverted=sl::Boolean::eFalse;c.cameraMotionIncluded=sl::Boolean::eTrue;c.motionVectors3D=sl::Boolean::eFalse;c.reset=cur.reset>.5f?sl::Boolean::eTrue:sl::Boolean::eFalse;return c;}
/** 模式由遊戲指定（0 表示這一幀不做 DLSS） */
static sl::DLSSOptions srOpt(){sl::DLSSOptions o{};int m=(int)cur.pad[1];o.mode=m>=1&&m<=6?(sl::DLSSMode)m:sl::DLSSMode::eOff;o.outputWidth=SW;o.outputHeight=SH;o.colorBuffersHDR=sl::Boolean::eFalse;return o;}

static bool fgVs=false;static int fgOn=-1,rxOn=-1,rxCap=-1;static double lastWarpX=0,lastWarpY=0;
/* n：0 關閉、1～5 固定倍率（2～6 倍）、負數為動態補幀；動態時 fgOn 記為 FG_DYN。tgt：動態補幀的目標幀率，0 代表跟著螢幕更新率 */
static const int FG_DYN=99;static float fgTgt=0;static bool dynBad=false;
static void setFg(int n,float tgt){if(hasFG&&n!=0&&!swFg){mkSwap(true);fgOn=-1;}if(!swFg){fgOn=0;return;}if(n<0)n=fgDyn?FG_DYN:std::min(3,fgMax);if(!hasFG||(n==fgOn&&(n!=FG_DYN||tgt==fgTgt)))return;fgOn=n;fgTgt=tgt;sl::DLSSGOptions o{};o.mode=n==FG_DYN?sl::DLSSGMode::eDynamic:n>0?sl::DLSSGMode::eOn:sl::DLSSGMode::eOff;if(n==FG_DYN)o.dynamicTargetFrameRate=tgt;o.numFramesToGenerate=std::max(1,std::min(n,fgMax));o.flags=sl::DLSSGFlags::eRetainResourcesWhenOff;sl::Result r=slDLSSGSetOptions(sl::ViewportHandle(0),o);lg("補幀 %d 目標 %.0f → %d",n,tgt,(int)r);if(r!=sl::Result::eOk&&n==FG_DYN){/* 驅動不接受動態：改用固定倍率 */dynBad=true;fgDyn=false;fgOn=-1;setFg(-1,0);}}
static void setRx(int m,int us){if(!hasRX||(m==rxOn&&us==rxCap))return;rxOn=m;rxCap=us;sl::ReflexOptions o{};o.mode=(sl::ReflexMode)m;o.frameLimitUs=us;sl::Result r=slReflexSetOptions(o);lg("Reflex %d 上限 %d 微秒 → %d",m,us,(int)r);}

/** 算出一張並送到螢幕。fresh：有新的 3D 畫面要做 DLSS */
static void draw(bool fresh,sl::FrameToken*tk){
 const UINT i=sc?sc->GetCurrentBackBufferIndex():0;static int fi=0;fi=(fi+1)%NF;static uint64_t aAt[NF]={};waitF(aAt[fi]);tqGet(fi);CK(al[fi]->Reset());CK(cl->Reset(al[fi],nullptr));tqAt(fi,0);
 Atl&a=atl[ai];const UINT RW=std::max(16.f,cur.RW),RH=std::max(16.f,cur.RH);sl::ViewportHandle vp(0);
 if(have){const auto UA=D3D12_RESOURCE_FLAG_ALLOW_UNORDERED_ACCESS;if(tC.w!=RW||tC.h!=RH)idle();mk(tC,RW,RH,DXGI_FORMAT_R8G8B8A8_UNORM,UA,L"color");mk(tD,RW,RH,DXGI_FORMAT_R32_FLOAT,UA,L"depth");mk(tM,RW,RH,DXGI_FORMAT_R16G16_FLOAT,UA,L"mvec");mk(tUp,SW,SH,DXGI_FORMAT_R16G16B16A16_FLOAT,UA,L"dlss");}
 mk(tH,SW,SH,DXGI_FORMAT_R8G8B8A8_UNORM,D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET,L"hudless");if(fgOn>0)mk(tUI,SW,SH,a.t.r?a.t.f:DXGI_FORMAT_B8G8R8A8_UNORM,D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET,L"ui");
 /* 常數 */
 Cb c{};c.R[0]=RW;c.R[1]=RH;c.O[1]=SH+2;for(int k=0;k<3;k++)c.lay[k]=(int32_t)cur.lay[k];c.J[0]=cur.jx;c.J[1]=cur.jy;c.T[0]=cur.tanX;c.T[1]=cur.tanY;c.Out[0]=SW;c.Out[1]=SH;c.sharp=cur.sharp;c.hand=cur.hand;c.fade=cur.fade;c.pad=cur.pad[0];c.swap=(float)(((int)cur.n*37)%997);put(c.prev,relPrev(false));put(c.sky,relPrev(true));
 double wx=(double)rawX-cur.sumX,wy=(double)rawY-cur.sumY;bool wo=have&&cur.warp>.5f&&locked&&cur.play>.5f&&fgOn<=0&&fabs(wx)<4000&&fabs(wy)<4000;
 if(wo){double p=cur.pitch,dy=-wx*cur.kx,np=std::max(-(double)cur.pMax,std::min((double)cur.pMax,p-wy*cur.ky));const double L=.22;dy=std::max(-L,std::min(L,dy));np=std::max(p-L,std::min(p+L,np));
  /* 方向（列向量）：新視角 → 世界 → 舊視角。v·Rx(新俯仰)·Ry(轉動)·Rx(−舊俯仰) */
  auto rx=[](double a){double s=sin(a),k=cos(a);return M4{{1,0,0,0,0,k,s,0,0,-s,k,0,0,0,0,1}};};auto ry=[](double a){double s=sin(a),k=cos(a);return M4{{k,0,-s,0,0,1,0,0,s,0,k,0,0,0,0,1}};};put(c.warp,mul(mul(rx(np),ry(dy)),rx(-p)));c.warpOn=1;}
 lastWarpX=rawX;lastWarpY=rawY;memcpy(cbP+fi*CBS,&c,sizeof c);const D3D12_GPU_VIRTUAL_ADDRESS cb=cbR->GetGPUVirtualAddress()+fi*CBS;const UINT D=fi*24;
 auto bind=[&]{cl->SetDescriptorHeaps(1,&hS);cl->SetComputeRootSignature(rs);cl->SetGraphicsRootSignature(rs);cl->SetComputeRootConstantBufferView(0,cb);cl->SetGraphicsRootConstantBufferView(0,cb);cl->IASetPrimitiveTopology(D3D_PRIMITIVE_TOPOLOGY_TRIANGLELIST);D3D12_VIEWPORT v{0,0,(float)SW,(float)SH,0,1};D3D12_RECT r{0,0,SW,SH};cl->RSSetViewports(1,&v);cl->RSSetScissorRects(1,&r);};
 const auto SR=(D3D12_RESOURCE_STATES)(D3D12_RESOURCE_STATE_NON_PIXEL_SHADER_RESOURCE|D3D12_RESOURCE_STATE_PIXEL_SHADER_RESOURCE);bind();
 const bool ui=a.t.r!=nullptr,uc=ui&&fgOn>0;/* 只有補幀需要另存一份介面，沒補幀時直接讀共用畫面，省一次整張複製 */
 if(uc){to(tUI,D3D12_RESOURCE_STATE_COPY_DEST);D3D12_TEXTURE_COPY_LOCATION d{},s{};d.pResource=tUI.r;s.pResource=a.t.r;D3D12_BOX b{0,0,0,std::min<UINT>(SW,a.t.w),std::min<UINT>(SH,a.t.h),1};cl->CopyTextureRegion(&d,0,0,0,&s,&b);to(tUI,SR);}
 if(fresh&&ui){
  to(tC,D3D12_RESOURCE_STATE_UNORDERED_ACCESS);to(tD,D3D12_RESOURCE_STATE_UNORDERED_ACCESS);to(tM,D3D12_RESOURCE_STATE_UNORDERED_ACCESS);srv(D,a.t);srv(D+1,Tex{});srv(D+2,Tex{});uav(D+3,tC);uav(D+4,tD);uav(D+5,tM);
  cl->SetPipelineState(psU);cl->SetComputeRootDescriptorTable(1,gpu(D));cl->SetComputeRootDescriptorTable(2,gpu(D+3));cl->Dispatch((RW+7)/8,(RH+7)/8,1);to(tC,SR);to(tD,SR);to(tM,SR);srcOk=true;upOk=false;tqAt(fi,1);
  if(tk){p_slSetConstants(consts(),*tk,vp);
   /* 換模式或尺寸後重新嘗試；連續失敗就改用一般放大並通知遊戲，不會停在舊畫面 */
   static float lw=0;static int lm=-1,nb=0;static bool dead=false;sl::DLSSOptions o=srOpt();if(hasSR&&((int)o.mode!=lm||lw!=cur.RW)){lm=(int)o.mode;lw=cur.RW;ngxBad=0;nb=0;dead=false;badEval=0;srHide=3;/* 先確認成功才顯示結果 */sl::Result r=slDLSSSetOptions(vp,o);lg("DLSS 模式 %d %u×%u → %d×%d：%d",lm,RW,RH,SW,SH,(int)r);}
   if(ngxBad.exchange(0)>0){srHide=3;if(++nb==3){dead=true;lg("DLSS 模式 %d 無法執行，改用一般放大",lm);say("D %d",lm);}}else if(srHide>0)srHide--;else nb=0;
   if(hasSR&&!dead&&o.mode!=sl::DLSSMode::eOff&&badEval<30){
    to(tUp,D3D12_RESOURCE_STATE_UNORDERED_ACCESS);sl::Resource rC(sl::ResourceType::eTex2d,tC.r,(uint32_t)SR),rD(sl::ResourceType::eTex2d,tD.r,(uint32_t)SR),rM(sl::ResourceType::eTex2d,tM.r,(uint32_t)SR),rU(sl::ResourceType::eTex2d,tUp.r,(uint32_t)D3D12_RESOURCE_STATE_UNORDERED_ACCESS);sl::Extent eR{0,0,RW,RH},eO{0,0,(uint32_t)SW,(uint32_t)SH};
    sl::ResourceTag tg[]={{&rC,sl::kBufferTypeScalingInputColor,sl::ResourceLifecycle::eOnlyValidNow,&eR},{&rU,sl::kBufferTypeScalingOutputColor,sl::ResourceLifecycle::eOnlyValidNow,&eO},{&rD,sl::kBufferTypeDepth,sl::ResourceLifecycle::eValidUntilPresent,&eR},{&rM,sl::kBufferTypeMotionVectors,sl::ResourceLifecycle::eValidUntilPresent,&eR}};
    p_slSetTagForFrame(*tk,vp,tg,4,cl);const sl::BaseStructure*in[]={&vp};sl::Result r=p_slEvaluateFeature(sl::kFeatureDLSS,*tk,in,1,cl);/* 39：顯示記憶體接近上限的警告，畫面仍有效 */if(r==sl::Result::eWarnOutOfVRAM){vramLow=true;r=sl::Result::eOk;}upOk=r==sl::Result::eOk&&!srHide;if(r!=sl::Result::eOk&&badEval++<5)lg("DLSS 執行失敗 %d",(int)r);if(r==sl::Result::eOk)badEval=0;bind();to(tUp,SR);}}
  tqAt(fi,2);}
 /* 3D 畫面 → 銳化與延遲補正 */
 D3D12_CPU_DESCRIPTOR_HANDLE rh=cpu(hR,NF+fi,dR),rb=cpu(hR,i,dR);dev->CreateRenderTargetView(tH.r,nullptr,rh);to(tH,D3D12_RESOURCE_STATE_RENDER_TARGET);cl->OMSetRenderTargets(1,&rh,FALSE,nullptr);
 if(have&&srcOk&&cur.play>-.5f){srv(D+6,Tex{});srv(D+7,tD);srv(D+8,upOk?tUp:tC);cl->SetPipelineState(psS);cl->SetGraphicsRootDescriptorTable(1,gpu(D+6));cl->DrawInstanced(3,1,0,0);}else{const float bg[4]={.149f,.145f,.141f,1};cl->ClearRenderTargetView(rh,bg,0,nullptr);}
 to(tH,SR);
 /* 疊上介面 */
 D3D12_RESOURCE_BARRIER b{};b.Type=D3D12_RESOURCE_BARRIER_TYPE_TRANSITION;b.Transition.pResource=bb[i];b.Transition.Subresource=D3D12_RESOURCE_BARRIER_ALL_SUBRESOURCES;b.Transition.StateBefore=D3D12_RESOURCE_STATE_PRESENT;b.Transition.StateAfter=D3D12_RESOURCE_STATE_RENDER_TARGET;cl->ResourceBarrier(1,&b);cl->OMSetRenderTargets(1,&rb,FALSE,nullptr);
 if(ui){srv(D+9,uc?tUI:a.t);srv(D+10,Tex{});srv(D+11,tH);cl->SetPipelineState(psF);cl->SetGraphicsRootDescriptorTable(1,gpu(D+9));cl->DrawInstanced(3,1,0,0);}else{const float bg[4]={.149f,.145f,.141f,1};cl->ClearRenderTargetView(rb,bg,0,nullptr);}
 std::swap(b.Transition.StateBefore,b.Transition.StateAfter);cl->ResourceBarrier(1,&b);
 if(tk&&fgOn>0&&have&&srcOk){sl::Resource rD(sl::ResourceType::eTex2d,tD.r,(uint32_t)SR),rM(sl::ResourceType::eTex2d,tM.r,(uint32_t)SR),rH(sl::ResourceType::eTex2d,tH.r,(uint32_t)SR),rI(sl::ResourceType::eTex2d,tUI.r,(uint32_t)SR);sl::Extent eR{0,0,RW,RH},eO{0,0,(uint32_t)SW,(uint32_t)SH};
  sl::ResourceTag tg[]={{&rD,sl::kBufferTypeDepth,sl::ResourceLifecycle::eValidUntilPresent,&eR},{&rM,sl::kBufferTypeMotionVectors,sl::ResourceLifecycle::eValidUntilPresent,&eR},{&rH,sl::kBufferTypeHUDLessColor,sl::ResourceLifecycle::eValidUntilPresent,&eO},{&rI,sl::kBufferTypeUIColorAndAlpha,sl::ResourceLifecycle::eValidUntilPresent,&eO}};sl::Result r=p_slSetTagForFrame(*tk,vp,tg,4,cl);static int e=0;if(r!=sl::Result::eOk&&e++<5)lg("補幀標記失敗 %d",(int)r);}
 if(tq&&fresh&&ui){tqAt(fi,3);cl->ResolveQueryData(tq,D3D12_QUERY_TYPE_TIMESTAMP,fi*4,4,tqR,fi*32);tqOn[fi]=true;}
 CK(cl->Close());if(ui&&f12)que->Wait(f12,sv);ID3D12CommandList*L[]={cl};que->ExecuteCommandLists(1,L);
 if(tk)slPCLSetMarker(sl::PCLMarker::eRenderSubmitEnd,*tk);if(tk)slPCLSetMarker(sl::PCLMarker::ePresentStart,*tk);
 const bool vs=(cur.vsync>.5f&&(fgOn<=0||fgVs))||!tear;HRESULT h=sc?sc->Present(vs?1:0,vs?0:DXGI_PRESENT_ALLOW_TEARING):S_OK;
 if(tk)slPCLSetMarker(sl::PCLMarker::ePresentEnd,*tk);
 if(h==DXGI_ERROR_DEVICE_REMOVED||h==DXGI_ERROR_DEVICE_RESET)die("顯示卡中斷連線",dev->GetDeviceRemovedReason());if(FAILED(h)){static int e=0;if(e++<5)lg("Present 0x%08lx",(unsigned long)h);}
 fv++;CK(que->Signal(fen,fv));aAt[fi]=fv;fAt[ai]=fv;nPres++;}

#ifdef DXTEST
/* 只給開發測試：從檔案讀一張合成好的畫面，畫完後把螢幕內容存檔 */
static ID3D12Resource*tbuf(D3D12_HEAP_TYPE t,UINT64 n,D3D12_RESOURCE_STATES s){D3D12_HEAP_PROPERTIES hp{};hp.Type=t;D3D12_RESOURCE_DESC b{};b.Dimension=D3D12_RESOURCE_DIMENSION_BUFFER;b.Width=n;b.Height=1;b.DepthOrArraySize=1;b.MipLevels=1;b.SampleDesc.Count=1;b.Layout=D3D12_TEXTURE_LAYOUT_ROW_MAJOR;ID3D12Resource*r=nullptr;CK(dev->CreateCommittedResource(&hp,D3D12_HEAP_FLAG_NONE,&b,s,nullptr,IID_ID3D12Resource,(void**)&r));return r;}
static void test(const char*in,const char*out,int mx,int my){FILE*f=fopen(in,"rb");if(!f)die("測試檔");int wh[2];fread(wh,4,2,f);std::vector<uint8_t> v((size_t)wh[0]*wh[1]*4);fread(v.data(),1,v.size(),f);fclose(f);
 uint8_t*o=(uint8_t*)&cur;const uint8_t*r=v.data()+(size_t)SH*wh[0]*4;for(int i=0;i<160;i++){o[i*3]=r[i*4+2];o[i*3+1]=r[i*4+1];o[i*3+2]=r[i*4];}lg("magic %f n %f R %fx%f ck %d %d",cur.magic,cur.n,cur.RW,cur.RH,cur.ck0==-1.2345678e-5f,cur.ck1==8.7654321e7f);prv=cur;have=true;if(getenv("DXT_MOVE"))prv.eyeHi[0]-=.5f;/* 假裝鏡頭橫移，靜態移動向量就會隨深度改變，可驗證深度有沒有讀對 */
 for(auto&a:atl)mk(a.t,wh[0],wh[1],DXGI_FORMAT_B8G8R8A8_UNORM,D3D12_RESOURCE_FLAG_ALLOW_RENDER_TARGET|D3D12_RESOURCE_FLAG_ALLOW_SIMULTANEOUS_ACCESS,L"atlas");
 UINT p=(wh[0]*4+255)&~255u;ID3D12Resource*u=tbuf(D3D12_HEAP_TYPE_UPLOAD,(UINT64)p*wh[1],D3D12_RESOURCE_STATE_GENERIC_READ);uint8_t*m;CK(u->Map(0,nullptr,(void**)&m));for(int y=0;y<wh[1];y++)memcpy(m+(size_t)y*p,v.data()+(size_t)y*wh[0]*4,wh[0]*4);
 idle();CK(al[0]->Reset());CK(cl->Reset(al[0],nullptr));D3D12_TEXTURE_COPY_LOCATION d{},s{};d.pResource=atl[ai].t.r;s.pResource=u;s.Type=D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;s.PlacedFootprint.Footprint={DXGI_FORMAT_B8G8R8A8_UNORM,(UINT)wh[0],(UINT)wh[1],1,p};cl->CopyTextureRegion(&d,0,0,0,&s,nullptr);CK(cl->Close());ID3D12CommandList*L[]={cl};que->ExecuteCommandLists(1,L);idle();
 locked=mx||my;rawX=(int64_t)cur.sumX+mx;rawY=(int64_t)cur.sumY+my;if(locked)cur.warp=1,cur.play=1;lg("play %f warp %f have %d",cur.play,cur.warp,have);UINT bi=0;auto*keep=f12;f12=nullptr;draw(true,nullptr);f12=keep;idle();for(int i=0;i<(int)NF;i++)tqGet(i);lg("計時 %d 次：拆解 %.3f DLSS %.3f 合成 %.3f ms",gN,gT[0],gT[1],gT[2]);
 Tex b;b.r=bb[bi];b.s=D3D12_RESOURCE_STATE_COMMON;p=(SW*4+255)&~255u;ID3D12Resource*k=tbuf(D3D12_HEAP_TYPE_READBACK,(UINT64)p*SH*2,D3D12_RESOURCE_STATE_COPY_DEST);CK(al[0]->Reset());CK(cl->Reset(al[0],nullptr));to(b,D3D12_RESOURCE_STATE_COPY_SOURCE);to(tM,D3D12_RESOURCE_STATE_COPY_SOURCE);d={};d.pResource=k;d.Type=D3D12_TEXTURE_COPY_TYPE_PLACED_FOOTPRINT;d.PlacedFootprint.Footprint={DXGI_FORMAT_R8G8B8A8_UNORM,(UINT)SW,(UINT)SH,1,p};s={};s.pResource=b.r;cl->CopyTextureRegion(&d,0,0,0,&s,nullptr);UINT mp=((UINT)cur.RW*4+255)&~255u;d.PlacedFootprint.Offset=((UINT64)p*SH+511)&~511ull;d.PlacedFootprint.Footprint={DXGI_FORMAT_R16G16_FLOAT,(UINT)cur.RW,(UINT)cur.RH,1,mp};s.pResource=tM.r;cl->CopyTextureRegion(&d,0,0,0,&s,nullptr);CK(cl->Close());que->ExecuteCommandLists(1,L);idle();
 CK(k->Map(0,nullptr,(void**)&m));f=fopen(out,"wb");int hd[4]={SW,SH,(int)cur.RW,(int)cur.RH};fwrite(hd,4,4,f);for(int y=0;y<SH;y++)fwrite(m+(size_t)y*p,4,SW,f);const uint8_t*mm=m+d.PlacedFootprint.Offset;for(int y=0;y<(int)cur.RH;y++)fwrite(mm+(size_t)y*mp,4,(int)cur.RW,f);fclose(f);lg("測試完成");TerminateProcess(GetCurrentProcess(),0);}
#endif
static void render(){
 initPipe();
#ifdef DXTEST
 if(const char*e=getenv("DXT_IN"))test(e,getenv("DXT_OUT"),atoi(getenv("DXT_X")),atoi(getenv("DXT_Y")));
#endif
 draw(false,nullptr);say("V");double t0=nowMs(),stT=t0;bool lastPlay=false;double lastOut=0;
 while(!quit){
#ifdef SWAPTEST
  /* 開發測試：每幾幀重建一次交換鏈 */{static int k=0;if(++k%5==0&&k<=200){mkSwap(false);draw(false,nullptr);if(k%50==0)lg("重建 %d 次，裝置狀態 0x%08lx，計時 %d",k/5,(unsigned long)dev->GetDeviceRemovedReason(),gN);}}
#endif
  const bool play=have&&cur.play>.5f&&focus;sl::FrameToken*tk=nullptr;
  const bool warp=play&&cur.warp>.5f&&locked;
  setFg(play?(int)cur.fg:0,cur.pad[2]);
  /* 遊玩中連續 10 秒沒有補幀才卸載：開關選單時不會來回重建 */
  if(swFg&&hasFG&&play&&cur.fg==0){if(!fgIdle)fgIdle=nowMs();else if(nowMs()-fgIdle>10000){mkSwap(false);fgIdle=0;}}else fgIdle=0;const double c0=nowMs();setRx(hasFG&&fgOn>0?std::max(1,(int)cur.rx):(int)cur.rx,cur.cap>0?(int)(1e6f/cur.cap):0);
  if(slm&&p_slGetNewFrameToken&&(hasSR||hasFG||hasRX)){frame++;if(p_slGetNewFrameToken(tk,&frame)!=sl::Result::eOk)tk=nullptr;}
  if(tk&&hasRX)slReflexSleep(*tk);
  /* 等新的畫面；延遲補正開啟時，滑鼠有動也重畫 */
  bool any=false,fresh=false;double w0=nowMs(),c1=w0;
  for(;;){std::deque<Job> q;{std::lock_guard<std::mutex> l(jobMx);if(!jobs.empty()){q.push_back(jobs.front());jobs.pop_front();/* 積太多就丟掉最舊的，避免越來越慢 */while(jobs.size()>2){say("R %d",jobs.front().id);CloseHandle(jobs.front().h);jobs.pop_front();}}}
   if(!q.empty()){if(tk)slPCLSetMarker(sl::PCLMarker::eSimulationStart,*tk);c1=nowMs();fresh=take(q.front());any=true;break;}
   if(quit)break;if(warp&&fgOn<=0&&((double)rawX!=lastWarpX||(double)rawY!=lastWarpY)){if(tk)slPCLSetMarker(sl::PCLMarker::eSimulationStart,*tk);any=true;break;}
   if(nowMs()-w0>250)break;WaitForSingleObject(evt,4);}
  if(quit)break;
  if(tk){if(!any)slPCLSetMarker(sl::PCLMarker::eSimulationStart,*tk);slPCLSetMarker(sl::PCLMarker::eSimulationEnd,*tk);slPCLSetMarker(sl::PCLMarker::eRenderSubmitStart,*tk);}
  /* 補幀中，只有介面變動時不另外送出，避免打亂補幀節奏 */
  if(any&&!(fgOn>0&&!fresh)){const double c2=nowMs();draw(fresh,tk);if(fresh){cT[0]+=w0-c0;cT[1]+=c1-w0;cT[2]+=c2-c1;cT[3]+=nowMs()-c2;cN++;}if(fresh){nOut++;prv=cur;}lastOut=nowMs();}
  else if(tk){slPCLSetMarker(sl::PCLMarker::eRenderSubmitEnd,*tk);slPCLSetMarker(sl::PCLMarker::ePresentStart,*tk);slPCLSetMarker(sl::PCLMarker::ePresentEnd,*tk);}
  static int gen=0;static unsigned st=0;if(hasFG&&fgOn>0){sl::DLSSGState s{};if(slDLSSGGetState(sl::ViewportHandle(0),s,nullptr)==sl::Result::eOk){fgVs=s.bIsVsyncSupportAvailable==sl::Boolean::eTrue;if((int)s.numFramesToGenerateMax>fgMax)fgMax=(int)s.numFramesToGenerateMax;if(s.bIsDynamicMFGSupported==sl::Boolean::eTrue&&!dynBad&&fgMax>1)fgDyn=true;gen+=(int)s.numFramesActuallyPresented;st|=(unsigned)s.status;}}
  double t=nowMs();if(t-stT>=1000){double k=1000/(t-stT);float lat=0;if(hasRX){static sl::ReflexState rs;rs=sl::ReflexState{};if(slReflexGetState(rs)==sl::Result::eOk){const auto&r=rs.frameReport[sl::kReflexFrameReportCount-1];if(r.gpuRenderEndTime>r.simStartTime)lat=(r.gpuRenderEndTime-r.simStartTime)/1000.f;}}
   int vmb=0;{static IDXGIAdapter3*a3=nullptr;if(!a3)ada->QueryInterface(IID_IDXGIAdapter3,(void**)&a3);DXGI_QUERY_VIDEO_MEMORY_INFO q{};if(a3&&SUCCEEDED(a3->QueryVideoMemoryInfo(0,DXGI_MEMORY_SEGMENT_GROUP_LOCAL,&q))){vmb=(int)(q.CurrentUsage>>20);vramLow=q.Budget&&q.CurrentUsage>q.Budget;static int vn=0;if(vn++%30==5)lg("顯示程式用了 %d MB，系統給的上限 %d MB",vmb,(int)(q.Budget>>20));}}
   int pr=nPres.exchange(0),in=nIn.exchange(0),ou=nOut.exchange(0);const double gk=gN?1.0/gN:0,ck=cN?1.0/cN:0;char tb[200];snprintf(tb,sizeof tb,"\"g\":[%.2f,%.2f,%.2f],\"c\":[%.2f,%.2f,%.2f,%.2f],\"fgL\":%d,",gT[0]*gk,gT[1]*gk,gT[2]*gk,cT[0]*ck,cT[1]*ck,cT[2]*ck,cT[3]*ck,hasFG&&swFg);
   say("S {%s\"in\":%.1f,\"real\":%.1f,\"out\":%.1f,\"dlss\":%d,\"fg\":%d,\"fgSt\":%u,\"rx\":%d,\"warp\":%d,\"lat\":%.2f,\"exact\":%d,\"rw\":%d,\"rh\":%d,\"vram\":%d,\"low\":%d,\"dyn\":%d,\"mul\":%.2f,\"fgMax\":%d,\"fgDyn\":%d}",tb,in*k,ou*k,(fgOn>0?gen:pr)*k,upOk,fgOn==FG_DYN?1:fgOn>0?fgOn:0,st,rxOn,warp&&fgOn<=0,lat,exact,(int)cur.RW,(int)cur.RH,vmb,vramLow,fgOn==FG_DYN,ou>0?(double)(fgOn>0?gen:pr)/ou:0.0,fgMax,fgDyn);
   static int ln=0;if(ln++<20||ln%10==0)lg("收 %.0f 真實 %.0f 顯示 %.0f DLSS %d 補幀 %d 狀態 %u Reflex %d 延遲 %.1f ms %s",in*k,ou*k,(fgOn>0?gen:pr)*k,upOk,fgOn,st,rxOn,lat,tb);for(auto&x:gT)x=0;for(auto&x:cT)x=0;gN=cN=0;gen=0;st=0;stT=t;}
  if(play!=lastPlay)lastPlay=play;(void)lastOut;}
 setFg(0,0);if(sc)sc->Present(0,0);idle();if(p_slShutdown)p_slShutdown();
 PostMessageW(wnd,WM_APP+9,0,0);}

int main(int argc,char**argv){
 DWORD pid=0;bool probe=false,fixDrs=false;std::string lf;for(int i=1;i<argc;i++){std::string s=argv[i];if(s=="--pid"&&i+1<argc)pid=strtoul(argv[++i],nullptr,10);else if(s=="--probe")probe=true;else if(s=="--drs-fix")fixDrs=true;else if(s=="--any-gpu")anyGpu=true;else if(s=="--window"&&i+1<argc){windowed=true;sscanf(argv[++i],"%dx%d",&SW,&SH);}else if(s=="--log"&&i+1<argc)lf=argv[++i];}
 wchar_t me[MAX_PATH*2];GetModuleFileNameW(nullptr,me,MAX_PATH*2);std::wstring dir(me);dir.resize(dir.find_last_of(L"\\/"));
 {int n=0;LPWSTR*w=CommandLineToArgvW(GetCommandLineW(),&n);for(int i=1;i+1<n;i++)if(!wcscmp(w[i],L"--log"))logF=_wfopen(w[i+1],L"wb");LocalFree(w);}
 SetProcessDpiAwarenessContext(DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2);
 if(pid)parent=OpenProcess(PROCESS_DUP_HANDLE|SYNCHRONIZE,FALSE,pid);evt=CreateEventW(nullptr,FALSE,FALSE,nullptr);curNow=LoadCursorW(nullptr,(LPCWSTR)IDC_ARROW);
 const POINT o{0,0};HMONITOR mo=MonitorFromPoint(o,MONITOR_DEFAULTTOPRIMARY);MONITORINFOEXW mi{};mi.cbSize=sizeof mi;GetMonitorInfoW(mo,&mi);DEVMODEW dm{};dm.dmSize=sizeof dm;if(EnumDisplaySettingsW(mi.szDevice,ENUM_CURRENT_SETTINGS,&dm)&&dm.dmDisplayFrequency>1)HZ=dm.dmDisplayFrequency;
 if(!windowed){SW=mi.rcMonitor.right-mi.rcMonitor.left;SH=mi.rcMonitor.bottom-mi.rcMonitor.top;}
 if(fixDrs)return drs(true)==3?0:1;
 initGpu(dir);if(probe){if(p_slShutdown)p_slShutdown();return 0;}
 HINSTANCE hi=GetModuleHandleW(nullptr);WNDCLASSEXW wc{};wc.cbSize=sizeof wc;wc.lpfnWndProc=proc;wc.hInstance=hi;wc.lpszClassName=L"NyankoDX";wc.hIcon=LoadIconW(hi,MAKEINTRESOURCEW(1));wc.hCursor=nullptr;RegisterClassExW(&wc);
 wnd=CreateWindowExW(WS_EX_APPWINDOW,L"NyankoDX",L"NYANKO WILDS",WS_POPUP|WS_MINIMIZEBOX|WS_SYSMENU,windowed?0:mi.rcMonitor.left,windowed?0:mi.rcMonitor.top,SW,SH,nullptr,nullptr,hi,nullptr);if(!wnd)die("建立視窗");
 ImmAssociateContext(wnd,nullptr);RAWINPUTDEVICE rd{1,2,0,wnd};RegisterRawInputDevices(&rd,1,sizeof rd);ShowWindow(wnd,SW_SHOW);if(!SetForegroundWindow(wnd)||GetForegroundWindow()!=wnd){DWORD ft=GetWindowThreadProcessId(GetForegroundWindow(),nullptr),mt=GetCurrentThreadId();if(ft&&ft!=mt){AttachThreadInput(mt,ft,TRUE);BringWindowToTop(wnd);SetForegroundWindow(wnd);AttachThreadInput(mt,ft,FALSE);}}SetFocus(wnd);
 std::thread(reader).detach();HANDLE rt=CreateThread(nullptr,0,[](LPVOID)->DWORD{render();return 0;},nullptr,0,nullptr);SetThreadPriority(rt,THREAD_PRIORITY_ABOVE_NORMAL);
 for(bool run=true;run;){MsgWaitForMultipleObjects(0,nullptr,FALSE,locked?2:50,QS_ALLINPUT);MSG m;while(PeekMessageW(&m,nullptr,0,0,PM_REMOVE)){if(m.message==WM_QUIT||m.message==WM_APP+9){run=false;break;}TranslateMessage(&m);DispatchMessageW(&m);}flushMouse();if(parent&&WaitForSingleObject(parent,0)==WAIT_OBJECT_0){quit=true;SetEvent(evt);}}
 ClipCursor(nullptr);quit=true;SetEvent(evt);WaitForSingleObject(rt,2500);say("Z");TerminateProcess(GetCurrentProcess(),0);}
