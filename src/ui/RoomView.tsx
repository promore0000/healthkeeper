import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Image, PanResponder, Platform, Pressable, View } from 'react-native';
import Svg, { Circle, Defs, Ellipse, G, Image as SvgImage, Line, LinearGradient, Path, Polygon, Rect, Stop } from 'react-native-svg';
import { Asset } from 'expo-asset';
import type { MyRoomState, Placed } from '../lib/types';
import { boxes, frame, itemOf, moveItem, TALL, type Box, type WearSpot } from '../data/items'; import { ratio, ROOM_ART } from '../data/roomArt';
import { ART } from './art'; import { Bubble } from './kit'; import { isStill } from './fx'; import { C } from './theme';
const native = Platform.OS !== 'web';

// ── 벽과 바닥 ──
const cloud = (x: number, y: number, s: number) => `M${x} ${y}h${s * 3}a${s * 0.75} ${s * 0.75} 0 0 0 ${s * 0.1} ${-s * 1.45}a${s * 0.95} ${s * 0.95} 0 0 0 ${-s * 1.65} ${-s * 0.55}a${s * 0.72} ${s * 0.72} 0 0 0 ${-s * 1.25} ${s * 0.6}a${s * 0.72} ${s * 0.72} 0 0 0 ${-s * 0.2} ${s * 1.4}z`;
const star = (x: number, y: number, r: number) => `M${x} ${y - r}Q${x + r * 0.15} ${y - r * 0.15} ${x + r} ${y}Q${x + r * 0.15} ${y + r * 0.15} ${x} ${y + r}Q${x - r * 0.15} ${y + r * 0.15} ${x - r} ${y}Q${x - r * 0.15} ${y - r * 0.15} ${x} ${y - r}z`;
/** 늘 같은 자리에 흩뿌리려고 쓰는 정해진 난수 */
const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const seq = (n: number) => Array.from({ length: Math.max(0, Math.ceil(n)) }, (_, i) => i);
function Wall({ id, w, h, u }: { id: string; w: number; h: number; u: number }) {
  if (id === 'wall_mint') { const k = u / 9; return <><Rect width={w} height={h} fill="#BFE6D4" />{seq(w / k / 2 + 1).map(i => <Rect key={i} x={i * k * 2 - k / 2} width={k} height={h} fill="#D5F0E3" />)}</>; }
  if (id === 'wall_sky') { const s = u / 15; return <><Rect width={w} height={h} fill="#BFE3F7" />{seq(h / s / 5).flatMap(r => seq(w / s / 7.5 + 1).map(i => <Path key={`${r}.${i}`} d={cloud(i * s * 7.5 + (r % 2 ? -s * 2.6 : s * 1.1), r * s * 5 + s * 3.4, s * (r % 2 ? 0.8 : 1))} fill="#E6F5FD" />))}</>; }
  if (id === 'wall_pink') { const k = u / 8; return <><Rect width={w} height={h} fill="#FFD0DB" />{seq(h / k * 2).flatMap(r => seq(w / k + 1).map(i => <Circle key={`${r}.${i}`} cx={i * k + (r % 2 ? k / 2 : 0)} cy={r * k / 2 + k / 4} r={k * 0.12} fill="#FFF1F4" />))}</>; }
  if (id === 'wall_check') { const k = u / 8; return <><Rect width={w} height={h} fill="#E9F3D2" />{seq(w / k / 2 + 1).map(i => <Rect key={`a${i}`} x={i * k * 2} width={k} height={h} fill="#A9CB77" fillOpacity={0.42} />)}{seq(h / k / 2 + 1).map(i => <Rect key={`b${i}`} y={i * k * 2} width={w} height={k} fill="#A9CB77" fillOpacity={0.42} />)}</>; }
  if (id === 'wall_night') return <><Rect width={w} height={h} fill="#2D356B" />{seq(w * h / u / u * 46).map(i => { const x = rnd(i) * w, y = rnd(i + 500) * h, r = u * (0.006 + rnd(i + 90) * 0.016); return i % 3 ? <Circle key={i} cx={x} cy={y} r={r * 0.42} fill="#AEB8EE" /> : <Path key={i} d={star(x, y, r * 1.5)} fill="#FFE39A" />; })}</>;
  if (id === 'wall_sunset') { const hill = (y: number, a: number, s: number) => { let d = `M0 ${h}V${h * y}`; for (let x = 0; x < w; x += u * s) d += `q${u * s / 4} ${-u * a} ${u * s / 2} 0t${u * s / 2} 0`; return `${d}V${h}H0Z`; }; return <><Rect width={w} height={h} fill="#FFD3A5" /><Rect width={w} height={h * 0.34} fill="#FFB48A" /><Rect y={h * 0.34} width={w} height={h * 0.2} fill="#FFC498" /><Circle cx={w * 0.27} cy={h * 0.52} r={u * 0.15} fill="#FFF0C9" /><Path d={hill(0.62, 0.1, 0.9)} fill="#F2906F" /><Path d={hill(0.76, 0.08, 0.66)} fill="#D96F63" /></>; }
  if (id === 'wall_heart') { const k = u / 6; const heart = (x: number, y: number, r: number) => `M${x} ${y + r}C${x - r * 1.5} ${y} ${x - r * 0.9} ${y - r * 1.1} ${x} ${y - r * 0.35}C${x + r * 0.9} ${y - r * 1.1} ${x + r * 1.5} ${y} ${x} ${y + r}z`; return <><Rect width={w} height={h} fill="#F7C6E0" />{seq(h / k * 1.4 + 1).filter(r => r * k * 0.75 + k * 0.6 < h).flatMap(r => seq(w / k + 2).map(i => <Path key={`${r}.${i}`} d={heart((i - (r % 2 ? 0 : 0.5)) * k + k * 0.5, r * k * 0.75 + k * 0.4, k * 0.17)} fill={(i + r) % 3 ? '#FBE0EF' : '#EE8FC0'} />))}</>; }
  // 크림: 아래쪽에 낮은 판자벽
  const p = h * 0.66, k = u / 5; return <><Rect width={w} height={h} fill="#FFE3B8" /><Rect y={p} width={w} height={h - p} fill="#FFF3DC" /><Rect y={p - u * 0.014} width={w} height={u * 0.028} rx={u * 0.01} fill="#FFFAF0" />{seq(w / k + 1).map(i => <Line key={i} x1={i * k + k * 0.4} x2={i * k + k * 0.4} y1={p + u * 0.03} y2={h} stroke="#F3DFBE" strokeWidth={u * 0.006} />)}</>;
}
function Floor({ id, w, y0, h, u }: { id: string; w: number; y0: number; h: number; u: number }) {
  // 바닥 좌표(gx 옆, t 앞뒤 0~1)를 화면으로. 앞으로 올수록 벌어진다
  const d = h - y0; const X = (gx: number, t: number) => w / 2 + gx * (1 + 0.75 * t); const T = (k: number, n: number) => { const a = k / n; return a * 0.62 + a * a * 0.38; }; const Y = (t: number) => y0 + d * t; const half = w / 2 + u * 0.1;
  const quad = (a: number, b: number, t1: number, t2: number) => `${X(a, t1)},${Y(t1)} ${X(b, t1)},${Y(t1)} ${X(b, t2)},${Y(t2)} ${X(a, t2)},${Y(t2)}`;
  if (id === 'floor_tile' || id === 'floor_gym') {
    const gym = id === 'floor_gym'; const k = u / (gym ? 3.2 : 6), rows = gym ? 3 : 6, n = Math.ceil(half / k);
    return <><Rect y={y0} width={w} height={d} fill={gym ? '#5C7FA8' : '#FBF1E2'} />{seq(rows).flatMap(r => seq(n * 2).filter(i => (i + r) % 2 === 0).map(i => <Polygon key={`${r}.${i}`} points={quad((i - n) * k, (i - n + 1) * k, T(r, rows), T(r + 1, rows))} fill={gym ? '#6C90BA' : '#E9BFA0'} />))}{gym && seq(w * d / u / u * 60).map(i => { const y = Y(T(rnd(i + 40) * 6, 6)); return <Circle key={i} cx={rnd(i) * w} cy={y} r={u * 0.004} fill={i % 2 ? '#BFD6EE' : '#3F6089'} />; })}</>;
  }
  if (id === 'floor_carpet') return <><Rect y={y0} width={w} height={d} fill="#F2A7B5" />{seq(w * d / u / u * 130).map(i => { const t = rnd(i + 300); return <Ellipse key={i} cx={rnd(i) * w} cy={Y(t)} rx={u * (0.006 + t * 0.008)} ry={u * (0.003 + t * 0.004)} fill={i % 2 ? '#F8BDC8' : '#E793A3'} />; })}</>;
  if (id === 'floor_stone') { const rows = 7; return <><Rect y={y0} width={w} height={d} fill="#A9A5BA" />{seq(rows).flatMap(r => { const t1 = T(r, rows), t2 = T(r + 1, rows), k = u / 6.5, n = Math.ceil(half / k) + 1; return seq(n * 2).map(i => { const g = (i - n + (r % 2 ? 0.5 : 0) + (rnd(i + r * 31) - 0.5) * 0.16) * k; const t = (t1 + t2) / 2; return <Ellipse key={`${r}.${i}`} cx={X(g + k / 2, t)} cy={Y(t)} rx={k * (1 + 0.75 * t) * (0.42 + rnd(i * 3 + r) * 0.05)} ry={d * (t2 - t1) * 0.43} fill={['#DAD7E6', '#CFCBDD', '#E5E1EC'][Math.floor(rnd(i * 7 + r) * 3)]} />; }); })}</>; }
  if (id === 'floor_grass') return <><Rect y={y0} width={w} height={d} fill="#8CC96B" />{seq(4).map(r => <Polygon key={r} points={quad(-half, half, T(r * 2 + 1, 8), T(r * 2 + 2, 8))} fill="#97D277" />)}{seq(w * d / u / u * 44).map(i => { const t = rnd(i + 200), x = rnd(i) * w, y = Y(t), s = u * (0.012 + t * 0.014); return i % 6 ? <Path key={i} d={`M${x - s} ${y}l${s * 0.5} ${-s}l${s * 0.5} ${s}l${s * 0.5} ${-s * 1.25}l${s * 0.5} ${s * 1.25}z`} fill="#6FB24F" /> : <G key={i}>{seq(5).map(p => <Circle key={p} cx={x + Math.cos(p * 1.257) * s * 0.55} cy={y + Math.sin(p * 1.257) * s * 0.4} r={s * 0.34} fill="#FFFFFF" />)}<Circle cx={x} cy={y} r={s * 0.28} fill="#FFC93C" /></G>; })}</>;
  if (id === 'floor_cloud') return <><Rect y={y0} width={w} height={d} fill="#CFE8FA" />{seq(6).flatMap(r => { const t = (r + 0.5) / 6, k = u * (0.16 + t * 0.1); return seq(w / k / 1.5 + 2).map(i => <Ellipse key={`${r}.${i}`} cx={(i - (r % 2 ? 0.5 : 0)) * k * 1.5} cy={Y(t) + d * 0.03} rx={k * (0.7 + rnd(i + r * 17) * 0.25)} ry={d * 0.085} fill={['#E4F3FD', '#F3FAFF', '#DBEEFB'][(i + r) % 3]} />); })}</>;
  if (id === 'floor_star') return <><Rect y={y0} width={w} height={d} fill="#4A4E96" />{seq(4).map(r => <Polygon key={r} points={quad(-half, half, T(r * 2 + 1, 8), T(r * 2 + 2, 8))} fill="#545AA6" />)}{seq(w * d / u / u * 40).map(i => { const t = rnd(i + 210), x = rnd(i + 3) * w; return i % 4 ? <Circle key={i} cx={x} cy={Y(t)} r={u * (0.003 + t * 0.004)} fill="#AEB8EE" /> : <Path key={i} d={star(x, Y(t), u * (0.014 + t * 0.016))} fill="#FFE39A" />; })}</>;
  const k = u / 5.2, n = Math.ceil(half / k), rows = 5; return <><Rect y={y0} width={w} height={d} fill="#E3A869" />{seq(n * 2).flatMap(i => seq(rows + 1).map(r => { const s = i % 2 ? 0.5 : 0; const a = Math.max(0, r - s), b = Math.min(rows, r + 1 - s); if (b <= a) return null; const c = ['#E3A869', '#DDA060', '#E9B276', '#E6AC6E'][Math.floor(rnd(i * 5 + r * 3) * 4)]; return <Polygon key={`${i}.${r}`} points={quad((i - n) * k, (i - n + 1) * k, T(a, rows), T(b, rows))} fill={c} stroke="#C98D4F" strokeWidth={u * 0.004} />; }))}</>;
}
/** 벽, 바닥, 걸레받이. Svg 안에서 쓴다 */
function Back({ room, w, h }: { room: Pick<MyRoomState, 'wall' | 'floor'>; w: number; h: number }) {
  const id = 'r' + useId().replace(/\W/g, ''); const { u, horizon: y } = frame(w, h), b = u * 0.045; const night = room.wall === 'wall_night';
  return <><Defs><LinearGradient id={id} x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor="#3A1F00" stopOpacity="0.22" /><Stop offset="1" stopColor="#3A1F00" stopOpacity="0" /></LinearGradient></Defs>
    <Floor id={room.floor} w={w} y0={y} h={h} u={u} /><Rect y={y} width={w} height={(h - y) * 0.3} fill={`url(#${id})`} /><G>{/* 벽 무늬가 바닥으로 삐져나오지 않게 걸레받이가 덮는다 */}<Wall id={room.wall} w={w} h={y} u={u} /></G><Rect y={y - b} width={w} height={b} fill={night ? '#46508F' : '#FFFBF3'} /><Rect y={y - u * 0.006} width={w} height={u * 0.006} fill={night ? '#232A56' : '#E8D9C2'} /></>;
}
/** 벽지와 바닥 견본 */
export function Swatch({ id, size, r = 18 }: { id: string; size: number; r?: number }) {
  const wall = itemOf(id)?.kind === 'wall'; return <View style={{ width: size, height: size, borderRadius: r, overflow: 'hidden' }}><Svg width={size} height={size}>{wall ? <Wall id={id} w={size} h={size} u={size * 1.35} /> : <Floor id={id} w={size} y0={-size * 0.12} h={size} u={size * 1.35} />}</Svg></View>;
}

