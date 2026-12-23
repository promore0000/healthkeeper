import React, { useEffect, useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { bmr, floorKcal, loseBlock, target, tdee, weeksToGoal } from '../../lib/nutrition'; import type { Profile } from '../../lib/types'; import { addDays, parse, ymd } from '../../lib/date';
import { Count, D, DeepCard, s as S, T } from '../../ui/kit'; import { Icon } from '../../ui/Icon';
import { Art, isStill, useTween } from '../../ui/fx'; import { C, MACRO, TONE } from '../../ui/theme';
import { Ask } from './parts';

export function numbers(p: Profile) {
  const base = bmr(p, p.startWeight), move = tdee(p, p.startWeight), t = target(p, p.startWeight), diff = t.kcal - move;
  return { base, move, t, diff, last: diff < 0 ? '감량을 위해 덜어요' : p.goal === 'gain' ? '증량을 위해 더해요' : '하루에 꼭 필요한 만큼은 채워요' };
}
const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${Math.abs(n).toLocaleString()}`;

/** 실제 계산 순서를 숫자로 보여준다. 다 끝나야 onDone */
export function Making({ p, h, onDone }: { p: Profile; h: number; onDone: () => void }) {
  const n = numbers(p); const [at, setAt] = useState(isStill() ? 3 : 0);
  useEffect(() => { if (at >= 3) { onDone(); return; } const x = setTimeout(() => setAt(at + 1), at === 2 ? 700 : 900); return () => clearTimeout(x); }, [at]);
  const steps: [string, number, string][] = [['기초대사량', n.base, `${p.age}세, ${p.height}cm, ${p.startWeight}kg`], ['활동을 더한 열량', n.move, signed(n.move - n.base)], ['하루 목표 열량', n.t.kcal, Math.abs(n.diff) < 10 ? '그대로' : signed(n.diff)]];
  const now = steps[Math.min(at, 2)]; const small = h < 500; const art = small ? 84 : Math.min(250, h - 390); const fill = useTween(at >= 3 ? 1 : (at + 1) / 3, 700, 0);
  return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'space-between', gap: small ? 6 : 16 }}>
    <T v="h2" accessibilityRole="header" style={{ textAlign: 'center' }}>{at >= 3 ? '계산을 마쳤어요' : '계획 만들기'}</T>
    <Art name={at >= 3 ? 'plan' : 'think'} size={art} bob />
    <View style={{ alignItems: 'center', gap: 2 }}><T v="strong" c={TONE.dark.mark}>{now[0]}</T><Count to={now[1]} from={0} size={small ? 52 : 72} unit="kcal" /></View>
    <View style={{ width: '100%', gap: small ? 10 : 16 }}><View style={{ height: 6, borderRadius: 3, backgroundColor: TONE.dark.deep, overflow: 'hidden' }}><View style={{ height: 6, borderRadius: 3, width: `${fill * 100}%`, backgroundColor: C.yellow }} /></View>
      <DeepCard style={{ gap: 0, paddingVertical: 6 }}>{steps.map(([a, v, b], i) => <View key={a} style={[S.between, { minHeight: small ? 36 : 46, opacity: i <= at ? 1 : 0 }]} aria-hidden={i > at}><T v="strong" style={{ fontSize: 15 }}>{a}</T><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><T v="sub">{b}</T><D size={18} style={{ minWidth: 48, textAlign: 'right' }}>{v.toLocaleString()}</D></View></View>)}</DeepCard></View>
  </View>;
}
const when = (weeks: number) => { const d = parse(addDays(ymd(), weeks * 7)); return `${d.getMonth() + 1}월 ${d.getDate() <= 10 ? '초' : d.getDate() <= 20 ? '중순' : '말'}쯤`; };
const long = (w: number) => (w <= 52 ? `${w}주` : `${Math.round(w / 4.345)}개월`);

/** 지금에서 목표까지 부드럽게 이어지는 선 */
function Curve({ p, weeks }: { p: Profile; weeks: number | null }) {
  const win = useWindowDimensions(); const W = Math.min(win.width, 620); const k = useTween(1, 1200, 0); const flat = p.goal === 'keep', H = flat ? 214 : 252; const down = p.goalWeight < p.startWeight;
  const x0 = 58, x1 = W - 66, y0 = flat ? 128 : down ? 66 : 168, y1 = flat ? 128 : down ? 168 : 66; const m = (x1 - x0) / 2;
  const line = flat ? `M0 128C${W * 0.16} 112 ${W * 0.3} 144 ${W / 2} 128S${W * 0.84} 112 ${W} 128` : `M0 ${y0 + (down ? -5 : 5)}C20 ${y0 - (down ? 4 : -4)} 40 ${y0} ${x0} ${y0}C${x0 + m} ${y0} ${x1 - m} ${y1} ${x1} ${y1}S${W - 20} ${y1} ${W} ${y1}`;
  const pill = (x: number, y: number, t: string, bg: string, c: string) => <View style={{ position: 'absolute', left: x - 50, width: 100, top: y - 46, alignItems: 'center' }}><View style={{ backgroundColor: bg, borderRadius: 15, paddingHorizontal: 12, height: 31, justifyContent: 'center' }}><D size={16} c={c}>{t}</D></View></View>;
  const say = flat ? `지금 몸무게 ${p.startWeight}kg을 지키는 계획` : `${p.startWeight}kg에서 ${p.goalWeight}kg까지${weeks ? ` 약 ${long(weeks)}` : ''}`;
  return <View accessible accessibilityRole="image" accessibilityLabel={say} style={[{ marginHorizontal: -20, height: H }, win.width > 620 && { borderBottomLeftRadius: 28, borderBottomRightRadius: 28, overflow: 'hidden' }]}>
    <Svg width={W} height={H}><Path d={`${line}L${W} ${H}L0 ${H}Z`} fill={C.fireSoft} opacity={k} /><Path d={line} stroke={C.fire} strokeWidth={6} fill="none" strokeLinecap="round" strokeDasharray={weeks || flat ? `${W * 1.5 * k} ${W * 2}` : '1 15'} />
      {!flat && <><Circle cx={x0} cy={y0} r={9} fill={C.white} stroke={C.fire} strokeWidth={5} /><Circle cx={x1} cy={y1} r={11} fill={C.ink} stroke={C.white} strokeWidth={4} opacity={k} /></>}</Svg>
    {flat ? <><View style={{ position: 'absolute', left: W / 2 - 62, top: 8 }}><Art name="keep" size={124} /></View>{pill(W / 2, 200, `${p.startWeight}kg`, C.ink, C.white)}</>
      : <>{pill(x0, y0, `${p.startWeight}kg`, C.white, C.fireText)}{pill(x1, y1, `${p.goalWeight}kg`, C.ink, C.white)}<View style={{ position: 'absolute', ...(down ? { left: x1 - 62, top: 4 } : { left: 24, top: 4 }) }}><Art name="cheer" size={116} /></View></>}
    {!flat && <View style={{ position: 'absolute', left: 20, right: 20, bottom: 12, flexDirection: 'row', justifyContent: 'space-between' }}><T v="tiny" c={C.ink} style={{ fontWeight: '600' }}>오늘</T><T v="tiny" c={C.ink} style={{ fontWeight: '600' }}>{weeks ? when(weeks) : '목표'}</T></View>}
  </View>;
}
export function Result({ p }: { p: Profile }) {
  const n = numbers(p), t = n.t; const weeks = weeksToGoal(p); const [open, setOpen] = useState(false); const g = p.goal !== 'keep';
  const rows: [string, string][] = [['기초대사량', n.base.toLocaleString()], ['활동으로 쓰는 열량', signed(n.move - n.base)], ...(Math.abs(n.diff) < 10 ? [] : [[n.last, signed(n.diff)] as [string, string]])];
  const macro = (['carb', 'protein', 'fat'] as const).map(k => ({ k, g: t[k], pct: t[k] * (k === 'fat' ? 9 : 4) / t.kcal }));
  return <>
    <Ask q={`추천 계획이 나왔어요\n${!g ? (loseBlock(p, p.startWeight) ? '골고루 충분히 챙겨 먹어요' : '지금 몸무게를 지켜가요') : weeks ? `약 ${long(weeks)}면 목표에 닿아요` : '필요한 만큼은 챙겨 먹어요'}`} sub={g ? (weeks ? '예상이에요. 실제 속도는 사람마다 달라요.' : '더 줄이면 몸에 부담이 돼서 기간은 어림하지 않았어요.') : undefined} />
    <Curve p={p} weeks={weeks} />
    <View style={{ gap: 2 }}><T v="strong" c={C.sub}>하루 목표</T><Count to={t.kcal} from={0} size={68} unit="kcal" /></View>
    <View style={{ gap: 14 }}><View style={{ flexDirection: 'row', height: 22, borderRadius: 11, overflow: 'hidden', gap: 3 }}>{macro.map(m => <View key={m.k} style={{ flex: m.pct, backgroundColor: MACRO[m.k].color }} />)}</View>
      <View style={{ flexDirection: 'row' }}>{macro.map(m => <View key={m.k} style={{ flex: 1, gap: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: MACRO[m.k].color }} /><T v="sub">{MACRO[m.k].name}</T></View><D size={26}>{m.g}<D size={16}>{' g'}</D></D></View>)}</View></View>
    <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8 }}>{rows.map(([a, b]) => <View key={a} style={[S.between, { minHeight: 42, gap: 12 }]}><T v="body" c={C.sub} style={{ flex: 1 }}>{a}</T><T v="strong">{`${b}kcal`}</T></View>)}
      <Pressable accessibilityRole="button" aria-expanded={open} onPress={() => setOpen(!open)} style={[S.between, { minHeight: 52 }]}><T v="strong">이렇게 계산했어요</T><View style={{ transform: [{ rotate: open ? '-90deg' : '90deg' }] }}><Icon name="next" size={18} color={C.ink} width={2.2} /></View></Pressable>
      {open && <T v="sub" style={{ paddingBottom: 12 }}>{`기초대사량은 ${n.base.toLocaleString()}kcal(Mifflin-St Jeor 공식)이고, 여기에 활동량을 더했어요. 감량 목표는 하루 최대 500kcal까지만 줄이고 기초대사량 아래로는 내려가지 않아요.${p.goal === 'lose' ? ` 하루 ${floorKcal(p.sex).toLocaleString()}kcal도 꼭 지켜요.` : ''}${g ? ' 걸리는 시간은 몸무게 1kg을 7,700kcal로 보고 어림했어요.' : ''}`}</T>}
      <T v="sub" style={{ paddingTop: 6 }}>헬스키퍼는 의료 서비스가 아니에요. 질환이 있다면 먼저 의료진과 상의하세요.</T></View>
  </>;
}
