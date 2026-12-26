import React, { useState } from 'react'; import { Linking, Platform, Pressable, View } from 'react-native'; import Svg, { Path } from 'react-native-svg';
import { config } from '../config'; import { useStore } from '../store'; import { drop, enter, login, logout, removeAccount, sync, useAccount, wayName, WAYS, type Login, type Way } from '../services/account'; import { endDemo } from '../services/demo'; import { SAMPLE } from '../lib/sync'; import { clearServer } from '../services/clear'; import { Btn, choose, confirm, alert, D, DeepCard, Row, s as S, Screen, Section, Sheet, T, tap, toast } from '../ui/kit'; import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme'; import { useNav } from '../nav';
const said = (e: unknown) => (e instanceof Error ? e.message : '잠시 후 다시 해주세요.');
/** 마지막으로 백업한 때를 짧게 */
export const ago = (at: number, now = Date.now()) => { const m = Math.floor((now - at) / 60000); return !at ? '아직 백업하지 않았어요' : m < 1 ? '방금 백업했어요' : m < 60 ? `${m}분 전에 백업했어요` : m < 1440 ? `${Math.floor(m / 60)}시간 전에 백업했어요` : `${Math.floor(m / 1440)}일 전에 백업했어요`; };
/** 로그인한 뒤 어떤 기록을 쓸지 정한다. 그만두면 로그인도 되돌린다 */
export async function welcome(l: Login) {
  const st = useStore.getState(); let mode: 'merge' | 'take' = st.profile ? 'merge' : 'take'; const quit = async () => { await drop(l); toast('로그인하지 않았어요. 기록은 그대로예요'); };
  if (!l.isNew && l.userId !== st.userId && (st.communityOk || st.shareOk || st.rooms.length || st.voice.sent) && !(await confirm({ title: '이 기기에서 쓴 글은\n이어지지 않아요', body: '이 계정으로 바꾸면 로그인하기 전에 이 기기에서 쓴 커뮤니티 글, 공유한 식단, 의견, 모임방은 내 것으로 보이지 않고 지울 수도 없어요. 지우고 싶다면 취소하고 먼저 지워 주세요.', ok: '계속하기' }))) return quit();
  // 샘플을 보다가 로그인하면 샘플을 끝내고 내 기록으로 시작한다
  if (st.syncMark === SAMPLE) { endDemo(); mode = 'take'; }
  else if (l.backup && st.profile) { const y = await choose({ title: '백업한 기록이 있어요', body: '이 기기의 기록과 합치면 양쪽 기록이 모두 남아요. 신체 정보와 목표는 백업한 것을 써요. 백업 기록만 쓰면 이 기기에만 있던 기록은 사라져요.', ok: '합치기', alt: '백업 기록만 쓰기' }); if (!y) return quit(); if (y === 'alt') mode = 'take'; }
  const ok = await enter(l, mode); toast(!ok ? '로그인했어요. 연결되면 기록을 맞출게요' : l.backup ? '로그인하고 기록을 맞췄어요' : useStore.getState().profile ? '로그인하고 백업했어요' : '로그인했어요. 아직 백업한 기록이 없어요');
}
const Check = ({ on, title, onPress, children }: { on: boolean; title: string; onPress: () => void; children: React.ReactNode }) => <Pressable accessibilityRole="checkbox" aria-checked={on} accessibilityLabel={title} onPress={() => { tap(); onPress(); }} style={{ flexDirection: 'row', gap: 12, borderRadius: 22, backgroundColor: on ? C.soft2 : C.soft, padding: 16 }}><View style={[S.check, { backgroundColor: on ? C.ink : C.white }]}>{on && <Icon name="check" size={17} color={C.white} width={3} />}</View><View style={{ flex: 1, gap: 6 }}><T v="strong">{title}</T>{children}</View></Pressable>;
// 단추의 색, 표시, 문구는 각 회사의 로그인 단추 규칙을 따른다. 바꾸기 전에 규칙부터 확인한다
const LOOK: Record<Way, { bg: string; fg: string; line: string; label: string; box: string; mark: [string, string][] }> = {
  kakao: { bg: '#FEE500', fg: 'rgba(0,0,0,0.85)', line: '#FEE500', label: '카카오 로그인', box: '2.25 3.2 19.5 18.4', mark: [['#000000', 'M12 18.75c-.591 0-1.1697-.0413-1.7317-.1209-.5626.3965-3.813 2.6797-4.1198 2.7225 0 0-.1258.0489-.2328-.0141s-.0876-.2282-.0876-.2282c.0322-.2198.8426-3.0183.992-3.5333-2.7452-1.36-4.5701-3.7686-4.5701-6.5135C2.25 6.8168 6.6152 3.375 12 3.375s9.75 3.4418 9.75 7.6875c0 4.2457-4.3652 7.6875-9.75 7.6875z']] },
  naver: { bg: '#03A94D', fg: '#FFFFFF', line: '#03A94D', label: '네이버 로그인', box: '-3 -3 30 30', mark: [['#FFFFFF', 'M16.273 12.845 7.376 0H0v24h7.726V11.156L16.624 24H24V0h-7.727v12.845Z']] },
  google: { bg: '#FFFFFF', fg: '#1F1F1F', line: '#747775', label: 'Google 계정으로 로그인', box: '0 0 48 48', mark: [['#EA4335', 'M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z'], ['#4285F4', 'M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z'], ['#FBBC05', 'M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z'], ['#34A853', 'M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z']] },
};
/** 서버가 받을 수 있는 곳만 보여 준다. 마지막에 쓴 곳을 알려 줘서 계정이 둘로 나뉘지 않게 한다 */
export function LoginButtons({ onPick }: { onPick: (w: Way) => void }) {
  const ways = useAccount(a => a.ways), last = useAccount(a => a.last);
  return <View style={{ gap: 8 }}>{WAYS.filter(w => ways.includes(w.id)).map(w => <Pressable key={w.id} accessibilityRole="button" accessibilityLabel={`${LOOK[w.id].label}${last === w.id ? '. 마지막에 쓴 방법' : ''}`} onPress={() => { tap(); onPick(w.id); }} style={({ pressed }) => ({ minHeight: 56, borderRadius: 12, paddingHorizontal: 18, flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: LOOK[w.id].bg, borderWidth: 1, borderColor: LOOK[w.id].line, opacity: pressed ? 0.85 : 1 })}><Svg width={20} height={20} viewBox={LOOK[w.id].box}>{LOOK[w.id].mark.map(([c, d]) => <Path key={c} fill={c} d={d} />)}</Svg><T v="strong" c={LOOK[w.id].fg} style={{ fontSize: 17, fontFamily: Platform.OS === 'web' ? 'system-ui, -apple-system, sans-serif' : undefined, fontWeight: '600' }}>{LOOK[w.id].label}</T>{last === w.id && <T v="tiny" c={LOOK[w.id].fg} style={{ fontWeight: '700' }}>마지막에 사용</T>}</Pressable>)}</View>;
}
/** 동의를 받은 뒤에만 로그인 창을 연다. 처음 화면에서도 쓴다 */
export function LoginSheet({ way, onClose }: { way: Way | null; onClose: () => void }) {
  const open = !!way; const [shown, setShown] = useState<Way>('google'); if (way && way !== shown) setShown(way); const name = wayName(shown);
  const [a, setA] = useState(false); const [b, setB] = useState(false); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const go = async () => { setBusy(true); setErr(''); try { const l = await login(shown); setBusy(false); if (l) { onClose(); setTimeout(() => void welcome(l).catch(e => toast(said(e))), 350); } } catch (e) { setErr(said(e)); setBusy(false); } };
  return <Sheet open={open} onClose={() => { if (!busy) onClose(); }} title={'로그인하기 전에\n확인해 주세요'}>
    <T v="sub" style={{ marginTop: -8 }}>만 {config.minAge}세 이상만 쓸 수 있어요. 동의하지 않아도 백업을 뺀 모든 기능을 지금처럼 쓸 수 있어요.</T>
    <Check on={a} onPress={() => setA(!a)} title="[필수] 개인정보 수집과 이용에 동의해요"><T v="sub">{'무엇을: 로그인한 서비스의 회원 번호(알아볼 수 없게 바꿔 저장), 내 정보의 이름과 신체 정보, 앱에 적은 기록\n왜: 로그인, 기록 백업, 기기 사이에 이어 쓰기\n언제까지: 계정을 삭제할 때까지'}</T>{shown === 'google' && <T v="sub">이메일은 앱 화면에 보여주기만 하고 서버에 저장하지 않아요.</T>}</Check>
    <Check on={b} onPress={() => setB(!b)} title="[필수] 건강에 관한 민감정보 처리에 동의해요"><T v="sub">{'무엇을: 몸무게, 키, 식사, 물, 운동, 걸음 수, 단식, 영양제, 컨디션, 생리와 배변 기록, 일기, 임신·수유·치료 확인 여부\n왜: 기록 백업, 기기 사이에 이어 쓰기\n언제까지: 계정을 삭제할 때까지'}</T></Check>
    <T v="sub">백업은 암호화해서 해외에 있는 서버에 보관해요. 사진과 코치 대화는 백업하지 않아요. 광고와 AI에는 보내지 않아요.</T>
    <Pressable accessibilityRole="link" onPress={() => Linking.openURL(`${config.site}/privacy`).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}><T v="strong" style={{ textDecorationLine: 'underline' }}>개인정보 처리방침 보기</T></Pressable>
    {!!err && <T v="strong" c={C.fireText} accessibilityLiveRegion="polite">{err}</T>}
    <Btn title={busy ? `${name} 창을 여는 중이에요` : `동의하고 ${name}로 계속하기`} busy={busy} off={!a || !b} onPress={go} />
  </Sheet>;
}
const Perk = ({ art, title, sub }: { art: ArtName; title: string; sub: string }) => <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72 }}><View style={{ width: 60, alignItems: 'center' }}><Art name={art} size={art === 'team' ? 40 : 56} /></View><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 17 }}>{title}</T><T v="sub">{sub}</T></View></View>;
export function Account() {
  const a = useAccount(); const nav = useNav(); const [way, setWay] = useState<Way | null>(null); const [busy, setBusy] = useState('');
  const run = async (k: string, f: () => Promise<unknown>) => { setBusy(k); try { await f(); } catch (e) { await alert('마치지 못했어요', said(e)); } finally { setBusy(''); } };
  if (!a.email || a.state === 'out') return <Screen title={a.email ? '다시\n로그인해 주세요' : '기록을 잃어버리지\n않게 해 드려요'} footer={<LoginButtons onPick={setWay} />}>
    <T c={C.sub} style={{ marginTop: -8 }}>{a.email ? '로그인이 풀렸어요. 이 기기의 기록은 그대로 있고, 다시 로그인하면 이어서 백업해요.' : '로그인은 필요할 때만 하면 돼요. 하지 않아도 지금처럼 모두 쓸 수 있어요.'}</T>
    <View style={{ gap: 6 }}><Perk art="o_pencil" title="자동으로 백업해요" sub="휴대폰을 잃어버려도 기록이 남아요" /><Perk art="walk" title="새 휴대폰에서 이어 써요" sub="로그인하면 기록이 그대로 돌아와요" /><Perk art="team" title="휴대폰과 웹을 함께 써요" sub="양쪽에서 적은 기록을 합쳐 드려요" /></View>
    {!a.ways.length && <T v="sub">지금은 로그인을 준비하고 있어요. 조금 뒤 다시 열어 주세요.</T>}<LoginSheet way={way} onClose={() => setWay(null)} />
  </Screen>;
  const bad = a.state === 'error' || a.state === 'off';
  return <Screen title="계정과 백업">
    <DeepCard><T v="sub">로그인한 계정</T><D size={20}>{a.email}</D><T v="strong" c={bad ? C.fireText : C.ink} accessibilityLiveRegion="polite">{a.state === 'busy' ? '기록을 맞추고 있어요' : bad ? (a.note || '백업하지 못했어요') : ago(a.at)}</T>{bad && <T v="sub">기록은 이 기기에 그대로 있어요. 연결되면 다시 백업해요.</T>}<Btn title="지금 백업하기" busy={a.state === 'busy'} onPress={() => void sync()} /></DeepCard>
    <T v="sub">기록을 바꾸면 잠시 뒤 자동으로 백업해요. 사진과 코치 대화는 이 기기에만 남아요.</T>
    <Section title="계정"><View>
      <Row title="로그아웃" sub="이 기기의 기록은 그대로 남아요" onPress={() => void run('out', async () => { if (!(await confirm({ title: '로그아웃할까요?', body: '기록은 이 기기와 백업에 모두 남아요. 커뮤니티 글과 모임방은 다시 로그인하면 보여요. 여럿이 쓰는 기기라면 로그아웃한 뒤 모든 기록 삭제로 이 기기의 기록도 지워 주세요.', ok: '로그아웃' }))) return; if (!(await sync()) && !(await confirm({ title: '아직 백업하지 못했어요', body: '지금 로그아웃하면 최근 기록은 이 기기에만 남아요.', ok: '그래도 로그아웃', danger: true }))) return; await logout(); toast('로그아웃했어요'); nav.goBack(); })} />
      <Row last danger title="계정 삭제" sub="서버의 백업과 함께에 남긴 것을 지워요" onPress={() => void run('del', async () => { if (!(await confirm({ title: '계정을 삭제할까요?', body: '서버에 있는 백업, 커뮤니티 글과 댓글, 공유한 식단, 등록한 바코드, 보낸 의견, 모임방 정보가 바로 지워지고 되돌릴 수 없어요. 다른 기기에서도 로그아웃돼요. 이 기기의 기록은 그대로 남아요. 구독은 스토어에서 따로 해지해야 해요.', ok: '계정 삭제', danger: true }))) return; await clearServer(); await removeAccount(); toast('계정을 삭제했어요'); nav.goBack(); })} />
    </View></Section>{!!busy && <T v="sub">처리하고 있어요</T>}
  </Screen>;
}