// ── 하루 ──
const LAYERS: WearSpot[] = ['body', 'face', 'head', 'hand'];
/** 발바닥이 그림의 아래에서 이만큼 위에 있다 (640 가운데 600) */
const FOOT = 600 / 640;
const layersOf = (room: Pick<MyRoomState, 'wear' | 'color'>, joy?: boolean): number[] => {
  const body = (joy ? ROOM_ART[`k_${room.color}_joy`] ?? ROOM_ART.k_yellow_joy : ROOM_ART[`k_${room.color}`]) ?? ROOM_ART[`k_${room.color}`] ?? ROOM_ART.k_yellow;
  return [body?.src ?? (joy ? ART.cheer : ART.hi), ...(body ? LAYERS.map(l => ROOM_ART[room.wear[l] ?? '']?.src).filter(x => x !== undefined) : [])];
};
/** 옷을 입은 하루 한 장 */
export function Dressed({ room, size, joy }: { room: Pick<MyRoomState, 'wear' | 'color'>; size: number; joy?: boolean }) {
  const all = layersOf(room); const smile = layersOf(room, true)[0];
  // 웃는 얼굴은 미리 겹쳐 두고 보이기만 한다. 누를 때 그림을 새로 읽으면 깜빡인다
  return <View aria-hidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>{all.map((src, i) => <React.Fragment key={`${i}.${src}`}><Image source={src} fadeDuration={0} style={{ position: 'absolute', width: size, height: size, opacity: i === 0 && joy ? 0 : 1 }} />{i === 0 && <Image source={smile} fadeDuration={0} style={{ position: 'absolute', width: size, height: size, opacity: joy ? 1 : 0 }} />}</React.Fragment>)}</View>;
}
/** 칸 안의 자리를 화면 자리로 */
const place = (list: Box[], w: number, h: number): Box[] => { const { u, left, top } = frame(w, h); return list.map(b => ({ ...b, x: left + b.x * u, y: top + b.y * u, w: b.w * u, h: b.h * u })); };
const keepyAt = (w: number, h: number) => { const { u } = frame(w, h); const size = u * (ROOM_ART.k_yellow ? 0.64 : 0.54); return { size, x: w / 2 - size / 2, y: h - u * TALL * 0.1 - size * FOOT }; };
const KEEPY_Z = 10 + 90;
function Pet({ room, w, h, say, joy, onPress, calm }: { room: MyRoomState; w: number; h: number; say?: string; joy?: boolean; onPress?: () => void; calm?: boolean }) {
  const { size, x, y } = keepyAt(w, h); const bob = useRef(new Animated.Value(0)).current, hop = useRef(new Animated.Value(0)).current, walk = useRef(new Animated.Value(0)).current;
  const go = (v: Animated.Value, toValue: number, duration: number, easing = Easing.inOut(Easing.quad)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });
  useEffect(() => { if (isStill()) return; const l = Animated.loop(Animated.sequence([go(bob, 1, 1300), go(bob, 0, 1300)])); l.start(); return () => l.stop(); }, [bob]);
  // 가끔 옆으로 통통 걸어갔다 돌아온다
  useEffect(() => {
    if (calm || isStill()) { go(walk, 0, 200).start(); return; }
    let i = 0; const step = () => { const to = [0.5, -0.6, 0, 0.7, -0.4, 0][i++ % 6]; Animated.parallel([go(walk, to, 1500), Animated.sequence(seq(4).flatMap(() => [go(hop, 0.22, 185, Easing.out(Easing.quad)), go(hop, 0, 185, Easing.in(Easing.quad))]))]).start(); };
    const t = setInterval(step, 7000); return () => clearInterval(t);
  }, [calm, walk, hop]);
  const jump = () => { onPress?.(); if (isStill()) return; hop.stopAnimation(); Animated.sequence([go(hop, 1, 210, Easing.out(Easing.quad)), go(hop, 0, 210, Easing.in(Easing.quad)), go(hop, 0.4, 140, Easing.out(Easing.quad)), go(hop, 0, 140, Easing.in(Easing.quad))]).start(); };
  const tx = walk.interpolate({ inputRange: [-1, 1], outputRange: [-size * 0.32, size * 0.32] }); const lift = hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.17] });
  const pet = <Animated.View style={{ transform: [{ translateY: lift }, { scaleY: bob.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] }) }], transformOrigin: 'bottom' }}><Dressed room={room} size={size} joy={joy} /></Animated.View>;
  return <Animated.View pointerEvents={onPress ? 'box-none' : 'none'} style={{ position: 'absolute', left: x, top: y, width: size, height: size, zIndex: KEEPY_Z * 10, transform: [{ translateX: tx }] }}>
    <Animated.View pointerEvents="none" style={{ position: 'absolute', width: size, height: size, transformOrigin: `50% ${FOOT * 100}%`, transform: [{ scale: hop.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }) }] }}><Oval x={size * 0.23} y={size * FOOT} w={size * 0.54} k={0.17} a={0.24} /></Animated.View>
    {onPress ? <Pressable accessibilityRole="button" accessibilityLabel="하루에게 말 걸기" onPress={jump}>{pet}</Pressable> : pet}
    {!!say && <View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', bottom: size * (ROOM_ART.k_yellow ? 0.84 : 0.92), left: -size * 0.25, width: size * 1.5, alignItems: 'center' }}><Bubble text={say} bg={C.ink} c={C.white} /></View>}
  </Animated.View>;
}

