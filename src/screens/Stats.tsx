import { FlagAi } from '../ui/Flag';
import React, { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, label, monday, parse, range, short, WEEK, ymd } from '../lib/date'; import { macroPct, ZERO, add, canFast } from '../lib/nutrition'; import { score, smooth, tips, type DayStat } from '../lib/report'; import { slotAt } from '../lib/fit'; import { LEVELS, MAX_HOURS } from '../lib/fasting'; import { SLOTS, type Nutri } from '../lib/types';
import { dayStat, goalOn, useStore, waterGoalOn, weightOn, type Store } from '../store'; import { config } from '../config'; import { useNav, type Stack } from '../nav'; import { aiContext, askConsent, askPersonal, canPersonal } from '../lib/ai'; import { api } from '../services/api'; import { aiError } from './Ai';
import { Bar, Block, Btn, Count, D, DeepCard, IconBtn, s as S, Screen, Section, Seg, T, tap, useTone } from '../ui/kit'; import { Habits, useHabits } from './stats/Habits'; import { Monthly } from './stats/Monthly'; import { useRoute, type RouteProp } from '@react-navigation/native'; import { BarField, goalFar, LineField, ScoreBlocks, WeightChart, type Point } from '../ui/Charts'; import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Icon } from '../ui/Icon'; import { C, MACRO, TONE, type ToneName } from '../ui/theme';

type Topic = 'eat' | 'burn' | 'body' | 'night'; type Unit = 'd' | 'w' | 'm';
const n0 = (v: number) => Math.round(v).toLocaleString('ko-KR'); const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('ko-KR');
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
interface Bucket { key: string; tick: string; tick2?: string; say: string; days: string[] }
/** 화면에 한 번에 그리는 칸. 일간 7칸, 주간 4칸, 월간 6칸이고 back만큼 과거로 넘긴다 */
function buckets(u: Unit, back: number, today: string): Bucket[] {
  if (u === 'd') return range(addDays(today, -7 * back), 7).map(d => ({ key: d, tick: d === today ? '오늘' : WEEK[parse(d).getDay()], tick2: short(d), say: label(d), days: [d] }));
  if (u === 'w') return [3, 2, 1, 0].map(i => { const n = i + back * 4, s = addDays(monday(today), -7 * n); return { key: s, tick: n === 0 ? '이번 주' : n === 1 ? '지난주' : `${n}주 전`, tick2: `${short(s)}~`, say: `${short(s)} ~ ${short(n ? addDays(s, 6) : today)}`, days: range(addDays(s, 6), 7).filter(d => d <= today) }; });
  const t = parse(today); return [5, 4, 3, 2, 1, 0].map(i => { const s = new Date(t.getFullYear(), t.getMonth() - i - back * 6, 1), e = ymd(new Date(s.getFullYear(), s.getMonth() + 1, 0)); return { key: ymd(s), tick: `${s.getMonth() + 1}월`, tick2: i === 5 || !s.getMonth() ? String(s.getFullYear()) : ' ', say: `${s.getFullYear()}년 ${s.getMonth() + 1}월`, days: range(e, parse(e).getDate()).filter(d => d <= today) }; });
}
/** 오늘은 아직 다 먹지 않은 날이라, 다른 날 기록이 있으면 평균에서 뺀다 */
const full = (ds: DayStat[], today: string) => { const on = ds.filter(d => d.logged); const past = on.filter(d => d.date !== today); return past.length ? past : on; };
const fastHours = (st: Store) => st.fasts.map(f => ({ ...f, day: ymd(new Date(f.start)), h: (f.end - f.start) / 3600e3 }));

