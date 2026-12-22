import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { fromQty, okQty, toQty, units, type Unit } from '../lib/amount'; import { parseNum } from '../lib/nutrition'; import type { Eaten, Food } from '../lib/types';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav'; import { MacroLine } from './Food';
import { Btn, Card, Chip, Chips, Field, s as S, Screen, Seg, T, toast, Toggle } from '../ui/kit'; import { C } from '../ui/theme';
const KEYS = [['kcal', '열량', 'kcal'], ['carb', '탄수화물', 'g'], ['protein', '단백질', 'g'], ['fat', '지방', 'g'], ['sugar', '당류', 'g'], ['sodium', '나트륨', 'mg']] as const;
const QUICK: Record<Unit, number[]> = { g: [20, 50, 100, 150, 200], qty: [0.25, 0.5, 1, 1.5, 2], kcal: [20, 50, 100, 200, 300] };
export function Amount() {
  const { slot, date, food, at } = useRoute<RouteProp<Stack, 'Amount'>>().params; const nav = useNav(); const st = useStore(); const old = at ? st.meals[date]?.[slot]?.foods.find(f => f.key === at) : undefined; const [f, setF] = useState<Food>(old ?? food);
  const us = units(f); const [u, setU] = useState<Unit>(us[0].id); const [v, setV] = useState(String(fromQty(f, old?.qty ?? 1, us[0].id))); const [edit, setEdit] = useState(false); const [keep, setKeep] = useState(false); const [draft, setDraft] = useState<Record<string, string>>({});
  const q = toQty(f, parseNum(v), u); const ok = okQty(q); const swap = (n: Unit) => { setV(ok ? String(fromQty(f, q, n)) : ''); setU(n); };
  const setNut = (k: (typeof KEYS)[number][0], t: string) => { const nf = { ...f, [k]: parseNum(t) }; setDraft({ ...draft, [k]: t }); if (u === 'kcal' && k === 'kcal') { setU('qty'); setV(String(Math.round(q * 100) / 100 || 1)); } setF(nf); };
  const save = () => {
    const clean: Eaten = { ...f, key: at ?? uid(), qty: q }; if (keep && edit) st.set({ myFoods: [{ ...f, id: uid(), source: 'mine' }, ...st.myFoods] });
    if (at) { st.meal(date, slot, m => ({ ...m, foods: m.foods.map(x => (x.key === at ? clean : x)) })); toast('양을 바꿨어요'); nav.goBack(); } else { st.addFoods(date, slot, [clean]); toast(`${f.name} 추가했어요`); nav.popTo('Meal', { slot, date }); }
  };
  return (
    <Screen title="먹은 양" footer={<Btn title={at ? '저장' : '추가하기'} off={!ok || !f.name.trim()} onPress={save} />}>
      <View style={{ gap: 2 }}><T v="h1">{f.name}</T><T v="sub">기준 {f.serving}, {Math.round(f.kcal)}kcal</T></View>
      <Seg items={us} value={u} onChange={swap} />
      <View style={{ gap: 10 }}><Field label={u === 'kcal' ? '먹은 열량' : '먹은 양'} unit={us.find(x => x.id === u)?.name} keyboardType="decimal-pad" selectTextOnFocus value={v} onChangeText={setV} /><Chips>{QUICK[u].map(n => <Chip key={n} label={`${n}${u === 'qty' ? '인분' : us.find(x => x.id === u)?.name}`} on={parseNum(v) === n} onPress={() => setV(String(n))} />)}</Chips>{!ok && <T v="sub" c={C.fireText}>0보다 크고 50인분을 넘지 않게 적어주세요.</T>}</View>
      <Card><MacroLine foods={[{ ...f, key: 'x', qty: ok ? q : 0 }]} /></Card>
      <Card><Pressable accessibilityRole="button" accessibilityState={{ expanded: edit }} onPress={() => setEdit(!edit)} style={S.between}><View style={{ flex: 1 }}><T v="strong">영양 정보 직접 고치기</T><T v="sub">포장지에 적힌 값과 다를 때 쓰세요</T></View><T v="strong" c={C.green}>{edit ? '접기' : '고치기'}</T></Pressable>
        {edit && <><Field label="1회 분량" value={f.serving} maxLength={30} onChangeText={serving => { const nf = { ...f, serving }; setF(nf); if (u === 'g') { setU('qty'); setV(String(Math.round(q * 100) / 100 || 1)); } }} /><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{KEYS.map(([k, l, un]) => <Field key={k} style={{ flexBasis: '46%', flexGrow: 1 }} label={l} unit={un} keyboardType="decimal-pad" value={draft[k] ?? String(Math.round(f[k] * 10) / 10)} onChangeText={t => setNut(k, t)} />)}</View><View style={S.between}><T v="strong">내 음식에도 저장</T><Toggle label="내 음식에도 저장" on={keep} onPress={() => setKeep(!keep)} /></View></>}</Card>
    </Screen>
  );
}
