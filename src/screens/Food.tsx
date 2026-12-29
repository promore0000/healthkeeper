import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRoute, type RouteProp } from '@react-navigation/native'; import Svg, { Path } from 'react-native-svg';
import { amountText } from '../lib/amount'; import { SharedList, useShared } from './Share'; import type { AiStart } from './Ai';
import { searchFoods } from '../data/foods';
import { macroPct, parseNum, sum, ZERO } from '../lib/nutrition';
import { SLOTS, type Eaten, type Food, type Nutri, type Slot } from '../lib/types';
import { dayWord, FILTERS, filterFoods, foodKey, frequent, isFav, lastEaten, namesOf, pastMeals, putBack, recents, sameRow, toggleFav, usualQty, type Filter, type Past } from '../lib/quick'; import { addDays, ymd } from '../lib/date';
import { usePublic, wakeServer, type Search } from '../services/foods'; import { photoUri, pickPhoto, removePhoto } from '../services/photos';
import { GOV } from '../services/barcode'; import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav';
import { alert, Block, Btn, Chip, Chips, confirm, Count, D, Field, IconBtn, s as S, Screen, Section, Seg, Sheet, Stepper, T, tap, TimePick, toast, useTone } from '../ui/kit';
import { Art, isStill, useTween } from '../ui/fx'; import type { ArtName } from '../ui/art';
import { Icon } from '../ui/Icon'; import { C, FONT, MACRO, TONE, type ToneName } from '../ui/theme';
const slotName = (x: string) => SLOTS.find(y => y.id === x)!.name;
const comma = (n: number) => Math.round(n).toLocaleString('ko-KR');
const gram = (n: number) => (n > 0 && n < 10 ? String(Math.round(n * 10) / 10) : comma(n));
const NUT = ['carb', 'protein', 'fat'] as const; const NUT_ON = { carb: C.ink, protein: C.ink, fat: C.white };

