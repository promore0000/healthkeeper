import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Platform, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { parseNum } from '../../lib/nutrition';
import { Block, Chip, D, IconBtn, T } from '../../ui/kit';
import { RH, Roll } from './Roll'; import { isStill, useTween } from '../../ui/fx'; import { C, DISPLAY, TONE, type ToneName } from '../../ui/theme';

/** 온보딩 화면 틀. 머리줄과 아래 버튼은 그대로 두고 가운데만 넘어간다 */
export function Frame({ id, dir, tone = 'plain', progress, onBack, footer, children }: { id: string; dir: number; tone?: ToneName; progress?: number; onBack?: () => void; footer?: React.ReactNode; children: (h: number) => React.ReactNode }) {
  const i = useSafeAreaInsets(); const win = useWindowDimensions(); const t = TONE[tone]; const [h, setH] = useState(win.height - i.top - 56 - 110); const v = useTween(progress ?? 0, 420);
  const x = useRef(new Animated.Value(1)).current; const seen = useRef(id);
  useLayoutEffect(() => { if (seen.current === id) return; seen.current = id; if (isStill()) return; x.setValue(0); const a = Animated.timing(x, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' }); a.start(); return () => { a.stop(); x.setValue(1); }; }, [id, x]);
  return <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: t.bg }}><StatusBar style={t.on === C.white ? 'light' : 'dark'} />
    <Block tone={tone} style={{ paddingTop: i.top + 4, paddingBottom: 4, paddingHorizontal: 9, minHeight: i.top + 52, gap: 0 }}>{onBack && <IconBtn name="back" label="뒤로" onPress={onBack} />}</Block>
    {progress !== undefined && <View accessibilityRole="progressbar" accessibilityLabel="진행" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)} style={{ height: 4, backgroundColor: C.soft }}><View style={{ height: 4, width: `${v * 100}%`, backgroundColor: C.fire, borderTopRightRadius: 2, borderBottomRightRadius: 2 }} /></View>}
    <Animated.View style={{ flex: 1, opacity: x, transform: [{ translateX: x.interpolate({ inputRange: [0, 1], outputRange: [dir * 36, 0] }) }] }} onLayout={e => setH(e.nativeEvent.layout.height)}>
      <ScrollView key={id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}><Block tone={tone} style={{ minHeight: h, paddingTop: progress === undefined ? 12 : 30, paddingBottom: 20, gap: 28 }}>{children(h)}</Block></ScrollView>
    </Animated.View>
    {footer && <Block tone={tone} style={{ paddingTop: 8, paddingBottom: Math.max(i.bottom, 16), gap: 8 }}>{footer}</Block>}
  </KeyboardAvoidingView>;
}
/** 두 줄짜리 큰 질문 */
export function Ask({ q, sub }: { q: string; sub?: string }) {
  const { width } = useWindowDimensions(); const z = width < 350 ? 25 : 28;
  return <View style={{ gap: 8 }}><T v="h1" accessibilityRole="header" style={{ fontSize: z, lineHeight: Math.round(z * 1.36), letterSpacing: -1 }}>{q}</T>{!!sub && <T v="body" c={C.sub}>{sub}</T>}</View>;
}
const list = (a: number, b: number) => Array.from({ length: Math.max(1, b - a + 1) }, (_, i) => a + i);
const TENTHS = list(0, 9);
/** 굴려서 고르거나 직접 적는 숫자. decimal이면 소수 첫째 자리 바퀴가 하나 더 붙는다 */
export function Dial({ label, unit, value, onChange, min, max, decimal, rows = 3, onSubmit }: { label: string; unit: string; value: string; onChange: (v: string) => void; min: number; max: number; decimal?: boolean; rows?: number; onSubmit?: () => void }) {
  const n = parseNum(value); const fits = (decimal || Number.isInteger(n)) && n >= min && n < max + 1; const [type, setType] = useState(!fits); const [on, setOn] = useState(false);
  const whole = Math.floor(n + 1e-9), tenth = Math.round((n - whole) * 10); const ints = useMemo(() => list(min, max), [min, max]); const H = RH * rows;
  // 두 바퀴를 동시에 굴려도 서로의 값을 덮어쓰지 않게 마지막 값을 따로 들고 있는다
  const cur = useRef([whole, tenth]); cur.current = [whole, tenth];
  const put = (k: 0 | 1, x: number) => { cur.current[k] = x; onChange(decimal ? String(cur.current[0] + cur.current[1] / 10) : String(x)); };
  const roll = () => { const k = Math.min(max, Math.max(min, n)); onChange(String(decimal ? Math.round(k * 10) / 10 : Math.round(k))); setType(false); };
  return <View style={{ gap: 16, alignItems: 'center' }}>
    {type ? <View style={{ alignSelf: 'stretch', height: Math.min(H, 260), justifyContent: 'center' }}><View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 104, borderRadius: 28, backgroundColor: on ? C.white : C.soft, borderWidth: 2, borderColor: on ? C.ink : C.soft, gap: 8 }}>
      <TextInput accessibilityLabel={`${label} 직접 입력`} autoFocus selectTextOnFocus keyboardType={unit === '세' ? 'number-pad' : 'decimal-pad'} inputMode={unit === '세' ? 'numeric' : 'decimal'} maxLength={5} value={value} onFocus={() => setOn(true)} onBlur={() => setOn(false)} blurOnSubmit={false} submitBehavior="submit" onSubmitEditing={onSubmit} onChangeText={x => onChange((unit === '세' ? x.replace(/\D/g, '') : x.replace(',', '.').replace(/[^\d.]/g, '')).replace(/^(\d*\.?\d?).*$/, '$1'))} style={[{ fontFamily: DISPLAY, fontSize: 52, height: 84, width: 158, textAlign: 'right', color: C.ink, padding: 0 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} /><T v="h2" c={C.sub} style={{ width: 62, paddingTop: 14 }}>{unit}</T></View></View>
      : <View style={{ alignSelf: 'stretch', alignItems: 'center' }}><View style={{ position: 'absolute', left: 0, right: 0, top: (H - RH) / 2, height: RH, borderRadius: 24, backgroundColor: C.soft }} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ width: 44 }} /><Roll label={label} unit={decimal ? '' : unit} items={ints} value={whole} onChange={x => put(0, x)} width={decimal ? 104 : 116} rows={rows} />{decimal && <><D size={50} style={{ marginLeft: -12, marginRight: -14 }}>.</D><Roll label={`${label} 소수점 아래`} unit={unit} items={TENTHS} value={tenth} onChange={x => put(1, x)} width={64} rows={rows} /></>}<T v="h2" c={C.sub} style={{ width: 44, paddingTop: 12 }} numberOfLines={1}>{unit}</T></View></View>}
    <Chip icon={type ? undefined : 'pen'} label={type ? '굴려서 고르기' : '직접 입력'} onPress={() => (type ? roll() : setType(true))} />
  </View>;
}
