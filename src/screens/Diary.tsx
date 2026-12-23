import React, { useRef, useState } from 'react';
import { Animated, PanResponder, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Rect } from 'react-native-svg';
import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { label, monthGrid, parse, WEEK, ymd } from '../lib/date'; import type { Diary as Entry } from '../lib/types'; import type { DayStat } from '../lib/report';
import { dayStat, goalOn, useStore, waterGoalOn, type Store } from '../store'; import { useNav, type Stack } from '../nav';
import { Block, Btn, Chip, Chips, confirm, Count, D, Field, IconBtn, s as S, Screen, Seg, T, tap, toast, useTone } from '../ui/kit'; import { Art, isStill } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Keepy, type Mood, type Prop } from '../ui/Keepy'; import { Icon } from '../ui/Icon'; import { C, TONE, type ToneName } from '../ui/theme';
type Kind = Exclude<keyof Entry, 'text'>; type St = { id: string; name: string; face: Mood; color: string };
export const STICKERS: { kind: Kind; name: string; prop?: Prop; items: St[] }[] = [
  { kind: 'mood', name: '기분', items: [{ id: 'great', name: '최고', face: 'great', color: '#FFC93C' }, { id: 'good', name: '좋음', face: 'good', color: '#FF9A5C' }, { id: 'soso', name: '보통', face: 'soso', color: '#8FD9B0' }, { id: 'tired', name: '피곤', face: 'tired', color: '#B9A2FF' }, { id: 'sad', name: '우울', face: 'sad', color: '#7CBEFF' }, { id: 'angry', name: '화남', face: 'angry', color: '#FF7468' }] },
  { kind: 'sleep', name: '수면', prop: 'moon', items: [{ id: 'good', name: '푹 잤어요', face: 'proud', color: '#93A4FF' }, { id: 'short', name: '짧았어요', face: 'tired', color: '#BFD0FF' }, { id: 'bad', name: '설쳤어요', face: 'sad', color: '#C3C8D2' }] },
  { kind: 'body', name: '몸 상태', prop: 'patch', items: [{ id: 'light', name: '가벼워요', face: 'great', color: '#7FDCA4' }, { id: 'swell', name: '부었어요', face: 'soso', color: '#FFC29B' }, { id: 'sore', name: '근육통', face: 'tired', color: '#FF9486' }, { id: 'sick', name: '아파요', face: 'sad', color: '#BFD6C2' }] },
  { kind: 'bowel', name: '배변', prop: 'roll', items: [{ id: 'good', name: '시원해요', face: 'proud', color: '#D9A066' }, { id: 'hard', name: '힘들어요', face: 'angry', color: '#C58A5A' }, { id: 'loose', name: '묽어요', face: 'sad', color: '#EBCB97' }, { id: 'none', name: '못 갔어요', face: 'soso', color: '#D6CFC2' }] },
  { kind: 'period', name: '생리', prop: 'drop', items: [{ id: 'heavy', name: '많음', face: 'tired', color: '#FF7D93' }, { id: 'mid', name: '보통', face: 'soso', color: '#FFA3B3' }, { id: 'light', name: '적음', face: 'good', color: '#FFC9D2' }] },
];
const find = (k: Kind, id?: string) => STICKERS.find(s => s.kind === k)!.items.find(i => i.id === id);
const mine = (sex?: string) => STICKERS.filter(k => k.kind !== 'period' || sex === 'female');

