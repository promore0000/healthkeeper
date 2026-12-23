import React, { useRef } from 'react';
import { Animated, PanResponder, Platform, Pressable, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { addDays, label, parse, WEEK, ymd } from '../../lib/date';
import { coinsOf, dayStat, goalOn, useStore } from '../../store'; import { streakNow } from '../../lib/growth'; import { useNav } from '../../nav';
import { D, IconBtn, T, tap } from '../../ui/kit'; import { isStill } from '../../ui/fx'; import { Icon } from '../../ui/Icon'; import { Coin } from '../../ui/RoomView'; import { C } from '../../ui/theme';
const goWeek = (d: number) => { const { date, set } = useStore.getState(); const t = ymd(), x = addDays(date, d * 7); set({ date: x > t ? t : x }); };
/** 날짜를 누르면 달력이 열린다 */
export function Title({ today, page }: { today: string; page: number }) {
  const nav = useNav(); const st = useStore(); const run = streakNow(st).n; const now = st.date === today; const coins = coinsOf(st);
  return <View style={{ width: '100%', maxWidth: page, alignSelf: 'center', paddingLeft: 20, paddingRight: 9, paddingTop: 8, flexDirection: 'row', alignItems: 'center' }}>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label(st.date)}, 달력 열기`} onPress={() => { tap(); nav.navigate('Calendar'); }} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.6 : 1 })}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><D size={25} numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>{page < 360 ? label(st.date).replace(/ .요일$/, '') : label(st.date)}</D><View style={{ transform: [{ rotate: '90deg' }] }}><Icon name="next" size={18} color={C.ink} width={3} /></View></View><T v="sub">{run > 1 ? `${run}일째 기록하고 있어요` : now ? '오늘 하루도 함께해요' : '지난 기록을 보고 있어요'}</T></Pressable>
    {!now && <Pressable accessibilityRole="button" accessibilityLabel="오늘로 돌아가기" hitSlop={5} onPress={() => { tap(); st.set({ date: today }); }} style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 15, borderRadius: 20, backgroundColor: C.ink, justifyContent: 'center', opacity: pressed ? 0.7 : 1 })}><T v="strong" c={C.white} style={{ fontSize: 15 }}>오늘로</T></Pressable>}
    {now && st.rewardsOn && <Pressable accessibilityRole="button" accessibilityLabel={`코인 ${coins}개, 키피네 집 열기`} hitSlop={4} onPress={() => { tap(); nav.navigate('MyRoom'); }} style={({ pressed }) => ({ minHeight: 40, paddingLeft: 9, paddingRight: 13, borderRadius: 20, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', gap: 6, opacity: pressed ? 0.7 : 1 })}><Coin size={22} /><T v="strong">{coins.toLocaleString('ko-KR')}</T></Pressable>}
    <IconBtn name="bell" label="알림 설정" onPress={() => nav.navigate('Reminders')} />
  </View>;
}
/** 한 주. 옆으로 밀거나 양 끝 화살표로 주를 넘긴다 */
export function Week({ today, page: wide }: { today: string; page: number }) {
  const st = useStore(); const { date } = st; const x = useRef(new Animated.Value(0)).current; const n = Platform.OS !== 'web';
  const strip = Array.from({ length: 7 }, (_, k) => addDays(addDays(date, -parse(date).getDay()), k)); const lastWeek = strip[6] >= today; const pill = Math.min(40, (wide - 64) / 7 - 2), ring = pill - 4, R = ring / 2 - 3, LEN = 2 * Math.PI * R;
  const slide = (d: number) => { if (d > 0 && strip[6] >= ymd()) { Animated.spring(x, { toValue: 0, useNativeDriver: n }).start(); return; } if (isStill()) { x.setValue(0); goWeek(d); return; } Animated.timing(x, { toValue: -d * wide * 0.6, duration: 130, useNativeDriver: n }).start(() => { goWeek(d); x.setValue(d * wide * 0.35); Animated.timing(x, { toValue: 0, duration: 170, useNativeDriver: n }).start(); }); };
  const go = useRef(slide); go.current = slide;
  const pan = useRef(PanResponder.create({
    // 날짜 버튼이 먼저 손가락을 잡으므로, 옆으로 밀 때는 가로채야 한다
    onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
    onPanResponderMove: (_, g) => x.setValue(g.dx * 0.7),
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 46) { tap(); go.current(g.dx < 0 ? 1 : -1); } else Animated.spring(x, { toValue: 0, useNativeDriver: n }).start(); },
    onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: n }).start(),
  })).current;
  const arrow = (d: number, name: string, off?: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={name} aria-disabled={!!off} disabled={off} hitSlop={{ top: 0, bottom: 0, left: 8, right: 4 }} onPress={() => { tap(); slide(d); }} style={({ pressed }) => ({ width: 26, height: 64, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1, transform: [{ rotate: d < 0 ? '180deg' : '0deg' }] })}><Icon name="next" size={16} color={off ? C.off : C.sub} width={2.6} /></Pressable>;
  return <View style={{ backgroundColor: C.ground, overflow: 'hidden' }}><View style={{ width: '100%', maxWidth: wide, alignSelf: 'center', flexDirection: 'row', paddingHorizontal: 6, paddingTop: 8, paddingBottom: 12 }}>
    {arrow(-1, '지난주')}
    <Animated.View {...pan.panHandlers} accessibilityRole="tablist" style={[{ flex: 1, flexDirection: 'row', transform: [{ translateX: x }] }, Platform.OS === 'web' && ({ userSelect: 'none', touchAction: 'pan-y' } as object)]}>{strip.map(k => {
      const on = k === date, fut = k > today, s = dayStat(st, k), g = goalOn(st, k).kcal; const has = Object.keys(st.meals[k] ?? {}).length > 0; const v = Math.min(1, s.intake.kcal / (g || 1));
      return <Pressable key={k} disabled={fut} accessibilityRole="tab" accessibilityLabel={`${label(k)}${has ? `, ${Math.round(s.intake.kcal)}kcal 기록` : ''}`} aria-selected={on} aria-disabled={fut} onPress={() => { tap(); st.set({ date: k }); }} style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ width: pill, height: 64, borderRadius: pill / 2, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 3, backgroundColor: on ? C.ink : 'transparent' }}>
          <T v="tiny" c={on ? C.white : C.sub} style={{ fontWeight: on ? '700' : '500' }}>{k === today && !on ? '오늘' : WEEK[parse(k).getDay()]}</T>
          <View style={{ width: ring, height: 36, alignItems: 'center', justifyContent: 'center' }}><View style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}><Svg width={ring} height={ring}>{!fut && <Circle cx={ring / 2} cy={ring / 2} r={R} stroke={on ? '#46484D' : C.soft2} strokeWidth={3.4} fill="none" />}{v > 0 && <Circle cx={ring / 2} cy={ring / 2} r={R} stroke={C.fire} strokeWidth={3.4} strokeLinecap="round" fill="none" strokeDasharray={`${LEN * v} ${LEN}`} />}</Svg></View>
            <T c={on ? C.white : fut ? C.faint : C.ink} style={{ fontSize: 14, lineHeight: 18, fontWeight: fut ? '400' : '700', letterSpacing: -0.4 }}>{parse(k).getDate()}</T></View>
        </View></Pressable>; })}</Animated.View>
    {arrow(1, '다음 주', lastWeek)}
  </View></View>;
}
