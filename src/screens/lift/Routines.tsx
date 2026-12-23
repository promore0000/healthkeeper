import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { blank, makeItem, routineItems, routineText, STARTERS, type LiftItem } from '../../lib/lift';
import type { Routine } from '../../lib/types'; import type { ExMode } from '../../data/exercises';
import { uid, useStore, weightOn } from '../../store'; import { useNav } from '../../nav';
import { Btn, confirm, D, Field, IconBtn, Sheet, Stepper, T, tap, toast, useTone } from '../../ui/kit'; import { Icon } from '../../ui/Icon'; import { C } from '../../ui/theme'; import { Picker } from './Picker';
/** 시작용 묶음은 저장하지 않고 이 번호로 연다 */
export const starterId = (i: number) => `starter${i}`;
export function routineOf(list: Routine[], id: string): Pick<Routine, 'name' | 'items'> | undefined { return list.find(r => r.id === id) ?? STARTERS[id.startsWith('starter') ? Number(id.slice(7)) : -1]; }
const Card = ({ name, sub, note, onPress, onEdit }: { name: string; sub: string; note: string; onPress: () => void; onEdit?: () => void }) => { const t = useTone();
  return <View style={{ width: 232, borderRadius: 28, backgroundColor: t.deep }}><Pressable accessibilityRole="button" accessibilityLabel={`${name} 루틴 시작`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flex: 1, minHeight: 156, padding: 18, paddingTop: 16, justifyContent: 'space-between', gap: 10, opacity: pressed ? 0.7 : 1 })}><View style={{ gap: 4, paddingRight: onEdit ? 34 : 0 }}><D size={20} numberOfLines={2}>{name}</D><T v="sub" numberOfLines={2}>{sub}</T></View><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T v="strong" c={t.mark}>{note}</T><View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: t.mark, alignItems: 'center', justifyContent: 'center' }}><Icon name="next" size={20} color={C.ink} width={2.8} /></View></View></Pressable>
    {onEdit && <View style={{ position: 'absolute', right: 8, top: 8 }}><IconBtn name="pen" label={`${name} 고치기`} onPress={onEdit} /></View>}</View>; };