// ── 물건 ──
/** 그림이 있으면 그림을, 없으면 색 덩어리를 그린다 */
export function ItemPic({ id, w, h, flip }: { id: string; w: number; h: number; flip?: boolean }) {
  const a = ROOM_ART[id]; const c = itemOf(id)?.c ?? C.off; const transform = flip ? [{ scaleX: -1 }] : undefined;
  return a ? <Image source={a.src} fadeDuration={0} resizeMode="stretch" style={{ width: w, height: h, transform }} /> : <View style={{ width: w, height: h, borderRadius: Math.min(w, h) * 0.28, backgroundColor: c, transform }} />;
}
/** 동그라미를 눌러 만든 타원 그림자. 높이만 줄인 View는 알약처럼 각져 보인다 */
const Oval = ({ x, y, w, k, a }: { x: number; y: number; w: number; k: number; a: number }) => <View pointerEvents="none" style={{ position: 'absolute', left: x, top: y - w / 2, width: w, height: w, borderRadius: w / 2, backgroundColor: `rgba(40,20,0,${a})`, transform: [{ scaleY: k }] }} />;
const Shadow = ({ b, small }: { b: Box; small: boolean }) => <Oval x={b.w * 0.04} y={b.h - b.w * 0.02} w={b.w * 0.92} k={small ? 0.13 : 0.15} a={0.17} />;
const Thing = ({ b }: { b: Box }) => <>{(b.item.place === 'floor' || b.item.place === 'small') && <Shadow b={b} small={b.item.place === 'small'} />}<ItemPic id={b.item.id} w={b.w} h={b.h} flip={b.flip} /></>;
const MOVES: [string, string, number, number][] = [['left', '왼쪽으로', -0.05, 0], ['right', '오른쪽으로', 0.05, 0], ['up', '뒤로', 0, -0.04], ['down', '앞으로', 0, 0.04]];
interface EditProps { items: Placed[]; w: number; h: number; on: boolean; onPick: (id: string) => void; onItems: (items: Placed[]) => void }
/** 끌어서 옮기는 물건. 화면 읽기를 쓰면 동작 메뉴로 옮긴다 */
function Drag({ b, ...props }: EditProps & { b: Box }) {
  const pan = useRef(new Animated.ValueXY()).current; const [up, setUp] = useState(false); const live = useRef({ b, ...props }); live.current = { b, ...props };
  const move = (dx: number, dy: number) => { const { items, onItems, b: x } = live.current; const p = items[x.at]; if (p) onItems(moveItem(items, { ...p, x: p.x + dx, y: p.y + dy }, ratio)); };
  const hand = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true, onPanResponderTerminationRequest: () => false,
    onPanResponderGrant: () => { live.current.onPick(live.current.b.item.id); setUp(true); }, onPanResponderMove: (_, g) => pan.setValue({ x: g.dx, y: g.dy }),
    onPanResponderRelease: (_, g) => { setUp(false); if (Math.abs(g.dx) + Math.abs(g.dy) > 4) { const { u } = frame(live.current.w, live.current.h); move(g.dx / u, g.dy / u / TALL); } pan.setValue({ x: 0, y: 0 }); }, onPanResponderTerminate: () => { setUp(false); pan.setValue({ x: 0, y: 0 }); },
  }), [pan]);
  return <Animated.View {...hand.panHandlers} accessible accessibilityRole="button" accessibilityLabel={`${b.item.name}, 끌어서 옮기기`} aria-selected={props.on} accessibilityActions={[{ name: 'activate', label: '고르기' }, ...MOVES.map(([name, label]) => ({ name, label }))]} onAccessibilityAction={e => { const m = MOVES.find(x => x[0] === e.nativeEvent.actionName); if (m) move(m[2], m[3]); else props.onPick(b.item.id); }}
    {...(native ? null : ({ tabIndex: 0, onKeyDown: (e: { key: string; preventDefault: () => void }) => { const m = MOVES.find(x => `arrow${x[0]}` === e.key.toLowerCase()); if (m) { e.preventDefault(); move(m[2], m[3]); } else if (e.key === 'Enter') props.onPick(b.item.id); } } as object))}
    style={[{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, zIndex: up ? 5000 : Math.round(b.z * 10), transform: [{ translateX: pan.x }, { translateY: pan.y }, { scale: up ? 1.05 : 1 }] }, !native && ({ touchAction: 'none', cursor: 'grab', userSelect: 'none', outlineStyle: 'none' } as object)]}>
    <Thing b={b} />{props.on && <View pointerEvents="none" style={{ position: 'absolute', left: -7, top: -7, right: -7, bottom: -7, borderRadius: 18, borderWidth: 3, borderColor: C.white, boxShadow: '0 0 0 2px rgba(23,24,26,.55)' }} />}</Animated.View>;
}
export interface RoomViewProps {
  room: MyRoomState; w: number; h: number; /** 읽어 줄 이름. 없으면 장식 */ label?: string; say?: string; joy?: boolean; onKeepy?: () => void;
  /** 꾸미는 중: 물건을 끌 수 있고 하루는 가만히 있는다 */ edit?: boolean; picked?: string | null; onPick?: (id: string | null) => void; onItems?: (items: Placed[]) => void; /** 하루가 돌아다니지 않는다 */ calm?: boolean;
}
/** 방 한 칸. 크기만 주면 어디에서든 작게도 그릴 수 있다 */
export function RoomView({ room, w, h, label, say, joy, onKeepy, edit, picked, onPick, onItems, calm }: RoomViewProps) {
  const all = useMemo(() => place(boxes(room.items, ratio), w, h), [room.items, w, h]);
  return <View accessible={!!label && !onKeepy && !edit} accessibilityRole={label && !onKeepy && !edit ? 'image' : undefined} accessibilityLabel={label} style={{ width: w, height: h, overflow: 'hidden', zIndex: 0 }}>
    <View aria-hidden pointerEvents="none" style={{ position: 'absolute' }}><Svg width={w} height={h}><Back room={room} w={w} h={h} /></Svg></View>
    {edit && <Pressable aria-hidden tabIndex={-1} onPress={() => onPick?.(null)} style={{ position: 'absolute', width: w, height: h }} />}
    {all.map(b => edit ? <Drag key={b.item.id} b={b} items={room.items} w={w} h={h} on={picked === b.item.id} onPick={id => onPick?.(id)} onItems={x => onItems?.(x)} />
      : <View key={b.item.id} pointerEvents="none" style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, zIndex: Math.round(b.z * 10) }}><Thing b={b} /></View>)}
    <Pet room={room} w={w} h={h} say={say} joy={joy} onPress={edit ? undefined : onKeepy} calm={calm || edit} />
  </View>;
}

