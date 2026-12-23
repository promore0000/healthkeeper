import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { C, FONT } from './theme';
import { Icon, type IconName } from './Icon';

const V = StyleSheet.create({
  big: { fontSize: 44, fontWeight: '800', letterSpacing: -1.6 }, h1: { fontSize: 25, fontWeight: '700', letterSpacing: -0.7, lineHeight: 34 }, h2: { fontSize: 19, fontWeight: '700', letterSpacing: -0.4, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 }, strong: { fontSize: 16, fontWeight: '600', lineHeight: 23 }, sub: { fontSize: 14, lineHeight: 20, color: C.sub }, tiny: { fontSize: 13, lineHeight: 18, color: C.sub },
});
/** 웹에서 한글이 낱말 중간에 끊기지 않게 한다 */
const KEEP = Platform.OS === 'web' ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as object) : null;
export function T({ v = 'body', c, style, ...p }: TextProps & { v?: keyof typeof V; c?: string; style?: StyleProp<TextStyle> }) {
  return <Text maxFontSizeMultiplier={1.4} lineBreakStrategyIOS="hangul-word" {...p} style={[{ fontFamily: FONT, letterSpacing: -0.2, color: C.ink, fontVariant: ['tabular-nums'] }, KEEP, V[v], c ? { color: c } : null, style]} />;
}
/** 화면에서 가장 큰 숫자. 글자 옆 여백만큼 당겨 왼쪽 줄을 맞춘다 */
export function Num({ size = 56, children, style, ...p }: TextProps & { size?: number }) {
  return <T {...p} style={[{ fontSize: size, lineHeight: Math.round(size * 1.16), fontWeight: '800', letterSpacing: -size * 0.042, marginLeft: -size * 0.05, fontVariant: ['proportional-nums'] }, style]}>{children}</T>;
}
export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

