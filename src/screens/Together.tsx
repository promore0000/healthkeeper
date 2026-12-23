import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { StatusBar } from 'expo-status-bar';
import { useFocusEffect, useRoute, type RouteProp } from '@react-navigation/native';
import { canReward, cleanCode, COLORS, coopGoal, crowd, finishOf, hexOf, kindOf, KINDS, MODES, outcome, rankOf, reward, showCode, solo, SOLO_COIN, teamAvg, TEAMS, total, type BattleKind, type BattleMode } from '../lib/battle';
import { addDays, monday, parse, range, WEEK, ymd } from '../lib/date';
import { copyCode, daysLeft, invite, rooms, syncRooms, valueOn, type Battle, type Member, type RoomCard, type RoomInfo, type Sticker } from '../services/rooms';
import { useNav, type Stack } from '../nav'; import { useStore } from '../store';
import { alert, Bar, Block, Btn, Card, Chip, Chips, confirm, Count, D, DeepCard, Field, IconBtn, Option, Row, Screen, Section, Sheet, T, tap, toast, useTone } from '../ui/kit';
import { Art, isStill, useTween } from '../ui/fx'; import { Icon, type IconName } from '../ui/Icon'; import { Keepy, type Mood } from '../ui/Keepy'; import type { ArtName } from '../ui/art'; import { C, TONE, type ToneName } from '../ui/theme';

/** 방 색에 맞는 화면 색 */
const ROOM_TONE: Record<string, ToneName> = { yellow: 'eat', orange: 'eat', pink: 'body', sky: 'water', mint: 'burn', lilac: 'mood', white: 'dark', navy: 'night' };
const toneOf = (color: string): ToneName => ROOM_TONE[color] ?? 'mood';
const STICKERS: { id: Sticker; art: ArtName; text: string }[] = [{ id: 'clap', art: 'cheer', text: '짝짝짝' }, { id: 'star', art: 'o_star', text: '오늘 멋져요' }, { id: 'heart', art: 'o_heart', text: '고마워요' }, { id: 'water', art: 'o_water', text: '물 한잔해요' }, { id: 'walk', art: 'walk', text: '같이 걸어요' }, { id: 'rest', art: 'sofa', text: '푹 쉬어요' }];
const won = (n: number) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
const fail = (e: unknown) => alert('잠시만요', (e as Error)?.message || '잠시 후 다시 해주세요.');
const adult = () => (useStore.getState().profile?.age ?? 0) >= 18;
const light = (t: ToneName) => TONE[t].on === C.white;

/** 색 면 맨 위의 뒤로 가기 줄 */
function Top({ title, right }: { title?: string; right?: React.ReactNode }) {
  const nav = useNav(); const i = useSafeAreaInsets();
  return <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 48, marginTop: i.top + 6, marginHorizontal: -11 }}><IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} /><T v="strong" accessibilityRole="header" style={{ flex: 1, textAlign: 'center', fontSize: 17 }} numberOfLines={1}>{title}</T>{right ?? <View style={{ width: 44 }} />}</View>;
}

