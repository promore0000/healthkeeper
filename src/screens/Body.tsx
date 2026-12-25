import React, { useMemo, useState } from 'react';
import { Platform, Pressable, TextInput, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { burn, INTENSITY, type Exercise } from '../data/exercises'; import { anyDone, doneSets } from '../lib/lift'; import { useLift } from '../lib/liftStore';
import { hm, hms, label, WEEK, ymd } from '../lib/date'; import { bmi, canFast, loseBlock, parseNum } from '../lib/nutrition';
import { endsAt, LEVELS, PLANS, progress } from '../lib/fasting';
import { askNotify } from '../services/notify';
import { uid, useStore, weightOn } from '../store'; import { useNav, type Stack } from '../nav'; import { useNow } from './useNow';
import { alert, Btn, Chip, Chips, confirm, Count, D, DeepCard, Field, Screen, Seg, T, tap, toast, useTone, Wheel } from '../ui/kit';
import { Art, Gauge } from '../ui/fx'; import { Icon } from '../ui/Icon'; import type { ArtName } from '../ui/art'; import { C, DISPLAY, TONE } from '../ui/theme';
import { Line, Round } from './today/parts'; import { Picker } from './lift/Picker'; import { Routines } from './lift/Routines';
/** 큰 숫자를 눌러 바로 고쳐 적는다 */
function BigInput({ value, onChange, name, size, decimal, max }: { value: string; onChange: (v: string) => void; name: string; size: number; decimal?: boolean; max: number }) {
  const t = useTone(); return <TextInput accessibilityLabel={name} value={value} onChangeText={x => onChange(x.replace(decimal ? /[^\d.]/g : /\D/g, ''))} selectTextOnFocus maxLength={max} keyboardType={decimal ? 'decimal-pad' : 'number-pad'} inputMode={decimal ? 'decimal' : 'numeric'} autoComplete="off" maxFontSizeMultiplier={1.15} selectionColor={t.sub} style={[{ fontFamily: DISPLAY, fontSize: size, color: t.on, width: Math.max(1, value.replace('.', '').length) * size * 0.63 + (value.includes('.') ? size * 0.32 : 0) + 10, height: size * 1.36, padding: 0, textAlign: 'right' }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />;
}
const PART_ART: Record<string, ArtName> = { 유산소: 'run', 스포츠: 'run', 생활: 'walk', 유연성: 'keep' };
export function WorkoutScreen() {
  const { date } = useRoute<RouteProp<Stack, 'Workout'>>().params; const nav = useNav(); const st = useStore(); const win = Math.min(620, useWindowDimensions().width); const draft = useLift(s => s.draft); const [q, setQ] = useState(''); const [ex, setEx] = useState<Exercise | null>(null); const [min, setMin] = useState('30'); const [k, setK] = useState(1); const [memo, setMemo] = useState('');
  const kg = weightOn(st, date); const m = Math.min(600, parseNum(min)); const kcal = ex ? burn(ex.met, kg, m, k) : 0; const B = TONE.burn;
  const save = (name: string, minutes: number, c: number, note?: string) => { st.set({ workouts: [...st.workouts, { id: uid(), date, name, minutes, kcal: c, memo: note || undefined }] }); toast('운동을 기록했어요'); nav.popToTop(); };
  if (ex) return (
    <Screen key="one" tone="burn" big={false} title={ex.name} footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="다른 운동" kind="tone" onPress={() => setEx(null)} style={{ flex: 1 }} /><Btn title="기록하기" off={!m} onPress={() => save(ex.name, m, kcal, memo.trim())} style={{ flex: 1.4 }} /></View>}><StatusBar style="light" />
      <View style={{ minHeight: 178, justifyContent: 'center' }}><View style={{ position: 'absolute', right: -16, top: 0 }}><Art name={PART_ART[ex.part] ?? 'lift'} size={Math.min(190, win * 0.46)} bob /></View><T v="strong">이만큼 태워요</T><Count to={kcal} size={win < 360 ? 60 : 76} c={B.mark} from={0} /><D size={22} style={{ marginTop: -8 }}>kcal</D></View>
      <DeepCard style={{ borderRadius: 32, alignItems: 'center', gap: 14, paddingVertical: 20 }}><T v="strong">몇 분 했나요?</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'stretch' }}><Round icon="minus" label="5분 줄이기" bg={B.bg} onPress={() => setMin(String(Math.max(5, m - 5)))} /><View style={{ flexDirection: 'row', alignItems: 'baseline' }}><BigInput name="운동 시간 직접 입력" value={min} onChange={setMin} size={52} max={3} /><D size={22}>분</D></View><Round icon="plus" label="5분 늘리기" bg={B.bg} onPress={() => setMin(String(Math.min(600, m + 5)))} /></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>{[10, 20, 30, 45, 60, 90].map(x => <Pressable key={x} accessibilityRole="radio" aria-checked={m === x} onPress={() => { tap(); setMin(String(x)); }} style={{ minHeight: 44, minWidth: 74, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: m === x ? C.white : B.bg }}><T v="strong" c={m === x ? C.ink : C.white}>{`${x}분`}</T></Pressable>)}</View></DeepCard>
      <View style={{ gap: 12 }}><D size={21}>얼마나 힘들었나요?</D><Seg items={INTENSITY} value={k} onChange={setK} /></View>
      <View style={{ gap: 12 }}><D size={21}>메모</D><Field placeholder={['유산소', '생활', '스포츠'].includes(ex.part) ? '예) 한강에서 친구랑' : '예) 60kg 5세트 8회'} value={memo} maxLength={200} onChangeText={setMemo} /></View><T v="tiny">{`몸무게 ${kg}kg과 운동 강도(MET)로 계산한 추정값이에요.`}</T>
    </Screen>
  );
  // 근력 운동은 세트로 적고, 나머지는 시간으로 적는다
  const pick = (e: Exercise) => (e.mode === 'time' ? setEx(e) : nav.navigate('Lift', { date, name: e.name }));
  return (
    <Screen key="list" tone="burn" big={false} title=""><StatusBar style="light" />
      {/* 찾는 동안에는 결과가 자판에 가리지 않게 위를 비운다 */}
      {!q && <>
      <View style={{ minHeight: Math.min(148, win * 0.38), justifyContent: 'center' }}><View style={{ position: 'absolute', right: -14, top: -4 }}><Art name="run" size={Math.min(156, win * 0.4)} bob /></View><D size={win < 360 ? 26 : 31} accessibilityRole="header">{'어떤 운동을\n했나요?'}</D></View>
      {!!draft?.items.length && <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Lift', { date: draft.date }); }} style={({ pressed }) => ({ minHeight: 84, borderRadius: 28, backgroundColor: B.mark, paddingVertical: 10, paddingLeft: 10, paddingRight: 20, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.85 : 1 })}><Art name="o_dumbbell" size={62} /><View style={{ flex: 1 }}><D size={20} c={C.ink}>하던 운동 이어서 하기</D><T v="sub" c="#2B3A12" numberOfLines={1}>{`${anyDone(draft.items) && doneSets(draft.items) ? `${doneSets(draft.items)}세트 끝, ` : ''}${draft.items.map(i => i.name).join(', ')}`}</T></View><Icon name="next" size={22} color={C.ink} width={2.8} /></Pressable>}
      <Routines date={date} />
      <Btn title="글로 쓰면 AI가 찾아줘요" icon="spark" kind="tone" onPress={() => nav.navigate('Ai', { kind: 'workout', date })} />
      </>}
      <Picker kg={kg} onQuery={setQ} onPick={pick} memo={name => save(name, 0, 0)} />
    </Screen>
  );
}
const TENTH = Array.from({ length: 10 }, (_, i) => `.${i}`);
export function Weight() {
  const { date } = useRoute<RouteProp<Stack, 'Weight'>>().params; const nav = useNav(); const st = useStore(); const { width: win, height } = useWindowDimensions(); const rows = height > 800 ? 5 : 3; const B = TONE.body; const cur = weightOn(st, date); const [v, setV] = useState(cur.toFixed(1)); const n = Math.round(parseNum(v) * 10) / 10; const bad = n < 25 || n > 300; const p = st.profile!; const left = Math.round(Math.abs(n - p.goalWeight) * 10) / 10;
  // 숫자판은 지금 값 가까이만 그린다. 300칸을 다 그리면 낮은 사양에서 늦게 열린다
  const kg = bad ? Math.floor(cur) : Math.floor(n + 1e-6), tenth = bad ? 0 : Math.round((n - kg) * 10); const mid = Math.round(kg / 20) * 20; const kgs = useMemo(() => { const a = Math.max(25, mid - 40), z = Math.min(300, mid + 40); return Array.from({ length: z - a + 1 }, (_, i) => a + i); }, [mid]);
  const put = (x: number) => setV(Math.min(300, Math.max(25, x)).toFixed(1)); const step = (d: number) => put((bad ? cur : n) + d);
  const reached = p.goal === 'lose' ? n <= p.goalWeight : n >= p.goalWeight; const aim = p.goal !== 'keep' && !(p.goal === 'lose' && loseBlock(p, n));
  return (
    <Screen tone="body" big={false} title="몸무게" footer={<View style={{ flexDirection: 'row', gap: 8 }}>{st.weights[date] !== undefined && <Btn title="지우기" kind="tone" onPress={() => { st.setWeight(date, null); nav.goBack(); }} style={{ flex: 1 }} />}<Btn title="저장" off={bad} onPress={async () => { const was = weightOn(st, date); if (Math.abs(n - was) >= 5 && !(await confirm({ title: `${n}kg이 맞나요?`, body: `지난 기록 ${was}kg과 차이가 커요. 하루 목표 열량도 이 몸무게로 다시 계산해요.`, ok: '맞아요' }))) return; st.setWeight(date, n); toast('몸무게를 기록했어요'); nav.goBack(); }} style={{ flex: 2 }} /></View>}><StatusBar style="dark" />
      <View><T v="strong" c={B.sub}>{label(date)}</T><D size={29} accessibilityRole="header">{'지금 몸무게는\n얼마인가요?'}</D><View style={{ position: 'absolute', right: -8, top: -8 }}><Art name="o_scale" size={win < 360 ? 84 : 112} /></View></View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}><Round icon="minus" label="0.1kg 줄이기" onPress={() => step(-0.1)} /><View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 }}><BigInput name="몸무게 직접 입력" decimal value={v} onChange={setV} size={win < 360 ? 46 : 62} max={5} /><D size={24}>kg</D></View><Round icon="plus" label="0.1kg 늘리기" onPress={() => step(0.1)} /></View>
      {bad ? <T v="strong" c={B.sub} style={{ textAlign: 'center' }}>25kg부터 300kg까지 적을 수 있어요</T> : null}
      <View style={{ backgroundColor: B.deep, borderRadius: 32, alignItems: 'center' }}><View style={{ position: 'absolute', left: 14, right: 14, top: 58 * (rows - 1) / 2, height: 58, borderRadius: 29, backgroundColor: C.white }} /><View style={{ flexDirection: 'row' }}><Wheel rows={rows} label="몸무게 앞자리" unit="kg" items={kgs} value={kg} width={104} onChange={x => put(Number(x) + tenth / 10)} /><Wheel rows={rows} label="몸무게 소수점 자리" items={TENTH} value={`.${tenth}`} width={84} onChange={x => put(kg + Number(`0${x}`))} /></View></View>
      {!bad && <View style={{ flexDirection: 'row', gap: 28 }}><View style={{ flex: 1 }}><T v="sub">체질량지수(BMI)</T><D size={30}>{bmi(n, p.height).toFixed(1)}</D></View>{aim && <View style={{ flex: 1.2 }}><T v="sub">{`목표 ${p.goalWeight}kg까지`}</T><D size={30}>{reached ? '도착했어요' : `${left}kg`}</D></View>}</View>}
      <T v="sub">몸무게는 하루에도 1kg 안팎으로 변해요. 통계의 평균선을 함께 보세요.</T>
    </Screen>
  );
}
/** 남색 위에서도 켜짐과 꺼짐이 또렷한 스위치 */
const Switch = ({ on, onPress, name }: { on: boolean; onPress: () => void; name: string }) => <Pressable accessibilityRole="switch" accessibilityLabel={name} aria-checked={on} hitSlop={8} onPress={() => { tap(); onPress(); }} style={{ width: 58, height: 34, borderRadius: 17, padding: 4, backgroundColor: on ? TONE.night.mark : '#6C77B5' }}><View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: on ? C.ink : C.white, marginLeft: on ? 24 : 0 }} /></Pressable>;
const HOURS = Array.from({ length: 24 }, (_, i) => `${i}시`);
export function Fasting() {
  const st = useStore(); const win = Math.min(620, useWindowDimensions().width); const now = useNow(1000); const { fast, schedule: sc, fasts, profile } = st; const [hours, setHours] = useState(sc.hours); const ok = profile && canFast(profile, weightOn(st, ymd())); const done = fast && now >= endsAt(fast); const last = fasts[0]; const N = TONE.night; const size = Math.min(win - 56, 330), small = win < 360;
  const setSc = (p: Partial<typeof sc>) => st.set({ schedule: { ...sc, ...p } }); const day = (t: number) => { const d = new Date(t); return `${d.getMonth() + 1}.${d.getDate()} ${hm(d)}`; };
  if (!ok && !fast) return <Screen tone="night" big={false} title="단식"><StatusBar style="light" /><View style={{ gap: 14, paddingTop: 12 }}><Art name="eat" size={Math.min(230, win * 0.6)} bob style={{ marginLeft: -12 }} /><D size={30}>{'지금은 단식을\n쉬어가요'}</D><T style={{ fontSize: 17, lineHeight: 27 }}>성장기이거나 저체중, 임신이나 수유 중이거나 치료를 받고 있다면 단식이 몸에 부담이 될 수 있어요. 세 끼를 고르게 드시는 걸 추천해요.</T></View></Screen>;
  return (
    <Screen tone="night" big={false} title="단식"><StatusBar style="light" />
      <View style={{ alignItems: 'center' }}>
        <Gauge v={fast ? progress(fast, now) : 0} size={size} fill={N.mark} track={N.deep} thick={0.1} label={fast ? `목표의 ${Math.round(progress(fast, now) * 100)}퍼센트` : undefined}><Art name={done ? 'cheer' : 'sleep'} size={size * 0.54} bob style={{ marginBottom: -size * 0.04 }} /></Gauge>
        <T v="strong" style={{ marginTop: 20 }}>{fast ? (done ? '목표를 채웠어요' : '남은 시간') : '목표 시간'}</T>
        <D size={small ? 58 : 74} accessibilityRole={fast ? 'timer' : undefined} numberOfLines={1}>{fast ? (done ? `${Math.round((endsAt(fast) - fast.start) / 36e5)}시간` : hms(endsAt(fast) - now)) : `${hours}시간`}</D>
        {fast && <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginTop: 8 }}><T v="strong" c={N.sub}>{`${day(fast.start)} 시작`}</T><T v="strong" c={N.sub}>{`${day(endsAt(fast))} 끝`}</T></View>}
      </View>
      <Btn title={fast ? (done ? '단식 마치기' : '지금 끝내기') : '단식 시작하기'} onPress={async () => { if (!fast) { st.startFast({ start: Date.now(), hours }); askNotify(); return; } if (done || await confirm({ title: '단식을 끝낼까요?', body: '배가 많이 고프거나 어지럽다면 언제든 끝내도 괜찮아요.', ok: '끝내기' })) st.endFast(); }} />
      {last && last.level === undefined && <DeepCard style={{ gap: 14 }}><D size={21}>방금 끝낸 단식은 어땠어요?</D><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{LEVELS.map((l, i) => <Pressable key={l} accessibilityRole="button" onPress={() => { tap(); st.set({ fasts: fasts.map(f => (f.id === last.id ? { ...f, level: i } : f)) }); if (i === 3) alert('무리하지 마세요', '다음에는 시간을 줄이거나 며칠 쉬어가는 게 좋아요. 어지럼증이나 두근거림이 있었다면 의료진과 상의하세요.'); }} style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center', backgroundColor: N.bg, opacity: pressed ? 0.7 : 1 })}><T v="strong">{l}</T></Pressable>)}</View></DeepCard>}
      {!fast && <View style={{ gap: 12, marginTop: 14 }}><D size={24} accessibilityRole="header">얼마나 할까요?</D><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{PLANS.map(p => { const on = hours === p.hours; return <Pressable key={p.hours} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${p.step} ${p.hours}시간`} onPress={() => { tap(); setHours(p.hours); setSc({ hours: p.hours }); }} style={({ pressed }) => ({ minHeight: 88, borderRadius: 28, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: on ? C.white : N.deep, transform: [{ scale: pressed ? 0.985 : 1 }] })}><View style={{ width: small ? 70 : 88 }}><D size={small ? 23 : 29} numberOfLines={1} c={on ? C.ink : C.white}>{p.name}</D></View><View style={{ flex: 1 }}><T v="strong" c={on ? C.ink : C.white}>{p.step}</T><T v="sub" c={on ? C.sub : N.sub}>{p.hint}</T></View></Pressable>; })}</View></View>}
      <View style={{ gap: 14, marginTop: 18 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><D size={24} accessibilityRole="header">요일별 자동 시작</D><Switch name="단식 예약" on={sc.on} onPress={async () => { if (!sc.on && !(await askNotify())) toast('알림을 켜면 시작과 끝을 알려드려요'); setSc({ on: !sc.on }); }} /></View>
        {sc.on ? <><View style={{ flexDirection: 'row', gap: 5 }}>{WEEK.map((w, i) => <Pressable key={w} accessibilityRole="checkbox" aria-checked={sc.days[i]} accessibilityLabel={`${w}요일`} onPress={() => { tap(); setSc({ days: sc.days.map((d, k) => (k === i ? !d : d)) }); }} style={{ flex: 1, height: 54, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: sc.days[i] ? N.mark : N.deep }}><T v="strong" c={sc.days[i] ? C.ink : N.sub}>{w}</T></Pressable>)}</View>
          <View style={{ backgroundColor: N.deep, borderRadius: 32, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10 }}><View style={{ width: 124 }}><View style={{ position: 'absolute', left: 6, right: 6, top: 60, height: 54, borderRadius: 27, backgroundColor: N.bg }} /><Wheel label="시작 시각" items={HOURS} value={`${sc.hour}시`} width={124} onChange={h => setSc({ hour: parseInt(String(h), 10) })} /></View><View style={{ flex: 1, paddingLeft: 10, gap: 4 }}><T v="strong">{`${sc.hour}시에 시작해요`}</T><T v="sub">{`${sc.hours}시간 뒤인 ${(sc.hour + sc.hours) % 24}시에 끝나요`}</T></View></View></> : <T v="sub">정한 요일과 시각에 저절로 시작해요.</T>}</View>
      <View style={{ gap: 6, marginTop: 18 }}><D size={24} accessibilityRole="header">지난 단식</D>{fasts.length ? <View>{fasts.slice(0, 20).map((f, i, a) => { const h = (f.end - f.start) / 3600e3; return <Line key={f.id} last={i === a.length - 1} title={`${h.toFixed(1)}시간`} label={`${h.toFixed(1)}시간, ${day(f.start)}, 눌러서 지우기`} sub={`${day(f.start)}, 목표 ${f.hours}시간${f.level !== undefined ? `, ${LEVELS[f.level]}` : ''}`} right={h >= f.hours ? <T v="strong" c={N.mark}>달성</T> : undefined} onPress={async () => { if (await confirm({ title: '이 기록을 지울까요?', ok: '지우기', danger: true })) st.set({ fasts: useStore.getState().fasts.filter(x => x.id !== f.id) }); }} />; })}</View> : <T v="sub">첫 단식을 마치면 여기에 쌓여요.</T>}</View>
      <T v="sub">단식 중에도 물, 무가당 차는 괜찮아요. 어지럽거나 식은땀이 나면 바로 멈추고 음식을 드세요. 당뇨약 등 약을 드신다면 먼저 의료진과 상의하세요.</T>
    </Screen>
  );
}
