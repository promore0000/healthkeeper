import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, AppState, Easing, Linking, Platform, Pressable, StyleSheet, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { useIsFocused, useRoute, type RouteProp } from '@react-navigation/native';
import { CameraView, useCameraPermissions } from 'expo-camera'; import * as Haptics from 'expo-haptics'; import { StatusBar } from 'expo-status-bar'; import Svg, { Path, Rect } from 'react-native-svg';
import { barcode, cleanCode, CREDIT, findProduct, GOV, localCode, spaced, toFood, type Product } from '../services/barcode';
import { useNav, type Stack } from '../nav'; import { MacroLine } from './Food';
import { alert, Block, Btn, Bubble, confirm, D, IconBtn, Screen, Sheet, T, tap, toast } from '../ui/kit'; import { Art, isStill } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { C, DISPLAY, TONE } from '../ui/theme';
const WEB = Platform.OS === 'web';
/** 브라우저가 바코드를 읽지 못하면 카메라를 켜지 않고 숫자를 받는다 */
const canSee = !WEB || ('BarcodeDetector' in globalThis && !!globalThis.navigator?.mediaDevices);
const TYPES = { barcodeTypes: ['ean13', 'ean8', 'upc_a', 'upc_e'] as ('ean13' | 'ean8' | 'upc_a' | 'upc_e')[] };
type Step = { at: 'scan' } | { at: 'find'; code: string } | { at: 'card'; code: string; item: Product } | { at: 'none'; code: string; name: string; why: 'new' | 'local' } | { at: 'fail'; code: string; text: string };
const buzz = (ok: boolean) => { Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning).catch(() => {}); };

