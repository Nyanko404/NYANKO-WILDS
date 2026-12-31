/* 打包 Windows 版：node build.js <解開的 Electron 目錄> <node_modules 目錄> <輸出目錄> [Streamline SDK 目錄]
   需要先執行 build.js、app/build-www.js，並編譯好 rt-helper（x86_64-pc-windows-gnu）與 dx-helper；
   沒有給 Streamline SDK 時仍可打包，只是沒有 DLSS、補幀與 Reflex */
const fs=require('fs'),path=require('path'),[,,EL,NM,OUT,SL]=process.argv,R=path.join(__dirname,'../..'),req=m=>require(path.join(path.resolve(NM),m));
(async()=>{
fs.rmSync(OUT,{recursive:true,force:true});fs.cpSync(EL,OUT,{recursive:true});
for(const f of fs.readdirSync(path.join(OUT,'locales')))if(!/^(zh-TW|en-US)\.pak$/.test(f))fs.rmSync(path.join(OUT,'locales',f));
fs.rmSync(path.join(OUT,'resources/default_app.asar'),{force:true});
const A=path.join(OUT,'resources/app');fs.mkdirSync(A,{recursive:true});for(const f of ['main.js','preload.js','package.json','icon.png'])fs.copyFileSync(path.join(__dirname,f),path.join(A,f));
fs.cpSync(path.join(R,'app/www'),path.join(A,'www'),{recursive:true});
fs.copyFileSync(path.join(R,'rt-helper/target/x86_64-pc-windows-gnu/release/nyanko-rt.exe'),path.join(OUT,'resources/nyanko-rt.exe'));
if(SL){const D=path.join(OUT,'resources/dx'),b=path.join(SL,'bin/x64');fs.mkdirSync(D);fs.copyFileSync(path.join(R,'dx-helper/nyanko-dx.exe'),path.join(D,'nyanko-dx.exe'));
 for(const f of ['sl.interposer.dll','sl.common.dll','sl.dlss.dll','sl.dlss_g.dll','sl.reflex.dll','sl.pcl.dll','nvngx_dlss.dll','nvngx_dlssg.dll','NvLowLatencyVk.dll','nvngx_dlss.license.txt','reflex.license.txt'])fs.copyFileSync(path.join(b,f),path.join(D,f));
 fs.copyFileSync(path.join(EL,'d3dcompiler_47.dll'),path.join(D,'d3dcompiler_47.dll'));
 fs.copyFileSync(path.join(R,'dx-helper/NOTICE.txt'),path.join(D,'NOTICE.txt'));}
fs.renameSync(path.join(OUT,'LICENSE'),path.join(OUT,'LICENSE.electron.txt'));
/* 圖示、名稱與版本資訊 */
const RE=await import(path.join(path.resolve(NM),'resedit/dist/index.js')).catch(()=>req('resedit')),src=path.join(OUT,'electron.exe'),exe=RE.NtExecutable.from(fs.readFileSync(src),{ignoreCert:true}),res=RE.NtExecutableResource.from(exe);
const ico=RE.Data.IconFile.from(fs.readFileSync(path.join(__dirname,'icon.ico')));const g=RE.Resource.IconGroupEntry.fromEntries(res.entries)[0];RE.Resource.IconGroupEntry.replaceIconsForResource(res.entries,g.id,g.lang,ico.icons.map(i=>i.data));
const v=RE.Resource.VersionInfo.fromEntries(res.entries)[0],L={lang:v.getAllLanguagesForStringValues()[0].lang,codepage:1200};
v.setFileVersion(1,4,0,0);v.setProductVersion(1,4,0,0);v.setStringValues(L,{FileDescription:'NYANKO WILDS',ProductName:'NYANKO WILDS',InternalName:'NYANKO WILDS',OriginalFilename:'NYANKO WILDS.exe',CompanyName:'',LegalCopyright:''});v.outputToResourceEntries(res.entries);
res.outputResource(exe);fs.writeFileSync(path.join(OUT,'NYANKO WILDS.exe'),Buffer.from(exe.generate()));fs.rmSync(src);
/* 指定繪圖介面的啟動檔 */
for(const [n,a] of [['DirectX 12','d3d12'],['DirectX 11','d3d11'],['Vulkan','vulkan']])fs.writeFileSync(path.join(OUT,`Start with ${n}.bat`),`@echo off\r\ncd /d "%~dp0"\r\nstart "" "NYANKO WILDS.exe" --api=${a}\r\n`);
fs.writeFileSync(path.join(OUT,'Benchmark.bat'),'@echo off\r\ncd /d "%~dp0"\r\nstart "" "NYANKO WILDS.exe" --bench\r\n');/* 等兩輪測完，把紀錄與截圖壓成一個檔案。批次檔只用英文，避免字碼頁問題 */for(const [F,X,Z,T] of [['Test DLSS and RTX.bat','','DLSS_RTX_result.zip','About 8 minutes.'],['Test DLSS.bat',' --dlssonly','DLSS_result.zip','About 4 minutes.']])fs.writeFileSync(path.join(OUT,F),['@echo off','setlocal','cd /d "%~dp0"','set "D=%APPDATA%\\NYANKO WILDS rtxtest"','set "R=%D%\\result"','if exist "%D%\\done.txt" del "%D%\\done.txt"','if exist '+Z+' del '+Z+'','if exist "%R%" rmdir /s /q "%R%"','echo Testing. '+T,'echo Do not touch the mouse or keyboard. The game closes by itself.','start "" "NYANKO WILDS.exe" --bench --rtxtest'+X,'set N=0',':wait','ping -n 6 127.0.0.1 >nul','set /a N+=1','if exist "%D%\\done.txt" goto pack','if %N% lss 260 goto wait','echo Timed out. Packing what was recorded.',':pack','ping -n 3 127.0.0.1 >nul','mkdir "%R%" 2>nul','for %%F in (bench.txt dx.log rt.log) do if exist "%D%\\%%F" copy /y "%D%\\%%F" "%R%" >nul','copy /y "%D%\\bench-?-rt??.jpg" "%R%" >nul 2>nul','tar -a -c -f "%~dp0'+Z+'" -C "%D%" result','if errorlevel 1 del "%~dp0'+Z+'"','if exist "%~dp0'+Z+'" (echo Done: '+Z+') else (echo Zip failed. Please send the files in the opened folder. & explorer "%R%")','pause',''].join('\r\n'));
/* 關掉用不到的後門：不能拿這個程式當 Node 執行，也不接受除錯參數 */
const {flipFuses,FuseVersion,FuseV1Options:F}=await import(require('url').pathToFileURL(path.join(path.resolve(NM),'@electron/fuses/dist/index.js')).href);
await flipFuses(path.join(OUT,'NYANKO WILDS.exe'),{version:FuseVersion.V1,[F.RunAsNode]:false,[F.EnableNodeOptionsEnvironmentVariable]:false,[F.EnableNodeCliInspectArguments]:false,[F.GrantFileProtocolExtraPrivileges]:false});
console.log('完成',OUT);})().catch(e=>{console.error(e);process.exit(1);});