// ---- 달리는 길 ----
interface Runner { id: string; at: number; name: string; color?: string; me?: boolean; /** 3D 그림으로 달린다 */ art?: boolean; ghost?: boolean; /** 팀끼리 무리를 짓고 길의 양쪽에 나눠 선다 */ team?: number }
/** 길 위의 자리. t는 0(출발)에서 1(결승선). 멀어질수록 좁고 작아진다 */
const spot = (t: number, W: number, H: number) => { const k = 1 - 0.46 * t; return { x: W / 2 + Math.cos(Math.min(1, Math.max(0, t)) * Math.PI * 2) * Math.min(W, 620) * 0.27 * k, y: H - 34 - t * (H - 118), k }; };
function Legs({ size }: { size: number }) {
  return <Svg width={size} height={size * 0.34} viewBox="0 0 120 41" style={{ position: 'absolute', bottom: -size * 0.1 }}><G stroke={C.ink} strokeWidth={13} strokeLinecap="round" fill="none"><Path d="M46 4L30 20M76 4l12 18" /><Path d="M30 20l-13-3M88 26h13" strokeWidth={17} /></G></Svg>;
}
function Dash({ r, size, delay }: { r: Runner; size: number; delay: number }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (isStill() || r.ghost) return; const n = Platform.OS !== 'web'; const t = (to: number) => Animated.timing(y, { toValue: to, duration: 240, easing: Easing.inOut(Easing.quad), useNativeDriver: n });
    const l = Animated.loop(Animated.sequence([t(1), t(0)])); const id = setTimeout(() => l.start(), delay); return () => { clearTimeout(id); l.stop(); };
  }, [y, delay, r.ghost]);
  return <Animated.View style={{ width: size, height: size, opacity: r.ghost ? 0.6 : 1, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.07] }) }] }}>{r.art ? <Art name="run" size={size} /> : <><Legs size={size} /><View style={{ zIndex: 1 }}><Keepy size={size} mood={r.me ? 'great' : 'good'} color={hexOf(r.color)} /></View></>}</Animated.View>;
}
function Pack({ at, who, W, H, side, names }: { at: number; side: number; who: Runner[]; W: number; H: number; /** 이름표만 그린다. 앞선 하루에 이름이 가리지 않게 맨 위 층에 따로 놓는다 */ names?: boolean }) {
  const t = useTween(at, 1100, 0); const p = spot(t, W, H); const max = side ? (W < 360 ? 2 : 3) : W < 360 ? 3 : 5; const show = who.slice(0, max); const base = who.some(w => w.art) ? 124 : 78; const size = Math.max(44, Math.round(base * p.k)); const gap = size * 0.72;
  const wide = size + (show.length - 1) * gap; const left = Math.min(W - wide - 14, Math.max(8, p.x - wide / 2 + side * (who.some(w => w.art) ? size * (side > 0 ? 0.42 : 0.06) : wide / 2 + 5))); const more = who.length - show.length;
  // 내가 가운데, 나머지는 양옆에 선다
  const seat = show.map((_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2)); const lo = Math.min(...seat); const label = show.length === 1 ? show : show.filter(w => w.me);
  return <View pointerEvents="none" style={{ position: 'absolute', left, top: p.y - size * 0.98, width: wide, height: size }}>
    {names ? <>{label.map(w => <View key={w.id} style={{ position: 'absolute', ...(w.me ? { top: size + 5 } : { bottom: size + (w.art ? 0 : 1) }), left: (seat[show.indexOf(w)] - lo) * gap + size / 2 - 60, width: 120, alignItems: 'center' }}><View style={{ backgroundColor: w.me ? C.ink : C.white, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 2 }}><T v="tiny" c={w.me ? C.white : C.ink} numberOfLines={1} style={{ fontWeight: '700' }}>{w.name}</T></View></View>)}
      {more > 0 && <View style={{ position: 'absolute', right: -8, top: -10, backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 2 }}><T v="tiny" c={C.ink} style={{ fontWeight: '700' }}>{`+${more}`}</T></View>}</>
      : show.map((w, i) => <View key={w.id} style={{ position: 'absolute', left: (seat[i] - lo) * gap, top: i ? -size * 0.08 : 0, zIndex: show.length - i }}><Dash r={w} size={size} delay={i * 90} /></View>)}
  </View>;
}
const Tree = ({ x, y, k, fill }: { x: number; y: number; k: number; fill: string }) => <G><Path d={`M${x} ${y}v${-30 * k}`} stroke="#B98A56" strokeWidth={7 * k} strokeLinecap="round" /><Path d={`M${x} ${y - 84 * k}c${20 * k} 0 ${27 * k} ${18 * k} ${22 * k} ${32 * k}c${10 * k} ${18 * k} ${-6 * k} ${30 * k} ${-22 * k} ${30 * k}s${-32 * k} ${-12 * k} ${-22 * k} ${-30 * k}c${-5 * k} ${-14 * k} ${2 * k} ${-32 * k} ${22 * k} ${-32 * k}z`} fill={fill} /></G>;
/** 하루들이 달리는 큰 그림. 굽은 길 하나를 화면 끝까지 그린다 */
function Track({ runners, H = 400, label }: { runners: Runner[]; H?: number; label: string }) {
  const [W, setW] = useState(0); const t = useTone(); const win = useWindowDimensions().width; const teams = runners.some(r => r.team !== undefined) ? [0, 1] : [undefined]; const packs = W ? teams.flatMap(k => crowd(runners.filter(r => r.team === k)).map(p => ({ ...p, side: k === undefined ? 0 : k ? 1 : -1 }))) : [];
  // 굽은 곳에서 길이 가늘어지지 않게 나아가는 방향과 직각으로 폭을 준다
  const side = (s: number) => Array.from({ length: 49 }, (_, i) => { const u = -0.2 + i * 0.0253, p = spot(u, W, H), q = spot(u + 0.01, W, H); const dx = q.x - p.x, dy = q.y - p.y, l = Math.hypot(dx, dy) || 1, w = s * Math.min(W, 460) * 0.12 * p.k; return `${(p.x - dy / l * w).toFixed(1)} ${(p.y + dx / l * w).toFixed(1)}`; });
  const mid = Array.from({ length: 41 }, (_, i) => { const p = spot(-0.2 + i * 0.0297, W, H); return `${p.x.toFixed(1)} ${p.y.toFixed(1)}`; });
  const end = spot(1, W, H); const g = Math.min(W, 460) * 0.12 * end.k + 8; const top = end.y - 62;
  return <View accessible accessibilityRole="image" accessibilityLabel={label} onLayout={e => setW(e.nativeEvent.layout.width)} style={{ height: H, marginHorizontal: -20 - Math.max(0, (win - 620) / 2), overflow: 'hidden' }}>
    {W > 0 && <><Svg width={W} height={H} style={{ position: 'absolute' }}>
      <G fill={t.deep}><Ellipse cx={W * 0.12} cy={H * 0.5} rx={W * 0.36} ry={H * 0.13} /><Ellipse cx={W * 0.95} cy={H * 0.33} rx={W * 0.32} ry={H * 0.12} /><Ellipse cx={W * 0.98} cy={H * 0.86} rx={W * 0.3} ry={H * 0.13} /></G>
      <Tree x={W * 0.1} y={H * 0.36} k={0.72} fill="#5FBF8F" /><Tree x={W * 0.03} y={H * 0.41} k={0.56} fill="#8ED6A8" /><Tree x={W * 0.87} y={H * 0.36} k={0.8} fill="#8ED6A8" /><Tree x={W * 0.96} y={H * 0.3} k={0.55} fill="#5FBF8F" /><Tree x={W * 0.13} y={H * 0.8} k={1.05} fill="#8ED6A8" /><Tree x={W * 0.93} y={H * 0.93} k={0.95} fill="#5FBF8F" />
      <Path d={`M${side(-1).join('L')}L${side(1).reverse().join('L')}Z`} fill="#F4E7CB" stroke="#F4E7CB" strokeWidth={5} strokeLinejoin="round" /><Path d={`M${mid.join('L')}`} stroke="#D9C598" strokeWidth={4} strokeDasharray="13 15" strokeLinecap="round" fill="none" />
      <G stroke="#FFFFFF" strokeWidth={5} strokeLinecap="round"><Path d={`M${end.x - g} ${end.y + 6}V${top}M${end.x + g} ${end.y + 6}V${top}`} /></G><Rect x={end.x - g - 4} y={top - 4} width={g * 2 + 8} height={24} rx={6} fill="#FFFFFF" />
      {Array.from({ length: 16 }, (_, i) => { const c = (g * 2) / 8; const a = i % 8, b = i > 7 ? 1 : 0; return (a + b) % 2 ? null : <Rect key={i} x={end.x - g + a * c} y={top + b * 8} width={c} height={8} fill={C.ink} />; })}
    </Svg>{[false, true].map(names => packs.map(p => <Pack key={`${names}${p.side}${p.who.map(w => w.id).sort()[0]}`} {...p} W={W} H={H} names={names} />))}</>}
  </View>;
}

