import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { label, monthGrid, parse, WEEK, ymd } from '../lib/date'; import type { Diary as D } from '../lib/types';
import { useStore } from '../store'; import { useNav, type Stack } from '../nav';
import { Btn, Card, Chip, Chips, confirm, Field, IconBtn, s as S, Screen, Section, T, tap, toast } from '../ui/kit'; import { Keepy, type Mood } from '../ui/Keepy'; import { C } from '../ui/theme';
type Kind = Exclude<keyof D, 'text'>; type St = { id: string; name: string; face: Mood; color: string };
export const STICKERS: { kind: Kind; name: string; items: St[] }[] = [
  { kind: 'mood', name: '기분', items: [{ id: 'great', name: '최고', face: 'great', color: C.fire }, { id: 'good', name: '좋음', face: 'good', color: '#E0A21B' }, { id: 'soso', name: '보통', face: 'soso', color: '#6B9A86' }, { id: 'tired', name: '피곤', face: 'tired', color: C.plum }, { id: 'sad', name: '우울', face: 'sad', color: C.sky }, { id: 'angry', name: '화남', face: 'angry', color: '#C93A3A' }] },
  { kind: 'sleep', name: '수면', items: [{ id: 'good', name: '푹 잤어요', face: 'proud', color: '#4B57A8' }, { id: 'short', name: '짧았어요', face: 'tired', color: '#8790CC' }, { id: 'bad', name: '설쳤어요', face: 'sad', color: '#7A8794' }] },
  { kind: 'body', name: '몸 상태', items: [{ id: 'light', name: '가벼워요', face: 'great', color: '#3E9C7A' }, { id: 'swell', name: '부었어요', face: 'soso', color: '#D08A5B' }, { id: 'sore', name: '근육통', face: 'tired', color: '#B4583F' }, { id: 'sick', name: '아파요', face: 'sad', color: '#7A8794' }] },
  { kind: 'bowel', name: '배변', items: [{ id: 'good', name: '시원해요', face: 'proud', color: '#9A6B3F' }, { id: 'hard', name: '힘들어요', face: 'angry', color: '#7B4F2C' }, { id: 'loose', name: '묽어요', face: 'sad', color: '#BC9468' }, { id: 'none', name: '못 갔어요', face: 'soso', color: '#A3A097' }] },
  { kind: 'period', name: '생리', items: [{ id: 'heavy', name: '많음', face: 'tired', color: '#B62F4A' }, { id: 'mid', name: '보통', face: 'soso', color: '#D65A70' }, { id: 'light', name: '적음', face: 'good', color: '#E68E9C' }] },
];
const find = (k: Kind, id?: string) => STICKERS.find(s => s.kind === k)!.items.find(i => i.id === id);
export function Diary() {
  const st = useStore(); const nav = useNav(); const today = ymd(); const [ym, setYm] = useState(() => { const d = new Date(); return [d.getFullYear(), d.getMonth()] as [number, number]; }); const [kind, setKind] = useState<Kind>('mood'); const [sel, setSel] = useState(today);
  const kinds = STICKERS.filter(k => k.kind !== 'period' || st.profile?.sex === 'female'); const grid = monthGrid(...ym); const move = (n: number) => { const d = new Date(ym[0], ym[1] + n, 1); setYm([d.getFullYear(), d.getMonth()]); }; const e = st.diary[sel]; const next = new Date(ym[0], ym[1] + 1, 1) > new Date();
  return (
    <Screen>
      <View style={S.between}><T v="h1">{ym[0]}년 {ym[1] + 1}월</T><View style={{ flexDirection: 'row' }}><IconBtn name="back" label="이전 달" onPress={() => move(-1)} />{!next && <IconBtn name="next" label="다음 달" onPress={() => move(1)} />}</View></View>
      <Chips>{kinds.map(k => <Chip key={k.kind} label={k.name} on={kind === k.kind} onPress={() => setKind(k.kind)} />)}</Chips>
      <Card style={{ paddingHorizontal: 8 }}><View style={{ flexDirection: 'row' }}>{WEEK.map(w => <T key={w} v="tiny" style={{ width: `${100 / 7}%`, textAlign: 'center' }}>{w}</T>)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 6 }}>{grid.map((d, i) => { if (!d) return <View key={i} style={{ width: `${100 / 7}%` }} />; const x = find(kind, st.diary[d]?.[kind]); const fut = d > today; return <Pressable key={d} disabled={fut} accessibilityRole="button" accessibilityLabel={`${label(d)}${x ? `, ${x.name}` : ''}`} accessibilityState={{ selected: sel === d }} onPress={() => { tap(); setSel(d); }} style={{ width: `${100 / 7}%`, height: 58, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: sel === d ? C.soft : undefined, opacity: fut ? 0.35 : 1 }}>{x ? <Keepy size={36} mood={x.face} body={x.color} /> : <View style={{ height: 38, justifyContent: 'center' }}><T v="strong" c={d === today ? C.fireText : C.sub}>{parse(d).getDate()}</T></View>}{x ? <T v="tiny" style={{ fontSize: 11, lineHeight: 13 }}>{parse(d).getDate()}</T> : st.diary[d]?.text ? <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.fire }} /> : null}</Pressable>; })}</View></Card>
      <Section title={label(sel)} action={e ? '고치기' : undefined} onAction={() => nav.navigate('DiaryEdit', { date: sel })}>{e ? <Card><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>{kinds.map(k => { const x = find(k.kind, e[k.kind]); return x && <View key={k.kind} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Keepy size={30} mood={x.face} body={x.color} /><T v="sub" c={C.ink}>{k.name} {x.name}</T></View>; })}</View>{!!e.text && <T style={{ lineHeight: 27 }}>{e.text}</T>}</Card> : <Card style={{ alignItems: 'center' }}><T c={C.sub}>이날은 어떻게 보냈나요?</T><Btn title="스티커 붙이기" icon="plus" onPress={() => nav.navigate('DiaryEdit', { date: sel })} style={{ alignSelf: 'stretch' }} /></Card>}</Section>
    </Screen>
  );
}
export function DiaryEdit() {
  const { date } = useRoute<RouteProp<Stack, 'DiaryEdit'>>().params; const st = useStore(); const nav = useNav(); const [d, setD] = useState<D>(st.diary[date] ?? {}); const kinds = STICKERS.filter(k => k.kind !== 'period' || st.profile?.sex === 'female');
  return (
    <Screen title={label(date)} right={st.diary[date] ? <IconBtn name="trash" label="일기 지우기" onPress={async () => { if (await confirm({ title: '이 일기를 지울까요?', ok: '지우기', danger: true })) { st.setDiary(date, null); nav.goBack(); } }} /> : undefined} footer={<Btn title="저장" onPress={() => { st.setDiary(date, { ...d, text: d.text?.trim() || undefined }); toast('일기를 저장했어요'); nav.goBack(); }} />}>
      {kinds.map(k => <Section key={k.kind} title={k.name}><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{k.items.map(i => { const on = d[k.kind] === i.id; return <Pressable key={i.id} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={`${k.name} ${i.name}`} onPress={() => { tap(); setD({ ...d, [k.kind]: on ? undefined : i.id }); }} style={{ width: 76, alignItems: 'center', gap: 4, paddingVertical: 10, borderRadius: 16, backgroundColor: on ? C.card : undefined, borderWidth: 2, borderColor: on ? C.green : 'transparent' }}><Keepy size={46} mood={i.face} body={i.color} /><T v="tiny" c={on ? C.ink : C.sub} style={{ fontWeight: on ? '700' : '400' }}>{i.name}</T></Pressable>; })}</View></Section>)}
      <Section title="오늘의 일기"><Field multiline maxLength={2000} placeholder="남기고 싶은 이야기를 적어보세요." value={d.text ?? ''} onChangeText={text => setD({ ...d, text })} /><T v="tiny">일기는 이 기기에만 저장되고 AI에도 보내지 않아요.</T></Section>
    </Screen>
  );
}
