import React, { useEffect, useState } from 'react';
import { Modal, Pressable, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SAMPLE } from '../services/demo'; import { online, type Care } from '../services/community'; import { latest, popFor, unread, useVoice, voice, type Pop, type VoiceItem, type VoiceKind, type VoiceState } from '../services/voice';
import { useStore } from '../store'; import { useNav } from '../nav'; import { CareSheet } from './Community';
import { Block, Btn, confirm, D, Field, IconBtn, Screen, Seg, T, tap, toast } from '../ui/kit'; import { Icon } from '../ui/Icon'; import { Art, isStill } from '../ui/fx'; import { C, TONE } from '../ui/theme';
const KINDS: { id: VoiceKind; name: string; hint: string }[] = [
  { id: 'bad', name: '불편해요', hint: '어느 화면에서 무엇이 불편했나요?' }, { id: 'want', name: '바라요', hint: '어떤 기능이 있으면 좋을까요?' }, { id: 'good', name: '좋아요', hint: '어떤 점이 마음에 들었나요?' },
];
const STATE: Record<VoiceState, { name: string; bg: string; c: string }> = {
  new: { name: '보냈어요', bg: C.soft2, c: C.ink }, seen: { name: '읽었어요', bg: TONE.water.bg, c: TONE.water.sub }, doing: { name: '고치는 중', bg: C.yellow, c: C.ink }, done: { name: '반영했어요', bg: TONE.burn.bg, c: C.white }, hold: { name: '지금은 어려워요', bg: C.soft2, c: C.ink },
};
const day = (t: string) => { const d = new Date(t); return `${d.getMonth() + 1}월 ${d.getDate()}일`; };
/** 운영자의 답장. 왼쪽에 하루가 앉아 말한다 */
const Reply = ({ text }: { text: string }) => <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}><Art name="o_chat" size={40} /><View style={{ flex: 1, backgroundColor: TONE.mood.bg, borderRadius: 20, padding: 16, gap: 4 }}><T v="sub" c={TONE.mood.sub} style={{ fontWeight: '700' }}>운영자 답장</T><T c={C.ink}>{text}</T></View></View>;
function Mine({ x, last }: { x: VoiceItem; last: boolean }) {
  const s = STATE[x.state]; const drop = async () => { if (!(await confirm({ title: '이 의견을 지울까요?', body: '운영자에게서도 바로 사라져요.', ok: '지우기', danger: true }))) return; try { await voice.remove(x.id); toast('의견을 지웠어요'); } catch (e) { toast(e instanceof Error ? e.message : '지우지 못했어요'); } };
  return <View style={{ paddingVertical: 18, gap: 12, borderBottomWidth: last ? 0 : 1, borderColor: C.line }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><View style={{ backgroundColor: s.bg, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 5 }}><T v="sub" c={s.c} style={{ fontWeight: '700' }}>{s.name}</T></View><T v="sub" style={{ flex: 1 }}>{day(x.created)}</T><IconBtn name="trash" label="의견 지우기" color={C.faint} onPress={drop} /></View>
    <T>{x.body}</T>{!!x.reply && <Reply text={x.reply} />}
  </View>;
}
export function Voice() {
  const i = useSafeAreaInsets(); const nav = useNav(); const { mine, news, msg, kind, draft } = useVoice(); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const [care, setCare] = useState<Care | null>(null); const k = KINDS.find(x => x.id === kind)!; const slim = useWindowDimensions().width < 360;
  useEffect(() => { let on = true; voice.load().then(() => { if (on && !useVoice.getState().msg) voice.mark({ seen: latest() }); }); return () => { on = false; }; }, []);
  const send = async () => { setBusy(true); setErr(''); try { const r = await voice.send(kind, draft.trim()); if (r.care) setCare(r.care); else toast('의견을 보냈어요. 고마워요!'); } catch (e) { setErr(e instanceof Error ? e.message : '보내지 못했어요. 잠시 뒤 다시 해주세요.'); } finally { setBusy(false); } };
  return <Screen hero={<>
    <Block tone="mood" style={{ paddingTop: i.top + 6, paddingBottom: 56, gap: 8 }}><View style={{ marginLeft: -12 }}><IconBtn name="back" label="뒤로" color={C.ink} onPress={() => nav.goBack()} /></View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 10 }}><D size={slim ? 28 : 34} accessibilityRole="header">{'말해주면\n바꿀게요'}</D><T>운영자가 직접 읽고 할 수 있는 것부터 고쳐요. 답장도 여기로 와요.</T></View><Art name="hug" size={slim ? 112 : 146} bob style={{ marginRight: -8 }} /></View></Block>
    <Block tone="plain" round style={{ paddingTop: 28, paddingBottom: 0, gap: 14 }}>
      <Seg items={KINDS} value={kind} onChange={x => useVoice.setState({ kind: x })} />
      <Field multiline maxLength={1000} accessibilityLabel="의견" placeholder={k.hint} value={draft} onChangeText={x => { useVoice.setState({ draft: x }); setErr(''); }} />
      {!!err && <T v="strong" c={C.fireText} accessibilityLiveRegion="polite">{err}</T>}
      <Btn title="운영자에게 보내기" busy={busy} off={draft.trim().length < 2 || !online()} onPress={send} />
      <T v="sub">{online() ? '운영자만 볼 수 있어요. 기기 종류와 앱 버전을 함께 보내요. 이름, 연락처, 병력은 적지 마세요.' : '미리보기에서는 보낼 수 없어요.'}</T>
    </Block></>}>
    {!!mine?.length && <View><D size={24} accessibilityRole="header">내가 보낸 의견</D>{mine.map((x, n) => <Mine key={x.id} x={x} last={n === mine.length - 1} />)}</View>}
    <View style={{ gap: 12, marginTop: 12 }}><D size={24} accessibilityRole="header">의견으로 바뀐 점</D>
      {news.map(n => <View key={n.id} style={{ backgroundColor: TONE.burn.bg, borderRadius: 26, padding: 20, gap: 8 }}><T v="sub" c={TONE.burn.sub} style={{ fontWeight: '600' }}>{[day(n.created), n.people > 0 && `${n.people}명의 의견`].filter(Boolean).join(', ')}</T><D size={21} c={C.white}>{n.title}</D>{!!n.body && <T c={TONE.burn.sub}>{n.body}</T>}</View>)}
      {!news.length && <T c={C.sub}>{msg || (mine ? '아직 없어요. 첫 변화를 만들어 주세요.' : '불러오고 있어요.')}</T>}
    </View>
    <CareSheet care={care} onClose={() => setCare(null)} />
  </Screen>;
}
/** 이야기를 듣는 창. 같은 창은 다시 뜨지 않는다 */
export function VoicePop() {
  const nav = useNav(); const focus = useIsFocused(); const st = useStore(s => s.voice); const sample = useStore(s => s.syncMark === SAMPLE); const days = useStore(s => Object.values(s.meals).filter(d => Object.values(d).some(m => m?.foods.length)).length); const { mine, news } = useVoice(); const win = useWindowDimensions(); const [p, setP] = useState<Pop | null>(null);
  useEffect(() => { if (focus && days >= 2) voice.load(false); }, [focus, days >= 2]);
  useEffect(() => {
    if (!focus || p || sample || !online()) return; // 샘플을 둘러보는 사람에게는 첫 화면부터 창을 띄우지 않는다
    const next = popFor({ days, mine, news, ...st }); if (!next) return;
    const t = setTimeout(() => { setP(next); voice.mark({ pop: latest(), hello: true }); }, 1200); return () => clearTimeout(t);
  }, [focus, days, mine, news, st, p, sample]);
  const shut = () => setP(null); if (!p) return null; const go = () => { shut(); nav.navigate('Voice'); };
  const x = { hello: { tone: TONE.mood, art: 'hug' as const, small: '하루끼니는 함께 만들어요', big: '여러분의 말을\n듣고 싶어요', body: '불편한 점이나 바라는 점을 적어주시면 운영자가 직접 읽고 하나씩 고쳐 나갈게요.', ok: '의견 보내기' }, reply: { tone: TONE.water, art: 'hi' as const, small: '보내주신 의견에', big: '답장이\n왔어요', body: p.type === 'reply' ? p.item.reply! : '', ok: '답장 보기' }, news: { tone: TONE.burn, art: 'cheer' as const, small: p.type === 'news' && p.item.people > 0 ? `${p.item.people}명의 의견으로 바뀌었어요` : '이렇게 바뀌었어요', big: p.type === 'news' ? p.item.title : '', body: p.type === 'news' ? p.item.body : '', ok: '바뀐 점 보기' } }[p.type];
  const w = Math.min(win.width - 40, 380); const link = (title: string, on: () => void, c: string) => <Pressable accessibilityRole="button" onPress={() => { tap(); on(); }} style={({ pressed }) => ({ minHeight: 48, paddingHorizontal: 8, justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}><T c={c} style={{ fontWeight: '600' }}>{title}</T></Pressable>;
  return <Modal visible transparent animationType={isStill() ? 'none' : 'fade'} onRequestClose={shut}><View style={{ flex: 1, backgroundColor: 'rgba(23,24,26,.55)', alignItems: 'center', justifyContent: 'center' }}>
    <View accessibilityViewIsModal style={{ width: w, maxHeight: win.height - 80, borderRadius: 32, overflow: 'hidden', backgroundColor: C.white }}>
      <View style={{ backgroundColor: x.tone.bg, flexShrink: 1, overflow: 'hidden' }}><View style={{ padding: 26, paddingBottom: 0, gap: 10 }}><T c={x.tone.sub} style={{ fontWeight: '700' }}>{x.small}</T><D size={p.type === 'news' ? 28 : 36} c={x.tone.on} accessibilityRole="header">{x.big}</D>{!!x.body && <T c={x.tone.on} numberOfLines={6}>{x.body}</T>}</View><Art name={x.art} size={Math.min(220, win.height * 0.24)} bob style={{ alignSelf: 'center', marginTop: 6, marginBottom: -14 }} /></View>
      <View style={{ paddingHorizontal: 20, paddingTop: 18, paddingBottom: 8, gap: 4 }}><Btn title={x.ok} onPress={go} /><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>{link('이런 창 그만 보기', () => { voice.mark({ off: true }); shut(); toast('답장이 왔을 때만 알려드릴게요'); }, C.sub)}{link('닫기', shut, C.ink)}</View></View>
    </View></View></Modal>;
}
/** 오늘 화면 맨 아래에서 늘 열려 있는 문 */
export function VoiceDoor() {
  const nav = useNav(); const seen = useStore(s => s.voice.seen); const n = unread(useVoice(s => s.mine), seen);
  return <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Voice'); }} style={({ pressed }) => ({ alignSelf: 'stretch', flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: TONE.mood.bg, borderRadius: 28, paddingLeft: 16, paddingRight: 20, paddingVertical: 14, transform: [{ scale: pressed ? 0.985 : 1 }] })}><Art name="o_chat" size={56} /><View style={{ flex: 1, gap: 2 }}><T v="strong" c={C.ink} style={{ fontSize: 17 }}>{n ? `답장 ${n}개가 왔어요` : '불편한 점이 있었나요?'}</T><T v="sub" c={TONE.mood.sub}>{n ? '눌러서 확인해 보세요' : '적어주시면 운영자가 직접 읽어요'}</T></View><Icon name="next" size={20} color={C.ink} /></Pressable>;
}
