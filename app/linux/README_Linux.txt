NYANKO WILDS／喵境荒野　Linux 版（Wine）

一、需要的環境
- x86_64 的 Linux，Wine 9.0 以上（64 位元即可，不需要 wine32）。
- 支援 Vulkan 1.3 的顯示卡與驅動程式。光追需要支援 Vulkan 光線查詢（ray query）的顯示卡。
- 選用：vulkan-tools（提供 vulkaninfo，啟動時會用它檢查顯示卡）。

二、執行
1. 解壓縮整個資料夾，路徑可以有空白或中文。
2. 執行 ./NYANKO_WILDS.sh。若沒有執行權限：chmod +x NYANKO_WILDS.sh
3. 第一次會建立專用的 Wine 資料夾，約需一分鐘，不會動到 ~/.wine。
只想檢查環境：./NYANKO_WILDS.sh --check

三、繪圖介面
遊戲最後都以 Vulkan 繪圖，差別在由誰轉換：
  --api=d3d11    Direct3D 11 → DXVK → Vulkan（預設，建議）
  --api=vulkan   遊戲的繪圖層（ANGLE）直接輸出 Vulkan
  --api=d3d12    Direct3D 12 → vkd3d-proton 與 DXVK → Vulkan（實驗）
預設不用「直接 Vulkan」的原因：在 Windows 的 RTX 4050 筆電上實測，ANGLE 的 Vulkan 約 50 FPS，Direct3D 11 約 100 FPS 以上。
兩種都可以試，選過的介面會記住，也可以在 設定 → 畫質 更換。
設定頁或效能資訊顯示 Direct3D 11 時，指的是遊戲使用的介面；實際由 DXVK 轉成 Vulkan。

四、光追
光追程式 nyanko-rt.exe 只使用 Vulkan，不受上面的選項影響，會自動啟動。
找不到支援的顯示卡時，遊戲改用著色器計算。

五、DLSS
Linux 版不含 DLSS 顯示模式、DLSS 補幀與 Reflex。這些功能要在兩個程式之間共用 Direct3D 貼圖，屬於 Windows 版的功能。
請使用內建的 FSR 式升頻與補幀。

六、存檔、紀錄與移除
- Wine 資料夾：~/.local/share/nyanko-wilds/prefix（可用環境變數 NYANKO_PREFIX 更換）
- 存檔也在裡面：drive_c/users/<使用者名稱>/AppData/Roaming/NYANKO WILDS。刪除 Wine 資料夾前請先備份。
- 紀錄：~/.local/share/nyanko-wilds/log。回報問題時請附上這個資料夾，以及存檔資料夾裡的 rt.log。
- 移除：刪除遊戲資料夾與 ~/.local/share/nyanko-wilds。

七、常見狀況
- 準備畫面時閃退：系統的記憶體映射上限太低（預設 65530）。啟動腳本會檢查並提醒，執行下列指令即可：
  sudo sysctl -w vm.max_map_count=1048576
  重開機後仍保留：echo vm.max_map_count=1048576 | sudo tee /etc/sysctl.d/99-nyanko-wilds.conf
- 雙顯示卡（NVIDIA）用錯顯示卡：__NV_PRIME_RENDER_OFFLOAD=1 __VK_LAYER_NV_optimus=NVIDIA_only ./NYANKO_WILDS.sh
- 遊戲以 --in-process-gpu 執行：Wine 9 的 Vulkan 不能畫到別的程序的視窗，否則會退回很慢的顯示方式。
  較新的 Wine 若已支援，可以加 --separate-gpu 比較看看；顯示卡出錯時比較不會整個關閉。
- 沒有畫面：先試 ./NYANKO_WILDS.sh --api=vulkan，再試 --separate-gpu（會比較慢）。
- 啟動腳本會關閉 Chromium 的沙箱，因為它在 Wine 裡常無法運作。遊戲只載入資料夾內的檔案。

八、授權
Linux 版的 NYANKO WILDS.exe 有一項修補：Wine 9 缺少 IsWindowArranged 函式，會讓 Electron 在顯示視窗時中止，
所以改查用途相容的 IsHungAppWindow。除此之外與 Windows 版相同。
DXVK（zlib）、vkd3d-proton（LGPL 2.1）的授權全文與原始碼網址在 linux/licenses。
Electron 與 Chromium 的授權在 LICENSE.electron.txt 與 LICENSES.chromium.html。
three.js r160（MIT）；Barlow Condensed、Noto Sans TC、Noto Serif TC 字型（SIL OFL 1.1）。
操作與遊戲說明見 README.txt。
