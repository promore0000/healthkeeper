#!/usr/bin/env bash
# 에뮬레이터에 설치하고 켜서, 화면에 보이는 글자와 오류를 기록한다
set -u; mkdir -p smoke; P=com.healthkeeper.diet
dump() { adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml smoke/ui.xml >/dev/null 2>&1; python3 - "$1" <<'PY'
import re,sys
s=open('smoke/ui.xml',encoding='utf8').read(); t=[]
for n in re.findall(r'<node [^>]*>',s):
    for k in ('text','content-desc'):
        m=re.search(k+r'="([^"]+)"',n)
        if m and m[1] not in t: t.append(m[1])
print(f'[{sys.argv[1]}]',sorted(set(re.findall(r'package="([^"]+)"',s))),' | '.join(t)[:900])
PY
}
# 글자를 찾아 누른다
press() { XY=$(python3 - "$1" <<'PY'
import re,sys
s=open('smoke/ui.xml',encoding='utf8').read()
m=re.search(r'(?:text|content-desc)="'+re.escape(sys.argv[1])+r'"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s)
print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')
PY
); [ -n "$XY" ] && adb shell input tap $XY; }
adb install -r healthkeeper-test.apk || exit 1
ACT=$(adb shell cmd package resolve-activity --brief $P | tail -1 | tr -d '\r'); echo "실행: $ACT"
start() { adb shell input keyevent 3; sleep 2; adb shell am start -W -n "$ACT"; }
adb logcat -c; start; FOUND=
for i in $(seq 1 12); do sleep 10; dump "켠 뒤 $((i*10))초"; grep -q "시작하기" smoke/ui.xml && { FOUND=1; break; }; press "Wait"; adb shell pidof $P >/dev/null || { echo "--- 켜져 있지 않아요. 오류 기록:"; adb logcat -b crash -d | tail -40; echo "다시 켜요"; start; }; done
adb exec-out screencap -p > smoke/1.png
[ -n "$FOUND" ] && { press "시작하기"; sleep 6; dump "시작하기 누른 뒤"; adb exec-out screencap -p > smoke/2.png; }
adb logcat -d > smoke/logcat.txt; echo "--- 오류 기록"; grep -E "FATAL EXCEPTION|E AndroidRuntime|ReactNativeJS|SoLoader|ANR in" smoke/logcat.txt | tail -40 | cut -c1-400; adb logcat -b crash -d | tail -30
adb shell pidof $P || { echo "앱이 꺼졌어요"; exit 1; }
[ -n "$FOUND" ] || { echo "첫 화면을 찾지 못했어요"; exit 1; }
grep -q "이름 또는 별명" smoke/ui.xml || { echo "다음 화면으로 넘어가지 않아요"; exit 1; }
echo "앱이 켜지고 첫 화면이 움직여요"
