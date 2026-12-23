import React, { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system'; import * as Sharing from 'expo-sharing';
import { ymd } from '../lib/date'; import { streakNow } from '../lib/growth'; import { has, itemOf, ITEMS, SPOT, type Item } from '../data/items'; import type { MyRoomState } from '../lib/types';
import { useStore, type Store } from '../store'; import { useNav } from '../nav';
import { alert, Btn, Chip, Chips, IconBtn, T, tap, toast } from '../ui/kit'; import { Art } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme';
import { Coin, Dressed, RoomView, useRoomShot } from '../ui/RoomView'; import { CoinPill, inUse, Thumb, withItem } from './Shop';
type Mode = 'live' | 'put' | 'wear';
const PUTS: { id: string; name: string; test: (i: Item) => boolean }[] = [{ id: 'item', name: '물건', test: i => i.kind === 'item' }, { id: 'wall', name: '벽지', test: i => i.kind === 'wall' }, { id: 'floor', name: '바닥', test: i => i.kind === 'floor' }];
const WEARS: { id: string; name: string; test: (i: Item) => boolean }[] = [...(['head', 'face', 'body', 'hand'] as const).map(s => ({ id: s, name: SPOT[s], test: (i: Item) => i.spot === s })), { id: 'color', name: '색', test: i => i.kind === 'color' }];
/** 키피가 하는 말. 그날의 일과 방에 놓인 것을 보고 고른다. 먹은 양이나 몸무게는 말하지 않는다 */
function lines(s: Store): string[] {
  const t = ymd(), h = new Date().getHours(); const run = streakNow(s, t); const out = [h < 5 ? '아직 안 잤어요?' : h < 11 ? '좋은 아침이에요!' : h < 17 ? '놀러 와 줘서 고마워요!' : '오늘 하루는 어땠어요?'];
  if (s.workouts.some(w => w.date === t)) out.push('오늘 움직였죠? 나도 봤어요!'); if (run.n > 1) out.push(`${run.n}일째 함께 쓰고 있어요!`); if (run.rested) out.push('어제는 푹 쉬었죠?');
  const last = s.room.items.map(p => itemOf(p.id)!).filter(i => i && i.price > 0).pop(); if (last) out.push(`${last.name}, 볼 때마다 좋아요`); if (Object.values(s.room.wear).some(Boolean)) out.push('이 옷 나한테 딱이죠?'); else out.push('나도 옷 한 벌 입어 볼까요?');
  out.push('간지러워요!', '물 한 잔 같이 마실래요?'); return out;
}
export function MyRoom() {
  const nav = useNav(); const st = useStore(); const { room, owned } = st; const inset = useSafeAreaInsets(); const focus = useIsFocused(); const win = useWindowDimensions(); const [mode, setMode] = useState<Mode>('live'); const [tab, setTab] = useState('item'); const [picked, setPicked] = useState<string | null>(null);
  const [say, setSay] = useState(''); const turn = useRef(0); const timer = useRef<ReturnType<typeof setTimeout>>(undefined); const [busy, setBusy] = useState(false); const shot = useRoomShot(room); const [dock, setDock] = useState(150);
  const set = (r: MyRoomState) => st.set({ room: r }); const h = win.height - dock + 26; const wide = Math.min(win.width, 620);
  const speak = (t: string) => { setSay(t); clearTimeout(timer.current); timer.current = setTimeout(() => setSay(''), 2600); };
  useEffect(() => { const t = setTimeout(() => speak(lines(useStore.getState())[0]), 700); return () => { clearTimeout(t); clearTimeout(timer.current); }; }, []);
  const open = (m: Mode) => { setPicked(null); setSay(''); setTab(m === 'wear' ? 'head' : 'item'); setMode(m); };
  const share = async () => {
    if (busy) return; setBusy(true);
    try {
      const png = await shot.shoot(); const name = `keepy-room-${ymd()}.png`;
      if (Platform.OS === 'web') { const a = document.createElement('a'); a.href = `data:image/png;base64,${png}`; a.download = name; a.click(); toast('방 사진을 저장했어요'); }
      else { const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); f.write(Uint8Array.from(atob(png), c => c.charCodeAt(0))); await Sharing.shareAsync(f.uri, { mimeType: 'image/png', dialogTitle: '방 사진 보내기' }); }
    } catch { alert('사진을 만들지 못했어요', '잠시 뒤에 다시 해 주세요.'); } finally { setBusy(false); }
  };
  const tabs = mode === 'wear' ? WEARS : PUTS; const list = ITEMS.filter(i => has(owned, i.id) && (tabs.find(t => t.id === tab)?.test(i) ?? false)); const now = picked ? room.items.find(p => p.id === picked) : undefined;
  const use = (i: Item) => {
    tap(); if (i.kind === 'wear' && inUse(room, i)) { const wear = { ...room.wear }; delete wear[i.spot!]; return set({ ...room, wear }); }
    if (i.kind !== 'item') return set(withItem(room, i));
    if (!inUse(room, i)) { const next = withItem(room, i); if (next === room) return toast('방이 가득 찼어요. 하나를 치워 주세요'); set(next); } setPicked(i.id);
  };
  const flip = () => set({ ...room, items: room.items.map(p => (p.id === picked ? { ...p, flip: !p.flip } : p)) });
  const away = () => { const n = itemOf(picked!)!.name; set({ ...room, items: room.items.filter(p => p.id !== picked) }); setPicked(null); toast(`${n}, 상자에 넣었어요`); };
  const small = wide < 350; const pic = small ? 50 : 60;
  const DOCK: [string, React.ReactNode, () => void][] = [['꾸미기', <Thumb key="a" item={itemOf('f_sofa')!} size={pic} room={room} />, () => open('put')], ['옷장', <Dressed key="b" size={pic} room={room} />, () => open('wear')], ['상점', <Coin key="c" size={pic * 0.8} />, () => nav.navigate('Shop')], ['방 사진', <Art key="d" name="o_cam" size={pic} />, share]];
  return <View style={{ flex: 1, backgroundColor: C.ground }}>{focus && <StatusBar style={room.wall === 'wall_night' ? 'light' : 'dark'} />}
    <RoomView room={room} w={win.width} h={h} say={say} joy={!!say || mode === 'wear'} onKeepy={() => { const l = lines(useStore.getState()); speak(l[++turn.current % l.length]); }} edit={mode === 'put'} calm={mode !== 'live'} picked={picked} onPick={setPicked} onItems={items => st.set({ room: { ...useStore.getState().room, items } })} />
    <View pointerEvents="box-none" style={{ position: 'absolute', top: inset.top + 8, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {mode === 'live' ? <><IconBtn name="back" label="뒤로" bg={C.white} onPress={() => nav.goBack()} /><View style={{ flex: 1 }} /><IconBtn name="trophy" label="배지와 미션" bg={C.white} onPress={() => nav.navigate('Badges')} /><CoinPill /></> : <><View style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" onPress={() => { tap(); open('live'); speak(mode === 'wear' ? '마음에 쏙 들어요!' : '우리 집이 더 좋아졌어요!'); }} style={({ pressed }) => ({ minHeight: 48, borderRadius: 24, paddingHorizontal: 20, backgroundColor: C.ink, justifyContent: 'center', opacity: pressed ? 0.75 : 1 })}><T v="strong" c={C.white}>다 됐어요</T></Pressable></>}</View>
    <View onLayout={e => { const x = Math.round(e.nativeEvent.layout.height); if (Math.abs(x - dock) > 1) setDock(x); }} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: C.ground, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingTop: 16, paddingBottom: Math.max(inset.bottom, 12) }}>
      {mode === 'live' ? <View style={{ flexDirection: 'row', width: '100%', maxWidth: 480, alignSelf: 'center', paddingHorizontal: 10 }}>{DOCK.map(([n, p, f]) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={n} disabled={busy && n === '방 사진'} onPress={() => { tap(); f(); }} style={({ pressed }) => ({ flex: 1, alignItems: 'center', gap: 5, opacity: pressed || (busy && n === '방 사진') ? 0.55 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] })}><View style={{ width: pic + 14, height: pic + 14, borderRadius: 26, backgroundColor: C.soft, alignItems: 'center', justifyContent: 'center' }}>{p}</View><T v="strong" style={{ fontSize: 15 }}>{busy && n === '방 사진' ? '찍는 중' : n}</T></Pressable>)}</View>
        : <View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', gap: 14 }}>
          {now ? <View style={{ flexDirection: 'row', gap: 8, paddingHorizontal: 20, alignItems: 'center', minHeight: 44 }}><T v="strong" numberOfLines={1} style={{ flex: 1, fontSize: 17 }}>{itemOf(now.id)!.name}</T><Chip label="뒤집기" onPress={flip} /><Chip label="치우기" icon="trash" onPress={away} /></View> : <View style={{ paddingHorizontal: 20 }}><Chips>{tabs.map(t => <Chip key={t.id} label={t.name} on={tab === t.id} onPress={() => setTab(t.id)} />)}</Chips></View>}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 20 }}>
            {list.map(i => { const on = inUse(room, i); return <Pressable key={i.id} accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={i.name} onPress={() => use(i)} style={({ pressed }) => ({ width: 92, borderRadius: 22, paddingVertical: 10, alignItems: 'center', gap: 4, backgroundColor: C.soft, borderWidth: 2.5, borderColor: picked ? (picked === i.id ? C.ink : C.soft) : on ? C.ink : C.soft, opacity: pressed ? 0.7 : 1 })}><Thumb item={i} size={58} room={room} /><T v="tiny" c={C.ink} style={{ fontWeight: '600' }} numberOfLines={1}>{i.name}</T>{on && <View style={{ position: 'absolute', right: 6, top: 6, width: 22, height: 22, borderRadius: 11, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={13} color={C.white} width={3.4} /></View>}</Pressable>; })}
            <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Shop'); }} style={({ pressed }) => ({ width: 92, minHeight: 92, borderRadius: 22, alignItems: 'center', justifyContent: 'center', gap: 6, backgroundColor: '#FFF1CC', opacity: pressed ? 0.7 : 1 })}><Coin size={40} /><T v="tiny" c={C.ink} style={{ fontWeight: '700' }}>{list.length ? '더 보기' : '상점 가기'}</T></Pressable>
          </ScrollView></View>}</View>{shot.node}
  </View>;
}