export function Scan() {
  const { slot, date } = useRoute<RouteProp<Stack, 'Scan'>>().params; const nav = useNav(); const focus = useIsFocused();
  const [step, setStep] = useState<Step>({ at: 'scan' }); const [typing, setTyping] = useState(false); const [perm, ask, reload] = useCameraPermissions();
  const run = useRef(0); const last = useRef({ code: '', at: 0 }); const free = useRef(true); // 카메라 콜백은 예전 상태를 볼 수 있어 ref로 막는다
  free.current = step.at === 'scan' && focus && !typing;
  useEffect(() => () => { run.current++; }, []);
  // 양을 고르고 돌아오면 다음 상품을 바로 비출 수 있게 처음으로 돌린다
  useEffect(() => { if (focus) { last.current.at = Date.now(); setStep(s => (s.at === 'find' ? s : { at: 'scan' })); } }, [focus]);
  useEffect(() => { const a = AppState.addEventListener('change', x => { if (x === 'active') reload(); }); return () => a.remove(); }, [reload]);
  const label = (code?: string, name?: string) => nav.navigate('Label', { slot, date, barcode: code, name: name || undefined });
  const find = async (code: string) => {
    const id = ++run.current; free.current = false; last.current = { code, at: Date.now() }; setTyping(false); setStep({ at: 'find', code });
    try {
      const r = await findProduct(code); if (id !== run.current) return;
      if (r.kind === 'none') { buzz(false); setStep({ at: 'none', code, name: [r.brand, r.name].filter(Boolean).join(' '), why: localCode(code) ? 'local' : 'new' }); return; }
      if (r.kind === 'item' && r.item.from === 'user') { setStep({ at: 'card', code, item: r.item }); return; } // 확인되지 않은 값이라 보고 고르게 한다
      const food = r.kind === 'mine' ? r.food : toFood(r.item); setStep({ at: 'scan' }); nav.navigate('Amount', { slot, date, food }); if (r.kind === 'item') toast(CREDIT[r.item.from]);
    } catch (e) { if (id === run.current) { buzz(false); setStep({ at: 'fail', code, text: e instanceof Error ? e.message : '잠시 후 다시 해주세요.' }); } }
  };
  const seen = (data: string, type: string) => {
    if (!free.current) return; const code = cleanCode(data, type); if (!code) return; const l = last.current;
    if (code === l.code && Date.now() - l.at < 3000) { l.at = Date.now(); return; } // 방금 본 상품이 계속 비치는 동안은 다시 찾지 않는다
    buzz(true); find(code);
  };
  const again = () => { run.current++; last.current.at = Date.now(); setStep({ at: 'scan' }); }; const see = useRef(seen); see.current = seen; const onSee = useCallback((d: string, t: string) => see.current(d, t), []);
  const sheet = <Sheet open={typing} onClose={() => setTyping(false)} title="바코드 숫자를 적어주세요"><Digits onDone={find} /></Sheet>;
  if (step.at === 'find') return <Finding code={step.code} onStop={again} />;
  if (step.at === 'card') return <Card item={step.item} onStop={again} onOk={() => { const food = toFood(step.item); setStep({ at: 'scan' }); nav.navigate('Amount', { slot, date, food }); }} onOwn={() => label(step.code, step.item.name)} />;
  if (step.at === 'none') { const own = step.why === 'local'; return <Dark art="empty" title={own ? '매장에서 붙인\n번호예요' : '아직 없는\n상품이에요'} code={step.code} body={own ? '가게마다 뜻이 달라서 찾을 수 없어요. 성분표를 찍거나 직접 적어주세요.' : step.name ? `${step.name}, 이름은 찾았는데 영양 정보가 없어요. 성분표를 찍으면 바로 채워드려요.` : '포장의 영양성분표를 찍으면 이름과 열량을 채워드려요. 다음부터는 바로 찾아요.'} main="성분표로 기록" onMain={() => label(step.code, step.name)} sub="다시 비추기" onSub={again} />; }
  if (step.at === 'fail') return <Dark art="sofa" title={'지금은\n찾지 못했어요'} code={step.code} body={step.text} main="다시 찾기" onMain={() => find(step.code)} sub="성분표로 기록" onSub={() => label(step.code)} />;
  if (canSee && !perm) return <View style={{ flex: 1, backgroundColor: TONE.dark.bg }}><StatusBar style="light" /></View>;
  if (!canSee) return <Screen tone="dark" title="바코드" big={false} footer={<Btn title="성분표로 기록" kind="tone" icon="camera" onPress={() => label()} />}><StatusBar style="light" /><View style={{ flexDirection: 'row', alignItems: 'center' }}><D size={32} accessibilityRole="header" style={{ flex: 1 }}>{'바코드 숫자를\n적어주세요'}</D><Art name="o_search" size={104} /></View><Digits onDone={find} dark /><View style={{ flexGrow: 1 }} /><Credit /></Screen>;
  if (!perm!.granted) {
    const shut = !perm!.canAskAgain; const open = async () => { if (!shut) { await ask(); return; } if (WEB) await alert('카메라가 막혀 있어요', '브라우저 주소 옆의 설정에서 카메라를 허용한 뒤 새로 고쳐 주세요.'); else await Linking.openSettings().catch(() => {}); };
    return <>{sheet}<Dark art="camera" title={shut ? '카메라가\n꺼져 있어요' : '카메라로\n바코드를 읽어요'} body={shut ? (WEB ? '브라우저에서 카메라를 허용하면 바로 비출 수 있어요. 숫자를 적어도 찾을 수 있어요.' : '휴대폰 설정에서 하루끼니의 카메라를 켜면 바로 비출 수 있어요. 숫자를 적어도 찾을 수 있어요.') : '화면에 비친 모습은 저장하거나 보내지 않고 바코드 숫자만 써요.'} main={shut ? (WEB ? '켜는 방법 보기' : '설정 열기') : '계속하기'} onMain={open} sub="숫자로 찾기" onSub={() => setTyping(true)} /></>;
  }
  return <>{sheet}<Finder live={focus} paused={typing} onSee={onSee} onType={() => setTyping(true)} onLabel={() => label()} /></>;
}

