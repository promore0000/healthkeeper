#!/usr/bin/env bash
# 에뮬레이터에 설치하고 켜서, 화면에 보이는 글자와 오류를 기록한다
set -u; mkdir -p smoke; P=com.harukkini.app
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
adb install -r harukkini-test.apk || exit 1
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
# 앞부분이 맞는 글자를 찾아 누른다. 선택지는 이름과 설명이 한 덩어리로 읽힌다
begin() { XY=$(python3 - "$1" <<'PY'
import re,sys
s=open('smoke/ui.xml',encoding='utf8').read()
m=re.search(r'(?:text|content-desc)="'+re.escape(sys.argv[1])+r'[^"]*"[^>]*bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"',s)
print((int(m[1])+int(m[3]))//2,(int(m[2])+int(m[4]))//2) if m else print('')
PY
); [ -n "$XY" ] && adb shell input tap $XY; }
has() { grep -qE "$1" smoke/ui.xml; }
alive() { adb shell pidof $P >/dev/null || { echo "$1에서 앱이 꺼졌어요"; adb logcat -b crash -d | tail -40; exit 1; }; }
# 질문에 답하며 끝까지 간다. 순서가 바뀌어도 보이는 것을 누른다
HOME_OK=
for i in $(seq 1 40); do
  dump "처음 설정 $i" >/dev/null; has '="통계' && has '="내 정보' && { HOME_OK=1; break; }
  for x in "좋아요, 다음" "나중에 할게요" "건너뛰기" "계획 보기" "기록 시작하기" "여성" "해당 없어요" "유지" "가볍게 움직여요" "균형 식단"; do begin "$x" && continue 2; done
  # 가장 어려운 점은 첫 번째 선택지를 고른다
  begin "야식" || press "다음" || sleep 2; sleep 2
done
adb exec-out screencap -p > smoke/3.png; alive "처음 설정"
[ -n "$HOME_OK" ] || { dump "멈춘 화면"; echo "처음 설정을 끝까지 마치지 못했어요"; exit 1; }
sleep 4; dump "오늘 화면"; begin "함께" || { echo "함께 탭이 없어요"; exit 1; }
sleep 8; dump "함께"; adb exec-out screencap -p > smoke/4.png; alive "함께"; has "함께|반가워요" || { echo "함께 화면이 비어 있어요"; exit 1; }
# 위젯이 쓰는 주소로 화면이 열리는지 함께 본다
open() { adb shell am start -W -a android.intent.action.VIEW -d "harukkini://$1" $P >/dev/null; sleep 6; dump "$1"; adb exec-out screencap -p > "smoke/link-$1.png"; alive "$1"; has "$2" || { echo "$1 화면이 열리지 않아요"; exit 1; }; }
open room "꾸미기|옷장|상점"; open food "검색|찾기|이름"; open workout "어떤 운동을"
# 광고 보고 받기: 시험 광고가 뜨는지 본다. 광고가 없는 날도 있으니 뜨지 않은 것만으로는 실패로 보지 않는다
adb shell am start -W -a android.intent.action.VIEW -d "harukkini://room" $P >/dev/null; sleep 5; dump "마이룸"; begin "가진 코인"; sleep 3; dump "코인"; has "광고 보고 받기" || { echo "광고 버튼이 없어요"; exit 1; }
press "광고 보고 받기"; for i in $(seq 1 12); do sleep 2; adb shell dumpsys activity activities | grep -q "AdActivity" && { echo "시험 광고가 떴어요"; sleep 4; break; }; done; adb exec-out screencap -p > smoke/ad.png; dump "광고"; alive "광고"
adb shell am force-stop $P; start; sleep 8; alive "광고 뒤 다시 켜기"
# 이름은 com.harukkini.app/com.harukkini.app.widget.Quick처럼 길게 나온다
adb shell dumpsys appwidget > smoke/widgets.txt; for w in Eat Quick; do grep -qE "$P/($P)?\.widget\.$w" smoke/widgets.txt || { echo "홈 화면 위젯 $w가 등록되지 않았어요"; grep -n "harukkini" smoke/widgets.txt | head; exit 1; }; done
adb logcat -d > smoke/logcat.txt; grep -E "FATAL EXCEPTION|ReactNativeJS.*(Error|error)" smoke/logcat.txt | tail -20 | cut -c1-400
grep -q "FATAL EXCEPTION" smoke/logcat.txt && { echo "앱이 꺼진 기록이 있어요"; exit 1; }
echo "함께, 마이룸, 기록 화면과 위젯이 모두 열려요"
