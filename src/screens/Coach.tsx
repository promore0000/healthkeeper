import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { config } from '../config'; import { aiContext, askConsent, canPersonal, meNow } from '../lib/ai'; import { fit, portion, slotAt } from '../lib/fit'; import { ymd } from '../lib/date'; import { loseBlock } from '../lib/nutrition'; import { burn } from '../data/exercises'; import { SLOTS, type ChatMsg, type Slot } from '../lib/types';
import { uid, useStore, weightOn } from '../store'; import { api } from '../services/api'; import { useNav } from '../nav'; import { aiError } from './Ai';
import { Block, Btn, Bubble, Chip, Chips, confirm, D, DeepCard, IconBtn, T, tap, toast } from '../ui/kit'; import { FlagAi } from '../ui/Flag'; import { Icon } from '../ui/Icon'; import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { C, FONT, TONE } from '../ui/theme';
const KO = Platform.OS === 'web' ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as object) : null;
/** 먹색 위에서 한 단계 더 밝은 면. 내 말풍선과 카드 안 버튼에 쓴다 */
const LIFT = '#43464D'; const ON_YELLOW = '#5A4100';
const slotName = () => SLOTS.find(x => x.id === slotAt(new Date().getHours()))!;
const HARD: Record<string, string> = { night: '야식이 자꾸 당겨요', log: '기록을 쉽게 하는 법', forget: '기록하는 걸 자꾸 잊어요' };
const ASK = (mine: boolean, hard?: string) => { const menu = slotName().id === 'snack' ? '간식 뭐 먹을까요?' : `${slotName().name} 뭐 먹을까요?`; const first = hard && HARD[hard]; return [...new Set([...(first ? [first] : []), menu, mine ? '이번 주 식단 어때요?' : '외식할 때 뭐가 좋아요?', '집에서 할 20분 운동', '야식이 자꾸 당겨요', '단백질 쉽게 채우는 법'])].slice(0, 5); };
const hello = () => { const h = new Date().getHours(); return h >= 4 && h < 10 ? '아침은 뭐가 좋을까요?' : h >= 10 && h < 15 ? '점심 메뉴 고민돼요?' : h >= 15 && h < 17 ? '출출한 시간이죠?' : h >= 17 && h < 21 ? '저녁은 뭐가 좋을까요?' : '오늘 하루 어땠어요?'; };
const PLATE: Record<Slot, ArtName> = { breakfast: 'o_breakfast', lunch: 'o_lunch', dinner: 'o_dinner', snack: 'o_snack' };
const P = (p: React.ComponentProps<typeof T>) => <T selectable {...p} style={[{ lineHeight: 26 }, KO, p.style]} />;