export function Stats() {
  const [mode, setMode] = useState<'graph' | 'report' | 'habit'>('graph'); const [topic, setTopic] = useState<Topic>('eat'); const [unit, setUnit] = useState<Unit>('d'); const [back, setBack] = useState(0);
  const st = useStore(); const nav = useNav(); const inset = useSafeAreaInsets(); const today = ymd(); const kg = weightOn(st, today); const fastOk = canFast(st.profile!, kg); const hab = useHabits().list.length > 0;
  const topics: { id: Topic; name: string }[] = [{ id: 'eat', name: '먹었어요' }, { id: 'burn', name: '태웠어요' }, { id: 'body', name: '몸무게' }, ...(fastOk || st.fasts.length ? [{ id: 'night' as const, name: '단식' }] : [])];
  const head = <Block tone="plain" style={{ paddingTop: inset.top + 14, paddingBottom: mode === 'graph' ? 8 : 20, gap: 12 }}>
    <View style={S.between}><D size={30} accessibilityRole="header">통계</D><Pressable accessibilityRole="button" accessibilityLabel="달력 열기" onPress={() => { tap(); nav.navigate('Calendar'); }} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, opacity: pressed ? 0.6 : 1 })}><Art name="o_calendar" size={34} /><T v="strong">달력</T></Pressable></View>
    <Seg items={[{ id: 'graph', name: '그래프' }, { id: 'report', name: '리포트' }, { id: 'habit', name: '내 습관' }]} value={mode} onChange={setMode} />
    {mode === 'graph' && <Seg tabs items={topics} value={topic} onChange={t => { setTopic(t); setBack(0); }} />}
  </Block>;
  if (mode === 'habit') return <Screen tone={hab ? 'plain' : 'mood'} hero={<>{head}<Habits /></>}>{null}</Screen>;
  if (mode === 'report') return <Screen tone="dark" hero={head}><Reports /></Screen>;
  const p = { unit, setUnit: (u: Unit) => { setUnit(u); setBack(0); }, back, setBack, today, bs: buckets(unit, back, today) };
  // 기록이 하나도 없으면 아래에 붙일 내용이 없으니 색을 화면 끝까지 채운다
  const none = { eat: !Object.keys(st.meals).some(d => dayStat(st, d).logged), burn: !st.workouts.length, body: !Object.keys(st.weights).length, night: !st.fasts.length }[topic];
  return <Screen tone={none ? topic : 'plain'} hero={<>{head}{topic === 'eat' ? <Eat key="Eat" {...p} /> : topic === 'burn' ? <Burn key="Burn" {...p} /> : topic === 'body' ? <Body key="Body" {...p} /> : <Fast key="Fast" {...p} />}</>}>{topic === 'eat' ? <EatMore {...p} /> : topic === 'burn' ? <BurnMore {...p} /> : topic === 'body' ? <BodyMore /> : <FastMore {...p} />}</Screen>;
}
interface P { unit: Unit; setUnit: (u: Unit) => void; back: number; setBack: (n: number) => void; today: string; bs: Bucket[] }
const SPAN: Record<Unit, string> = { d: '7일 동안', w: '4주 동안', m: '6개월 동안' };

/** 색 면 한 장. 문장 속 큰 숫자, 기간 넘기기, 그래프, 고른 칸 설명, 일간/주간/월간 */
function Poster({ tone, art, line, num, unitName, digits, end, note, pts, goal, goalText, noLine, kind, rest, hot, detail, first, none, act, onAct, bs, unit, setUnit, back, setBack }: Omit<P, 'today'> & { tone: ToneName; art: ArtName; line: string; num: number; unitName: string; digits?: number; end: string; note: string; pts: Point[]; goal?: number; goalText?: string; noLine?: boolean; kind: 'bar' | 'line'; rest: string; hot: string; detail: (i: number) => [string, string]; /** 가장 오래된 기록 날짜 */ first?: string; none: string; act: string; onAct: () => void }) {
  const { width } = useWindowDimensions(); const slim = width < 360; const [pick, setPick] = useState<string | null>(null); const has = pts.some(p => p.v !== null && p.v > 0); const a = slim ? 104 : 138;
  const found = pts.findIndex(p => p.key === pick); const lastOn = pts.reduce((x, p, i) => (p.v ? i : x), pts.length - 1); const sel = found >= 0 ? found : lastOn; const older = !!first && first < bs[0].days[0]; const Chart = kind === 'bar' ? BarField : LineField;
  if (!first) return <Block tone={tone} style={{ paddingTop: 34, paddingBottom: 34, gap: 20 }}><D size={slim ? 26 : 30}>{none}</D><Art name={art} size={slim ? 190 : 230} bob style={{ alignSelf: 'center' }} /><Btn title={act} onPress={onAct} /></Block>;
  const [d1, d2] = detail(sel);
  return <Block tone={tone} style={{ paddingTop: 24, paddingBottom: 26, gap: 14 }}>
    <View style={{ minHeight: a, justifyContent: 'center' }}>{has ? <><D size={22}>{line}</D><Count to={num} digits={digits} unit={unitName} size={(slim ? 48 : 60) * (num >= 10000 ? 0.8 : 1)} style={{ marginVertical: -2 }} />{!!end && <D size={22}>{end}</D>}</> : <D size={26} style={{ paddingRight: a }}>{'이 기간에는\n기록이 없어요'}</D>}<Art name={art} size={a} bob style={{ position: 'absolute', right: -10, top: -8 }} /></View>
    {has && <T v="sub">{note}</T>}
    <View style={[S.between, { marginHorizontal: -10, flexWrap: 'wrap' }]}><Pager label={`${bs[0].say.split(' ~ ')[0]} ~ ${bs[bs.length - 1].say.split(' ~ ').pop()}`} text={unit === 'm' ? `${bs[0].key.slice(0, 4)}.${Number(bs[0].key.slice(5, 7))} ~ ${bs[5].key.slice(0, 4)}.${Number(bs[5].key.slice(5, 7))}` : `${short(bs[0].days[0])} ~ ${short(bs[bs.length - 1].days.slice(-1)[0])}`} prev={older ? () => setBack(back + 1) : undefined} next={back > 0 ? () => setBack(back - 1) : undefined} />
      {has && !!goalText && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 30, paddingHorizontal: 10 }}>{!noLine && <Dots />}<T v="sub" style={{ fontWeight: '700' }}>{goalText}</T></View>}</View>
    {has && <><Chart key={`${unit}${back}`} data={pts} sel={sel} onSel={i => setPick(pts[i].key)} goal={goal} rest={rest} hot={hot} height={slim ? 236 : 268} />
      <DeepCard style={{ paddingVertical: 14, gap: 2 }}><View style={[S.between, { gap: 8 }]}><T v="strong" style={{ flex: 1 }}>{bs[sel].tick === '오늘' ? `오늘, ${bs[sel].say}` : bs[sel].say}</T><D size={21}>{d1}</D></View>{!!d2 && <T v="sub">{d2}</T>}</DeepCard></>}
    <Seg items={[{ id: 'd', name: '일간' }, { id: 'w', name: '주간' }, { id: 'm', name: '월간' }]} value={unit} onChange={setUnit} />
  </Block>;
}
const Dots = () => { const t = useTone(); return <View aria-hidden style={{ flexDirection: 'row', gap: 4 }}>{[0, 1, 2].map(i => <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: t.on }} />)}</View>; };
function Pager({ text, label: say, prev, next }: { text: string; label: string; prev?: () => void; next?: () => void }) {
  const t = useTone(); const side = (f: (() => void) | undefined, name: string, flip: boolean) => <View style={{ transform: [{ scaleX: flip ? 1 : -1 }] }}>{f ? <IconBtn name="next" label={name} onPress={f} /> : <View aria-hidden style={[S.icon, { opacity: 0.3 }]}><Icon name="next" color={t.on} width={2.2} /></View>}</View>;
  return <View style={{ flexDirection: 'row', alignItems: 'center' }}>{side(prev, '이전 기간', false)}<T v="strong" accessibilityLabel={say} style={{ fontSize: 15 }}>{text}</T>{side(next, '다음 기간', true)}</View>;
}
const oldest = (a: string[]) => a.sort()[0];

