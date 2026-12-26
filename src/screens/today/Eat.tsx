import React from 'react';
import { Image, Pressable, View } from 'react-native';
import { macroPct, sum } from '../../lib/nutrition'; import { slotAt } from '../../lib/fit'; import { SLOTS, type Slot } from '../../lib/types';
import { dayStat, goalOn, useStore } from '../../store'; import { useNav } from '../../nav'; import { photoUri } from '../../services/photos';
import { Block, Btn, Bubble, Count, D, T, tap } from '../../ui/kit'; import { Art, Gauge } from '../../ui/fx'; import { Icon, type IconName } from '../../ui/Icon'; import type { ArtName } from '../../ui/art'; import { C, MACRO, TONE } from '../../ui/theme';
import { TuneNote } from '../Tune'; import { won } from './parts'; import { keepyFor, say } from './say';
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
/** 기록하는 다른 길. 큰 버튼 아래에 나란히 둔다 */
const Quick = ({ icon, title, onPress }: { icon: IconName; title: string; onPress: () => void }) => <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flex: 1, minHeight: 52, borderRadius: 26, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: E.deep, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.975 : 1 }] })}><Icon name={icon} size={20} color={C.ink} width={2.2} /><T v="strong" numberOfLines={1}>{title}</T></Pressable>;
export function Eat({ date, today, hour, win, page }: { date: string; today: boolean; hour: number; win: number; page: number }) {
  const two = win >= 720; const wide = two ? Math.min(win, page) / 2 - 10 : Math.min(win, 620); const nav = useNav(); const st = useStore(); const d = dayStat(st, date), g = goalOn(st, date); const eaten = Math.round(d.intake.kcal), left = g.kcal - eaten, r = eaten / (g.kcal || 1); const small = wide < 360; const size = Math.min(wide - 40, 390); const pct = macroPct(d.intake); const slot = slotAt(hour); const order = ['breakfast', 'lunch', 'dinner'] as const, at = order.indexOf(slot as 'lunch'); /* 이미 적은 끼니를 또 추천하지 않는다 */ const nextSlot = at < 0 ? slot : order.slice(at).find(x => !st.meals[date]?.[x]?.foods.length) ?? 'snack';
  // 당류와 나트륨을 모르는 음식은 둘 다 0으로 저장된다. 앱에 든 음식표의 0은 진짜 0이다
  const blank = Object.values(st.meals[date] ?? {}).flatMap(m => m?.foods ?? []).filter(f => f.source !== 'basic' && !f.sugar && !f.sodium && f.kcal > 0).length;
  const top = <><T v="strong">{today ? '오늘 먹은 양' : '이날 먹은 양'}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 8 }}><Count to={eaten} size={small ? 62 : 78} from={0} style={{ lineHeight: small ? 80 : 100, marginTop: small ? -4 : -8, marginBottom: small ? -4 : -8 }} /><D size={small ? 18 : 22} c={E.sub}>{`/ ${won(g.kcal)} kcal`}</D></View>
    <T v="strong" c={E.sub}>{left >= 0 ? `${won(left)}kcal 더 먹을 수 있어요` : `목표보다 ${won(-left)}kcal 더 먹었어요`}</T>{today && <TuneNote />}
    <View style={{ alignItems: 'center', marginTop: 14 }}>
      <View style={{ zIndex: 2, marginBottom: -size * 0.055 }}><Bubble text={say(r, hour, today, st.meals[date] ?? {}, st.profile?.hard)} size={small ? 15 : 17} bg={C.ink} c={C.white} /></View>
      <Gauge v={r} size={size} fill={C.white} track={E.deep} over="#FFE39A" thick={0.125} label={`목표의 ${Math.round(r * 100)}퍼센트를 먹었어요`}><Art name={keepyFor(r)} size={size * 0.52} bob style={{ marginBottom: -size * 0.075 }} /></Gauge>
    </View>
    <View style={{ flexDirection: 'row', marginTop: size * 0.075 + 14 }}>{(['carb', 'protein', 'fat'] as const).map((k, i) => <View key={k} accessible accessibilityLabel={`${MACRO[k].name} ${won(d.intake[k])}그램, ${pct[i]}퍼센트, 목표 ${g[k]}그램`} style={{ flex: 1, flexDirection: 'row', justifyContent: i === 0 ? 'flex-start' : i === 1 ? 'center' : 'flex-end', alignItems: 'center', gap: small ? 6 : 9 }}>
      <View style={{ width: small ? 30 : 36, height: small ? 30 : 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: BADGE[k].bg }}><T c={BADGE[k].c} maxFontSizeMultiplier={1.1} style={{ fontSize: small ? 14 : 16, lineHeight: small ? 20 : 22, fontWeight: '800' }}>{MACRO[k].short}</T></View>
      <View><D size={small ? 19 : 23} style={{ lineHeight: 26 }}>{won(d.intake[k])}<D size={14}>g</D></D><T v="tiny" style={{ fontWeight: '600' }}>{`${pct[i]}%`}</T></View></View>)}</View>
    {eaten > 0 && <T v="sub" style={{ marginTop: 14 }}>{`당류 ${won(d.intake.sugar)}g, 나트륨 ${won(d.intake.sodium)}mg${blank ? ` (모르는 음식 ${blank}개는 빼고 더했어요)` : ''}`}</T>}</>;
  const act = <><Btn title="사진이나 글로 기록하기" icon="camera" onPress={() => nav.navigate('Ai', { kind: 'meal', date })} />
    <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}><Quick icon="barcode" title="바코드" onPress={() => nav.navigate('Scan', { slot, date })} />{today && <Quick icon="spark" title={small ? '맞춤 메뉴' : '나에게 맞는 메뉴'} onPress={() => nav.navigate('Suggest', { slot: nextSlot, date })} />}</View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>{SLOTS.map(s => <MealCard key={s.id} id={s.id} name={s.name} date={date} small={small} />)}</View></>;
  return <Block tone="eat" style={[{ paddingTop: 20, paddingBottom: 60, gap: 0 }, two && { maxWidth: page, flexDirection: 'row', gap: 36, alignItems: 'center', paddingTop: 30, paddingBottom: 66 }]}>{two ? <><View style={{ flex: 1 }}>{top}</View><View style={{ flex: 1 }}>{act}</View></> : <>{top}<View style={{ marginTop: 20 }}>{act}</View></>}</Block>;
}