/** 탄단지를 한눈에 보는 두꺼운 막대. 색 면 위에서는 흰 판에 얹어 단백질의 주황이 바탕에 묻히지 않게 한다 */
export function MacroLine({ foods }: { foods: (Nutri & { qty: number })[] }) {
  const t = sum(foods), p = macroPct(t), on = useTone() !== TONE.plain, tight = useWindowDimensions().width < 360; const none = p[0] + p[1] + p[2] === 0;
  const w = [useTween(p[0], 500), useTween(p[1], 500), useTween(p[2], 500)];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${NUT.map((k, i) => `${MACRO[k].name} ${gram(t[k])}그램, ${p[i]}퍼센트`).join(', ')}, 당류 ${gram(t.sugar)}그램, 나트륨 ${comma(t.sodium)}밀리그램`} style={[{ gap: 14 }, on && { backgroundColor: C.white, borderRadius: 26, padding: 16 }]}>
      <View style={{ flexDirection: 'row', height: 34, gap: 3, borderRadius: 17, overflow: 'hidden', backgroundColor: none ? C.soft2 : undefined }}>
        {!none && NUT.map((k, i) => w[i] > 0.5 && <View key={k} style={{ flex: w[i], backgroundColor: MACRO[k].color, borderRadius: 5, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>{p[i] >= 12 && <T v="strong" c={NUT_ON[k]} style={{ fontSize: 14, fontWeight: '700' }} numberOfLines={1}>{Math.round(w[i])}%</T>}</View>)}
      </View>
      <View style={{ flexDirection: 'row' }}>{NUT.map(k => <View key={k} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: tight ? 5 : 7 }}><View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: MACRO[k].color, alignItems: 'center', justifyContent: 'center' }}><T c={NUT_ON[k]} maxFontSizeMultiplier={1.1} style={{ fontSize: 14, lineHeight: 20, fontWeight: '800' }}>{MACRO[k].short}</T></View><D size={tight ? 17 : 19} c={C.ink} numberOfLines={1}>{gram(t[k])}<T v="sub" c={C.sub} style={{ fontWeight: '600' }}>g</T></D></View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 18 }}>{[['당류', `${gram(t.sugar)}g`], ['나트륨', `${comma(t.sodium)}mg`]].map(([n, v]) => <T key={n} v="sub" c={C.sub}>{n} <T v="sub" c={C.ink} style={{ fontWeight: '700' }}>{v}</T></T>)}</View>
    </View>
  );
}

/** 화면 맨 위까지 닿는 색 면. 사진이 있으면 사진을 끝까지 채우고 색 면이 아래에서 겹친다 */
export function FoodHero({ tone = 'eat', photo, photoLabel, short, art, title, brand, sub, kcal, note, right, from, children }: { tone?: ToneName; photo?: string | null; photoLabel?: string; short?: boolean; art: ArtName; title: string; brand?: string; sub?: string; kcal?: number; note?: string; right?: React.ReactNode; from?: number; children?: React.ReactNode }) {
  const i = useSafeAreaInsets(); const { width } = useWindowDimensions(); const nav = useNav(); const narrow = width < 360;
  const bar = <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48 }}><IconBtn name="back" label="뒤로" bg={photo ? C.white : undefined} onPress={() => nav.goBack()} /><View style={{ flexDirection: 'row', gap: 8 }}>{right}</View></View>;
  const size = (kcal ?? 0) >= 1000 ? (narrow ? 46 : 60) : narrow ? 58 : 74;
  return (
    <View>
      {!!photo && <View><Image source={{ uri: photo }} accessibilityLabel={photoLabel} style={{ width: '100%', height: short ? Math.min(300, width * 0.62) : Math.min(380, width * 0.78), backgroundColor: C.soft2 }} /><View style={{ position: 'absolute', left: 0, right: 0, top: i.top + 6 }}><View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 12 }}>{bar}</View></View></View>}
      <Block tone={tone} round={!!photo} style={{ paddingTop: photo ? 26 : i.top + 6, paddingBottom: 52, gap: 18 }}>
        {!photo && <View style={{ marginHorizontal: -11, marginBottom: -14 }}>{bar}</View>}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}><D size={kcal === undefined ? (narrow ? 28 : 34) : 24} accessibilityRole="header" numberOfLines={3}>{title}</D>{!!brand && <T v="strong" style={{ fontSize: 16, fontWeight: '700' }}>{brand}</T>}{!!sub && <T v="sub" style={{ fontWeight: '600' }}>{sub}</T>}{kcal !== undefined && <Count to={Math.round(kcal)} from={from} size={size} unit="kcal" />}{!!note && <T v="sub">{note}</T>}</View>
          {!photo && <Art name={art} size={narrow ? 96 : 136} bob />}
        </View>{children}
      </Block>
      <View style={{ height: 28, marginTop: -28, marginBottom: -12, backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28 }} />
    </View>
  );
}
/** 바코드 그림. 3D 그림이 없어 흰 딱지에 막대로 그린다 */
const Code = ({ size }: { size: number }) => <View style={{ width: size, height: size * 0.76, marginVertical: size * 0.12, borderRadius: 10, backgroundColor: C.white, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: size * 0.045, transform: [{ rotate: '-6deg' }] }}>{[3, 1, 2, 1, 3, 1, 2].map((w, i) => <View key={i} style={{ width: w * size * 0.034, height: size * 0.46, backgroundColor: C.ink }} />)}</View>;
/** 기록하는 방법 네 가지를 한 줄에 */
function Ways({ slot, date }: Stack['AddFood']) {
  const nav = useNav(); const { width } = useWindowDimensions(); const pic = width < 360 ? 46 : 56; const ai = (by: 'photo' | 'text') => { const p: AiStart = { kind: 'meal', slot, date, by }; nav.navigate('Ai', p); };
  const all: [string, string, string, React.ReactNode, () => void][] = [['사진', '찍으면 AI가 계산해요', C.fire, <Art name="o_cam" size={pic} />, () => ai('photo')], ['글', '적으면 AI가 계산해요', '#FFDCCB', <Art name="o_pencil" size={pic} />, () => ai('text')], ['바코드', '포장을 비추면 찾아요', '#FFDCCB', <Code size={pic} />, () => nav.navigate('Scan', { slot, date })], ['메뉴 추천', '남은 열량에 맞는 메뉴를 골라 드려요', '#FFDCCB', <Art name="o_salad" size={pic} />, () => nav.navigate('Suggest', { slot, date })]];
  return <View style={{ flexDirection: 'row', gap: 8 }}>{all.map(([name, hint, bg, art, go]) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={name === '메뉴 추천' ? `${name}. ${hint}` : `${name}으로 기록하기. ${hint}`.replace('바코드으로', '바코드로').replace('글으로', '글로')} onPress={() => { tap(); go(); }} style={({ pressed }) => ({ flex: 1, height: pic + 52, borderRadius: 24, alignItems: 'center', justifyContent: 'center', gap: 2, backgroundColor: bg, transform: [{ scale: pressed ? 0.96 : 1 }] })}>{art}<D size={width < 360 ? 13 : 16} c={C.ink} numberOfLines={1}>{name}</D></Pressable>)}</View>;
}
/** 즐겨찾기 별. 넣으면 노랗게 찬다 */
export function Star({ food, onColor, onOff }: { food: Food; onColor?: boolean; onOff?: () => void }) {
  const on = useStore(s => isFav(s.favs, food)); const flip = () => { tap(); const s = useStore.getState(); s.set({ favs: toggleFav(s.favs, food) }); if (on && onOff) onOff(); else toast(on ? '즐겨찾기에서 뺐어요' : '즐겨찾기에 넣었어요'); };
  return <Pressable accessibilityRole="button" accessibilityLabel={`${food.name} 즐겨찾기`} aria-pressed={on} onPress={flip} style={({ pressed }) => ({ width: 44, height: 48, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><Svg width={27} height={27} viewBox="0 0 24 24"><Path d="M12 3.6l2.600 5.300 5.800.8-4.200 4.100 1 5.800-5.200-2.700-5.200 2.700 1-5.800L3.600 9.700l5.800-.8z" fill={on ? C.yellow : 'none'} stroke={onColor ? C.ink : on ? '#9A6A00' : C.faint} strokeWidth={onColor ? 2 : 1.7} strokeLinejoin="round" /></Svg></Pressable>;
}
/** 방금 한 일을 되돌리는 줄. 아래 버튼 위에 6초 동안 붙어 있다 */
export function useUndo() {
  const [x, set] = useState<{ text: string; back: () => void; at: number } | null>(null);
  useEffect(() => { if (!x) return; const t = setTimeout(() => set(null), 6000); return () => clearTimeout(t); }, [x]);
  const bar = x && <View accessibilityLiveRegion="polite" style={{ minHeight: 54, borderRadius: 27, backgroundColor: C.iron2, paddingLeft: 20, paddingRight: 5, flexDirection: 'row', alignItems: 'center', gap: 8 }}><T v="strong" c={C.white} style={{ flex: 1, fontSize: 15 }} numberOfLines={1}>{x.text}</T><Pressable accessibilityRole="button" onPress={() => { tap(); x.back(); set(null); }} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 16, borderRadius: 22, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><T v="strong" c={C.yellow} style={{ fontSize: 15, fontWeight: '700' }}>되돌리기</T></Pressable></View>;
  return { bar, show: (text: string, back: () => void) => set({ text, back, at: Date.now() }) };
}
/** 음식을 담고, 되돌릴 수 있게 방금 담은 것만 빼는 함수를 돌려준다 */
const put = (date: string, slot: Slot, foods: Food[]) => {
  const now = () => useStore.getState().meals[date]?.[slot]?.foods ?? []; const old = new Set(now().map(f => f.key)); useStore.getState().addFoods(date, slot, foods); const mine = new Set(now().map(f => f.key).filter(k => !old.has(k)));
  return () => useStore.getState().meal(date, slot, m => { const rest = m.foods.filter(f => !mine.has(f.key)); return { ...m, foods: rest }; });
};
/** 지난번에 먹은 양까지 붙인 음식 */
/** 화면에 들어올 때의 기록으로 정한다. 담을 때마다 다시 세면 방금 담은 양이 '지난번 양'이 되어 다른 줄의 숫자가 바뀐다 */
function useUsual() { const [last] = useState(() => lastEaten(useStore.getState().meals)); return { last, usual: (f: Food) => usualQty(last, f) }; }
/** 지난 끼니를 통째로 담는 줄 */
function PastRow({ past, n, onPress, strong }: { past: Past; n: number; onPress: () => void; strong?: boolean }) {
  const name = `${dayWord(past.date)} ${slotName(past.slot)}`; const k = sum(past.foods).kcal;
  return <Pressable accessibilityRole="button" accessibilityLabel={`${name} 그대로 담기. ${namesOf(past.foods, 9)}, ${Math.round(k)}kcal${n ? '. 담음' : ''}`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minHeight: 84, borderRadius: 26, backgroundColor: strong ? C.fireSoft : C.soft, paddingLeft: 20, paddingRight: 16, paddingVertical: 13, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ scale: pressed ? 0.985 : 1 }] })}><View style={{ flex: 1, gap: 1 }}><D size={19} c={C.ink}>{name} 그대로</D><T v="sub" c={C.sub} numberOfLines={1}>{namesOf(past.foods)}</T><T v="strong" c={C.ink}>{comma(k)}kcal</T></View><View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.ink }}><Icon name={n ? 'check' : 'plus'} size={24} color={C.white} width={2.8} /></View></Pressable>;
}
/** 최근 7일에서 끼니를 골라 가져온다. 어제 저녁을 오늘 점심으로 가져올 수도 있다 */
function PastSheet({ open, onClose, slot, date, onPick }: { open: boolean; onClose: () => void; slot: Slot; date: string; onPick: (p: Past) => void }) {
  const meals = useStore(s => s.meals); const [from, setFrom] = useState(slot); const list = pastMeals(meals, from, date);
  return <Sheet open={open} onClose={onClose} title="언제 먹은 걸 가져올까요?"><Seg items={SLOTS} value={from} onChange={setFrom} /><View style={{ gap: 8 }}>{list.map(p => <PastRow key={p.date} past={p} n={0} onPress={() => onPick(p)} />)}</View>{!list.length && <Blank art="empty" title={`지난 7일 ${slotName(from)} 기록이 없어요`} text="위에서 다른 끼니를 골라 보세요." />}<T v="tiny">음식과 양만 가져와요. 사진과 메모는 그대로 두어요.</T></Sheet>;
}
/** 이 끼니의 음식을 다른 날이나 끼니로 복사한다 */
function CopySheet({ open, onClose, slot, date, foods, onDone }: { open: boolean; onClose: () => void; slot: Slot; date: string; foods: Eaten[]; onDone: (d: string, s: Slot) => void }) {
  const today = ymd(); const days = Array.from({ length: 8 }, (_, i) => addDays(today, -i)); const [d, setD] = useState(days.includes(date) ? date : today); const [to, setTo] = useState<Slot>(SLOTS.find(x => x.id !== slot)!.id); const have = useStore(s => s.meals[d]?.[to]?.foods.length ?? 0); const same = d === date && to === slot;
  return <Sheet open={open} onClose={onClose} title="어디로 복사할까요?"><Chips>{days.map(x => <Chip key={x} label={dayWord(x, today)} on={d === x} onPress={() => setD(x)} />)}</Chips><Seg items={SLOTS} value={to} onChange={setTo} /><T v="sub">{same ? '지금 보고 있는 끼니예요. 다른 날이나 끼니를 골라 주세요.' : have ? `이미 음식 ${have}개가 있어요. 그 뒤에 이어서 담아요.` : `음식 ${foods.length}개, ${comma(sum(foods).kcal)}kcal을 담아요.`}</T><Btn title={same ? '다른 끼니를 골라 주세요' : `${dayWord(d, today)} ${slotName(to)}에 복사`} off={same} onPress={() => onDone(d, to)} /></Sheet>;
}
/** 서버가 깨어나는 동안과 연결이 안 될 때 알려준다 */
function Waiting({ s, bare }: { s: Search; bare?: boolean }) {
  if (s.state === 'slow' || (bare && s.state === 'wait')) return <View accessibilityLiveRegion="polite" style={{ borderRadius: 24, backgroundColor: s.state === 'slow' ? C.soft : undefined, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: s.state === 'slow' ? undefined : 'center', gap: 14, marginTop: s.state === 'slow' ? 0 : 40 }}><ActivityIndicator color={C.ink} accessibilityLabel="찾는 중" />{s.state === 'slow' && <View style={{ flex: 1, gap: 2 }}><T v="strong">음식 자료를 불러오고 있어요</T><T v="sub">처음 찾을 때는 1분쯤 걸릴 수 있어요.</T></View>}</View>;
  if (s.state === 'saved') return <View accessibilityLiveRegion="polite" style={{ borderRadius: 24, backgroundColor: C.soft, paddingLeft: 18, paddingRight: 8, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ flex: 1 }}><T v="strong">전에 찾은 결과예요</T><T v="sub">지금은 새로 찾을 수 없어요.</T></View><Pressable accessibilityRole="button" onPress={() => { tap(); s.retry(); }} style={({ pressed }) => ({ minHeight: 48, borderRadius: 24, paddingHorizontal: 18, justifyContent: 'center', backgroundColor: C.white, opacity: pressed ? 0.6 : 1 })}><T v="strong" style={{ fontSize: 15 }}>다시 시도</T></Pressable></View>;
  if (s.state !== 'fail') return null;
  return <View accessibilityLiveRegion="polite" style={{ borderRadius: 24, backgroundColor: C.soft, padding: 18, gap: 12 }}><View style={{ gap: 2 }}><T v="strong">음식 자료를 불러오지 못했어요</T><T v="sub">{s.why === 'offline' ? '인터넷 연결을 확인해주세요.' : '잠시 뒤에 다시 해주세요.'}</T></View><Btn title="다시 시도" onPress={s.retry} /></View>;
}
/** 한 번 누르면 바로 담기는 동그란 버튼. 담으면 체크와 담은 횟수로 바뀐다 */
export function AddDot({ n, label, onPress }: { n: number; label: string; onPress: () => void }) {
  const k = useRef(new Animated.Value(1)).current; const old = useRef(n);
  useEffect(() => { if (n > old.current && !isStill()) { k.setValue(0.7); Animated.spring(k, { toValue: 1, friction: 4, tension: 160, useNativeDriver: Platform.OS !== 'web' }).start(); } old.current = n; }, [n, k]);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label} 바로 추가${n ? `, ${n}번 담음` : ''}`} hitSlop={6} onPress={() => { tap(); onPress(); }}><Animated.View style={{ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: n ? C.ink : C.fireSoft, transform: [{ scale: k }] }}><Icon name={n ? 'check' : 'plus'} size={24} color={n ? C.white : C.fireText} width={2.8} />{n > 0 && <View style={{ position: 'absolute', right: -5, top: -5, minWidth: 23, height: 23, borderRadius: 12, paddingHorizontal: 5, borderWidth: 2, borderColor: C.white, backgroundColor: C.fireText, alignItems: 'center', justifyContent: 'center' }}><T v="strong" c={C.white} maxFontSizeMultiplier={1} style={{ fontSize: 12, lineHeight: 16, fontWeight: '700' }}>{n}</T></View>}</Animated.View></Pressable>;
}
/** 이름과 분량은 왼쪽, 열량은 크게, 끝에는 바로 담기 버튼 */
/** 회사 이름은 진하게, 양은 흐리게. 회사가 없으면 양만 보인다 */
export const BrandLine = ({ brand, text, lines = 2 }: { brand?: string; text?: string; lines?: number }) => <T v="sub" numberOfLines={lines}>{!!brand && <T v="sub" c={C.ink} style={{ fontWeight: '700' }}>{brand}</T>}{brand && text ? '  ' : ''}{text}</T>;
export function FoodRow({ title, brand, sub, kcal, onPress, end, last, pic, under }: { under?: boolean; title: string; brand?: string; sub: string; kcal: number; onPress?: () => void; end?: React.ReactNode; last?: boolean; pic?: string | null }) {
  const num = <D size={under ? 18 : 21} c={C.ink}>{comma(kcal)}<T v="tiny"> kcal</T></D>;
  const inner = <>{!!pic && <Image source={{ uri: pic }} accessibilityIgnoresInvertColors style={{ width: 54, height: 54, borderRadius: 16, backgroundColor: C.soft }} />}<View style={{ flex: 1, gap: 1 }}><T v="strong" style={{ fontSize: 17 }} numberOfLines={3}>{title}</T>{under ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 9 }}>{num}<BrandLine brand={brand} text={sub} /></View> : <BrandLine brand={brand} text={sub} />}</View>{!under && num}</>;
  const st = { flex: 1, minHeight: 72, paddingVertical: 10, flexDirection: 'row' as const, alignItems: 'center' as const, gap: 10 };
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: last ? 0 : 1, borderBottomColor: C.line }}>{onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.55 }]}>{inner}</Pressable> : <View style={st}>{inner}</View>}{end}</View>;
}
/** 비어 있을 때: 그림 하나, 말 한마디, 다음에 할 일 */
export function Blank({ art, title, text, children }: { art: ArtName; title: string; text?: string; children?: React.ReactNode }) {
  return <View style={{ alignItems: 'center', paddingVertical: 16, gap: 6 }}><Art name={art} size={148} bob /><D size={22} c={C.ink} style={{ textAlign: 'center', marginTop: 6 }}>{title}</D>{!!text && <T v="body" c={C.sub} style={{ textAlign: 'center' }}>{text}</T>}{children && <View style={{ alignSelf: 'stretch', gap: 8, marginTop: 14 }}>{children}</View>}</View>;
}