/** 답변: 핵심, 내 기록에 맞춘 양, 바로 기록, 자세한 내용 순서 */
function Reply({ m }: { m: ChatMsg }) {
  const r = m.reply; const st = useStore(); const [done, setDone] = useState<string[]>([]);
  if (m.hidden) return <P c={TONE.dark.sub}>신고한 답변이라 가렸어요.</P>;
  if (!r) return <P style={{ fontSize: 17 }}>{m.text}</P>;
  const slot = slotName(); const date = ymd(); const kg = weightOn(st, date);
  return (
    <View style={{ gap: 26 }}>
      {!!r.answer && <P style={{ fontSize: 18, lineHeight: 29, fontWeight: '500' }}>{r.answer}</P>}
      {m.fit && <Mine m={m} />}
      {r.foods.length > 0 && <Group art={PLATE[slot.id]} title="골라서 바로 기록하기">
        {r.foods.map((f, i) => { const best = i === m.fit?.best; const q = best ? m.fit!.qty : 1; const k = 'f' + i; return <Item key={k} last={i === r.foods.length - 1} title={f.name} sub={`${portion(q)} ${Math.round(f.kcal * q)}kcal, 단백질 ${Math.round(f.protein * q)}g`} label={`${slot.name}에 기록`} main={best} on={done.includes(k)} onPress={() => { const { vegan: _v, ...food } = f; st.addFoods(date, slot.id, [{ ...food, id: uid(), source: 'ai' }], q); setDone([...done, k]); toast(`오늘 ${slot.name}에 기록했어요`); }} />; })}
      </Group>}
      {r.workouts.length > 0 && <Group art="o_dumbbell" title="했다면 바로 기록하기">
        {r.workouts.map((w, i) => { const k = 'w' + i; const kcal = burn(w.met, kg, w.minutes); return <Item key={k} last={i === r.workouts.length - 1} title={w.name} sub={`${w.minutes}분, 약 ${kcal}kcal`} label="운동 기록" main={!i} on={done.includes(k)} onPress={() => { st.set({ workouts: [...useStore.getState().workouts, { id: uid(), date, name: w.name, minutes: w.minutes, kcal }] }); setDone([...done, k]); toast('운동을 기록했어요'); }} />; })}
      </Group>}
      {r.sections.map((x, n) => <View key={n} style={{ gap: 12 }}>{!!x.title && <T v="h2" accessibilityRole="header" style={KO}>{x.title}</T>}{x.items.map((t, i) => <View key={i} style={{ flexDirection: 'row', gap: 12 }}>{x.steps ? <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: LIFT, alignItems: 'center', justifyContent: 'center' }}><T v="strong" style={{ fontSize: 15, lineHeight: 20 }}>{i + 1}</T></View> : <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: TONE.dark.mark, marginTop: 10 }} />}<P style={{ flex: 1 }}>{t}</P></View>)}</View>)}
      {!!r.tip && <View style={{ borderLeftWidth: 3, borderLeftColor: LIFT, paddingLeft: 14 }}><P c={TONE.dark.sub}>{r.tip}</P></View>}
    </View>
  );
}
/** 내 기록으로 계산한 부분. 답변에서 가장 눈에 띄게 노란 면으로 띄운다 */
function Mine({ m }: { m: ChatMsg }) {
  const f = m.fit!, r = m.reply!; const p = useStore(s => s.profile); const kg = useStore(s => weightOn(s, ymd())); const food = r.foods[f.best]; const min = r.workouts.reduce((a, w) => a + w.minutes, 0);
  // 줄이지 말고 골고루 먹으라고 안내하는 사람에게는 열량 숫자를 크게 보여주지 않는다
  const soft = !!p && !!loseBlock(p, kg); const big = food ? (soft ? null : [`${Math.round(food.kcal * f.qty)}`, 'kcal', portion(f.qty)]) : min ? [`${Math.round(r.workouts.reduce((a, w) => a + burn(w.met, kg, w.minutes), 0))}`, 'kcal', `${min}분 운동`] : null;
  const title = food ? food.name : null; const lines = title && r.foods.length > 1 ? f.lines.slice(1) : f.lines;
  return <View style={{ backgroundColor: C.yellow, borderRadius: 28, padding: 22, gap: 14 }}>
    <T v="strong" c={ON_YELLOW}>나에게 맞추면</T>
    {(title || big) && <View style={{ gap: 2, marginTop: -4 }}>{title && <D size={24} c={C.ink}>{title}</D>}{big && <View style={{ flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 10 }}><D size={52} c={C.ink}>{big[0]}<D size={22} c={C.ink}>{` ${big[1]}`}</D></D><T v="strong" c={ON_YELLOW}>{big[2]}</T></View>}</View>}
    <View style={{ gap: 8 }}>{lines.map((l, i) => <P key={l} c={C.ink} style={!title && !big && !i ? { fontSize: 19, lineHeight: 28, fontWeight: '700' } : { lineHeight: 25 }}>{l}</P>)}</View>
    <T v="tiny" c={ON_YELLOW} style={KO}>내 기록으로 휴대폰에서 계산했어요{canPersonal() ? '.' : '. AI에는 보내지 않아요.'}</T>
  </View>;
}
const Group = ({ art, title, children }: { art: ArtName; title: string; children: React.ReactNode }) => <DeepCard style={{ borderRadius: 28, paddingVertical: 14, gap: 0 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 4 }}><Art name={art} size={48} /><T v="h2" accessibilityRole="header" style={{ fontSize: 18, flex: 1 }}>{title}</T></View>{children}</DeepCard>;
const Item = ({ title, sub, label, on, main, last, onPress }: { title: string; sub: string; label: string; on: boolean; main: boolean; last: boolean; onPress: () => void }) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, paddingVertical: 14, borderBottomWidth: last ? 0 : 1, borderBottomColor: LIFT }}><View style={{ flex: 1, flexBasis: 150, gap: 2 }}><T v="strong" style={KO}>{title}</T><T v="sub" style={KO}>{sub}</T></View><Btn title={on ? '기록함' : label} kind={main ? 'main' : 'tone'} off={on} onPress={onPress} style={[{ minHeight: 46, paddingHorizontal: 16 }, !main && !on && { backgroundColor: LIFT }]} /></View>;

