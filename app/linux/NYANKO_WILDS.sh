#!/usr/bin/env bash
# NYANKO WILDS／喵境荒野　Linux 啟動腳本
# 用法：./NYANKO_WILDS.sh [--api=d3d11|d3d12|vulkan] [--check] [其他參數]
set -u
here=$(cd -- "$(dirname -- "$(readlink -f -- "${BASH_SOURCE[0]}")")" && pwd -P) || exit 1
exe='NYANKO WILDS.exe'

usage(){ cat <<'T'
用法：./NYANKO_WILDS.sh [選項]
  --api=d3d11    Direct3D 11，由 DXVK 轉成 Vulkan（預設，建議）
  --api=vulkan   直接使用 Vulkan
  --api=d3d12    Direct3D 12，由 vkd3d-proton 與 DXVK 轉成 Vulkan（實驗）
  --check        只檢查環境並準備 Wine 資料夾，不開遊戲
  --separate-gpu 繪圖放在獨立的程序（一般不需要，見 README_Linux.txt）
  --help         顯示說明
其他參數會原樣交給遊戲。選過的介面會記住，也可以在遊戲設定中更換。
環境變數：
  NYANKO_PREFIX  Wine 資料夾（預設 ~/.local/share/nyanko-wilds/prefix，存檔也在裡面）
  WINE           指定 wine 執行檔
T
}
say(){ printf '%s\n' "$*"; }
# 從檔案管理員開啟時沒有終端機，錯誤改用視窗顯示
die(){ printf '錯誤：%s\n' "$*" >&2
  if [ ! -t 2 ]&&[ -n "${DISPLAY:-}${WAYLAND_DISPLAY:-}" ];then
    if command -v zenity >/dev/null;then zenity --error --title='NYANKO WILDS' --text="$*" 2>/dev/null
    elif command -v kdialog >/dev/null;then kdialog --title 'NYANKO WILDS' --error "$*" 2>/dev/null;fi
  fi;exit 1; }

check=0;gpu_flag=--in-process-gpu;args=()
for a in "$@";do case "$a" in
  -h|--help) usage;exit 0;;
  --check) check=1;;
  --separate-gpu) gpu_flag='';;
  --api=d3d11|--api=d3d12|--api=vulkan) args+=("$a");;
  --api=*) die "不認得的繪圖介面 ${a#--api=}，可用 d3d11、d3d12、vulkan";;
  *) args+=("$a");;
esac;done

[ "$(uname -m)" = x86_64 ]||die '只支援 x86_64 處理器。'
for f in "$exe" linux/dxvk/d3d11.dll linux/dxvk/dxgi.dll linux/vkd3d-proton/d3d12.dll linux/vkd3d-proton/d3d12core.dll;do
  [ -f "$here/$f" ]||die "缺少檔案 $f，請重新解壓縮整個資料夾。";done

# 語系不是 UTF-8 時，Wine 讀不到含中文的路徑
[ "$(locale charmap 2>/dev/null)" = UTF-8 ]||export LC_ALL=C.UTF-8

# Wine
wine=${WINE:-$(command -v wine||command -v wine64||true)}
command -v "${wine:-/沒有 wine}" >/dev/null||die '找不到 Wine。請先安裝，例如：
Ubuntu／Debian：sudo apt install wine
Fedora：sudo dnf install wine
Arch：sudo pacman -S wine'
ver=$("$wine" --version 2>/dev/null|grep -o 'wine-[0-9][0-9.]*'|head -n1);major=${ver#wine-};major=${major%%.*}
say "Wine：${ver:-版本不明}（$wine）"
case "$major" in ''|*[!0-9]*) ;; *) [ "$major" -ge 9 ]||say '提醒：建議使用 Wine 9.0 以上，舊版沒有測試過。';;esac

# Vulkan：只提醒，不阻擋
if command -v vulkaninfo >/dev/null;then
  if vk=$(timeout 15 vulkaninfo --summary 2>/dev/null)&&gpu=$(sed -n 's/^[[:space:]]*deviceName[[:space:]]*=[[:space:]]*//p' <<<"$vk")&&[ -n "$gpu" ];then
    while IFS= read -r g;do say "Vulkan 顯示卡：$g";done <<<"$gpu"
    grep -qiv 'llvmpipe\|swiftshader' <<<"$gpu"||say '提醒：只找到軟體繪圖，遊戲會非常慢。請安裝顯示卡的 Vulkan 驅動程式。'
  else say '提醒：vulkaninfo 沒有找到可用的顯示卡。遊戲需要 Vulkan 1.3，請檢查驅動程式。';fi