function Eat(p: P) {
  const st = useStore(); const nav = useNav(); const { today, bs, unit } = p; const goal = goalOn(st, today).kcal; const all = bs.map(b => full(b.days.map(d => dayStat(st, d)), today)); const used = full(bs.flatMap(b => b.days.map(d => dayStat(st, d))), today); const avg = used.length ? mean(used.map(d => d.intake.kcal)) : 0; const cut = used.length > 0 && !used.some(d => d.date === today) && bs.some(b => b.days.includes(today)) && dayStat(st, today).logged;
  const only = used.length === 1 && used[0].date === today; const v = all.map(a => (a.length ? mean(a.map(d => d.intake.kcal)) : null));
  return <Poster {...p} tone="eat" art="eat" kind="bar" rest="#FFFFFF" hot={C.ink} line={only ? '오늘 지금까지' : '하루 평균'} num={Math.round(avg)} unitName="kcal" end="먹었어요" note={only ? '하루 더 적으면 평균을 보여드려요.' : `기록한 ${used.length}일의 평균이에요.${cut ? ' 아직 먹는 중인 오늘은 뺐어요.' : ''}`} goal={goal} goalText={`목표 ${n0(goal)}kcal`} first={oldest(Object.keys(st.meals).filter(d => dayStat(st, d).logged))}
    pts={bs.map((b, i) => ({ ...b, v: v[i], top: v[i] === null ? '' : n0(v[i]!), say: `${b.say}, ${v[i] === null ? '기록 없음' : `${unit === 'd' ? '' : '하루 평균 '}${n0(v[i]!)}kcal`}` }))}
    detail={i => (v[i] === null ? ['기록 없음', ''] : [`${n0(v[i]!)}kcal`, `${unit === 'd' ? '' : `기록한 ${all[i].length}일 평균, `}목표의 ${Math.round(v[i]! / goal * 100)}%`])} none={'아직 먹은 기록이 없어요'} act="첫 끼니 적기" onAct={() => nav.navigate('Meal', { slot: slotAt(new Date().getHours()), date: today })} />;
}
function EatMore({ bs, today }: P) {
  const st = useStore(); const { width } = useWindowDimensions(); const goal = goalOn(st, today); const on = full(bs.flatMap(b => b.days.map(d => dayStat(st, d))), today); if (!on.length) return null;
  const sum = on.reduce((a, d) => add(a, d.intake), { ...ZERO }); const A = (k: keyof Nutri) => sum[k] / on.length; const pct = macroPct(sum); const wide = Math.min(width, 620) - 40;
  const slots = SLOTS.map(s => ({ ...s, v: on.reduce((a, d) => a + (st.meals[d.date]?.[s.id]?.foods ?? []).reduce((x, f) => x + f.kcal * f.qty, 0), 0) / on.length })); const top = Math.max(...slots.map(s => s.v), 1); const most = slots.reduce((a, b) => (b.v > a.v ? b : a));
  return <>
    <Section title="탄단지 균형" top>
      <View accessible accessibilityRole="image" accessibilityLabel={(['carb', 'protein', 'fat'] as const).map((k, i) => `${MACRO[k].name} ${pct[i]}%`).join(', ')} style={{ flexDirection: 'row', gap: 4, height: 104 }}>{(['carb', 'protein', 'fat'] as const).map((k, i) => <View key={k} style={{ flex: Math.max(pct[i], 1), minWidth: 6, borderRadius: 22, backgroundColor: MACRO[k].color, justifyContent: 'flex-end', paddingHorizontal: Math.min(14, wide * pct[i] / 100 / 6), paddingVertical: 10, overflow: 'hidden' }}>{wide * pct[i] / 100 > 48 && <D size={wide * pct[i] / 100 > 84 ? 30 : 21} c={k === 'fat' ? C.white : C.ink} numberOfLines={1}>{pct[i]}<D size={15} c={k === 'fat' ? C.white : C.ink}>%</D></D>}</View>)}</View>
      <View style={{ gap: 10 }}>{(['carb', 'protein', 'fat'] as const).map((k, i) => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}><View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: MACRO[k].color }} /><T v="strong" style={{ flex: 1 }}>{MACRO[k].name} {pct[i]}%</T><T v="sub">목표 {goal[k]}g</T><T v="strong" style={{ minWidth: 50, textAlign: 'right' }}>{n0(A(k))}g</T></View>)}</View>
    </Section>
    <Section title="당류와 나트륨"><Limit name="당류" v={A('sugar')} max={goal.sugar} unit="g" /><Limit name="나트륨" v={A('sodium')} max={goal.sodium} unit="mg" /></Section>
    <Section title={`${most.name}에 가장 많이 먹어요`}>{slots.map(s => <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Art name={`o_${s.id}` as ArtName} size={48} /><T v="strong" style={{ width: 36 }}>{s.name}</T><View style={{ flex: 1 }}><Bar v={s.v / top} color={s.id === most.id ? TONE.eat.bg : '#FFC7AC'} bg={C.soft} h={22} /></View><T v="strong" style={{ width: 70, textAlign: 'right' }}>{n0(s.v)}kcal</T></View>)}<T v="tiny">위 기간에 기록한 날의 하루 평균이에요.</T></Section>
  </>;
}
/** 하루 한도가 있는 영양소. 한도 자리에 세로 선을 두고 넘으면 글로도 알린다 */
function Limit({ name, v, max, unit }: { name: string; v: number; max: number; unit: string }) {
  const over = v > max; const all = Math.max(max * 1.5, v * 1.05);
  return <View accessible accessibilityLabel={`${name} 하루 평균 ${n0(v)}${unit}, 권장 한도 ${n0(max)}${unit}${over ? '를 넘었어요' : ' 안이에요'}`} style={{ gap: 8 }}><View style={[S.between, { alignItems: 'baseline' }]}><T v="strong">{name}</T><D size={24}>{n0(v)}<D size={15}>{unit}</D></D></View>
    <View style={{ height: 26, justifyContent: 'center' }}><Bar v={v / all} color={over ? C.fire : C.ink} bg={C.soft} h={18} /><View style={{ position: 'absolute', left: `${max / all * 100}%`, width: 3, height: 26, borderRadius: 2, backgroundColor: over ? C.ink : C.faint }} /></View>
    <T v="sub" c={over ? C.fireText : undefined} style={over ? { fontWeight: '600' } : null}>{over ? `하루 한도 ${n0(max)}${unit}보다 ${n0(v - max)}${unit} 많아요` : `하루 한도 ${n0(max)}${unit} 안이에요`}</T></View>;
}