// ---- 지난주의 나와 겨루기 ----
function Solo() {
  const st = useStore(); const [k, setK] = useState<BattleKind>('days'); const today = ymd(); const r = solo(k, today, valueOn); const K = kindOf(k); const key = `battle:solo:${addDays(monday(today), -7)}`;
  const last = solo('days', addDays(monday(today), -1), valueOn).me; const claim = last > 0 && !st.coins.some(c => c.key === key); const none = !r.lastTotal;
  const say = none ? '지난주 기록이 없어서 이번 주가 첫 기준이 돼요. 한 칸씩 가봐요.' : r.me >= r.lastTotal ? '지난주에 온 만큼 벌써 왔어요. 남은 날은 편하게 이어가요.' : r.me >= r.ghost ? '지난주 이맘때만큼 잘 가고 있어요.' : r.left ? `이번 주는 아직 ${r.left}일 남았어요. 내 속도로 가면 돼요.` : '이번 주도 여기까지 잘 왔어요. 다음 주에 또 달려요.';
  return <Block tone="burn" style={{ paddingTop: 34, paddingBottom: 30 }}>
    <View style={{ gap: 6 }}><D size={30} accessibilityRole="header">{'지난주의 나와\n겨루기'}</D><T v="sub">혼자서도 할 수 있어요. 이 기록은 휴대폰 밖으로 나가지 않아요.</T></View>
    <Chips>{KINDS.map(x => <Chip key={x.id} label={x.short} on={x.id === k} onPress={() => setK(x.id)} />)}</Chips>
    <Track label={`이번 주 ${won(r.me)}${K.unit}, 지난주 같은 요일까지 ${won(r.ghost)}${K.unit}`} runners={[...(none ? [] : [{ id: 'ghost', at: r.ghost / r.finish, name: '지난주의 나', art: true, ghost: true, team: 0 }]), { id: 'me', at: r.me / r.finish, name: '이번 주', me: true, art: true, team: none ? undefined : 1 }]} H={390} />
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}><View style={{ flex: 1.3 }}><T v="sub">이번 주</T><Count to={r.me} size={k === 'steps' ? 40 : 56} unit={K.unit} /></View>{!none && <View style={{ flex: 1, paddingBottom: 7 }}><T v="sub">{`지난주 ${WEEK[parse(today).getDay()]}요일까지`}</T><D size={22}>{`${won(r.ghost)} ${K.unit}`}</D></View>}</View>
    <T>{say}</T><T v="tiny">{k === 'steps' && !st.healthOn ? '걸음은 내 정보에서 건강 앱을 연결하면 세요. 하루 15,000걸음까지만 세요.' : `${K.hint}.`}</T>
    {claim && <DeepCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><View style={{ flex: 1, gap: 2 }}><T v="strong">지난주를 마쳤어요</T><T v="sub">{`${last}일 기록했어요`}</T></View><Btn title={`코인 ${SOLO_COIN}개 받기`} onPress={() => { if (st.earn(key, '지난주의 나와 겨루기', SOLO_COIN)) toast(`코인 ${SOLO_COIN}개를 받았어요`); }} style={{ minHeight: 48, paddingHorizontal: 16 }} /></DeepCard>}
  </Block>;
}

