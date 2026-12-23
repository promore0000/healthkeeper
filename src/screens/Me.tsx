import React, { useEffect, useState } from 'react';
import { Linking, Platform, View , Pressable } from 'react-native';
import { config } from '../config'; import { askConsent, askPersonal } from '../lib/ai'; import { ACTIVITY, DIETS } from '../lib/nutrition'; import { ymd } from '../lib/date';
import { exportData } from '../services/exporter'; import { healthName, syncHealth } from '../services/healthSync'; import { askNotify } from '../services/notify'; import { getPlans, restore, type Plan } from '../services/purchases'; import { shared } from '../services/shared'; import { removePhoto } from '../services/photos';
import { goalOn, uid, useStore, weightOn } from '../store'; import { useNav } from '../nav'; import { bodyError, CareRow, GoalFields, goalError, Pick, toProfile, type Draft } from './Onboarding';
import { alert, Btn, Card, confirm, Empty, Field, IconBtn, Row, Screen, Section, Seg, T, TimePick, toast, Toggle } from '../ui/kit'; import { Icon } from '../ui/Icon'; import { C } from '../ui/theme';
const open = (p: string) => (config.api ? Linking.openURL(`${config.api}/${p}`).catch(() => toast('페이지를 열지 못했어요')) : alert('아직 준비 중이에요', '서버를 연결하면 이 페이지가 열려요.'));
export function Me() {
  const st = useStore(); const nav = useNav(); const p = st.profile!; const g = goalOn(st, ymd()); const [sync, setSync] = useState(false);
  const health = async () => { setSync(true); try { toast(await syncHealth() ? '최근 30일 기록을 가져왔어요' : `${healthName}을 사용할 수 없어요`); } catch { toast('가져오지 못했어요. 권한을 확인해 주세요.'); } finally { setSync(false); } };
  return (
    <Screen><View><T v="h1">{p.name || '내 정보'}</T><T c={C.sub}>{weightOn(st, ymd())}kg{p.goal !== 'keep' ? `, 목표 ${p.goalWeight}kg` : ', 지금 몸무게 유지'}</T></View>
      <Pressable accessibilityRole="button" onPress={() => nav.navigate('Plus')} style={({ pressed }) => ({ backgroundColor: C.iron, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.8 : 1 })}><View style={{ flex: 1 }}><T v="strong" c={C.white}>헬스키퍼 Plus</T><T v="sub" c={C.off}>{st.plus ? '이용 중이에요. 눌러서 구독을 관리하세요' : `AI를 하루 ${config.plusLimit}번까지 쓸 수 있어요`}</T></View><Icon name="next" size={18} color={C.white} /></Pressable>
      <Section title="목표"><Card style={{ gap: 0 }}><Row title="신체 정보와 목표" sub={`하루 ${g.kcal.toLocaleString()}kcal, ${DIETS.find(d => d.id === p.diet)!.name}`} onPress={() => nav.navigate('Profile')} /><Row title="알림" sub={`${st.reminders.filter(r => r.on).length}개 켜짐`} onPress={() => nav.navigate('Reminders')} /><Row title="영양제" sub={st.supplements.map(s => s.name).join(', ') || '등록한 영양제가 없어요'} onPress={() => nav.navigate('Supplements')} /><Row last title="단식" onPress={() => nav.navigate('Fasting')} /></Card></Section>
      <Section title="연결과 데이터"><Card style={{ gap: 0 }}>
        {healthName && <Row title={`${healthName} 연결`} sub="걸음 수, 몸무게, 운동을 읽어와요" right={<Btn title={st.healthOn ? '새로고침' : '연결'} kind="soft" busy={sync} onPress={health} style={{ minHeight: 42 }} />} />}
        <Row title="AI 기능 사용" sub="끄면 AI에 아무 정보도 보내지 않아요" right={<Toggle label="AI 기능 사용" on={config.freeAi ? st.freeAiConsent : st.aiConsent} onPress={async () => { if (config.freeAi ? st.freeAiConsent : st.aiConsent) st.set({ aiConsent: false, freeAiConsent: false, plusAiConsent: null }); else await askConsent(); }} />} />
        {config.plusAi && st.plus && st.freeAiConsent && <Row title="내 기록을 보고 답하기" sub="Plus 전용. 체중과 최근 7일 기록 요약을 함께 보내요" right={<Toggle label="내 기록을 보고 답하기" on={st.plusAiConsent === true} onPress={async () => { if (st.plusAiConsent) st.set({ plusAiConsent: false }); else await askPersonal(); }} />} />}
        {Platform.OS !== 'web' && <Row title="기록 내보내기" sub="전체 기록을 파일로 저장해요" onPress={() => exportData().catch(() => toast('파일을 만들지 못했어요'))} />}
        {st.blocked.length > 0 && <Row title="차단한 사람" sub={`${st.blocked.length}명`} right={<Btn title="모두 해제" kind="soft" onPress={() => { st.set({ blocked: [] }); toast('차단을 풀었어요'); }} style={{ minHeight: 42 }} />} />}
        <Row last danger title="모든 기록 삭제" sub="기기의 기록과 공유한 식단을 모두 지워요" onPress={async () => { if (await confirm({ title: '모든 기록을 삭제할까요?', body: '식단, 운동, 몸무게, 일기, 사진과 내가 공유한 식단이 모두 사라지고 되돌릴 수 없어요. 구독은 스토어에서 따로 해지해야 해요.', ok: '모두 삭제', danger: true })) { if (st.shareOk) try { await shared.removeAll(); } catch { await alert('아직 지우지 않았어요', '공유한 식단을 지우려면 인터넷 연결이 필요해요. 연결한 뒤 다시 해주세요.'); return; } Object.values(st.meals).forEach(d => Object.values(d).forEach(m => removePhoto(m?.photo))); st.reset(); } }} /></Card></Section>
      <Section title="도움말"><Card style={{ gap: 0 }}><Row title="고객 지원" onPress={() => open('support')} /><Row title="개인정보 처리방침" onPress={() => open('privacy')} /><Row last title="이용약관" onPress={() => open('terms')} /></Card><T v="tiny">헬스키퍼는 일반적인 건강 정보를 제공하며 의료 서비스가 아니에요. 열량 계산은 Mifflin-St Jeor 공식, 운동 소모량은 Compendium of Physical Activities의 MET 값, 정상 체중 범위는 대한비만학회 기준(BMI 18.5~22.9)을 참고했어요.</T></Section>
    </Screen>
  );
}
export function ProfileEdit() {
  const st = useStore(); const nav = useNav(); const p = st.profile!; const kg = weightOn(st, ymd());
  const [d, setD] = useState<Draft>({ name: p.name, sex: p.sex, age: String(p.age), height: String(p.height), weight: String(kg), goalWeight: p.goal === 'keep' ? '' : String(p.goalWeight), goal: p.goal, activity: p.activity, diet: p.diet, care: p.care }); const up = (x: Partial<Draft>) => setD(y => ({ ...y, ...x })); const err = bodyError(d) || (d.goal !== 'keep' && !d.goalWeight ? '목표 몸무게를 입력해 주세요.' : goalError(d));
  return (
    <Screen title="신체 정보와 목표" footer={<>{!!err && <T v="sub" c={C.fireText}>{err}</T>}<Btn title="저장" off={!!err} onPress={() => { const n = toProfile(d); st.set({ profile: { ...n, startWeight: p.startWeight } }); if (n.startWeight !== kg) st.setWeight(ymd(), n.startWeight); toast('목표를 다시 계산했어요'); nav.goBack(); }} /></>}>
      <Field label="이름 또는 별명" value={d.name} maxLength={12} onChangeText={name => up({ name })} /><Seg items={[{ id: 'female', name: '여성' }, { id: 'male', name: '남성' }]} value={d.sex} onChange={sex => up({ sex })} /><View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} label="나이" keyboardType="number-pad" value={d.age} onChangeText={age => up({ age })} /><Field style={{ flex: 1 }} label="키(cm)" keyboardType="decimal-pad" value={d.height} onChangeText={height => up({ height })} /><Field style={{ flex: 1 }} label="몸무게(kg)" keyboardType="decimal-pad" value={d.weight} onChangeText={weight => up({ weight })} /></View>
      <CareRow d={d} up={up} /><Section title="목표"><GoalFields d={d} up={up} /></Section>
      <Section title="활동량">{ACTIVITY.map(a => <Pick key={a.id} {...a} on={d.activity === a.id} onPress={() => up({ activity: a.id })} />)}</Section><Section title="식단 방식">{DIETS.map(x => <Pick key={x.id} name={x.name} hint={x.hint} on={d.diet === x.id} onPress={() => up({ diet: x.id })} />)}</Section>
    </Screen>
  );
}
export function Reminders() {
  const st = useStore(); const [edit, setEdit] = useState(''); const [name, setName] = useState(''); const up = (id: string, x: object) => st.set({ reminders: st.reminders.map(r => (r.id === id ? { ...r, ...x } : r)) });
  const ask = async () => { if (await askNotify()) return true; await alert('알림이 꺼져 있어요', '휴대폰 설정에서 헬스키퍼 알림을 켜주세요.'); return false; };
  return (
    <Screen title="알림">
      <T c={C.sub}>매일 정해진 시간에 알려드려요. 시간을 누르면 바꿀 수 있어요.</T>
      {st.reminders.map(r => <Card key={r.id}><Row last title={r.label} sub={`매일 ${String(r.hour).padStart(2, '0')}:${String(r.minute).padStart(2, '0')}`} onPress={() => setEdit(edit === r.id ? '' : r.id)} right={<Toggle label={`${r.label} 알림`} on={r.on} onPress={async () => { if (r.on || await ask()) up(r.id, { on: !r.on }); }} />} />{edit === r.id && <><TimePick hour={r.hour} minute={r.minute} onChange={(hour, minute) => up(r.id, { hour, minute })} /><Btn title="이 알림 지우기" kind="danger" onPress={() => st.set({ reminders: st.reminders.filter(x => x.id !== r.id) })} /></>}</Card>)}
      <Section title="새 알림"><View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} placeholder="예) 영양제 먹기" maxLength={20} value={name} onChangeText={setName} /><Btn title="추가" off={!name.trim() || st.reminders.length >= 20} onPress={async () => { const id = uid(); const on = await ask(); st.set({ reminders: [...st.reminders, { id, label: name.trim(), hour: 9, minute: 0, on }] }); setName(''); setEdit(id); }} /></View></Section>
      {Platform.OS === 'web' && <T v="sub">웹에서는 알림이 울리지 않아요. 휴대폰 앱에서 작동해요.</T>}
    </Screen>
  );
}
export function Supplements() {
  const st = useStore(); const [n, setN] = useState('');
  return <Screen title="영양제"><View style={{ flexDirection: 'row', gap: 8 }}><Field style={{ flex: 1 }} placeholder="예) 비타민 D" maxLength={20} value={n} onChangeText={setN} /><Btn title="추가" off={!n.trim()} onPress={() => { st.set({ supplements: [...st.supplements, { id: uid(), name: n.trim() }] }); setN(''); }} /></View><Card style={{ gap: 0 }}>{st.supplements.length ? st.supplements.map((x, i, a) => <Row key={x.id} last={i === a.length - 1} title={x.name} right={<IconBtn name="trash" label={`${x.name} 지우기`} color={C.faint} onPress={() => st.set({ supplements: st.supplements.filter(y => y.id !== x.id) })} />} />) : <Empty text="등록하면 오늘 화면에서 바로 체크할 수 있어요." />}</Card></Screen>;
}
export function Plus() {
  const st = useStore(); const [plans, setPlans] = useState<Plan[] | null>(null); const [sel, setSel] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { getPlans().then(p => { setPlans(p); setSel(p[p.length - 1]?.id ?? ''); }).catch(() => setPlans([])); }, []); const plan = plans?.find(p => p.id === sel); const store = Platform.OS === 'android' ? 'Google' : 'Apple';
  const manage = () => Linking.openURL(Platform.OS === 'android' ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions').catch(() => toast('스토어를 열지 못했어요'));
  const buy = async () => { if (!plan) return; setBusy(true); try { if (await plan.buy()) toast('Plus를 시작했어요'); } catch { await alert('결제를 마치지 못했어요', '요금은 청구되지 않았을 수 있어요. 스토어 구매 내역을 확인한 뒤 다시 시도해 주세요.'); } finally { setBusy(false); } };
  return (
    <Screen title="헬스키퍼 Plus" footer={st.plus ? <Btn title="스토어에서 구독 관리" onPress={manage} /> : plan ? <Btn title={`${plan.price}에 ${plan.title} 구독하기`} busy={busy} onPress={buy} /> : undefined}>
      <T c={C.sub} style={{ marginTop: -12 }}>사진과 글로 하는 기록, 코치를 더 자주 쓰고 싶은 분께 맞아요.</T>
      <View>{[['', '무료', 'Plus'], ['하루 AI 횟수', `${config.free}번`, `${config.plusLimit}번`], ['사진·글로 식단 기록', 'O', 'O'], ['글로 운동 정리', 'O', 'O'], ['코치에게 묻기', 'O', 'O'], ...(config.freeAi && !config.plusAi ? [] : [['내 기록을 보고 답하기', '-', 'O'], ['매주 AI 분석', '-', 'O']])].map(([a, b, c], x, l) => <View key={x} style={{ flexDirection: 'row', alignItems: 'center', minHeight: x ? 52 : 40, borderBottomWidth: x === l.length - 1 ? 0 : 1, borderBottomColor: x ? C.line : C.ink }}><T style={{ flex: 1 }}>{a}</T>{[b, c].map((y, z) => <View key={z} style={{ width: 64, alignItems: 'center' }}>{y === 'O' ? <View accessible accessibilityRole="image" accessibilityLabel="포함"><Icon name="check" size={20} color={z ? C.ink : C.faint} width={2.4} /></View> : <T v={z ? 'strong' : 'body'} c={z ? C.ink : C.sub} style={z && x === 1 ? { fontWeight: '800' } : undefined}>{y}</T>}</View>)}</View>)}</View>
      {!st.plus && (plans === null ? <Empty text="요금을 불러오고 있어요…" /> : plans.length ? plans.map(p => <Pick key={p.id} name={`${p.title} ${p.price}`} hint={p.period === 'year' ? '1년마다 자동 갱신' : '매달 자동 갱신'} on={sel === p.id} onPress={() => setSel(p.id)} />)  : Platform.OS === 'web' ? <Card style={{ backgroundColor: C.soft }}><T>{`구독은 휴대폰 앱에서 할 수 있게 준비하고 있어요. 웹에서는 무료로 하루 ${config.free}번 쓸 수 있어요.`}</T></Card> : <Card style={{ backgroundColor: C.soft }}><T>{`아직 구독을 준비하고 있어요. 지금은 무료로 하루 ${config.free}번 쓸 수 있어요.`}</T></Card>)}
      <T v="tiny">{`구독은 ${store} 계정으로 청구되고, 현재 기간이 끝나기 24시간 전까지 해지하지 않으면 자동으로 갱신돼요. 스토어 계정 설정에서 언제든 해지할 수 있어요. 미성년자는 법정대리인의 동의가 필요해요.`}</T>
      <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="구매 복원" kind="soft" onPress={async () => { try { toast(await restore() ? '구독을 복원했어요' : '복원할 구독이 없어요'); } catch { toast('복원하지 못했어요'); } }} style={{ flex: 1, paddingHorizontal: 4 }} /><Btn title="이용약관" kind="soft" onPress={() => open('terms')} style={{ flex: 1, paddingHorizontal: 4 }} /><Btn title="개인정보" kind="soft" onPress={() => open('privacy')} style={{ flex: 1, paddingHorizontal: 4 }} /></View>
    </Screen>
  );
}
