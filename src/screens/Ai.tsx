import { slotAt } from '../lib/fit';
import { FlagAi } from '../ui/Flag';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { config } from '../config'; import { askConsent } from '../lib/ai'; import { ymd } from '../lib/date'; import { burn } from '../data/exercises';
import { SLOTS, type Eaten, type Slot } from '../lib/types'; import { amountText, fromQty, okQty, toQty, units, type Unit } from '../lib/amount'; import { parseNum } from '../lib/nutrition'; import { api, ApiError, type AiWorkout } from '../services/api'; import { adForAi, adsOn, claim, extraLeft } from '../services/reward'; import { wakeServer } from '../services/foods'; import { photoUri, pickPhoto, removePhoto } from '../services/photos';
import { uid, useStore, weightOn } from '../store'; import { useNav, type Stack } from '../nav'; import { BrandLine, FoodHero, MacroLine } from './Food';
import { alert, Btn, Bubble, Chip, Chips, choose, confirm, D, DeepCard, Field, IconBtn, Screen, Section, Seg, Sheet, Stepper, T, tap, toast } from '../ui/kit'; import { Art, isStill } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme'; import { StatusBar } from 'expo-status-bar';
/** 오류를 알린다. 광고를 보고 횟수를 받아 바로 다시 해도 되면 true */
export async function aiError(e: unknown, nav: ReturnType<typeof useNav>): Promise<boolean> {
  if (e instanceof ApiError && e.mine && adsOn() && !useStore.getState().plus) {
    if (await claim(1)) return true; const left = await extraLeft();
    if (left > 0) {
      const c = await choose({ title: '오늘 무료 횟수를 다 썼어요', body: `짧은 광고를 끝까지 보면 AI를 1번 더 쓸 수 있어요. 오늘 ${left}번 더 받을 수 있어요.\n\nGoogle 광고가 보이고, 내 기록은 보내지 않아요.`, ok: '광고 보고 1번 받기', alt: 'Plus 보기' });
      if (c === 'alt') nav.navigate('Plus'); if (c !== true) return false;
      toast('광고를 불러오고 있어요'); const r = await adForAi(); if (r === 'done') return true;
      if (r === 'none') await alert('지금은 볼 수 있는 광고가 없어요', '잠시 후 다시 해주세요.'); else if (r === 'late') await alert('아직 횟수를 더하지 못했어요', '인터넷이 이어지면 오늘 안에 다시 더해드려요. 광고를 또 보지 않아도 돼요.'); else toast('끝까지 보면 받을 수 있어요');
      return false;
    }
  }
  if (e instanceof ApiError && e.code === 'quota' && !useStore.getState().plus) { if (await confirm({ title: '무료 횟수를 다 썼어요', body: e.message, ok: 'Plus 보기' })) nav.navigate('Plus'); return false; }
  await alert('AI를 불러오지 못했어요', e instanceof Error ? e.message : undefined); return false;
}
const nowSlot = (): Slot => slotAt(new Date().getHours());
/** by는 처음에 사진과 글 중 무엇을 보여줄지, text는 미리 채울 글 */
export type AiStart = Stack['Ai'] & { by?: 'photo' | 'text'; text?: string };
export function Ai() {
  const r = useRoute<RouteProp<Stack, 'Ai'>>().params as AiStart; const meal = r.kind === 'meal'; const nav = useNav(); const st = useStore(); const [text, setText] = useState(r.text ?? ''); const [pic, setPic] = useState<{ saved: string; base64: string } | null>(null); const [slot, setSlot] = useState<Slot>(r.slot ?? (r.date === ymd() ? nowSlot() : 'lunch')); const [busy, setBusy] = useState(false); const [foods, setFoods] = useState<Eaten[] | null>(null); const [works, setWorks] = useState<AiWorkout[] | null>(null); const [note, setNote] = useState(''); const [fix, setFix] = useState('');
  /** AI가 양을 짐작한 음식. 양을 한 번 고치거나 확인하면 빠진다 */
  const [guess, setGuess] = useState<string[]>([]); const [size, setSize] = useState<Eaten | null>(null); const sure = (k: string) => setGuess(g => g.filter(x => x !== k));
  const [by, setBy] = useState<'photo' | 'text'>(meal ? r.by ?? 'photo' : 'text'); const kg = weightOn(st, r.date); const { width, height } = useWindowDimensions();
  useEffect(() => { wakeServer(); }, []); // 사진을 고르거나 적는 동안 서버를 깨워 둔다
  const photo = async (from: 'camera' | 'library') => { try { const p = await pickPhoto(from); if (p === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 하루끼니의 카메라 권한을 켜주세요.'); if (p) { removePhoto(pic?.saved); setPic(p); } } catch { toast('사진을 불러오지 못했어요'); } };
  const go = async (again = false) => {
    if (!(await askConsent())) return; setBusy(true);
    try {
      if (meal) { const x = await api.meal({ text: [text.trim(), again && fix.trim()].filter(Boolean).join('\n') || undefined, image: pic?.base64, before: again ? foods?.map(f => `${f.brand ? f.brand + ' ' : ''}${f.name} ${f.serving}`).join(', ') : undefined }); setNote(x.note); if (!x.foods.length) { await alert('음식을 찾지 못했어요', x.note || '조금 더 자세히 적거나 다른 사진으로 해보세요.'); return; } const got = x.foods.map(({ guess: g, ...f }) => ({ g, f: { ...f, id: uid(), key: uid(), qty: 1, source: 'ai' as const } })); setFoods(got.map(y => y.f)); setGuess(got.filter(y => y.g).map(y => y.f.key)); setFix(''); }
      else { const x = await api.workout(text.trim()); if (!x.items.length) { await alert('운동을 찾지 못했어요', '운동 이름과 시간을 함께 적어보세요.'); return; } setWorks(x.items); }
    } catch (e) { setBusy(false); if (await aiError(e, nav)) return void go(again); } finally { setBusy(false); }
  };
  const save = () => {
    if (foods) { st.addFoods(r.date, slot, foods); if (pic) st.meal(r.date, slot, m => { removePhoto(m.photo); return { ...m, photo: pic.saved }; }); }
    if (works) st.set({ workouts: [...st.workouts, ...works.map(w => ({ id: uid(), date: r.date, name: w.name, minutes: w.minutes, kcal: burn(w.met, kg, w.minutes) }))] });
    toast('기록했어요'); nav.popToTop();
  };
  const tone = meal ? 'eat' : 'burn'; const add = (x: string) => setText(t => (t.trim() ? `${t.trim()}, ${x}` : x)); const slotName = SLOTS.find(x => x.id === slot)!.name;
  const bar = !meal && <StatusBar style="light" />;
  if (busy) return <Screen tone={tone} title="" big={false}>{bar}<Thinking meal={meal} photo={!!pic} /></Screen>;
  if (foods || works) {
    const kcal = foods ? foods.reduce((a, f) => a + f.kcal * f.qty, 0) : works!.reduce((a, w) => a + burn(w.met, kg, w.minutes), 0);
    return (
      <Screen footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="다시 하기" kind="soft" onPress={() => { setFoods(null); setWorks(null); setFix(''); }} style={{ flex: 1, paddingHorizontal: 10 }} /><Btn title={meal ? `${slotName}에 기록` : '기록하기'} off={!(foods?.length || works?.length)} onPress={save} style={{ flex: 1.3, paddingHorizontal: 10 }} /></View>}
        hero={<FoodHero tone={tone} from={0} photo={pic ? photoUri(pic.saved) : null} photoLabel="분석한 음식 사진" short art={meal ? `o_${slot}` : 'run'} title="이렇게 기록할까요?" kcal={kcal} note={meal ? undefined : `${works!.reduce((a, w) => a + w.minutes, 0)}분 움직였어요`}>{foods && <MacroLine foods={foods} />}</FoodHero>}>
        {bar}
        <T v="sub" style={{ fontWeight: '600' }}>{`${note ? note + '\n' : ''}AI가 추정한 값이라 실제와 다를 수 있어요. 양을 확인하고 기록해주세요.`}</T>
        {foods && <><Section top title={`찾은 음식 ${foods.length}개`}><View style={{ marginTop: -8 }}>{foods.map((f, i) => <Line key={f.key} last={i === foods.length - 1} title={f.name} brand={f.brand} sub={f.qty === 1 ? f.serving : amountText(f, f.qty)} kcal={f.kcal * f.qty} value={`×${Math.round(f.qty * 100) / 100}`} guess={guess.includes(f.key)} onPress={() => setSize(f)} onDown={() => { sure(f.key); setFoods(foods.flatMap(x => (x.key !== f.key ? [x] : x.qty <= 0.5 ? [] : [{ ...x, qty: x.qty - 0.5 }]))); }} onUp={() => { sure(f.key); setFoods(foods.map(x => (x.key === f.key ? { ...x, qty: x.qty + 0.5 } : x))); }} />)}{!foods.length && <T c={C.sub} style={{ paddingVertical: 16 }}>모두 뺐어요. 다시 하기를 눌러 주세요.</T>}</View></Section>
          <Section title="언제 먹었어요?"><Seg items={SLOTS} value={slot} onChange={setSlot} /></Section>
          <Section title="다르게 나왔나요?"><Field accessibilityLabel="다르게 나온 점" value={fix} onChangeText={setFix} maxLength={200} placeholder="예) 샐러드가 아니라 버섯 국수예요" /><Btn title="고쳐서 다시 분석" kind="soft" icon="spark" off={!fix.trim()} onPress={() => go(true)} /></Section></>}
        {size && <HowMuch key={size.key} food={size} onClose={() => setSize(null)} onDone={q => { sure(size.key); setFoods(foods!.map(x => (x.key === size.key ? { ...x, qty: q } : x))); setSize(null); }} />}
        <FlagAi kind="meal" text={`${note} / ${(foods ?? works ?? []).map(x => x.name).join(', ')}`} />
        {works && <Section top title={`찾은 운동 ${works.length}개`}><View style={{ marginTop: -8 }}>{works.map((w, i) => { const min = (n: number) => setWorks(works.map((x, k) => (k === i ? { ...x, minutes: n } : x))); return <Line key={i} last={i === works.length - 1} title={w.name} kcal={burn(w.met, kg, w.minutes)} value={`${w.minutes}분`} onX={() => setWorks(works.filter((_, k) => k !== i))} onDown={() => min(Math.max(1, w.minutes - 5))} onUp={() => min(Math.min(600, w.minutes === 1 ? 5 : w.minutes + 5))} />; })}{!works.length && <T c={C.sub} style={{ paddingVertical: 16 }}>모두 뺐어요. 다시 하기를 눌러 주세요.</T>}</View></Section>}
      </Screen>
    );
  }
  const pic1 = Math.min(250, Math.max(120, height - 490)); // 작은 휴대폰에서도 개인정보 안내가 버튼 위에 보이게 그림을 줄인다
  const photoFirst = by === 'photo' && !pic;
  return (
    <Screen tone={tone} title={meal ? `${slotName} 기록` : '운동 기록'} big={false} footer={photoFirst ? <View style={{ gap: 10 }}><Btn title="사진 찍기" icon="camera" onPress={() => photo('camera')} /><Btn title="앨범에서 고르기" icon="image" kind="tone" onPress={() => photo('library')} /></View> : <Btn title="분석하기" icon="spark" off={!text.trim() && !pic} onPress={() => go()} />}>
      {bar}
      {meal && !pic && <Seg items={[{ id: 'photo', name: '사진으로' }, { id: 'text', name: '글로' }]} value={by} onChange={setBy} />}
      {pic ? <><View><Image source={{ uri: photoUri(pic.saved) }} accessibilityLabel="분석할 음식 사진" style={{ width: '100%', aspectRatio: 1.1, maxHeight: 480, borderRadius: 32, backgroundColor: C.fireSoft }} /><View style={{ position: 'absolute', right: 12, top: 12 }}><IconBtn name="x" label="사진 지우기" bg={C.white} onPress={() => { removePhoto(pic.saved); setPic(null); }} /></View></View><Field label="덧붙일 말이 있나요? (안 적어도 돼요)" maxLength={500} value={text} onChangeText={setText} placeholder="예) 밥은 반만 먹었어요" /></>
        : photoFirst ? <View style={{ flexGrow: 1, gap: 6 }}><D size={34} accessibilityRole="header">{'먹기 전에\n한 장 찍어주세요'}</D><View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', minHeight: pic1 }}><Art name="camera" size={pic1} bob /></View></View>
        : <><View style={{ flexDirection: 'row', alignItems: 'center' }}><D size={width < 360 ? 26 : 32} accessibilityRole="header" style={{ flex: 1 }}>{meal ? '드신 걸 편하게\n적어주세요' : '어떤 운동을\n했어요?'}</D><Art name={meal ? 'eat' : 'run'} size={116} /></View>
          <Field accessibilityLabel={meal ? '먹은 음식' : '한 운동'} multiline maxLength={500} value={text} onChangeText={setText} placeholder={meal ? '예) 김치볶음밥 한 그릇, 계란프라이 하나, 콜라 반 캔' : '예) 스쿼트 60kg 5세트 8회, 러닝머신 20분'} />
          <View style={{ gap: 10 }}><T v="sub" style={{ fontWeight: '600' }}>이렇게 적으면 돼요</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{(meal ? ['김밥 한 줄', '아메리카노 한 잔', '된장찌개에 밥 반 공기', '치킨 두 조각'] : ['걷기 30분', '러닝머신 20분', '스쿼트 5세트 10회', '수영 40분']).map(x => <Chip key={x} label={x} icon="plus" onPress={() => add(x)} />)}</View></View></>}
      <View style={{ gap: 10 }}><T v="sub" style={{ fontWeight: '600' }}>{meal ? '양을 정확히 몰라도 괜찮아요. 나중에 고칠 수 있어요.' : '세트, 횟수, 시간 중 편한 대로 적으세요.'}</T>
        {config.demo && <DeepCard style={{ padding: 16 }}><T v="sub">미리보기에서는 보고 있는 분의 Claude 계정으로 분석해요. 로그인이 필요하고 내 사용량을 써요.</T></DeepCard>}
        {config.freeAi && <T v="sub" style={{ fontWeight: '600' }}>얼굴이나 주소가 보이는 사진, 개인정보는 올리지 마세요. {config.claude ? 'Anthropic의 Claude가' : 'Google Gemini가'} 분석해요.</T>}</View>
    </Screen>
  );
}
/** 기다리는 화면. 진행률은 알 수 없으니 지어내지 않고, 걸리는 시간과 다음에 할 수 있는 일을 알려준다 */
function Thinking({ meal, photo }: { meal: boolean; photo: boolean }) {
  const say = meal ? [photo ? '사진을 살펴보고 있어요' : '적어준 글을 읽고 있어요', '양이 달라도 괜찮아요. 바로 고칠 수 있어요', '조금만 기다려주세요', '아직 살펴보고 있어요. 조금만 더요'] : ['적어준 운동을 읽고 있어요', '시간이 달라도 바로 고칠 수 있어요', '조금만 기다려주세요', '아직 살펴보고 있어요. 조금만 더요'];
  const [i, setI] = useState(0); const last = say.length - 1;
  useEffect(() => { if (i >= last) return; const t = setTimeout(() => setI(i + 1), i === 0 ? 3500 : 7000); return () => clearTimeout(t); }, [i, last]);
  return <View accessibilityLiveRegion="polite" style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingBottom: 60 }}><Bubble text={say[i]} size={18} /><Art name="think" size={260} bob /><View style={{ flexDirection: 'row', gap: 8 }} aria-hidden>{say.map((_, k) => <Dot key={k} k={k} />)}</View><T v="sub" style={{ fontWeight: '600', textAlign: 'center' }}>{`${photo ? '사진에 따라 1분쯤 걸릴 수 있어요.\n' : ''}이 화면을 나가면 결과를 볼 수 없어요.`}</T></View>;
}
function Dot({ k }: { k: number }) {
  const v = useRef(new Animated.Value(0.3)).current;
  useEffect(() => { if (isStill()) return; const n = Platform.OS !== 'web'; const l = Animated.loop(Animated.sequence([Animated.delay(k * 160), Animated.timing(v, { toValue: 1, duration: 320, useNativeDriver: n }), Animated.timing(v, { toValue: 0.3, duration: 320, useNativeDriver: n }), Animated.delay((3 - k) * 160)])); l.start(); return () => l.stop(); }, [k, v]);
  return <Animated.View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: C.white, opacity: v }} />;
}
/** 찾은 결과 한 줄. 이름과 열량은 위에, 양을 바꾸는 버튼은 오른쪽에 */
function Line({ title, brand, sub, kcal, value, guess, onPress, onDown, onUp, onX, last }: { title: string; brand?: string; sub?: string; kcal: number; value: string; guess?: boolean; onPress?: () => void; onDown: () => void; onUp: () => void; onX?: () => void; last: boolean }) {
  const text = <><T v="strong" style={{ fontSize: 17 }} numberOfLines={3}>{title}</T>{!!(brand || sub) && <BrandLine brand={brand} text={sub} />}<D size={19} c={C.ink}>{guess ? '약 ' : ''}{Math.round(kcal).toLocaleString('ko-KR')}<T v="tiny"> kcal</T></D></>; const press = () => { tap(); onPress?.(); };
  return <View style={{ borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line, paddingVertical: 12, gap: 8 }}>
    <View style={{ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 6 }}>{onPress ? <Pressable accessibilityRole="button" accessibilityLabel={`${title}, ${sub}, ${Math.round(kcal)}kcal. 양 고치기`} onPress={press} style={({ pressed }) => ({ flex: 1, gap: 1, opacity: pressed ? 0.6 : 1 })}>{text}</Pressable> : <View style={{ flex: 1, gap: 1 }}>{text}</View>}<Stepper label={title} value={value} onDown={onDown} onUp={onUp} />{onX && <IconBtn name="x" label={`${title} 빼기`} color={C.faint} onPress={onX} />}</View>
    {guess && <Pressable accessibilityRole="button" accessibilityLabel={`${title} 양은 짐작이에요. 눌러서 고칠 수 있어요`} onPress={press} style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, backgroundColor: C.fireSoft, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 8, opacity: pressed ? 0.6 : 1 })}><T v="sub" c={C.fireText} style={{ flex: 1, fontWeight: '700' }}>양은 짐작이에요. 눌러서 고칠 수 있어요</T><Icon name="pen" size={16} color={C.fireText} width={2.2} /></Pressable>}</View>;
}
/** 찾은 음식의 양을 무게, 인분, 열량으로 고친다 */
function HowMuch({ food, onClose, onDone }: { food: Eaten; onClose: () => void; onDone: (q: number) => void }) {
  const us = units(food); const [u, setU] = useState<Unit>(us[0].id); const [v, setV] = useState(String(fromQty(food, food.qty, us[0].id))); const q = toQty(food, parseNum(v), u), ok = okQty(q);
  return <Sheet open onClose={onClose} title="얼마나 먹었어요?"><T v="strong" c={C.sub}>{food.name}, {food.serving}</T>
    {us.length > 1 && <Seg items={us} value={u} onChange={n => { setV(ok ? String(fromQty(food, q, n)) : ''); setU(n); }} />}
    <Field accessibilityLabel="먹은 양" keyboardType="decimal-pad" selectTextOnFocus maxLength={6} value={v} onChangeText={setV} unit={us.find(x => x.id === u)!.name} />
    <Chips>{([[1, '1인분'], [1 / 2, '1/2'], [1 / 3, '1/3'], [1.5, '1.5인분'], [2, '2인분']] as const).map(([n, name]) => <Chip key={name} label={name} on={Math.abs(q - n) < 0.01} onPress={() => setV(String(fromQty(food, n, u)))} />)}</Chips>
    {ok ? <D size={34} c={C.ink}>{Math.round(food.kcal * q).toLocaleString('ko-KR')}<D size={17} c={C.ink}> kcal</D></D> : <T v="sub" c={C.fireText} style={{ fontWeight: '600' }}>0보다 크고 50인분을 넘지 않게 적어주세요.</T>}
    <Btn title="이 양으로 할게요" off={!ok} onPress={() => onDone(q)} /></Sheet>;
}
