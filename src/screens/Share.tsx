import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, View } from 'react-native';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { config } from '../config'; import { amountText } from '../lib/amount'; import { sum } from '../lib/nutrition'; import { SLOTS, type Eaten, type Slot } from '../lib/types';
import { shared, type SharedItem } from '../services/shared'; import { wakeServer } from '../services/foods'; import { photoForShare, photoUri } from '../services/photos';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav'; import { BrandLine, AddDot, Blank, FoodHero, FoodRow, MacroLine } from './Food';
import { alert, Btn, confirm, Count, D, Field, s as S, Screen, Section, Sheet, T, tap, toast, Toggle } from '../ui/kit'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme';
const err = (e: unknown) => alert('잠시 문제가 생겼어요', e instanceof Error ? e.message : undefined);
const eaten = (x: SharedItem): Eaten[] => x.foods.map(f => ({ ...f, id: uid(), key: uid(), qty: 1, source: 'shared' as const }));
export const sharedPhoto = (x: SharedItem) => x.image ?? (x.photo ? `${config.api}/v1/shared/${x.id}/photo` : null);
/** 검색어로 공유 식단을 찾는다. 차단한 사람의 기록은 뺀다. 서버가 쉬고 있었으면 깨운 뒤 한 번 더 묻는다 */
export function useShared(q: string, on: boolean) {
  const blocked = useStore(s => s.blocked); const [items, setItems] = useState<SharedItem[] | null>(null); const [msg, setMsg] = useState(''); const [n, setN] = useState(0);
  useFocusEffect(useCallback(() => setN(x => x + 1), []));
  useEffect(() => { if (!on) return; let live = true; const t = setTimeout(() => shared.find(q.trim()).catch(async e => { if (live && await wakeServer()) return shared.find(q.trim()); throw e; }).then(r => { if (live) { setItems(r); setMsg(''); } }).catch(e => { if (live) { setItems([]); setMsg(e.message); } }), 350); return () => { live = false; clearTimeout(t); }; }, [q, on, n]);
  return { items: items?.filter(x => !blocked.includes(x.author)) ?? null, msg, retry: () => { setItems(null); setMsg(''); setN(x => x + 1); } };
}
/** 사진이 있으면 피드처럼 크게, 없으면 이름과 열량을 크게 보여준다. limit을 주면 검색 결과 사이에 끼우는 작은 줄이 된다 */
export function SharedList({ items, msg, retry, q, slot, date, limit }: { items: SharedItem[] | null; msg: string; retry?: () => void; q: string; slot: Slot; date: string; limit?: number }) {
  const nav = useNav(); const st = useStore(); const [got, setGot] = useState<Record<string, number>>({});
  if (!items) return <View style={{ paddingVertical: 48 }}><ActivityIndicator color={C.ink} accessibilityLabel="불러오는 중" /></View>;
  const list = limit ? items.slice(0, limit) : items;
  if (!list.length) return <Blank art={msg ? 'think' : 'empty'} title={msg ? '불러오지 못했어요' : q.trim() ? '아직 공유된 기록이 없어요' : '첫 식단을 기다리고 있어요'} text={msg || (q.trim() ? `'${q.trim()}' 기록을 공유한 사람이 없어요.\n기록한 뒤 첫 번째로 공유해 보세요.` : '아직 공유된 식단이 없어요.')}>{msg && retry ? <Btn title="다시 시도" onPress={retry} /> : null}</Blank>;
  const take = (x: SharedItem) => { st.addFoods(date, slot, eaten(x)); if (!x.mine && !got[x.id]) shared.use(x.id).catch(() => {}); setGot({ ...got, [x.id]: (got[x.id] ?? 0) + 1 }); };
  return <View style={{ gap: limit ? 0 : 14, marginTop: limit ? -8 : 0 }}>{list.map((x, i) => {
    const p = sharedPhoto(x); const open = () => nav.navigate('Shared', { item: x, slot, date }); const kcal = sum(eaten(x)).kcal; const dot = <AddDot n={got[x.id] ?? 0} label={x.title} onPress={() => take(x)} />;
    const info = [x.sample ? '예시' : x.mine ? '내가 공유함' : '', x.foods.length > 1 ? `음식 ${x.foods.length}개` : x.foods[0].serving, x.uses ? `${x.uses}명이 가져감` : ''].filter(Boolean).join(', ');
    const maker = x.foods.length === 1 ? x.foods[0].brand : undefined;
    if (limit) return <FoodRow key={x.id} last={i === list.length - 1} title={x.title} brand={maker} sub={info} kcal={kcal} pic={p} onPress={open} end={dot} />;
    return <View key={x.id} style={{ borderRadius: 28, backgroundColor: C.soft, overflow: 'hidden' }}>{p && <Pressable accessibilityRole="button" accessibilityLabel={`${x.title} 사진 크게 보기`} onPress={open}><Image source={{ uri: p }} style={{ width: '100%', aspectRatio: 16 / 10, backgroundColor: C.soft2 }} /></Pressable>}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 18, paddingRight: 16 }}><Pressable accessibilityRole="button" onPress={open} style={({ pressed }) => ({ flex: 1, gap: 2, opacity: pressed ? 0.6 : 1 })}><T v="strong" style={{ fontSize: 17 }} numberOfLines={2}>{x.title}</T><D size={27} c={C.ink}>{Math.round(kcal).toLocaleString('ko-KR')}<T v="sub"> kcal</T></D><BrandLine brand={maker} text={info} /></Pressable>{dot}</View></View>;
  })}</View>;
}
const REASONS = ['영양 정보가 틀려요', '음식과 관련 없어요', '불쾌하거나 부적절해요', '광고나 개인정보가 있어요'];
export function Shared() {
  const { item: x, slot, date } = useRoute<RouteProp<Stack, 'Shared'>>().params; const nav = useNav(); const st = useStore(); const [foods] = useState(() => eaten(x)); const p = sharedPhoto(x); const slotName = SLOTS.find(y => y.id === slot)!.name;
  const [why, setWhy] = useState(false);
  const report = async (reason: string) => { try { await shared.report(x.id, reason); toast('신고했어요. 확인할게요.'); nav.goBack(); } catch (e) { err(e); } };
  const block = async () => { if (await confirm({ title: '이 사람을 차단할까요?', body: '이 사람이 공유한 식단이 모두 보이지 않아요. 내 정보에서 되돌릴 수 있어요.', ok: '차단하기', danger: true })) { st.set({ blocked: [...st.blocked, x.author] }); toast('차단했어요'); nav.goBack(); } };
  const remove = async () => { if (!(await confirm({ title: '공유를 지울까요?', body: '다른 사람에게 더 이상 보이지 않아요. 내 식사 기록은 그대로 남아요.', ok: '지우기', danger: true }))) return; try { await shared.remove(x.id); toast('공유를 지웠어요'); nav.goBack(); } catch (e) { err(e); } };
  return (
    <Screen footer={<Btn title={`내 ${slotName}에 추가`} icon="plus" onPress={() => { st.addFoods(date, slot, foods); if (!x.mine) shared.use(x.id).catch(() => {}); toast('내 식사에 추가했어요'); nav.popTo('Meal', { slot, date }); }} />}
      hero={<FoodHero photo={p} photoLabel={`${x.title} 사진`} art={`o_${slot}`} title={x.title} kcal={sum(foods).kcal}><MacroLine foods={foods} /></FoodHero>}>
      <T v="body" c={C.sub}>{x.sample ? '미리보기용 예시 기록' : `다른 사용자가 직접 입력한 정보예요${x.uses ? `. ${x.uses}명이 가져갔어요` : ''}`}</T>
      <Section top title={`음식 ${foods.length}개`}><View style={{ marginTop: -8 }}>{foods.map((f, i) => <FoodRow key={f.key} last={i === foods.length - 1} title={f.name} brand={f.brand} sub={f.serving} kcal={f.kcal} />)}</View><T v="sub">추가한 뒤 먹은 양을 바꿀 수 있어요. 포장지의 영양 정보와 다르면 포장지를 따라주세요.</T></Section>
      {x.mine ? <Btn title="공유 지우기" kind="danger" onPress={remove} /> : !x.sample && <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="신고" kind="soft" onPress={() => setWhy(true)} style={{ flex: 1, paddingHorizontal: 10 }} /><Btn title="이 사람 차단" kind="soft" onPress={block} style={{ flex: 1, paddingHorizontal: 10 }} /></View>}
      <Sheet open={why} onClose={() => setWhy(false)} title="무엇이 문제인가요?"><T v="body" c={C.sub}>이유를 누르면 신고돼요. 이 기록은 바로 보이지 않아요.</T><View style={{ gap: 8 }}>{REASONS.map(r => <Btn key={r} title={r} kind="soft" onPress={() => { setWhy(false); report(r); }} style={{ justifyContent: 'flex-start' }} />)}</View><Btn title="신고 취소" onPress={() => setWhy(false)} /></Sheet>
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
    <Screen title={'어떤 이름으로\n공유할까요?'} footer={<Btn title="공유하기" icon="send" busy={busy} off={title.trim().length < 2 || !pick.length} onPress={go} />}>
      <View style={{ gap: 8 }}><Field accessibilityLabel="검색될 이름" value={title} maxLength={40} onChangeText={setTitle} placeholder="예) 왕뚜껑" /><T v="sub">다른 사람이 검색할 상품명이나 요리 이름을 적어주세요.</T></View>
      {m?.photo && <View style={{ borderRadius: 28, backgroundColor: C.soft, overflow: 'hidden' }}><Image source={{ uri: photoUri(m.photo) }} accessibilityLabel="공유할 사진" style={{ width: '100%', aspectRatio: 16 / 10, opacity: pic ? 1 : 0.25 }} /><View style={[S.between, { padding: 18, gap: 12 }]}><View style={{ flex: 1 }}><T v="strong">사진도 공유하기</T><T v="sub">얼굴이나 주소가 보이면 꺼주세요.</T></View><Toggle label="사진도 공유하기" on={pic} onPress={() => setPic(!pic)} /></View></View>}
      <Section title={`공유할 음식 ${pick.length}개`}><View style={{ marginTop: -8 }}>{all.map((f, i) => { const on = !off.includes(f.key); return <Pressable key={f.key} accessibilityRole="checkbox" accessibilityLabel={f.name} aria-checked={on} onPress={() => { tap(); setOff(on ? [...off, f.key] : off.filter(k => k !== f.key)); }}><FoodRow last={i === all.length - 1} title={f.name} brand={f.brand} sub={amountText(f, f.qty)} kcal={f.kcal * f.qty} end={<View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: on ? C.ink : C.soft2, alignItems: 'center', justifyContent: 'center' }}>{on && <Icon name="check" size={18} color={C.white} width={3} />}</View>} /></Pressable>; })}</View></Section>
      {pick.length > 0 && <View style={{ borderRadius: 28, backgroundColor: C.soft, padding: 18, gap: 10 }}><T v="strong">공유되는 열량</T><Count to={Math.round(sum(pick).kcal)} size={44} unit="kcal" /><MacroLine foods={pick} /></View>}
      <T v="sub">내 이름, 몸무게, 먹은 날짜, 메모는 공개되지 않아요.</T>
    </Screen>
  );
}
