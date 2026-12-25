import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextInputProps, type TextProps, type TextStyle, type ScrollViewInstance, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { create } from 'zustand';
import { C, DISPLAY, FONT, TONE, type Tone, type ToneName } from './theme';
import { Art, isStill, useTween } from './fx'; import type { ArtName } from './art';
import { Icon, type IconName } from './Icon';

const V = StyleSheet.create({
  big: { fontSize: 44, fontWeight: '800', letterSpacing: -1.6 }, h1: { fontSize: 26, fontWeight: '700', letterSpacing: -0.8, lineHeight: 36 }, h2: { fontSize: 20, fontWeight: '700', letterSpacing: -0.4, lineHeight: 26 },
  body: { fontSize: 16, lineHeight: 24 }, strong: { fontSize: 16, fontWeight: '600', lineHeight: 23 }, sub: { fontSize: 14, lineHeight: 20, color: C.sub }, tiny: { fontSize: 13, lineHeight: 18, color: C.sub },
});
/** 웹에서 한글이 낱말 중간에 끊기지 않게 한다 */
const KEEP = Platform.OS === 'web' ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as object) : null;
/** 색 면 안에서는 글자색이 그 면에 맞게 자동으로 바뀐다 */
const ToneCtx = createContext<Tone>(TONE.plain);
export const useTone = () => useContext(ToneCtx);
export function T({ v = 'body', c, style, ...p }: TextProps & { v?: keyof typeof V; c?: string; style?: StyleProp<TextStyle> }) {
  const t = useTone(); const auto = t === TONE.plain ? undefined : v === 'sub' || v === 'tiny' ? t.sub : t.on;
  return <Text maxFontSizeMultiplier={1.4} lineBreakStrategyIOS="hangul-word" {...p} style={[{ fontFamily: FONT, letterSpacing: -0.2, color: C.ink, fontVariant: ['tabular-nums'] }, KEEP, V[v], c || auto ? { color: c ?? auto } : null, style]} />;
}
/** 두툼한 글꼴. 색 면의 제목, 말풍선, 큰 숫자에 쓴다 */
export function D({ size = 26, c, style, ...p }: TextProps & { size?: number; c?: string; style?: StyleProp<TextStyle> }) {
  const t = useTone(); return <Text maxFontSizeMultiplier={1.25} {...p} style={[{ fontFamily: DISPLAY, fontWeight: '400', fontSize: size, lineHeight: Math.round(size * (size > 40 ? 1.2 : 1.32)), letterSpacing: -size * 0.01, color: c ?? t.on }, KEEP, style]} />;
}
/** 바뀔 때 숫자가 굴러가는 큰 숫자 */
export function Count({ to, size = 64, digits = 0, unit, c, style, from }: { to: number; size?: number; digits?: number; unit?: string; c?: string; style?: StyleProp<TextStyle>; from?: number }) {
  const v = useTween(to, 700, from); return <D size={size} c={c} style={style} accessibilityLabel={`${to.toLocaleString('ko-KR', { maximumFractionDigits: digits })}${unit ?? ''}`} {...(Platform.OS === 'web' ? null : { numberOfLines: 1, adjustsFontSizeToFit: true })}>{v.toLocaleString('ko-KR', { minimumFractionDigits: digits, maximumFractionDigits: digits })}{!!unit && <D size={size * 0.42} c={c}>{` ${unit}`}</D>}</D>;
}
/** 화면에서 가장 큰 숫자 */
export const Num = ({ size = 56, children, ...p }: TextProps & { size?: number }) => <D size={size} {...p}>{children}</D>;
export const tap = () => { if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {}); };

