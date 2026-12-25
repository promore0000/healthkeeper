import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Linking, Platform, Pressable, RefreshControl, ScrollView, TextInput, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useFocusEffect, useIsFocused, useRoute, type RouteProp } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { config } from '../config'; import { amountText } from '../lib/amount'; import { addDays, label, ymd } from '../lib/date'; import { sum } from '../lib/nutrition'; import { SLOTS, type Meal, type Slot } from '../lib/types';
import { askOfDay, ASKS, community, dropPosts, emptyDraft, online, patchPost, photoForPost, photoFromRecord, postPhoto, useFeed, type Care, type CommentItem, type PostItem, type TopicId } from '../services/community';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav';
import { alert, Block, Btn, Chip, Chips, confirm, D, Field, IconBtn, Row, Screen, Seg, Sheet, T, tap, toast } from '../ui/kit';
import Svg, { Path } from 'react-native-svg'; import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Avatar } from '../ui/Avatar'; import { Icon } from '../ui/Icon'; import { C, FONT, TONE } from '../ui/theme';

/** 주제마다 색 하나. 사진 없는 짧은 글은 이 색을 끝까지 채운다 */
const TOPIC: Record<TopicId, { name: string; bg: string; art: ArtName }> = {
  meal: { name: '오늘의 한 끼', bg: '#FFDCCB', art: 'eat' }, workout: { name: '운동 인증', bg: '#CFEBDD', art: 'run' }, recipe: { name: '레시피', bg: '#FFE9AE', art: 'o_salad' }, worry: { name: '고민', bg: '#E4DAFF', art: 'think' }, free: { name: '자유', bg: '#D2ECFA', art: 'hi' },
};
const TOPICS = Object.keys(TOPIC) as TopicId[];
const slotName = (s: Slot) => SLOTS.find(x => x.id === s)!.name; const comma = (n: number) => Math.round(n).toLocaleString('ko-KR');
const flat = (s: string) => s.replace(/\n/g, ' ');
const ago = (t: string) => { const m = Math.max(0, Math.floor((Date.now() - Date.parse(t)) / 6e4)); if (m < 1) return '방금'; if (m < 60) return `${m}분 전`; if (m < 1440) return `${Math.floor(m / 60)}시간 전`; if (m < 10080) return `${Math.floor(m / 1440)}일 전`; const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
const fail = (e: unknown) => alert('잠시 문제가 생겼어요', e instanceof Error ? e.message : undefined);
const WIDE = { width: '100%', maxWidth: 620, alignSelf: 'center' } as const;

// ---- 도움받을 곳 (2026년 12월에 번호를 확인했다) ----
const CARE: Record<Care, { title: string; body: string }> = {
  self: { title: '많이 힘들었겠어요', body: '이 마음을 여기 적어 줘서 고마워요. 이 글은 올리지 않았고, 다른 사람에게 보이지 않아요. 지금 바로 이야기를 들어 줄 사람이 있어요. 혼자 견디지 말고 전화해 보세요. 지금 위험하다면 119에 알려주세요.' },
  eat: { title: '먹는 일이 힘들었군요', body: '이 글은 올리지 않았고, 다른 사람에게 보이지 않아요. 의지가 약해서 생긴 일이 아니에요. 도움을 받으면 나아질 수 있으니 편하게 이야기해 보세요. 정신건강의학과에서도 도와줘요.' },
  extreme: { title: '이 글은 올릴 수 없어요', body: '오래 굶거나 토하거나 너무 빨리 빼는 방법은 몸을 크게 해칠 수 있어서 함께 보지 않아요. 글은 다른 사람에게 보이지 않아요. 혹시 먹는 일이 힘들다면 이야기 나눌 곳이 있어요.' },
};
const LINES = [['109', '자살예방 상담전화'], ['1577-0199', '정신건강 위기상담전화']];
function Helplines() {
  const go = (n: string) => Linking.openURL('tel:' + n.replace(/-/g, '')).catch(() => alert(n, '전화 앱을 열 수 없어요. 이 번호로 전화해주세요.'));
  return <View style={{ gap: 10 }}>{LINES.map(([n, name]) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${name} ${n}에 전화하기`} onPress={() => { tap(); go(n); }} style={({ pressed }) => ({ minHeight: 88, borderRadius: 28, backgroundColor: TONE.mood.bg, paddingHorizontal: 22, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}><View style={{ flex: 1 }}><T v="sub" c={TONE.mood.sub} style={{ fontWeight: '600' }}>{name}, 24시간</T><D size={30} c={C.ink}>{n}</D></View><View style={{ minHeight: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: C.ink, justifyContent: 'center' }}><T v="strong" c={C.white} style={{ fontSize: 15 }}>전화하기</T></View></Pressable>)}</View>;
}
export function CareSheet({ care, onClose }: { care: Care | null; onClose: () => void }) {
  const [last, setLast] = useState<Care>('self'); useEffect(() => { if (care) setLast(care); }, [care]); const x = CARE[care ?? last];
  return <Sheet open={!!care} onClose={onClose}><Art name="sofa" size={112} style={{ alignSelf: 'flex-start', marginLeft: -6 }} /><D size={28} c={C.ink} accessibilityRole="header">{x.title}</D><T>{x.body}</T><Helplines /><Btn title="글로 돌아가기" kind="soft" onPress={onClose} /></Sheet>;
}

// ---- 별명과 규칙 ----
const RULES = ['몸무게나 몸매를 평가하지 않아요. 굶기, 토하기, 무리한 감량을 권하지 않아요.', '욕설, 성적인 말, 광고, 약 거래, 연락처와 링크는 올릴 수 없어요.', '얼굴이나 개인정보가 보이는 사진은 올리지 않아요.', '세 사람이 신고하면 먼저 숨기고, 운영자가 24시간 안에 확인해요. 어기면 이용이 제한돼요.'];
const privacy = () => `다른 사람에게는 별명과 내가 올린 것만 보여요. 이름, 몸무게, 키, 목표는 보내지 않아요. 글과 사진은 공개하기 전에 AI(${config.aiName})가 규칙에 맞는지 확인해요.${config.freeAi && !config.claude ? ' 이때 보낸 내용은 Google이 AI를 개선하는 데 쓸 수 있어요.' : ''} 올린 것은 언제든 지울 수 있어요.`;
function Rules() { return <View style={{ gap: 14 }}>{RULES.map((r, i) => <View key={r} style={{ flexDirection: 'row', gap: 14 }}><D size={20} c={TONE.mood.sub} style={{ width: 16 }}>{i + 1}</D><T style={{ flex: 1 }}>{r}</T></View>)}</View>; }
function Join({ onDone, onSkip, edit }: { onDone: () => void; onSkip?: () => void; edit?: boolean }) {
  const st = useStore(); const me = useFeed(s => s.me); const [nick, setNick] = useState(st.nick); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const n = nick.trim();
  const go = async () => { setBusy(true); setErr(''); try { await community.join(n); if (edit) toast('별명을 바꿨어요'); onDone(); } catch (e) { setErr(e instanceof Error ? e.message : '다시 해주세요.'); } finally { setBusy(false); } };
  return <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Avatar name={n || '하루'} tag={me && me.nick === n ? me.tag : 0} size={76} /><View style={{ flex: 1 }}><Field accessibilityLabel="커뮤니티에서 쓸 별명" placeholder="별명 2~10자" value={nick} maxLength={10} onChangeText={x => { setNick(x); setErr(''); }} returnKeyType="done" /></View></View>
    {err ? <T v="sub" c={C.fireText} accessibilityLiveRegion="polite" style={{ fontWeight: '600' }}>{err}</T> : <T v="sub">같은 별명이 있을 수 있어서 뒤에 네 자리 번호가 붙어요.</T>}
    {!edit && <><Rules /><T v="sub">{privacy()}</T></>}
    <View style={{ gap: 4 }}><Btn title={edit ? '이 별명으로 바꾸기' : '규칙에 동의하고 시작하기'} busy={busy} off={[...n].length < 2} onPress={go} />{onSkip && <Btn title="먼저 둘러볼게요" kind="soft" style={{ backgroundColor: 'transparent' }} onPress={onSkip} />}</View>
    {!edit && <Pressable accessibilityRole="link" onPress={() => Linking.openURL(config.site + '/terms')} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'center', marginTop: -14 }}><T v="sub" style={{ textDecorationLine: 'underline' }}>이용약관 전체 보기</T></Pressable>}
  </>;
}
/** 글쓰기, 댓글, 응원 전에 별명과 동의가 있는지 본다 */
function useJoin() {
  const ok = useStore(s => s.communityOk && !!s.nick); const [then, setThen] = useState<(() => void) | null>(null);
  const need = (f: () => void) => { if (ok) f(); else if (!online()) alert('아직 쓸 수 없어요', '커뮤니티는 서버에 연결된 앱에서 쓸 수 있어요.'); else setThen(() => f); };
  const sheet = <Sheet open={!!then} onClose={() => setThen(null)} title={'여기서는\n뭐라고 부를까요?'}><Join onDone={() => { const f = then; setThen(null); f?.(); }} /></Sheet>;
  return { need, sheet };
}

// ---- 글 하나 ----
type Target = { kind: 'post' | 'comment'; id: string; author: string; mine: boolean; nick: string };
const REASONS = ['굶기나 무리한 감량을 부추겨요', '욕설, 비하, 괴롭힘이에요', '성적이거나 불쾌해요', '광고나 개인정보가 있어요', '별명이 부적절해요', '다른 문제가 있어요'];
/** 더 보기: 내 것은 지우기, 남의 것은 신고와 차단 */
function Menu({ x, onClose, onGone }: { x: Target | null; onClose: () => void; onGone: (x: Target, all: boolean) => void }) {
  const [why, setWhy] = useState(false); const [t, setT] = useState<Target | null>(null); useEffect(() => { if (x) { setT(x); setWhy(false); } }, [x]); const what = t?.kind === 'comment' ? '댓글' : '글';
  const run = async (f: () => Promise<unknown>, done: string, all = false) => { const y = t!; onClose(); try { await f(); toast(done); onGone(y, all); } catch (e) { fail(e); } };
  const remove = async () => { onClose(); if (await confirm({ title: `${what}을 지울까요?`, body: t?.kind === 'post' ? '사진과 댓글도 함께 지워지고 되돌릴 수 없어요.' : '되돌릴 수 없어요.', ok: '지우기', danger: true })) run(() => community.remove(t!.kind, t!.id), '지웠어요'); };
  const block = async () => { onClose(); if (await confirm({ title: `${t?.nick} 님을 차단할까요?`, body: '서로의 글과 댓글이 보이지 않아요. 상대에게 알리지 않고, 내 정보에서 되돌릴 수 있어요.', ok: '차단하기', danger: true })) run(async () => { const st = useStore.getState(); if (!st.blocked.includes(t!.author)) st.set({ blocked: [...st.blocked, t!.author] }); await community.load(); }, '차단했어요', true); };
  return <Sheet open={!!x} onClose={onClose} title={why ? '무엇이 문제인가요?' : undefined}>{why ? <><T c={C.sub}>누르면 바로 신고돼요. 이 {what}은 나에게 더 보이지 않아요.</T><View style={{ gap: 8 }}>{REASONS.map(r => <Btn key={r} title={r} kind="soft" onPress={() => run(() => community.report(t!.kind, t!.id, r), '신고했어요. 24시간 안에 확인할게요.')} style={{ justifyContent: 'flex-start' }} />)}</View></>
    : t?.mine ? <Btn title={`${what} 지우기`} icon="trash" kind="danger" onPress={remove} /> : <View style={{ gap: 8 }}><Btn title={`${what} 신고하기`} icon="flag" kind="danger" onPress={() => setWhy(true)} /><Btn title="이 사람 차단하기" icon="x" kind="soft" onPress={block} /></View>}<Btn title="닫기" kind={why || !t?.mine ? 'main' : 'soft'} onPress={onClose} /></Sheet>;
}
const Name = ({ nick, tag, size = 16 }: { nick: string; tag: number; size?: number }) => <T v="strong" numberOfLines={1} style={{ flexShrink: 1, fontSize: size }}>{nick}{tag > 0 && <T v="tiny"> {tag}</T>}</T>;
/** 가져온 식단을 오늘 어느 끼니에 담을지 고른다 */
function TakeSheet({ p, onClose }: { p: PostItem | null; onClose: () => void }) {
  const st = useStore(); const [slot, setSlot] = useState<Slot>('lunch'); const [k, setK] = useState<PostItem | null>(null); useEffect(() => { if (p?.meal) { setK(p); setSlot(p.meal.slot); } }, [p]); const foods = k?.meal?.foods ?? [];
  const go = () => { st.addFoods(ymd(), slot, foods.map(f => ({ ...f, id: uid(), source: 'shared' as const }))); if (!k!.mine) community.took(k!.id).then(() => patchPost(k!.id, x => ({ ...x, takes: x.takes + 1 }))).catch(() => {}); onClose(); toast(`오늘 ${slotName(slot)}에 담았어요`); };
  return <Sheet open={!!p} onClose={onClose} title={'오늘 언제\n먹은 걸로 담을까요?'}><View>{foods.map((f, i) => <Row key={i} last={i === foods.length - 1} title={f.name} sub={[f.brand, f.serving].filter(Boolean).join(', ')} right={`${comma(f.kcal)}kcal`} />)}</View><Seg items={SLOTS} value={slot} onChange={setSlot} /><T v="sub">글쓴이가 적은 영양 정보예요. 담은 뒤 먹은 양을 바꿀 수 있어요.</T><Btn title={`${slotName(slot)}에 담기`} icon="plus" onPress={go} /></Sheet>;
}
function PostView({ p, full, onOpen, onMenu, onHeart, onTake }: { p: PostItem; full?: boolean; onOpen?: () => void; onMenu: () => void; onHeart: () => void; onTake: () => void }) {
  const { width } = useWindowDimensions(); const w = Math.min(width, 620), wide = width > 660, t = TOPIC[p.topic]; const [lost, setLost] = useState(false); const pic = p.photo && !lost;
  // 사진 없이 짧게 쓴 글은 색 면에 크게 보여 준다
  const loud = !pic && p.body.length > 0 && p.body.length <= 70 && p.body.split('\n').length <= 4; const long = !full && (p.body.length > 140 || p.body.split('\n').length > 5); const ask = p.ask !== null ? ASKS[p.ask]?.q : undefined;
  const kcal = p.meal ? p.meal.foods.reduce((a, f) => a + f.kcal, 0) : 0; const edge = wide ? { borderRadius: 28, marginHorizontal: 20 } : null;
  return <View style={[WIDE, { gap: 14 }]}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, paddingLeft: 20, paddingRight: 9 }}><Avatar name={p.nick} tag={p.tag} size={42} /><View style={{ flex: 1 }}><Name nick={p.nick} tag={p.tag} /><T v="tiny">{t.name}, {ago(p.created)}</T></View><IconBtn name="more" label={`${p.nick} 님의 글 더 보기`} color={C.sub} onPress={onMenu} /></View>
    {pic && <Pressable accessibilityRole={onOpen ? 'button' : 'image'} accessibilityLabel={`${p.nick} 님이 올린 사진`} disabled={!onOpen} onPress={onOpen}><Image source={{ uri: postPhoto(p.id) }} onError={() => setLost(true)} resizeMode="cover" style={[{ height: Math.round((wide ? w - 40 : w) / Math.min(1.6, Math.max(0.8, p.ratio ?? 1))), backgroundColor: C.soft }, edge]} /></Pressable>}
    {loud ? <Pressable disabled={!onOpen} accessibilityRole={onOpen ? 'button' : undefined} onPress={onOpen} style={[{ backgroundColor: t.bg, paddingHorizontal: 24, paddingVertical: 34, minHeight: 190, justifyContent: 'center', gap: 10 }, edge]}>{!!ask && <T v="sub" c={C.ink} style={{ fontWeight: '600', opacity: 0.8 }}>{flat(ask)}</T>}<D size={p.body.length > 36 ? 23 : 28} c={C.ink}>{p.body}</D></Pressable>
      : !!p.body && <Pressable disabled={!onOpen} accessibilityRole={onOpen ? 'button' : undefined} onPress={onOpen} style={{ paddingHorizontal: 20, gap: 4 }}>{!!ask && <T v="sub" style={{ fontWeight: '600' }}>{flat(ask)}</T>}<T numberOfLines={long ? 5 : undefined} style={{ lineHeight: 26 }}>{p.body}</T>{long && <T v="sub" style={{ fontWeight: '600' }}>더 보기</T>}</Pressable>}
    {p.meal && <View style={{ marginHorizontal: 20, borderRadius: 26, backgroundColor: C.soft, paddingLeft: 12, paddingRight: 12, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Art name={`o_${p.meal.slot}`} size={58} /><View style={{ flex: 1 }}><T v="strong" numberOfLines={2} style={{ lineHeight: 21 }}>{p.meal.foods.map(f => f.name).join(', ')}</T><T v="tiny">{comma(kcal)}kcal{p.takes > 0 ? `, ${p.takes}명이 담음` : ''}</T></View><Pressable accessibilityRole="button" accessibilityLabel={`${p.meal.foods[0].name} 내 식단에 담기`} onPress={() => { tap(); onTake(); }} style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, paddingHorizontal: 17, backgroundColor: C.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}><T v="strong" c={C.white} style={{ fontSize: 15 }}>담기</T></Pressable></View>}
    {p.workout && <View style={{ marginHorizontal: 20, borderRadius: 26, backgroundColor: TONE.burn.bg, paddingHorizontal: 14, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 }}><Art name="o_shoe" size={54} /><T v="strong" c={C.white} style={{ flex: 1 }} numberOfLines={2}>{p.workout.name}</T>{p.workout.minutes > 0 && <D size={28} c={TONE.burn.mark}>{p.workout.minutes}<D size={16} c={TONE.burn.mark}>분</D></D>}</View>}
    <View style={{ flexDirection: 'row', paddingHorizontal: 12, gap: 6, marginTop: -4 }}>
      <Act name="heart" on={p.liked} n={p.hearts} text="응원하기" label={`응원하기, ${p.hearts}명이 응원함`} onPress={onHeart} />
      {onOpen ? <Act name="comment" n={p.comments} text="댓글" label={`댓글 ${p.comments}개 보기`} onPress={onOpen} /> : null}
    </View>
  </View>;
}
const HEART = 'M12 20.500s-8.300-5-8.300-11A4.700 4.700 0 0 1 12 6.800a4.700 4.700 0 0 1 8.300 2.700c0 6-8.300 11-8.300 11z';
function Act({ name, n, text, label: l, on, onPress }: { name: 'heart' | 'comment'; n: number; text: string; label: string; on?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={l} aria-pressed={on} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minHeight: 44, minWidth: 44, paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', gap: 7, opacity: pressed ? 0.5 : 1 })}>{on ? <Svg width={25} height={25} viewBox="0 0 24 24"><Path d={HEART} fill="#E8443A" /></Svg> : <Icon name={name} size={25} color={C.ink} width={2} />}<T v="strong" style={{ fontSize: 15 }}>{n > 0 ? comma(n) : text}</T></Pressable>;
}
/** 목록과 글 화면이 함께 쓰는 동작 */
function useActs(onGone?: (x: Target, all: boolean) => void, after?: (f: (p: PostItem) => PostItem) => void) {
  const { need, sheet } = useJoin(); const [menu, setMenu] = useState<Target | null>(null); const [take, setTake] = useState<PostItem | null>(null);
  const heart = (p: PostItem) => need(() => { const on = !p.liked; const f = (v: boolean) => (x: PostItem) => (x.liked === v ? x : { ...x, liked: v, hearts: Math.max(0, x.hearts + (v ? 1 : -1)) }); patchPost(p.id, f(on)); after?.(f(on)); community.heart(p.id, on).catch(e => { patchPost(p.id, f(!on)); after?.(f(!on)); fail(e); }); });
  const gone = (x: Target, all: boolean) => { if (all) dropPosts(p => p.author === x.author); else if (x.kind === 'post') dropPosts(p => p.id === x.id); onGone?.(x, all); };
  return { need, heart, setMenu, setTake, sheets: <>{sheet}<Menu x={menu} onClose={() => setMenu(null)} onGone={gone} /><TakeSheet p={take} onClose={() => setTake(null)} /></> };
}
const target = (p: PostItem | CommentItem, kind: Target['kind']): Target => ({ kind, id: p.id, author: p.author, mine: p.mine, nick: p.nick });

// ---- 첫 화면 ----
/** 모임방과 배틀로 가는 색 면 */
function Rooms() {
  const nav = useNav(); const rooms = useStore(s => s.rooms); const { width } = useWindowDimensions(); const tight = width < 360;
  return <Block tone="burn" style={{ paddingVertical: 0, minHeight: 168, justifyContent: 'center' }}><Pressable accessibilityRole="button" accessibilityLabel="모임방과 배틀 열기" onPress={() => { tap(); nav.navigate('Together'); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', opacity: pressed ? 0.8 : 1 })}>
    <View style={{ flex: 1, gap: 4, paddingVertical: 24 }}><D size={tight ? 23 : 27}>{rooms.length ? '우리 모임방' : '친구랑 같이\n움직여요'}</D><View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T v="sub" style={{ fontWeight: '600', flexShrink: 1 }}>모임방과 배틀 보기</T><Icon name="next" size={15} color={TONE.burn.sub} width={2.6} /></View></View><Art name="team" size={tight ? 92 : 122} style={{ marginRight: -10, alignSelf: 'flex-end' }} /></Pressable>
    {rooms.length > 0 && <View style={{ paddingBottom: 24, marginTop: -16 }}><Chips>{rooms.map(r => <Chip key={r.id} label={r.name} onPress={() => nav.navigate('Room', { id: r.id })} />)}</Chips></View>}
  </Block>;
}
type Top = () => void;
/** 끝없이 이어지는 목록. 웹의 FlatList는 되풀이되는 움직임(하루가 숨 쉬는 것 등)이 있으면 다음 줄을 그리지 않아서, 웹에서는 그냥 이어 붙인다 */
function Feed({ ref, items, head, blank, foot, row, pull, onPull }: { ref: React.Ref<Top>; items: PostItem[]; head: React.ReactElement; blank: React.ReactElement | null; foot: React.ReactElement | null; row: (p: PostItem) => React.ReactElement; pull: boolean; onPull: () => void }) {
  const flat = React.useRef<FlatList<PostItem>>(null), box = React.useRef<React.ComponentRef<typeof ScrollView>>(null);
  React.useImperativeHandle(ref, () => () => { flat.current?.scrollToOffset({ offset: 0, animated: false }); box.current?.scrollTo({ y: 0, animated: false }); }, []);
  if (Platform.OS === 'web') return <ScrollView ref={box} showsVerticalScrollIndicator={false} scrollEventThrottle={100} onScroll={e => { const { contentOffset: o, contentSize: c, layoutMeasurement: l } = e.nativeEvent; if (o.y + l.height * 2 > c.height) community.more(); }}>{head}{blank}{items.map((p, i) => <View key={p.id} style={{ paddingTop: i ? 38 : 0 }}>{row(p)}</View>)}{foot}</ScrollView>;
  return <FlatList ref={flat} data={items} keyExtractor={p => p.id} ListHeaderComponent={head} ListEmptyComponent={blank ?? undefined} ListFooterComponent={foot ?? undefined} showsVerticalScrollIndicator={false} refreshControl={<RefreshControl refreshing={pull} onRefresh={onPull} tintColor={C.ink} />} onEndReachedThreshold={0.8} onEndReached={() => { community.more(); }} initialNumToRender={4} windowSize={7} ItemSeparatorComponent={() => <View style={{ height: 38 }} />} renderItem={({ item }) => row(item)} />;
}
const pickAsk = (topic: TopicId | '', skip = 0) => { const base = askOfDay(ymd()); const list = ASKS.map((_, i) => (base + i) % ASKS.length).filter(i => !topic || ASKS[i].topic === topic); return list[skip % list.length]; };
export function Community() {
  const nav = useNav(); const i = useSafeAreaInsets(); const { width } = useWindowDimensions(); const focus = useIsFocused(); const f = useFeed(); const st = useStore(); const ok = st.communityOk && !!st.nick; const young = !!st.profile && st.profile.age < 18;
  const [look, setLook] = useState(false); const [pull, setPull] = useState(false); const [mine, setMine] = useState<'' | 'menu' | 'nick' | 'rules' | 'help'>(''); const acts = useActs(); const list = React.useRef<Top>(null);
  // 글을 쓰고 돌아왔거나 1분이 지났으면 새로 불러온다. 잠깐 글을 보고 온 것이면 읽던 자리를 지킨다
  useFocusEffect(useCallback(() => { if (young) return; const s = useFeed.getState(); if (s.fresh) { useFeed.setState({ fresh: '' }); list.current?.(); community.load(); } else if (!s.items || s.msg || Date.now() - s.at > 60000) community.load(); }, [young]));
  const write = (ask: number | null, topic?: TopicId) => acts.need(() => { const d = useFeed.getState().draft; useFeed.setState({ draft: ask !== null ? { ...d, ask, topic: ASKS[ask].topic } : d.body || d.image ? d : { ...emptyDraft(), topic: topic || 'free' } }); nav.navigate('WritePost'); });
  if (young) return <Screen><D size={30}>함께하기는{'\n'}만 18세부터 쓸 수 있어요</D><T c={C.sub}>기록과 통계는 그대로 쓸 수 있어요.</T><Art name="hi" size={200} style={{ alignSelf: 'center', marginTop: 20 }} /></Screen>;
  if (!ok && !look && online()) return <ScrollView keyboardShouldPersistTaps="handled" style={{ backgroundColor: C.white }} contentContainerStyle={{ paddingBottom: 28 }}>{focus && <StatusBar style="dark" />}<Block tone="mood" style={{ paddingTop: i.top + 26, paddingBottom: 0, gap: 0, flexDirection: 'row', alignItems: 'flex-end' }}><View style={{ flex: 1, paddingBottom: 40 }}><D size={width < 360 ? 28 : 34} accessibilityRole="header">반가워요{'\n'}뭐라고{'\n'}부를까요?</D></View><Art name="hi" size={width < 360 ? 128 : 172} bob style={{ marginRight: -10, marginBottom: 14 }} /></Block><View style={{ backgroundColor: C.white, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28 }}><View style={[WIDE, { paddingHorizontal: 20, paddingTop: 26, gap: 18 }]}><Join onDone={() => {}} onSkip={() => setLook(true)} /></View></View></ScrollView>;
  const items = f.items ?? []; const none = !!f.items && !items.length; const askNo = pickAsk(f.topic); const ask = ASKS[askNo];
  const head = <View>
    <View style={[WIDE, { flexDirection: 'row', alignItems: 'center', paddingLeft: 20, paddingRight: 12, paddingBottom: 10, paddingTop: 8 }]}><D size={25} accessibilityRole="header" style={{ flex: 1 }}>함께</D><Pressable accessibilityRole="button" accessibilityLabel="내 별명과 규칙" onPress={() => { tap(); if (ok) setMine('menu'); else acts.need(() => {}); }} style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}>{ok ? <Avatar name={f.me?.nick ?? st.nick} tag={f.me?.tag} size={40} /> : <Icon name="me" size={26} color={C.ink} width={2.2} />}</Pressable></View>
    <Rooms />
    <View style={[WIDE, { paddingHorizontal: 20, paddingVertical: 16 }]}><Chips><Chip label="전체" on={!f.topic && !f.mine} onPress={() => community.pick('')} />{TOPICS.map(t => <Chip key={t} label={TOPIC[t].name} on={f.topic === t && !f.mine} onPress={() => community.pick(t)} />)}{ok && <Chip label="내 글" on={f.mine} onPress={() => community.pick('', true)} />}</Chips></View>
    {!f.items && <View style={{ paddingVertical: 70 }}><ActivityIndicator color={C.ink} accessibilityLabel="글을 불러오는 중" /></View>}
    {!!f.items && items.length > 0 && !f.mine && !items.some(p => p.mine && p.ask === askNo) && <View style={[WIDE, { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 20, paddingBottom: 30, paddingTop: 4, gap: 4 }]}><Art name={f.topic ? TOPIC[f.topic].art : 'think'} size={92} /><Pressable accessibilityRole="button" accessibilityLabel={`오늘의 질문. ${flat(ask.q)} 답하기`} onPress={() => { tap(); write(askNo); }} style={({ pressed }) => ({ flex: 1, borderRadius: 26, backgroundColor: TONE.mood.bg, paddingHorizontal: 18, paddingVertical: 14, gap: 5, opacity: pressed ? 0.8 : 1 })}><View style={{ position: 'absolute', left: -5, top: 34, width: 16, height: 16, borderRadius: 3, backgroundColor: TONE.mood.bg, transform: [{ rotate: '45deg' }] }} /><D size={19} c={C.ink}>{ask.q}</D><View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><T v="sub" c={TONE.mood.sub} style={{ fontWeight: '700' }}>답하기</T><Icon name="next" size={14} color={TONE.mood.sub} width={2.8} /></View></Pressable></View>}
  </View>;
  const blank = f.msg ? <View style={[WIDE, { alignItems: 'center', padding: 24, gap: 12 }]}><Art name="empty" size={150} /><D size={22} c={C.ink}>불러오지 못했어요</D><T c={C.sub} style={{ textAlign: 'center' }}>{f.msg}</T><Btn title="다시 불러오기" onPress={() => { useFeed.setState({ items: null }); community.load(); }} /></View>
    : f.mine ? <View style={[WIDE, { padding: 20, gap: 12 }]}><Art name="plan" size={150} bob /><D size={28} c={C.ink}>아직 쓴 글이 없어요</D><T c={C.sub}>오늘 있었던 작은 일부터 적어 보세요.</T><Btn title="글쓰기" icon="pen" onPress={() => write(null)} /></View>
    : <Block tone="mood" style={{ paddingTop: 34, paddingBottom: 40, gap: 14 }}><T v="strong" c={TONE.mood.sub}>하루가 묻는 오늘의 질문</T><D size={width < 360 ? 29 : 36} accessibilityRole="header">{ask.q}</D><Art name={f.topic ? TOPIC[f.topic].art : 'think'} size={width < 360 ? 170 : 214} bob style={{ alignSelf: 'flex-end', marginTop: -14, marginBottom: 4 }} /><Btn title="첫 글로 답하기" icon="pen" onPress={() => write(askNo)} /><T v="sub" style={{ textAlign: 'center' }}>아직 올라온 글이 없어요. 첫 글을 기다려요.</T>
      <View style={{ gap: 0, marginTop: 14 }}><D size={20} style={{ marginBottom: 6 }}>이런 이야기는 어때요?</D>{[1, 2, 3].map(k => (f.topic ? pickAsk('', k * 3) : pickAsk('', k))).filter((n, k, a) => n !== askNo && a.indexOf(n) === k).map(n => <Pressable key={n} accessibilityRole="button" onPress={() => { tap(); write(n); }} style={({ pressed }) => ({ minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 })}><View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: TONE.mood.sub }} /><T v="strong" style={{ flex: 1 }}>{flat(ASKS[n].q)}</T><Icon name="next" size={18} color={TONE.mood.sub} width={2.4} /></Pressable>)}</View></Block>;
  return <View style={{ flex: 1, paddingTop: i.top, backgroundColor: none && !f.msg && !f.mine ? TONE.mood.bg : C.ground }}>{focus && <StatusBar style="dark" />}<View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: i.top + 300, backgroundColor: C.ground }} />
    <Feed ref={list} items={items} head={<View style={{ backgroundColor: C.ground }}>{head}</View>} blank={none ? blank : null} pull={pull} onPull={() => { setPull(true); community.load().finally(() => setPull(false)); }}
      foot={items.length ? <View style={{ paddingTop: 34, paddingBottom: 96, alignItems: 'center' }}>{f.next ? <ActivityIndicator color={C.ink} accessibilityLabel="더 불러오는 중" /> : <T v="sub">여기까지 다 봤어요</T>}</View> : null}
      row={p => <PostView p={p} onOpen={() => nav.navigate('Post', { id: p.id })} onMenu={() => acts.setMenu(target(p, 'post'))} onHeart={() => acts.heart(p)} onTake={() => acts.setTake(p)} />} />
    {items.length > 0 && <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 16 }}><View pointerEvents="box-none" style={[WIDE, { paddingHorizontal: 16, alignItems: 'flex-end' }]}>{width < 360 ? <Pressable accessibilityRole="button" accessibilityLabel="글쓰기" onPress={() => { tap(); write(null, f.topic || undefined); }} style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 18px rgba(23,24,26,.24)' }}><Icon name="pen" size={23} color={C.white} width={2.2} /></Pressable> : <Btn title="글쓰기" icon="pen" onPress={() => write(null, f.topic || undefined)} style={{ minHeight: 54, boxShadow: '0 6px 18px rgba(23,24,26,.24)' }} />}</View></View>}
    {acts.sheets}
    <Sheet open={!!mine} onClose={() => setMine('')} title={mine === 'nick' ? '새 별명을 정해주세요' : mine === 'rules' ? '커뮤니티 규칙' : mine === 'help' ? '도움받을 곳' : undefined}>
      {mine === 'menu' && <><View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}><Avatar name={f.me?.nick ?? st.nick} tag={f.me?.tag} size={76} /><View style={{ flex: 1 }}><D size={28} c={C.ink}>{f.me?.nick ?? st.nick}</D>{!!f.me && <T v="sub">번호 {f.me.tag}</T>}</View></View><View><Row title="별명 바꾸기" onPress={() => setMine('nick')} /><Row title="내가 쓴 글" onPress={() => { setMine(''); community.pick('', true); }} /><Row title="커뮤니티 규칙" onPress={() => setMine('rules')} /><Row last title="마음이 힘들 때 도움받을 곳" onPress={() => setMine('help')} /></View></>}
      {mine === 'nick' && <Join edit onDone={() => setMine('')} />}
      {mine === 'rules' && <><Rules /><T v="sub">{privacy()}</T></>}
      {mine === 'help' && <><T>혼자 견디지 않아도 돼요. 하루 언제든 전화로 이야기할 수 있어요.</T><Helplines /></>}
      {mine !== 'nick' && <Btn title="닫기" kind="soft" onPress={() => setMine('')} />}
    </Sheet>
  </View>;
}

// ---- 글과 댓글 ----
export function Post() {
  const { id } = useRoute<RouteProp<Stack, 'Post'>>().params; const nav = useNav(); const i = useSafeAreaInsets(); const [p, setP] = useState<PostItem | null>(() => useFeed.getState().items?.find(x => x.id === id) ?? null); const [list, setList] = useState<CommentItem[] | null>(null); const [msg, setMsg] = useState(''); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [care, setCare] = useState<Care | null>(null);
  const end = React.useRef<ScrollViewInstance>(null);
  const load = useCallback(() => community.open(id).then(r => { setP(r.post); setList(r.comments); setMsg(''); patchPost(id, () => r.post); }).catch(e => setMsg(e instanceof Error ? e.message : '불러오지 못했어요.')), [id]); useEffect(() => { load(); }, [load]);
  const acts = useActs((x, all) => { if (x.kind === 'post' || (all && x.author === p?.author)) nav.goBack(); else load(); }, f => setP(x => x && f(x)));
  const send = () => acts.need(async () => { setBusy(true); try { const r = await community.comment(id, text.trim()); if (r.care) setCare(r.care); else if (r.comments) { setTimeout(() => end.current?.scrollToEnd({ animated: true }), 120); setText(''); setList(r.comments); const n = r.comments.length; setP(x => x && { ...x, comments: n }); patchPost(id, x => ({ ...x, comments: n })); } } catch (e) { fail(e); } finally { setBusy(false); } });
  const on = !!text.trim() && !busy;
  return <Screen scrollRef={end} title="" big={false} footer={p && !msg ? <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, backgroundColor: C.soft, borderRadius: 28, paddingLeft: 20, paddingRight: 6, paddingVertical: 6 }}><TextInput accessibilityLabel="댓글 쓰기" placeholder="따뜻한 한마디를 남겨주세요" placeholderTextColor={C.faint} value={text} onChangeText={setText} maxLength={200} multiline style={[{ flex: 1, minWidth: 0, fontFamily: FONT, fontSize: 16, lineHeight: 22, color: C.ink, paddingVertical: 11, maxHeight: 112, minHeight: 44 }, Platform.OS === 'web' && ({ outlineStyle: 'none', fieldSizing: 'content' } as object)]} /><Pressable accessibilityRole="button" accessibilityLabel="댓글 올리기" aria-disabled={!on} disabled={!on} onPress={() => { tap(); send(); }} style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.soft2 }}>{busy ? <ActivityIndicator color={C.ink} /> : <Icon name="send" size={20} color={on ? C.white : C.faint} width={2.2} />}</Pressable></View> : undefined}>
    {msg ? <View style={{ alignItems: 'center', gap: 12, paddingTop: 40 }}><Art name="empty" size={160} /><T c={C.sub} style={{ textAlign: 'center' }}>{msg}</T><Btn title="돌아가기" kind="soft" onPress={() => nav.goBack()} /></View> : !p ? <ActivityIndicator color={C.ink} style={{ marginTop: 80 }} accessibilityLabel="글을 불러오는 중" /> : <>
      <View style={{ marginHorizontal: -20 }}><PostView p={p} full onMenu={() => acts.setMenu(target(p, 'post'))} onHeart={() => acts.heart(p)} onTake={() => acts.setTake(p)} /></View>
      <View style={{ height: 10, backgroundColor: C.soft, marginHorizontal: -20 }} />
      <D size={20} c={C.ink} accessibilityRole="header">{list?.length ? `댓글 ${list.length}개` : '댓글'}</D>
      {!list ? <ActivityIndicator color={C.ink} accessibilityLabel="댓글을 불러오는 중" /> : !list.length ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Art name="peek" size={84} /><T c={C.sub} style={{ flex: 1 }}>아직 댓글이 없어요. 첫 한마디가 큰 힘이 돼요.</T></View>
        : <View style={{ gap: 20 }}>{list.map(c => <View key={c.id} style={{ flexDirection: 'row', gap: 11 }}><Avatar name={c.nick} tag={c.tag} size={36} /><View style={{ flex: 1, gap: 2, paddingTop: 1 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Name nick={c.nick} tag={c.tag} size={15} />{c.writer && <T v="tiny" c={TONE.mood.sub} style={{ fontWeight: '700' }}>글쓴이</T>}<T v="tiny">{ago(c.created)}</T></View><T>{c.body}</T></View><View style={{ marginTop: -8, marginRight: -10 }}><IconBtn name="more" label={`${c.nick} 님의 댓글 더 보기`} color={C.faint} onPress={() => acts.setMenu(target(c, 'comment'))} /></View></View>)}</View>}
    </>}
    {acts.sheets}<CareSheet care={care} onClose={() => setCare(null)} /><View style={{ height: i.bottom ? 0 : 4 }} />
  </Screen>;
}

// ---- 글쓰기 ----
type Pick = { kind: 'meal'; date: string; slot: Slot } | { kind: 'workout'; id: string };
export function WritePost() {
  const q = useRoute<RouteProp<Stack, 'WritePost'>>().params; const nav = useNav(); const st = useStore(); const d = useFeed(s => s.draft); const set = (x: Partial<typeof d>) => useFeed.setState(s => ({ draft: { ...s.draft, ...x } })); const { need, sheet } = useJoin();
  const [pick, setPick] = useState<Pick | null>(q?.date && q.slot ? { kind: 'meal', date: q.date, slot: q.slot } : null); const [open, setOpen] = useState<'' | 'photo' | 'record'>(''); const [busy, setBusy] = useState(false); const [care, setCare] = useState<Care | null>(null); const [ratio, setRatio] = useState(1); const today = ymd();
  useEffect(() => { if (q?.date) set({ topic: 'meal' }); }, []);
  const meal: Meal | undefined = pick?.kind === 'meal' ? st.meals[pick.date]?.[pick.slot] : undefined; const work = pick?.kind === 'workout' ? st.workouts.find(w => w.id === pick.id) : undefined;
  const recent = useMemo(() => Array.from({ length: 7 }, (_, k) => addDays(today, -k)).map(date => ({ date, meals: SLOTS.filter(s => st.meals[date]?.[s.id]?.foods.length), works: st.workouts.filter(w => w.date === date) })).filter(x => x.meals.length || x.works.length), [st.meals, st.workouts, today]);
  const photo = async (from: 'camera' | 'library' | 'record') => { setOpen(''); try { const r = from === 'record' ? await photoFromRecord(meal!.photo!) : await photoForPost(from); if (r === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 하루끼니의 카메라 권한을 켜 주세요.'); if (r) set({ image: r }); } catch { toast('사진을 불러오지 못했어요'); } };
  const ready = !!d.body.trim() || !!d.image || !!meal?.foods.length || !!work;
  const go = () => need(async () => {
    setBusy(true);
    try { // 먹은 양을 1회 분량으로 바꿔 보낸다. 날짜, 시간, 메모, 태운 열량은 보내지 않는다
      const foods = meal?.foods.map(f => ({ name: f.name, brand: f.brand, serving: f.qty === 1 ? f.serving : amountText(f, f.qty), ...Object.fromEntries((['kcal', 'carb', 'protein', 'fat', 'sugar', 'sodium'] as const).map(k => [k, Math.round(f[k] * f.qty * 10) / 10])) as Record<'kcal' | 'carb' | 'protein' | 'fat' | 'sugar' | 'sodium', number> }));
      const r = await community.add({ topic: d.topic, body: d.body.trim(), ask: d.ask, image: d.image || undefined, meal: foods?.length && pick?.kind === 'meal' ? { slot: pick.slot, foods } : undefined, workout: work && { name: work.name, minutes: work.minutes } });
      if (r.care) return setCare(r.care); useFeed.setState({ draft: emptyDraft(), fresh: r.post?.id ?? '1', topic: '', mine: false }); if (r.note) await alert('글을 올렸어요', r.note); else toast('글을 올렸어요'); nav.goBack();
    } catch (e) { fail(e); } finally { setBusy(false); }
  });
  const ask = d.ask !== null ? ASKS[d.ask] : null; const choose = (x: Pick) => { setPick(x); setOpen(''); if (d.topic === 'free') set({ topic: x.kind === 'meal' ? 'meal' : 'workout' }); };
  return <Screen title="글쓰기" big={false} footer={<>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}><Chip label={d.image ? '사진 바꾸기' : '사진'} icon="camera" onPress={() => setOpen('photo')} /><Chip label="기록 붙이기" icon="plus" onPress={() => setOpen('record')} /><View style={{ flex: 1 }} /><T v="sub" accessibilityLabel={`500자 중 ${d.body.length}자`}>{d.body.length}/500</T></View>
    <Btn title="올리기" busy={busy} off={!ready} onPress={go} /></>}>
    <Chips>{TOPICS.map(t => <Chip key={t} label={TOPIC[t].name} on={d.topic === t} onPress={() => set({ topic: t })} />)}</Chips>
    {ask && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: TONE.mood.bg, marginHorizontal: -20, paddingLeft: 20, paddingRight: 9, paddingVertical: 14 }}><D size={20} c={C.ink} style={{ flex: 1 }}>{flat(ask.q)}</D><IconBtn name="x" label="질문 빼기" color={TONE.mood.sub} onPress={() => set({ ask: null })} /></View>}
    <TextInput accessibilityLabel="글 내용" autoFocus={!q?.date} multiline maxLength={500} value={d.body} onChangeText={x => set({ body: x })} placeholder={ask?.hint ?? { meal: '오늘 뭐 먹었어요?', workout: '오늘은 어떻게 움직였나요?', recipe: '재료와 만드는 법을 알려주세요', worry: '혼자 고민하지 말고 물어보세요', free: '오늘은 어떤 하루였나요?' }[d.topic]} placeholderTextColor={C.faint} style={[{ fontFamily: FONT, fontSize: 19, lineHeight: 30, color: C.ink, minHeight: d.image ? 96 : 170, padding: 0, textAlignVertical: 'top' }, Platform.OS === 'web' && ({ outlineStyle: 'none', fieldSizing: 'content', wordBreak: 'keep-all', overflowWrap: 'anywhere' } as object)]} />
    {!!d.image && <View style={{ marginHorizontal: -20 }}><Image source={{ uri: `data:image/jpeg;base64,${d.image}` }} accessibilityLabel="올릴 사진" onLoad={e => { const s = e.nativeEvent.source; if (s?.width && s.height) setRatio(Math.min(1.6, Math.max(0.8, s.width / s.height))); }} style={{ width: '100%', aspectRatio: ratio, backgroundColor: C.soft }} /><View style={{ position: 'absolute', right: 12, top: 12 }}><IconBtn name="x" label="사진 빼기" bg={C.white} onPress={() => set({ image: '' })} /></View></View>}
    {(!!meal?.foods.length || !!work) && <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Art name={pick?.kind === 'meal' ? `o_${pick.slot}` : 'o_shoe'} size={62} /><View style={{ flex: 1 }}><T v="strong" numberOfLines={2}>{meal ? meal.foods.map(f => f.name).join(', ') : work!.name}</T><T v="sub">{meal ? `${comma(sum(meal.foods).kcal)}kcal, 다른 사람이 담을 수 있어요` : `${work!.minutes}분`}</T></View><IconBtn name="x" label="붙인 기록 빼기" color={C.sub} onPress={() => setPick(null)} /></View>}
    <T v="sub">얼굴이나 개인정보가 보이지 않는지 확인해주세요. 날짜, 메모, 몸무게는 함께 올라가지 않아요.</T>
    <Sheet open={open === 'photo'} onClose={() => setOpen('')} title="어떤 사진을 올릴까요?"><View style={{ gap: 8 }}>{!!meal?.photo && <Btn title="식사 기록에 있는 사진" icon="diary" kind="soft" onPress={() => photo('record')} style={{ justifyContent: 'flex-start' }} />}<Btn title="사진 찍기" icon="camera" kind="soft" onPress={() => photo('camera')} style={{ justifyContent: 'flex-start' }} /><Btn title="앨범에서 고르기" icon="image" kind="soft" onPress={() => photo('library')} style={{ justifyContent: 'flex-start' }} /></View><T v="sub">음식, 운동 기구, 풍경 사진이 좋아요. 얼굴이나 몸매가 보이는 사진은 올릴 수 없어요.</T></Sheet>
    <Sheet open={open === 'record'} onClose={() => setOpen('')} title={'어떤 기록을\n붙일까요?'}>{recent.length ? recent.map(x => <View key={x.date}><T v="sub" style={{ fontWeight: '700', marginBottom: 2 }}>{x.date === today ? '오늘' : label(x.date)}</T>{x.meals.map(s => { const m = st.meals[x.date]![s.id]!; return <Row key={s.id} title={s.name} sub={m.foods.map(f => f.name).join(', ')} right={`${comma(sum(m.foods).kcal)}kcal`} onPress={() => choose({ kind: 'meal', date: x.date, slot: s.id })} />; })}{x.works.map(w => <Row key={w.id} title={w.name} right={`${w.minutes}분`} onPress={() => choose({ kind: 'workout', id: w.id })} />)}</View>) : <View style={{ alignItems: 'center', gap: 8 }}><Art name="plan" size={140} /><T c={C.sub}>최근 7일 동안 남긴 기록이 없어요.</T></View>}</Sheet>
    {sheet}<CareSheet care={care} onClose={() => setCare(null)} />
  </Screen>;
}
