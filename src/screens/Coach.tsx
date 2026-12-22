import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { config } from '../config'; import { aiContext, askConsent } from '../lib/ai'; import { api } from '../services/api'; import { uid, useStore } from '../store'; import { useNav } from '../nav'; import { aiError } from './Ai';
import { Chip, Chips, confirm, IconBtn, s as S, T } from '../ui/kit'; import { Keepy } from '../ui/Keepy'; import { C } from '../ui/theme';
const ASK = ['저녁 뭐 먹을까요?', ...(config.freeAi ? ['외식할 때 뭐가 좋아요?'] : ['이번 주 식단 어때요?']), '집에서 할 20분 운동', '야식이 자꾸 당겨요', '단백질 쉽게 채우는 법'];
export function Coach() {
  const i = useSafeAreaInsets(); const focus = useIsFocused(); const bar = useBottomTabBarHeight(); const nav = useNav(); const { chat, set, plus } = useStore(); const [v, setV] = useState(''); const [busy, setBusy] = useState(false); const [live, setLive] = useState(''); const ref = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { const t = setTimeout(() => ref.current?.scrollToEnd({ animated: true }), 60); return () => clearTimeout(t); }, [chat.length, busy, live]);
  const send = async (q: string) => {
    const text = q.trim(); if (!text || busy || !(await askConsent())) return; setV(''); setBusy(true); const mine = { id: uid(), role: 'user' as const, text, at: Date.now() }; const log = [...useStore.getState().chat, mine].slice(-100); set({ chat: log });
    try { const r = await api.coach(log.slice(-12).map(m => ({ role: m.role, text: m.text })), aiContext(), setLive); set({ chat: [...useStore.getState().chat, { id: uid(), role: 'assistant', text: r.text, at: Date.now() }] }); }
    catch (e) { set({ chat: useStore.getState().chat.filter(m => m.id !== mine.id) }); setV(text); setBusy(false); setLive(''); await aiError(e, nav); } finally { setBusy(false); setLive(''); }
  };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'web' ? undefined : 'padding'} keyboardVerticalOffset={bar} style={{ flex: 1, backgroundColor: C.ground }}>{focus && <StatusBar style="light" />}
      <View style={{ backgroundColor: C.green, paddingTop: i.top + 10, paddingBottom: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, width: '100%', maxWidth: 620, alignSelf: 'center' }}><Keepy size={50} mood={busy ? 'proud' : 'great'} body={C.glass} liquid={C.fire} level={0.5} face={C.ink} /><View style={{ flex: 1 }}><T v="h2" c={C.white}>AI 코치 키피</T><T v="tiny" c={C.glass}>{config.demo ? '미리보기: 내 Claude 계정으로 답해요' : plus ? 'Plus 이용 중' : `무료로 하루 ${config.free}번 물어볼 수 있어요`}</T></View>{chat.length > 0 && <IconBtn name="trash" label="대화 지우기" color={C.white} onPress={async () => { if (await confirm({ title: '대화를 모두 지울까요?', ok: '지우기', danger: true })) set({ chat: [] }); }} />}</View></View>
      <ScrollView ref={ref} keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={[S.wrap, { paddingVertical: 20, gap: 12 }]}>
        {!chat.length && <View style={{ alignItems: 'center', gap: 12, paddingVertical: 30 }}><Keepy size={120} mood="good" /><T v="h2">무엇이든 물어보세요</T><T c={C.sub} style={{ textAlign: 'center' }}>{config.freeAi ? '식사와 운동에 관한 일반적인 정보를 알려드려요.\n이름, 연락처, 병력 같은 개인정보는 적지 마세요.' : '내 목표와 최근 7일 기록을 보고 답해드려요.'}</T></View>}
        {chat.map(m => <View key={m.id} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '86%', gap: 4 }}><View style={{ backgroundColor: m.role === 'user' ? C.green : C.card, borderRadius: 20, borderBottomRightRadius: m.role === 'user' ? 6 : 20, borderBottomLeftRadius: m.role === 'user' ? 20 : 6, paddingHorizontal: 16, paddingVertical: 12 }}><T selectable c={m.role === 'user' ? C.white : C.ink} style={{ lineHeight: 24 }}>{m.text}</T></View></View>)}
        {busy && <View accessibilityLabel="답변을 쓰고 있어요" style={{ backgroundColor: C.card, borderRadius: 20, padding: 16, alignSelf: 'flex-start', maxWidth: '86%' }}><T c={live ? C.ink : C.sub} style={{ lineHeight: 24 }}>{live || '생각하고 있어요…'}</T></View>}
        {chat.length > 0 && <T v="tiny" style={{ textAlign: 'center', marginTop: 6 }}>{config.freeAi ? 'AI 답변은 틀릴 수 있어요. 개인정보는 적지 마세요.' : 'AI 답변은 틀릴 수 있어요. 건강 문제는 의료진과 상의하세요.'}</T>}
      </ScrollView>
      <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: 12, gap: 10, width: '100%', maxWidth: 620, alignSelf: 'center' }}><Chips>{ASK.map(a => <Chip key={a} label={a} onPress={() => send(a)} />)}</Chips>
        <View style={[S.field, { paddingRight: 5, minHeight: 54, borderRadius: 20 }]}><TextInput accessibilityLabel="코치에게 보낼 메시지" multiline maxLength={500} placeholder="키피에게 물어보기" placeholderTextColor={C.faint} value={v} onChangeText={setV} style={[{ flex: 1, minWidth: 0, fontSize: 16, color: C.ink, maxHeight: 110, paddingVertical: 14 }, Platform.OS === 'web' && ({ outlineStyle: 'none', height: 50 } as object)]} /><IconBtn name="send" label="보내기" bg={v.trim() && !busy ? C.green : '#A9BDB4'} color={C.white} onPress={() => send(v)} /></View></View>
    </KeyboardAvoidingView>
  );
}