const sameFoods = (a: Eaten[], b: Eaten[]) => a.length === b.length && a.every(f => b.some(x => foodKey(x) === foodKey(f) && x.qty === f.qty));
export function MealScreen() {
  const { slot, date } = useRoute<RouteProp<Stack, 'Meal'>>().params; const nav = useNav(); const st = useStore(); const m = st.meals[date]?.[slot] ?? { foods: [] }; const [time, setTime] = useState(false); const name = slotName(slot);
  const up = (f: Parameters<typeof st.meal>[2]) => st.meal(date, slot, f); const [h, mi] = (m.time ?? '12:00').split(':').map(Number); const t = sum(m.foods); const any = m.foods.length > 0 || !!m.photo || !!m.memo;
  const photo = async (from: 'camera' | 'library') => { try { const r = await pickPhoto(from); if (r === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 하루끼니의 카메라 권한을 켜주세요.'); if (r) { removePhoto(m.photo); up(x => ({ ...x, photo: r.saved })); } } catch { toast('사진을 불러오지 못했어요'); } };
  const drop = (f: Eaten) => { const old = m; up(x => ({ ...x, foods: x.foods.filter(y => y.key !== f.key) })); undo.show(`${f.name} 뺐어요`, () => up(x => putBack(x, old, f.key))); };
  const undo = useUndo(); const { usual } = useUsual(); const [sheet, setSheet] = useState<'past' | 'copy' | null>(null); const [often] = useState(() => frequent(st.meals, slot, date, 3).filter(f => !m.foods.some(x => foodKey(x) === foodKey(f)))); const past = pastMeals(st.meals, slot, date).filter((p, i, a) => a.findIndex(x => sameFoods(x.foods, p.foods)) === i);
  const take = (p: Past) => { setSheet(null); undo.show(`${dayWord(p.date)} ${slotName(p.slot)} 그대로 담았어요`, put(date, slot, p.foods)); };
  const copy = (d: string, to: Slot) => { setSheet(null); undo.show(`${dayWord(d)} ${slotName(to)}에 복사했어요`, put(d, to, m.foods)); };
  const quick = often.length > 0 && <Section title={`${name}에 자주 먹는 음식`}><View style={{ marginTop: -8 }}>{often.map((f, i) => { const q = usual(f); return <FoodRow key={foodKey(f)} last={i === often.length - 1} title={f.name} brand={f.brand} sub={q === 1 ? f.serving : amountText(f, q)} kcal={f.kcal * q} onPress={() => nav.navigate('Amount', { slot, date, food: f })} end={<AddDot n={m.foods.filter(x => foodKey(x) === foodKey(f)).length} label={`${f.name} ${amountText(f, q)}`} onPress={() => undo.show(`${f.name} 담았어요`, put(date, slot, [{ ...f, qty: q } as Food]))} />} />; })}</View></Section>;
  const wipe = async () => { if (await confirm({ title: `${name} 기록을 지울까요?`, ok: '지우기', danger: true })) { removePhoto(m.photo); up(() => ({ foods: [] })); nav.goBack(); } };
  const keep = () => { const n = m.foods.slice(0, 2).map(f => f.name).join(', ') + (m.foods.length > 2 ? ` 외 ${m.foods.length - 2}` : ''); st.set({ saved: [{ id: uid(), name: n, foods: m.foods }, ...st.saved.filter(x => x.name !== n)] }); toast('내 식사에 저장했어요'); };
  const add = () => nav.navigate('AddFood', { slot, date }); const bg = m.photo ? C.white : undefined;
  return (
    <Screen footer={<>{undo.bar}{any ? <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="음식 추가" icon="plus" kind="soft" onPress={add} style={{ flex: 1 }} /><Btn title="완료" onPress={() => nav.popToTop()} style={{ flex: 1 }} /></View> : <Btn title="음식 찾아서 추가" icon="search" onPress={add} />}</>}
      hero={<FoodHero photo={m.photo ? photoUri(m.photo) : null} photoLabel={`${name} 사진`} art={`o_${slot}`} title={m.foods.length ? name : m.photo ? `${name} 사진을\n남겼어요` : `${name}에\n뭐 먹었어요?`} sub={m.photo && !m.foods.length ? '음식을 추가하면 열량을 계산해드려요.' : undefined} kcal={m.foods.length ? t.kcal : undefined}
        right={<>{m.photo && <IconBtn name="x" label="사진 지우기" bg={bg} onPress={() => { removePhoto(m.photo); up(x => ({ ...x, photo: undefined })); }} />}{any && <IconBtn name="trash" label="식사 전체 지우기" bg={bg} onPress={wipe} />}</>}>
        {m.foods.length > 0 && <MacroLine foods={m.foods} />}
        {!m.photo && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}><Chip label={m.foods.length ? '사진 찍기' : '사진만 남기기'} icon="camera" onPress={() => photo('camera')} /><Chip label={m.foods.length ? '앨범에서 고르기' : '앨범 사진만'} icon="image" onPress={() => photo('library')} /></View>}
      </FoodHero>}>
      {m.foods.length ? <Section top title={`먹은 음식 ${m.foods.length}개`}>
        <View>{m.foods.map((f, i) => <View key={f.key} style={{ borderBottomWidth: i === m.foods.length - 1 ? 0 : 1, borderBottomColor: C.line, flexDirection: 'row', alignItems: 'center' }}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${f.brand ? f.brand + ' ' : ''}${f.name}, ${amountText(f, f.qty)}, ${Math.round(f.kcal * f.qty)}kcal. 양 바꾸기`} onPress={() => nav.navigate('Amount', { slot, date, food: f, at: f.key })} style={({ pressed }) => ({ flex: 1, minHeight: 78, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.6 : 1 })}><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 17 }} numberOfLines={3}>{f.name}</T>{!!f.brand && <BrandLine brand={f.brand} lines={1} />}<D size={19} c={C.ink}>{comma(f.kcal * f.qty)}<T v="tiny"> kcal</T></D></View><View style={{ minHeight: 44, paddingHorizontal: 15, borderRadius: 22, backgroundColor: C.soft, flexDirection: 'row', alignItems: 'center', gap: 6 }}><T v="strong" style={{ fontSize: 15 }}>{amountText(f, f.qty)}</T><Icon name="pen" size={15} color={C.sub} width={2.2} /></View></Pressable>
          <View style={{ marginRight: -10 }}><IconBtn name="x" label={`${f.name} 빼기`} color={C.faint} onPress={() => drop(f)} /></View></View>)}</View>
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>{m.foods.length > 1 && <Chip label="내 식사로 저장" icon="heart" onPress={keep} />}<Chip label="지난 기록 가져오기" icon="clock" onPress={() => setSheet('past')} /><Chip label="다른 끼니로 복사" icon="copy" onPress={() => setSheet('copy')} /><Chip label="다른 사람과 공유" icon="send" onPress={() => nav.navigate('ShareMeal', { slot, date })} /></View>
      </Section> : <><Ways slot={slot} date={date} />
        <Section title="지난번처럼 먹었나요?" action="모두 보기" onAction={() => setSheet('past')}>{past.length ? <View style={{ gap: 8 }}>{past.slice(0, 2).map((p, i) => <PastRow key={p.date} past={p} n={0} strong={i === 0} onPress={() => take(p)} />)}</View> : <T v="body" c={C.sub}>{`${name}을 기록하면 다음에는 한 번에 담을 수 있어요.`}</T>}</Section></>}
      {quick}
      {/* 음식, 사진, 메모가 모두 없으면 시간만은 저장되지 않으므로 보여주지 않는다 */}
      <Section title={any ? '시간과 메모' : '메모'}>
        {any && <Pressable accessibilityRole="button" accessibilityLabel={`먹은 시간 ${m.time ?? '입력하기'}`} onPress={() => { if (!m.time) up(x => ({ ...x, time: '12:00' })); setTime(true); }} style={({ pressed }) => ({ minHeight: 64, borderRadius: 22, backgroundColor: C.soft, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.7 : 1 })}><Icon name="clock" color={C.ink} width={2.2} /><T v="strong" style={{ flex: 1 }}>먹은 시간</T>{m.time ? <D size={22} c={C.ink}>{m.time}</D> : <T v="strong" c={C.sub}>입력하기</T>}</Pressable>}
        <Field accessibilityLabel="식사 메모" placeholder="메모만 적어도 기록돼요. 예) 친구랑 외식" multiline maxLength={300} value={m.memo ?? ''} onChangeText={x => up(y => ({ ...y, memo: x || undefined }))} />
      </Section>
      <Sheet open={time} onClose={() => setTime(false)} title="언제 먹었어요?"><TimePick hour={h} minute={mi} onChange={(a, b) => up(x => ({ ...x, time: `${String(a).padStart(2, '0')}:${String(b).padStart(2, '0')}` }))} /><Btn title="확인" onPress={() => setTime(false)} /></Sheet>
      <PastSheet open={sheet === 'past'} onClose={() => setSheet(null)} slot={slot} date={date} onPick={take} /><CopySheet open={sheet === 'copy'} onClose={() => setSheet(null)} slot={slot} date={date} foods={m.foods} onDone={copy} />
    </Screen>
  );
}

function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (s: string) => void; placeholder: string }) {
  const [on, setOn] = useState(false);
  return <View style={{ minHeight: 58, borderRadius: 29, paddingLeft: 18, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: on ? C.white : C.soft, borderWidth: 2, borderColor: on ? C.ink : C.soft }}><Icon name="search" color={C.ink} width={2.4} /><TextInput accessibilityLabel={placeholder} placeholder={placeholder} placeholderTextColor={C.faint} value={value} onChangeText={onChange} onFocus={() => setOn(true)} onBlur={() => setOn(false)} returnKeyType="search" autoCorrect={false} autoComplete="off" maxLength={40} style={[{ flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 0, fontFamily: FONT, fontSize: 18, fontWeight: '600', color: C.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />{!!value && <IconBtn name="x" label="검색어 지우기" color={C.sub} onPress={() => onChange('')} />}</View>;
}
export type MyFoodStart = Stack['MyFood'] & { name?: string };
type Tab = 'find' | 'favs' | 'shared' | 'mine' | 'saved';
export function AddFood() {
  const { slot, date } = useRoute<RouteProp<Stack, 'AddFood'>>().params; const nav = useNav(); const st = useStore(); const i = useSafeAreaInsets(); const [tab, setTab] = useState<Tab>('find'); const [q, setQ] = useState(''); const find = usePublic(q); const { pub } = find; const [by, setBy] = useState<Filter>('all'); const [all, setAll] = useState(false); const undo = useUndo(); const [pick, setPick] = useState(false); const [past] = useState(() => pastMeals(st.meals, slot, date)[0]); const [tray, setTray] = useState(false); const [del, setDel] = useState(false); const key = q.trim();
  // 담을 때마다 최근 목록의 순서가 바뀌면 손가락 아래의 줄이 움직이므로, 들어올 때의 목록을 그대로 둔다
  const { last, usual } = useUsual(); const [often] = useState(() => frequent(st.meals, slot, date)); const [recent] = useState(() => recents(st.recent, last).filter(f => !often.some(x => foodKey(x) === foodKey(f)))); useEffect(() => { wakeServer(); }, []); const now = st.meals[date]?.[slot]?.foods ?? []; const [before] = useState(() => now.map(f => f.key)); const added = now.filter(f => !before.includes(f.key));
  const sh = useShared(q, tab === 'shared' || (tab === 'find' && key.length > 1 && by === 'all')); const open = (f: Food) => nav.navigate('Amount', { slot, date, food: f }); const add = (f: Food[]) => { put(date, slot, f); };
  const take = (p: Past) => { setPick(false); undo.show(`${dayWord(p.date)} ${slotName(p.slot)} 그대로 담았어요`, put(date, slot, p.foods)); };
  const times = (f: Food) => added.filter(x => sameRow(x, f)).length; const timesOf = (fs: Eaten[]) => fs.length ? Math.floor(Math.min(...fs.map(f => times(f) / fs.filter(x => sameRow(x, f)).length))) : 0;
  const list = filterFoods([...searchFoods(q, st.myFoods), ...pub], by); const favs = st.favs.filter(f => !key || foodKey(f).replace('|', '').includes(foodKey({ name: key }).replace('|', '')) || foodKey({ name: (f.brand ?? '') + f.name }).includes(foodKey({ name: key }).replace('|', ''))); const basic = searchFoods('밥').slice(0, 8);
  const mine = st.myFoods.filter(f => ((f.brand ?? '') + f.name + (f.brand ?? '')).replace(/\s/g, '').includes(key.replace(/\s/g, ''))); const saved = st.saved.filter(m => m.name.replace(/\s/g, '').includes(key.replace(/\s/g, '')));
  // 줄에 보이는 양이 곧 +로 담기는 양이다. 지난번 양을 알면 그 양을 쓴다
  const item = (f: Food, k: number, a: Food[]) => { const u = usual(f); return <FoodRow key={f.id + k} under last={k === a.length - 1} title={f.name} brand={f.brand} sub={`${f.source === 'recipe' ? '레시피, ' : ''}${u === 1 ? f.serving : `${amountText(f, u)}, 지난번 양`}${{ public: ', 식약처', basic: ', 어림값', ai: ', AI 추정' }[f.source as string] ?? ''}`} kcal={f.kcal * u} onPress={() => open(f)} end={del ? <IconBtn name="trash" label={`${f.name} 지우기`} color={C.fireText} bg={C.fireSoft} onPress={async () => { if (await confirm({ title: `${f.name}을(를) 지울까요?`, body: '이미 기록한 식사는 그대로 남아요.', ok: '지우기', danger: true })) st.set({ myFoods: useStore.getState().myFoods.filter(x => x.id !== f.id) }); }} /> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Star food={f} onOff={tab === 'favs' ? () => { const old = st.favs; undo.show(`${f.name} 즐겨찾기에서 뺐어요`, () => st.set({ favs: old })); } : undefined} /><AddDot n={times(f)} label={`${f.name} ${amountText(f, u)}`} onPress={() => add([{ ...f, qty: u } as Food])} /></View>} />; };
  const make = (mode: 'food' | 'recipe', name?: string) => { const p: MyFoodStart = { slot, date, mode, name }; nav.navigate('MyFood', p); }; const write = () => { const p: AiStart = { kind: 'meal', slot, date, by: 'text', text: key }; nav.navigate('Ai', p); };
  const edit = <Pressable accessibilityRole="button" onPress={() => setDel(!del)} style={{ minHeight: 44, justifyContent: 'center', paddingLeft: 16 }}><T v="sub" c={del ? C.ink : C.sub} style={{ fontWeight: '700' }}>{del ? '완료' : '편집'}</T></Pressable>;
  const wrap = { width: '100%' as const, maxWidth: 620, alignSelf: 'center' as const, paddingHorizontal: 20 };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: C.white }}>
      <View style={[wrap, { paddingTop: i.top + 6, gap: 6 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, marginHorizontal: -11 }}><IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} /><T v="strong" accessibilityRole="header" style={{ flex: 1, fontSize: 18, fontWeight: '700', paddingLeft: 2 }}>{slotName(slot)} 추가</T><Pressable accessibilityRole="button" onPress={() => nav.popTo('Meal', { slot, date })} style={{ minHeight: 44, paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 5 }}><Icon name="pen" size={16} color={C.sub} width={2.2} /><T v="sub" style={{ fontWeight: '600' }}>메모만 쓰기</T></Pressable></View>
        <SearchBox value={q} onChange={setQ} placeholder={tab === 'shared' ? '공유된 음식 검색' : tab === 'favs' ? '즐겨찾기 검색' : tab === 'mine' ? '내 음식 검색' : tab === 'saved' ? '내 식사 검색' : '무엇을 먹었어요?'} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20 }}><Seg items={[{ id: 'find', name: '검색' }, { id: 'favs', name: '즐겨찾기' }, { id: 'shared', name: '공유' }, { id: 'mine', name: '내 음식' }, { id: 'saved', name: '내 식사' }]} value={tab} onChange={t => { setTab(t); setDel(false); }} tabs /></ScrollView>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" style={{ flex: 1 }} contentContainerStyle={[wrap, { gap: 16, paddingTop: 8, paddingBottom: 28 + (added.length ? 0 : i.bottom) }]}>
        {tab === 'find' && <>
          {!key ? <><Ways slot={slot} date={date} />
            {past && <Section title="지난번처럼 먹었나요?" action="다른 날" onAction={() => setPick(true)}><PastRow past={past} strong n={Math.min(...past.foods.map(times))} onPress={() => take(past)} /></Section>}
            {often.length > 0 && <Section title={`${slotName(slot)}에 자주 먹는 음식`}><View style={{ marginTop: -8 }}>{often.map(item)}</View></Section>}
            {recent.length > 0 ? <Section title="최근 먹은 음식"><View style={{ marginTop: -8 }}>{(all ? recent : recent.slice(0, 6)).map(item)}</View>{!all && recent.length > 6 && <Btn title={`${recent.length - 6}개 더 보기`} kind="soft" onPress={() => setAll(true)} />}</Section> : !often.length && <Section title="기본 음식"><View style={{ marginTop: -8 }}>{basic.map(item)}</View></Section>}
            {st.favs.length > 0 && <Section title="즐겨찾기" action={st.favs.length > 4 ? '모두 보기' : undefined} onAction={() => setTab('favs')}><View style={{ marginTop: -8 }}>{st.favs.slice(0, 4).map(item)}</View></Section>}
          </> : <>
            <Chips>{FILTERS.map(f => <Chip key={f.id} label={f.name} on={by === f.id} onPress={() => setBy(f.id)} />)}</Chips>
            {list.length > 0 && <View>{list.map(item)}</View>}
            <Waiting s={find} bare={!list.length} />
            {!!find.hint && list.length > 0 && <T v="sub" accessibilityLiveRegion="polite">{`‘${find.hint}’(으)로 찾은 결과도 보여드려요`}</T>}
            {!list.length && (find.state === 'done' || find.state === 'idle' || find.state === 'fail') && <Blank art={find.state === 'fail' ? 'think' : 'empty'} title={by === 'public' ? '식약처 자료에는 없어요' : find.state === 'fail' ? '지금은 이렇게 기록할 수 있어요' : '아직 없는 음식이에요'} text={find.state === 'fail' ? undefined : `'${key}' 대신 다른 이름으로 찾거나\n아래에서 바로 기록해 보세요.`}>{find.why !== 'offline' && <Btn title="AI로 계산하기" icon="spark" kind={find.state === 'fail' ? 'soft' : 'main'} onPress={write} />}<Btn title="직접 등록하기" icon="pen" kind="soft" onPress={() => make('food', key)} /></Blank>}
          </>}
          {by === 'all' && key.length > 1 && !!sh.items?.length && <Section title="다른 사람이 공유한 기록" action="모두 보기" onAction={() => setTab('shared')}><SharedList {...sh} q={q} slot={slot} date={date} limit={3} /></Section>}
          {(!key || list.length > 0) && <T v="tiny">이름을 누르면 양을 정하고, +를 누르면 적힌 양을 바로 담아요. 영양 정보는 참고값이에요.{list.some(f => f.source === 'public') && ' 식약처 표시는 식품의약품안전처가 공개한 자료이고, 하루끼니는 정부 기관과 관계없는 앱이에요.'}</T>}
          {list.some(f => f.source === 'public') && <Pressable accessibilityRole="link" onPress={() => Linking.openURL(GOV).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}><T v="tiny" style={{ textDecorationLine: 'underline' }}>자료 출처 보기(공공데이터포털)</T></Pressable>}
        </>}
        {tab === 'shared' && (sh.items && !sh.items.length ? <SharedList {...sh} q={q} slot={slot} date={date} /> : <Section top title={key ? '검색 결과' : '많이 가져간 기록'}><SharedList {...sh} q={q} slot={slot} date={date} /></Section>)}
        {tab === 'favs' && (favs.length ? <View>{favs.map(item)}</View> : <Blank art="o_star" title={key ? '즐겨찾기에는 없어요' : '별을 눌러 모아 두세요'} text={key ? undefined : '자주 먹는 음식 옆의 별을 누르면\n여기에서 바로 담을 수 있어요.'} />)}
        {tab === 'mine' && <><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="음식 등록" icon="plus" kind="soft" onPress={() => make('food', key)} style={{ flex: 1, paddingHorizontal: 10 }} /><Btn title="레시피 등록" icon="plus" kind="soft" onPress={() => make('recipe', key)} style={{ flex: 1, paddingHorizontal: 10 }} /></View>
          {mine.length ? <View><View style={S.between}><T v="h2" accessibilityRole="header">{`내 음식 ${mine.length}개`}</T>{edit}</View><View>{mine.map(item)}</View></View> : <Blank art="o_note" title={key ? '내 음식에는 없어요' : '아직 등록한 음식이 없어요'} text="자주 먹는데 검색에 없는 음식을 등록해 두세요." />}</>}
        {tab === 'saved' && (saved.length ? <View><View style={S.between}><T v="h2" accessibilityRole="header">{`내 식사 ${saved.length}개`}</T>{edit}</View><View>{saved.map((m, k, a) => <FoodRow key={m.id} last={k === a.length - 1} title={m.name} sub={`음식 ${m.foods.length}개`} kcal={sum(m.foods).kcal} onPress={() => add(m.foods)} end={del ? <IconBtn name="trash" label={`${m.name} 지우기`} color={C.fireText} bg={C.fireSoft} onPress={() => { const old = st.saved; st.set({ saved: old.filter(x => x.id !== m.id) }); undo.show(`${m.name} 지웠어요`, () => st.set({ saved: old })); }} /> : <AddDot n={timesOf(m.foods)} label={m.name} onPress={() => add(m.foods)} />} />)}</View></View>
          : <Blank art={`o_${slot}`} title={key ? '내 식사에는 없어요' : '한 번에 담는 내 식사'} text={'식사 화면에서 \'내 식사로 저장\'을 누르면\n다음부터 한 번에 불러올 수 있어요.'} />)}
      </ScrollView>
      {!tray && undo.bar && <View style={[wrap, { paddingTop: 6, paddingBottom: added.length ? 0 : Math.max(i.bottom, 12) }]}>{undo.bar}</View>}
      {added.length > 0 && <Tray n={added.length} kcal={sum(added).kcal} bottom={i.bottom} onOpen={() => setTray(true)} onDone={() => nav.popTo('Meal', { slot, date })} />}
      <PastSheet open={pick} onClose={() => setPick(false)} slot={slot} date={date} onPick={take} />
      <Sheet open={tray && added.length > 0} onClose={() => setTray(false)} title="방금 담은 음식"><View>{added.map((f, k) => <FoodRow key={f.key} last={k === added.length - 1} title={f.name} brand={f.brand} sub={amountText(f, f.qty)} kcal={f.kcal * f.qty} end={<IconBtn name="x" label={`${f.name} 빼기`} bg={C.soft} onPress={() => { const old = st.meals[date]![slot]!; st.meal(date, slot, m => ({ ...m, foods: m.foods.filter(x => x.key !== f.key) })); undo.show(`${f.name} 뺐어요`, () => useStore.getState().meal(date, slot, m => putBack(m, old, f.key))); if (added.length === 1) setTray(false); }} />} />)}</View>{undo.bar}<Btn title="더 고르기" kind="soft" onPress={() => setTray(false)} /></Sheet>
    </KeyboardAvoidingView>
  );
}
/** 지금까지 담은 것. 화면 아래에 계속 붙어 있다 */
function Tray({ n, kcal, bottom, onOpen, onDone }: { n: number; kcal: number; bottom: number; onOpen: () => void; onDone: () => void }) {
  const k = useTween(kcal, 500, 0); const y = useRef(new Animated.Value(isStill() ? 0 : 90)).current;
  useEffect(() => { Animated.spring(y, { toValue: 0, friction: 9, tension: 90, useNativeDriver: Platform.OS !== 'web' }).start(); }, [y]);
  return <Animated.View style={{ paddingHorizontal: 12, paddingTop: 6, paddingBottom: Math.max(bottom, 12), transform: [{ translateY: y }] }}><View style={{ width: '100%', maxWidth: 596, alignSelf: 'center', minHeight: 74, borderRadius: 37, backgroundColor: C.ink, paddingLeft: 24, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
    <Pressable accessibilityRole="button" accessibilityLiveRegion="polite" accessibilityLabel={`${n}개, ${Math.round(kcal)}kcal 담음. 담은 음식 보기`} onPress={onOpen} style={{ flex: 1, minHeight: 58, justifyContent: 'center' }}><D size={21} c={C.white} numberOfLines={1}>{n}개, {comma(k)}kcal</D><T v="tiny" c={TONE.dark.sub} style={{ fontWeight: '600' }}>담은 음식 보기</T></Pressable>
    <Pressable accessibilityRole="button" onPress={() => { tap(); onDone(); }} style={({ pressed }) => ({ minHeight: 58, borderRadius: 29, paddingHorizontal: 22, backgroundColor: C.fire, alignItems: 'center', justifyContent: 'center', transform: [{ scale: pressed ? 0.97 : 1 }] })}><T v="strong" c={C.ink} style={{ fontSize: 17, fontWeight: '700' }}>다 골랐어요</T></Pressable></View></Animated.View>;
}

export function MyFood() {
  const { slot, date, mode, name: first } = useRoute<RouteProp<Stack, 'MyFood'>>().params as MyFoodStart; const nav = useNav(); const st = useStore(); const [f, setF] = useState({ name: first?.slice(0, 30) ?? '', brand: '', serving: mode === 'recipe' ? '2' : '1인분', kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '' }); const [parts, setParts] = useState<Eaten[]>([]); const [q, setQ] = useState(''); const [more, setMore] = useState(false);
  const recipe = mode === 'recipe'; const div = Math.max(1, parseNum(f.serving)); const t = sum(parts); const one = Object.fromEntries(Object.entries(t).map(([k, v]) => [k, v / div])) as unknown as typeof ZERO;
  const typed = { kcal: parseNum(f.kcal), carb: parseNum(f.carb), protein: parseNum(f.protein), fat: parseNum(f.fat), sugar: parseNum(f.sugar), sodium: parseNum(f.sodium) }; const guess = Math.round(typed.carb * 4 + typed.protein * 4 + typed.fat * 9);
  const save = () => {
    const base = { id: uid(), name: f.name.trim() }; const food: Food = recipe ? { ...base, serving: `1인분 (전체의 1/${div})`, source: 'recipe', ...one } : { ...base, brand: f.brand.trim() || undefined, serving: f.serving.trim() || '1인분', source: 'mine', ...typed };
    st.set({ myFoods: [food, ...st.myFoods] }); st.addFoods(date, slot, [food]); toast('등록하고 식사에 추가했어요'); nav.popTo('Meal', { slot, date });
  };
  const num = (k: keyof typeof typed, l: string, u: string) => <Field style={k === 'kcal' ? undefined : { flex: 1 }} label={l} unit={u} keyboardType="decimal-pad" placeholder="0" value={f[k]} onChangeText={v => setF({ ...f, [k]: v })} />;
  const look = usePublic(recipe ? q : ''); const { pub } = look; const found = q.trim() ? [...searchFoods(q, [], 4), ...pub].slice(0, 12) : []; const off = !f.name.trim() || (recipe ? !parts.length : !typed.kcal);
  return (
    <Screen title={recipe ? '무슨 요리를\n만들었어요?' : '어떤 음식을\n등록할까요?'} footer={<Btn title="등록하고 추가" off={off} onPress={save} />}>
      <Field label={recipe ? '요리 이름' : '음식 이름'} placeholder={recipe ? '예) 엄마표 카레' : '예) 단백질 쿠키'} value={f.name} maxLength={30} onChangeText={name => setF({ ...f, name })} />
      {recipe ? <>
        <View style={[S.between, { gap: 10 }]}><View style={{ flex: 1 }}><T v="strong">몇 인분인가요?</T><T v="sub">전체를 이만큼 나눠요</T></View><Stepper label="인분" value={`${div}인분`} onDown={() => setF({ ...f, serving: String(Math.max(1, div - 1)) })} onUp={() => setF({ ...f, serving: String(Math.min(50, div + 1)) })} /></View>
        <Section title={parts.length ? `재료 ${parts.length}개` : '재료'}><SearchBox value={q} onChange={setQ} placeholder="재료 검색" />
          {!!q.trim() && (found.length ? <View>{found.map((x, i, a) => <FoodRow key={x.id} last={i === a.length - 1} title={x.name} brand={x.brand} sub={x.serving} kcal={x.kcal} end={<AddDot n={0} label={x.name} onPress={() => { setParts([...parts, { ...x, key: uid(), qty: 1 }]); setQ(''); }} />} onPress={() => { setParts([...parts, { ...x, key: uid(), qty: 1 }]); setQ(''); }} />)}</View> : look.state === 'done' && <T v="body" c={C.sub}>{`'${q.trim()}' 재료를 못 찾았어요. 비슷한 이름으로 찾아보세요.`}</T>)}{!!q.trim() && <Waiting s={look} bare={!found.length} />}
          {parts.length ? <View>{parts.map((x, i) => <View key={x.key} style={{ minHeight: 72, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: i === parts.length - 1 ? 0 : 1, borderBottomColor: C.line }}><View style={{ flex: 1 }}><T v="strong" numberOfLines={2}>{x.name}</T><BrandLine brand={x.brand} text={x.serving} /></View><Stepper label={x.name} value={`×${x.qty}`} onDown={() => setParts(parts.flatMap(y => (y.key !== x.key ? [y] : y.qty <= 0.5 ? [] : [{ ...y, qty: y.qty - 0.5 }])))} onUp={() => setParts(parts.map(y => (y.key === x.key ? { ...y, qty: y.qty + 0.5 } : y)))} /></View>)}</View> : !q.trim() && <Blank art="o_salad" title="재료를 넣어주세요" text="검색해서 고르면 1인분 열량을 계산해요." />}
        </Section>
        {parts.length > 0 && <View style={{ marginTop: 8, borderRadius: 28, backgroundColor: C.soft, padding: 18, gap: 10 }}><T v="strong">1인분은</T><Count to={Math.round(one.kcal)} size={52} unit="kcal" /><MacroLine foods={[{ ...one, qty: 1 }]} /></View>}
      </> : <>
        <Field label="회사나 가게 이름 (안 적어도 돼요)" placeholder="예) 빙그레" value={f.brand} maxLength={30} onChangeText={brand => setF({ ...f, brand })} />
        <Field label="1회 분량" value={f.serving} maxLength={30} placeholder="예) 1개 40g" onChangeText={serving => setF({ ...f, serving })} />
        {num('kcal', '열량 (필수)', 'kcal')}
        <View style={{ gap: 10 }}><View style={{ flexDirection: 'row', gap: 8 }}>{num('carb', '탄수화물', 'g')}{num('protein', '단백질', 'g')}{num('fat', '지방', 'g')}</View>{guess > 0 && !typed.kcal && <View style={{ alignItems: 'flex-start' }}><Chip label={`탄단지로 계산한 ${comma(guess)}kcal 넣기`} icon="spark" onPress={() => setF({ ...f, kcal: String(guess) })} /></View>}</View>
        {more ? <View style={{ flexDirection: 'row', gap: 8 }}>{num('sugar', '당류', 'g')}{num('sodium', '나트륨', 'mg')}</View> : <View style={{ alignItems: 'flex-start' }}><Chip label="당류, 나트륨도 적기" icon="plus" onPress={() => setMore(true)} /></View>}
        <T v="sub">포장지 뒷면의 영양 정보를 보고 적으면 정확해요.</T>
      </>}
    </Screen>
  );
}