type Mode = 'eat' | 'burn' | 'body' | 'water' | 'mood';
/** fill은 달력 동그라미를 채우는 색. 위에 검은 날짜가 올라가므로 밝은 색만 쓴다 */
const MODES: { id: Mode; name: string; fill: string; hint: string }[] = [
  { id: 'eat', name: '먹었어요', fill: '#FF9763', hint: '목표만큼 먹으면 가득 차고, 목표보다 15% 넘게 먹으면 테두리가 생겨요.' },
  { id: 'burn', name: '태웠어요', fill: '#6FCB9B', hint: '30분 움직이면 동그라미가 가득 차요.' },
  { id: 'body', name: '몸무게', fill: '#FFA9BF', hint: '몸무게를 잰 날이 채워져요.' },
  { id: 'water', name: '물', fill: '#7CCBF2', hint: '목표만큼 마시면 동그라미가 가득 차요.' },
  { id: 'mood', name: '스티커', fill: '#B9A2FF', hint: '' },
];
const n0 = (v: number) => Math.round(v).toLocaleString('ko-KR');
function look(st: Store, m: Mode, d: DayStat): { v: number; text: string; say: string } {
  if (m === 'eat') return { v: d.logged ? d.intake.kcal / (goalOn(st, d.date).kcal || 1) : 0, text: d.logged ? n0(d.intake.kcal) : '', say: `${n0(d.intake.kcal)}kcal 먹었어요` };
  if (m === 'burn') return { v: d.minutes / 30, text: d.burned ? n0(d.burned) : '', say: `${n0(d.burned)}kcal 태웠어요` };
  if (m === 'body') return { v: d.weight ? 1 : 0, text: d.weight ? String(d.weight) : '', say: `${d.weight}kg` };
  return { v: d.water / waterGoalOn(st, d.date), text: d.water ? n0(d.water) : '', say: `물 ${n0(d.water)}ml` };
}
/** 아래부터 물이 차듯 채워지는 하루 */
function Day({ size, v, fill, id, over }: { size: number; v: number; fill: string; id: string; over?: boolean }) {
  const k = Math.min(1, v); const r = size / 2;
  return <Svg width={size} height={size}><Defs><ClipPath id={id}><Circle cx={r} cy={r} r={r} /></ClipPath></Defs><Circle cx={r} cy={r} r={r} fill={C.soft} />{k > 0 && <Rect x={0} y={size * (1 - Math.max(0.12, k))} width={size} height={size} fill={fill} clipPath={`url(#${id})`} />}{over && <Circle cx={r} cy={r} r={r - 1} stroke="#A83200" strokeWidth={2} fill="none" />}</Svg>;
}
export function Diary() {
  const st = useStore(); const nav = useNav(); const tabs = useNavigation<{ navigate: (n: string, p: { screen: string }) => void }>(); const inset = useSafeAreaInsets(); const { width } = useWindowDimensions(); const today = ymd();
  const [ym, setYm] = useState(() => { const d = parse(st.date); return [d.getFullYear(), d.getMonth()] as [number, number]; }); const [mode, setMode] = useState<Mode>('eat'); const [kind, setKind] = useState<Kind>('mood'); const [sel, setSel] = useState(st.date);
  const kinds = mine(st.profile?.sex); const grid = monthGrid(...ym); const next = new Date(ym[0], ym[1] + 1, 1) > new Date(); const M = MODES.find(m => m.id === mode)!; const K = STICKERS.find(k => k.kind === kind)!;
  const cell = (Math.min(width, 620) - 24) / 7; const dot = Math.min(56, cell - 6);
  const x = useRef(new Animated.Value(0)).current; const N = Platform.OS !== 'web';
  const move = (n: number) => { if (n > 0 && next) return; const d = new Date(ym[0], ym[1] + n, 1); setYm([d.getFullYear(), d.getMonth()]); const e = ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); setSel(e > today ? today : e); if (isStill()) return x.setValue(0); x.setValue(n * 60); Animated.spring(x, { toValue: 0, bounciness: 3, useNativeDriver: N }).start(); };
  // 손짓 처리기는 한 번만 만들어지므로 최신 move를 따로 넘겨준다
  const go = useRef(move); go.current = move;
  const pan = useRef(PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.8, onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => x.setValue(g.dx * 0.5), onPanResponderTerminate: () => x.setValue(0),
    onPanResponderRelease: (_, g) => { if (Math.abs(g.dx) > 50) { go.current(g.dx > 0 ? -1 : 1); } Animated.spring(x, { toValue: 0, bounciness: 3, useNativeDriver: N }).start(); },
  })).current;
  const some = grid.some(d => d && (mode === 'mood' ? st.diary[d]?.[kind] : look(st, mode, dayStat(st, d)).text));
  const head = <Block tone="plain" style={{ paddingTop: inset.top + 6, paddingBottom: 22, gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2, marginLeft: -11 }}><IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} /><D size={width < 360 ? 23 : 27} accessibilityRole="header" accessibilityLiveRegion="polite" style={{ flex: 1 }}>{ym[0]}년 {ym[1] + 1}월</D><View style={{ flexDirection: 'row', marginRight: -8 }}><View style={{ transform: [{ scaleX: -1 }] }}><IconBtn name="next" label="이전 달" onPress={() => move(-1)} /></View>{next ? <View aria-hidden style={S.icon}><Icon name="next" color={C.off} width={2.2} /></View> : <IconBtn name="next" label="다음 달" onPress={() => move(1)} />}</View></View>
    <Chips>{MODES.map(m => <Chip key={m.id} label={m.name} dot={m.fill} on={mode === m.id} onPress={() => setMode(m.id)} />)}</Chips>
    {mode === 'mood' && <Seg tabs items={kinds.map(k => ({ id: k.kind, name: k.name }))} value={kind} onChange={setKind} />}
    <Animated.View {...pan.panHandlers} style={{ marginHorizontal: -8, transform: [{ translateX: x }] }}>
      <View style={{ flexDirection: 'row', marginBottom: 8 }}>{WEEK.map(w => <T key={w} v="sub" style={{ width: cell, textAlign: 'center', fontWeight: '600' }}>{w}</T>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 }}>{grid.map((d, i) => {
        if (!d) return <View key={i} style={{ width: cell }} />;
        const fut = d > today, on = sel === d, now = d === today; const f = mode === 'mood' ? find(kind, st.diary[d]?.[kind]) : undefined; const l = mode === 'mood' || fut ? null : look(st, mode, dayStat(st, d)); const note = mode === 'mood' && !!st.diary[d]?.text; const num = parse(d).getDate();
        return <Pressable key={d} disabled={fut} accessibilityRole="button" aria-disabled={fut} aria-pressed={on} accessibilityLabel={`${on ? '선택됨, ' : ''}${now ? '오늘, ' : ''}${label(d)}${f ? `, ${K.name} ${f.name}` : l?.text ? `, ${l.say}` : fut ? '' : ', 기록 없음'}${note ? ', 일기 있음' : ''}`} onPress={() => { tap(); setSel(d); }} style={({ pressed }) => ({ width: cell, alignItems: 'center', gap: 3, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ width: dot + 4, height: dot + 4, alignItems: 'center', justifyContent: 'center', borderRadius: 40, borderWidth: 2.5, borderColor: on ? C.ink : 'transparent' }}>
            {f ? <Keepy size={on ? dot - 6 : dot + 2} mood={f.face} color={f.color} prop={K.prop} /> : <><View style={{ position: 'absolute' }}>{fut ? null : <Day size={dot - 5} v={l?.v ?? 0} fill={M.fill} id={`d${d}`} over={mode === 'eat' && !!l && l.v > 1.15} />}</View><T v="strong" c={fut ? C.faint : C.ink} style={{ fontWeight: fut ? '400' : '700' }}>{num}</T></>}
            {now && !f && <View style={{ position: 'absolute', top: -9, backgroundColor: C.ink, borderRadius: 9, paddingHorizontal: 7 }}><T v="tiny" c={C.white} style={{ fontSize: 11, lineHeight: 17, fontWeight: '700' }}>오늘</T></View>}
          </View>
          <View style={{ height: 17, flexDirection: 'row', alignItems: 'center', gap: 3 }}><T v="tiny" c={C.sub} style={{ fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: -0.5 }}>{f ? (now ? '오늘' : num) : l?.text ?? ''}</T>{note && <Icon name="pen" size={11} color={C.sub} width={2.6} />}</View>
        </Pressable>;
      })}</View>
    </Animated.View>
    <T v="sub">{some ? mode === 'mood' ? '연필 표시가 있는 날에는 일기가 있어요.' : `${M.hint} 숫자는 ${{ eat: 'kcal', burn: 'kcal', body: 'kg', water: 'ml' }[mode]}예요.` : mode === 'mood' ? `이 달에는 ${K.name} 스티커가 아직 없어요.` : '이 달에는 아직 기록이 없어요.'}</T>
  </Block>;
  return <Screen tone={mode as ToneName} hero={head}><DayPanel date={sel} mode={mode} onLog={() => { st.set({ date: sel }); tabs.navigate('Tabs', { screen: '오늘' }); }} onWrite={() => nav.navigate('DiaryEdit', { date: sel })} /></Screen>;
}
const ART_OF: Record<Mode, ArtName> = { eat: 'eat', burn: 'run', body: 'o_scale', water: 'o_water', mood: 'o_pencil' };
/** 고른 날의 요약. 지금 보고 있는 주제를 가장 크게, 나머지는 한 줄씩 */
function DayPanel({ date, mode, onLog, onWrite }: { date: string; mode: Mode; onLog: () => void; onWrite: () => void }) {
  const st = useStore(); const t = useTone(); const { width } = useWindowDimensions(); const d = dayStat(st, date); const e = st.diary[date]; const g = goalOn(st, date); const w = waterGoalOn(st, date); const put = mine(st.profile?.sex).flatMap(k => { const f = find(k.kind, e?.[k.kind]); return f ? [{ k, f }] : []; });
  const big = { eat: { has: d.logged, v: d.intake.kcal, unit: 'kcal', say: '먹었어요', none: '먹은 기록이 없어요', digits: 0 }, burn: { has: d.burned > 0, v: d.burned, unit: 'kcal', say: `${d.minutes}분 움직이고 태웠어요`, none: '운동 기록이 없어요', digits: 0 }, body: { has: !!d.weight, v: d.weight ?? 0, unit: 'kg', say: '몸무게예요', none: '몸무게를 재지 않았어요', digits: 1 }, water: { has: d.water > 0, v: d.water, unit: 'ml', say: '마셨어요', none: '물 기록이 없어요', digits: 0 }, mood: { has: put.length > 0, v: 0, unit: '', say: '', none: e?.text ? '' : '이날은 어떻게 보냈나요?', digits: 0 } }[mode];
  const rows = ([['eat', '먹은 열량', d.logged ? `${n0(d.intake.kcal)}kcal` : '', `목표 ${n0(g.kcal)}`], ['burn', '운동', d.minutes ? `${d.minutes}분, ${n0(d.burned)}kcal` : '', ''], ['water', '물', d.water ? `${n0(d.water)}ml` : '', `목표 ${n0(w)}`], ['body', '몸무게', d.weight ? `${d.weight}kg` : '', '']] as const).filter(r => r[0] !== mode);
  const art = width < 360 ? 92 : 116;
  return <View style={{ gap: 18, paddingBottom: 4 }}>
    <View style={{ minHeight: mode === 'mood' ? 0 : 104, justifyContent: 'center' }}>
      <T v="strong" accessibilityRole="header" style={{ fontSize: 18 }}>{date === ymd() ? '오늘, ' : ''}{label(date)}</T>
      {mode === 'mood' ? !!big.none && !put.length && <D size={26} style={{ marginTop: 4 }}>{big.none}</D> : <View style={{ paddingRight: art - 6 }}>{big.has ? <><Count to={big.v} unit={big.unit} digits={big.digits} size={width < 360 ? 42 : 50} /><D size={19}>{big.say}</D></> : <D size={26} style={{ marginTop: 4 }}>{big.none}</D>}</View>}
      {mode !== 'mood' && <Art name={ART_OF[mode]} size={art} style={{ position: 'absolute', right: -6, top: -2 }} />}
    </View>
    {put.length > 0 && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: mode === 'mood' ? 6 : 12 }}>{put.map(({ k, f }, i) => mode === 'mood'
      ? <View key={k.kind} style={{ alignItems: 'center', width: 82 }}><Keepy size={78} mood={f.face} color={f.color} prop={k.prop} /><T v="tiny" c={t.on} style={{ fontWeight: '700' }}>{f.name}</T><T v="tiny">{k.name}</T></View>
      : <View key={k.kind} accessible accessibilityLabel={`${k.name} ${f.name}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: i ? 0 : -4 }}><Keepy size={38} mood={f.face} color={f.color} prop={k.prop} /><T v="sub" c={t.on} style={{ fontWeight: '600' }}>{f.name}</T></View>)}</View>}
    {!!e?.text && <View style={{ backgroundColor: C.white, borderRadius: 22, padding: 18 }}><T c={C.ink} style={{ lineHeight: 26 }} numberOfLines={mode === 'mood' ? undefined : 3}>{e.text}</T></View>}
    {rows.some(r => r[2]) && <View>{rows.map(([id, name, v, goal], i) => <View key={id} style={{ flexDirection: 'row', alignItems: 'baseline', minHeight: 42, paddingTop: 9, gap: 8, borderTopWidth: i ? 1.5 : 0, borderTopColor: t.deep }}><T c={t.sub} style={{ flex: 1, fontWeight: '600' }}>{name}</T>{!!v && !!goal && <T v="sub">{goal}</T>}<T v="strong" style={{ fontSize: v ? 18 : 15, fontWeight: v ? '700' : '500' }} c={v ? undefined : t.sub}>{v || '기록 없음'}</T></View>)}</View>}
    <View style={{ flexDirection: mode === 'mood' ? 'row-reverse' : 'row', gap: 8 }}><Btn title={e ? '일기 고치기' : '일기 쓰기'} kind={mode === 'mood' ? 'main' : 'tone'} onPress={onWrite} style={{ flex: mode === 'mood' ? 3 : 2, paddingHorizontal: 8 }} /><Btn title="이 날 기록 보기" kind={mode === 'mood' ? 'tone' : 'main'} onPress={onLog} style={{ flex: 3, paddingHorizontal: 8 }} /></View>
  </View>;
}

/** 톡 떼어 붙이는 느낌: 고르면 살짝 튀어 오르며 제자리에 앉는다 */
function Pop({ children, tilt }: { children: React.ReactNode; tilt: number }) {
  const k = useRef(new Animated.Value(isStill() ? 1 : 0)).current;
  React.useEffect(() => { Animated.spring(k, { toValue: 1, friction: 5, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start(); }, [k]);
  return <Animated.View style={{ transform: [{ scale: k.interpolate({ inputRange: [0, 1], outputRange: [1.5, 1] }) }, { rotate: `${tilt}deg` }] }}>{children}</Animated.View>;
}
const TILT = [-7, 6, -4, 8, -6];
export function DiaryEdit() {
  const { date } = useRoute<RouteProp<Stack, 'DiaryEdit'>>().params; const st = useStore(); const nav = useNav(); const { width } = useWindowDimensions(); const [d, setD] = useState<Entry>(st.diary[date] ?? {}); const kinds = mine(st.profile?.sex); const put = kinds.flatMap(k => { const f = find(k.kind, d[k.kind]); return f ? [{ k, f }] : []; });
  const W = Math.min(width, 620) - 40; const cols = width > 600 ? 6 : 3; const sheet = { backgroundColor: C.white, borderRadius: 28, paddingVertical: 20, paddingHorizontal: 12 };
  return (
    <Screen tone="mood" title={label(date)} right={st.diary[date] ? <IconBtn name="trash" label="일기 지우기" onPress={async () => { if (await confirm({ title: '이 일기를 지울까요?', ok: '지우기', danger: true })) { st.setDiary(date, null); nav.goBack(); } }} /> : undefined} footer={<Btn title="저장" onPress={() => { st.setDiary(date, { ...d, text: d.text?.trim() || undefined }); toast('일기를 저장했어요'); nav.goBack(); }} />}>
      <View style={{ minHeight: 118, justifyContent: 'center', marginTop: -10 }}>{put.length ? <View accessible accessibilityLabel={`붙인 스티커: ${put.map(({ k, f }) => `${k.name} ${f.name}`).join(', ')}`} style={{ flexDirection: 'row', justifyContent: 'center' }}>{put.map(({ k, f }, i) => { const z = Math.min(108, (W + 16 * (put.length - 1)) / put.length); return <View key={k.kind + f.id} style={{ marginLeft: i ? -14 : 0, marginTop: i % 2 ? 14 : 0 }}><Pop tilt={TILT[i]}><Keepy size={z} mood={f.face} color={f.color} prop={k.prop} /></Pop></View>; })}</View>
        : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><D size={27} style={{ flex: 1 }}>{'스티커를 떼서\n하루를 남겨보세요'}</D><Art name="o_pencil" size={104} /></View>}</View>
      <View style={[sheet, { gap: 22 }]}>{kinds.map((k, x) => { const per = k.kind === 'mood' ? cols : 4; const cw = Math.floor((W - 24) / per); const z = Math.min(k.kind === 'mood' ? 92 : 74, cw - 6);
        return <View key={k.kind} accessibilityRole="radiogroup" accessibilityLabel={k.name} style={{ gap: 10 }}>{x > 0 && <View aria-hidden style={{ flexDirection: 'row', justifyContent: 'space-between', overflow: 'hidden', marginHorizontal: -12, marginBottom: 10, height: 3 }}>{Array.from({ length: Math.floor(W / 11) }, (_, i) => <View key={i} style={{ width: 6, height: 3, borderRadius: 2, backgroundColor: C.soft2 }} />)}</View>}
          <T v="h2" c={C.ink} style={{ paddingHorizontal: 8 }}>{k.name}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>{k.items.map(i => { const on = d[k.kind] === i.id; return <Pressable key={i.id} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${k.name} ${i.name}`} onPress={() => { tap(); setD({ ...d, [k.kind]: on ? undefined : i.id }); }} style={({ pressed }) => ({ width: cw, alignItems: 'center', gap: 2, transform: [{ scale: pressed ? 0.93 : 1 }] })}>
            <View><Keepy size={z} mood={i.face} color={i.color} prop={k.prop} ghost={on} />{on && <View style={{ position: 'absolute', left: 0, right: 0, top: z * 0.42, alignItems: 'center' }}><Icon name="check" size={z * 0.38} color={C.ink} width={3} /></View>}</View>
            <T v="sub" c={C.ink} style={{ fontWeight: on ? '800' : '500' }}>{i.name}</T></Pressable>; })}</View></View>; })}</View>
      <View style={[sheet, { gap: 12, paddingHorizontal: 16 }]}><T v="h2" c={C.ink} style={{ paddingHorizontal: 4 }}>오늘의 일기</T><Field multiline maxLength={2000} placeholder="남기고 싶은 이야기를 적어보세요." value={d.text ?? ''} onChangeText={text => setD({ ...d, text })} /><T v="tiny" c={C.sub} style={{ paddingHorizontal: 4 }}>일기는 이 기기에만 저장되고 AI에도 보내지 않아요.</T></View>
    </Screen>
  );
}