function Burn(p: P) {
  const st = useStore(); const nav = useNav(); const { bs, unit, today } = p; const v = bs.map(b => { const ds = b.days.map(d => dayStat(st, d)); const m = ds.reduce((a, d) => a + d.minutes, 0); return { m, k: ds.reduce((a, d) => a + d.burned, 0) }; }); const min = v.reduce((a, x) => a + x.m, 0);
  return <Poster {...p} tone="burn" art="run" kind="bar" rest="#8CC7AB" hot={TONE.burn.mark} line={p.back ? '이 기간 동안' : SPAN[unit]} num={v.reduce((a, x) => a + x.k, 0)} unitName="kcal" end="태웠어요" note={`모두 ${n0(min)}분 움직였어요.`} first={oldest(st.workouts.map(w => w.date))}
    pts={bs.map((b, i) => ({ ...b, v: v[i].k || null, top: n0(v[i].k), say: `${b.say}, ${v[i].k ? `${n0(v[i].k)}kcal, ${v[i].m}분` : '운동 기록 없음'}` }))} detail={i => (v[i].k ? [`${n0(v[i].k)}kcal`, `${n0(v[i].m)}분 움직였어요`] : ['기록 없음', ''])} none="아직 운동 기록이 없어요" act="운동 적기" onAct={() => nav.navigate('Workout', { date: today })} />;
}
function BurnMore({ bs, today }: P) {
  const st = useStore(); const min = range(today, 7).reduce((a, d) => a + dayStat(st, d).minutes, 0); const k = Math.min(1, min / 150); const teen = st.profile!.age < 19; const seen = new Set(bs.flatMap(b => b.days)); const by: Record<string, { m: number; n: number }> = {}; const steps = bs.flatMap(b => b.days).map(d => st.steps[d]).filter(Boolean);
  st.workouts.filter(w => seen.has(w.date)).forEach(w => { const x = (by[w.name] ??= { m: 0, n: 0 }); x.m += w.minutes; x.n++; }); const list = Object.entries(by).sort((a, b) => b[1].m - a[1].m).slice(0, 5); if (!st.workouts.length) return null;
  return <>
    <Section title={min >= 150 ? '일주일 150분을 채웠어요' : `일주일 150분까지 ${150 - min}분`} top>
      <View accessible accessibilityRole="image" accessibilityLabel={`최근 7일 ${min}분, 기준 150분`}><View style={{ height: 78, marginRight: 78 }}><Art name={min >= 150 ? 'cheer' : 'walk'} size={84} style={{ position: 'absolute', left: `${k * 100}%`, bottom: -8 }} /></View>
        <View style={{ height: 38, borderRadius: 19, backgroundColor: C.soft, overflow: 'hidden', flexDirection: 'row' }}><View style={{ width: `${Math.max(8, k * 100)}%`, borderRadius: 19, backgroundColor: '#6FCB9B' }} />{[1, 2, 3, 4].map(i => <View key={i} style={{ position: 'absolute', left: `${i * 20}%`, top: 11, width: 3, height: 16, borderRadius: 2, backgroundColor: k * 5 > i ? '#1F5B45' : C.off }} />)}</View></View>
      <View style={[S.between, { alignItems: 'baseline' }]}><D size={26}>최근 7일 {min}분</D><T v="sub">150분</T></View><T v="sub">{teen ? '성장기에는 하루 60분쯤 움직이는 것이 좋아요.' : '세계보건기구가 성인에게 권하는 중간 강도 운동 시간이에요.'}</T>
    </Section>
    {list.length > 0 && <Section title="이 기간에 한 운동">{list.map(([name, x], i) => <View key={name} style={{ gap: 7 }}><View style={S.between}><T v="strong">{name}</T><T v="sub">{x.n}번, <T v="strong">{n0(x.m)}분</T></T></View><Bar v={x.m / list[0][1].m} color={i ? '#A9DEC4' : TONE.burn.bg} bg={C.soft} h={18} /></View>)}</Section>}
    {steps.length > 0 && <Section title="걸음"><View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Art name="o_shoe" size={76} /><View style={{ flex: 1 }}><D size={30}>{n0(mean(steps))}<D size={17}>걸음</D></D><T v="sub">걸음 기록이 있는 {steps.length}일의 하루 평균이에요.</T></View></View></Section>}
  </>;
}

