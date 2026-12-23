import React, { useState } from 'react';
import { Dimensions, Platform, Pressable, TextInput, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { fromQty, measure, okQty, toQty, units, type Unit } from '../lib/amount'; import { parseNum } from '../lib/nutrition'; import type { Eaten, Food } from '../lib/types';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav'; import { FoodHero, MacroLine, Star } from './Food'; import { lastEaten, usualQty } from '../lib/quick';
import { Btn, Chip, Chips, Field, IconBtn, s as S, Screen, Seg, T, toast, Toggle } from '../ui/kit'; import { FlagAi } from '../ui/Flag'; import { Icon } from '../ui/Icon'; import { C, DISPLAY } from '../ui/theme';
const KEYS = [['kcal', '열량', 'kcal'], ['carb', '탄수화물', 'g'], ['protein', '단백질', 'g'], ['fat', '지방', 'g'], ['sugar', '당류', 'g'], ['sodium', '나트륨', 'mg']] as const;
const STEP: Record<Unit, number> = { g: 10, qty: 0.5, kcal: 10 };
const PART: [number, string][] = [[1 / 2, '1/2'], [1 / 3, '1/3'], [1 / 4, '1/4'], [2 / 3, '2/3']];
/** 자주 고르는 양. 무게로 적을 때도 1인분의 몇 분의 1인지 먼저 보여준다 */
function quick(f: Food, u: Unit, unit: string): { v: number; name: string }[] {
  if (u === 'qty') return [{ v: 1, name: '1인분' }, ...PART.map(([p, name]) => ({ v: Math.round(p * 100) / 100, name })), { v: 1.5, name: '1.5인분' }, { v: 2, name: '2인분' }];
  if (u === 'kcal') return [50, 100, 200, 300, 500].map(v => ({ v, name: `${v}kcal` }));
  const n = measure(f.serving)?.n ?? 100; const first = [{ v: n, name: '1인분' }, ...PART.map(([p, name]) => ({ v: Math.round(n * p * 10) / 10, name })), { v: n * 2, name: '2인분' }];
  return [...first, ...[20, 50, 100, 150, 200].filter(v => !first.some(x => x.v === v)).map(v => ({ v, name: `${v}${unit}` }))];
}
export function Amount() {
  const { slot, date, food, at } = useRoute<RouteProp<Stack, 'Amount'>>().params; const nav = useNav(); const st = useStore(); const old = at ? st.meals[date]?.[slot]?.foods.find(f => f.key === at) : undefined; const [f, setF] = useState<Food>(old ?? food);
  const [first] = useState(() => old?.qty ?? usualQty(lastEaten(st.meals), food)); const us = units(f); const [u, setU] = useState<Unit>(us[0].id); const [v, setV] = useState(String(fromQty(f, first, us[0].id))); const [edit, setEdit] = useState(false); const [keep, setKeep] = useState(false); const [draft, setDraft] = useState<Record<string, string>>({}); const [focus, setFocus] = useState(false);
  const q = toQty(f, parseNum(v), u); const ok = okQty(q); const swap = (n: Unit) => { setV(ok ? String(fromQty(f, q, n)) : ''); setU(n); }; const unit = us.find(x => x.id === u)?.name ?? '';
  const step = (d: number) => { const n = Math.round((parseNum(v) + d * STEP[u]) * 10) / 10; if (n > 0) setV(String(n)); };
  const setNut = (k: (typeof KEYS)[number][0], t: string) => { const nf = { ...f, [k]: parseNum(t) }; setDraft({ ...draft, [k]: t }); if (u === 'kcal' && k === 'kcal') { setU('qty'); setV(String(Math.round(q * 100) / 100 || 1)); } setF(nf); };
  const save = (again = false) => {
    const clean: Eaten = { ...f, brand: f.brand?.trim() || undefined, key: at ?? uid(), qty: q }; if (keep && edit) st.set({ myFoods: [{ ...f, id: uid(), source: 'mine' }, ...st.myFoods] });
    if (at) { st.meal(date, slot, m => ({ ...m, foods: m.foods.map(x => (x.key === at ? clean : x)) })); toast('양을 바꿨어요'); nav.goBack(); } else { st.addFoods(date, slot, [clean]); if (again) nav.goBack(); else { toast(`${f.name} 추가했어요`); nav.popTo('Meal', { slot, date }); } }
  };
  // 화면이 낮으면 양을 고르는 곳이 먼저 보이게 영양소 막대를 아래로 내린다
  const [low] = useState(() => Dimensions.get('window').height < 740); const line = <MacroLine foods={[{ ...f, qty: ok ? q : 0 }]} />;
  const off = !ok || !f.name.trim();
  return (
    <Screen footer={at ? <Btn title="저장" off={off} onPress={() => save()} /> : <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="담고 더 찾기" kind="soft" off={off} onPress={() => save(true)} style={{ flex: 1, paddingHorizontal: 10 }} /><Btn title="추가하기" off={off} onPress={() => save()} style={{ flex: 1, paddingHorizontal: 10 }} /></View>}
      hero={<FoodHero right={<Star food={f} onColor />} art={`o_${slot}`} title={f.name} brand={f.brand} sub={`${f.serving}에 ${Math.round(f.kcal).toLocaleString('ko-KR')}kcal`} kcal={ok ? f.kcal * q : 0}>{!low && line}</FoodHero>}>
      <T v="h2" accessibilityRole="header">얼마나 먹었어요?</T>{!at && first !== 1 && <T v="sub" style={{ marginTop: -14 }}>지난번에 담은 양을 넣어 두었어요.</T>}{!!f.credit && <T v="tiny" style={{ marginTop: -12 }}>{f.credit}</T>}
      {us.length > 1 && <Seg items={us} value={u} onChange={swap} />}
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Big name="minus" label="양 줄이기" onPress={() => step(-1)} />
          <View style={{ flex: 1, height: 76, borderRadius: 26, borderWidth: 2, borderColor: !ok ? C.fireText : focus ? C.ink : C.soft, backgroundColor: focus ? C.white : C.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 }}>
            <TextInput accessibilityLabel={u === 'kcal' ? '먹은 열량' : '먹은 양'} keyboardType="decimal-pad" inputMode="decimal" selectTextOnFocus autoComplete="off" maxLength={6} value={v} onChangeText={setV} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} style={[{ fontFamily: DISPLAY, fontSize: 36, color: C.ink, height: 70, padding: 0, textAlign: 'right', width: Math.max(1, v.length) * 22 + 8 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} /><T v="strong" c={C.sub} style={{ paddingLeft: 5, fontSize: 17 }}>{unit}</T>
          </View>
          <Big name="plus" label="양 늘리기" onPress={() => step(1)} />
        </View>
        {!ok && <T v="sub" c={C.fireText} accessibilityLiveRegion="polite" style={{ fontWeight: '600' }}>0보다 크고 50인분을 넘지 않게 적어주세요.</T>}
        <Chips>{quick(f, u, unit).map(x => <Chip key={x.name} label={x.name} on={Math.abs(parseNum(v) - x.v) < 0.01} onPress={() => setV(String(x.v))} />)}</Chips>
      </View>
      {low && line}
      <View style={{ gap: 14, borderTopWidth: 1, borderTopColor: C.line, marginTop: 4 }}><Pressable accessibilityRole="button" aria-expanded={edit} onPress={() => setEdit(!edit)} style={[S.between, { minHeight: 72, gap: 10 }]}><View style={{ flex: 1 }}><T v="strong">영양 정보 직접 고치기</T><T v="sub">포장지에 적힌 값과 다를 때 쓰세요</T></View><View style={{ transform: [{ rotate: edit ? '-90deg' : '90deg' }] }}><Icon name="next" size={20} color={C.sub} width={2.2} /></View></Pressable>
        {edit && <><Field label="회사나 가게 이름" value={f.brand ?? ''} maxLength={30} onChangeText={brand => setF({ ...f, brand })} /><Field label="1회 분량" value={f.serving} maxLength={30} onChangeText={serving => { const nf = { ...f, serving }; setF(nf); if (u === 'g') { setU('qty'); setV(String(Math.round(q * 100) / 100 || 1)); } }} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{KEYS.map(([k, l, un]) => <Field key={k} style={{ flexBasis: '46%', flexGrow: 1 }} label={l} unit={un} keyboardType="decimal-pad" value={draft[k] ?? String(Math.round(f[k] * 10) / 10)} onChangeText={t => setNut(k, t)} />)}</View><View style={[S.between, { minHeight: 48 }]}><T v="strong">내 음식에도 저장</T><Toggle label="내 음식에도 저장" on={keep} onPress={() => setKeep(!keep)} /></View></>}</View>
      {['basic', 'public'].includes(food.source) && !f.credit?.includes('Open') && <FlagAi kind="food" text={`음식 값: ${food.name} / ${food.brand ?? '-'} / ${food.serving} / ${food.kcal}kcal, 탄 ${food.carb} 단 ${food.protein} 지 ${food.fat}`} />}
    </Screen>
  );
}
const Big = ({ name, label, onPress }: { name: 'plus' | 'minus'; label: string; onPress: () => void }) => <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.fireSoft, alignItems: 'center', justifyContent: 'center' }}><IconBtn name={name} label={label} color={C.fireText} onPress={onPress} /></View>;