/** 어두운 카메라 화면. 둥근 네모 안만 밝게 보인다 */
function Finder({ live, paused, onSee, onType, onLabel }: { live: boolean; paused: boolean; onSee: (d: string, t: string) => void; onType: () => void; onLabel: () => void }) {
  const i = useSafeAreaInsets(); const nav = useNav(); const { width, height } = useWindowDimensions(); const [torch, setTorch] = useState(false); const [bad, setBad] = useState(false); const [box, setBox] = useState({ w: width, h: height }); const [top, setTop] = useState(0);
  const small = height < 660 || width < 350; const w = Math.min(width - 40, 420), h = Math.round(w * (small ? 0.5 : 0.62)), x = (box.w - w) / 2, r = 34;
  const hole = `M0 0H${box.w}V${box.h}H0ZM${x + r} ${top}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${top + r}V${top + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${top + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${top + h - r}V${top + r}A${r} ${r} 0 0 1 ${x + r} ${top}Z`;
  return (
    <View style={{ flex: 1, backgroundColor: TONE.dark.bg }}><StatusBar style="light" />
      <View style={{ flex: 1 }} onLayout={e => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {live && !bad && <CameraView style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} barcodeScannerSettings={TYPES} onBarcodeScanned={paused ? undefined : e => onSee(e.data, e.type)} onMountError={() => setBad(true)} />}
        {top > 0 && <View pointerEvents="none" style={StyleSheet.absoluteFill}><Svg width={box.w} height={box.h}><Path d={hole} fill="#101114" fillOpacity={0.74} fillRule="evenodd" /><Rect x={x} y={top} width={w} height={h} rx={r} stroke={C.white} strokeWidth={5} fill="none" /></Svg></View>}
        <View style={{ paddingTop: i.top + 6 }}><View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 9, minHeight: 52 }}>
          <IconBtn name="back" label="뒤로" color={C.white} onPress={() => nav.goBack()} />
          <Pressable accessibilityRole="switch" accessibilityLabel="손전등" aria-checked={torch} onPress={() => { tap(); setTorch(!torch); }} style={({ pressed }) => ({ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 15, marginRight: 6, borderRadius: 22, backgroundColor: torch ? C.yellow : TONE.dark.deep, opacity: pressed ? 0.7 : 1 })}><Icon name="sun" size={18} color={torch ? C.ink : C.white} width={2.2} /><T v="strong" c={torch ? C.ink : C.white} style={{ fontSize: 15 }}>손전등</T></Pressable></View></View>
        <View style={{ width: w, alignSelf: 'center', paddingTop: small ? 4 : 18, paddingBottom: small ? 14 : 24 }}><D size={small ? 28 : 36} c={C.white} accessibilityRole="header">{'바코드를\n비춰주세요'}</D></View>
        <View accessible accessibilityRole="image" accessibilityLabel="바코드를 맞추는 네모 틀" onLayout={e => setTop(e.nativeEvent.layout.y)} style={{ width: w, height: h, alignSelf: 'center', borderRadius: r, overflow: 'hidden' }}>{bad ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: TONE.dark.deep }}><T v="strong" c={C.white} style={{ textAlign: 'center' }}>카메라를 켜지 못했어요.{'\n'}숫자로 찾아주세요.</T></View> : live && !paused && <Sweep h={h} />}</View>
        <View style={{ width: w, alignSelf: 'center', paddingTop: 14 }}><T v="strong" c={C.white} style={{ fontSize: 15 }}>한 뼘쯤 떨어져서 줄무늬를 네모 안에 맞춰요</T></View>
      </View>
      <Block tone="dark" round style={{ paddingTop: 20, paddingBottom: Math.max(i.bottom, 14), gap: 6 }}><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="숫자로 찾기" onPress={onType} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn title="성분표 찍기" kind="tone" onPress={onLabel} style={{ flex: 1, paddingHorizontal: 8 }} /></View><Credit /></Block>
    </View>
  );
}
/** 읽고 있다는 표시. 움직임 줄이기를 켜면 가운데에 멈춘다 */
function Sweep({ h }: { h: number }) {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => { if (isStill()) return; v.setValue(0); const t = (to: number) => Animated.timing(v, { toValue: to, duration: 1500, easing: Easing.inOut(Easing.cubic), useNativeDriver: !WEB }); const l = Animated.loop(Animated.sequence([t(1), t(0)])); l.start(); return () => l.stop(); }, [v]);
  return <Animated.View style={{ position: 'absolute', left: 26, right: 26, top: 0, height: 4, borderRadius: 2, backgroundColor: C.yellow, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [h * 0.18, h * 0.82] }) }] }} />;
}
const Credit = () => <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', columnGap: 12 }}><T v="tiny" c={TONE.dark.sub} style={{ textAlign: 'center' }}>상품 정보 출처 (하루끼니는 정부 기관과 관계없는 앱이에요)</T>{([['식약처 영양 자료(data.go.kr)', GOV], ['Open Food Facts(ODbL)', 'https://world.openfoodfacts.org']] as const).map(([t, u]) => <Pressable key={u} accessibilityRole="link" onPress={() => Linking.openURL(u).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}><T v="tiny" c={TONE.dark.sub} style={{ textDecorationLine: 'underline' }}>{t}</T></Pressable>)}</View>;