// ---- 방 목록 ----
function RoomBand({ r, onPress }: { r: RoomCard; onPress: () => void }) {
  const tone = toneOf(r.color); const t = TONE[tone]; const n = r.people.filter(p => p.logged).length; const b = r.battles[0]; const show = r.people.slice(0, 7);
  return <Pressable accessibilityRole="button" accessibilityLabel={`${r.name}, 오늘 ${r.people.length}명 중 ${n}명 기록${b ? ', 배틀 진행 중' : ''}`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ backgroundColor: t.bg, borderRadius: 30, padding: 20, gap: 14, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><D size={24} c={t.on} style={{ flex: 1 }} numberOfLines={1}>{r.name}</D>{b && <View style={{ backgroundColor: t.deep, borderRadius: 14, paddingHorizontal: 11, paddingVertical: 4 }}><T v="tiny" c={t.on} style={{ fontWeight: '700' }}>{b.state === 'count' ? '결과 모으는 중' : `${kindOf(b.kind).short} 배틀`}</T></View>}<Icon name="next" size={20} color={t.on} width={2.2} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>{show.map((p, i) => <View key={i} style={{ marginLeft: i ? -12 : -4 }}><Keepy size={56} mood={p.logged ? 'good' : 'soso'} color={hexOf(p.color)} /></View>)}{r.people.length > 7 && <T v="strong" c={t.on} style={{ marginLeft: 8 }}>{`+${r.people.length - 7}`}</T>}</View>
    <T v="strong" c={t.sub}>{r.people.length === 1 ? '아직 혼자예요. 친구를 불러보세요' : n === r.people.length ? '오늘 모두 기록했어요' : `오늘 ${r.people.length}명 중 ${n}명이 기록했어요`}</T>
  </Pressable>;
}
export function Together() {
  const nav = useNav(); const refs = useStore(s => s.rooms); const [cards, setCards] = useState<RoomCard[] | null>(null); const [err, setErr] = useState(''); const ok = adult();
  const load = useCallback(() => { if (!useStore.getState().rooms.length) { setCards([]); return; } setErr(''); syncRooms().then(setCards).catch(e => setErr((e as Error).message)); }, []);
  useFocusEffect(load);
  const make = () => nav.navigate('JoinRoom', { code: 'new' }), join = () => nav.navigate('JoinRoom', {});
  if (!ok) return <Screen hero={<><Block tone="mood" style={{ paddingTop: 0 }}><StatusBar style="dark" /><Top title="모임방과 배틀" /><T>모임방은 만 18세부터 쓸 수 있어요. 지난주의 나와는 지금도 겨룰 수 있어요.</T></Block><Solo /></>}>{null}</Screen>;
  if (!refs.length) return <Screen hero={<>
    <Block tone="mood" style={{ paddingTop: 0, paddingBottom: 30, gap: 14 }}><StatusBar style="dark" /><Top title="모임방과 배틀" />
      <D size={30} accessibilityRole="header">{'친구와 같이하면\n덜 심심해요'}</D><T c={TONE.mood.sub}>초대 코드를 아는 사람만 들어오는 방이에요. 서로 오늘 기록했는지 보고, 응원하고, 일주일 배틀도 해요.</T>
      <View style={{ alignItems: 'center', paddingVertical: 4 }}><Art name="team" size={196} bob /></View>
      <Btn title="방 만들기" onPress={make} /><Btn title="초대 코드로 들어가기" kind="tone" onPress={join} />
    </Block><Solo /></>}>{null}</Screen>;
  return <Screen hero={<>
    <Block tone="plain" style={{ paddingTop: 0, paddingBottom: 32 }}><StatusBar style="dark" /><Top title="모임방과 배틀" />
      {!cards && !err && <View style={{ minHeight: 170, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.ink} /></View>}
      {!!err && <><T>{err}</T>{refs.map((r, i) => <Row key={r.id} last={i === refs.length - 1} title={r.name} onPress={() => nav.navigate('Room', { id: r.id })} />)}<Btn title="다시 불러오기" kind="soft" onPress={load} /></>}
      {!err && cards?.map(r => <RoomBand key={r.id} r={r} onPress={() => nav.navigate('Room', { id: r.id })} />)}
      {refs.length < 5 ? <View style={{ flexDirection: 'row', gap: 10 }}><Btn title="방 만들기" kind="soft" onPress={make} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn title="코드로 들어가기" kind="soft" onPress={join} style={{ flex: 1.25, paddingHorizontal: 8 }} /></View> : <T v="sub">모임방은 5개까지 들어갈 수 있어요.</T>}
    </Block><Solo /></>}>{null}</Screen>;
}

// ---- 만들기, 들어가기, 고치기 ----
function Colors({ value, onChange, label }: { value: string; onChange: (c: string) => void; label: string }) {
  return <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{COLORS.map(c => { const on = c.id === value; return <Pressable key={c.id} accessibilityRole="radio" accessibilityLabel={c.name} aria-checked={on} onPress={() => { tap(); onChange(c.id); }} style={{ flexBasis: '22%', flexGrow: 1, minHeight: 78, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : C.soft }}><Keepy size={56} mood={on ? 'great' : 'good'} color={c.hex} /></Pressable>; })}</View>;
}
const Seen = () => <Card style={{ backgroundColor: C.soft, gap: 6 }}><T v="strong">방 친구에게 보이는 것</T><T v="sub">별명과 색, 날짜마다 기록했는지, 운동했는지, 물을 마셨는지. 배틀에 참가하면 그 점수도 보여요.</T><T v="strong" style={{ marginTop: 6 }}>보이지 않는 것</T><T v="sub">이름, 몸무게, 키, 먹은 음식과 열량, 단식, 일기.</T></Card>;
/** code가 없으면 들어가기, new면 만들기, edit:번호면 방과 별명 고치기 */
export function JoinRoom() {
  const { code: p } = useRoute<RouteProp<Stack, 'JoinRoom'>>().params ?? {}; if (!adult()) return <Screen title="모임방"><T>모임방은 만 18세부터 쓸 수 있어요.</T></Screen>;
  return p === 'new' ? <Make /> : p?.startsWith('edit:') ? <Edit id={p.slice(5)} /> : <Enter first={cleanCode(p ?? '')} />;
}
function Me({ nick, setNick, color, setColor }: { nick: string; setNick: (s: string) => void; color: string; setColor: (s: string) => void }) {
  return <><Field label="방에서 쓸 별명" placeholder="10자까지" maxLength={10} value={nick} onChangeText={setNick} /><T v="sub" style={{ marginTop: -10 }}>실명 대신 별명을 적어주세요.</T><Colors label="내 캐릭터 색" value={color} onChange={setColor} /></>;
}
const first = () => { const c = useStore.getState().room?.color; return COLORS.some(x => x.id === c) ? c : 'yellow'; };
function Make() {
  const nav = useNav(); const [step, setStep] = useState(0); const [name, setName] = useState(''); const [color, setColor] = useState('sky'); const [nick, setNick] = useState(useStore.getState().nick.slice(0, 10)); const [mine, setMine] = useState(first); const [busy, setBusy] = useState(false);
  const go = async () => { setBusy(true); try { nav.replace('Room', { id: await rooms.create({ name, color, nick, mine }) }); } catch (e) { setBusy(false); fail(e); } };
  return step === 0 ? <Screen title={'어떤 방을\n만들까요?'} footer={<Btn title="다음" off={!name.trim()} onPress={() => setStep(1)} />}><Field label="방 이름" placeholder="예: 저녁 산책 모임" maxLength={14} value={name} onChangeText={setName} /><View style={{ gap: 10 }}><T v="sub" c={C.ink} style={{ fontWeight: '600' }}>방 색</T><Colors label="방 색" value={color} onChange={setColor} /></View></Screen>
    : <Screen key="me" title={'방에서 뭐라고\n부를까요?'} footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="이전" kind="soft" onPress={() => setStep(0)} style={{ flex: 1 }} /><Btn title="방 만들기" busy={busy} off={!nick.trim()} onPress={go} style={{ flex: 2 }} /></View>}><Me nick={nick} setNick={setNick} color={mine} setColor={setMine} /><Seen /></Screen>;
}
function Enter({ first: c0 }: { first: string }) {
  const nav = useNav(); const [code, setCode] = useState(c0); const [r, setR] = useState<{ id: string; name: string; color: string; count: number } | null>(null); const [nick, setNick] = useState(useStore.getState().nick.slice(0, 10)); const [mine, setMine] = useState(first); const [busy, setBusy] = useState(false);
  const look = async () => { setBusy(true); try { const x = await rooms.peek(code); if (x.joined) nav.replace('Room', { id: x.id }); else setR(x); } catch (e) { fail(e); } finally { setBusy(false); } };
  const go = async () => { if (!r) return; setBusy(true); try { nav.replace('Room', { id: await rooms.join({ code, nick, color: mine }, r.name) }); } catch (e) { setBusy(false); fail(e); } };
  if (!r) return <Screen title={'초대 코드를\n적어주세요'} footer={<Btn title="방 찾기" busy={busy} off={code.length !== 6} onPress={look} />}><Field label="초대 코드 6자리" placeholder="ABC 234" autoCapitalize="characters" autoCorrect={false} maxLength={8} value={code.length > 3 ? showCode(code) : code} onChangeText={x => setCode(cleanCode(x))} onSubmitEditing={() => code.length === 6 && look()} /><T v="sub">방에 있는 친구가 초대 보내기를 누르면 코드를 받을 수 있어요.</T><View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 180 }}><Art name="hi" size={170} /></View></Screen>;
  const t = toneOf(r.color);
  return <Screen hero={<Block tone={t} style={{ paddingTop: 0, paddingBottom: 26, gap: 4 }}><StatusBar style={light(t) ? 'light' : 'dark'} /><Top /><T v="sub">{`${r.count}명이 있어요`}</T><D size={32} accessibilityRole="header">{r.name}</D></Block>} footer={<Btn title="들어가기" busy={busy} off={!nick.trim()} onPress={go} />}><Me nick={nick} setNick={setNick} color={mine} setColor={setMine} /><Seen /></Screen>;
}
function Edit({ id }: { id: string }) {
  const nav = useNav(); const [r, setR] = useState<RoomInfo | null>(null); const [name, setName] = useState(''); const [color, setColor] = useState('sky'); const [nick, setNick] = useState(''); const [mine, setMine] = useState('yellow'); const [busy, setBusy] = useState(false);
  useEffect(() => { rooms.look(id).then(x => { const m = x.members.find(y => y.me)!; setR(x); setName(x.name); setColor(x.color); setNick(m.nick); setMine(m.color); }).catch(e => { fail(e); nav.goBack(); }); }, [id]);
  const save = async () => { setBusy(true); try { await rooms.me(id, { nick, color: mine }); if (r?.host) await rooms.edit(id, { name, color }); toast('바꿨어요'); nav.goBack(); } catch (e) { setBusy(false); fail(e); } };
  return <Screen title={r?.host ? '방과 별명을\n고쳐요' : '별명과 색을\n고쳐요'} footer={<Btn title="저장" busy={busy} off={!r || !nick.trim() || !name.trim()} onPress={save} />}>{!r ? <ActivityIndicator color={C.ink} /> : <><Me nick={nick} setNick={setNick} color={mine} setColor={setMine} />{r.host && <Section title="방"><Field label="방 이름" maxLength={14} value={name} onChangeText={setName} /><Colors label="방 색" value={color} onChange={setColor} /></Section>}</>}</Screen>;
}