/** 루틴 카드를 옆으로 넘겨 고른다. 아직 없으면 바로 해 볼 수 있는 묶음을 보여 준다 */
export function Routines({ date }: { date: string }) {
  const nav = useNav(); const list = useStore(s => s.routines); const care = useStore(s => s.profile?.care); const [edit, setEdit] = useState<Routine | 'new' | null>(null); const go = (id: string) => nav.navigate('Lift', { date, routine: id });
  return <View style={{ gap: 12 }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><D size={21} accessibilityRole="header">{list.length ? '내 루틴' : '이렇게 시작해 보세요'}</D><Pressable accessibilityRole="button" onPress={() => { tap(); setEdit('new'); }} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icon name="plus" size={18} color={C.white} width={2.6} /><T v="strong">루틴 만들기</T></Pressable></View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
      {list.length ? list.map(r => <Card key={r.id} name={r.name} sub={routineText(r)} note={`${r.items.length}가지`} onPress={() => go(r.id)} onEdit={() => setEdit(r)} />) : STARTERS.map((r, i) => <Card key={r.name} name={r.name} sub={r.hint} note={`${r.items.length}가지`} onPress={() => go(starterId(i))} />)}</ScrollView>
    {care && <T v="sub">시작하기 전에 담당 의료진에게 괜찮은지 확인하세요.</T>}
    <Editor routine={edit} onClose={() => setEdit(null)} /></View>;
}
function Editor({ routine, onClose }: { routine: Routine | 'new' | null; onClose: () => void }) {
  const st = useStore(); const [name, setName] = useState(''); const [items, setItems] = useState<LiftItem[]>([]); const [add, setAdd] = useState(false); const [err, setErr] = useState('');
  const old = routine && routine !== 'new' ? routine : null;
  useEffect(() => { if (!routine) return; setName(old?.name ?? ''); setItems(old ? old.items.map(x => makeItem(uid(), x.name, x)) : []); setAdd(!old); setErr(''); }, [routine]);
  const put = (k: string, f: (i: LiftItem) => LiftItem) => setItems(items.map(i => (i.key === k ? f(i) : i)));
  const save = () => { if (!items.length) return setErr('운동을 하나 이상 골라 주세요'); const r: Routine = { id: old?.id ?? uid(), name: name.trim() || `${items[0].name} 루틴`, items: routineItems(items) }; const l = useStore.getState().routines; st.set({ routines: old ? l.map(x => (x.id === r.id ? r : x)) : [...l, r] }); onClose(); toast('루틴을 저장했어요'); };
  const drop = async () => { onClose(); if (old && await confirm({ title: '이 루틴을 지울까요?', body: `${old.name}\n지금까지의 운동 기록은 그대로 남아요.`, ok: '지우기', danger: true })) st.set({ routines: useStore.getState().routines.filter(x => x.id !== old.id) }); };
  if (add) return <Sheet open={!!routine} onClose={() => (items.length ? setAdd(false) : onClose())} title="어떤 운동을 넣을까요?"><PickMany items={items} setItems={setItems} />
    <Btn title={items.length ? `${items.length}가지 골랐어요` : '운동을 골라 주세요'} off={!items.length} onPress={() => setAdd(false)} /></Sheet>;
  return <Sheet open={!!routine} onClose={onClose} title={old ? '루틴 고치기' : '새 루틴'}>
    <Field label="루틴 이름" placeholder="예) 월요일 하체" value={name} maxLength={30} onChangeText={setName} />
    <View style={{ gap: 10 }}>{items.map((i, at) => { const reps = i.sets[0]?.reps ?? (i.mode === 'hold' ? 30 : 10);
      return <View key={i.key} style={{ backgroundColor: C.soft, borderRadius: 24, padding: 14, gap: 8 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><T v="strong" style={{ flex: 1, fontSize: 17 }}>{i.name}</T>{at > 0 && <Pressable accessibilityRole="button" accessibilityLabel={`${i.name} 위로`} onPress={() => { tap(); const l = [...items]; [l[at - 1], l[at]] = [l[at], l[at - 1]]; setItems(l); }} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><View style={{ transform: [{ rotate: '-90deg' }] }}><Icon name="next" size={20} color={C.sub} width={2.4} /></View></Pressable>}<IconBtn name="x" label={`${i.name} 빼기`} color={C.sub} onPress={() => setItems(items.filter(x => x.key !== i.key))} /></View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>{i.mode === 'time' ? <Stepper label="시간" value={`${i.minutes}분`} onDown={() => put(i.key, x => ({ ...x, minutes: Math.max(5, x.minutes - 5) }))} onUp={() => put(i.key, x => ({ ...x, minutes: Math.min(300, x.minutes + 5) }))} />
          : <><Stepper label="세트" value={`${i.sets.length}세트`} onDown={() => put(i.key, x => ({ ...x, sets: x.sets.slice(0, Math.max(1, x.sets.length - 1)) }))} onUp={() => put(i.key, x => ({ ...x, sets: x.sets.length < 20 ? [...x.sets, { ...x.sets[x.sets.length - 1], done: false }] : x.sets }))} />
            <Stepper label={i.mode === 'hold' ? '초' : '횟수'} value={i.mode === 'hold' ? `${reps}초` : `${reps}회`} onDown={() => put(i.key, x => ({ ...x, sets: x.sets.map(s => ({ ...s, reps: Math.max(i.mode === 'hold' ? 5 : 1, reps - (i.mode === 'hold' ? 5 : 1)) })) }))} onUp={() => put(i.key, x => ({ ...x, sets: x.sets.map(s => ({ ...s, reps: Math.min(300, reps + (i.mode === 'hold' ? 5 : 1)) })) }))} /></>}</View></View>; })}</View>
    <Btn title="운동 더하기" icon="plus" kind="soft" onPress={() => setAdd(true)} />{!!err && <T v="strong" c={C.fireText}>{err}</T>}
    <View style={{ flexDirection: 'row', gap: 8 }}>{old && <Btn title="지우기" kind="danger" onPress={drop} style={{ flex: 1 }} />}<Btn title="저장" onPress={save} style={{ flex: 2 }} /></View>
  </Sheet>;
}
/** 여러 운동을 한 번에 고른다. 다시 누르면 빠진다 */
const planned = (name: string, mode: ExMode): LiftItem => ({ ...makeItem(uid(), name), ...(mode === 'time' ? null : { sets: blank(3).map(x => ({ ...x, reps: mode === 'hold' ? 30 : 10 })) }) });
export function PickMany({ items, setItems, lock = [], make = planned }: { items: LiftItem[]; setItems: (l: LiftItem[]) => void; lock?: string[]; make?: (name: string, mode: ExMode) => LiftItem }) {
  const st = useStore(); return <Picker kg={weightOn(st, st.date)} lock={lock} picked={[...lock, ...items.map(i => i.name)]} onPick={e => setItems(items.some(i => i.name === e.name) ? items.filter(i => i.name !== e.name) : [...items, make(e.name, e.mode)])} />;
}
