import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { config } from '../config'; import { aiContext, askConsent, canPersonal, meNow } from '../lib/ai'; import { fit, portion, slotAt } from '../lib/fit'; import { ymd } from '../lib/date'; import { burn } from '../data/exercises'; import { SLOTS, type ChatMsg } from '../lib/types'; import { weightOn } from '../store'; import { api } from '../services/api'; import { uid, useStore } from '../store'; import { useNav } from '../nav'; import { aiError } from './Ai';
import { Btn, Chip, Chips, confirm, IconBtn, s as S, T, toast } from '../ui/kit'; import { Keepy } from '../ui/Keepy'; import { C } from '../ui/theme';
const KO = Platform.OS === 'web' ? ({ wordBreak: 'keep-all', overflowWrap: 'anywhere' } as object) : null;
const slotName = () => SLOTS.find(x => x.id === slotAt(new Date().getHours()))!;
const ASK = (mine: boolean) => [slotName().id === 'snack' ? '간식 뭐 먹을까요?' : `${slotName().name} 뭐 먹을까요?`, ...(!mine ? ['외식할 때 뭐가 좋아요?'] : ['이번 주 식단 어때요?']), '집에서 할 20분 운동', '야식이 자꾸 당겨요', '단백질 쉽게 채우는 법'];
/** 답변: 핵심 → 자세한 내용 → 내 기록에 맞춘 양 → 바로 기록 */
function Reply({ m }: { m: ChatMsg }) {
  const r = m.reply; const st = useStore(); const [done, setDone] = useState<string[]>([]); const P = (p: React.ComponentProps<typeof T>) => <T selectable {...p} style={[{ lineHeight: 24 }, KO, p.style]} />;
  if (!r) return <View style={B.card}><P>{m.text}</P></View>;
  const slot = slotName(); const date = ymd(); const kg = weightOn(st, date);
  return (
    <View style={{ gap: 8 }}>
      <View style={[B.card, { gap: 16 }]}>
        {!!r.answer && <P>{r.answer}</P>}
        {r.sections.map((x, n) => <View key={n} style={{ gap: 7 }}>{!!x.title && <T v="strong" style={KO}>{x.title}</T>}{x.items.map((t, i) => <View key={i} style={{ flexDirection: 'row', gap: 9 }}>{x.steps ? <T v="strong" c={C.fireText} style={{ lineHeight: 24, minWidth: 18 }}>{i + 1}</T> : <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: C.fire, marginTop: 10 }} />}<P style={{ flex: 1 }}>{t}</P></View>)}</View>)}
        {!!r.tip && <P v="sub">{r.tip}</P>}
      </View>
      {m.fit && <View style={[B.card, { backgroundColor: C.glass, gap: 6 }]}><T v="strong">나에게 맞추면</T>{m.fit.lines.map(l => <P key={l}>{l}</P>)}<T v="tiny" style={KO}>내 기록으로 휴대폰에서 계산했어요{canPersonal() ? '.' : '. AI에는 보내지 않아요.'}</T></View>}
      {(r.foods.length > 0 || r.workouts.length > 0) && <View style={[B.card, { paddingVertical: 6 }]}>
        {r.foods.map((f, i) => { const q = i === m.fit?.best ? m.fit.qty : 1; const k = 'f' + i; return <Pick key={k} title={f.name} sub={`${portion(q)} ${Math.round(f.kcal * q)}kcal, 단백질 ${Math.round(f.protein * q)}g`} label={`${slot.name}에 기록`} on={done.includes(k)} onPress={() => { const { vegan: _v, ...food } = f; st.addFoods(date, slot.id, [{ ...food, id: uid(), source: 'ai' }], q); setDone([...done, k]); toast(`오늘 ${slot.name}에 기록했어요`); }} />; })}
        {r.workouts.map((w, i) => { const k = 'w' + i; const kcal = burn(w.met, kg, w.minutes); return <Pick key={k} title={w.name} sub={`${w.minutes}분, 약 ${kcal}kcal`} label="운동 기록" on={done.includes(k)} onPress={() => { st.set({ workouts: [...useStore.getState().workouts, { id: uid(), date, name: w.name, minutes: w.minutes, kcal }] }); setDone([...done, k]); toast('운동을 기록했어요'); }} />; })}
      </View>}
    </View>
  );
}
const Pick = ({ title, sub, label, on, onPress }: { title: string; sub: string; label: string; on: boolean; onPress: () => void }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}><View style={{ flex: 1 }}><T v="strong" style={KO}>{title}</T><T v="sub" style={KO}>{sub}</T></View><Btn title={on ? '기록함' : label} kind="soft" off={on} onPress={onPress} style={{ minHeight: 44, paddingHorizontal: 14 }} /></View>;
const B = { card: { backgroundColor: C.card, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 14 } as const };
export function Coach() {
  const i = useSafeAreaInsets(); const focus = useIsFocused(); const bar = useBottomTabBarHeight(); const nav = useNav(); const { chat, set, plus } = useStore(); const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [live, setLive] = useState(''); const askY = useRef(0); const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { // 답이 오면 끝이 아니라 내 질문부터 보이게 한다
    const last = chat[chat.length - 1]; const t = setTimeout(() => { if (last?.role === 'assistant' && !busy) ref.current?.scrollTo({ y: Math.max(0, askY.current - 12), animated: true }); else ref.current?.scrollToEnd({ animated: true }); }, 60); return () => clearTimeout(t); }, [chat.length, busy, live]);
  const send = async (q: string) => {
    const text = q.trim(); if (!text || busy || !(await askConsent())) return; setV(''); setBusy(true); const mine = { id: uid(), role: 'user' as const, text, at: Date.now() }; const log = [...useStore.getState().chat, mine].slice(-100); set({ chat: log });
    try { const r = await api.coach(log.slice(-12).map(m => ({ role: m.role, text: m.text })), aiContext(), setLive); const me = meNow(); set({ chat: [...useStore.getState().chat, { id: uid(), role: 'assistant', text: r.text, at: Date.now(), reply: r, fit: me && r.topic ? fit(r, me) : null }] }); }
    catch (e) { set({ chat: useStore.getState().chat.filter(m => m.id !== mine.id) }); setV(text); setBusy(false); setLive(''); await aiError(e, nav); } finally { setBusy(false); setLive(''); }
  };
  const lastAsk = [...chat].reverse().find(m => m.role === 'user')?.id; const next = chat[chat.length - 1]?.reply?.next ?? [];
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} keyboardVerticalOffset={bar} style={{ flex: 1, backgroundColor: C.ground }}>{focus && <StatusBar style="light" />}
      <View style={{ backgroundColor: C.green, paddingTop: i.top + 10, paddingBottom: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, width: '100%', maxWidth: 620, alignSelf: 'center' }}><Keepy size={50} mood={busy ? 'proud' : 'great'} body={C.glass} liquid={C.fire} level={0.5} face={C.ink} /><View style={{ flex: 1 }}><T v="h2" c={C.white}>AI 코치 키피</T><T v="tiny" c={C.glass}>{config.demo ? '미리보기: 내 Claude 계정으로 답해요' : plus ? canPersonal() ? 'Plus: 내 기록을 보고 답해요' : 'Plus 이용 중' : `무료로 하루 ${config.free}번 물어볼 수 있어요`}</T></View>{chat.length > 0 && <IconBtn name="trash" label="대화 지우기" color={C.white} onPress={async () => { if (await confirm({ title: '대화를 모두 지울까요?', ok: '지우기', danger: true })) set({ chat: [] }); }} />}</View></View>
      <ScrollView ref={ref} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={[S.wrap, { paddingVertical: 20, gap: 12 }]}>
        {!chat.length && <View style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}><Keepy size={120} mood="good" /><T v="h2">무엇이든 물어보세요</T><T c={C.sub} style={{ textAlign: 'center' }}>{!canPersonal() ? '답변에 내 목표와 오늘 기록을 맞춰서 보여드려요.\n이름, 연락처, 병력 같은 개인정보는 적지 마세요.' : '내 목표와 최근 7일 기록을 보고 답해드려요.'}</T></View>}
        {chat.map(m => m.role === 'user' ? <View key={m.id} onLayout={e => { if (m.id === lastAsk) askY.current = e.nativeEvent.layout.y; }} style={{ alignSelf: 'flex-end', maxWidth: '86%', backgroundColor: C.green, borderRadius: 20, borderBottomRightRadius: 6, paddingHorizontal: 16, paddingVertical: 12 }}><T selectable c={C.white} style={[{ lineHeight: 24 }, KO]}>{m.text}</T></View> : <View key={m.id} style={{ width: m.reply && (m.reply.sections.length || m.fit) ? '100%' : undefined, maxWidth: m.reply ? '100%' : '86%', alignSelf: 'flex-start' }}><Reply m={m} /></View>)}
        {!busy && !!next.length && <View style={{ gap: 8, marginTop: 4 }}><T v="sub">이어서 물어보기</T><Chips wrap>{next.map(a => <Chip key={a} label={a} onPress={() => send(a)} />)}</Chips></View>}
        {busy && <View accessibilityLabel="답변을 쓰고 있어요" style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, alignSelf: 'flex-start', maxWidth: '86%' }}><T c={live ? C.ink : C.sub} style={{ lineHeight: 24 }}>{live || '생각하고 있어요…'}</T></View>}
        {chat.length > 0 && <T v="tiny" style={{ textAlign: 'center', marginTop: 6 }}>{config.freeAi ? 'AI 답변은 틀릴 수 있어요. 개인정보는 적지 마세요.' : 'AI 답변은 틀릴 수 있어요. 건강 문제는 의료진과 상의하세요.'}</T>}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 10, width: '100%', maxWidth: 620, alignSelf: 'center' }}>{!next.length && <Chips>{ASK(canPersonal()).map(a => <Chip key={a} label={a} onPress={() => send(a)} />)}</Chips>}
        <View style={[S.field, { paddingRight: 5, minHeight: 54, borderRadius: 20 }]}><TextInput accessibilityLabel="코치에게 보낼 메시지" multiline maxLength={500} placeholder="키피에게 물어보기" placeholderTextColor={C.faint} value={v} onChangeText={setV} style={[{ flex: 1, minWidth: 0, fontSize: 16, color: C.ink, maxHeight: 110, paddingVertical: 14 }, Platform.OS === 'web' && ({ outlineStyle: 'none', height: 50 } as object)]} /><IconBtn name="send" label="보내기" bg={v.trim() && !busy ? C.green : '#A9BDB4'} color={C.white} onPress={() => send(v)} /></View></View>
    </KeyboardAvoidingView>
  );
}