/** 그날까지 7일 안에 잰 몸무게의 평균. 하루 숫자의 출렁임을 덜어 낸다 */
const weekAvg = (st: Store, end: string) => { const a = range(end, 7).map(d => st.weights[d]).filter(Boolean); return a.length ? Math.round(mean(a) * 10) / 10 : null; };
function Body(p: P) {
  const st = useStore(); const nav = useNav(); const { bs, unit, today } = p; const goal = st.profile!.goalWeight; const v = bs.map(b => { const a = b.days.map(d => st.weights[d]).filter(Boolean); return a.length ? Math.round(mean(a) * 10) / 10 : null; }); const on = v.filter((x): x is number => x !== null); const diff = on.length > 1 ? Math.round((on[on.length - 1] - on[0]) * 10) / 10 : null; const far = on.length > 0 && goalFar(on, goal);
  const last = bs[bs.length - 1].days.slice(-1)[0]; const now = weekAvg(st, last), was = weekAvg(st, addDays(last, -28)); const flow = unit === 'd' && now !== null; const by = now !== null && was !== null ? Math.round((now - was) * 10) / 10 : null;
  return <Poster {...p} tone="body" art={st.profile!.goal === 'gain' ? 'gain' : st.profile!.goal === 'keep' ? 'keep' : 'lose'} kind="line" rest={TONE.body.sub} hot="#FFFFFF" line={flow ? (p.back ? '이 7일의 평균' : '최근 7일 평균') : diff ? (p.back ? '이 기간 동안' : SPAN[unit]) : '평균 몸무게'} num={flow ? now : diff ? Math.abs(diff) : on[on.length - 1] ?? 0} digits={1} unitName="kg" end={flow ? (by === null ? '' : by ? `4주 전보다 ${Math.abs(by)}kg ${by < 0 ? '줄었어요' : '늘었어요'}` : '4주 전과 같아요') : diff ? (diff < 0 ? '줄었어요' : '늘었어요') : diff === 0 ? '그대로예요' : ''} note={unit === 'd' ? '하루 몸무게는 물이나 짠 음식으로도 쉽게 달라져요. 그래서 평균을 크게 보여드려요.' : `${unit === 'w' ? '한 주' : '한 달'}에 잰 몸무게의 평균으로 그렸어요.`} goal={goal} goalText={far ? `목표 ${goal}kg은 더 ${goal < on[0] ? '아래' : '위'}예요` : `목표 ${goal}kg`} noLine={far} first={oldest(Object.keys(st.weights))}
    pts={bs.map((b, i) => ({ ...b, v: v[i], top: v[i] === null ? '' : v[i]!.toFixed(1), say: `${b.say}, ${v[i] === null ? '기록 없음' : `${v[i]}kg`}` }))} detail={i => { if (v[i] === null) return ['기록 없음', '']; const g = Math.round(Math.abs(v[i]! - goal) * 10) / 10; return [`${v[i]!.toFixed(1)}kg`, g ? `목표까지 ${g}kg` : '목표 몸무게예요']; }} none="아직 몸무게 기록이 없어요" act="오늘 몸무게 적기" onAct={() => nav.navigate('Weight', { date: today })} />;
}
function BodyMore() {
  const st = useStore(); const nav = useNav(); const today = ymd(); const [n, setN] = useState(30); const ds = range(today, n); const pts = ds.filter(d => st.weights[d]).map(d => ({ date: d, kg: st.weights[d] })); const av = smooth(pts); const c = av.length > 1 ? Math.round((av[av.length - 1].kg - av[0].kg) * 10) / 10 : null; const fd = new Set(st.fasts.filter(f => f.end - f.start >= f.hours * 3600e3).map(f => ymd(new Date(f.start)))); const fastN = ds.filter(d => fd.has(d)).length; if (!Object.keys(st.weights).length) return null;
  return <><Section title={c === null ? '긴 흐름' : c === 0 ? '긴 흐름은 그대로예요' : `긴 흐름은 ${Math.abs(c)}kg ${c < 0 ? '줄었어요' : '늘었어요'}`} top><Seg items={[{ id: 30, name: '1개월' }, { id: 90, name: '3개월' }]} value={n} onChange={setN} />{pts.length > 1 ? <WeightChart pts={pts} avg={av} goal={st.profile!.goalWeight} days={ds} /> : <T v="sub">{pts.length ? '한 번 더 재면 흐름이 그려져요.' : '이 기간에는 몸무게 기록이 없어요.'}</T>}<T v="sub">{pts.length > 1 ? '분홍 선은 최근 7번의 평균이고, 검은 점은 실제로 잰 몸무게예요.' : ''}{fastN > 0 ? ` 같은 기간에 단식 목표를 ${fastN}번 채웠어요.` : ''}</T></Section><Btn title="오늘 몸무게 적기" onPress={() => nav.navigate('Weight', { date: today })} /></>;
}

