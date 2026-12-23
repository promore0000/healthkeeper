#!/usr/bin/env bash
# 에뮬레이터에 설치하고 켜서 화면과 오류 기록을 남긴다
set -u; mkdir -p smoke; P=com.healthkeeper.diet
adb install -r healthkeeper-test.apk || exit 1
adb logcat -c; adb shell monkey -p $P -c android.intent.category.LAUNCHER 1; sleep 25
adb exec-out screencap -p > smoke/1.png
adb shell uiautomator dump /sdcard/u.xml >/dev/null; adb pull /sdcard/u.xml smoke/ui.xml
XY=$(python3 - <<'PY'
import re
s=open('smoke/ui.xml',encoding='utf8').read(); m=re.search(r'(?:text|content-desc)="시작하기"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s)
print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')
PY
)
[ -n "$XY" ] && adb shell input tap $XY; sleep 5; adb exec-out screencap -p > smoke/2.png
adb logcat -d > smoke/logcat.txt; grep -E "FATAL EXCEPTION|ReactNativeJS.*Error" -A15 smoke/logcat.txt > smoke/errors.txt; cat smoke/errors.txt
adb shell pidof $P || { echo "앱이 꺼졌어요"; exit 1; }
[ -n "$XY" ] || { echo "첫 화면을 찾지 못했어요"; exit 1; }