export function Btn({ title, onPress, kind = 'main', icon, busy, off, style }: { title: string; onPress: () => void; kind?: 'main' | 'soft' | 'line' | 'danger' | 'fire'; icon?: IconName; busy?: boolean; off?: boolean; style?: StyleProp<ViewStyle> }) {
  const bg = { main: C.ink, soft: C.soft, line: C.white, danger: C.white, fire: C.fireText }[kind]; const fg = off ? C.faint : { main: C.white, soft: C.ink, line: C.ink, danger: C.fireText, fire: C.white }[kind];
  return (
    <Pressable accessibilityRole="button" aria-disabled={!!off || !!busy} disabled={off || busy} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: pressed ? 0.75 : 1 }, off && { backgroundColor: kind === 'main' ? C.soft : bg }, (kind === 'line' || kind === 'danger') && { borderWidth: 1, borderColor: C.off }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={20} color={fg} />}<T v="strong" c={fg} numberOfLines={1}>{title}</T></>}
    </Pressable>
  );
}
export function IconBtn({ name, label, onPress, color = C.ink, bg }: { name: IconName; label: string; onPress: () => void; color?: string; bg?: string }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.icon, { backgroundColor: bg, opacity: pressed ? 0.6 : 1 }]}><Icon name={name} color={color} /></Pressable>;
}
export function Chip({ label, on, onPress, icon }: { label: string; on?: boolean; onPress: () => void; icon?: IconName }) {
  return <Pressable accessibilityRole={on === undefined ? 'button' : 'radio'} aria-checked={on} onPress={() => { tap(); onPress(); }} style={[s.chip, on && { backgroundColor: C.ink, borderColor: C.ink }]}>{icon && <Icon name={icon} size={17} color={on ? C.white : C.sub} />}<Text maxFontSizeMultiplier={1.3} style={{ fontFamily: FONT, letterSpacing: -0.2, fontSize: 15, fontWeight: '600', color: on ? C.white : C.ink }}>{label}</Text></Pressable>;
}
export const Chips = ({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) => wrap ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
/** 고르는 버튼. tabs를 켜면 내용이 바뀌는 밑줄 탭이 된다 */
export function Seg<K extends string | number>({ items, value, onChange, tabs }: { items: { id: K; name: string }[]; value: K; onChange: (k: K) => void; tabs?: boolean }) {
  return <View accessibilityRole={tabs ? 'tablist' : 'radiogroup'} style={tabs ? s.tabs : { flexDirection: 'row', gap: 8 }}>{items.map(i => { const on = value === i.id; return <Pressable key={i.id} accessibilityRole={tabs ? 'tab' : 'radio'} aria-selected={tabs ? on : undefined} aria-checked={tabs ? undefined : on} onPress={() => { tap(); onChange(i.id); }} style={tabs ? [s.tab, on && { borderBottomColor: C.ink }] : [s.pick, on && { borderColor: C.ink, borderWidth: 2 }]}><T v={on ? 'strong' : 'body'} c={on ? C.ink : C.sub} style={{ fontSize: 15 }} numberOfLines={1}>{i.name}</T></Pressable>; })}</View>;
}
/** 내용 묶음. 바탕색을 주면 안내 상자가 되고, 아니면 테두리 없이 흐른다 */
export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ gap: 12 }, StyleSheet.flatten(style)?.backgroundColor ? s.note : null, style]}>{children}</View>;
/** 화면 너비를 가로지르는 띠로 앞 내용과 나눈다. 맨 위에서는 top으로 띠를 뺀다 */
export function Section({ title, action, onAction, children, top }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode; top?: boolean }) {
  return <View style={{ gap: 12 }}>{!top && <View style={s.band} />}<View style={s.between}><T v="h2" accessibilityRole="header">{title}</T>{action && <Pressable accessibilityRole="button" hitSlop={14} onPress={onAction}><T v="sub" c={C.ink} style={{ fontWeight: '600', textDecorationLine: 'underline' }}>{action}</T></Pressable>}</View>{children}</View>;
}
export function Row({ title, sub, right, onPress, last, danger, checked }: { checked?: boolean; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; danger?: boolean }) {
  const inner = <><View style={{ flex: 1, gap: 2 }}><T v="strong" c={danger ? C.fireText : undefined}>{title}</T>{!!sub && <T v="sub" numberOfLines={2}>{sub}</T>}</View>{typeof right === 'string' ? <T v="strong">{right}</T> : right}{onPress && right === undefined && <Icon name="next" size={18} color={C.faint} />}</>;
  const st = [s.row, !last && { borderBottomWidth: 1, borderBottomColor: C.line }];
  return onPress ? <Pressable accessibilityRole={checked === undefined ? 'button' : 'checkbox'} aria-checked={checked} onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.55 }]}>{inner}</Pressable> : <View style={st}>{inner}</View>;
}
export function Field({ label, unit, style, ...p }: TextInputProps & { label?: string; unit?: string }) {
  const [on, setOn] = useState(false);
  return <View style={[{ gap: 6 }, style as ViewStyle]}>{label && <T v="sub" c={C.ink} style={{ fontWeight: '600' }}>{label}</T>}<View style={[s.field, on && { borderColor: C.ink, backgroundColor: C.white }, p.multiline && { alignItems: 'flex-start', minHeight: 110, paddingVertical: 12 }]}><TextInput accessibilityLabel={label ?? p.placeholder} autoComplete="off" placeholderTextColor={C.faint} {...p} onFocus={e => { setOn(true); p.onFocus?.(e); }} onBlur={e => { setOn(false); p.onBlur?.(e); }} style={[{ fontFamily: FONT, flex: 1, minWidth: 0, fontSize: 16, color: C.ink, paddingVertical: 0 }, p.multiline && { minHeight: 86, textAlignVertical: 'top', lineHeight: 24 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />{unit && <T v="sub">{unit}</T>}</View></View>;
}
export const Bar = ({ v, color = C.ink, bg = C.line, h = 4 }: { v: number; color?: string; bg?: string; h?: number }) => <View style={{ height: h, borderRadius: h, backgroundColor: bg, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, Math.max(0, v * 100))}%`, height: h, borderRadius: h, backgroundColor: color }} /></View>;
export function Stepper({ value, onDown, onUp, label }: { value: string; onDown: () => void; onUp: () => void; label: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IconBtn name="minus" label={`${label} 줄이기`} onPress={onDown} bg={C.soft} /><T v="strong" style={{ minWidth: 58, textAlign: 'center' }}>{value}</T><IconBtn name="plus" label={`${label} 늘리기`} onPress={onUp} bg={C.soft} /></View>;
}
/** 버튼으로 1씩 바꾸거나 숫자를 눌러 직접 적는다 */
function TimeBox({ value, max, unit, onChange }: { value: number; max: number; unit: string; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null); const step = (d: number) => { setTxt(null); onChange((value + d + max + 1) % (max + 1)); };
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IconBtn name="minus" label={`${unit} 줄이기`} onPress={() => step(-1)} bg={C.soft} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 66, height: 44, borderRadius: 12, borderWidth: 1, borderColor: txt === null ? C.off : C.ink }}><TextInput accessibilityLabel={`${unit} 직접 입력`} keyboardType="number-pad" inputMode="numeric" maxLength={2} selectTextOnFocus value={txt ?? String(value)} onFocus={() => setTxt(String(value))} onBlur={() => setTxt(null)} onSubmitEditing={() => setTxt(null)} onChangeText={t => { const d = t.replace(/\D/g, ''); setTxt(d); if (d && Number(d) <= max) onChange(Number(d)); }} style={[{ fontFamily: FONT, width: 30, height: 42, padding: 0, textAlign: 'right', fontSize: 16, fontWeight: '600', color: C.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} /><T v="strong" style={{ paddingLeft: 2 }}>{unit}</T></View>
    <IconBtn name="plus" label={`${unit} 늘리기`} onPress={() => step(1)} bg={C.soft} /></View>;
}
export function TimePick({ hour, minute, onChange, noMinute }: { hour: number; minute: number; onChange: (h: number, m: number) => void; noMinute?: boolean }) {
  return <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}><TimeBox unit="시" value={hour} max={23} onChange={h => onChange(h, minute)} />{!noMinute && <TimeBox unit="분" value={minute} max={59} onChange={m => onChange(hour, m)} />}</View>;
}
export function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} aria-checked={on} hitSlop={10} onPress={() => { tap(); onPress(); }} style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? C.ink : C.off }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: C.white, marginLeft: on ? 20 : 0 }} /></Pressable>;
}
/** 온보딩은 내비게이션 밖에서 그려지므로 훅을 따로 둔다 */
function Back() { const nav = useNavigation(); return <IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} />; }
/** 화면 틀. title이 있으면 뒤로 가기 줄을 그린다. */
export function Screen({ title, right, children, footer, scrollRef }: { title?: string; right?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; scrollRef?: React.Ref<ScrollViewInstance> }) {
  const i = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: C.ground }}>
      {title !== undefined && <View style={[s.head, { paddingTop: i.top + 6 }]}><View style={s.headIn}><Back /><View style={{ flex: 1 }} />{right}</View></View>}
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={[s.wrap, { paddingTop: title === undefined ? i.top + 20 : 2, paddingBottom: footer ? 24 : i.bottom + 40 }]}>{title !== undefined && <T v="h1" accessibilityRole="header">{title}</T>}{children}</ScrollView>
      {footer && <View style={[s.foot, { paddingBottom: Math.max(i.bottom, 14) }]}><View style={s.footIn}>{footer}</View></View>}
    </KeyboardAvoidingView>
  );
}
export const Empty = ({ text }: { text: string }) => <View style={{ paddingVertical: 18 }}><T v="sub">{text}</T></View>;

interface Ask { title: string; body?: string; ok?: string; danger?: boolean; only?: boolean; done: (y: boolean) => void }
const useHost = create<{ ask: Ask | null; toast: string }>(() => ({ ask: null, toast: '' }));
export const confirm = (a: Omit<Ask, 'done'>) => new Promise<boolean>(done => useHost.setState({ ask: { ...a, done } }));
export const alert = (title: string, body?: string) => confirm({ title, body, only: true });
export const toast = (t: string) => useHost.setState({ toast: t });
export function Host() {
  const { ask, toast: t } = useHost(); const i = useSafeAreaInsets(); const [show, setShow] = useState('');
  useEffect(() => { if (!t) return; setShow(t); useHost.setState({ toast: '' }); }, [t]);
  useEffect(() => { if (!show) return; const x = setTimeout(() => setShow(''), 2200); return () => clearTimeout(x); }, [show]);
  const end = (y: boolean) => { useHost.setState({ ask: null }); ask?.done(y); };
  return <>
    <Modal visible={!!ask} transparent animationType="fade" onRequestClose={() => end(false)}><View style={s.dim}><View accessibilityViewIsModal style={s.dialog}><T v="h2">{ask?.title}</T>{!!ask?.body && <ScrollView style={{ maxHeight: 340, flexGrow: 0 }}><T v="body" c={C.sub}>{ask.body}</T></ScrollView>}<View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{!ask?.only && <Btn title="취소" kind="soft" onPress={() => end(false)} style={{ flex: 1 }} />}<Btn title={ask?.ok ?? '확인'} kind={ask?.danger ? 'fire' : 'main'} onPress={() => end(true)} style={{ flex: 1 }} /></View></View></View></Modal>
    {!!show && <View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.toast, { bottom: i.bottom + 92 }]}><T v="strong" c={C.white} style={{ fontSize: 15 }}>{show}</T></View>}
  </>;
}
export const s = StyleSheet.create({
  btn: { minHeight: 54, borderRadius: 12, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: 15, borderRadius: 22, borderWidth: 1, borderColor: C.off, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center' },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: C.line }, tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  pick: { flex: 1, minHeight: 50, borderRadius: 12, borderWidth: 1, borderColor: C.off, alignItems: 'center', justifyContent: 'center' },
  note: { borderRadius: 12, padding: 16 }, band: { height: 8, marginHorizontal: -20, marginTop: 4, marginBottom: 14, backgroundColor: C.soft }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { minHeight: 62, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  field: { minHeight: 52, borderRadius: 12, backgroundColor: C.soft, borderWidth: 1.5, borderColor: C.soft, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 },
  head: { backgroundColor: C.ground }, headIn: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 8, width: '100%', maxWidth: 620, alignSelf: 'center' },
  wrap: { paddingHorizontal: 20, gap: 20, width: '100%', maxWidth: 620, alignSelf: 'center', flexGrow: 1 },
  foot: { backgroundColor: C.white, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10, paddingHorizontal: 20 }, footIn: { width: '100%', maxWidth: 580, alignSelf: 'center', gap: 10 },
  dim: { flex: 1, backgroundColor: 'rgba(20,21,23,.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }, dialog: { width: '100%', maxWidth: 380, backgroundColor: C.white, borderRadius: 16, padding: 22, gap: 12 },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: C.ink, borderRadius: 10, paddingHorizontal: 18, paddingVertical: 12, maxWidth: '88%' },
});
