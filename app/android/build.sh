#!/bin/bash
# 不用 Gradle 直接打包 APK。需要：JDK 17 以上、Android build-tools 35、platform 35
# 用法：BT=<build-tools 目錄> PF=<platform 目錄> KS=<金鑰檔> KP=<金鑰密碼> bash build.sh <輸出.apk>
set -e; cd "$(dirname "$0")"; O=$(mktemp -d); OUT=${1:?輸出檔名}
"$BT/aapt2" compile --dir res -o "$O/res.zip"
mkdir -p "$O/assets" "$O/cls" "$O/dex"; cp -r ../www "$O/assets/www"
# 手機版和網頁版相同：不含光線追蹤與 DLSS
python3 - "$O/assets/www/index.html" <<'P'
import sys
p=sys.argv[1];h=open(p,encoding='utf8').read();assert h.count('/*__WEB__*/false')==1
open(p,'w',encoding='utf8').write(h.replace('/*__WEB__*/false','true'))
P
"$BT/aapt2" link -o "$O/a.apk" -I "$PF/android.jar" --manifest AndroidManifest.xml -A "$O/assets" --java "$O/gen" -0 woff2 "$O/res.zip"
javac -nowarn -encoding UTF-8 -source 11 -target 11 -classpath "$PF/android.jar" -d "$O/cls" $(find src "$O/gen" -name '*.java') 2>&1 | grep -v "^Picked\|^warning\|^Note\|warnings\?$" || true
"$BT/d8" --release --min-api 26 --lib "$PF/android.jar" --output "$O/dex" $(find "$O/cls" -name '*.class')
(cd "$O/dex" && python3 -c "import zipfile;z=zipfile.ZipFile('$O/a.apk','a',zipfile.ZIP_DEFLATED);z.write('classes.dex')")
"$BT/zipalign" -f -P 16 4 "$O/a.apk" "$O/b.apk"
"$BT/apksigner" sign --ks "$KS" --ks-pass env:KP --out "$OUT" "$O/b.apk"; rm -rf "$O" "$OUT.idsig"; ls -la "$OUT"
