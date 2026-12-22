import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { burn, INTENSITY, PARTS, searchExercises, type Exercise } from '../data/exercises';
import { hm, hms, label, WEEK, ymd } from '../lib/date'; import { bmi, canFast, parseNum } from '../lib/nutrition';
import { endsAt, LEVELS, PLANS, progress } from '../lib/fasting';
import { askNotify } from '../services/notify';
import { uid, useStore, weightOn } from '../store'; import { useNav, type Stack } from '../nav'; import { useNow } from './useNow';
import { alert, Btn, Card, Chip, Chips, confirm, Empty, Field, Row, s as S, Screen, Section, Seg, Stepper, T, tap, TimePick, toast, Toggle } from '../ui/kit';
import { Keepy } from '../ui/Keepy'; import { Ring } from '../ui/Charts'; import { C } from '../ui/theme'; import { Pick } from './Onboarding';
export function WorkoutScreen() {
  const { date } = useRoute<RouteProp<Stack, 'Workout'>>().params; const nav = useNav(); const st = useStore(); const [q, setQ] = useState(''); const [part, setPart] = useState(PARTS[0]); const [ex, setEx] = useState<Exercise | null>(null); const [min, setMin] = useState('30'); const [k, setK] = useState(1); const [memo, setMemo] = useState('');
  const kg = weightOn(st, date); const m = Math.min(600, parseNum(min)); const kcal = ex ? burn(ex.met, kg, m, k) : 0; const list = searchExercises(q, part);
  const save = (name: string, minutes: number, c: number, note?: string) => { st.set({ workouts: [...st.workouts, { id: uid(), date, name, minutes, kcal: c, memo: note || undefined }] }); toast('운동을 기록했어요'); nav.popToTop(); };
  if (ex) return (
    <Screen title="운동 기록" footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="다른 운동" kind="soft" onPress={() => setEx(null)} style={{ flex: 1 }} /><Btn title="기록하기" off={!m} onPress={() => save(ex.name, m, kcal, memo.trim())} style={{ flex: 1 }} /></View>}>
      <View style={{ backgroundColor: C.green, borderRadius: 24, padding: 22, flexDirection: 'row', alignItems: 'center', gap: 16 }}><Keepy size={92} mood="great" body={C.glass} liquid={C.fire} level={Math.min(1, kcal / 500)} face={C.ink} /><View style={{ flex: 1 }}><T v="h2" c={C.white}>{ex.name}</T><T v="big" c={C.white}>{kcal}<T c={C.glass}> kcal</T></T></View></View>
      <Field label="운동 시간" unit="분" keyboardType="number-pad" value={min} onChangeText={setMin} /><Chips wrap>{[10, 20, 30, 45, 60, 90].map(x => <Chip key={x} label={`${x}분`} on={m === x} onPress={() => setMin(String(x))} />)}</Chips>
      <Section title="강도"><Seg items={INTENSITY} value={k} onChange={setK} /></Section><Field label="메모" placeholder="예) 60kg 5세트 8회" value={memo} maxLength={200} onChangeText={setMemo} /><T v="tiny">{`몸무게 ${kg}kg과 운동 강도(MET)로 계산한 추정값이에요.`}</T>
    </Screen>
  );
  return (
    <Screen title="운동 추가">
      <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="AI로 기록" icon="spark" onPress={() => nav.navigate('Ai', { kind: 'workout', date })} style={{ flex: 1 }} /><Btn title="메모만 쓰기" icon="pen" kind="line" off={!q.trim()} onPress={() => save(q.trim(), 0, 0)} style={{ flex: 1 }} /></View>
      <Field placeholder="운동 검색 또는 메모 입력" value={q} maxLength={60} onChangeText={setQ} /><Chips>{PARTS.map(p => <Chip key={p} label={p} on={part === p} onPress={() => setPart(p)} />)}</Chips>
      <Card style={{ paddingVertical: 4 }}>{list.length ? list.map((e, i) => <Row key={e.id} last={i === list.length - 1} title={e.name} sub={`${e.part}, ${e.tool}`} right={`30분 ${burn(e.met, kg, 30)}kcal`} onPress={() => setEx(e)} />) : <Empty text={'찾는 운동이 없어요.\n위의 \'메모만 쓰기\'로 그대로 남길 수 있어요.'} />}</Card>
    </Screen>
  );
}
export function Weight() {
  const { date } = useRoute<RouteProp<Stack, 'Weight'>>().params; const nav = useNav(); const st = useStore(); const cur = weightOn(st, date); const [v, setV] = useState(String(cur)); const n = Math.round(parseNum(v) * 10) / 10; const bad = n < 25 || n > 300; const p = st.profile!; const left = Math.round(Math.abs(n - p.goalWeight) * 10) / 10;
  return (
    <Screen title="몸무게" footer={<View style={{ flexDirection: 'row', gap: 8 }}>{st.weights[date] !== undefined && <Btn title="지우기" kind="soft" onPress={() => { st.setWeight(date, null); nav.goBack(); }} style={{ flex: 1 }} />}<Btn title="저장" off={bad} onPress={() => { st.setWeight(date, n); toast('몸무게를 기록했어요'); nav.goBack(); }} style={{ flex: 2 }} /></View>}>
      <T v="sub" style={{ textAlign: 'center' }}>{label(date)}</T><View style={{ alignItems: 'center', gap: 20 }}><Keepy size={130} mood="good" /><Stepper label="몸무게" value={bad ? '확인' : `${n}kg`} onDown={() => setV((n - 0.1).toFixed(1))} onUp={() => setV((n + 0.1).toFixed(1))} /></View><Field label="직접 입력" unit="kg" keyboardType="decimal-pad" value={v} onChangeText={setV} />
      {!bad && <Card><View style={S.between}><T c={C.sub}>체질량지수(BMI)</T><T v="strong">{bmi(n, p.height).toFixed(1)}</T></View>{p.goal !== 'keep' && <View style={S.between}><T c={C.sub}>목표까지</T><T v="strong">{(p.goal === 'lose' ? n <= p.goalWeight : n >= p.goalWeight) ? '달성했어요' : `${left}kg`}</T></View>}<T v="sub">몸무게는 하루에도 1kg 안팎으로 변해요. 통계의 평균선을 함께 보세요.</T></Card>}
    </Screen>
  );
}
export function Fasting() {
  const st = useStore(); const now = useNow(1000); const { fast, schedule: sc, fasts, profile } = st; const [hours, setHours] = useState(sc.hours); const ok = profile && canFast(profile, weightOn(st, ymd())); const done = fast && now >= endsAt(fast); const last = fasts[0];
  const setSc = (p: Partial<typeof sc>) => st.set({ schedule: { ...sc, ...p } }); const day = (t: number) => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()} ${hm(d)}`; };
  if (!ok && !fast) return <Screen title="단식"><View style={{ alignItems: 'center', gap: 16, paddingTop: 40 }}><Keepy size={130} mood="good" /><T v="h2">지금은 단식을 쉬어가요</T><T c={C.sub} style={{ textAlign: 'center' }}>성장기이거나 저체중, 임신·수유 중이거나 치료를 받고 있다면 단식이 몸에 부담이 될 수 있어요. 세 끼를 고르게 드시는 걸 추천해요.</T></View></Screen>;
  return (
    <Screen title="단식">
      <View style={{ backgroundColor: C.plumSoft, borderRadius: 28, paddingVertical: 26, paddingHorizontal: 20, alignItems: 'center', gap: 18 }}>
        <Ring size={236} v={fast ? progress(fast, now) : 0} color={C.plum} bg={C.white}><Keepy size={100} mood={done ? 'proud' : fast ? 'sleep' : 'good'} body={C.plum} /><T v="h1" style={{ marginTop: 4 }}>{fast ? hms(done ? now - fast.start : endsAt(fast) - now) : `${hours}시간`}</T><T v="sub">{fast ? (done ? '목표 달성' : '남은 시간') : '시작 전이에요'}</T></Ring>
        {fast && <T v="sub">{day(fast.start)}에 시작, {day(endsAt(fast))}에 끝나요</T>}
        <Btn title={fast ? (done ? '단식 마치기' : '지금 끝내기') : '단식 시작하기'} style={{ alignSelf: 'stretch' }} onPress={async () => { if (!fast) { st.startFast({ start: Date.now(), hours }); askNotify(); return; } if (done || await confirm({ title: '단식을 끝낼까요?', body: '배가 많이 고프거나 어지럽다면 언제든 끝내도 괜찮아요.', ok: '끝내기' })) st.endFast(); }} />
      </View>
      {last && last.level === undefined && <Card><T v="strong">방금 끝낸 단식은 어땠어요?</T><Chips wrap>{LEVELS.map((l, i) => <Chip key={l} label={l} onPress={() => { st.set({ fasts: fasts.map(f => (f.id === last.id ? { ...f, level: i } : f)) }); if (i === 3) alert('무리하지 마세요', '다음에는 시간을 줄이거나 며칠 쉬어가는 게 좋아요. 어지럼증이나 두근거림이 있었다면 의료진과 상의하세요.'); }} />)}</Chips></Card>}
      {!fast && <Section title="얼마나 할까요?"><View style={{ gap: 10 }}>{PLANS.map(p => <Pick key={p.hours} name={`${p.step}  ${p.name}`} hint={p.hint} on={hours === p.hours} onPress={() => { setHours(p.hours); setSc({ hours: p.hours }); }} />)}</View></Section>}
      <Section title="요일별 자동 시작"><Card><View style={S.between}><T v="strong">예약하기</T><Toggle label="단식 예약" on={sc.on} onPress={async () => { if (!sc.on && !(await askNotify())) toast('알림을 켜면 시작과 끝을 알려드려요'); setSc({ on: !sc.on }); }} /></View>{sc.on && <><View style={{ flexDirection: 'row', gap: 5 }}>{WEEK.map((w, i) => <Pressable key={w} accessibilityRole="checkbox" accessibilityState={{ checked: sc.days[i] }} accessibilityLabel={`${w}요일`} onPress={() => { tap(); setSc({ days: sc.days.map((d, k) => (k === i ? !d : d)) }); }} style={{ flex: 1, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: sc.days[i] ? C.plum : C.soft }}><T v="strong" c={sc.days[i] ? C.white : C.sub}>{w}</T></Pressable>)}</View><TimePick noMinute hour={sc.hour} minute={0} onChange={h => setSc({ hour: h })} /><T v="sub" style={{ textAlign: 'center' }}>{`${sc.hour}시부터 ${sc.hours}시간, ${(sc.hour + sc.hours) % 24}시에 끝나요`}</T></>}</Card></Section>
      <Section title="지난 단식"><Card style={{ paddingVertical: 4 }}>{fasts.length ? fasts.slice(0, 20).map((f, i, a) => { const h = (f.end - f.start) / 3600e3; return <Row key={f.id} last={i === a.length - 1} title={`${h.toFixed(1)}시간`} sub={`${day(f.start)}, 목표 ${f.hours}시간${f.level !== undefined ? `, ${LEVELS[f.level]}` : ''}`} right={h >= f.hours ? '달성' : ' '} onPress={async () => { if (await confirm({ title: '이 기록을 지울까요?', ok: '지우기', danger: true })) st.set({ fasts: useStore.getState().fasts.filter(x => x.id !== f.id) }); }} />; }) : <Empty text="첫 단식을 마치면 여기에 쌓여요." />}</Card></Section>
      <T v="sub">단식 중에도 물, 무가당 차는 괜찮아요. 어지럽거나 식은땀이 나면 바로 멈추고 음식을 드세요. 당뇨약 등 약을 드신다면 먼저 의료진과 상의하세요.</T>
    </Screen>
  );
}
