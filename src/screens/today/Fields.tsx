import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { addDays, hm, hms, parse, range, ymd } from '../../lib/date'; import { canFast, loseBlock } from '../../lib/nutrition'; import { endsAt, progress } from '../../lib/fasting';
import { dayStat, useStore, waterGoalOn, weightOn } from '../../store'; import { useNav } from '../../nav'; import type { Workout } from '../../lib/types'; import { useNow } from '../useNow';
import { Block, Btn, Chip, confirm, Count, D, Field, Sheet, Stepper, T, tap, toast } from '../../ui/kit'; import { Art, Gauge } from '../../ui/fx'; import { Icon } from '../../ui/Icon'; import { Keepy } from '../../ui/Keepy'; import { C, TONE } from '../../ui/theme';
import { Line, Round, Water, won } from './parts';
export interface FieldProps { date: string; today: boolean; wide: number; win: number }
/** 운동을 많이 적은 날에도 다음 칸이 멀어지지 않게 먼저 보여주는 줄 수 */
const FEW = 3;
/** 시간을 고치면 열량도 같은 비율로 바꾼다. 열량만 따로 고칠 수도 있다 */
function WorkoutEdit({ w, onDone }: { w: Workout; onDone: () => void }) {
  const [min, setMin] = useState(String(w.minutes)); const [kcal, setKcal] = useState(String(w.kcal)); const n = Math.round(Number(min) || 0), k = Math.round(Number(kcal) || 0); const ok = n >= 0 && n <= 600 && k >= 0 && k <= 9999 && (n > 0 || !!w.sets);
  const time = (t: string) => { setMin(t); const v = Number(t); if (w.minutes > 0 && v >= 0) setKcal(String(Math.round(w.kcal * v / w.minutes))); };
  return <><Stepper label="운동 시간" value={`${n}분`} onDown={() => time(String(Math.max(5, n - 5)))} onUp={() => time(String(Math.min(600, n + 5)))} />
    <View style={{ flexDirection: 'row', gap: 10 }}><Field style={{ flex: 1 }} label="시간" unit="분" keyboardType="number-pad" maxLength={3} value={min} onChangeText={time} /><Field style={{ flex: 1 }} label="소모 열량" unit="kcal" keyboardType="number-pad" maxLength={4} value={kcal} onChangeText={setKcal} /></View>
    {!!w.sets?.length && <T v="sub">무게와 횟수는 그대로 두고 시간과 열량만 바꿔요.</T>}
    <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="지우기" kind="soft" style={{ flex: 1 }} onPress={async () => { onDone(); if (await confirm({ title: '이 운동을 지울까요?', body: w.name, ok: '지우기', danger: true })) useStore.getState().dropWorkout(w.id); }} /><Btn title="저장" off={!ok} style={{ flex: 1.5 }} onPress={() => { useStore.setState(s => ({ workouts: s.workouts.map(x => (x.id === w.id ? { ...x, minutes: n, kcal: k } : x)) })); onDone(); toast('운동을 고쳤어요'); }} /></View></>;
}
export function Burn({ date, today, wide }: FieldProps) {
  const [all, setAll] = useState(false); const [edit, setEdit] = useState<Workout | null>(null); const [open, setOpen] = useState(false); const nav = useNav(); const st = useStore(); const works = st.workouts.filter(w => w.date === date); const kcal = dayStat(st, date).burned; const steps = st.steps[date]; const art = Math.min(230, wide * 0.5);
  return <Block round tone="burn" style={{ paddingTop: 34, paddingBottom: 62, gap: 0 }}>
    <View style={{ minHeight: art * 0.86, justifyContent: 'center' }}><View style={{ position: 'absolute', right: -14, top: -18 }}><Art name={works.length ? 'run' : 'walk'} size={art} bob /></View>
      <T v="strong">{today ? '오늘 태운 열량' : '이날 태운 열량'}</T><Count to={kcal} size={wide < 360 ? 54 : 68} from={0} c={TONE.burn.mark} style={{ maxWidth: wide - 40 - art * 0.62 }} /><D size={21} style={{ marginTop: -6 }}>kcal</D></View>
    <View style={{ marginTop: 14 }}>
      {(all || works.length <= FEW + 1 ? works : works.slice(0, FEW)).map(x => <Line key={x.id} title={x.name} sub={x.memo || (x.minutes ? `${x.minutes}분` : undefined)} right={x.kcal ? `${won(x.kcal)}kcal` : undefined} label={`${x.name}, 눌러서 고치기`} onPress={() => { setEdit(x); setOpen(true); }} />)}
      {!all && works.length > FEW + 1 && <Line title={`${works.length - FEW}개 더 보기`} right={<Icon name="plus" size={20} color={TONE.burn.sub} width={2.4} />} label={`운동 ${works.length - FEW}개 더 보기`} onPress={() => setAll(true)} />}
      <Line last title={steps ? `${won(steps)}걸음` : works.length ? '걸음 수' : today ? '오늘은 어떤 운동을 했나요?' : '이날은 어떤 운동을 했나요?'} sub={steps ? '건강 앱에서 가져왔어요' : works.length ? '건강 앱을 연결하면 보여드려요' : '시간만 적어도 소모량을 계산해요'} right={steps ? <Art name="o_shoe" size={44} /> : undefined} /></View>
    <Btn title="운동 기록하기" icon="plus" kind="tone" style={{ marginTop: 14 }} onPress={() => nav.navigate('Workout', { date })} />
    <Sheet open={open} onClose={() => setOpen(false)} title={edit?.name}>{edit && <WorkoutEdit key={edit.id} w={edit} onDone={() => setOpen(false)} />}</Sheet>
  </Block>;
}
export function Drink({ date, today, wide, win }: FieldProps) {
  const st = useStore(); const ml = st.water[date] ?? 0, goal = waterGoalOn(st, date); const v = ml / goal; const small = wide < 360, h = 340, art = small ? 96 : 140;
  return <Block round tone="water" style={{ maxWidth: '100%', paddingHorizontal: 0, paddingVertical: 0, gap: 0 }}><View style={{ height: h }}>
    {/* 물이 가득 차도 둥근 모서리와 제목이 보이게 위를 남긴다 */}
    <Water level={0.12 + Math.min(1, v) * 0.6} width={win} height={h} back="#A9DDF5" front={TONE.water.deep} floatSize={art} float={<Art name={v >= 1 ? 'cheer' : 'peek'} size={art} bob />} />
    <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 32, paddingBottom: 58, flex: 1, justifyContent: 'space-between' }}>
      <View accessibilityLiveRegion="polite" style={{ maxWidth: wide - 40 - art }}><T v="strong">{today ? '오늘 마신 물' : '이날 마신 물'}</T><Count to={ml} unit="ml" size={small ? 42 : 56} from={0} /><T v="sub">{v >= 1 ? '충분히 마셨어요' : `목표는 ${won(goal)}ml예요`}</T></View>
      <View style={{ flexDirection: 'row', gap: 10 }}><Round icon="minus" label="물 250ml 빼기" size={58} bg={C.white} off={!ml} onPress={() => st.addWater(date, -250)} /><Btn title="250ml" icon="plus" onPress={() => st.addWater(date, 250)} /></View>
    </View></View></Block>;
}
const COND = ['힘듦', '그저 그럼', '보통', '좋음', '최고'];
export function BodyField({ date, today, wide }: FieldProps) {
  const nav = useNav(); const st = useStore(); const p = st.profile!; const kg = weightOn(st, date), w = st.weights[date]; const past = Object.keys(st.weights).filter(x => x < date).sort().pop(); const diff = w && past ? Math.round((w - st.weights[past]) * 10) / 10 : null; const left = Math.round(Math.abs(kg - p.goalWeight) * 10) / 10;
  const week = range(date, 7).map(x => st.weights[x]).filter(Boolean); const avg = week.length > 1 ? Math.round(week.reduce((a, x) => a + x, 0) / week.length * 10) / 10 : null;
  const note = !w ? (past ? `${past === addDays(date, -1) ? (today ? '어제' : '전날') : `${parse(past).getMonth() + 1}월 ${parse(past).getDate()}일에`} 잰 몸무게예요` : '처음에 적은 몸무게예요') : diff === null ? '아침 공복에 재면 가장 정확해요' : diff === 0 ? '지난 기록과 같아요' : `지난 기록보다 ${Math.abs(diff)}kg ${diff > 0 ? '늘었어요' : '줄었어요'}`;
  const aim = p.goal === 'keep' || (p.goal === 'lose' && loseBlock(p, kg)) ? '' : (p.goal === 'lose' ? kg <= p.goalWeight : kg >= p.goalWeight) ? `목표 ${p.goalWeight}kg에 도착했어요` : `목표 ${p.goalWeight}kg까지 ${left}kg`;
  return <Block round tone="body" style={{ paddingTop: 34, paddingBottom: 62, gap: 0 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Art name="o_scale" size={Math.min(150, wide * 0.36)} style={{ marginLeft: -10 }} /><View style={{ flex: 1, alignItems: 'flex-end' }}><T v="strong">몸무게</T><Count to={kg} digits={1} unit="kg" size={wide < 360 ? 44 : 58} from={kg} /><T v="sub" style={{ textAlign: 'right' }}>{note}</T>{avg !== null && <T v="sub" style={{ textAlign: 'right', fontWeight: '700' }}>{`7일 평균 ${avg}kg`}</T>}{!!aim && <T v="sub" style={{ textAlign: 'right', fontWeight: '700' }}>{aim}</T>}</View></View>
    <Btn title={w ? '몸무게 고치기' : '몸무게 재기'} kind="tone" onPress={() => nav.navigate('Weight', { date })} style={{ marginTop: 16 }} />
  </Block>;
}
/** 기분 색 면. 컨디션과 영양제처럼 한 번 눌러 끝나는 것을 모았다 */
export function MoodField({ date, today, wide }: FieldProps) {
  const nav = useNav(); const st = useStore(); const B = TONE.mood;
  return <Block round tone="mood" style={{ paddingTop: 34, paddingBottom: 62, gap: 0 }}>
    <D size={21} accessibilityRole="header">{today ? '오늘 컨디션은 어땠나요?' : '이날 컨디션은 어땠나요?'}</D>
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', marginTop: 10, marginHorizontal: -6 }}>{COND.map((c, x) => { const on = st.condition[date] === x + 1; return <Pressable key={c} accessibilityRole="radio" aria-checked={on} accessibilityLabel={c} onPress={() => { tap(); st.set({ condition: { ...st.condition, [date]: on ? 0 : x + 1 } }); }} style={{ flex: 1, alignItems: 'center', gap: 6 }}><View style={{ width: '90%', maxWidth: 70, aspectRatio: 1, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.white : B.deep }}><Keepy size={Math.min(46, wide * 0.115)} mood={(['tired', 'soso', 'good', 'great', 'proud'] as const)[x]} color={on ? C.yellow : '#FFE39A'} /></View><T v="tiny" c={on ? C.ink : B.sub} style={{ fontWeight: on ? '700' : '500' }}>{c}</T></Pressable>; })}</View>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28 }}><D size={21} accessibilityRole="header">영양제</D><Pressable accessibilityRole="button" accessibilityLabel="영양제 관리" hitSlop={8} onPress={() => nav.navigate('Supplements')} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" c={B.sub} style={{ textDecorationLine: 'underline' }}>관리</T></Pressable></View>
    {st.supplements.length ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>{st.supplements.map(x => { const on = (st.taken[date] ?? []).includes(x.id); return <Pressable key={x.id} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={x.name} onPress={() => { tap(); st.toggleTaken(date, x.id); }} style={({ pressed }) => ({ minHeight: 52, borderRadius: 26, paddingLeft: 10, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 9, backgroundColor: on ? C.white : B.deep, opacity: pressed ? 0.75 : 1 })}><View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: on ? C.ink : B.bg, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={18} color={C.white} width={3} />}</View><T v="strong" style={{ flexShrink: 1 }}>{x.name}</T></Pressable>; })}</View> : <View style={{ flexDirection: 'row', marginTop: 4 }}><Chip label="챙겨 먹는 영양제 추가" icon="plus" onPress={() => nav.navigate('Supplements')} /></View>}
  </Block>;
}
/** 1초마다 다시 그리는 것은 이 색 면뿐이다 */
export function Night({ wide }: { wide: number }) {
  const nav = useNav(); const st = useStore(); const { fast, schedule: sc } = st; const now = useNow(fast ? 1000 : 60000); const N = TONE.night; const size = Math.min(wide - 90, 300);
  if (!st.profile || !(canFast(st.profile, weightOn(st, ymd())) || fast)) return null;
  if (!fast) return <Block round tone="night" style={{ paddingTop: 34, paddingBottom: 62, gap: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 6 }}><D size={wide < 360 ? 23 : 27}>{'오늘 밤은\n일찍 쉬어갈까요?'}</D><T v="sub">{sc.on ? `예약된 요일 ${sc.hour}시에 단식을 시작해요` : st.profile.hard === 'night' ? '야식이 고민이라고 했죠? 12시간부터 가볍게 해봐요' : '야식 끊기부터 가볍게 시작해 보세요'}</T></View><Art name="sleep" size={Math.min(150, wide * 0.36)} bob style={{ marginRight: -8 }} /></View><Btn title="단식 시작하기" style={{ marginTop: 20 }} onPress={() => nav.navigate('Fasting')} /></Block>;
  // 끝난 뒤에는 흐르는 시간을 보여주지 않는다. 더 버티라는 뜻으로 읽힐 수 있다
  const end = endsAt(fast), done = now >= end; const day = (t: number) => { const d = new Date(t); return `${d.getDate()}일 ${hm(d)}`; };
  return <Block round tone="night" style={{ paddingTop: 34, paddingBottom: 62, gap: 0, alignItems: 'center' }}>
    <D size={21}>{done ? '목표 시간을 채웠어요' : `${fast.hours}시간 단식 중이에요`}</D>
    <View style={{ marginTop: 18 }}><Gauge v={progress(fast, now)} size={size} fill={N.mark} track={N.deep} thick={0.09} label={`단식 ${Math.round(progress(fast, now) * 100)}퍼센트`}><Art name={done ? 'cheer' : 'sleep'} size={size * 0.54} bob style={{ marginBottom: -size * 0.04 }} /></Gauge></View>
    <D size={wide < 360 ? 50 : 62} accessibilityRole={done ? undefined : 'timer'} style={{ marginTop: 14 }}>{done ? `${fast.hours}시간` : hms(end - now)}</D>
    <T v="sub">{done ? '이제 든든하게 먹어요' : '남은 시간'}</T>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignSelf: 'stretch', marginTop: 18, marginBottom: 16 }}><T v="strong">{`${day(fast.start)} 시작`}</T><T v="strong">{`${day(end)} 끝`}</T></View>
    <Btn title={done ? '단식 마치러 가기' : '단식 보기'} kind={done ? 'main' : 'tone'} style={{ alignSelf: 'stretch' }} onPress={() => nav.navigate('Fasting')} />
  </Block>;
}
