import React from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, hms, label, parse, WEEK, ymd } from '../lib/date';
import { canFast, macroPct, sum } from '../lib/nutrition';
import { endsAt, progress } from '../lib/fasting';
import { SLOTS } from '../lib/types';
import { dayStat, goalOn, streak, useStore, waterGoalOn, weightOn } from '../store';
import { useNav } from '../nav'; import { useNow } from './useNow';
import { Bar, Btn, Card, confirm, IconBtn, Row, s as S, Section, T, tap } from '../ui/kit';
import { Icon } from '../ui/Icon'; import { Keepy, type Mood } from '../ui/Keepy'; import { C, MACRO } from '../ui/theme';
const COND = ['힘듦', '그저 그럼', '보통', '좋음', '최고'];
const TINT = { breakfast: [C.cornSoft, '#8A6100'], lunch: [C.fireSoft, C.fireText], dinner: [C.plumSoft, C.plum], snack: [C.skySoft, C.sky] } as const;
export function Today() {
  const narrow = useWindowDimensions().width < 360;
  const i = useSafeAreaInsets(); const focus = useIsFocused(); const nav = useNav(); const st = useStore(); const now = useNow(st.fast ? 1000 : 60000); const { date, set } = st; const today = ymd(new Date(now));
  const d = dayStat(st, date), g = goalOn(st, date), kg = weightOn(st, date), wg = waterGoalOn(st, date); const eaten = Math.round(d.intake.kcal), left = g.kcal - eaten; const pct = macroPct(d.intake); const run = streak(st);
  const mood: Mood = !d.logged ? 'good' : left < -g.kcal * 0.15 ? 'soso' : eaten / g.kcal > 0.8 ? 'proud' : 'great';
  const strip = Array.from({ length: 7 }, (_, k) => addDays(addDays(date, -parse(date).getDay()), k)); const works = st.workouts.filter(w => w.date === date);
  const prev = Object.keys(st.weights).filter(x => x < date).sort().pop(); const w = st.weights[date]; const diff = w && prev ? Math.round((w - st.weights[prev]) * 10) / 10 : null;
  return (
    <ScrollView style={{ backgroundColor: C.ground }} contentContainerStyle={{ paddingBottom: 32 }}>{focus && <StatusBar style="light" />}
      <View style={{ backgroundColor: C.green, paddingTop: i.top + 12, paddingBottom: 24, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}><View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, gap: 16 }}>
        <View style={S.between}><Pressable accessibilityRole="button" accessibilityLabel="오늘로 이동" onPress={() => set({ date: today })}><T v="h2" c={C.white}>{date === today ? '오늘' : label(date)}</T><T v="tiny" c={C.glass}>{date === today ? label(date) : '눌러서 오늘로'}</T></Pressable>
          <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>{run > 1 && <View style={{ backgroundColor: C.greenUp, borderRadius: 12, paddingHorizontal: 11, paddingVertical: 7 }}><T v="tiny" c={C.corn} style={{ fontWeight: '700' }}>{run}일째 기록 중</T></View>}<IconBtn name="bell" label="알림 설정" color={C.white} onPress={() => nav.navigate('Reminders')} /></View></View>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <IconBtn name="back" label="지난주" color={C.glass} onPress={() => set({ date: addDays(date, -7) })} />
          <View style={{ flex: 1, flexDirection: 'row' }}>{strip.map(x => { const on = x === date, fut = x > today, has = Object.keys(st.meals[x] ?? {}).length > 0; return <Pressable key={x} disabled={fut} accessibilityRole="button" accessibilityLabel={label(x)} accessibilityState={{ selected: on }} onPress={() => { tap(); set({ date: x }); }} style={{ flex: 1, alignItems: 'center', gap: 3, paddingVertical: 7, borderRadius: 14, backgroundColor: on ? C.white : undefined, opacity: fut ? 0.35 : 1 }}><T v="tiny" c={on ? C.sub : C.glass}>{WEEK[parse(x).getDay()]}</T><T v="strong" c={on ? C.ink : C.white}>{parse(x).getDate()}</T><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: has ? C.fire : 'transparent' }} /></Pressable>; })}</View>
          <IconBtn name="next" label="다음 주" color={C.glass} onPress={() => { const n = addDays(date, 7); set({ date: n > today ? today : n }); }} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Keepy size={148} mood={mood} body={C.glass} liquid={C.fire} level={eaten / g.kcal} face={C.ink} />
          <View style={{ flex: 1, gap: 2 }}><T c={C.glass}>먹은 양</T><T v="big" c={C.white} adjustsFontSizeToFit numberOfLines={1} style={narrow && { fontSize: 29 }}>{eaten.toLocaleString()}<T c={C.glass} style={{ fontSize: narrow ? 14 : 17, letterSpacing: 0 }}> kcal</T></T>
            <T v="sub" c={C.glass}>{left >= 0 ? `더 먹을 수 있는 양 ${left.toLocaleString()}` : `목표보다 ${(-left).toLocaleString()} 더 먹었어요`}</T><T v="sub" c={C.glass}>{`하루 목표 ${g.kcal.toLocaleString()}`}</T><T v="sub" c={C.glass}>{`운동 소모 ${d.burned.toLocaleString()}kcal`}</T></View>
        </View>
        <View style={{ flexDirection: 'row', gap: 14 }}>{(['carb', 'protein', 'fat'] as const).map((k, n) => <View key={k} style={{ flex: 1, gap: 6 }}><View style={S.between}><T v="tiny" c={C.white} style={{ fontWeight: '600' }}>{MACRO[k].name}</T><T v="tiny" c={C.glass}>{pct[n]}%</T></View><Bar v={d.intake[k] / g[k]} color={MACRO[k].color} bg={C.greenUp} /><T v="tiny" c={C.glass}>{Math.round(d.intake[k])} / {g[k]}g</T></View>)}</View>
      </View></View>
      <View style={[S.wrap, { paddingTop: 22 }]}>
        <Section title="식사" action="AI로 기록" onAction={() => nav.navigate('Ai', { kind: 'meal', date })}><Card style={{ paddingVertical: 4 }}>{SLOTS.map((sl, n) => { const m = st.meals[date]?.[sl.id]; const k = Math.round(sum(m?.foods ?? []).kcal); return <Row key={sl.id} last={n === 3} icon={(['rise', 'sun', 'moon', 'apple'] as const)[n]} tint={TINT[sl.id][0]} tone={TINT[sl.id][1]} title={sl.name} sub={m ? m.foods.map(f => f.name).join(', ') || m.memo || '사진 기록' : '아직 기록이 없어요'} onPress={() => (m ? nav.navigate('Meal', { slot: sl.id, date }) : nav.navigate('AddFood', { slot: sl.id, date }))} right={m ? (m.foods.length ? `${k.toLocaleString()}kcal` : undefined) : <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={18} color={C.green} /></View>} />; })}</Card></Section>
        <Section title="운동" action="추가" onAction={() => nav.navigate('Workout', { date })}><Card style={{ paddingVertical: 4 }}>
          {works.map(x => <Row key={x.id} icon="dumbbell" tint={C.fireSoft} tone={C.fireText} title={x.name} sub={x.memo || (x.minutes ? `${x.minutes}분` : undefined)} right={x.kcal ? `${x.kcal}kcal` : ' '} onPress={async () => { if (await confirm({ title: '이 운동을 지울까요?', body: x.name, ok: '지우기', danger: true })) set({ workouts: useStore.getState().workouts.filter(y => y.id !== x.id) }); }} />)}
          <Row last icon="walk" title={st.steps[date] ? `${st.steps[date].toLocaleString()}걸음` : works.length ? '걸음 수' : '오늘은 어떤 운동을 했나요?'} sub={st.steps[date] ? '건강 앱에서 가져왔어요' : works.length ? '건강 앱을 연결하면 보여드려요' : '시간만 적어도 소모량을 계산해요'} onPress={st.steps[date] ? undefined : () => nav.navigate('Workout', { date })} /></Card></Section>
        {st.profile && (canFast(st.profile, kg) || st.fast) && date === today && <Section title="단식" action="열기" onAction={() => nav.navigate('Fasting')}><Card>{st.fast ? <><View style={S.between}><T v="strong">{endsAt(st.fast) > now ? `${st.fast.hours}시간 단식 중` : '목표 시간을 채웠어요'}</T><T v="strong">{endsAt(st.fast) > now ? `${hms(endsAt(st.fast) - now)} 남음` : '완료'}</T></View><Bar v={progress(st.fast, now)} color={C.plum} /></> : <View style={S.between}><T v="body" c={C.sub} style={{ flex: 1 }}>{st.schedule.on ? `예약된 요일 ${st.schedule.hour}시에 시작해요` : '야식 끊기부터 가볍게 시작해 보세요'}</T><Btn title="시작" kind="soft" onPress={() => nav.navigate('Fasting')} /></View>}</Card></Section>}
        <Section title="몸과 컨디션">
          <Card><View style={S.between}><View style={{ gap: 2 }}><T v="strong">물</T><T v="sub">{d.water.toLocaleString()} / {wg.toLocaleString()}ml</T></View><View style={{ flexDirection: 'row', gap: 6 }}><IconBtn name="minus" label="물 250ml 빼기" bg={C.soft} onPress={() => st.addWater(date, -250)} /><Btn title="250ml" icon="plus" kind="soft" onPress={() => st.addWater(date, 250)} style={{ minHeight: 44 }} /></View></View><Bar v={d.water / wg} color={C.sky} h={12} /></Card>
          <Card style={{ paddingVertical: 4 }}><Row icon="scale" title="몸무게" sub={diff === null ? '아침 공복에 재면 가장 정확해요' : diff === 0 ? '지난 기록과 같아요' : `지난 기록보다 ${Math.abs(diff)}kg ${diff > 0 ? '늘었어요' : '줄었어요'}`} right={w ? `${w}kg` : '기록하기'} onPress={() => nav.navigate('Weight', { date })} />
            {st.supplements.map(x => { const on = (st.taken[date] ?? []).includes(x.id); return <Row key={x.id} icon="pill" tint={C.plumSoft} tone={C.plum} title={x.name} sub={on ? '먹었어요' : '아직이에요'} onPress={() => { tap(); st.toggleTaken(date, x.id); }} right={<View accessibilityLabel={on ? '먹음' : '안 먹음'} style={{ width: 30, height: 30, borderRadius: 10, borderWidth: 2, borderColor: on ? C.green : '#B7C5BD', backgroundColor: on ? C.green : C.card, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={18} color={C.white} width={3} />}</View>} />; })}
            <Row last icon="pill" title="영양제 관리" onPress={() => nav.navigate('Supplements')} /></Card>
          <Card><T v="strong">컨디션</T><View style={{ flexDirection: 'row' }}>{COND.map((c, n) => { const on = st.condition[date] === n + 1; return <Pressable key={c} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={c} onPress={() => { tap(); set({ condition: { ...st.condition, [date]: on ? 0 : n + 1 } }); }} style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 6, borderRadius: 14, backgroundColor: on ? C.soft : undefined }}><Keepy size={38} mood={(['tired', 'soso', 'good', 'great', 'proud'] as const)[n]} body={on ? C.green : '#A9BDB4'} /><T v="tiny" c={on ? C.ink : C.sub} style={{ fontWeight: on ? '700' : '400' }}>{c}</T></Pressable>; })}</View></Card>
        </Section>
      </View>
    </ScrollView>
  );
}
