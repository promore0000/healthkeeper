import React, { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { ymd } from '../../lib/date'; import { slotAt } from '../../lib/fit'; import { habitDates, habits, NEED, SPAN, type Habit, type HabitDay } from '../../lib/habits'; import { loseBlock, sum } from '../../lib/nutrition'; import { SLOTS } from '../../lib/types';
import { dayStat, useStore, weightOn, type Store } from '../../store'; import { useNav } from '../../nav';
import { Block, Btn, D, T, useTone } from '../../ui/kit'; import { Art, isStill, useTween } from '../../ui/fx'; import type { ArtName } from '../../ui/art'; import { C, TONE, type ToneName } from '../../ui/theme';
const ART: Record<string, ArtName> = { 'weekend-protein': 'o_chicken', 'weekend-kcal': 'o_rice', 'breakfast-dinner': 'o_breakfast', 'move-water': 'o_water', 'weekend-water': 'o_water', 'sleep-kcal': 'o_moon', 'move-day': 'o_shoe' };
const read = (st: Store, date: string): HabitDay => { const d = dayStat(st, date); return { date, logged: d.logged, kcal: d.intake.kcal, protein: d.intake.protein, water: d.water, minutes: d.minutes, sleep: st.diary[date]?.sleep, slots: Object.fromEntries(SLOTS.flatMap(s => { const k = sum(st.meals[date]?.[s.id]?.foods ?? []).kcal; return k ? [[s.id, k]] : []; })) }; };
const show = (v: number, unit: string) => (unit === 'ml' || unit === 'kcal' ? Math.round(v / 10) * 10 : Math.round(v * 10) / 10 >= 10 ? Math.round(v) : Math.round(v * 10) / 10).toLocaleString('ko-KR');
/** 두 묶음을 굵은 막대 둘로 견준다. 이름과 숫자는 막대 안에 쓰지 않는다. 막대가 짧아도 잘리지 않게 하려는 것이다 */
function Versus({ h }: { h: Habit }) {
  const t = useTone(); const k = useTween(1, 900, isStill() ? 1 : 0); const top = Math.max(h.a.v, h.b.v) || 1;
  return <View style={{ gap: 14 }}>{[h.a, h.b].map((s, i) => <View key={s.name} accessible accessibilityLabel={`${s.name} ${show(s.v, h.unit)}${h.unit}`} style={{ gap: 5 }}>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T v="strong">{s.name}</T><D size={i ? 22 : 30}>{show(s.v, h.unit)}<D size={15}>{h.unit}</D></D></View>
    <View style={{ height: 26, borderRadius: 13, backgroundColor: t.deep, overflow: 'hidden' }}><View style={{ height: 26, borderRadius: 13, width: `${Math.max(6, s.v / top * 100 * k)}%`, backgroundColor: i ? (t === TONE.plain ? C.off : C.white) : t.on === C.white ? t.mark : C.ink }} /></View></View>)}</View>;
}
/** 통계의 '내 습관'. 하나에 색 면 하나씩 */
export const useHabits = () => { const st = useStore(); const today = ymd(); const soft = !!st.profile && !!loseBlock(st.profile, weightOn(st, today)); const days = useMemo(() => habitDates(today).map(d => read(st, d)), [today, st.meals, st.water, st.workouts, st.diary]); return { today, n: days.filter(d => d.logged).length, list: useMemo(() => habits(days, soft), [days, soft]) }; };
export function Habits() {
  const nav = useNav(); const { width } = useWindowDimensions(); const slim = width < 360; const { today, n, list } = useHabits(); const lack = n < NEED;
  let prev: ToneName = 'mood';
  return <><Block tone="mood" style={{ paddingTop: 26, paddingBottom: list.length ? 62 : 40, gap: 0 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 8 }}><D size={slim ? 25 : 30}>{lack ? '조금 더 모이면\n습관이 보여요' : list.length ? `이런 모습이\n${list.length}가지 보여요` : '뚜렷한 습관은\n보이지 않았어요'}</D><T v="sub">{lack ? `최근 ${SPAN}일 가운데 ${NEED}일을 적으면 찾아드려요. 지금은 ${n}일이에요.` : `어제까지 ${SPAN}일 가운데 기록한 ${n}일을 봤어요.`}</T></View><Art name={lack ? 'plan' : 'think'} size={slim ? 104 : 140} bob style={{ marginRight: -8 }} /></View>
    {lack ? <><View accessible accessibilityRole="image" accessibilityLabel={`${NEED}일 가운데 ${n}일`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 26, maxWidth: 7 * 48 }}>{Array.from({ length: NEED }, (_, i) => <View key={i} style={{ width: slim ? 32 : 40, height: slim ? 32 : 40, borderRadius: 20, backgroundColor: i < n ? C.ink : '#C6B3FA' }} />)}</View><Btn title="오늘 먹은 것 적기" onPress={() => nav.navigate('Meal', { slot: slotAt(new Date().getHours()), date: today })} style={{ marginTop: 28 }} /></>
      : !list.length && <T style={{ marginTop: 20 }}>요일이나 끼니에 따라 크게 달라지지 않았어요. 고르게 지내고 있다는 뜻일 수 있어요.</T>}
  </Block>
    {list.map(h => { const tone: ToneName = h.topic === prev ? 'plain' : h.topic; prev = tone; return <Block key={h.id} tone={tone} round style={{ paddingTop: 32, paddingBottom: 60, gap: 18 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><D size={slim ? 21 : 24} accessibilityRole="header" style={{ flex: 1 }}>{h.title}</D><Art name={ART[h.id] ?? 'o_search'} size={slim ? 66 : 84} style={{ marginRight: -4 }} /></View><Versus h={h} /><T v="sub">{`${h.note}${h.unit === '번' ? '' : ` ${h.a.name} ${h.a.n}일, ${h.b.name} ${h.b.n}일을 견줬어요.`}`}</T></Block>; })}
    <Block tone={list.length ? 'plain' : 'mood'} round={list.length > 0} style={{ paddingTop: list.length ? 26 : 0, paddingBottom: 6 }}><T v="sub">{list.length ? '우연히 그렇게 보였을 수도 있으니 참고만 해주세요. ' : ''}이 내용은 휴대폰 안에서만 계산하고 어디에도 보내지 않아요.</T></Block></>;
}
