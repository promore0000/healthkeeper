import React, { useEffect, useRef, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { config } from '../config'; import { askConsent } from '../lib/ai'; import type { Food } from '../lib/types'; import { pickPhoto, removePhoto } from '../services/photos';
import { barcode, labelDoubt, localCode, NUTS, perOne, spaced, type Basis, type LabelRead } from '../services/barcode';
import { uid, useStore } from '../store'; import { useNav, type Stack } from '../nav'; import { aiError } from './Ai'; import { FoodHero } from './Food';
import { alert, Btn, Bubble, confirm, D, Field, s as S, Screen, Section, Seg, T, toast, Toggle } from '../ui/kit'; import { Art } from '../ui/fx'; import { FlagAi } from '../ui/Flag'; import { C } from '../ui/theme';
const BASIS: { id: Basis; name: string }[] = [{ id: 'total', name: '총 내용량' }, { id: 'unit', name: '1회 분량' }, { id: 'per100', name: '100g당' }];
const HINT: Record<Basis, string> = { total: '포장 전체의 값이에요. "총 내용량 120g, 500kcal"처럼 적혀 있어요.', unit: '한 번 먹는 양의 값이에요. "1회 제공량당", "1봉(30g)당"처럼 적혀 있어요.', per100: '"100g당", "100ml당"처럼 적혀 있어요.' };
type Key = (typeof NUTS)[number][0]; type Draft = Record<Key | 'unit' | 'total' | 'pieces', string>;
const BLANK: Draft = { kcal: '', carb: '', protein: '', fat: '', sugar: '', sodium: '', unit: '', total: '', pieces: '' };
/** 빈칸은 0이 아니라 모르는 값이다 */
const read = (t: string) => { const n = Number(t.replace(/,/g, '')); return t.trim() && Number.isFinite(n) && n >= 0 ? n : null; };
const show = (n: number | null) => (n === null ? '' : String(n));
let told = false; // 무엇이 공개되는지는 앱을 켠 뒤 처음 켤 때 한 번 설명한다

export function Label() {
  const { slot, date, barcode: code, name: known } = useRoute<RouteProp<Stack, 'Label'>>().params; const nav = useNav(); const { width, height } = useWindowDimensions();
  const [step, setStep] = useState<'start' | 'read' | 'form'>('start'); const [name, setName] = useState(known ?? ''); const [brand, setBrand] = useState(''); const [basis, setBasis] = useState<Basis>('total'); const [ml, setMl] = useState(false); const [d, setD] = useState<Draft>(BLANK); const [ai, setAi] = useState<LabelRead | null>(null); const [share, setShare] = useState(false); const [busy, setBusy] = useState(false);
  const live = useRef(true); useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  const shoot = async (from: 'camera' | 'library') => {
    if (!(await askConsent())) return; let p: Awaited<ReturnType<typeof pickPhoto>>;
    try { p = await pickPhoto(from); } catch { toast('사진을 불러오지 못했어요'); return; }
    if (p === 'denied') return void alert('카메라를 쓸 수 없어요', '휴대폰 설정에서 하루끼니의 카메라 권한을 켜거나 앨범에서 골라 주세요.'); if (!p) return;
    removePhoto(p.saved); await ask(p.base64); // 성분표 사진은 읽기만 하고 남기지 않는다
  };
  const ask = async (pic: string): Promise<void> => {
    setStep('read');
    try {
      const r = await barcode.label(pic); if (!live.current) return;
      if (!r.found) { setStep('start'); await alert('영양성분표를 찾지 못했어요', r.note || '표가 크게 보이도록 가까이에서 다시 찍어주세요.'); return; }
      setAi(r); setName(n => r.name || n); setBrand(b => r.brand || b); setBasis(r.basis); setMl(r.measure === 'ml');
      setD({ ...Object.fromEntries(NUTS.map(([k]) => [k, show(r[k])])) as Record<Key, string>, unit: show(r.unitAmount), total: show(r.totalAmount), pieces: r.pieces > 1 ? String(r.pieces) : '' }); setStep('form');
    } catch (e) { if (live.current) { setStep('start'); if (await aiError(e, nav) && live.current) return ask(pic); } }
  };
  if (step === 'read') return <Screen tone="eat"><View accessibilityLiveRegion="polite" style={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingBottom: 60 }}><Bubble text="숫자를 옮겨 적고 있어요" size={19} /><Art name="plan" size={260} bob /><T v="sub" style={{ fontWeight: '600', textAlign: 'center' }}>{'다 읽으면 포장과 같은지 보여드릴게요.\n이 화면을 나가면 결과를 볼 수 없어요.'}</T></View></Screen>;
  if (step === 'start') { const art = Math.min(210, width * 0.5, Math.max(110, height - 560)); return (
    <Screen tone="eat" title="영양성분표" big={false} footer={<><Btn title="성분표 찍기" icon="camera" onPress={() => shoot('camera')} /><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="앨범에서" kind="tone" onPress={() => shoot('library')} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn title="직접 적기" kind="tone" onPress={() => { setAi(null); setStep('form'); }} style={{ flex: 1, paddingHorizontal: 8 }} /></View></>}>
      <View style={{ gap: 8 }}><D size={width < 350 ? 28 : 34} accessibilityRole="header">{'포장 뒷면의\n성분표를 찍어주세요'}</D>{!!code && <T v="sub" style={{ fontWeight: '600' }}>{[known, spaced(code)].filter(Boolean).join(', ')}</T>}</View>
      <View style={{ flexGrow: 1, minHeight: art, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>{height >= 680 && <Sample w={Math.min(180, width * 0.42)} />}<Art name="camera" size={art} bob style={height >= 680 && { marginLeft: -26 }} /></View>
      <T v="sub" style={{ fontWeight: '600' }}>{config.freeAi ? `성분표만 나오게 찍어주세요. ${config.claude ? 'Anthropic의 Claude가' : 'Google Gemini가'} 읽고, 사진은 앱에 남기지 않아요. 직접 적으면 AI를 쓰지 않아요.` : 'AI가 읽어서 채워드려요. 사진은 앱에 남기지 않아요. 직접 적으면 AI를 쓰지 않아요.'}</T>
    </Screen>); }

  const vals = Object.fromEntries(NUTS.map(([k]) => [k, read(d[k])])) as Record<Key, number | null>; const measure = ml ? 'ml' as const : 'g' as const;
  const one = perOne({ ...vals, basis, unitAmount: read(d.unit) || null, totalAmount: read(d.total) || null, pieces: Math.min(200, Math.max(1, Math.round(read(d.pieces) || 1))), measure }); const doubt = labelDoubt(vals);
  const need = [!name.trim() && '이름', vals.kcal === null && '열량', !one && (basis === 'unit' ? '1회 분량' : '총 내용량')].filter(Boolean).join(', '); const empty = NUTS.filter(([k]) => k !== 'kcal' && vals[k] === null).map(x => x[1]);
  const set = (k: keyof Draft) => (t: string) => setD(o => ({ ...o, [k]: t.replace(/[^\d.,]/g, '') }));
  const canShare = !!code && !localCode(code) && !config.demo;
  const flip = async () => {
    if (share) return setShare(false);
    if (!told && !(await confirm({ title: '상품 정보를 등록할까요?', body: '같은 바코드를 찍은 다른 사용자가 볼 수 있어요.\n\n공개되는 것\n• 바코드, 상품 이름, 회사\n• 한 개 분량과 영양 정보\n\n올리지 않는 것\n• 별명, 사진, 언제 얼마나 먹었는지\n\n나중에 같은 바코드를 찍으면 직접 지울 수 있어요. 신고가 쌓이면 숨겨져요.', ok: '등록하기' }))) return; told = true; setShare(true);
  };
  const done = async () => {
    if (!one || need) return; let posted = false; const base = { name: name.trim(), brand: brand.trim(), serving: one.serving };
    if (share && code) {
      setBusy(true); const put = Object.fromEntries(NUTS.map(([k]) => [k, vals[k] === null ? null : one[k]])) as Record<Key, number | null>;
      try { await barcode.add(code, { ...base, ...put }); posted = true; toast('등록했어요. 고마워요!'); } catch (e) { const go = await confirm({ title: '등록은 하지 못했어요', body: `${e instanceof Error ? e.message : ''}\n\n등록하지 않고 내 기록에만 남길까요?`, ok: '기록만 하기' }); if (!go) { setBusy(false); return; } } setBusy(false); if (!live.current) return;
    }
    const st = useStore.getState(); const food: Food & { posted?: boolean } = { ...one, ...base, brand: base.brand || undefined, id: uid(), barcode: code, source: 'mine', ...(posted && { posted }) };
    st.set({ myFoods: [food, ...st.myFoods.filter(f => !code || f.barcode !== code)] }); nav.replace('Amount', { slot, date, food });
  };
  const half = { flexBasis: '46%', flexGrow: 1 } as const; const amount = basis === 'unit' ? '1회 분량' : '총 내용량';
  return (
    <Screen footer={<><Btn title={share ? '등록하고 양 고르기' : '양 고르기'} off={!!need} busy={busy} onPress={done} />{!!need && <T v="tiny" style={{ textAlign: 'center' }}>{`${need}만 적으면 넘어갈 수 있어요`}</T>}</>}
      hero={<FoodHero art="o_note" title={name.trim() || '새 상품'} brand={brand.trim() || undefined} sub={one ? `${one.serving} 기준` : `${amount}을 적으면 한 개 기준으로 바꿔요`} kcal={one?.kcal ?? 0} />}>
      {ai && <View style={[S.note, { backgroundColor: C.fireSoft, gap: 4 }]}><T v="strong">포장과 숫자가 같은지 봐주세요</T><T v="sub" c={C.ink}>{[ai.note, empty.length ? `읽지 못한 칸(${empty.join(', ')})은 비워 뒀어요.` : 'AI가 읽은 값이라 틀릴 수 있어요.'].filter(Boolean).join(' ')}</T></View>}
      <Field label="상품 이름" value={name} maxLength={40} onChangeText={setName} placeholder="예) 감자칩 오리지널" /><Field label="회사 이름 (안 적어도 돼요)" value={brand} maxLength={30} onChangeText={setBrand} />
      <Section title="무엇을 기준으로 적혀 있나요?"><Seg items={ml ? BASIS.map(b => (b.id === 'per100' ? { ...b, name: '100ml당' } : b)) : BASIS} value={basis} onChange={setBasis} /><T v="sub">{HINT[basis]}</T>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}><Field style={{ flex: 1 }} label={basis === 'per100' ? '총 내용량 (몰라도 돼요)' : amount} unit={measure} keyboardType="decimal-pad" maxLength={6} value={basis === 'unit' ? d.unit : d.total} onChangeText={set(basis === 'unit' ? 'unit' : 'total')} /><View style={{ width: 112 }}><Seg items={[{ id: 'g', name: 'g' }, { id: 'ml', name: 'ml' }]} value={measure} onChange={v => setMl(v === 'ml')} /></View></View>
        {basis === 'unit' ? <Field label="총 내용량 (몰라도 돼요)" unit={measure} keyboardType="decimal-pad" maxLength={6} value={d.total} onChangeText={set('total')} /> : <Field label="낱개로 나뉘어 있으면 몇 개인가요?" unit="개" placeholder="1" keyboardType="number-pad" maxLength={3} value={d.pieces} onChangeText={set('pieces')} />}</Section>
      <Section title="적힌 숫자를 그대로 옮겨요"><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{NUTS.map(([k, l, u]) => <Field key={k} style={half} label={l} unit={u} keyboardType="decimal-pad" maxLength={7} value={d[k]} onChangeText={set(k)} />)}</View>{!!doubt && <T v="sub" c={C.fireText} accessibilityLiveRegion="polite" style={{ fontWeight: '600' }}>{doubt}</T>}</Section>
      {canShare && <View style={[S.between, { gap: 14, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 20, marginTop: 4 }]}><View style={{ flex: 1, gap: 2 }}><T v="strong">다른 사람도 찾을 수 있게 바코드 등록</T><T v="sub">이름과 영양 정보만 공개돼요. 별명과 기록은 올리지 않아요.</T></View><Toggle label="다른 사람도 찾을 수 있게 바코드 등록" on={share} onPress={flip} /></View>}
      {ai && <FlagAi kind="meal" text={`영양성분표: ${ai.brand} ${ai.name} ${ai.kcal ?? '-'}kcal ${ai.note}`} />}
    </Screen>
  );
}
/** 어디를 찍는지 보여주는 성분표 그림 */
function Sample({ w }: { w: number }) {
  return <View aria-hidden style={{ width: w, backgroundColor: C.white, borderRadius: 18, padding: 14, gap: 9, transform: [{ rotate: '-5deg' }] }}><View style={{ backgroundColor: C.ink, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6 }}><D size={18} c={C.white}>영양정보</D></View>{[['나트륨', 0.5], ['탄수화물', 0.8], ['당류', 0.35], ['지방', 0.55], ['단백질', 0.3]].map(([n, v]) => <View key={n} style={{ gap: 4 }}><T v="tiny" c={C.ink} style={{ fontWeight: '700', lineHeight: 16 }}>{n}</T><View style={{ height: 6, borderRadius: 3, width: `${Number(v) * 100}%`, backgroundColor: C.yellow }} /></View>)}</View>;
}