// ---- 방 ----
const MARKS: { icon: IconName; name: string }[] = [{ icon: 'pen', name: '기록' }, { icon: 'dumbbell', name: '운동' }, { icon: 'drop', name: '물' }];
const face = (d?: [boolean, boolean, boolean]): Mood => (!d?.[0] ? 'soso' : d[1] ? 'great' : 'good');
const Mark = ({ icon, on, size = 22 }: { icon: IconName; on: boolean; size?: number }) => { const t = useTone(); const dark = t.on === C.white; return <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? (dark ? C.white : C.ink) : t.deep }}><Icon name={icon} size={size * 0.6} width={2.6} color={on ? (dark ? C.ink : C.white) : t.sub} /></View>; };
function Code({ r }: { r: RoomInfo }) {
  const copy = async () => { tap(); await copyCode(r.code); toast('초대 코드를 복사했어요'); };
  return <><Pressable accessibilityRole="button" accessibilityLabel={`초대 코드 ${r.code.split('').join(' ')}, 눌러서 복사`} onPress={copy}><DeepCard style={{ alignItems: 'center', gap: 2 }}><T v="sub">초대 코드</T><D size={44} style={{ letterSpacing: 3 }}>{showCode(r.code)}</D><T v="tiny">눌러서 복사하기</T></DeepCard></Pressable><Btn title="초대 보내기" icon="send" onPress={async () => { if (await invite(r.name, r.code)) toast('초대 글을 복사했어요'); }} /></>;
}
function BattleBlock({ r, act }: { r: RoomInfo; act: (f: () => Promise<unknown>) => void }) {
  const b = r.battle!; const tn: ToneName = toneOf(r.color) === 'burn' ? 'night' : 'burn', t = TONE[tn]; const K = kindOf(b.kind); const by = new Map(r.members.map(m => [m.id, m])); const me = r.members.find(m => m.me)!; const mine = b.players.find(p => p.id === me.id); const [all, setAll] = useState(false); const care = useStore(s => s.profile?.care);
  const left = daysLeft(b.finish); const late = r.today > addDays(b.start, 2); const vs = b.players.map(p => p.v); const avg = [teamAvg(b.players, 0), teamAvg(b.players, 1)]; const goal = coopGoal(b.kind, b.players.length), sum = total(b.players); const end = b.mode === 'team' ? finishOf(b.kind, Math.max(...avg)) : finishOf(b.kind, Math.max(0, ...vs));
  const runners: Runner[] = b.players.map(p => ({ id: p.id, team: b.mode === 'team' ? p.team ?? 0 : undefined, name: by.get(p.id)?.me ? '나' : by.get(p.id)?.nick ?? '', me: p.id === me.id, color: b.mode === 'team' ? TEAMS[p.team ?? 0].color : by.get(p.id)?.color, at: Math.min(1, b.mode === 'coop' ? sum / goal : b.mode === 'team' ? avg[p.team ?? 0] / end : p.v / end) }));
  const list = [...b.players].sort((x, y) => (b.mode === 'coop' ? 0 : y.v - x.v)); const at5 = list.findIndex(p => p.id === me.id); const show = all ? list : at5 > 4 ? [...list.slice(0, 4), list[at5]] : list.slice(0, 5);
  const join = async () => { if (await confirm({ title: '배틀에 참가할까요?', body: `${K.name}만 ${b.start === r.today ? '오늘' : `${parse(b.start).getMonth() + 1}월 ${parse(b.start).getDate()}일`}부터 세서 방 친구에게 보여줘요. ${K.hint}.${care && (b.kind === 'minutes' || b.kind === 'steps') ? ' 의료진이 괜찮다고 한 만큼만 움직여주세요.' : ''}`, ok: '참가하기' })) act(async () => { await rooms.joinBattle(r.id, b.id); await syncRooms(); }); };
  return <Block tone={tn} style={{ paddingTop: 34, paddingBottom: 32 }}>
    <View style={{ gap: 6 }}><T v="strong" c={t.sub}>{MODES.find(m => m.id === b.mode)!.name}</T><D size={30} accessibilityRole="header">{`${K.name} ${b.mode === 'coop' ? '모으기' : '배틀'}`}</D><T c={t.sub}>{b.state === 'count' ? '결과를 모으고 있어요. 오늘 낮 12시에 나와요. 그 전에 앱을 열면 마지막 날 기록까지 들어가요.' : left ? `${left}일 남았어요` : '오늘이 마지막 날이에요'}</T></View>
    {b.mode === 'coop' ? <View style={{ gap: 10 }}><View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}><Count to={sum} size={56} unit={K.unit} /><T v="sub" style={{ paddingBottom: 12 }}>{`함께 모을 양 ${won(goal)}${K.unit}`}</T></View><Bar v={sum / goal} h={14} color={t.mark} bg={t.deep} /></View>
      : b.mode === 'team' ? <View style={{ flexDirection: 'row', gap: 10 }}>{TEAMS.map((x, i) => <View key={x.name} style={{ flex: 1, borderRadius: 24, padding: 16, backgroundColor: hexOf(x.color) }}><T v="sub" c={C.ink} style={{ fontWeight: '700' }}>{`${x.name}${mine?.team === i ? ' (나)' : ''}`}</T><D size={b.kind === 'steps' ? 26 : 38} c={C.ink}>{won(avg[i])}</D><T v="tiny" c={C.ink}>{`한 사람 평균 ${K.unit}`}</T></View>)}</View>
      : mine && <View><T v="sub">지금 나는</T><Count to={mine.v} size={56} unit={K.unit} /></View>}
    <Track runners={runners} H={b.players.length > 1 ? 420 : 360} label={`${K.name} ${b.mode === 'coop' ? `모으기, 지금까지 ${won(sum)}${K.unit}` : `배틀, ${b.players.length}명이 달리고 있어요`}`} />
    {!mine && b.state === 'run' && (late ? <T v="strong">시작하고 사흘이 지나서 이번에는 응원으로 함께해요.</T> : <Btn title="나도 참가하기" onPress={join} />)}
    <DeepCard style={{ gap: 0, paddingVertical: 8 }}>{show.map((p, i) => { const m = by.get(p.id)!; const rank = rankOf(vs, p.v); const medal = b.mode === 'each' && p.v > 0 && rank <= 3; return <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, borderTopWidth: i ? 1 : 0, borderTopColor: t.bg }}>{b.mode === 'each' && <D size={20} c={medal ? t.mark : t.sub} style={{ width: 22, textAlign: 'center' }}>{medal ? rank : ''}</D>}<Keepy size={40} mood="good" color={hexOf(b.mode === 'team' ? TEAMS[p.team ?? 0].color : m.color)} /><T v="strong" style={{ flex: 1 }} numberOfLines={1}>{m.me ? `${m.nick} (나)` : m.nick}</T><T v="strong">{`${won(p.v)}${K.unit}`}</T></View>; })}{list.length > 5 && <Pressable accessibilityRole="button" onPress={() => setAll(!all)} style={{ minHeight: 48, alignItems: 'center', justifyContent: 'center' }}><T v="strong">{all ? '접기' : `${list.length}명 모두 보기`}</T></Pressable>}</DeepCard>
    <T v="tiny">{`${K.hint}. 참가하면 끝날 때 모두 코인을 받아요.`}</T>
    {b.state === 'run' && (mine || r.host || b.mine) && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{mine && <Chip label="참가 그만하기" onPress={async () => { if (await confirm({ title: '참가를 그만할까요?', body: '이 배틀에서 내 점수가 지워져요. 방에는 그대로 있어요.', ok: '그만하기' })) act(() => rooms.quitBattle(r.id, b.id)); }} />}{(r.host || b.mine) && <Chip label="배틀 끝내기" onPress={async () => { if (await confirm({ title: '배틀을 지금 끝낼까요?', body: '모두의 점수가 지워지고 코인도 나오지 않아요.', ok: '끝내기', danger: true })) act(() => rooms.endBattle(r.id, b.id)); }} />}</View>}
  </Block>;
}
/** 끝난 배틀. 진 사람이라는 말은 쓰지 않는다 */
function Result({ r, b, claim }: { r: RoomInfo; b: Battle; claim?: () => void }) {
  const st = useStore(); const tn: ToneName = toneOf(r.color) === 'eat' ? 'mood' : 'eat', t = TONE[tn]; const K = kindOf(b.kind); const by = new Map(r.members.map(m => [m.id, m])); const me = r.members.find(m => m.me)!; const mine = b.players.find(p => p.id === me.id); const o = outcome(b.mode, b.kind, b.players, me.id); const avg = [teamAvg(b.players, 0), teamAvg(b.players, 1)]; const vs = b.players.map(p => p.v);
  const n = mine && canReward(st.coins, Date.now()) ? reward(o, mine.v) : 0; const top = b.players.filter(p => p.v > 0 && rankOf(vs, p.v) === 1); const nick = (id: string) => by.get(id)?.nick ?? '';
  const title = o === 'win' ? (b.mode === 'coop' ? '함께 목표를\n채웠어요' : b.mode === 'team' ? '우리 팀이\n앞섰어요' : '가장 멀리\n달렸어요') : o === 'draw' ? '나란히\n들어왔어요' : '일주일을\n함께 달렸어요';
  const line = b.mode === 'coop' ? `모두 ${won(total(b.players))}${K.unit}을 모았어요` : b.mode === 'team' ? `${TEAMS[0].name} ${won(avg[0])}, ${TEAMS[1].name} ${won(avg[1])} (평균 ${K.unit})` : o === 'win' ? `${b.players.length}명이 함께 일주일을 달렸어요` : top.length ? `${nick(top[0].id)}님${top.length > 1 ? ` 외 ${top.length - 1}명이` : '이'} ${won(top[0].v)}${K.unit}으로 가장 멀리 갔어요` : '이번에는 기록이 없었어요';
  return <Block tone={tn} style={{ paddingTop: 34, paddingBottom: 32 }}><T v="strong" c={t.sub}>{`${K.name} ${b.mode === 'coop' ? '모으기' : '배틀'} 결과`}</T>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 8 }}><D size={32} accessibilityRole="header">{title}</D><T c={t.sub}>{line}</T></View><Art name={o === 'win' ? 'cheer' : 'hi'} size={136} style={{ marginRight: -10 }} /></View>
    {mine && <DeepCard style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T v="strong">내가 달린 양</T><D size={28}>{`${won(mine.v)} ${K.unit}`}</D></DeepCard>}
    {claim && mine && <><Btn title={n ? `코인 ${n}개 받기` : '확인했어요'} onPress={() => { st.earn('battle:' + b.id, `${K.name} ${b.mode === 'coop' ? '같이 하기' : '배틀'}`, n); if (n) toast(`코인 ${n}개를 받았어요`); claim(); }} />{!n && mine.v > 0 && <T v="tiny">배틀 코인은 일주일에 두 번까지 받을 수 있어요.</T>}</>}
  </Block>;
}
function NewBattle({ open, onClose, start }: { open: boolean; onClose: () => void; start: (k: BattleKind, m: BattleMode) => void }) {
  const [step, setStep] = useState(0); const [k, setK] = useState<BattleKind>('days'); const [m, setM] = useState<BattleMode>('coop'); useEffect(() => { if (open) setStep(0); }, [open]);
  return <Sheet open={open} onClose={onClose} title={step ? '어떻게 달릴까요?' : '무엇으로 달릴까요?'}>{step === 0 ? <><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{KINDS.map(x => <Option key={x.id} art={x.art} name={x.name} hint={x.hint} on={x.id === k} onPress={() => setK(x.id)} />)}</View><Btn title="다음" onPress={() => setStep(1)} /></> : <><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{MODES.map(x => <Option key={x.id} art={x.art === 'team' ? 'o_people' : x.art} name={x.name} hint={x.hint} on={x.id === m} onPress={() => setM(x.id)} />)}</View><T v="sub">오늘부터 7일 동안 달려요. 친구들은 사흘 안에 참가할 수 있어요.</T><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="이전" kind="soft" onPress={() => setStep(0)} style={{ flex: 1 }} /><Btn title="시작하기" onPress={() => start(k, m)} style={{ flex: 2 }} /></View></>}</Sheet>;
}
const REASONS = ['거친 말이나 혐오', '연락처나 광고', '굶기나 무리한 감량을 부추김', '다른 사람인 척'];
function Person({ r, m, onClose, act }: { r: RoomInfo; m: Member | null; onClose: () => void; act: (f: () => Promise<unknown>) => void }) {
  const [flag, setFlag] = useState(false); useEffect(() => setFlag(false), [m?.id]); const me = r.members.find(x => x.me)!; if (!m) return null; const sent = r.cheers.find(c => c.from === me.id && c.to === m.id)?.sticker; const week = range(r.today, 7);
  const run = (f: () => Promise<unknown>) => { onClose(); act(f); };
  return <Sheet open onClose={onClose} title={flag ? '어떤 점이 문제인가요?' : undefined}>{flag ? <><View>{REASONS.map((x, i) => <Row key={x} title={x} last={i === 3} onPress={() => run(async () => { await rooms.report(r.id, m.id, x); toast('신고했어요. 이 별명은 가릴게요'); })} />)}</View><T v="sub">신고한 별명과 응원은 나에게 바로 가려지고, 운영자가 확인해요.</T></> : <>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Keepy size={84} mood={face(m.days[r.today])} color={hexOf(m.color)} /><View style={{ flex: 1, gap: 2 }}><T v="h1" accessibilityRole="header" numberOfLines={1}>{m.nick}</T><T v="sub">{m.host ? '방장' : m.me ? '나' : '방 친구'}</T></View></View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{week.map(d => { const on = !!m.days[d]?.[0]; return <View key={d} accessible accessibilityLabel={`${WEEK[parse(d).getDay()]}요일 ${on ? '기록함' : '기록 없음'}`} style={{ alignItems: 'center', gap: 6 }}><T v="tiny">{d === r.today ? '오늘' : WEEK[parse(d).getDay()]}</T><View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.yellow : C.soft }}>{on && <Icon name="check" size={18} color={C.ink} width={3} />}</View></View>; })}</View>
    {!m.me && !m.reported && <><T v="h2">응원 보내기</T><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{STICKERS.map(s => <Pressable key={s.id} accessibilityRole="button" accessibilityLabel={`${s.text} 보내기`} onPress={() => { tap(); run(async () => { await rooms.cheer(r.id, m.id, s.id); toast(`${m.nick}님에게 보냈어요`); }); }} style={({ pressed }) => ({ flexBasis: '31%', flexGrow: 1, borderRadius: 22, paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: sent === s.id ? TONE.water.bg : C.soft, opacity: pressed ? 0.7 : 1 })}><Art name={s.art} size={68} /><T v="sub" c={C.ink} style={{ fontWeight: '600' }}>{s.text}</T></Pressable>)}</View><T v="tiny">{sent ? '오늘 보낸 응원이에요. 다른 것을 누르면 바뀌어요.' : '한 사람에게 하루에 하나씩 보낼 수 있어요.'}</T></>}
    {!m.me && <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{!m.reported && <Chip icon="flag" label="별명 신고" onPress={() => setFlag(true)} />}{r.host && <Chip label="방에서 내보내기" onPress={async () => { onClose(); if (await confirm({ title: `${m.nick}님을 내보낼까요?`, body: '이 방에 다시 들어올 수 없어요.', ok: '내보내기', danger: true })) act(() => rooms.kick(r.id, m.id)); }} />}</View>}
  </>}</Sheet>;
}
export function Room() {
  const { id } = useRoute<RouteProp<Stack, 'Room'>>().params; const nav = useNav(); const known = useStore(s => s.rooms.find(x => x.id === id)); const coins = useStore(s => s.coins); const [r, setR] = useState<RoomInfo | null>(null); const [err, setErr] = useState(''); const [who, setWho] = useState<string | null>(null); const [menu, setMenu] = useState(false); const [fight, setFight] = useState(false); const [past, setPast] = useState(false);
  const load = useCallback(async () => { try { setR(await rooms.open(id)); setErr(''); } catch (e) { setErr((e as Error).message); } }, [id]);
  useFocusEffect(useCallback(() => { load(); const t = setInterval(load, 60000); return () => clearInterval(t); }, [load]));
  const act = async (f: () => Promise<unknown>) => { try { await f(); setR(await rooms.look(id)); } catch (e) { fail(e); } };
  if (!r) return <Screen title={known?.name ?? '모임방'} big={false}>{err ? <View style={{ alignItems: 'center', gap: 14, paddingTop: 40 }}><Art name="empty" size={150} /><T style={{ textAlign: 'center' }}>{err}</T><Btn title="다시 불러오기" onPress={load} style={{ alignSelf: 'stretch' }} /></View> : <ActivityIndicator color={C.ink} style={{ marginTop: 80 }} />}</Screen>;
  const tone = toneOf(r.color), t = TONE[tone]; const me = r.members.find(m => m.me)!; const n = r.members.filter(m => m.days[r.today]?.[0]).length, all = r.members.length; const by = new Map(r.members.map(m => [m.id, m])); const got = r.cheers.filter(c => c.to === me.id); const size = all <= 4 ? 88 : all <= 9 ? 72 : 60; const cell = all === 2 || all === 4 ? '50%' : all <= 9 ? '33.3%' : '25%';
  const fresh = r.last && r.last.players.some(p => p.id === me.id) && !coins.some(c => c.key === 'battle:' + r.last!.id);
  const quit = async () => { setMenu(false); if (await confirm({ title: '방에서 나갈까요?', body: all === 1 ? '마지막 사람이라 방이 사라져요.' : `이 방에 남긴 응원과 배틀 점수가 지워져요.${r.host ? ' 먼저 들어온 친구가 방장이 돼요.' : ''}`, ok: '나가기', danger: true })) try { await rooms.leave(id); nav.goBack(); } catch (e) { fail(e); } };
  return <Screen hero={<>
    <StatusBar style={light(tone) ? 'light' : 'dark'} />
    <Block tone={tone} style={{ paddingTop: 0, paddingBottom: 32 }}><Top title={r.name} right={<IconBtn name="more" label="방 메뉴" onPress={() => setMenu(true)} />} />
      {all === 1 ? <><D size={30} accessibilityRole="header">{'방이 생겼어요.\n친구를 불러볼까요?'}</D>
        <View accessible accessibilityLabel="나와 빈자리 두 개" style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', paddingVertical: 8 }}><View style={{ marginRight: -10, alignItems: 'center', justifyContent: 'center' }}><View style={{ opacity: 0.6 }}><Keepy size={96} mood="good" ghost /></View><View style={{ position: 'absolute', top: 46 }}><Icon name="plus" size={28} color={C.sub} width={3} /></View></View><View style={{ zIndex: 1 }}><Keepy size={148} mood="great" color={hexOf(me.color)} /></View><View style={{ marginLeft: -10, alignItems: 'center', justifyContent: 'center' }}><View style={{ opacity: 0.6 }}><Keepy size={96} mood="good" ghost /></View><View style={{ position: 'absolute', top: 46 }}><Icon name="plus" size={28} color={C.sub} width={3} /></View></View></View>
        <Code r={r} /><T v="sub" style={{ textAlign: 'center' }}>코드를 아는 사람만 들어와요.{'\n'}20명까지 함께할 수 있어요.</T></>
      : <><D size={30} accessibilityRole="header">{n === all ? '오늘 모두\n기록했어요' : n ? `오늘 ${all}명 중\n${n}명이 기록했어요` : '오늘 첫 기록을\n기다리고 있어요'}</D>
        {got.length > 0 && <View style={{ gap: 8 }}>{got.slice(0, 3).map(c => { const s = STICKERS.find(x => x.id === c.sticker)!; return <View key={c.from} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: C.white, borderRadius: 26, paddingLeft: 6, paddingRight: 16, paddingVertical: 4 }}><Art name={s.art} size={42} /><T v="strong" c={C.ink} style={{ flexShrink: 1 }}>{`${by.get(c.from)?.nick}: ${s.text}`}</T></View>; })}{got.length > 3 && <T v="sub">{`응원이 ${got.length - 3}개 더 왔어요`}</T>}</View>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 18, marginHorizontal: -6 }}>{r.members.map(m => { const d = m.days[r.today]; return <Pressable key={m.id} accessibilityRole="button" accessibilityLabel={`${m.nick}${m.me ? ', 나' : ''}. 오늘 ${MARKS.map((x, i) => `${x.name} ${d?.[i] ? '했음' : '아직'}`).join(', ')}`} onPress={() => { tap(); setWho(m.id); }} style={({ pressed }) => ({ width: cell, alignItems: 'center', gap: 4, opacity: pressed ? 0.7 : 1 })}><Keepy size={size} mood={face(d)} color={hexOf(m.color)} /><T v="strong" numberOfLines={1} style={{ maxWidth: '94%', fontSize: all > 9 ? 13 : 15 }}>{m.me ? '나' : m.nick}</T><View style={{ flexDirection: 'row', gap: 3 }}>{MARKS.map((x, i) => <Mark key={x.icon} icon={x.icon} on={!!d?.[i]} size={all > 9 ? 19 : 23} />)}</View></Pressable>; })}</View>
        <T v="tiny" style={{ textAlign: 'center' }}>연필은 기록, 아령은 운동, 물방울은 물이에요.{'\n'}친구를 누르면 응원을 보낼 수 있어요.</T></>}
    </Block>
    {all === 1 && <Solo />}{fresh && <Result r={r} b={r.last!} claim={() => {}} />}
    {r.battle ? <BattleBlock r={r} act={act} /> : all > 1 && <Block tone="plain" style={{ paddingTop: 30, paddingBottom: 6 }}><View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 6 }}><T v="h1" accessibilityRole="header">{'일주일 동안\n같이 달려볼까요?'}</T><T v="sub">기록, 운동, 걸음, 물 가운데 하나를 골라요. 몸무게나 열량으로는 겨루지 않아요.</T></View><Art name="run" size={132} style={{ marginRight: -8 }} /></View><Btn title="배틀 시작하기" onPress={() => setFight(true)} /></Block>}
  </>}>
    {all > 1 && <Btn title="친구 더 부르기" icon="send" kind="soft" onPress={() => setMenu(true)} />}
    {r.last && !fresh && <Row last title="지난 배틀 결과" onPress={() => setPast(true)} />}
    <NewBattle open={fight} onClose={() => setFight(false)} start={(kind, mode) => { setFight(false); act(async () => { await rooms.battle(id, { kind, mode }); await syncRooms(); }); }} />
    <Person r={r} m={r.members.find(m => m.id === who) ?? null} onClose={() => setWho(null)} act={act} />
    <Sheet open={past} onClose={() => setPast(false)}>{r.last && <View style={{ marginHorizontal: -20 }}><Result r={r} b={r.last} /></View>}</Sheet>
    <Sheet open={menu} onClose={() => setMenu(false)} title={r.name}><Code r={r} /><View><Row title={r.host ? '방과 별명 고치기' : '별명과 색 고치기'} onPress={() => { setMenu(false); nav.navigate('JoinRoom', { code: 'edit:' + id }); }} />{r.host && <Row title="초대 코드 새로 만들기" sub="예전 코드로는 들어올 수 없게 돼요" onPress={() => act(async () => { await rooms.renew(id); toast('새 코드를 만들었어요'); })} />}{!r.host && <Row title="방 이름 신고" onPress={async () => { setMenu(false); if (await confirm({ title: '방 이름을 신고할까요?', body: '운영자가 확인하고 문제가 있으면 바꿔요.', ok: '신고하기' })) act(async () => { await rooms.report(id, null, '방 이름'); toast('신고했어요'); }); }} />}<Row last danger title="방에서 나가기" onPress={quit} /></View></Sheet>
  </Screen>;
}
