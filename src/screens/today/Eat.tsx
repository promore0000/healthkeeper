import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { macroPct, sum } from '../../lib/nutrition'; import { SLOTS, type Slot } from '../../lib/types';
import { dayStat, goalOn, useStore } from '../../store'; import { useNav } from '../../nav'; import { photoUri } from '../../services/photos';
import { Block, Btn, Bubble, Count, D, T, tap } from '../../ui/kit'; import { Art, Gauge } from '../../ui/fx'; import { Icon } from '../../ui/Icon'; import type { ArtName } from '../../ui/art'; import { C, MACRO, TONE } from '../../ui/theme';
import { won } from './parts'; import { keepyFor, say } from './say';
const E = TONE.eat;
const BADGE = { carb: { bg: '#FFD75E', c: C.ink }, protein: { bg: C.white, c: C.ink }, fat: { bg: '#232A56', c: C.white } };
function MealCard({ id, name, date, small }: { id: Slot; name: string; date: string; small: boolean }) {
  const nav = useNav(); const m = useStore(s => s.meals[date]?.[id]); const k = sum(m?.foods ?? []).kcal; const what = m ? m.foods.map(f => f.name).join(', ') || m.memo || '사진 기록' : ''; const art = small ? 58 : 70;
  return <Pressable accessibilityRole="button" accessibilityLabel={m ? `${name}, ${m.foods.length ? `${won(k)}kcal, ` : ''}${what}` : `${name} 기록하기`} onPress={() => { tap(); nav.navigate(m ? 'Meal' : 'AddFood', { slot: id, date }); }} style={({ pressed }) => ({ flexGrow: 1, flexBasis: '44%', minHeight: small ? 146 : 164, borderRadius: 28, padding: small ? 14 : 18, backgroundColor: E.deep, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.975 : 1 }] })}>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>{m?.photo ? <Image source={{ uri: photoUri(m.photo) }} style={{ width: art, height: art, borderRadius: 20 }} /> : <Art name={`o_${id}` as ArtName} size={art} style={{ marginLeft: -4, marginTop: -4 }} />}
      <D size={small ? 18 : 20} style={{ marginTop: 2 }}>{name}</D></View>
    {m ? <View>{m.foods.length > 0 && <D size={small ? 25 : 31} numberOfLines={1}>{won(k)}<D size={15}> kcal</D></D>}<T v="sub" numberOfLines={1}>{what}</T></View> : <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: E.bg, alignItems: 'center', justifyContent: 'center' }}><Icon name="plus" size={24} color={C.ink} width={3} /></View>}
  </Pressable>;
}
export function Eat({ date, today, hour, wide }: { date: string; today: boolean; hour: number; wide: number }) {
  const nav = useNav(); const st = useStore(); const d = dayStat(st, date), g = goalOn(st, date); const eaten = Math.round(d.intake.kcal), left = g.kcal - eaten, r = eaten / (g.kcal || 1); const small = wide < 360; const size = Math.min(wide - 40, 390); const pct = macroPct(d.intake);
  return <Block tone="eat" style={{ paddingTop: 20, paddingBottom: 60, gap: 0 }}>
    <T v="strong">{today ? '오늘 먹은 양' : '이날 먹은 양'}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}><Count to={eaten} size={small ? 62 : 78} from={0} style={{ lineHeight: small ? 80 : 100, marginTop: small ? -4 : -8, marginBottom: small ? -4 : -8 }} /><D size={small ? 18 : 22} c={E.sub}>{`/ ${won(g.kcal)} kcal`}</D></View>
    <T v="strong" c={E.sub}>{left >= 0 ? `${won(left)}kcal 더 먹을 수 있어요` : `목표보다 ${won(-left)}kcal 더 먹었어요`}</T>
    <View style={{ alignItems: 'center', marginTop: 14 }}>
      <View style={{ zIndex: 2, marginBottom: -size * 0.055 }}><Bubble text={say(r, hour, today, st.meals[date] ?? {}, st.profile?.hard)} size={small ? 15 : 17} bg={C.ink} c={C.white} /></View>
      <Gauge v={r} size={size} fill={C.white} track={E.deep} over="#FFE39A" thick={0.125} label={`목표의 ${Math.round(r * 100)}퍼센트를 먹었어요`}><Art name={keepyFor(r)} size={size * 0.52} bob style={{ marginBottom: -size * 0.075 }} /></Gauge>
    </View>
    <View style={{ flexDirection: 'row', marginTop: size * 0.075 + 14, marginBottom: 20 }}>{(['carb', 'protein', 'fat'] as const).map((k, i) => <View key={k} accessible accessibilityLabel={`${MACRO[k].name} ${won(d.intake[k])}그램, ${pct[i]}퍼센트, 목표 ${g[k]}그램`} style={{ flex: 1, flexDirection: 'row', justifyContent: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end', alignItems: 'center', gap: small ? 6 : 9 }}>
      <View style={{ width: small ? 30 : 36, height: small ? 30 : 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: BADGE[k].bg }}><T c={BADGE[k].c} maxFontSizeMultiplier={1.1} style={{ fontSize: small ? 14 : 16, lineHeight: small ? 20 : 22, fontWeight: '800' }}>{MACRO[k].short}</T></View>
      <View><D size={small ? 19 : 23} style={{ lineHeight: 26 }}>{won(d.intake[k])}<D size={14}>g</D></D><T v="tiny" style={{ fontWeight: '600' }}>{`${pct[i]}%`}</T></View></View>)}</View>
    <Btn title="사진이나 글로 기록하기" icon="camera" onPress={() => nav.navigate('Ai', { kind: 'meal', date })} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>{SLOTS.map(s => <MealCard key={s.id} id={s.id} name={s.name} date={date} small={small} />)}</View>
  </Block>;
}