else say '提醒：沒有安裝 vulkaninfo（套件 vulkan-tools），略過 Vulkan 檢查。遊戲需要支援 Vulkan 1.3 的驅動程式。';fi

# 記憶體映射上限：系統預設只有 65530，繪圖驅動準備著色器時可能用完而閃退
maps=$(cat /proc/sys/vm/max_map_count 2>/dev/null);case "$maps" in ''|*[!0-9]*) maps=1048576;; esac
maps_fix='sudo sysctl -w vm.max_map_count=1048576
重開機後仍保留：
echo vm.max_map_count=1048576 | sudo tee /etc/sysctl.d/99-nyanko-wilds.conf'
[ "$maps" -ge 262144 ]||say "提醒：系統的記憶體映射上限偏低（$maps），遊戲可能在準備畫面時閃退。建議先執行：
$maps_fix"

# 獨立的 Wine 資料夾，不動到使用者原本的 ~/.wine
base=${XDG_DATA_HOME:-$HOME/.local/share}/nyanko-wilds
prefix=${NYANKO_PREFIX:-$base/prefix};case "$prefix" in /*) ;; *) prefix=$PWD/$prefix;;esac
mkdir -p -- "$prefix" "$base/log"||die "無法建立資料夾 $prefix"
export WINEPREFIX=$prefix WINEARCH=win64 WINEDEBUG=${WINEDEBUG:--all}
# n,b：先用安裝進去的 DXVK／vkd3d-proton；vulkan-1 一律走 Wine 內建的橋接；mscoree、mshtml 用不到，避免跳出安裝視窗
export WINEDLLOVERRIDES="d3d11,dxgi,d3d12,d3d12core=n,b;d3dcompiler_47=n,b;vulkan-1=b;mscoree=;mshtml=${WINEDLLOVERRIDES:+;$WINEDLLOVERRIDES}"
sys=$prefix/drive_c/windows/system32
if [ ! -f "$prefix/system.reg" ]||[ ! -d "$sys" ];then
  say '第一次開啟，正在建立 Wine 資料夾，約需一分鐘……'
  "$wine" wineboot -i >"$base/log/wineboot.log" 2>&1
  # 等登錄檔寫入磁碟
  for _ in $(seq 60);do [ -f "$prefix/system.reg" ]&&break;sleep 1;done
  [ -f "$prefix/system.reg" ]&&[ -d "$sys" ]||die "Wine 資料夾建立失敗，紀錄在 $base/log/wineboot.log"
fi
# 每次比對內容，Wine 更新後被換掉也會補回
for f in dxvk/d3d11 dxvk/dxgi vkd3d-proton/d3d12 vkd3d-proton/d3d12core;do
  d=$sys/${f##*/}.dll
  cmp -s -- "$here/linux/$f.dll" "$d"||{ rm -f -- "$d"&&cp -- "$here/linux/$f.dll" "$d"&&chmod 644 -- "$d";}||die "無法安裝 ${f##*/}.dll 到 $sys"
done
say 'DXVK 2.4.1、vkd3d-proton 2.14.1：已就緒'

export NYANKO_WINE=1
# 顯示真正的 NVIDIA 顯示卡名稱（DXVK 預設會改報成 AMD）
export DXVK_CONFIG=${DXVK_CONFIG:-dxgi.hideNvidiaGpu = False}
export DXVK_LOG_PATH=${DXVK_LOG_PATH:-Z:$base/log} DXVK_LOG_LEVEL=${DXVK_LOG_LEVEL:-info}
[ "$check" = 0 ]||{ say "檢查完成。Wine 資料夾：$prefix";exit 0;}

cd -- "$here"||exit 1
log=$base/log/game.log;t=$SECONDS
say "啟動遊戲，紀錄在 $base/log"
# Chromium 的沙箱在 Wine 中常無法運作；遊戲只載入隨附的檔案，不連外部網頁
# Wine 的 Vulkan 不能畫到別的程序的視窗：繪圖放在獨立程序時，會退回逐幀搬回處理器的慢速顯示，所以預設放在同一個程序
"$wine" "$exe" --no-sandbox --ignore-gpu-blocklist ${gpu_flag:+"$gpu_flag"} ${args[@]+"${args[@]}"} >"$log" 2>&1
rc=$?
if [ "$maps" -lt 262144 ]&&grep -aq 'Assertion failed.*vk' "$log";then die "繪圖驅動用完記憶體映射而閃退（上限 $maps）。請執行下列指令後再開遊戲：
$maps_fix";fi
[ "$rc" = 0 ]||[ $((SECONDS-t)) -gt 20 ]||die "遊戲很快就結束（代碼 $rc）。紀錄：$log"
exit "$rc"
