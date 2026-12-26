import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { AVOID, combos, dishName, need, servingText, type Combo, type Place } from '../lib/suggest';
import { dietsFor, sum } from '../lib/nutrition';
import { SLOTS, type Diet, type Food, type Slot } from '../lib/types';
import { loadMenus, type Menus } from '../services/suggest';
import { dayStat, goalOn, useStore } from '../store'; import { useNav, type Stack } from '../nav';
import { Block, Btn, Chip, Chips, Count, D, DeepCard, IconBtn, Screen, Section, Seg, Sheet, T, tap, toast } from '../ui/kit';
import { Art } from '../ui/fx';
import { Icon } from '../ui/Icon'; import { C, FONT, TONE } from '../ui/theme';
const PLACES: { id: Place; name: string }[] = [{ id: 'home', name: '집밥' }, { id: 'out', name: '외식' }, { id: 'store', name: '편의점' }];
const STYLE: Record<Diet, string> = { balanced: '균형', active: '고단백', keto: '키토', vegan: '비건' };
const n0 = (n: number) => Math.round(n).toLocaleString('ko-KR');
/** 싫어하는 음식은 저장소의 avoid에 둔다. 휴대폰 안에만 있다 */
const useAvoid = () => useStore(s => s.avoid) ?? NONE; const NONE: string[] = []; const setAvoid = (avoid: string[]) => useStore.setState({ avoid } as never);
const plain = (f: Combo['foods'][number]) => dishName(f);

