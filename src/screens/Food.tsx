import React, { useEffect, useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { amountText } from '../lib/amount'; import { SharedList, useShared } from './Share';
import { searchFoods } from '../data/foods';
import { macroPct, parseNum, sum, ZERO } from '../lib/nutrition';
import { SLOTS, type Eaten, type Food } from '../lib/types';
import { api } from '../services/api'; import { photoUri, pickPhoto, removePhoto } from '../services/photos';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav';
import { alert, Btn, Card, confirm, Empty, Field, IconBtn, Row, s as S, Screen, Section, Seg, Stepper, T, TimePick, toast } from '../ui/kit';
import { Icon } from '../ui/Icon'; import { C, MACRO } from '../ui/theme';
const slotName = (x: string) => SLOTS.find(y => y.id === x)!.name;
export function MacroLine({ foods }: { foods: Eaten[] }) {
  const t = sum(foods), p = macroPct(t); const [more, setMore] = useState(false);
  return <View style={{ gap: 10 }}><View style={S.between}><T v="big" style={{ lineHeight: 52 }}>{Math.round(t.kcal).toLocaleString()}<T c={C.sub} style={{ letterSpacing: 0 }}> kcal</T></T><Pressable accessibilityRole="button" hitSlop={12} onPress={() => setMore(!more)}><T v="sub" c={C.ink} style={{ fontWeight: '600', textDecorationLine: 'underline' }}>{more ? '접기' : '영양소 자세히'}</T></Pressable></View>
    <View style={{ flexDirection: 'row', height: 8, overflow: 'hidden', backgroundColor: C.soft, gap: 2 }}>{(['carb', 'protein', 'fat'] as const).map((k, i) => <View key={k} style={{ flex: p[i], backgroundColor: MACRO[k].color }} />)}</View>
    <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>{(['carb', 'protein', 'fat'] as const).map(k => <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><View style={{ width: 9, height: 9, backgroundColor: MACRO[k].color }} /><T v="sub">{MACRO[k].name} <T v="sub" c={C.ink} style={{ fontWeight: '700' }}>{t[k].toFixed(1)}g</T></T></View>)}</View>
    {more && <T v="sub">{`당류 ${t.sugar.toFixed(1)}g, 나트륨 ${Math.round(t.sodium).toLocaleString()}mg`}</T>}</View>;
}
export function MealScreen() {
  const { slot, date } = useRoute<RouteProp<Stack, 'Meal'>>().params; const nav = useNav(); const st = useStore(); const m = st.meals[date]?.[slot] ?? { foods: [] }; const [time, setTime] = useState(false);
  const up = (f: Parameters<typeof st.meal>[2]) => st.meal(date, slot, f); const [h, mi] = (m.time ?? '12:00').split(':').map(Number);
  const photo = async (from: 'camera' | 'library') => { try { const r = await pickPhoto(from); if (r === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 헬스키퍼의 카메라 권한을 켜주세요.'); if (r) { removePhoto(m.photo); up(x => ({ ...x, photo: r.saved })); } } catch { toast('사진을 불러오지 못했어요'); } };
  const drop = (f: Eaten) => { up(x => ({ ...x, foods: x.foods.filter(y => y.key !== f.key) })); toast(`${f.name} 뺐어요`); };
  return (
    <Screen title={slotName(slot)} right={(m.foods.length > 0 || m.photo || m.memo) ? <IconBtn name="trash" label="식사 전체 지우기" onPress={async () => { if (await confirm({ title: `${slotName(slot)} 기록을 지울까요?`, ok: '지우기', danger: true })) { removePhoto(m.photo); up(() => ({ foods: [] })); nav.goBack(); } }} /> : undefined}
      footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="음식 추가" icon="plus" kind="soft" onPress={() => nav.navigate('AddFood', { slot, date })} style={{ flex: 1 }} /><Btn title="완료" onPress={() => nav.popToTop()} style={{ flex: 1 }} /></View>}>
      {m.photo ? <View><Image source={{ uri: photoUri(m.photo) }} accessibilityLabel={`${slotName(slot)} 사진`} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: 12 }} /><View style={{ position: 'absolute', right: 10, top: 10 }}><IconBtn name="x" label="사진 지우기" bg={C.white} onPress={() => { removePhoto(m.photo); up(x => ({ ...x, photo: undefined })); }} /></View></View>
        : <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="사진 찍기" icon="camera" kind="line" onPress={() => photo('camera')} style={{ flex: 1 }} /><Btn title="앨범" icon="image" kind="line" onPress={() => photo('library')} style={{ flex: 1 }} /></View>}
      <Card><MacroLine foods={m.foods} /></Card>
      <Section title={`먹은 음식 ${m.foods.length}`} action={m.foods.length > 1 ? '내 식사로 저장' : undefined} onAction={() => { const name = m.foods.slice(0, 2).map(f => f.name).join(', ') + (m.foods.length > 2 ? ` 외 ${m.foods.length - 2}` : ''); st.set({ saved: [{ id: uid(), name, foods: m.foods }, ...st.saved.filter(x => x.name !== name)] }); toast('내 식사에 저장했어요'); }}>
        <Card style={{ gap: 0 }}>{m.foods.length ? m.foods.map((f, i) => <View key={f.key} style={{ borderBottomWidth: i === m.foods.length - 1 ? 0 : 1, borderBottomColor: C.line, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 4 }}><Pressable accessibilityRole="button" accessibilityLabel={`${f.name} 양 바꾸기`} onPress={() => nav.navigate('Amount', { slot, date, food: f, at: f.key })} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><T v="strong">{f.name}</T><T v="sub">{Math.round(f.kcal * f.qty)}kcal</T></View><View style={{ minHeight: 44, paddingHorizontal: 13, borderRadius: 10, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', gap: 6 }}><T v="strong">{amountText(f, f.qty)}</T><Icon name="pen" size={16} color={C.ink} /></View></Pressable><IconBtn name="x" label={`${f.name} 빼기`} color={C.faint} onPress={() => drop(f)} /></View>) : <Empty text="음식을 추가하면 열량을 계산해 드려요." />}</Card>{m.foods.length > 0 && <Btn title="다른 사람과 공유하기" icon="send" kind="line" onPress={() => nav.navigate('ShareMeal', { slot, date })} />}</Section>
      <Section title="식사 시간과 메모"><Card><Pressable accessibilityRole="button" onPress={() => { if (!m.time) up(x => ({ ...x, time: '12:00' })); setTime(!time); }} style={S.between}><T v="strong">먹은 시간</T><T v="strong" c={C.ink}>{m.time ?? '입력하기'}</T></Pressable>{time && <TimePick hour={h} minute={mi} onChange={(a, b) => up(x => ({ ...x, time: `${String(a).padStart(2, '0')}:${String(b).padStart(2, '0')}` }))} />}</Card>
        <Field placeholder="메모만 적어도 기록돼요. 예) 친구랑 외식" multiline maxLength={300} value={m.memo ?? ''} onChangeText={t => up(x => ({ ...x, memo: t || undefined }))} /></Section>
    </Screen>
  );
}
export function AddFood() {
  const { slot, date } = useRoute<RouteProp<Stack, 'AddFood'>>().params; const nav = useNav(); const st = useStore(); const [tab, setTab] = useState<'find' | 'shared' | 'mine' | 'saved'>('find'); const [q, setQ] = useState(''); const [pub, setPub] = useState<Food[]>([]); const [n, setN] = useState(0);
  useEffect(() => { setPub([]); if (q.trim().length < 2) return; let on = true; const t = setTimeout(() => api.foods(q.trim()).then(f => on && setPub(f)).catch(() => {}), 400); return () => { on = false; clearTimeout(t); }; }, [q]);
  const sh = useShared(q, tab === 'shared' || (tab === 'find' && q.trim().length > 1)); const open = (f: Food) => nav.navigate('Amount', { slot, date, food: f });
  const add = (f: Food[]) => { st.addFoods(date, slot, f); setN(x => x + f.length); toast(`${f[0].name}${f.length > 1 ? ` 외 ${f.length - 1}` : ''} 추가했어요`); };
  const list = q.trim() ? [...searchFoods(q, st.myFoods), ...pub] : st.recent.length ? st.recent : searchFoods('밥').slice(0, 8);
  const item = (f: Food, i: number, a: Food[]) => <Row key={f.id + i} last={i === a.length - 1} title={f.name} sub={`${f.brand ? f.brand + ', ' : ''}${f.serving}, 탄 ${Math.round(f.carb)} 단 ${Math.round(f.protein)} 지 ${Math.round(f.fat)}`} onPress={() => open(f)} right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><T style={{ fontSize: 17, fontWeight: '700' }}>{Math.round(f.kcal)}<T v="tiny"> kcal</T></T><IconBtn name="plus" label={`${f.name} 1인분 바로 추가`} color={C.ink} bg={C.soft} onPress={() => add([f])} /></View>} />;
  return (
    <Screen title={`${slotName(slot)} 추가`} footer={n > 0 ? <Btn title={`${n}개 추가, 확인하기`} onPress={() => nav.popTo('Meal', { slot, date })} /> : undefined}>
      <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="AI로 기록" icon="spark" onPress={() => nav.navigate('Ai', { kind: 'meal', slot, date })} style={{ flex: 1 }} /><Btn title="메모만 쓰기" icon="pen" kind="line" onPress={() => nav.popTo('Meal', { slot, date })} style={{ flex: 1 }} /></View>
      <Seg items={[{ id: 'find', name: '검색' }, { id: 'shared', name: '공유' }, { id: 'mine', name: '내 음식' }, { id: 'saved', name: '내 식사' }]} value={tab} onChange={setTab} tabs />
      {tab === 'find' && <><Field placeholder="음식 이름 검색" value={q} onChangeText={setQ} returnKeyType="search" autoCorrect={false} /><Section top title={q.trim() ? '검색 결과' : st.recent.length ? '최근 먹은 음식' : '자주 찾는 음식'}><Card style={{ gap: 0 }}>{list.length ? list.map(item) : <Empty text={`'${q}' 결과가 없어요.\n내 음식으로 직접 등록해 보세요.`} />}</Card><T v="tiny">음식을 누르면 양을 정하고, +를 누르면 1인분을 바로 추가해요. 영양 정보는 참고값이에요.</T></Section>{q.trim().length > 1 && !!sh.items?.length && <Section title="다른 사람이 공유한 기록" action="모두 보기" onAction={() => setTab('shared')}><SharedList {...sh} q={q} slot={slot} date={date} limit={3} /></Section>}</>}
      {tab === 'shared' && <><Field placeholder="공유된 음식 검색. 예) 왕뚜껑" value={q} onChangeText={setQ} returnKeyType="search" autoCorrect={false} /><Section top title={q.trim() ? '검색 결과' : '많이 가져간 기록'}><SharedList {...sh} q={q} slot={slot} date={date} /></Section></>}
      {tab === 'mine' && <><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="음식 등록" kind="line" onPress={() => nav.navigate('MyFood', { slot, date, mode: 'food' })} style={{ flex: 1 }} /><Btn title="레시피 등록" kind="line" onPress={() => nav.navigate('MyFood', { slot, date, mode: 'recipe' })} style={{ flex: 1 }} /></View><Card style={{ gap: 0 }}>{st.myFoods.length ? st.myFoods.map((f, i, a) => <Row key={f.id} last={i === a.length - 1} title={f.name} sub={`${f.source === 'recipe' ? '레시피, ' : ''}${f.serving}, ${Math.round(f.kcal)}kcal`} onPress={() => open(f)} right={<IconBtn name="trash" label={`${f.name} 지우기`} color={C.faint} onPress={async () => { if (await confirm({ title: `${f.name}을(를) 지울까요?`, body: '이미 기록한 식사는 그대로 남아요.', ok: '지우기', danger: true })) st.set({ myFoods: useStore.getState().myFoods.filter(x => x.id !== f.id) }); }} />} />) : <Empty text="자주 먹는데 검색에 없는 음식을 등록해 두세요." />}</Card></>}
      {tab === 'saved' && <Card style={{ gap: 0 }}>{st.saved.length ? st.saved.map((m, i, a) => <Row key={m.id} last={i === a.length - 1} title={m.name} sub={`${m.foods.length}개, ${Math.round(sum(m.foods).kcal)}kcal`} onPress={() => add(m.foods)} right={<IconBtn name="trash" label={`${m.name} 지우기`} color={C.faint} onPress={() => st.set({ saved: st.saved.filter(x => x.id !== m.id) })} />} />) : <Empty text={'식사 화면에서 \'내 식사로 저장\'을 누르면\n다음부터 한 번에 불러올 수 있어요.'} />}</Card>}
    </Screen>
  );
}
export function MyFood() {
  const { slot, date, mode } = useRoute<RouteProp<Stack, 'MyFood'>>().params; const nav = useNav(); const st = useStore(); const [f, setF] = useState({ name: '', serving: mode === 'recipe' ? '2' : '1인분', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '' }); const [parts, setParts] = useState<Eaten[]>([]); const [q, setQ] = useState('');
  const recipe = mode === 'recipe'; const div = Math.max(1, parseNum(f.serving)); const t = sum(parts);
  const save = () => {
    const base = { id: uid(), name: f.name.trim() }; const food: Food = recipe ? { ...base, serving: `1인분 (전체의 1/${div})`, source: 'recipe', ...Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / div])) as unknown as typeof ZERO } : { ...base, serving: f.serving.trim() || '1인분', source: 'mine', kcal: parseNum(f.kcal), carb: parseNum(f.carb), protein: parseNum(f.protein), fat: parseNum(f.fat), sugar: parseNum(f.sugar), sodium: parseNum(f.sodium) };
    st.set({ myFoods: [food, ...st.myFoods] }); st.addFoods(date, slot, [food]); toast('등록하고 식사에 추가했어요'); nav.popTo('Meal', { slot, date });
  };
  const num = (k: 'kcal' | 'carb' | 'protein' | 'fat' | 'sugar' | 'sodium', l: string, u: string) => <Field style={{ flex: 1 }} label={l} unit={u} keyboardType="decimal-pad" value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} />;
  return (
    <Screen title={recipe ? '레시피 등록' : '음식 등록'} footer={<Btn title="등록하고 추가" off={!f.name.trim() || (recipe ? !parts.length : !parseNum(f.kcal))} onPress={save} />}>
      <Field label={recipe ? '요리 이름' : '음식 이름'} value={f.name} maxLength={30} onChangeText={name => setF({ ...f, name })} />
      {recipe ? <><Field label="몇 인분인가요?" unit="인분" keyboardType="number-pad" value={f.serving} onChangeText={serving => setF({ ...f, serving })} /><Section title="재료"><Field placeholder="재료 검색" value={q} onChangeText={setQ} />{!!q.trim() && <Card style={{ gap: 0 }}>{searchFoods(q, [], 6).map((x, i, a) => <Row key={x.id} last={i === a.length - 1} title={x.name} sub={x.serving} right={`${x.kcal}kcal`} onPress={() => { setParts([...parts, { ...x, key: uid(), qty: 1 }]); setQ(''); }} />)}</Card>}
        <Card style={{ gap: 0 }}>{parts.length ? parts.map(x => <View key={x.key} style={[S.between, { paddingVertical: 8, gap: 8 }]}><View style={{ flex: 1 }}><T v="strong">{x.name}</T><T v="sub">{x.serving}</T></View><Stepper label={x.name} value={`×${x.qty}`} onDown={() => setParts(parts.flatMap(y => (y.key !== x.key ? [y] : y.qty <= 0.5 ? [] : [{ ...y, qty: y.qty - 0.5 }])))} onUp={() => setParts(parts.map(y => (y.key === x.key ? { ...y, qty: y.qty + 0.5 } : y)))} /></View>) : <Empty text="재료를 검색해서 넣어주세요." />}</Card></Section>{parts.length > 0 && <Card><T v="strong">1인분 {Math.round(t.kcal / div)}kcal</T><T v="sub">탄 {Math.round(t.carb / div)}g, 단 {Math.round(t.protein / div)}g, 지 {Math.round(t.fat / div)}g</T></Card>}</>
        : <><Field label="1회 분량" value={f.serving} onChangeText={serving => setF({ ...f, serving })} />{num('kcal', '열량 (필수)', 'kcal')}<View style={{ flexDirection: 'row', gap: 10 }}>{num('carb', '탄수화물', 'g')}{num('protein', '단백질', 'g')}</View><View style={{ flexDirection: 'row', gap: 10 }}>{num('fat', '지방', 'g')}{num('sugar', '당류', 'g')}</View>{num('sodium', '나트륨', 'mg')}</>}
    </Screen>
  );
}
