import React, { useEffect, useState } from 'react';
import { GOV } from '../services/barcode';
import { Linking, Platform, Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; import { StatusBar } from 'expo-status-bar';
import { config } from '../config'; import { askConsent, askPersonal, freeOk } from '../lib/ai'; import { ACTIVITY, DIETS, dietsFor, target } from '../lib/nutrition'; import { ymd } from '../lib/date'; 
import { exportData, importData } from '../services/exporter'; import { healthName, syncHealth } from '../services/healthSync'; import { askNotify } from '../services/notify'; import { getPlans, restore, type Plan } from '../services/purchases'; import { SAMPLE } from '../lib/sync'; import { endDemo } from '../services/demo'; import { clearServer } from '../services/clear'; import { removeAccount, signedIn, sync as syncAccount, useAccount } from '../services/account'; import { ago } from './Account'; import { community, online, useFeed } from '../services/community'; import { unread, useVoice } from '../services/voice'; import { clearFoods } from '../services/foods'; import { removePhoto } from '../services/photos';
import { adsOn } from '../services/reward'; import { coinsOf, goalOn, hasPlus, uid, useStore, weightOn } from '../store'; import { rateOn } from '../lib/adapt'; import { useLayout } from './today/layout'; import { useNav } from '../nav'; import { bodyError, CareRow, GoalFields, goalError, Pick, toProfile, type Draft } from './Onboarding'; import { HARD } from './onboarding/draft';
import { alert, Block, Btn, Chip, Chips, confirm, Count, D, DeepCard, Field, IconBtn, Row, Screen, Section, Seg, Sheet, T, tap, TimePick, toast, Toggle } from '../ui/kit'; import { Coin, Dressed } from '../ui/RoomView'; import { Icon } from '../ui/Icon'; import { Art, useTween } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { C, TONE } from '../ui/theme';
const open = (p: string) => (config.site ? Linking.openURL(`${config.site}/${p}`).catch(() => toast('페이지를 열지 못했어요')) : alert('아직 준비 중이에요', '서버를 연결하면 이 페이지가 열려요.'));
const n1 = (x: number) => x.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
/** 시작에서 목표까지 얼마나 왔는지 보여주는 길. 되돌아가도 나무라지 않고 시작점에 둔다 */
function Road({ from, now, to }: { from: number; now: number; to: number }) {
  const k = from === to ? 0 : Math.min(1, Math.max(0, (from - now) / (from - to))); const v = useTween(k, 900, 0); const t = TONE.water;
  return <View accessible accessibilityRole="image" accessibilityLabel={`시작 ${n1(from)}kg, 지금 ${n1(now)}kg, 목표 ${n1(to)}kg`} style={{ gap: 8 }}>
    <View style={{ height: 40, justifyContent: 'center' }}><View style={{ height: 20, borderRadius: 10, backgroundColor: C.white }} /><View style={{ position: 'absolute', left: 0, right: 40, height: 40 }}><View style={{ position: 'absolute', left: 0, top: 10, height: 20, borderRadius: 10, backgroundColor: t.mark, width: `${v * 100}%`, paddingRight: 20, boxSizing: 'content-box' }} /><View style={{ position: 'absolute', left: `${v * 100}%`, width: 40, height: 40, borderRadius: 20, backgroundColor: t.mark, borderWidth: 6, borderColor: C.white }} /></View></View>
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="sub">{`시작 ${n1(from)}kg`}</T><T v="sub" c={C.ink} style={{ fontWeight: '700' }}>{`목표 ${n1(to)}kg`}</T></View>
  </View>;
}
/** 자주 여는 설정. 왼쪽에 3D 그림이 붙는 큰 줄 */
const Main = ({ art, title, sub, onPress }: { art: ArtName; title: string; sub: string; onPress: () => void }) => <Pressable accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 84, opacity: pressed ? 0.55 : 1 })}><Art name={art} size={56} /><View style={{ flex: 1, gap: 2 }}><T v="strong" style={{ fontSize: 18, lineHeight: 25 }}>{title}</T><T v="sub" numberOfLines={1}>{sub}</T></View><Icon name="next" size={20} color={C.faint} /></Pressable>;
const ON_YELLOW = '#5A4100';
/** 코인과 그 코인으로 꾸미는 곳. 흰 네모를 눌러 들어간다 */
function Den() {
  const nav = useNav(); const n = useStore(coinsOf); const slim = useWindowDimensions().width < 360;
  const room = useStore(s => s.room); const z = slim ? 50 : 58; const go = (pic: React.ReactNode, name: string, to: 'MyRoom' | 'Shop' | 'Badges') => <Pressable key={to} accessibilityRole="button" onPress={() => { tap(); nav.navigate(to); }} style={({ pressed }) => ({ flex: 1, minHeight: 116, borderRadius: 26, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ scale: pressed ? 0.96 : 1 }] })}><View aria-hidden pointerEvents="none" style={{ height: z, alignItems: 'center', justifyContent: 'center' }}>{pic}</View><T v="strong">{name}</T></Pressable>;
  return <View style={{ backgroundColor: C.yellow, borderTopLeftRadius: 28, borderTopRightRadius: 28, marginTop: -28 }}><View style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 28, paddingBottom: 60, gap: 16 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}><T v="strong" c={C.ink}>모은 코인</T><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Coin size={38} /><Count to={n} size={44} c={C.ink} /></View></View>
    <View style={{ flexDirection: 'row', gap: 10 }}>{go(<Dressed room={room} size={z + 6} />, '하루네 집', 'MyRoom')}{go(<Coin size={z - 10} />, '상점', 'Shop')}{go(<Art name="o_trophy" size={z} />, '배지', 'Badges')}</View>
    <T v="sub" c={ON_YELLOW}>코인은 기록하고 움직이면 모여요. 돈으로 사고팔 수 없어요.</T>
  </View></View>;
}
/** 별명 바꾸기. 서버가 쓸 수 없는 별명을 알려 주면 그 말을 그대로 보여준다 */
function NickSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const st = useStore(); const [v, setV] = useState(st.nick); const [busy, setBusy] = useState(false); const [err, setErr] = useState(''); const nick = v.trim();
  useEffect(() => { if (open) { setV(st.nick); setErr(''); } }, [open]);
  const save = async () => { setBusy(true); setErr(''); try { await community.join(nick); toast('별명을 바꿨어요'); onClose(); } catch (e) { setErr(e instanceof Error ? e.message : '바꾸지 못했어요. 잠시 뒤 다시 해주세요.'); } finally { setBusy(false); } };
  return <Sheet open={open} onClose={onClose} title={'함께에서\n뭐라고 부를까요?'}><Field label="별명" value={v} maxLength={10} onChangeText={x => { setV(x); setErr(''); }} />{!!err && <T v="strong" c={C.fireText} accessibilityLiveRegion="polite">{err}</T>}<T v="sub">이미 쓴 글과 댓글의 별명도 함께 바뀌어요. 이름이나 연락처는 적지 마세요.</T><Btn title="바꾸기" busy={busy} off={nick.length < 2 || nick === st.nick} onPress={save} /></Sheet>;
}
/** 차단은 기기에 번호로만 저장한다. 별명은 저장하지 않으므로 차단한 순서로 보여준다 */
function BlockSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const st = useStore(); const free = (b: string[]) => { st.set({ blocked: b }); useFeed.setState({ at: 0 }); toast('차단을 풀었어요'); if (!b.length) onClose(); };
  return <Sheet open={open} onClose={onClose} title="차단한 사람"><T v="sub" style={{ marginTop: -8 }}>별명은 저장하지 않아서 차단한 순서로 보여드려요. 차단을 풀면 그 사람의 글이 다시 보여요.</T><View>{st.blocked.map((b, x) => <Row key={b} last={x === st.blocked.length - 1} title={`${x + 1}번째로 차단한 사람`} right={<Btn title="풀기" kind="soft" onPress={() => free(st.blocked.filter(y => y !== b))} style={{ minHeight: 44 }} />} />)}</View>{st.blocked.length > 1 && <Btn title="모두 풀기" kind="soft" onPress={() => free([])} />}</Sheet>;
}
/** 서버에 남긴 것부터 지운다. 지울 것이 남아 있는데 닿지 못하면 오류를 던져 기기 기록도 그대로 둔다. 로그인했다면 계정과 백업도 지운다 */
async function wipe() {
  await clearServer(); if (signedIn()) await removeAccount();
  const st = useStore.getState(); Object.values(st.meals).forEach(d => Object.values(d).forEach(m => removePhoto(m?.photo))); useLayout.getState().save(null, []); clearFoods(); st.reset();
}
export function Me() {
  const st = useStore(); const nav = useNav(); const p = st.profile!; const g = goalOn(st, ymd()); const [sync, setSync] = useState(false); const acct = useAccount(); const i = useSafeAreaInsets(); const win = useWindowDimensions(); const [sheet, setSheet] = useState<'' | 'nick' | 'block'>(''); const news = unread(useVoice(s => s.mine), st.voice.seen); const kg = weightOn(st, ymd()); const left = Math.round((p.goal === 'gain' ? p.goalWeight - kg : kg - p.goalWeight) * 10) / 10;
  const bring = async () => {
    if (!(await confirm({ title: '기록을 가져올까요?', body: '지금 기록이 파일의 기록으로 바뀌어요. 남겨 두고 싶다면 먼저 내보내기를 해주세요. 사진은 파일에 들어 있지 않아요.' + (acct.email ? ' 로그인한 계정의 백업도 함께 바뀌어요.' : ''), ok: '파일 고르기' }))) return;
    try { const r = await importData(); if (r === 'ok') { toast('기록을 가져왔어요'); void syncAccount('give'); } else if (r === 'bad') await alert('가져올 수 없는 파일이에요', '하루끼니에서 내보낸 파일인지 확인해주세요. 지금 기록은 그대로예요.'); } catch { toast('파일을 열지 못했어요'); }
  };
  const health = async () => { setSync(true); try { toast(await syncHealth() ? '최근 30일 기록을 가져왔어요' : `${healthName}을 사용할 수 없어요`); } catch { toast('가져오지 못했어요. 권한을 확인해주세요.'); } finally { setSync(false); } };
  return (
    <Screen hero={<>
      <Block tone="water" style={{ paddingTop: i.top + 22, paddingBottom: 60, gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 6 }}><D size={p.name.length > 6 ? 22 : 30} accessibilityRole="header">{p.name ? `${p.name}님` : '내 정보'}</D><T v="sub">{p.goal === 'keep' ? '지금 몸무게를 유지해요' : left > 0 ? `목표까지 ${n1(left)}kg 남았어요` : '목표 몸무게에 왔어요'}</T><Count to={kg} digits={kg % 1 ? 1 : 0} unit="kg" size={win.width < 360 ? 46 : 64} style={{ marginTop: 4 }} /></View><Art name={left <= 0 && p.goal !== 'keep' ? 'cheer' : p.goal} size={win.width < 360 ? 116 : 148} bob /></View>
        {p.goal !== 'keep' && <Road from={p.startWeight} now={kg} to={p.goalWeight} />}
        <Btn title="몸무게 적기" kind="tone" icon="scale" onPress={() => nav.navigate('Weight', { date: ymd() })} />
      </Block>
      {st.rewardsOn && <Den />}
      <Block tone="plain" round style={{ paddingTop: 24, paddingBottom: 0, gap: 6 }}>
        <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Plus'); }} style={({ pressed }) => ({ backgroundColor: C.fire, borderRadius: 28, minHeight: 128, paddingLeft: 22, paddingVertical: 18, flexDirection: 'row', alignItems: 'center', overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}><View style={{ flex: 1, gap: 6 }}><T v="strong" c={TONE.eat.sub}>하루끼니 Plus</T><D size={23} c={C.ink}>{st.plus ? '이용 중이에요' : '내 기록에\n딱 맞춰 드려요'}</D><T v="sub" c={TONE.eat.sub}>맞춤 목표, 식단표, 월간 리포트</T></View><Art name="cheer" size={136} style={{ marginBottom: -34, marginRight: 6 }} /></Pressable>
        <View style={{ marginTop: 10 }}><Main art="o_chat" title="의견함" sub={news ? `운영자 답장 ${news}개가 왔어요` : '불편한 점을 운영자에게 바로 말해요'} onPress={() => nav.navigate('Voice')} /><Main art="o_scale" title="신체 정보와 목표" sub={`하루 ${g.kcal.toLocaleString()}kcal, ${DIETS.find(d => d.id === p.diet)!.name}`} onPress={() => nav.navigate('Profile')} /><Main art="o_bell" title="알림" sub={`${st.reminders.filter(r => r.on).length}개 켜짐`} onPress={() => nav.navigate('Reminders')} /><Main art="o_pill" title="영양제" sub={st.supplements.map(s => s.name).join(', ') || '등록한 영양제가 없어요'} onPress={() => nav.navigate('Supplements')} /><Main art="o_moon" title="단식" sub={st.fast ? '지금 단식 중이에요' : '시간과 요일을 정해요'} onPress={() => nav.navigate('Fasting')} /></View>
      </Block></>}>
      {(st.communityOk || st.blocked.length > 0) && <Section top title="함께"><View>{st.communityOk && online() && <Row title="별명" sub={st.nick} last={!st.blocked.length} onPress={() => setSheet('nick')} />}{st.blocked.length > 0 && <Row last title="차단한 사람" sub={`${st.blocked.length}명`} onPress={() => setSheet('block')} />}</View></Section>}
      <Section top={!(st.communityOk || st.blocked.length > 0)} title="연결과 데이터"><View>
        {st.syncMark === SAMPLE && <Row title="샘플 기록 그만 보기" sub="샘플을 지우고 내 기록으로 시작해요" onPress={endDemo} />}
        {(acct.ways.length > 0 || !!acct.email) && <Row title={acct.email ? '계정과 백업' : '로그인하고 백업하기'} sub={!acct.email ? '하지 않아도 모두 쓸 수 있어요' : acct.state === 'out' ? '다시 로그인해 주세요' : acct.state === 'busy' ? '기록을 맞추고 있어요' : acct.state ? '아직 백업하지 못했어요' : ago(acct.at)} onPress={() => nav.navigate('Account')} />}
        {healthName && <Row title={`${healthName} 연결`} sub="걸음 수, 몸무게, 운동을 읽어와요" right={<Btn title={st.healthOn ? '새로고침' : '연결'} kind="soft" busy={sync} onPress={health} style={{ minHeight: 44 }} />} />}
        <Row title="AI 기능 사용" sub="끄면 AI에 아무 정보도 보내지 않아요" right={<Toggle label="AI 기능 사용" on={config.freeAi ? freeOk(st) : st.aiConsent} onPress={async () => { if (config.freeAi ? freeOk(st) : st.aiConsent) st.set({ aiConsent: false, freeAiConsent: false, claudeConsent: false, plusAiConsent: null }); else await askConsent(); }} />} />
        {config.plusAi && st.plus && freeOk(st) && <Row title="내 기록을 보고 답하기" sub="Plus 전용. 체중과 최근 7일 기록 요약을 함께 보내요" right={<Toggle label="내 기록을 보고 답하기" on={st.plusAiConsent === true} onPress={async () => { if (st.plusAiConsent) st.set({ plusAiConsent: false }); else await askPersonal(); }} />} />}
        <Row title="코인과 미션 보기" sub="꺼도 모은 것은 그대로 있어요" right={<Toggle label="코인과 미션 보기" on={st.rewardsOn} onPress={() => st.set({ rewardsOn: !st.rewardsOn })} />} />
        <Row title="기록 내보내기" sub="전체 기록을 파일로 저장해요" onPress={() => exportData().catch(() => toast('파일을 만들지 못했어요'))} />
        <Row title="기록 가져오기" sub="내보낸 파일의 기록으로 바꿔요" onPress={bring} />
        <Row last danger title="모든 기록 삭제" sub="기기의 기록과 함께에 남긴 것을 모두 지워요" onPress={async () => { if (await confirm({ title: '모든 기록을 삭제할까요?', body: '식단, 운동, 몸무게, 일기, 사진, 코인과 하루네 집이 모두 사라지고 되돌릴 수 없어요.' + (acct.email ? ' 로그인한 계정과 백업도 삭제하고 다른 기기에서도 로그아웃돼요.' : '') + ' 공유한 식단, 커뮤니티 글과 댓글, 등록한 바코드 정보, 보낸 의견도 함께 지워지고 들어간 모임방에서도 나가요. 구독은 스토어에서 따로 해지해야 해요.', ok: '모두 삭제', danger: true })) { try { await wipe(); } catch (e) { await alert('아직 지우지 않았어요', `${e instanceof Error ? e.message : '잠시 후 다시 해주세요.'} 이 휴대폰의 기록은 그대로 있어요.`); } } }} /></View></Section>
      <Section title="도움말"><View><Row title="고객 지원" onPress={() => open('support')} /><Row title="개인정보 처리방침" onPress={() => open('privacy')} /><Row last title="이용약관" onPress={() => open('terms')} /></View><T v="tiny">하루끼니는 일반적인 건강 정보를 제공하며 의료 서비스가 아니에요. 열량 계산은 Mifflin-St Jeor 공식, 운동 소모량은 Compendium of Physical Activities의 MET 값, 정상 체중 범위는 대한비만학회 기준(BMI 18.5~22.9)을 참고했어요. 하루끼니는 개인이 만든 앱이고 정부 기관을 대표하거나 정부 기관과 제휴하지 않아요.</T>{([['음식 영양 정보 출처: 식품의약품안전처, 공공데이터포털(data.go.kr)', GOV]] as const).map(([t, u]) => <Pressable key={u} accessibilityRole="link" onPress={() => Linking.openURL(u).catch(() => {})} style={{ minHeight: 44, justifyContent: 'center' }}><T v="tiny" style={{ textDecorationLine: 'underline' }}>{t}</T></Pressable>)}</Section>
      <NickSheet open={sheet === 'nick'} onClose={() => setSheet('')} /><BlockSheet open={sheet === 'block'} onClose={() => setSheet('')} />
    </Screen>
  );
}
export function ProfileEdit() {
  const st = useStore(); const nav = useNav(); const p = st.profile!; const kg = weightOn(st, ymd());
  const [d, setD] = useState<Draft>({ hard: p.hard, name: p.name, sex: p.sex, age: String(p.age), height: String(p.height), weight: String(kg), goalWeight: p.goal === 'keep' ? '' : String(p.goalWeight), goal: p.goal, activity: p.activity, diet: p.diet, care: p.care }); const up = (x: Partial<Draft>) => setD(y => ({ ...y, ...x })); const err = bodyError(d) || (d.goal !== 'keep' && !d.goalWeight ? '목표 몸무게를 입력해주세요.' : goalError(d));
  const live = err ? null : target(toProfile(d), toProfile(d).startWeight, hasPlus(useStore.getState()) ? rateOn(useStore.getState().tunes, toProfile(d), toProfile(d).startWeight, ymd()) : 1).kcal;
  return (
    <Screen title={'신체 정보와\n목표를 고쳐요'} footer={<>{err ? <T v="strong" c={C.fireText}>{err}</T> : <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T v="strong" c={C.sub}>하루 목표</T><Count to={live!} size={32} unit="kcal" /></View>}<Btn title="저장" off={!!err} onPress={() => { const n = toProfile(d); st.set({ profile: { ...p, ...n, hard: d.hard, startWeight: p.startWeight } }); if (n.startWeight !== kg) st.setWeight(ymd(), n.startWeight); toast('목표를 다시 계산했어요'); nav.goBack(); }} /></>}>
      <Field label="이름 또는 별명" value={d.name} maxLength={12} onChangeText={name => up({ name })} /><Seg items={[{ id: 'female', name: '여성' }, { id: 'male', name: '남성' }]} value={d.sex} onChange={sex => up({ sex })} />
      <View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} label="나이" keyboardType="number-pad" value={d.age} onChangeText={age => up({ age })} /><Field style={{ flex: 1 }} label="키(cm)" keyboardType="decimal-pad" value={d.height} onChangeText={height => up({ height })} /><Field style={{ flex: 1 }} label="몸무게(kg)" keyboardType="decimal-pad" value={d.weight} onChangeText={weight => up({ weight })} /></View>
      <CareRow d={d} up={up} /><Section title="목표"><GoalFields d={d} up={up} /></Section>
      <Section title="활동량"><View style={{ gap: 10 }}>{ACTIVITY.map(a => <Pick key={a.id} {...a} on={d.activity === a.id} onPress={() => up({ activity: a.id })} />)}</View></Section><Section title="가장 어려운 점"><Chips wrap>{HARD.map(x => <Chip key={x.id} label={x.name} on={d.hard === x.id} onPress={() => up({ hard: d.hard === x.id ? undefined : x.id })} />)}</Chips><T v="sub">고르면 오늘 화면의 말과 코치 질문을 맞춰 드려요.</T></Section><Section title="식단 방식"><View style={{ gap: 10 }}>{dietsFor(d.care).map(x => <Pick key={x.id} name={x.name} hint={x.hint} on={d.diet === x.id} onPress={() => up({ diet: x.id })} />)}</View></Section>
    </Screen>
  );
}
/** 24시간 숫자를 오전/오후로 읽기 쉽게 */
const clock = (h: number, m: number) => [h < 12 ? '오전' : '오후', `${h % 12 || 12}:${String(m).padStart(2, '0')}`];
/** 지금부터 가장 먼저 울릴 알림 */
const upcoming = (a: { hour: number; minute: number; on: boolean; label: string }[]) => { const d = new Date(); const now = d.getHours() * 60 + d.getMinutes(); const wait = (r: { hour: number; minute: number }) => (r.hour * 60 + r.minute - now + 1440) % 1440 || 1440; return a.filter(r => r.on).sort((x, y) => wait(x) - wait(y))[0]; };
export function Reminders() {
  const st = useStore(); const i = useSafeAreaInsets(); const win = useWindowDimensions(); const [edit, setEdit] = useState(''); const [name, setName] = useState(''); const up = (id: string, x: object) => st.set({ reminders: st.reminders.map(r => (r.id === id ? { ...r, ...x } : r)) }); const nx = upcoming(st.reminders);
  const ask = async () => { if (await askNotify()) return true; await alert('알림이 꺼져 있어요', '휴대폰 설정에서 하루끼니 알림을 켜주세요.'); return false; };
  return (
    <Screen title="알림" big={false} tone="night" hero={<><StatusBar style="light" />
      <Block tone="night" style={{ paddingTop: 0, paddingBottom: 54, flexDirection: 'row', alignItems: 'center', gap: 8 }}><View style={{ flex: 1, gap: 6 }}>{nx ? <><T v="sub">다음 알림</T><D size={win.width < 360 ? 38 : 52} numberOfLines={1} adjustsFontSizeToFit><D size={24}>{`${clock(nx.hour, nx.minute)[0]} `}</D>{clock(nx.hour, nx.minute)[1]}</D><T v="strong">{nx.label}</T></> : <><D size={win.width < 360 ? 24 : 30} accessibilityRole="header">{'언제\n알려드릴까요?'}</D><T v="sub">켜두면 매일 그 시간에 알려드려요.</T></>}</View><Art name="alarm" size={win.width < 360 ? 112 : 140} bob /></Block>
      <View style={{ marginBottom: -(i.bottom + 64) }}><Block tone="plain" round style={{ minHeight: win.height - i.top - 150, paddingTop: 18, paddingBottom: i.bottom + 112, gap: 0 }}>
        {st.reminders.map((r, x) => { const [ap, hm] = clock(r.hour, r.minute); const open = edit === r.id; return <View key={r.id} style={{ borderTopWidth: x ? 1 : 0, borderTopColor: C.line, paddingVertical: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Pressable accessibilityRole="button" accessibilityLabel={`${r.label}, 매일 ${ap} ${hm}, 시간 바꾸기`} aria-expanded={open} onPress={() => { tap(); setEdit(open ? '' : r.id); }} style={({ pressed }) => ({ flex: 1, minHeight: 88, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><D size={40} c={r.on ? C.ink : C.faint}><D size={20} c={r.on ? C.ink : C.faint}>{`${ap} `}</D>{hm}</D><T v="strong" c={r.on ? C.ink : C.sub}>{r.label}</T></Pressable><Toggle label={`${r.label} 알림`} on={r.on} onPress={async () => { if (r.on || await ask()) up(r.id, { on: !r.on }); }} /></View>
          {open && <View style={{ gap: 16, paddingTop: 10, paddingBottom: 16 }}><TimePick hour={r.hour} minute={r.minute} onChange={(hour, minute) => up(r.id, { hour, minute })} /><View style={{ flexDirection: 'row', gap: 8 }}><Btn title="이 알림 지우기" kind="danger" onPress={() => st.set({ reminders: st.reminders.filter(x => x.id !== r.id) })} style={{ flex: 1, minHeight: 50, paddingHorizontal: 8 }} /><Btn title="다 됐어요" kind="soft" onPress={() => setEdit('')} style={{ flex: 1, minHeight: 50, paddingHorizontal: 8 }} /></View></View>}
        </View>; })}
        <View style={{ marginTop: 20 }}><Section title="새 알림"><View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} placeholder="예) 영양제 먹기" maxLength={20} value={name} onChangeText={setName} /><Btn title="추가" off={!name.trim() || st.reminders.length >= 20} onPress={async () => { const id = uid(); const on = await ask(); st.set({ reminders: [...st.reminders, { id, label: name.trim(), hour: 9, minute: 0, on }] }); setName(''); setEdit(id); }} /></View>{Platform.OS === 'web' && <T v="sub">웹에서는 알림이 울리지 않아요. 휴대폰 앱에서 작동해요.</T>}</Section></View>
      </Block></View></>}>{null}</Screen>
  );
}
export function Supplements() {
  const st = useStore(); const [n, setN] = useState(''); const add = () => { if (!n.trim()) return; st.set({ supplements: [...st.supplements, { id: uid(), name: n.trim() }] }); setN(''); };
  return <Screen title={'어떤 영양제를\n챙겨 드세요?'}>
    <T c={C.sub} style={{ marginTop: -8 }}>등록하면 오늘 화면에서 바로 체크할 수 있어요.</T>
    <View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} placeholder="예) 비타민 D" maxLength={20} value={n} onChangeText={setN} onSubmitEditing={add} /><Btn title="추가" off={!n.trim()} onPress={add} /></View>
    {st.supplements.length ? <View style={{ gap: 10 }}>{st.supplements.map(x => <View key={x.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, borderRadius: 22, backgroundColor: C.soft, paddingLeft: 16, paddingRight: 10 }}><Art name="o_pill" size={48} /><T v="strong" style={{ flex: 1, fontSize: 17 }}>{x.name}</T><IconBtn name="trash" label={`${x.name} 지우기`} color={C.sub} onPress={() => st.set({ supplements: st.supplements.filter(y => y.id !== x.id) })} /></View>)}</View> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 260, gap: 10 }}><Art name="o_pill" size={150} /><T v="strong" c={C.sub}>아직 등록한 영양제가 없어요</T></View>}
  </Screen>;
}
/** 스토어가 준 가격 글자를 숫자로 읽는다. 읽을 수 없으면 계산한 값을 보여주지 않는다 */
const money = (s: string) => { const m = s.trim().match(/^([^\d]*)(\d[\d.,\s]*\d|\d)([^\d]*)$/); if (!m) return null; const raw = m[2].replace(/\s/g, ''); const cut = raw.match(/[.,](\d{1,2})$/); const digits = cut ? cut[1].length : 0; const v = Number(raw.replace(/\D/g, '')) / 10 ** digits; return v > 0 ? { pre: m[1], post: m[3], v, digits } : null; };
function deal(plans: Plan[]) {
  const y = plans.find(p => p.period === 'year'), m = plans.find(p => p.period === 'month'); const a = y && money(y.price), b = m && money(m.price); if (!a) return null;
  const show = (v: number) => `${a.pre}${v.toLocaleString('ko-KR', { minimumFractionDigits: a.digits, maximumFractionDigits: a.digits })}${a.post}`; const same = b && a.pre === b.pre && a.post === b.post; const off = same ? Math.floor((1 - a.v / (b.v * 12)) * 100) : 0;
  return { month: show(a.v / 12), off: off > 0 ? off : 0 };
}
const PlanCard = ({ p, d, on, onPress }: { p: Plan; d: ReturnType<typeof deal>; on: boolean; onPress: () => void }) => { const year = p.period === 'year';
  return <Pressable accessibilityRole="radio" aria-checked={on} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ borderRadius: 26, paddingHorizontal: 18, paddingVertical: 18, minHeight: 92, flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: on ? C.white : TONE.eat.deep, borderWidth: 3, borderColor: on ? C.ink : TONE.eat.deep, transform: [{ scale: pressed ? 0.985 : 1 }] })}>
    <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', borderWidth: on ? 0 : 2.5, borderColor: TONE.eat.sub, backgroundColor: on ? C.ink : undefined }}>{on && <Icon name="check" size={18} color={C.white} width={3} />}</View>
    <View style={{ flex: 1, gap: 3 }}><View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', columnGap: 8 }}><T v="strong" c={C.ink} style={{ fontSize: 18 }}>{p.title}</T><T c={C.ink} style={{ fontSize: 23, lineHeight: 30, fontWeight: '800', letterSpacing: -0.6 }}>{p.price}</T></View>
      <T v="sub" c={on ? C.sub : TONE.eat.sub}>{year ? `${d ? `한 달에 약 ${d.month}, ` : ''}1년마다 자동 갱신` : '매달 자동 갱신'}</T>{year && !!d?.off && <T v="sub" c={on ? C.fireText : C.ink} style={{ fontWeight: '700' }}>{`매달 낼 때보다 ${d.off}% 저렴해요`}</T>}</View>
  </Pressable>; };
