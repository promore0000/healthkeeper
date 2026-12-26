import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { short, ymd } from '../lib/date'; import { AD_COIN, adCoinsLeft, DAY_MAX, earnedOn, RULES } from '../lib/growth'; import type { MyRoomState } from '../lib/types';
import { has, itemOf, ITEMS, MAX_PLACED, SHELVES, spotFor, TALL, type Item } from '../data/items'; import { ratio } from '../data/roomArt';
import { adForCoin, adsOn } from '../services/reward'; import { coinsOf, hasPlus, useStore } from '../store'; import { useNav } from '../nav';
import { alert, Bar, Btn, Chip, Chips, confirm, D, IconBtn, Section, Sheet, T, tap, toast } from '../ui/kit'; import { isStill } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme';
import { Coin, Dressed, ItemPic, RoomView, Swatch } from '../ui/RoomView';
const won = (n: number) => n.toLocaleString('ko-KR');
/** 가진 코인. 누르면 코인을 모으는 법과 쓴 기록을 보여 준다 */
export function CoinPill({ bg = C.white }: { bg?: string }) {
  const n = useStore(coinsOf); const [open, setOpen] = useState(false);
  return <><Pressable accessibilityRole="button" accessibilityLabel={`가진 코인 ${won(n)}개, 모으는 법 보기`} onPress={() => { tap(); setOpen(true); }} style={({ pressed }) => ({ minHeight: 44, borderRadius: 22, paddingLeft: 11, paddingRight: 16, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', gap: 7, opacity: pressed ? 0.75 : 1 })}><Coin size={24} /><D size={19} c={C.ink}>{won(n)}</D></Pressable><CoinSheet open={open} onClose={() => setOpen(false)} /></>;
}
export function CoinSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const coins = useStore(s => s.coins); /** 0은 배틀을 확인했다는 표시라 내역에 보이지 않는다 */ const list = coins.filter(c => c.n !== 0); const all = useStore(coinsOf); const now = Math.min(DAY_MAX, earnedOn(coins, ymd())); const [more, setMore] = useState(false);
  return <Sheet open={open} onClose={onClose}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}><Coin size={64} /><View><T v="strong" accessibilityRole="header">가진 코인</T><D size={44} style={{ marginTop: -4 }}>{won(all)}</D></View></View>
    <View style={{ gap: 8 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="strong">오늘 모은 코인</T><T v="strong">{`${now} / ${DAY_MAX}`}</T></View><Bar v={now / DAY_MAX} color="#FFB31F" h={12} /><T v="sub">기록으로 하루 60개까지 받아요. 넘친 미션 코인은 다음 날 들어와요.</T></View>
    <AdCoins />
    <View>{RULES.map((r, i) => <View key={r.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: i < RULES.length - 1 ? 1 : 0, borderBottomColor: C.line }}><View style={{ flex: 1 }}><T v="strong">{r.name}</T><T v="sub">{r.hint}</T></View><Coin size={20} /><D size={19} style={{ minWidth: 24 }}>{r.n}</D></View>)}</View>
    <View style={{ backgroundColor: C.soft, borderRadius: 20, padding: 18, gap: 6 }}><T v="strong">덜 먹어도, 몸무게가 줄어도 코인은 같아요</T><T v="sub">먹은 양이나 몸무게로는 코인을 주지 않아요. 지난 날짜는 이틀 전까지 받을 수 있고, 코인을 따로 팔지 않아요.</T></View>
    {list.length > 0 && <Section top title="코인 기록" action={list.length > 6 ? (more ? '접기' : '더 보기') : undefined} onAction={() => setMore(!more)}><View style={{ marginTop: -6 }}>{list.slice(0, more ? 60 : 6).map(c => <View key={c.key} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 }}><T v="sub" style={{ width: 48 }}>{short(ymd(new Date(c.at)))}</T><T style={{ flex: 1 }} numberOfLines={1}>{c.label}</T><T v="strong">{c.n > 0 ? `+${c.n}` : won(c.n)}</T></View>)}</View></Section>}
    <Btn title="닫기" kind="soft" onPress={onClose} />
  </Sheet>;
}
/** 광고 보고 코인 받기. 하루에 정한 수만큼만 */
function AdCoins() {
  const left = useStore(s => adCoinsLeft(s.coins, ymd())); const [busy, setBusy] = useState(false); const [say, setSay] = useState(''); const plus = useStore(s => s.plus); if (!adsOn()) return null;
  /** Plus는 광고 없이 같은 만큼 받는다 */ const gift = () => { const day = ymd(), s = useStore.getState(), n = adCoinsLeft(s.coins, day); if (n) s.earn(`ad:${day}:${n}`, 'Plus 선물', AD_COIN); setSay(`${AD_COIN}코인을 받았어요`); };
  const go = async () => { if (plus) return gift(); setBusy(true); setSay(''); const r = await adForCoin(); setBusy(false); setSay(r === 'done' ? `${AD_COIN}코인을 받았어요.${adCoinsLeft(useStore.getState().coins, ymd()) ? ` 오늘 ${adCoinsLeft(useStore.getState().coins, ymd())}번 더 받을 수 있어요` : ''}` : r === 'closed' ? '끝까지 보면 받을 수 있어요' : '지금은 볼 수 있는 광고가 없어요. 잠시 후 다시 해주세요'); };
  return <View style={{ backgroundColor: C.soft, borderRadius: 20, padding: 18, gap: 10 }}><View style={{ gap: 2 }}><T v="strong">{plus ? '광고 없이 받는 코인' : `광고 하나에 ${AD_COIN}코인`}</T><T v="sub" accessibilityLiveRegion="polite">{say || (plus ? `한 번에 ${AD_COIN}코인, 오늘 ${left}번 더 받을 수 있어요.` : left ? `오늘 ${left}번 더 받을 수 있어요. Google 광고가 보이고, 내 기록은 보내지 않아요.` : '오늘 받을 수 있는 만큼 다 받았어요.')}</T></View><Btn title={left ? (plus ? '받기' : '광고 보고 받기') : '내일 다시 받을 수 있어요'} off={!left} busy={busy} onPress={go} /></View>;
}
/** 물건 하나의 그림. 옷과 색은 하루에게 입혀서 보여 준다 */
export function Thumb({ item, size, room }: { item: Item; size: number; room: MyRoomState }) {
  if (item.kind === 'wall' || item.kind === 'floor') return <Swatch id={item.id} size={size} r={size * 0.2} />;
  // 그림 둘레의 빈 곳만큼 조금 키운다
  if (item.kind === 'color' || item.kind === 'wear') return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Dressed size={size * 1.18} room={item.kind === 'color' ? { wear: {}, color: item.id } : { wear: { [item.spot!]: item.id }, color: room.color }} /></View>;
  const r = ratio(item), w = r > 1 ? size / r : size; return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><ItemPic id={item.id} w={w * 0.94} h={w * r * 0.94} /></View>;
}
/** 산 물건을 바로 쓴 방. 상점의 미리 보기와 "놓기"가 같은 결과가 되게 한다 */
export function withItem(room: MyRoomState, item: Item): MyRoomState {
  if (item.kind === 'wall' || item.kind === 'floor') return { ...room, [item.kind]: item.id }; if (item.kind === 'color') return { ...room, color: item.id };
  if (item.kind === 'wear') return { ...room, wear: { ...room.wear, [item.spot!]: item.id } };
  return room.items.some(p => p.id === item.id) || room.items.length >= MAX_PLACED ? room : { ...room, items: [...room.items, spotFor(item.id, room.items, ratio)] };
}
export const inUse = (room: MyRoomState, i: Item) => i.kind === 'item' ? room.items.some(p => p.id === i.id) : i.kind === 'wear' ? room.wear[i.spot!] === i.id : room[i.kind] === i.id;
const PUT = { item: '방에 놓기', wall: '방에 바르기', floor: '방에 깔기', wear: '입히기', color: '이 색으로 바꾸기' };
export function Shop() {
  const nav = useNav(); const st = useStore(); const { room, owned } = st; const coins = coinsOf(st); const inset = useSafeAreaInsets(); const focus = useIsFocused(); const win = useWindowDimensions();
  const [tab, setTab] = useState(SHELVES[0].id); const [pick, setPick] = useState<string | null>(null); const item = pick ? itemOf(pick)! : null; const mine = !!item && has(owned, item.id);
  // 미리 보기는 진짜 방과 같은 비율로 그리고, 고른 물건이 있는 높이만 창으로 보여 준다
  const vh = Math.min(win.width * TALL, 760), show = Math.min(vh * 0.62, win.height * (win.height < 640 ? 0.36 : 0.42)); const view = useMemo(() => (item ? withItem(room, item) : room), [item, room]);
  const spot = item?.kind === 'item' ? view.items.find(p => p.id === item.id) : undefined; const wallish = item?.kind === 'wall' || item?.place === 'wall'; const want = wallish ? (spot ? spot.y * vh - show * 0.6 : vh * 0.2) : spot ? spot.y * vh - show * 0.72 : vh - show; const top = Math.max(0, Math.min(vh - show, want));
  const y = useRef(new Animated.Value(-(vh - show))).current; useEffect(() => { Animated.timing(y, { toValue: -top, duration: isStill() ? 0 : 320, useNativeDriver: false }).start(); }, [top, y]);
  const wide = Math.min(win.width, 620), cols = wide < 350 ? 2 : wide < 520 ? 3 : 4, cell = (wide - 40 - (cols - 1) * 10) / cols; const list = ITEMS.filter(SHELVES.find(x => x.id === tab)!.test);
  const buy = async () => {
    if (!item) return; if (!(await confirm({ title: `${item.name}, 살까요?`, body: `${won(item.price)}코인을 쓰면 ${won(coins - item.price)}코인이 남아요. 산 물건은 코인으로 되돌릴 수 없어요.`, ok: '사기' }))) return;
    const s = useStore.getState(); if (has(s.owned, item.id)) return; if (!s.spend(`buy:${item.id}`, item.name, item.price)) { alert('코인이 모자라요'); return; }
    // 사자마자 미리 본 모습 그대로 방에 둔다
    s.set({ owned: [...useStore.getState().owned, item.id], room: withItem(s.room, item) }); toast(item.kind === 'wear' ? '바로 입혔어요' : item.kind === 'color' ? '색을 바꿨어요' : '방에 두었어요');
  };
  const plus = hasPlus(st); const take = () => { if (!item) return; const s = useStore.getState(); if (!plus) return nav.navigate('Plus'); if (!has(s.owned, item.id)) s.set({ owned: [...s.owned, item.id], room: withItem(s.room, item) }); toast('방에 두었어요'); };
  // 사기 버튼이 올라오며 고른 칸을 가리지 않게 그 줄로 옮긴다
  const scroll = useRef<ScrollViewInstance>(null), rows = useRef<Record<string, number>>({}); useEffect(() => { if (pick) scroll.current?.scrollTo({ y: Math.max(0, (rows.current[pick] ?? 0) - 24), animated: !isStill() }); }, [pick]);
  const using = !!item && inUse(room, item); const less = item ? item.price - coins : 0; const full = item?.kind === 'item' && !using && room.items.length >= MAX_PLACED;
  return <View style={{ flex: 1, backgroundColor: C.ground }}>{focus && <StatusBar style={view.wall === 'wall_night' ? 'light' : 'dark'} />}
    <View style={{ height: show, overflow: 'hidden' }}><Animated.View style={{ transform: [{ translateY: y }] }}><RoomView room={view} w={win.width} h={vh} calm joy={item?.kind === 'wear' || item?.kind === 'color'} label={item ? `${item.name} 미리 보기` : '지금 내 방'} /></Animated.View>
      <View style={{ position: 'absolute', top: inset.top + 8, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' }}><IconBtn name="back" label="뒤로" bg={C.white} onPress={() => nav.goBack()} /><CoinPill /></View></View>
    <View style={{ flex: 1, marginTop: -26, borderTopLeftRadius: 28, borderTopRightRadius: 28, backgroundColor: C.ground, overflow: 'hidden' }}>
      <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12 }}><Chips>{SHELVES.map(x => <Chip key={x.id} label={x.name} on={tab === x.id} onPress={() => { setTab(x.id); setPick(null); }} />)}</Chips></View>
      <ScrollView key={tab} ref={scroll} showsVerticalScrollIndicator={false} contentContainerStyle={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: (item ? 16 : inset.bottom + 28), flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {list.map(i => { const on = pick === i.id, got = has(owned, i.id); return <Pressable key={i.id} onLayout={e => { rows.current[i.id] = e.nativeEvent.layout.y; }} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${i.name}, ${got ? '가지고 있어요' : i.plus ? 'Plus로 받기' : `${i.price}코인`}`} onPress={() => { tap(); setPick(on ? null : i.id); }} style={({ pressed }) => ({ width: cell, borderRadius: 24, paddingTop: 12, paddingBottom: 13, alignItems: 'center', gap: 6, backgroundColor: C.soft, borderWidth: 2.5, borderColor: on ? C.ink : C.soft, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Thumb item={i} size={cell * 0.66} room={room} /><T v="sub" c={C.ink} style={{ fontWeight: '600' }} numberOfLines={1}>{i.name}</T>
          {got ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, height: 24 }}><Icon name="check" size={15} color={C.sub} width={3} /><T v="tiny" style={{ fontWeight: '600' }}>{inUse(room, i) ? '쓰는 중' : '가졌어요'}</T></View> : i.plus ? <View style={{ height: 24, borderRadius: 12, paddingHorizontal: 10, justifyContent: 'center', backgroundColor: C.fire }}><T v="tiny" c={C.ink} style={{ fontWeight: '700' }}>Plus</T></View> : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 24 }}><Coin size={17} /><D size={17} c={C.ink}>{i.price}</D></View>}</Pressable>; })}
      </ScrollView></View>
    {item && <View style={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: Math.max(inset.bottom, 14), backgroundColor: C.ground }}><View style={{ width: '100%', maxWidth: 580, alignSelf: 'center', gap: 8 }}>
      {!mine && less > 0 ? <T v="strong" accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{`${won(less)}코인 더 모으면 살 수 있어요`}</T> : null}
      {mine ? <Btn title={using ? '내 방 보기' : full ? '방이 가득 찼어요' : PUT[item.kind]} off={full} onPress={() => { if (using) nav.popTo('MyRoom'); else { st.set({ room: withItem(room, item) }); toast('바꿨어요'); } }} /> : item.plus ? <><T v="sub" style={{ textAlign: 'center' }}>{plus ? '코인 없이 받아요. 구독이 끝나도 계속 쓸 수 있어요.' : 'Plus 이용자가 코인 없이 받는 꾸미기예요.'}</T><Btn title={plus ? '받아서 쓰기' : 'Plus 알아보기'} onPress={take} /></> : <Btn title={`${won(item.price)}코인으로 사기`} off={less > 0} onPress={buy} />}</View></View>}
  </View>;
}