function Fast(p: P) {
  const st = useStore(); const nav = useNav(); const { bs, unit } = p; const all = fastHours(st); const v = bs.map(b => all.filter(f => b.days.includes(f.day))); const on = v.flat(); const val = v.map(a => (a.length ? (unit === 'd' ? a.reduce((x, f) => x + f.h, 0) : mean(a.map(f => f.h))) : null));
  return <Poster {...p} tone="night" art="sleep" kind="bar" rest="#8D98DA" hot={TONE.night.mark} line="한 번에 평균" num={on.length ? Math.round(mean(on.map(f => f.h)) * 10) / 10 : 0} digits={1} unitName="시간" end="속을 쉬었어요" note={`${on.length}번 기록했어요.${on.some(f => f.h > MAX_HOURS + 0.5) ? ` ${MAX_HOURS}시간보다 길게 하지 않아도 괜찮아요.` : ''}`} first={oldest(all.map(f => f.day))}
    pts={bs.map((b, i) => ({ ...b, v: val[i], top: val[i] === null ? '' : n1(val[i]!), say: `${b.say}, ${val[i] === null ? '기록 없음' : `${unit === 'd' ? '' : '평균 '}${n1(val[i]!)}시간`}` }))} detail={i => (val[i] === null ? ['기록 없음', ''] : [`${n1(val[i]!)}시간`, unit === 'd' ? `계획은 ${v[i][0].hours}시간이었어요` : `${v[i].length}번의 평균이에요`])} none="아직 단식 기록이 없어요" act="단식 화면 열기" onAct={() => nav.navigate('Fasting')} />;
}
function FastMore({ bs, today }: P) {
  const st = useStore(); const nav = useNav(); const seen = new Set(bs.flatMap(b => b.days)); const on = fastHours(st).filter(f => seen.has(f.day)); const lv = LEVELS.map((name, i) => ({ name, n: on.filter(f => f.level === i).length })); const top = Math.max(...lv.map(l => l.n), 1); if (!st.fasts.length) return null;
  return <>{lv.some(l => l.n) && <Section title="끝내고 나서 어땠나요" top>{lv.map(l => <View key={l.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><T v="strong" style={{ width: 118 }}>{l.name}</T><View style={{ flex: 1 }}><Bar v={l.n / top} color={TONE.night.bg} bg={C.soft} h={22} /></View><T v="strong" style={{ width: 40, textAlign: 'right' }}>{l.n}번</T></View>)}{lv[2].n + lv[3].n > lv[0].n + lv[1].n && <T v="sub">힘든 날이 더 많았어요. 시간을 줄이거나 쉬어도 괜찮아요.</T>}</Section>}{canFast(st.profile!, weightOn(st, today)) && <Btn title="단식 화면 열기" kind="soft" onPress={() => nav.navigate('Fasting')} />}</>;
}

const PART = ['#FFC93C', '#FF8A54', '#FFC4D3', '#D6F56B', '#97D3F0'];
/** 주간 리포트 본문. 통계 탭과 따로 여는 화면이 같이 쓴다 */
function Weekly() {
  const st = useStore(); const nav = useNav(); const { width } = useWindowDimensions(); const slim = width < 360; const [back, setBack] = useState(1); const [busy, setBusy] = useState(false); const start = addDays(monday(ymd()), -7 * back), end = addDays(start, 6); const days = range(end, 7).map(d => dayStat(st, d)); const goal = goalOn(st, end); const sc = score(days, goal, waterGoalOn(st, end)); const ai = st.reports.find(r => r.week === start);
  const make = async (): Promise<void> => { if (!st.plus && config.freeAi) { nav.navigate('Plus'); return; } if (!(await askConsent()) || (!canPersonal() && !(await askPersonal()))) return; setBusy(true); try { const r = await api.report(aiContext(end)); st.set({ reports: [{ ...r, week: start }, ...useStore.getState().reports.filter(x => x.week !== start)].slice(0, 26) }); } catch (e) { setBusy(false); if (await aiError(e, nav)) return void make(); } finally { setBusy(false); } };
  const art: ArtName = !sc.days ? 'empty' : sc.total >= 80 ? 'cheer' : sc.total >= 50 ? 'coach' : 'think'; const parts = sc.parts.map((p, i) => ({ ...p, note: i === 3 ? `모두 ${days.reduce((a, d) => a + d.minutes, 0)}분` : p.note, color: PART[i] })); const first = oldest([...Object.keys(st.meals), ...st.workouts.map(w => w.date), ...Object.keys(st.water)]);
  const pager = <View style={[S.between, { marginHorizontal: -10, marginTop: -8 }]}><Pager text={`${short(start)} ~ ${short(end)}`} label={`${label(start)}부터 ${label(end)}까지`} prev={(first && first < start) || back < 4 ? () => setBack(back + 1) : undefined} next={back > 1 ? () => setBack(back - 1) : undefined} /><T v="sub" style={{ paddingRight: 10, fontWeight: '600' }}>{back === 1 ? '지난주' : `${back}주 전`}</T></View>;
  if (!sc.total) return <View style={{ gap: 20 }}>{pager}<D size={slim ? 26 : 30}>{'이 주에는\n기록이 없어요'}</D><Art name="empty" size={slim ? 180 : 210} bob style={{ alignSelf: 'center' }} /><T style={{ textAlign: 'center' }}>{tips(sc, days, goal)[0]}</T><Btn title="오늘 먹은 것 적기" onPress={() => nav.navigate('Meal', { slot: slotAt(new Date().getHours()), date: ymd() })} /><T v="sub" style={{ textAlign: 'center' }}>적게 먹는다고 점수가 오르지 않아요. 목표에 가까울수록 높아요.</T></View>;
  return <View style={{ gap: 26, paddingBottom: 8 }}>
    <View style={{ gap: 4 }}>
      {pager}
      <View style={{ height: slim ? 150 : 184, justifyContent: 'center' }}><Count key={start} to={sc.total} from={0} unit="점" size={(slim ? 84 : 108) * (sc.total > 99 ? 0.78 : 1)} c={C.yellow} /><Art name={art} size={slim ? 132 : 174} bob style={{ position: 'absolute', right: -12, top: 0 }} /></View>
      <D size={slim ? 22 : 25}>{!sc.days ? '이 주에는 식사 기록이 없어요' : sc.total >= 80 ? '골고루 잘 챙긴 한 주였어요' : sc.total >= 50 ? '조금만 더 챙기면 좋아지는 한 주였어요' : '다음 주에는 하루 한 끼부터 적어보세요'}</D>
    </View>
    <View style={{ gap: 14 }}><ScoreBlocks parts={parts.map((p, i) => ({ ...p, name: ['기록', '열량', '단백질', '운동', '물'][i] }))} height={slim ? 150 : 176} />
      <View>{parts.map((p, i) => <View key={p.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, borderTopWidth: i ? 1 : 0, borderTopColor: TONE.dark.deep }}><View style={{ width: 14, height: 14, borderRadius: 5, backgroundColor: p.color }} /><T v="strong">{p.name}</T><T v="sub" style={{ flex: 1, textAlign: 'right' }}>{p.note}</T><T v="strong" style={{ width: 58, textAlign: 'right' }}>{p.score}<T v="sub"> / {p.max}</T></T></View>)}</View>
      <T v="sub">적게 먹는다고 점수가 오르지 않아요. 목표에 가까울수록 높아요.</T></View>
    <View style={{ gap: 12 }}><D size={24} accessibilityRole="header">다음 주에 해볼 것</D>{tips(sc, days, goal).map((t, i) => <DeepCard key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><D size={30} c={C.yellow}>{i + 1}</D><T style={{ flex: 1 }}>{t}</T></DeepCard>)}</View>
    {sc.days > 0 && (!config.freeAi || config.plusAi) && <View style={{ gap: 14 }}><D size={24} accessibilityRole="header">AI 분석</D>{ai ? <View style={{ backgroundColor: C.white, borderRadius: 26, padding: 20, gap: 16 }}><T c={C.ink} style={{ fontSize: 17, lineHeight: 27, fontWeight: '600' }}>{ai.summary}</T>{([['잘한 점', ai.good, '#D5F2E1', '#164634'], ['바꿔볼 점', ai.improve, C.fireSoft, C.fireText]] as const).map(([name, xs, bg, c]) => xs.length > 0 && <View key={name} style={{ gap: 8 }}><View style={{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 4 }}><T v="strong" c={c} style={{ fontSize: 15 }}>{name}</T></View>{xs.map(x => <T key={x} c={C.ink}>{x}</T>)}</View>)}<FlagAi kind="report" text={[ai.summary, ...ai.good, ...ai.improve].join('\n')} /></View> : <Btn title={config.freeAi && !st.plus ? 'Plus로 AI 분석 받기' : 'AI 분석 받기'} icon="spark" busy={busy} onPress={make} />}</View>}
  </View>;
}
function Reports({ tab = 'week' }: { tab?: 'week' | 'month' }) { const [t, setT] = useState(tab); return <><Seg items={[{ id: 'week', name: '주간' }, { id: 'month', name: '월간' }]} value={t} onChange={setT} /><View style={{ height: 4 }} />{t === 'week' ? <Weekly /> : <Monthly />}</>; }
export function Report() { const { params } = useRoute<RouteProp<Stack, 'Report'>>(); return <Screen title="리포트" tone="dark" big={false}><StatusBar style="light" /><View style={{ height: 10 }} /><Reports tab={params?.tab} /></Screen>; }
