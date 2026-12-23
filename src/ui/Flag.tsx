import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { config } from '../config'; import { api } from '../services/api'; import { Btn, Sheet, T, tap, toast, useTone } from './kit'; import { Icon } from './Icon'; import { C } from './theme';
const WRONG = ['열량이 달라요', '탄수화물, 단백질, 지방이 달라요', '분량이 달라요', '이름이나 회사가 달라요'];
const REASONS = ['위험하거나 해로워요', '불쾌하거나 부적절해요', '사실과 달라요', '내 질문과 관련 없어요'];
/** AI가 쓴 내용을 앱 안에서 바로 신고한다 (Google Play AI 생성 콘텐츠 정책) */
export function FlagAi({ kind, text, onDone }: { kind: 'coach' | 'meal' | 'report' | 'food'; text: string; onDone?: () => void }) {
  const food = kind === 'food', name = food ? '틀린 값 알리기' : '답변 신고'; const t = useTone(); const [open, setOpen] = useState(false); const [sent, setSent] = useState(false);
  const send = async (reason: string) => { setOpen(false); try { if (!config.demo) await api.flag({ kind, reason, text: text.slice(0, 2000) }); setSent(true); toast(food ? '알려줘서 고마워요. 확인할게요.' : '신고했어요. 확인할게요.'); onDone?.(); } catch { toast('지금은 신고하지 못했어요. 잠시 후 다시 해주세요.'); } };
  return <><Pressable accessibilityRole="button" accessibilityLabel={food ? '음식의 틀린 값 알리기' : 'AI 답변 신고'} aria-disabled={sent} disabled={sent} onPress={() => { tap(); setOpen(true); }} style={{ alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}><Icon name="flag" size={17} color={t.sub} width={2.2} /><T v="sub" style={{ fontWeight: '600' }}>{sent ? (food ? '알려줬어요' : '신고했어요') : name}</T></Pressable>
    <Sheet open={open} onClose={() => setOpen(false)} title={food ? '무엇이 틀렸나요?' : '무엇이 문제인가요?'}><T v="body" c={C.sub}>{food ? '이유를 누르면 음식 이름과 영양 정보가 운영자에게 전달돼요. 내 기록은 보내지 않아요.' : '이유를 누르면 이 답변의 글이 운영자에게 전달돼요. 이름이나 내 기록은 보내지 않아요.'}</T><View style={{ gap: 8 }}>{(food ? WRONG : REASONS).map(r => <Btn key={r} title={r} kind="soft" onPress={() => send(r)} style={{ justifyContent: 'flex-start' }} />)}</View><Btn title={food ? '닫기' : '신고 취소'} onPress={() => setOpen(false)} /></Sheet></>;
}