const Perk = ({ art, title, sub, onPress }: { art: ArtName; title: string; sub?: string; onPress?: () => void }) => <Pressable disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} onPress={() => { tap(); onPress?.(); }} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72, opacity: pressed ? 0.6 : 1 })}><Art name={art} size={56} /><View style={{ flex: 1 }}><T v="strong" style={{ fontSize: 17 }}>{title}</T>{!!sub && <T v="sub">{sub}</T>}</View>{onPress && <Icon name="next" size={18} color={C.ink} width={2.4} />}</Pressable>;
export function Plus() {
  const st = useStore(); const i = useSafeAreaInsets(); const win = useWindowDimensions(); const [plans, setPlans] = useState<Plan[] | null>(null); const [sel, setSel] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { getPlans().then(a => { const p = [...a].sort((x, y) => (x.period === y.period ? 0 : x.period === 'year' ? -1 : 1)); setPlans(p); setSel(p[0]?.id ?? ''); }).catch(() => setPlans([])); }, []); const plan = plans?.find(p => p.id === sel); const store = Platform.OS === 'android' ? 'Google' : 'Apple'; const d = deal(plans ?? []);
  /** 기록을 보고 답하는 기능은 유료 AI를 켠 빌드에만 있다 */
  const personal = !config.freeAi || config.plusAi;
  const manage = () => Linking.openURL(Platform.OS === 'android' ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions').catch(() => toast('스토어를 열지 못했어요'));
  const buy = async () => { if (!plan) return; setBusy(true); try { if (await plan.buy()) toast('Plus를 시작했어요'); } catch { await alert('결제를 마치지 못했어요', '요금은 청구되지 않았을 수 있어요. 스토어 구매 내역을 확인한 뒤 다시 시도해주세요.'); } finally { setBusy(false); } };
  const nav = useNav(); const demo = !st.plus && hasPlus(st); const bottom = Math.max(i.bottom, 16); const link = (title: string, onPress: () => void) => <Pressable key={title} accessibilityRole="button" onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ minHeight: 48, justifyContent: 'center', paddingRight: 22, opacity: pressed ? 0.6 : 1 })}><T v="strong" style={{ textDecorationLine: 'underline' }}>{title}</T></Pressable>;
  const sheet = st.plus ? <Btn title="스토어에서 구독 관리" onPress={manage} /> : plan ? <><Btn title={plan.trial ? `${plan.trial} 무료로 써 보기` : `${plan.price}에 ${plan.title} 구독하기`} busy={busy} onPress={buy} /><T v="sub" c={C.ink} style={{ textAlign: 'center' }}>{plan.trial ? `${plan.trial} 뒤부터 ${plan.period === 'year' ? '1년' : '한 달'}에 ${plan.price} 요금이 결제돼요. 끝나기 24시간 전까지 해지하면 요금이 없어요` : '언제든 해지할 수 있어요'}</T></> : null;
  return (
    <Screen title="하루끼니 Plus" big={false} tone="eat" footer={sheet && <View style={{ marginHorizontal: -20, marginTop: -38, marginBottom: -bottom, paddingBottom: bottom, paddingTop: 20, paddingHorizontal: 20, gap: 10, backgroundColor: C.white, borderTopLeftRadius: 30, borderTopRightRadius: 30 }}>{sheet}</View>}>
      <View style={{ gap: 10 }}><Art name={st.plus ? 'cheer' : 'team'} size={Math.min(190, win.width * 0.44)} bob style={{ alignSelf: 'center' }} /><D size={win.width < 360 ? 32 : 38} accessibilityRole="header">{st.plus ? 'Plus를\n이용하고 있어요' : '기록이 쌓일수록\n나에게 맞춰져요'}</D><T style={{ fontSize: 17 }}>{demo ? '샘플 기록을 보는 동안에는 아래 기능을 모두 열어 볼 수 있어요.' : st.plus ? '아래에서 눌러 바로 쓸 수 있어요.' : '적어 둔 기록을 보고 목표와 식단을 나에게 맞게 바꿔요.'}</T></View>
      <DeepCard style={{ borderRadius: 28, gap: 6 }}>
        <Perk art="o_scale" title="내 몸에 맞는 목표" sub="먹은 양과 몸무게 흐름으로 매주 다시 계산해요" onPress={() => nav.navigate('Tune')} />
        <Perk art="o_calendar" title="일주일 식단표와 장보기" sub="목표와 입맛에 맞게 짜고 재료까지 모아요" onPress={() => nav.navigate('Plan')} />
        <Perk art="o_chart" title="월간 리포트" sub="달라진 점과 되풀이되는 모습을 찾아요" onPress={() => nav.navigate('Report', { tab: 'month' })} />
        {personal && <><Perk art="o_note" title="내 기록을 보고 답하는 코치" sub="동의하면 최근 7일 기록에 맞춰 답해요" /><Perk art="o_star" title="매주 AI 분석" sub="지난주의 잘한 점과 바꿔볼 점을 정리해요" /></>}
        <Perk art="o_chat" title={`AI 하루 ${config.plusLimit}번`} sub={`사진과 글 기록, 코치. 무료는 하루 ${config.free}번이에요`} />
        <Perk art="o_gift" title={adsOn() ? '광고 없이, 전용 꾸미기까지' : '전용 벽지와 바닥'} sub="하루네 집 꾸미기 4가지를 코인 없이 받아요" onPress={st.rewardsOn ? () => nav.navigate('Shop') : undefined} />
      </DeepCard>
      {!st.plus && (plans === null ? <DeepCard><T v="strong">요금을 불러오고 있어요…</T></DeepCard> : plans.length ? <View accessibilityRole="radiogroup" accessibilityLabel="구독 기간" style={{ gap: 10 }}>{plans.map(p => <PlanCard key={p.id} p={p} d={d} on={sel === p.id} onPress={() => setSel(p.id)} />)}</View> : <DeepCard><T v="strong">{Platform.OS === 'web' ? '구독은 휴대폰 앱에서 할 수 있게 준비하고 있어요.' : '아직 구독을 준비하고 있어요.'}</T><T>{Platform.OS === 'web' ? `웹에서는 AI를 무료로 하루 ${config.free}번 쓸 수 있어요.` : `지금은 AI를 무료로 하루 ${config.free}번 쓸 수 있어요.`}</T></DeepCard>)}
      <View accessible accessibilityLabel={`하루 AI 횟수, 무료 ${config.free}번, Plus ${config.plusLimit}번`} style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10, marginTop: 12 }}>{([['무료', config.free], ['Plus', config.plusLimit]] as const).map(([a, n], x) => <View key={a} style={{ flex: x ? 1.5 : 1, height: x ? 164 : 112, borderRadius: 28, padding: 18, justifyContent: 'space-between', backgroundColor: x ? C.ink : TONE.eat.deep }}><T v="strong" c={x ? C.white : C.ink}>{a}</T><D size={x ? 64 : 36} c={x ? C.yellow : C.ink}>{n}<D size={x ? 24 : 18} c={x ? C.yellow : C.ink}>번</D></D></View>)}</View>
      <T v="sub">하루에 쓸 수 있는 AI 횟수예요.{adsOn() ? ` 무료는 광고를 보고 하루 ${config.adMax}번까지 더 받을 수 있어요.` : ''}</T>
      <View style={{ gap: 6, marginTop: 4 }}><D size={24} accessibilityRole="header">무료로 계속 쓰는 것</D><T>식단, 운동, 몸무게, 단식 기록과 음식 검색, 바코드, 맞춤 메뉴, 주간 리포트, 내 습관, 백업, 모임방과 커뮤니티는 구독하지 않아도 그대로 쓸 수 있어요.</T></View>
      <View style={{ gap: 10, marginTop: 8 }}>{(Platform.OS === 'web' ? [] : [`구독은 ${store} 계정으로 청구되고, 현재 기간이 끝나기 24시간 전까지 해지하지 않으면 자동으로 갱신돼요.`, '스토어 계정 설정에서 언제든 해지할 수 있어요.', '미성년자는 법정대리인의 동의가 필요해요.']).map(x => <View key={x} style={{ flexDirection: 'row', gap: 10 }}><View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: TONE.eat.sub, marginTop: 8 }} /><T v="sub" style={{ flex: 1 }}>{x}</T></View>)}</View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: sheet ? 34 : 0 }}>{link('구매 복원', async () => { try { toast(await restore() ? '구독을 복원했어요' : '복원할 구독이 없어요'); } catch { toast('복원하지 못했어요'); } })}{link('이용약관', () => open('terms'))}{link('개인정보', () => open('privacy'))}</View>
    </Screen>
  );
}