// ── 방 사진 ──
const SHOT = { w: 1080, h: 1800 };
type Shot = { key: string; src: number; x: number; y: number; w: number; h: number; flip: boolean; shade?: { cx: number; cy: number; rx: number; ry: number } };
function shots(room: MyRoomState): Shot[] {
  const { w, h } = SHOT; const k = keepyAt(w, h); const all = place(boxes(room.items, ratio), w, h); const pet: Shot[] = layersOf(room, true).map((src, i) => ({ key: `k${i}`, src, x: k.x, y: k.y, w: k.size, h: k.size, flip: false, shade: i ? undefined : { cx: w / 2, cy: k.y + k.size * FOOT, rx: k.size * 0.3, ry: k.size * 0.045 } }));
  const things = (list: Box[]): Shot[] => list.filter(b => ROOM_ART[b.item.id]).map(b => ({ key: b.item.id, src: ROOM_ART[b.item.id]!.src, x: b.x, y: b.y, w: b.w, h: b.h, flip: b.flip, shade: b.item.place === 'floor' || b.item.place === 'small' ? { cx: b.x + b.w / 2, cy: b.y + b.h - b.w * 0.02, rx: b.w * 0.45, ry: b.w * 0.065 } : undefined }));
  return [...things(all.filter(b => b.z <= KEEPY_Z)), ...pet, ...things(all.filter(b => b.z > KEEPY_Z))];
}
type Painter = { toDataURL: (done: (b64: string) => void, o?: object) => void };
/** 방 사진 만들기. node를 화면 어딘가에 그려 두고 shoot()을 부르면 PNG(base64)가 나온다.
 * 기기에서는 Svg가 그림까지 한 장으로 굽고, 웹에서는 배경만 Svg로 굽고 그림은 캔버스에 얹는다. */
