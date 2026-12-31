#!/usr/bin/env python3
"""讓 Electron 能在 Wine 9 開啟視窗：python3 -I patch-exe.py <exe>
顯示視窗時 Chromium 會向 user32 查詢 IsWindowArranged，查不到就中止程式；Wine 9.0 沒有這個函式。
把查詢的名稱換成同樣是 BOOL(HWND) 的 IsHungAppWindow，正常視窗會得到 FALSE，等於「沒有貼齊排列」。
exe 裡有兩處（Chromium 與 Electron 各一），都只用來查這個函式，一起換掉，長度不變。數量不是剛好兩處就視為失敗。"""
import sys
p=sys.argv[1];b=open(p,'rb').read()
A,B=b'IsWindowArranged\0',b'IsHungAppWindow\0\0'
assert len(A)==len(B)
if b.count(A)!=2:sys.exit(f'失敗：找到 {b.count(A)} 處，Electron 版本可能變了，請重新確認')
open(p,'wb').write(b.replace(A,B));print('已修補 IsWindowArranged（2 處）')