/** 숫자로 찾기. 마지막 숫자까지 맞아야 찾기 버튼이 켜진다 */
function Digits({ onDone, dark }: { onDone: (code: string) => void; dark?: boolean }) {
  const [v, setV] = useState(''); const [on, setOn] = useState(false); const code = cleanCode(v); const bad = !code && (v.length === 13 || v.length > 13); const n = v.length; const go = () => { if (code) onDone(code); };
  return <View style={{ gap: 14 }}>
    <View style={{ height: 78, borderRadius: 26, borderWidth: 2.5, borderColor: bad ? (dark ? C.fire : C.fireText) : on ? (dark ? C.white : C.ink) : dark ? TONE.dark.deep : C.soft, backgroundColor: dark ? TONE.dark.deep : C.soft, justifyContent: 'center', paddingHorizontal: 18 }}><TextInput autoFocus={!WEB} accessibilityLabel="바코드 숫자" keyboardType="number-pad" inputMode="numeric" autoComplete="off" maxLength={16} placeholder="880" placeholderTextColor={dark ? TONE.dark.sub : C.faint} value={v} onChangeText={t => setV(t.replace(/\D/g, '').slice(0, 13))} onSubmitEditing={go} onFocus={() => setOn(true)} onBlur={() => setOn(false)} style={[{ fontFamily: DISPLAY, fontSize: 30, letterSpacing: 1, color: dark ? C.white : C.ink, height: 72, padding: 0, width: '100%' }, WEB && ({ outlineStyle: 'none' } as object)]} /></View>
    <T v="sub" accessibilityLiveRegion="polite" c={bad ? (dark ? '#FFA47A' : C.fireText) : dark ? TONE.dark.sub : C.sub} style={{ fontWeight: '600' }}>{bad ? '숫자가 하나 틀린 것 같아요. 다시 봐주세요.' : code ? '좋아요. 이 번호로 찾을게요.' : n > 8 ? `${13 - n}자리 남았어요` : '줄무늬 아래에 있는 13자리나 8자리 숫자예요'}</T>
    <Btn title="상품 찾기" icon="search" off={!code} onPress={go} />
  </View>;
}
function Finding({ code, onStop }: { code: string; onStop: () => void }) {
  const [slow, setSlow] = useState(false); useEffect(() => { const t = setTimeout(() => setSlow(true), 3500); return () => clearTimeout(t); }, []);
  return <Screen tone="dark" footer={<Btn title="그만 찾기" kind="tone" onPress={onStop} />}><StatusBar style="light" /><View accessibilityLiveRegion="polite" style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}><Bubble text={slow ? '조금만 더 찾아볼게요' : '상품을 찾고 있어요'} size={19} /><Art name="think" size={250} bob /><Bars code={code} /></View></Screen>;
}
/** 찾는 번호를 바코드처럼 그린다 */
function Bars({ code }: { code: string }) {
  const w = [...code].flatMap(c => [1 + Number(c) % 3, 1 + (Number(c) + 1) % 3]); let x = 0; const all = w.reduce((a, b) => a + b, 0) * 3; const d = w.map((n, i) => { const at = x; x += n * 3; return i % 2 ? '' : `M${at} 0h${n * 3}v34h-${n * 3}z`; }).join('');
  return <View style={{ alignItems: 'center', gap: 8 }}><View aria-hidden><Svg width={all} height={34}><Path d={d} fill={C.white} /></Svg></View><T v="strong" c={TONE.dark.sub} style={{ fontSize: 15, letterSpacing: 1.5 }}>{spaced(code)}</T></View>;
}
function Dark({ art, title, body, code, main, onMain, sub, onSub }: { art: 'empty' | 'camera' | 'sofa'; title: string; body: string; code?: string; main: string; onMain: () => void; sub: string; onSub: () => void }) {
  const { width, height } = useWindowDimensions(); const size = Math.min(250, Math.max(120, height - (code ? 500 : 470)));
  return <Screen tone="dark" title="바코드" big={false} footer={<><Btn title={main} onPress={onMain} /><Btn title={sub} kind="tone" onPress={onSub} /></>}><StatusBar style="light" />
    <View style={{ gap: 10 }}><D size={width < 350 ? 30 : 36} accessibilityRole="header">{title}</D><T style={{ fontWeight: '500' }}>{body}</T></View>
    <View style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 12 }}><Art name={art} size={size} bob />{!!code && <T v="strong" c={TONE.dark.sub} style={{ fontSize: 15, letterSpacing: 1.5 }}>{spaced(code)}</T>}</View></Screen>;
}
const WHY = ['영양 정보가 달라요', '다른 상품이에요', '이름이 부적절해요'];
/** 다른 사용자가 올린 상품. 맞는지 보고 고른다 */
function Card({ item, onOk, onStop, onOwn }: { item: Product; onOk: () => void; onStop: () => void; onOwn: () => void }) {
  const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false); const { width } = useWindowDimensions();
  const flag = async (why: string) => { setOpen(false); setBusy(true); try { await barcode.report(item.id, why); toast('신고했어요. 이 정보는 더 보이지 않아요.'); onOwn(); } catch { toast('지금은 신고하지 못했어요. 잠시 후 다시 해주세요.'); } finally { setBusy(false); } };
  const del = async () => { if (!(await confirm({ title: '내가 등록한 정보를 지울까요?', body: '다른 사람이 더는 이 상품을 찾을 수 없어요. 내 기록은 그대로예요.', ok: '지우기', danger: true }))) return; setBusy(true); try { await barcode.remove(item.code); toast('지웠어요'); onStop(); } catch { toast('지금은 지우지 못했어요. 잠시 후 다시 해주세요.'); } finally { setBusy(false); } };
  return <Screen tone="dark" title="바코드" big={false} footer={<><Btn title="맞아요, 양 고르기" busy={busy} onPress={onOk} /><Btn title="다시 비추기" kind="tone" onPress={onStop} /></>}><StatusBar style="light" />
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1, gap: 10 }}><View style={{ alignSelf: 'flex-start', backgroundColor: C.yellow, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}><T v="strong" c={C.ink} style={{ fontSize: 14, lineHeight: 20 }}>{item.mine ? '내가 등록' : CREDIT.user}</T></View><D size={width < 350 ? 26 : 32} accessibilityRole="header" numberOfLines={4}>{item.name}</D><T v="strong" c={TONE.dark.sub}>{[item.brand, item.serving].filter(Boolean).join(', ')}</T></View><Art name="peek" size={width < 350 ? 90 : 120} /></View>
    <D size={58} c={TONE.dark.mark}>{Math.round(item.kcal).toLocaleString('ko-KR')}<D size={24} c={TONE.dark.mark}> kcal</D></D>
    <MacroLine foods={[{ ...item, qty: 1 }]} />
    <T v="sub">{item.mine ? '다른 사람에게는 사용자 등록으로 보여요.' : '다른 사용자가 포장을 보고 적은 값이에요. 포장과 같은지 확인해주세요.'}</T>
    <Pressable accessibilityRole="button" onPress={() => (item.mine ? del() : setOpen(true))} style={{ alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name={item.mine ? 'trash' : 'flag'} size={17} color={TONE.dark.sub} width={2.2} /><T v="sub" style={{ fontWeight: '600' }}>{item.mine ? '등록한 정보 지우기' : '정보가 달라요'}</T></Pressable>
    <Sheet open={open} onClose={() => setOpen(false)} title="무엇이 다른가요?"><T c={C.sub}>신고하면 나에게는 바로 숨기고, 성분표로 새로 적을 수 있어요.</T><View style={{ gap: 8 }}>{WHY.map(x => <Btn key={x} title={x} kind="soft" onPress={() => flag(x)} style={{ justifyContent: 'flex-start' }} />)}</View><Btn title="취소" onPress={() => setOpen(false)} /></Sheet>
  </Screen>;
}