export function Coach() {
  const i = useSafeAreaInsets(); const win = useWindowDimensions(); const focus = useIsFocused(); const bar = useBottomTabBarHeight(); const nav = useNav(); const { chat, set, plus, profile } = useStore(); const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [live, setLive] = useState(''); const askY = useRef(0); const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { // 답이 오면 끝이 아니라 내 질문부터 보이게 한다
    const last = chat[chat.length - 1]; if (!last) return; const t = setTimeout(() => { if (last.role === 'assistant' && !busy) ref.current?.scrollTo({ y: Math.max(0, askY.current - 12), animated: true }); else ref.current?.scrollToEnd({ animated: true }); }, 60); return () => clearTimeout(t); }, [chat.length, busy, live]);
  const send = async (q: string) => {
    const text = q.trim(); if (!text || busy || !(await askConsent())) return; setV(''); setBusy(true); const mine = { id: uid(), role: 'user' as const, text, at: Date.now() }; const log = [...useStore.getState().chat, mine].slice(-100); set({ chat: log });
    try { const r = await api.coach(log.filter(m => !('hidden' in m && m.hidden)).slice(-12).map(m => ({ role: m.role, text: m.text })), aiContext(), setLive); const me = meNow(); set({ chat: [...useStore.getState().chat, { id: uid(), role: 'assistant', text: r.text, at: Date.now(), reply: r, fit: me && r.topic ? fit(r, me) : null }] }); }
    catch (e) { set({ chat: useStore.getState().chat.filter(m => m.id !== mine.id) }); setV(text); setBusy(false); setLive(''); /* 광고를 보고 횟수를 받았으면 같은 질문을 이어서 보낸다 */ if (await aiError(e, nav)) return void send(text); } finally { setBusy(false); setLive(''); }
  };
  const lastAsk = [...chat].reverse().find(m => m.role === 'user')?.id; const next = (chat[chat.length - 1]?.hidden ? null : chat[chat.length - 1]?.reply?.next) ?? []; const empty = !chat.length; const ready = !!v.trim() && !busy;
  const input = <View style={{ backgroundColor: TONE.dark.deep, borderRadius: 32, minHeight: 64, paddingLeft: 22, paddingRight: 8, flexDirection: 'row', alignItems: 'center', gap: 8 }}><TextInput accessibilityLabel="코치에게 보낼 메시지" multiline maxLength={500} placeholder="궁금한 것을 적어보세요" placeholderTextColor={TONE.dark.sub} value={v} onChangeText={setV} style={[{ fontFamily: FONT, flex: 1, minWidth: 0, fontSize: 17, lineHeight: 24, color: C.white, maxHeight: 120, paddingVertical: 20 }, Platform.OS === 'web' && ({ outlineStyle: 'none', height: 64 } as object)]} /><View style={{ alignSelf: 'flex-end', paddingBottom: 8 }}><Pressable accessibilityRole="button" accessibilityLabel="보내기" aria-disabled={!ready} onPress={() => { if (!ready) return; tap(); send(v); }} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: ready ? C.yellow : LIFT, opacity: pressed ? 0.8 : 1 })}><Icon name="send" size={23} color={ready ? C.ink : TONE.dark.sub} width={2.6} /></Pressable></View></View>;
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} keyboardVerticalOffset={bar} style={{ flex: 1, backgroundColor: TONE.dark.bg }}>{focus && <StatusBar style="light" />}
      <Block tone="dark" style={{ paddingTop: i.top + 14, paddingBottom: 10, paddingRight: 10, flexDirection: 'row', alignItems: 'center', minHeight: 48 }}><View style={{ flex: 1, gap: 2 }}><D size={26} accessibilityRole="header">코치</D><T v="tiny">{config.demo ? '미리보기: 내 Claude 계정으로 답해요' : plus ? canPersonal() ? '내 기록을 보고 답해요' : 'Plus 이용 중' : `AI가 답해요. 무료로 하루 ${config.free}번`}</T></View>{!empty && <IconBtn name="trash" label="대화 지우기" onPress={async () => { if (await confirm({ title: '대화를 모두 지울까요?', ok: '지우기', danger: true })) set({ chat: [] }); }} />}</Block>
      <ScrollView ref={ref} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ flexGrow: 1, justifyContent: empty ? 'center' : undefined }}>
        {empty ? <Block tone="dark" style={{ paddingTop: 4, paddingBottom: 24, gap: 0 }}>
          <Bubble text={hello()} size={20} /><Art name="coach" size={win.height < 700 ? 124 : 176} bob style={{ alignSelf: 'center', marginTop: 10, marginBottom: 14 }} />{input}
          <T v="sub" style={{ marginTop: 14, marginHorizontal: 6 }}>{!canPersonal() ? '내 목표와 오늘 기록에 맞춘 양도 함께 보여드려요. 이름, 연락처, 병력 같은 개인정보는 적지 마세요.' : '내 목표와 최근 7일 기록을 보고 답해드려요.'}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 22 }}>{ASK(canPersonal(), profile?.hard).map((a, x) => <Pressable key={a} accessibilityRole="button" onPress={() => { tap(); send(a); }} style={({ pressed }) => ({ minHeight: 52, justifyContent: 'center', borderRadius: 26, paddingHorizontal: 20, backgroundColor: x ? TONE.dark.deep : C.white, opacity: pressed ? 0.75 : 1 })}><T v="strong" c={x ? C.white : C.ink}>{a}</T></Pressable>)}</View>
        </Block> : <Block tone="dark" style={{ paddingTop: 18, paddingBottom: 20, gap: 22 }}>
          {chat.map(m => m.role === 'user' ? <View key={m.id} onLayout={e => { if (m.id === lastAsk) askY.current = e.nativeEvent.layout.y; }} style={{ alignSelf: 'flex-end', maxWidth: '86%', marginTop: 10, backgroundColor: LIFT, borderRadius: 24, borderBottomRightRadius: 6, paddingHorizontal: 19, paddingVertical: 13 }}><P style={{ fontSize: 17 }}>{m.text}</P></View> : <View key={m.id} style={{ gap: 6 }}><Reply m={m} />{!m.hidden && !m.demo && <FlagAi kind="coach" text={m.text} onDone={() => set({ chat: useStore.getState().chat.map(x => (x.id === m.id ? { ...x, hidden: true } : x)) })} />}</View>)}
          {!busy && !!next.length && <View style={{ gap: 12, marginTop: 6 }}><T v="sub">이어서 물어보기</T><Chips wrap>{next.map(a => <Chip key={a} label={a} onPress={() => send(a)} />)}</Chips></View>}
          {busy && <View accessibilityLiveRegion="polite" accessibilityLabel="답변을 쓰고 있어요" style={{ flexDirection: 'row', alignItems: live ? 'flex-start' : 'center', gap: 14 }}><Art name="think" size={live ? 56 : 96} bob /><View style={{ flex: 1 }}>{live ? <P>{live}</P> : <D size={20}>생각하고 있어요…</D>}</View></View>}
          <T v="tiny">{config.freeAi ? 'AI 답변은 틀릴 수 있어요. 건강 문제는 의료진과 상의하고, 개인정보는 적지 마세요.' : 'AI 답변은 틀릴 수 있어요. 건강 문제는 의료진과 상의하세요.'}</T>
        </Block>}
      </ScrollView>
      {!empty && <Block tone="dark" style={{ paddingTop: 8, paddingBottom: 14 }}>{input}</Block>}
    </KeyboardAvoidingView>
  );
}
