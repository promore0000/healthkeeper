import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { ART, type ArtName } from './art';
let still = Platform.OS === 'web' ? !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches : false;
if (Platform.OS !== 'web') AccessibilityInfo.isReduceMotionEnabled().then(x => { still = x; }).catch(() => {});
export const isStill = () => still;
/** 값이 바뀌면 부드럽게 따라가는 수. 움직임 줄이기를 켜면 바로 바뀐다 */
export function useTween(to: number, ms = 650, from?: number) {
  const [v, set] = useState(from ?? to); const cur = useRef(from ?? to);
  useEffect(() => {
    if (still || cur.current === to) { cur.current = to; set(to); return; }
    const a = cur.current, t0 = Date.now(); let id = 0;
    const step = () => { const k = Math.min(1, (Date.now() - t0) / ms); cur.current = k === 1 ? to : a + (to - a) * (1 - (1 - k) ** 3); set(cur.current); if (k < 1) id = requestAnimationFrame(step); };
    id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
  }, [to, ms]);
  return v;
}
/** 3D 그림. label을 주지 않으면 장식으로 보고 화면 읽기에서 뺀다. bob을 켜면 천천히 숨 쉬듯 움직인다 */
export function Art({ name, size, label, bob, style }: { name: ArtName; size: number; label?: string; bob?: boolean; style?: StyleProp<ViewStyle> }) {
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (!bob || still) return; const n = Platform.OS !== 'web'; const t = (to: number) => Animated.timing(y, { toValue: to, duration: 1400, easing: Easing.inOut(Easing.quad), useNativeDriver: n, isInteraction: false }); const l = Animated.loop(Animated.sequence([t(1), t(0)])); l.start(); return () => l.stop(); }, [bob, y]);
  const w = name === 'team' ? size * 1.5 : size;
  return <Animated.View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} aria-hidden={!label} importantForAccessibility={label ? 'yes' : 'no-hide-descendants'} style={[{ width: w, height: size, transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.025] }) }] }, style]}><Image source={ART[name]} resizeMode="contain" style={{ width: w, height: size }} /></Animated.View>;
}
/** 채워지는 반원. children은 반원 안쪽 아래에 놓인다. 넘치면 over 색으로 바뀐다 */
export function Gauge({ v, size, fill, track, over, thick = 0.12, children, label }: { v: number; size: number; fill: string; track: string; over?: string; thick?: number; children?: React.ReactNode; label?: string }) {
  const k = useTween(Math.min(1, Math.max(0, v)), 900, 0); const sw = size * thick, r = (size - sw) / 2, h = size / 2 + sw / 2, len = Math.PI * r; const d = `M${sw / 2} ${size / 2}A${r} ${r} 0 0 1 ${size - sw / 2} ${size / 2}`;
  return <View accessible={!!label} accessibilityRole={label ? 'image' : undefined} accessibilityLabel={label} style={{ width: size, height: h, alignItems: 'center', justifyContent: 'flex-end' }}>
    <View style={{ position: 'absolute', left: 0, top: 0 }}><Svg width={size} height={h}><Path d={d} stroke={track} strokeWidth={sw} strokeLinecap="round" fill="none" />{k > 0.004 && <Path d={d} stroke={over && v > 1.15 ? over : fill} strokeWidth={sw} strokeLinecap="round" fill="none" strokeDasharray={`${len * k} ${len * 2}`} />}</Svg></View>{children}</View>;
}
