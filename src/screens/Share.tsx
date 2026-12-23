import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, View } from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { config } from '../config'; import { amountText } from '../lib/amount'; import { sum } from '../lib/nutrition'; import { SLOTS, type Eaten, type Slot } from '../lib/types';
import { shared, type SharedItem } from '../services/shared'; import { photoForShare, photoUri } from '../services/photos';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav'; import { MacroLine } from './Food';
import { alert, Btn, Card, confirm, Empty, Field, Row, s as S, Screen, Section, T, toast, Toggle } from '../ui/kit'; import { C } from '../ui/theme';
const err = (e: unknown) => alert('잠시 문제가 생겼어요', e instanceof Error ? e.message : undefined);
const eaten = (x: SharedItem): Eaten[] => x.foods.map(f => ({ ...f, id: uid(), key: uid(), qty: 1, source: 'shared' as const }));
export const sharedPhoto = (x: SharedItem) => x.image ?? (x.photo ? `${config.api}/v1/shared/${x.id}/photo` : null);
/** 검색어로 공유 식단을 찾는다. 차단한 사람의 기록은 뺀다. */
export function useShared(q: string, on: boolean) {
  const blocked = useStore(s => s.blocked); const [items, setItems] = useState<SharedItem[] | null>(null); const [msg, setMsg] = useState(''); const [n, setN] = useState(0);
  useFocusEffect(useCallback(() => setN(x => x + 1), []));
  useEffect(() => { if (!on) return; let live = true; const t = setTimeout(() => shared.find(q.trim()).then(r => { if (live) { setItems(r); setMsg(''); } }).catch(e => { if (live) { setItems([]); setMsg(e.message); } }), 350); return () => { live = false; clearTimeout(t); }; }, [q, on, n]);
  return { items: items?.filter(x => !blocked.includes(x.author)) ?? null, msg };
}
export function SharedList({ items, msg, q, slot, date, limit }: { items: SharedItem[] | null; msg: string; q: string; slot: Slot; date: string; limit?: number }) {
  const nav = useNav(); if (!items) return <Card><ActivityIndicator color={C.green} /></Card>; const list = limit ? items.slice(0, limit) : items;
  return <Card style={{ paddingVertical: 4 }}>{list.length ? list.map((x, i) => { const p = sharedPhoto(x); return <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>{p && <Image source={{ uri: p }} accessibilityLabel={`${x.title} 사진`} style={{ width: 52, height: 52, borderRadius: 13, backgroundColor: C.soft }} />}<View style={{ flex: 1 }}><Row last={i === list.length - 1} title={x.title} sub={`${x.sample ? '예시, ' : x.mine ? '내가 공유함, ' : ''}${x.foods.length > 1 ? `음식 ${x.foods.length}개` : x.foods[0].serving}${x.uses ? `, ${x.uses}명이 가져감` : ''}`} right={`${Math.round(sum(eaten(x)).kcal)}kcal`} onPress={() => nav.navigate('Shared', { item: x, slot, date })} /></View></View>; }) : <Empty text={msg || (q.trim() ? `'${q.trim()}'을(를) 공유한 사람이 아직 없어요.\n기록한 뒤 첫 번째로 공유해 보세요.` : '아직 공유된 식단이 없어요.')} />}</Card>;
}
const REASONS = ['영양 정보가 틀려요', '음식과 관련 없어요', '불쾌하거나 부적절해요', '광고나 개인정보가 있어요'];
export function Shared() {
  const { item: x, slot, date } = useRoute<RouteProp<Stack, 'Shared'>>().params; const nav = useNav(); const st = useStore(); const [foods] = useState(() => eaten(x)); const p = sharedPhoto(x); const slotName = SLOTS.find(y => y.id === slot)!.name;
  const [why, setWhy] = useState(false);
  const report = async (reason: string) => { try { await shared.report(x.id, reason); toast('신고했어요. 확인할게요.'); nav.goBack(); } catch (e) { err(e); } };
  const block = async () => { if (await confirm({ title: '이 사람을 차단할까요?', body: '이 사람이 공유한 식단이 모두 보이지 않아요. 내 정보에서 되돌릴 수 있어요.', ok: '차단하기', danger: true })) { st.set({ blocked: [...st.blocked, x.author] }); toast('차단했어요'); nav.goBack(); } };
  const remove = async () => { if (!(await confirm({ title: '공유를 지울까요?', body: '다른 사람에게 더 이상 보이지 않아요. 내 식사 기록은 그대로 남아요.', ok: '지우기', danger: true }))) return; try { await shared.remove(x.id); toast('공유를 지웠어요'); nav.goBack(); } catch (e) { err(e); } };
  return (
    <Screen title="공유 식단" footer={<Btn title={`내 ${slotName}에 추가`} icon="plus" onPress={() => { st.addFoods(date, slot, foods); if (!x.mine) shared.use(x.id).catch(() => {}); toast('내 식사에 추가했어요'); nav.popTo('Meal', { slot, date }); }} />}>
      {p && <Image source={{ uri: p }} accessibilityLabel={`${x.title} 사진`} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 20, backgroundColor: C.soft }} />}
      <View style={{ gap: 2 }}><T v="h1">{x.title}</T><T v="sub">{x.sample ? '미리보기용 예시 기록' : `다른 사용자가 직접 입력한 정보예요${x.uses ? `. ${x.uses}명이 가져갔어요` : ''}`}</T></View>
      <Card><MacroLine foods={foods} /></Card>
      <Section title="음식"><Card style={{ paddingVertical: 4 }}>{foods.map((f, i) => <Row key={f.key} last={i === foods.length - 1} title={f.name} sub={f.serving} right={`${Math.round(f.kcal)}kcal`} />)}</Card><T v="tiny">추가한 뒤 먹은 양을 바꿀 수 있어요. 포장지의 영양 정보와 다르면 포장지를 따라주세요.</T></Section>
      {why && <Card><T v="strong">무엇이 문제인가요?</T><T v="sub">이유를 누르면 신고돼요. 이 기록은 바로 보이지 않아요.</T><View style={{ gap: 8 }}>{REASONS.map(r => <Btn key={r} title={r} kind="soft" onPress={() => report(r)} />)}</View></Card>}
      {x.mine ? <Btn title="공유 지우기" kind="danger" onPress={remove} /> : !x.sample && <View style={{ flexDirection: 'row', gap: 8 }}><Btn title={why ? '신고 취소' : '신고'} kind="soft" onPress={() => setWhy(!why)} style={{ flex: 1 }} /><Btn title="이 사람 차단" kind="soft" onPress={block} style={{ flex: 1 }} /></View>}
    </Screen>
  );
}
export function ShareMeal() {
  const { slot, date } = useRoute<RouteProp<Stack, 'ShareMeal'>>().params; const nav = useNav(); const st = useStore(); const m = st.meals[date]?.[slot]; const all = m?.foods ?? [];
  const [off, setOff] = useState<string[]>([]); const pick = all.filter(f => !off.includes(f.key)); const [title, setTitle] = useState(all.length === 1 ? all[0].name : all.slice(0, 2).map(f => f.name).join(', ').slice(0, 40)); const [pic, setPic] = useState(true); const [busy, setBusy] = useState(false);
  const go = async () => {
    if (!st.shareOk) { if (!(await confirm({ title: '식단을 공유할까요?', ok: '동의하고 공유', body: `누구나 이 음식을 검색해 볼 수 있어요.\n\n• 공개되는 것: 이름, 음식과 영양 정보, 선택한 사진\n• 공개되지 않는 것: 내 이름, 몸무게, 먹은 날짜, 메모\n\n사진은 음식 사진이 맞는지 AI(${config.aiName})가 먼저 확인해요. 욕설, 광고, 개인정보가 담긴 내용은 공유할 수 없고 신고되면 숨겨져요. 공유는 언제든 지울 수 있어요.` }))) return; st.set({ shareOk: true }); }
    setBusy(true);
    try { // 먹은 양을 1회 분량으로 바꿔 보낸다
      const foods = pick.map(f => ({ ...f, serving: f.qty === 1 ? f.serving : amountText(f, f.qty), ...Object.fromEntries((['kcal', 'carb', 'protein', 'fat', 'sugar', 'sodium'] as const).map(k => [k, Math.round(f[k] * f.qty * 10) / 10])) }));
      const r = await shared.add(title.trim(), foods, pic && m?.photo ? await photoForShare(m.photo) : undefined); setBusy(false); if (r.note) await alert('공유했어요', r.note); else toast('공유했어요. 이제 다른 사람도 찾을 수 있어요.'); nav.goBack();
    } catch (e) { setBusy(false); err(e); }
  };
  return (
    <Screen title="식단 공유" footer={<Btn title="공유하기" icon="send" busy={busy} off={title.trim().length < 2 || !pick.length} onPress={go} />}>
      <View style={{ gap: 6 }}><Field label="검색될 이름" value={title} maxLength={40} onChangeText={setTitle} placeholder="예) 왕뚜껑" /><T v="sub">다른 사람이 검색할 상품명이나 요리 이름을 적어주세요.</T></View>
      {m?.photo && <Card><Image source={{ uri: photoUri(m.photo) }} accessibilityLabel="공유할 사진" style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 14 }} /><View style={S.between}><View style={{ flex: 1 }}><T v="strong">사진도 공유하기</T><T v="sub">얼굴이나 주소가 보이면 꺼주세요.</T></View><Toggle label="사진도 공유하기" on={pic} onPress={() => setPic(!pic)} /></View></Card>}
      <Section title="공유할 음식"><Card style={{ paddingVertical: 4 }}>{all.map((f, i) => <Row key={f.key} last={i === all.length - 1} title={f.name} sub={`${amountText(f, f.qty)}, ${Math.round(f.kcal * f.qty)}kcal`} right={<Toggle label={f.name} on={!off.includes(f.key)} onPress={() => setOff(off.includes(f.key) ? off.filter(k => k !== f.key) : [...off, f.key])} />} />)}</Card></Section>
    </Screen>
  );
}