export function Suggest() {
  const { slot, date } = useRoute<RouteProp<Stack, 'Suggest'>>().params; const nav = useNav(); const st = useStore(); const i = useSafeAreaInsets(); const narrow = useWindowDimensions().width < 360; const p = st.profile; const avoid = useAvoid(); const scroll = useRef<ScrollViewInstance>(null);
  const [place, setPlace] = useState<Place>('home'); const [diet, setDiet] = useState<Diet>(p?.diet ?? 'balanced'); const [turn, setTurn] = useState(0); const [at, setAt] = useState(0); const [off, setOff] = useState<number[]>([]); const [hate, setHate] = useState(false); const [menus, setMenus] = useState<Menus | null>(null); const got = useRef<Menus | null>(null);
  const name = SLOTS.find(s => s.id === slot)!.name;
  // 들어올 때의 남은 양으로 계산한다. 기록하는 순간 화면의 메뉴가 바뀌지 않게 한다
  const [n] = useState(() => need(goalOn(st, date), dayStat(st, date).intake, SLOTS.filter(s => st.meals[date]?.[s.id]?.foods.length).map(s => s.id) as Slot[], slot));
  useEffect(() => { let on = true; loadMenus(n, slot).then(m => { if (on) got.current = m; }).catch(() => {}); return () => { on = false; }; }, [n, slot]);
  const extra: Food[] = place === 'home' ? NOFOOD : (place === 'out' ? menus?.out : menus?.store) ?? NOFOOD;
  const list = useMemo(() => combos({ need: n, diet, avoid, place, slot, extra, seed: `${date}${slot}${turn}`, limit: 7 }), [n, diet, avoid, place, extra, date, slot, turn]);
  const now = list[Math.min(at, list.length - 1)] as Combo | undefined; const foods = now?.foods.filter((_, k) => !off.includes(k)) ?? []; const total = sum(foods);
  const reset = () => { setAt(0); setOff([]); }; // 서버 메뉴는 다음에 고를 때부터 섞는다. 늦게 와서 보고 있던 메뉴가 바뀌면 다른 것을 기록할 수 있다
  const go = (f: () => void) => { f(); setMenus(got.current); reset(); };
  const add = () => { st.addFoods(date, slot, foods); toast(`${name}에 ${foods.length}개 기록했어요`); nav.popTo('Meal', { slot, date }); };
  const say = n.state === 'plenty' ? `이번 ${name}에는 ${n0(n.kcal)}kcal쯤이 알맞아요.` : n.state === 'little' ? '오늘은 거의 다 먹었네요. 가볍고 든든한 메뉴로 골랐어요.' : '오늘은 넉넉히 먹었네요. 그래도 끼니는 거르지 말고 가볍게 챙기세요.';
  const hero = <Block tone="eat" style={{ paddingTop: i.top + 6, paddingBottom: 30, gap: 14 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -11, minHeight: 48 }}><IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} /><View style={{ marginRight: 11 }}><Chip icon="pen" label={`${STYLE[diet]} 식단${avoid.length ? `, ${avoid.length}개 빼기` : ''}`} onPress={() => setHate(true)} /></View></View>
    <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: -6 }}><View style={{ flex: 1, gap: 4 }}><D size={narrow ? 28 : 34} accessibilityRole="header">{`${name}으로\n이건 어때요?`}</D><T v="sub" style={{ fontWeight: '600' }}>{say}</T></View><Art name="think" size={narrow ? 92 : 120} bob /></View>
    <Seg items={slot === 'snack' ? [{ id: 'home', name: '집에서' }, ...PLACES.slice(1)] : PLACES} value={place} onChange={v => go(() => setPlace(v))} />
    {now ? <DeepCard style={{ backgroundColor: C.white, padding: narrow ? 16 : 20, gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}><Count to={Math.round(total.kcal)} size={narrow ? 42 : 52} unit="kcal" c={C.ink} /><T v="strong" c={C.sub} style={{ paddingBottom: 9 }}>단백질 <T v="strong" c={C.ink} style={{ fontWeight: '800' }}>{n0(total.protein)}g</T></T></View>
      <View>{now.foods.map((f, k) => { const no = off.includes(k); return <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 60, borderTopWidth: 1, borderTopColor: C.line, gap: 10 }}><View style={{ flex: 1, paddingVertical: 8 }}><T v="strong" c={no ? C.sub : C.ink} style={{ fontSize: 17, textDecorationLine: no ? 'line-through' : 'none' }}>{plain(f)}</T><T v="sub" c={C.sub} numberOfLines={2}>{[f.brand, servingText(f)].filter(Boolean).join('  ')}</T></View><T v="strong" c={no ? C.sub : C.ink}>{n0(f.kcal * f.qty)}</T>{now.foods.length > 1 && <View style={{ marginRight: -10 }}><IconBtn name={no ? 'plus' : 'x'} label={`${plain(f)} ${no ? '다시 넣기' : '빼기'}`} color={C.sub} onPress={() => { if (!no && foods.length < 2) return toast('하나는 남겨 주세요'); setOff(no ? off.filter(x => x !== k) : [...off, k]); }} /></View>}</View>; })}</View>
    </DeepCard> : <DeepCard style={{ backgroundColor: C.white, alignItems: 'center', gap: 8, padding: 24 }}><Art name="empty" size={110} /><D size={21} c={C.ink} style={{ textAlign: 'center' }}>{diet === 'vegan' && place === 'out' ? '외식은 확실하지 않아요' : '맞는 메뉴가 없어요'}</D><T v="sub" c={C.sub} style={{ textAlign: 'center' }}>{diet === 'vegan' && place === 'out' ? '국물과 양념에 동물성 재료가 들어갈 때가 많아서 권하지 않아요. 집밥이나 편의점에서 골라 보세요.' : '싫어하는 음식을 조금 줄이거나 다른 곳을 골라 보세요.'}</T></DeepCard>}
  </Block>;
  return (
    <Screen scrollRef={scroll} hero={hero} footer={now ? <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="다른 메뉴" kind="soft" onPress={() => go(() => setTurn(turn + 1))} style={{ flex: 1, paddingHorizontal: 10 }} /><Btn title={`${name}에 기록`} onPress={add} style={{ flex: 1.4, paddingHorizontal: 10 }} /></View> : undefined}>
      <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Plan'); }} style={({ pressed }) => ({ minHeight: 76, borderRadius: 26, paddingLeft: 14, paddingRight: 18, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.soft, opacity: pressed ? 0.7 : 1 })}><Art name="o_calendar" size={50} /><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 17 }}>일주일 식단표</T><T v="sub">일주일 치를 짜고 장보기 목록까지 만들어요</T></View><Icon name="next" size={18} color={C.faint} /></Pressable>
      {list.length > 1 && <Section title="이것도 잘 맞아요"><View style={{ marginTop: -8 }}>{list.map((c, k) => (k === at ? null : <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`${c.name}, ${n0(c.total.kcal)}kcal. 자세히 보기`} onPress={() => { tap(); setAt(k); setOff([]); scroll.current?.scrollTo({ y: 0, animated: true }); }} style={({ pressed }) => ({ minHeight: 76, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: C.line, opacity: pressed ? 0.55 : 1 })}><View style={{ flex: 1, gap: 1 }}><T v="strong" style={{ fontSize: 18, fontWeight: '700' }} numberOfLines={2}>{[c.foods[c.main], ...c.foods.filter((_, x) => x !== c.main).slice(0, 1)].map(dishName).join(', ')}</T><T v="sub" numberOfLines={2}>{[...c.foods.filter((_, x) => x !== c.main).slice(1).map(dishName), `단백질 ${n0(c.total.protein)}g`].join(', ')}</T></View><D size={21} c={C.ink}>{n0(c.total.kcal)}<T v="tiny"> kcal</T></D></Pressable>))}</View></Section>}
      <T v="tiny">메뉴는 휴대폰 안에서 골라요. 서버에는 열량 범위와 끼니만 물어봐요. 영양 정보는 참고값이고, 가게와 조리법에 따라 달라요.{p?.care ? ' 치료나 임신, 수유 중이라면 담당 의료진이 정한 식사를 먼저 따르세요.' : ''}</T>
      <Sheet open={hate} onClose={() => setHate(false)} title="내 입맛에 맞추기"><View style={{ gap: 10 }}><T v="strong">식단 방식</T><Chips wrap>{dietsFor(!!p?.care).map(x => <Chip key={x.id} label={STYLE[x.id]} on={diet === x.id} onPress={() => go(() => setDiet(x.id))} />)}</Chips></View><T v="strong" style={{ marginBottom: -6 }}>메뉴에서 뺄 음식</T><Hate list={avoid} onChange={v => go(() => setAvoid(v))} /><Btn title="다 골랐어요" onPress={() => setHate(false)} /></Sheet>
    </Screen>
  );
}
const NOFOOD: Food[] = [];
function Hate({ list, onChange }: { list: string[]; onChange: (v: string[]) => void }) {
  const [t, setT] = useState(''); const mine = list.filter(x => !AVOID.some(a => a.id === x)); const flip = (id: string) => onChange(list.includes(id) ? list.filter(x => x !== id) : [...list, id]); const put = () => { const v = t.trim(); if (v && !list.includes(v) && mine.length < 20) onChange([...list, v]); setT(''); };
  const box = (id: string, name: string) => { const on = list.includes(id); return <Pressable key={id} accessibilityRole="checkbox" aria-checked={on} onPress={() => { tap(); flip(id); }} style={{ minHeight: 48, borderRadius: 24, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: on ? C.ink : C.soft }}><T v="strong" c={on ? C.white : C.ink} style={{ fontSize: 16 }}>{name}</T>{on && <Icon name="x" size={15} color={C.white} width={2.6} />}</Pressable>; };
  return <><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{AVOID.map(a => box(a.id, a.name))}{mine.map(m => box(m, m))}</View>
    <View style={{ minHeight: 58, borderRadius: 29, paddingLeft: 20, paddingRight: 6, flexDirection: 'row', alignItems: 'center', backgroundColor: C.soft }}><TextInput accessibilityLabel="직접 적기" placeholder="직접 적기. 예) 오이" placeholderTextColor={C.faint} value={t} maxLength={12} onChangeText={setT} onSubmitEditing={put} returnKeyType="done" style={[{ flex: 1, minWidth: 0, minHeight: 50, fontFamily: FONT, fontSize: 17, color: C.ink }, { outlineStyle: 'none' } as object]} /><IconBtn name="plus" label="더하기" bg={t.trim() ? TONE.eat.bg : C.soft2} onPress={put} /></View>
    <View style={{ backgroundColor: C.fireSoft, borderRadius: 20, padding: 16 }}><T v="sub" c={C.ink}>알레르기가 있다면 이 기능만 믿지 마세요. 음식 이름으로 걸러서 숨은 재료는 놓칠 수 있어요. 꼭 성분표를 확인하세요.</T></View></>;
}