export function useRoomShot(room: MyRoomState) {
  const [on, setOn] = useState(false); const ref = useRef<Svg>(null); const list = shots(room); const { w, h } = SHOT; const k = 0.25;
  const node = on ? <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', left: -9999, top: 0, width: w * k, height: h * k }}><Svg ref={ref} width={w * k} height={h * k} viewBox={`0 0 ${w} ${h}`}><Back room={room} w={w} h={h} />{native && list.map(s => <React.Fragment key={s.key}>{s.shade && <Ellipse {...s.shade} fill="#281400" fillOpacity={0.17} />}<G transform={s.flip ? `translate(${s.x * 2 + s.w} 0) scale(-1 1)` : undefined}><SvgImage href={s.src} x={s.x} y={s.y} width={s.w} height={s.h} preserveAspectRatio="none" /></G></React.Fragment>)}</Svg></View> : null;
  const shoot = async (): Promise<string> => {
    setOn(true);
    try {
      // 그림을 읽을 시간을 준다. 다 읽었는지 알려 주는 신호가 Svg에는 없다
      await new Promise(r => setTimeout(r, native ? 900 : 250));
      const back = await new Promise<string>((done, no) => { const p = ref.current as unknown as Painter | null; if (!p) return no(new Error('방을 그리지 못했어요')); setTimeout(() => no(new Error('사진을 만드는 데 너무 오래 걸려요')), 8000); p.toDataURL(done, { width: w, height: h }); });
      if (native) return back.replace(/\s/g, '');
      const load = (src: string) => new Promise<CanvasImageSource>((done, no) => { const i = new globalThis.Image(); i.onload = () => done(i); i.onerror = no; i.src = src; });
      const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d')!; g.drawImage(await load(`data:image/png;base64,${back}`), 0, 0, w, h);
      for (const s of list) { if (s.shade) { g.fillStyle = 'rgba(40,20,0,.17)'; g.beginPath(); g.ellipse(s.shade.cx, s.shade.cy, s.shade.rx, s.shade.ry, 0, 0, 7); g.fill(); } g.save(); if (s.flip) { g.translate(s.x * 2 + s.w, 0); g.scale(-1, 1); } g.drawImage(await load(Asset.fromModule(s.src).uri), s.x, s.y, s.w, s.h); g.restore(); }
      return cv.toDataURL('image/png').split(',')[1];
    } finally { setOn(false); }
  };
  return { node, shoot };
}

/** 코인 그림. 하루의 몸처럼 케틀벨 무늬를 새겼다 */
export const Coin = ({ size = 22 }: { size?: number }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Circle cx="12" cy="12.600" r="11" fill="#D98A00" /><Circle cx="12" cy="11.600" r="11" fill="#FFC93C" /><Circle cx="12" cy="11.600" r="8.600" fill="#FFB31F" /><Path d="M9.300 10.200C8.700 8.900 8.300 7.900 8.500 7.100 8.700 6.100 9.500 5.700 10.500 5.700h3c1 0 1.800.4 2 1.400.2.8-.2 1.800-.8 3.100a4.600 4.600 0 0 1 2 3.800c0 1.200-.5 2.200-1.200 3h-7a4.500 4.500 0 0 1-1.200-3 4.600 4.600 0 0 1 2-3.800zm1.500-.7a4.800 4.800 0 0 1 2.400 0c.4-.9.7-1.500.6-1.900-.1-.3-.3-.4-.7-.4h-2.200c-.4 0-.6.1-.7.400-.1.4.2 1 .6 1.900z" fill="#FFF3CF" /></Svg>;