type Kind = 'main' | 'soft' | 'line' | 'danger' | 'fire' | 'tone';
/** 알약 버튼. 주된 행동은 화면에 하나만 검게(main). 색 면 안의 보조 행동은 tone */
export function Btn({ title, onPress, kind = 'main', icon, busy, off, style }: { title: string; onPress: () => void; kind?: Kind; icon?: IconName; busy?: boolean; off?: boolean; style?: StyleProp<ViewStyle> }) {
  const t = useTone(); const dark = t.on === C.white;
  const bg = off ? (t === TONE.plain ? C.soft : t.deep) : { main: dark ? C.white : C.ink, soft: C.soft, line: C.soft, danger: C.fireSoft, fire: C.fireText, tone: t.deep }[kind];
  const fg = off ? (t === TONE.plain ? C.faint : t.sub) : { main: dark ? C.ink : C.white, soft: C.ink, line: C.ink, danger: C.fireText, fire: C.white, tone: t.on }[kind];
  return (
    <Pressable accessibilityRole="button" aria-disabled={!!off || !!busy} disabled={off || busy} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: pressed ? 0.8 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon && <Icon name={icon} size={20} color={fg} width={2.2} />}<T v="strong" c={fg} style={{ fontSize: 17 }} numberOfLines={1}>{title}</T></>}
    </Pressable>
  );
}
export function IconBtn({ name, label, onPress, color, bg }: { name: IconName; label: string; onPress: () => void; color?: string; bg?: string }) {
  const t = useTone();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} hitSlop={6} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.icon, { backgroundColor: bg, opacity: pressed ? 0.6 : 1 }]}><Icon name={name} color={color ?? (bg ? C.ink : t.on)} width={2.2} /></Pressable>;
}
/** 회색 알약. 고르면 검게 바뀐다. dot은 앞에 붙는 색 점 */
export function Chip({ label, on, onPress, icon, dot }: { label: string; on?: boolean; onPress: () => void; icon?: IconName; dot?: string }) {
  const t = useTone(); const p = t === TONE.plain; const fg = on ? (t.on === C.white ? C.ink : C.white) : t.on;
  return <Pressable accessibilityRole={on === undefined ? 'button' : 'radio'} aria-checked={on} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.chip, { backgroundColor: on ? (t.on === C.white ? C.white : C.ink) : p ? C.soft : t.deep, opacity: pressed ? 0.75 : 1 }]}>{dot && <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: dot }} />}{icon && <Icon name={icon} size={17} color={fg} width={2.2} />}<T v="strong" c={fg} style={{ fontSize: 15 }}>{label}</T></Pressable>;
}
export const Chips = ({ children, wrap }: { children: React.ReactNode; wrap?: boolean }) => wrap ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View> : <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }} keyboardShouldPersistTaps="handled">{children}</ScrollView>;
/** 알약 안에서 하나를 고른다. tabs를 켜면 내용이 바뀌는 큰 글자 탭이 된다 */
export function Seg<K extends string | number>({ items, value, onChange, tabs }: { items: { id: K; name: string }[]; value: K; onChange: (k: K) => void; tabs?: boolean }) {
  const t = useTone(); const p = t === TONE.plain; const thumb = p || t.on !== C.white ? C.white : t.on;
  return <View accessibilityRole={tabs ? 'tablist' : 'radiogroup'} style={tabs ? { flexDirection: 'row', gap: 18 } : [s.seg, { backgroundColor: p ? C.soft : t.deep }]}>{items.map(i => { const on = value === i.id; return <Pressable key={i.id} accessibilityRole={tabs ? 'tab' : 'radio'} aria-selected={tabs ? on : undefined} aria-checked={tabs ? undefined : on} onPress={() => { tap(); onChange(i.id); }} style={tabs ? { minHeight: 44, justifyContent: 'center' } : [s.segIn, on && { backgroundColor: thumb }]}><T v="strong" c={tabs ? (on ? t.on : t.sub) : on ? C.ink : p ? C.sub : t.sub} style={{ fontSize: tabs ? 18 : 15, fontWeight: on ? '700' : '600' }} numberOfLines={1}>{i.name}</T></Pressable>; })}</View>;
}
/** 내용 묶음. 바탕색을 주면 안내 상자가 되고, 아니면 테두리 없이 흐른다 */
export const Card = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => <View style={[{ gap: 12 }, StyleSheet.flatten(style)?.backgroundColor ? s.note : null, style]}>{children}</View>;
/** 제목이 붙은 묶음. 맨 위에서는 top으로 위 여백을 뺀다 */
export function Section({ title, action, onAction, children, top }: { title: string; action?: string; onAction?: () => void; children: React.ReactNode; top?: boolean }) {
  return <View style={{ gap: 14, marginTop: top ? 0 : 16 }}><View style={s.between}><T v="h2" accessibilityRole="header">{title}</T>{action && <Pressable accessibilityRole="button" hitSlop={14} onPress={onAction} style={{ flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44, marginVertical: -12 }}><T v="sub" style={{ fontWeight: '600' }}>{action}</T><Icon name="next" size={15} color={C.sub} width={2.2} /></Pressable>}</View>{children}</View>;
}
export function Row({ title, sub, right, onPress, last, danger, checked }: { checked?: boolean; title: string; sub?: string; right?: React.ReactNode; onPress?: () => void; last?: boolean; danger?: boolean }) {
  const inner = <><View style={{ flex: 1, gap: 2 }}><T v="strong" c={danger ? C.fireText : undefined}>{title}</T>{!!sub && <T v="sub" numberOfLines={2}>{sub}</T>}</View>{typeof right === 'string' ? <T v="strong">{right}</T> : right}{onPress && right === undefined && <Icon name="next" size={18} color={C.faint} />}</>;
  const st = [s.row, !last && { borderBottomWidth: 1, borderBottomColor: C.line }];
  return onPress ? <Pressable accessibilityRole={checked === undefined ? 'button' : 'checkbox'} aria-checked={checked} onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.55 }]}>{inner}</Pressable> : <View style={st}>{inner}</View>;
}
export function Field({ label, unit, style, ref, ...p }: TextInputProps & { label?: string; unit?: string; ref?: React.ComponentProps<typeof TextInput>['ref'] }) {
  const [on, setOn] = useState(false); const t = useTone();
  return <View style={[{ gap: 6 }, style as ViewStyle]}>{label && <T v="sub" c={t.on} style={{ fontWeight: '600' }}>{label}</T>}<View style={[s.field, on && { borderColor: C.ink, backgroundColor: C.white }, p.multiline && { alignItems: 'flex-start', minHeight: 120, paddingVertical: 14 }]}><TextInput ref={ref} accessibilityLabel={label ?? p.placeholder} autoComplete="off" placeholderTextColor={C.faint} {...p} onFocus={e => { setOn(true); p.onFocus?.(e); }} onBlur={e => { setOn(false); p.onBlur?.(e); }} style={[{ fontFamily: FONT, flex: 1, minWidth: 0, fontSize: 17, color: C.ink, paddingVertical: 0 }, p.multiline && { minHeight: 86, textAlignVertical: 'top', lineHeight: 24 }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} />{unit && <T v="sub" c={C.sub} style={{ fontWeight: '600' }}>{unit}</T>}</View></View>;
}
export const Bar = ({ v, color = C.ink, bg = C.soft2, h = 8 }: { v: number; color?: string; bg?: string; h?: number }) => <View style={{ height: h, borderRadius: h, backgroundColor: bg, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, Math.max(0, v * 100))}%`, height: h, borderRadius: h, backgroundColor: color }} /></View>;
export function Stepper({ value, onDown, onUp, label }: { value: string; onDown: () => void; onUp: () => void; label: string }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IconBtn name="minus" label={`${label} 줄이기`} onPress={onDown} bg={C.soft} /><T v="strong" style={{ minWidth: 58, textAlign: 'center' }}>{value}</T><IconBtn name="plus" label={`${label} 늘리기`} onPress={onUp} bg={C.soft} /></View>;
}
/** 버튼으로 1씩 바꾸거나 숫자를 눌러 직접 적는다 */
function TimeBox({ value, max, unit, onChange }: { value: number; max: number; unit: string; onChange: (n: number) => void }) {
  const [txt, setTxt] = useState<string | null>(null); const step = (d: number) => { setTxt(null); onChange((value + d + max + 1) % (max + 1)); };
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><IconBtn name="minus" label={`${unit} 줄이기`} onPress={() => step(-1)} bg={C.soft} />
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', width: 66, height: 44, borderRadius: 14, borderWidth: 1.5, backgroundColor: C.white, borderColor: txt === null ? C.soft2 : C.ink }}><TextInput accessibilityLabel={`${unit} 직접 입력`} keyboardType="number-pad" inputMode="numeric" maxLength={2} selectTextOnFocus value={txt ?? String(value)} onFocus={() => setTxt(String(value))} onBlur={() => setTxt(null)} onSubmitEditing={() => setTxt(null)} onChangeText={t => { const d = t.replace(/\D/g, ''); setTxt(d); if (d && Number(d) <= max) onChange(Number(d)); }} style={[{ fontFamily: FONT, width: 30, height: 42, padding: 0, textAlign: 'right', fontSize: 16, fontWeight: '600', color: C.ink }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]} /><T v="strong" c={C.ink} style={{ paddingLeft: 2 }}>{unit}</T></View>
    <IconBtn name="plus" label={`${unit} 늘리기`} onPress={() => step(1)} bg={C.soft} /></View>;
}
export function TimePick({ hour, minute, onChange, noMinute }: { hour: number; minute: number; onChange: (h: number, m: number) => void; noMinute?: boolean }) {
  return <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}><TimeBox unit="시" value={hour} max={23} onChange={h => onChange(h, minute)} />{!noMinute && <TimeBox unit="분" value={minute} max={59} onChange={m => onChange(hour, m)} />}</View>;
}
export function Toggle({ on, onPress, label }: { on: boolean; onPress: () => void; label: string }) {
  const t = useTone(); const dark = t.on === C.white;
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} aria-checked={on} hitSlop={10} onPress={() => { tap(); onPress(); }} style={{ width: 50, height: 30, borderRadius: 15, padding: 3, backgroundColor: on ? (dark ? t.mark : C.ink) : dark ? t.deep : '#8A9098' }}><View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: on && dark ? C.ink : C.white, marginLeft: on ? 20 : 0 }} /></Pressable>;
}
/** 온보딩은 내비게이션 밖에서 그려지므로 훅을 따로 둔다 */
function Back() { const nav = useNavigation(); return <IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} />; }
/** 화면 끝까지 닿는 색 면. 안의 T, D, Btn, Chip, Seg는 색을 알아서 맞춘다 */
export function Block({ tone, children, style, round }: { tone: ToneName; children: React.ReactNode; style?: StyleProp<ViewStyle>; round?: boolean }) {
  const t = TONE[tone]; return <ToneCtx.Provider value={t}><View style={[{ backgroundColor: t.bg }, round && { borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28 }]}><View style={[{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingVertical: 28, gap: 16 }, style]}>{children}</View></View></ToneCtx.Provider>;
}
/** 색 면 안에 얹는 둥근 카드 */
export const DeepCard = ({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) => { const t = useTone(); return <View style={[{ backgroundColor: t.deep, borderRadius: 24, padding: 18, gap: 10 }, style]}>{children}</View>; };
/** 화면 틀. title이 있으면 뒤로 가기 줄을 그린다. tone은 화면 전체 색, hero는 제목 아래 화면 끝까지 닿는 색 면 */
export function Screen({ title, right, children, footer, scrollRef, tone = 'plain', hero, big = true }: { title?: string; right?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; scrollRef?: React.Ref<ScrollViewInstance>; tone?: ToneName; hero?: React.ReactNode; big?: boolean }) {
  const i = useSafeAreaInsets(); const t = TONE[tone];
  return (
    <ToneCtx.Provider value={t}><KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} style={{ flex: 1, backgroundColor: t.bg }}>
      {title !== undefined && <View style={{ paddingTop: i.top + 6, backgroundColor: t.bg }}><View style={s.headIn}><Back />{big ? <View style={{ flex: 1 }} /> : <T v="strong" accessibilityRole="header" style={{ flex: 1, textAlign: 'center', fontSize: 17 }} numberOfLines={1}>{title}</T>}{right ?? (big ? null : <View style={{ width: 44 }} />)}</View></View>}
      <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1, paddingBottom: footer ? 24 : i.bottom + 40 }}>{hero}<View style={[s.wrap, { paddingTop: hero ? 24 : title === undefined ? i.top + 20 : 6 }]}>{title !== undefined && big && !hero && <T v="h1" accessibilityRole="header">{title}</T>}{children}</View></ScrollView>
      {footer && <View style={[s.foot, { backgroundColor: t.bg, paddingBottom: Math.max(i.bottom, 16) }]}><View style={s.footIn}>{footer}</View></View>}
    </KeyboardAvoidingView></ToneCtx.Provider>
  );
}
/** 큰 회색 선택지. 왼쪽에 3D 그림, 고르면 진해지고 검은 체크가 붙는다 */
export function Option({ art, name, hint, on, multi, onPress }: { art?: ArtName; name: string; hint?: string; on: boolean; multi?: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole={multi ? 'checkbox' : 'radio'} aria-checked={on} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [s.option, { backgroundColor: on ? C.soft2 : C.soft, transform: [{ scale: pressed ? 0.985 : 1 }] }]}>{art && <Art name={art} size={56} />}<View style={{ flex: 1, gap: 2 }}><T v="strong" c={C.ink} style={{ fontSize: 17 }}>{name}</T>{!!hint && <T v="sub" c={C.sub}>{hint}</T>}</View><View style={[s.check, on && { backgroundColor: C.ink }]}>{on && <Icon name="check" size={17} color={C.white} width={3} />}</View></Pressable>;
}
/** 캐릭터가 하는 말 */
export function Bubble({ text, bg = C.white, c = C.ink, tail = 'down', size = 17 }: { text: string; bg?: string; c?: string; tail?: 'down' | 'left' | 'none'; size?: number }) {
  return <View style={{ alignSelf: tail === 'left' ? 'flex-start' : 'center' }}><View style={{ backgroundColor: bg, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 11 }}><D size={size} c={c} style={{ textAlign: 'center' }}>{text}</D></View>{tail !== 'none' && <View style={[{ width: 16, height: 16, backgroundColor: bg, borderRadius: 3, transform: [{ rotate: '45deg' }] }, tail === 'down' ? { alignSelf: 'center', marginTop: -10 } : { position: 'absolute', left: -4, top: 16 }]} />}</View>;
}
/** 아래에서 올라오는 창 */
export function Sheet({ open, onClose, children, title }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string }) {
  const i = useSafeAreaInsets();
  return <Modal visible={open} transparent animationType={isStill() ? 'none' : 'slide'} onRequestClose={onClose}><ToneCtx.Provider value={TONE.plain}><View style={{ flex: 1, justifyContent: 'flex-end' }}><Pressable accessibilityRole="button" accessibilityLabel="닫기" onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(23,24,26,.5)' }]} /><View accessibilityViewIsModal style={[s.sheet, { paddingBottom: Math.max(i.bottom, 16) + 8 }]}><View style={s.grip} /><ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16, paddingHorizontal: 20, paddingTop: 8 }}>{!!title && <T v="h1" accessibilityRole="header">{title}</T>}{children}</ScrollView></View></View></ToneCtx.Provider></Modal>;
}
/** 위아래로 굴려 고르는 숫자판. 눌러서도, 키보드 위아래로도 고를 수 있다 */
const RH = 58;
export function Wheel({ items, value, onChange, label, unit, width = 120, rows = 3 }: { items: (string | number)[]; value: string | number; onChange: (v: string | number) => void; label: string; unit?: string; width?: number; rows?: 3 | 5 }) {
  const t = useTone(); const ref = useRef<React.ComponentRef<typeof ScrollView>>(null); const timer = useRef<ReturnType<typeof setTimeout>>(undefined); const at = Math.max(0, items.indexOf(value)); const mine = useRef(at); const pad = RH * (rows - 1) / 2;
  const go = (i: number, animated = true) => ref.current?.scrollTo({ y: i * RH, animated });
  useEffect(() => { if (mine.current !== at) { mine.current = at; go(at, false); } }, [at]);
  const move = (d: number) => { const i = Math.min(items.length - 1, Math.max(0, at + d)); mine.current = i; onChange(items[i]); go(i); };
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value}${unit ?? ''}` }} aria-valuenow={at} aria-valuemin={0} aria-valuemax={items.length - 1} aria-valuetext={`${value}${unit ?? ''}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => move(e.nativeEvent.actionName === 'increment' ? 1 : -1)} {...(Platform.OS === 'web' ? ({ tabIndex: 0, onKeyDown: (e: { key: string; preventDefault: () => void }) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); move(e.key === 'ArrowDown' ? 1 : -1); } } } as object) : null)} style={{ width, height: RH * rows, overflow: 'hidden' }}>
    <ScrollView ref={ref} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={RH} decelerationRate="fast" contentOffset={{ x: 0, y: at * RH }} onLayout={() => go(mine.current, false)} scrollEventThrottle={16} style={Platform.OS === 'web' ? ({ scrollSnapType: 'y mandatory' } as object) : undefined} contentContainerStyle={{ paddingVertical: pad }}
      onScroll={e => { const i = Math.min(items.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / RH))); clearTimeout(timer.current); timer.current = setTimeout(() => { if (i !== mine.current) { mine.current = i; tap(); onChange(items[i]); } }, 70); }}>
      {items.map((x, i) => <Pressable key={x} tabIndex={-1} aria-hidden onPress={() => { mine.current = i; onChange(x); go(i); }} style={[{ height: RH, alignItems: 'center', justifyContent: 'center' }, Platform.OS === 'web' && ({ scrollSnapAlign: 'center' } as object)]}><D size={i === at ? 34 : 24} c={i === at ? t.on : t === TONE.plain ? C.off : t.sub} style={i === at ? null : { opacity: 0.7 }}>{x}</D></Pressable>)}
    </ScrollView></View>;
}
export const Empty = ({ text, art }: { text: string; art?: ArtName }) => <View style={{ paddingVertical: 18, alignItems: art ? 'center' : undefined, gap: 8 }}>{art && <Art name={art} size={140} />}<T v="sub" style={art ? { textAlign: 'center' } : null}>{text}</T></View>;

interface Ask { title: string; body?: string; ok?: string; danger?: boolean; only?: boolean; /** 두 번째 선택지. 있으면 단추를 위아래로 놓는다 */ alt?: string; done: (y: boolean | 'alt') => void }
const useHost = create<{ ask: Ask | null; toast: string; high: boolean }>(() => ({ ask: null, toast: '', high: false }));
export const choose = (a: Omit<Ask, 'done'>) => new Promise<boolean | 'alt'>(done => useHost.setState({ ask: { ...a, done } }));
export const confirm = async (a: Omit<Ask, 'done' | 'alt'>) => (await choose(a)) === true;
export const alert = (title: string, body?: string) => confirm({ title, body, only: true });
/** high: 아래쪽의 되돌리기 줄을 가리지 않게 위에 띄운다 */
export const toast = (t: string, high = false) => useHost.setState({ toast: t, high });
export function Host() {
  const { ask, toast: t, high } = useHost(); const i = useSafeAreaInsets(); const [show, setShow] = useState('');
  useEffect(() => { if (!t) return; setShow(t); useHost.setState({ toast: '' }); }, [t]);
  useEffect(() => { if (!show) return; const x = setTimeout(() => setShow(''), 2200); return () => clearTimeout(x); }, [show]);
  const end = (y: boolean | 'alt') => { useHost.setState({ ask: null }); ask?.done(y); };
  return <>
    <Modal visible={!!ask} transparent animationType="fade" onRequestClose={() => end(false)}><View style={s.dim}><View accessibilityViewIsModal style={s.dialog}><T v="h2">{ask?.title}</T>{!!ask?.body && <ScrollView style={{ maxHeight: 340, flexGrow: 0 }}><T v="body" c={C.sub}>{ask.body}</T></ScrollView>}{ask?.alt ? <View style={{ gap: 8, marginTop: 6 }}><Btn title={ask.ok ?? '확인'} onPress={() => end(true)} /><Btn title={ask.alt} kind="soft" onPress={() => end('alt')} /><Btn title="닫기" kind="soft" onPress={() => end(false)} style={{ backgroundColor: 'transparent', minHeight: 44 }} /></View> : <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>{!ask?.only && <Btn title="취소" kind="soft" onPress={() => end(false)} style={{ flex: 1, paddingHorizontal: 10 }} />}<Btn title={ask?.ok ?? '확인'} kind={ask?.danger ? 'fire' : 'main'} onPress={() => end(true)} style={{ flex: ask?.only ? 1 : 1.5, paddingHorizontal: 10 }} /></View>}</View></View></Modal>
    {!!show && <View pointerEvents="none" accessibilityLiveRegion="polite" style={[s.toast, high ? { top: i.top + 62 } : { bottom: i.bottom + 92 }]}><T v="strong" c={C.white} style={{ fontSize: 15 }}>{show}</T></View>}
  </>;
}
export const s = StyleSheet.create({
  btn: { minHeight: 58, borderRadius: 29, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  chip: { minHeight: 44, paddingHorizontal: 17, borderRadius: 22, flexDirection: 'row', gap: 7, alignItems: 'center', justifyContent: 'center' },
  seg: { flexDirection: 'row', borderRadius: 27, padding: 4 }, segIn: { flex: 1, minHeight: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  option: { minHeight: 76, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 14 }, check: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  note: { borderRadius: 20, padding: 18 }, between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  row: { minHeight: 64, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 12 },
  field: { minHeight: 58, borderRadius: 18, backgroundColor: C.soft, borderWidth: 2, borderColor: C.soft, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 8 },
  headIn: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 9, width: '100%', maxWidth: 620, alignSelf: 'center' },
  wrap: { paddingHorizontal: 20, gap: 20, width: '100%', maxWidth: 620, alignSelf: 'center', flexGrow: 1 },
  foot: { paddingTop: 10, paddingHorizontal: 20 }, footIn: { width: '100%', maxWidth: 580, alignSelf: 'center', gap: 10 },
  sheet: { width: '100%', maxWidth: 620, maxHeight: '88%', alignSelf: 'center', backgroundColor: C.white, borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingTop: 12 }, grip: { width: 44, height: 5, borderRadius: 3, backgroundColor: C.soft2, alignSelf: 'center', marginBottom: 14 },
  dim: { flex: 1, backgroundColor: 'rgba(23,24,26,.55)', alignItems: 'center', justifyContent: 'center', padding: 24 }, dialog: { width: '100%', maxWidth: 380, backgroundColor: C.white, borderRadius: 28, padding: 24, gap: 12 },
  toast: { position: 'absolute', alignSelf: 'center', backgroundColor: C.iron2, borderWidth: 1, borderColor: '#4A4D54', borderRadius: 24, paddingHorizontal: 20, paddingVertical: 13, maxWidth: '88%' },
});
