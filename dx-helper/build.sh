#!/bin/sh
# 用法：build.sh <Streamline SDK 目錄> <NVAPI 標頭目錄>；需要 mingw-w64（posix 執行緒）
set -e;cd "$(dirname "$0")"
x86_64-w64-mingw32-windres -i nyanko-dx.rc -O coff -o /tmp/nyanko-dx.res
x86_64-w64-mingw32-g++-posix -std=c++17 -O2 -s -static -mwindows -DUNICODE -Wall -Wno-misleading-indentation -Wno-deprecated-declarations $EXTRA -Wno-unknown-pragmas -Wno-cast-function-type -I"$1/include" -isystem "$2" main.cpp /tmp/nyanko-dx.res -o ${OUT:-nyanko-dx.exe} -ld3d11 -ldxgi -ldxguid -ld3dcompiler_47 -luuid -lole32 -lgdi32 -luser32 -limm32 -lshell32
