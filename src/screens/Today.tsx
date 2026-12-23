import React from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, hms, label, parse, WEEK, ymd } from '../lib/date';
import { canFast, sum } from '../lib/nutrition';
import { endsAt, progress } from '../lib/fasting';
import { SLOTS } from '../lib/types';
import { dayStat, goalOn, streak, useStore, waterGoalOn, weightOn } from '../store';
import { useNav } from '../nav'; import { useNow } from './useNow';
import { Bar, Btn, Card, confirm, IconBtn, Num, Row, s as S, Section, T, tap } from '../ui/kit';
import { Icon } from '../ui/Icon'; import { Bell, Keepy } from '../ui/Keepy'; import { C, MACRO } from '../ui/theme';
const COND = ['힘듦', '그저 그럼', '보통', '좋음', '최고'];
const n = (x: number) => Math.round(x).toLocaleString('ko-KR');
export function Today() {
  const win = useWindowDimensions(); const wide = Math.min(win.width, 620); const bell = Math.min(236, wide * 0.58);
  const i = useSafeAreaInsets(); const focus = useIsFocused(); const nav = useNav(); const st = useStore(); const now = useNow(st.fast ? 1000 : 60000); const { date, set } = st; const today = ymd(new Date(now));
  const d = dayStat(st, date), g = goalOn(st, date), kg = weightOn(st, date), wg = waterGoalOn(st, date); const eaten = Math.round(d.intake.kcal), left = g.kcal - eaten; const run = streak(st);
  const strip = Array.from({ length: 7 }, (_, k) => addDays(addDays(date, -parse(date).getDay()), k)); const works = st.workouts.filter(w => w.date === date);
  const prev = Object.keys(st.weights).filter(x => x < date).sort().pop(); const w = st.weights[date]; const diff = w && prev ? Math.round((w - st.weights[prev]) * 10) / 10 : null;
  return (
    <ScrollView style={{ backgroundColor: C.ground }} contentContainerStyle={{ paddingBottom: 40 }}>{focus && <StatusBar style="dark" />}
      <View style={[S.wrap, { flexGrow: 0, gap: 0, paddingTop: i.top + 10, overflow: 'hidden' }]}>
        <View style={S.between}><Pressable accessibilityRole="button" accessibilityLabel="오늘로 이동" onPress={() => set({ date: today })} style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}><T v="h2">{label(date)}</T>{date !== today ? <T v="tiny" style={{ textDecorationLine: 'underline' }}>오늘로 돌아가기</T> : run > 1 ? <T v="tiny">{run}일째 기록하고 있어요</T> : null}</Pressable>
          <View style={{ flexDirection: 'row', marginRight: -11 }}><IconBtn name="back" label="지난주" onPress={() => set({ date: addDays(date, -7) })} /><IconBtn name="next" label="다음 주" color={addDays(date, 1) > today ? C.off : C.ink} onPress={() => { const x = addDays(date, 7); set({ date: x > today ? today : x }); }} /><IconBtn name="bell" label="알림 설정" onPress={() => nav.navigate('Reminders')} /></View></View>
        <View accessibilityRole="tablist" style={{ flexDirection: 'row', marginHorizontal: -20, paddingHorizontal: 10, marginTop: 8, borderBottomWidth: 1, borderBottomColor: C.line }}>{strip.map(x => { const on = x === date, fut = x > today, has = Object.keys(st.meals[x] ?? {}).length > 0; return <Pressable key={x} disabled={fut} accessibilityRole="tab" accessibilityLabel={`${label(x)}${has ? ', 기록 있음' : ''}`} aria-selected={on} onPress={() => { tap(); set({ date: x }); }} style={{ flex: 1, alignItems: 'center', gap: 2, paddingTop: 6, paddingBottom: 9, borderBottomWidth: 3, marginBottom: -1, borderBottomColor: on ? C.ink : 'transparent' }}><T v="tiny" c={fut ? C.off : C.sub}>{WEEK[parse(x).getDay()]}</T><T c={fut ? C.off : has || on ? C.ink : C.faint} style={{ fontSize: 17, fontWeight: on ? '800' : has ? '600' : '400' }}>{parse(x).getDate()}</T></Pressable>; })}</View>
        <View style={{ minHeight: bell + 40, justifyContent: 'center', paddingVertical: 22 }}>
          <View accessible accessibilityRole="image" accessibilityLabel={`목표의 ${Math.round(eaten / g.kcal * 100)}퍼센트를 먹었어요`} style={{ position: 'absolute', right: -20 - bell * 0.25, top: 20 }}><Bell size={bell} level={eaten / g.kcal} /></View>
          <View style={{ maxWidth: wide - 40 - bell * 0.6, gap: 2 }}><T v="sub" c={C.ink} style={{ fontWeight: '600' }}>먹은 양</T>
            <Num size={wide < 360 ? 46 : 56} adjustsFontSizeToFit numberOfLines={1}>{n(eaten)}<T v="strong" style={{ letterSpacing: 0 }}> kcal</T></Num>
            <T v="strong" c={left < 0 ? C.fireText : C.ink}>{left >= 0 ? `${n(left)}kcal 더 먹을 수 있어요` : `목표보다 ${n(-left)}kcal 더 먹었어요`}</T>
            <T v="sub">{`하루 목표 ${n(g.kcal)}kcal`}{d.burned > 0 ? `\n운동으로 ${n(d.burned)}kcal 썼어요` : ''}</T></View>
        </View>
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 16 }}>{(['carb', 'protein', 'fat'] as const).map((k, x) => <View key={k} style={{ flex: 1, gap: 3, paddingLeft: x ? 16 : 0, paddingRight: 12, borderLeftWidth: x ? 1 : 0, borderLeftColor: C.line }}><T v="tiny">{MACRO[k].name}</T><T style={{ fontSize: 20, lineHeight: 26, fontWeight: '700' }}>{n(d.intake[k])}g</T><Bar v={d.intake[k] / g[k]} color={d.intake[k] > g[k] * 1.15 ? C.fire : C.ink} h={3} /><T v="tiny">목표 {g[k]}g</T></View>)}</View>
      </View>
      <View style={[S.wrap, { gap: 16 }]}>
        <Section title="식사"><Btn title="사진이나 글로 기록하기" icon="camera" onPress={() => nav.navigate('Ai', { kind: 'meal', date })} /><View>{SLOTS.map((sl, x) => { const m = st.meals[date]?.[sl.id]; const k = sum(m?.foods ?? []).kcal; return <Row key={sl.id} last={x === 3} title={sl.name} sub={m ? m.foods.map(f => f.name).join(', ') || m.memo || '사진 기록' : undefined} onPress={() => (m ? nav.navigate('Meal', { slot: sl.id, date }) : nav.navigate('AddFood', { slot: sl.id, date }))} right={m ? (m.foods.length ? <T style={{ fontSize: 19, fontWeight: '700' }}>{n(k)}<T v="tiny"> kcal</T></T> : undefined) : <Icon name="plus" color={C.ink} />} />; })}</View></Section>
        <Section title="운동" action="추가" onAction={() => nav.navigate('Workout', { date })}><Card style={{ gap: 0 }}>{works.map(x => <Row key={x.id} title={x.name} sub={x.memo || (x.minutes ? `${x.minutes}분` : undefined)} right={x.kcal ? `${x.kcal}kcal` : ' '} onPress={async () => { if (await confirm({ title: '이 운동을 지울까요?', body: x.name, ok: '지우기', danger: true })) set({ workouts: useStore.getState().workouts.filter(y => y.id !== x.id) }); }} />)}
          <Row last title={st.steps[date] ? `${st.steps[date].toLocaleString()}걸음` : works.length ? '걸음 수' : '오늘은 어떤 운동을 했나요?'} sub={st.steps[date] ? '건강 앱에서 가져왔어요' : works.length ? '건강 앱을 연결하면 보여드려요' : '시간만 적어도 소모량을 계산해요'} onPress={st.steps[date] ? undefined : () => nav.navigate('Workout', { date })} /></Card></Section>
        {st.profile && (canFast(st.profile, kg) || st.fast) && date === today && <Section title="단식" action="열기" onAction={() => nav.navigate('Fasting')}><Card>{st.fast ? <><View style={S.between}><T v="strong">{endsAt(st.fast) > now ? `${st.fast.hours}시간 단식 중` : '목표 시간을 채웠어요'}</T><T v="strong">{endsAt(st.fast) > now ? `${hms(endsAt(st.fast) - now)} 남음` : '완료'}</T></View><Bar v={progress(st.fast, now)} /></> : <View style={S.between}><T v="body" c={C.sub} style={{ flex: 1 }}>{st.schedule.on ? `예약된 요일 ${st.schedule.hour}시에 시작해요` : '야식 끊기부터 가볍게 시작해 보세요'}</T><Btn title="시작" kind="soft" onPress={() => nav.navigate('Fasting')} /></View>}</Card></Section>}
        <Section title="물">
          <View style={S.between}><T style={{ fontSize: 24, lineHeight: 30, fontWeight: '700' }}>{n(d.water)}<T v="sub">{` / ${n(wg)}ml`}</T></T><View style={{ flexDirection: 'row', gap: 8 }}><IconBtn name="minus" label="물 250ml 빼기" bg={C.soft} onPress={() => st.addWater(date, -250)} /><Btn title="250ml" icon="plus" kind="soft" onPress={() => st.addWater(date, 250)} style={{ minHeight: 44, paddingHorizontal: 14 }} /></View></View><Bar v={d.water / wg} />
        </Section>
        <Section title="몸 상태"><View><Row title="몸무게" sub={diff === null ? '아침 공복에 재면 가장 정확해요' : diff === 0 ? '지난 기록과 같아요' : `지난 기록보다 ${Math.abs(diff)}kg ${diff > 0 ? '늘었어요' : '줄었어요'}`} right={w ? <T style={{ fontSize: 19, fontWeight: '700' }}>{w}<T v="tiny"> kg</T></T> : <Icon name="plus" color={C.ink} />} onPress={() => nav.navigate('Weight', { date })} />
            {st.supplements.map(x => { const on = (st.taken[date] ?? []).includes(x.id); return <Row key={x.id} title={x.name} checked={on} onPress={() => { tap(); st.toggleTaken(date, x.id); }} right={<View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 1.5, borderColor: on ? C.ink : C.faint, backgroundColor: on ? C.ink : C.white, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={16} color={C.white} width={2.6} />}</View>} />; })}
            <Row last title="영양제 관리" onPress={() => nav.navigate('Supplements')} /></View>
          <T v="strong" style={{ marginTop: 6 }}>오늘 컨디션은 어땠나요?</T><View style={{ flexDirection: 'row' }}>{COND.map((c, x) => { const on = st.condition[date] === x + 1; return <Pressable key={c} accessibilityRole="radio" aria-checked={on} accessibilityLabel={c} onPress={() => { tap(); set({ condition: { ...st.condition, [date]: on ? 0 : x + 1 } }); }} style={{ flex: 1, alignItems: 'center', gap: 5, paddingVertical: 6 }}><Keepy size={40} mood={(['tired', 'soso', 'good', 'great', 'proud'] as const)[x]} color={on ? C.fire : C.off} /><T v="tiny" c={on ? C.ink : C.sub} style={{ fontWeight: on ? '700' : '400' }}>{c}</T></Pressable>; })}</View>
        </Section>
      </View>
    </ScrollView>
  );
}
