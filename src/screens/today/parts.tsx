import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { tap, T, useTone } from '../../ui/kit'; import { isStill, useTween } from '../../ui/fx';
import { Icon, type IconName } from '../../ui/Icon';
export const won = (x: number) => Math.round(x).toLocaleString('ko-KR');
/** 색 면 안에서 쓰는 크고 둥근 버튼 */
export function Round({ icon, label, onPress, size = 56, bg, color, off }: { icon: IconName; label: string; onPress: () => void; size?: number; bg?: string; color?: string; off?: boolean }) {
  const t = useTone();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} aria-disabled={!!off} disabled={off} hitSlop={4} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: off ? t.deep : bg ?? t.deep, opacity: pressed ? 0.75 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}><Icon name={icon} size={size * 0.46} color={off ? t.sub : color ?? t.on} width={2.6} /></Pressable>;
}
/** 색 면 안의 한 줄. 테두리 대신 그 면의 진한 색으로 나눈다 */
export function Line({ title, sub, right, onPress, last, label }: { title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; label?: string }) {
  const t = useTone(); const st: StyleProp<ViewStyle> = [{ minHeight: 60, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }, !last && { borderBottomWidth: 1.5, borderBottomColor: t.deep }];
  const inner = <><View style={{ flex: 1, gap: 1 }}><T v="strong" style={{ fontSize: 17 }}>{title}</T>{!!sub && <T v="sub" numberOfLines={2}>{sub}</T>}</View>{typeof right === 'string' ? <T v="strong" style={{ fontSize: 17 }}>{right}</T> : right}</>;
  return onPress ? <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [st, pressed && { opacity: 0.6 }]}>{inner}</Pressable> : <View style={st}>{inner}</View>;
}
/** 옆으로 이어 붙여도 끊기지 않는 물결 한 줄 */
const wavePath = (w: number, h: number, period: number, amp: number) => { let d = `M0 ${amp}`; for (let x = 0; x < w + period; x += period) d += `Q${x + period / 4} ${-amp} ${x + period / 2} ${amp}T${x + period} ${amp}`; return `${d}V${h}H0Z`; };
function Wave({ width, height, color, period, amp, ms, back }: { width: number; height: number; color: string; period: number; amp: number; ms: number; back?: boolean }) {
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => { if (isStill()) return; const l = Animated.loop(Animated.timing(x, { toValue: 1, duration: ms, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' })); l.start(); return () => l.stop(); }, [ms, x]);
  return <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: back ? [-period, 0] : [0, -period] }) }] }}><Svg width={width + period * 2} height={height}><Path d={wavePath(width + period, height, period, amp)} fill={color} /></Svg></Animated.View>;
}
/** level(0~1)만큼 아래에서 차오르는 물. float는 물에 떠서 함께 오르내린다 */
export function Water({ level, width, height, back, front, float, floatSize = 0 }: { level: number; width: number; height: number; back: string; front: string; float?: React.ReactNode; floatSize?: number }) {
  const v = useTween(Math.min(1, Math.max(0, level)), 900, 0); const top = height * (1 - v);
  return <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height, overflow: 'visible' }}>
    <View style={{ position: 'absolute', left: 0, right: 0, top, bottom: 0 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, top: -12, bottom: 0, overflow: 'hidden' }}><Wave width={width} height={height + 40} color={back} period={260} amp={9} ms={7000} back /></View>
      {float && <View style={{ position: 'absolute', right: Math.max(18, (width - 620) / 2 + 18), top: -floatSize * 0.72 }}>{float}</View>}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' }}><Wave width={width} height={height + 40} color={front} period={340} amp={8} ms={5200} /></View>
    </View></View>;
}
