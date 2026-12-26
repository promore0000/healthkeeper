import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, TextInput, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVITY, canFast, goalDefault, minHealthyWeight, parseNum } from '../lib/nutrition';
import { ymd } from '../lib/date';
import { useStore } from '../store'; import { useLayout } from './today/layout'; import { config } from '../config'; import { seedDemo } from '../services/demo'; import { askNotify } from '../services/notify'; import { sync, useAccount, type Way } from '../services/account'; import { LoginButtons, LoginSheet } from './Account';
import { Block, Btn, D, Field, Option, T, tap, toast, Toggle } from '../ui/kit';
import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Icon } from '../ui/Icon'; import { C, TONE, type ToneName } from '../ui/theme';
import { body, bodyError, CareRow, goalError, GoalFields, goalsFor, guideFor, GuideText, loseHidden, Pick, RangeBar, toProfile, type Draft } from './onboarding/draft';
import { Ask, Dial, Frame } from './onboarding/parts'; import { Making, Result } from './onboarding/Plan'; import { Intro } from './onboarding/Intro';
export { bodyError, CareRow, goalError, GoalFields, Pick, toProfile, type Draft };

/** 열량 계산과 안전에 꼭 필요한 것만 묻는다. 이름, 식단 방식, 어려운 점은 내 정보에서 정한다 */
type Step = 'start' | 'who' | 'size' | 'care' | 'goal' | 'activity' | 'making' | 'result' | 'bell';
const TONES: Partial<Record<Step, ToneName>> = { start: 'eat', making: 'dark', bell: 'eat' };
/** 웹에서는 알림이 오지 않으므로 묻지 않는다 */
const BELL = Platform.OS !== 'web';
const ORDER: Step[] = ['start', 'who', 'size', 'care', 'goal', 'activity', 'making', 'result', ...(BELL ? ['bell' as const] : [])];
const MOVE_ART: Record<Draft['activity'], ArtName> = { low: 'sofa', light: 'walk', mid: 'run', high: 'lift' };
const two = (n: number) => String(n).padStart(2, '0');

/** 아이폰은 홈 화면에 추가한 앱의 저장 공간을 브라우저와 나눈다. 처음 열면 비어 있으므로 까닭을 알려 준다 */
const fromHome = Platform.OS === 'web' && typeof navigator !== 'undefined' && (navigator as { standalone?: boolean }).standalone === true;
/** 웹에서는 아래에 앱 소개가 이어진다. 제목이 살짝 보이게 첫 화면을 그만큼 줄인다 */
const PEEK = Platform.OS === 'web' && !fromHome ? 72 : 0;
function Start({ go }: { go: () => void }) {
  const on = useAccount(a => a.ways.length > 0), email = useAccount(a => (a.state === 'out' ? '' : a.email)); const [way, setWay] = useState<Way | null>(null);
  const i = useSafeAreaInsets(); const win = useWindowDimensions(); const [h, setH] = useState(win.height); const small = win.height < 640; const z = Math.min(win.width * 0.165, small ? 50 : 76);
  const room = win.height - i.top - i.bottom - (small ? 330 : 420) - (on && !email ? 90 : 0) - PEEK; const art = Math.min(room, (Math.min(win.width, 620) + 24) / 1.5, 380);
  return <View style={{ flex: 1, backgroundColor: C.fire }}><StatusBar style="dark" /><ScrollView onLayout={e => setH(e.nativeEvent.layout.height)} contentContainerStyle={{ flexGrow: 1 }}><Block tone="eat" style={{ minHeight: h - PEEK, paddingTop: i.top + (small ? 28 : 56), paddingBottom: Math.max(i.bottom, 16), justifyContent: 'space-between', gap: 0 }}>
    <View style={{ gap: small ? 8 : 14 }}><D accessibilityRole="header" size={z} style={{ lineHeight: z * 1.14 }}>{'오늘 뭐\n먹었어요?'}</D><T style={{ fontSize: 17, lineHeight: 26, fontWeight: '500' }}>{'먹은 것과 움직인 것을 적으면\n하루가 한눈에 보여요.'}</T></View>
    <View style={{ alignItems: 'center', marginHorizontal: -20 }}><Art name="team" size={art} bob /></View>
    <View style={{ gap: 8 }}>{email ? <><Btn title="내 정보 입력하기" onPress={go} /><T v="strong" c={C.ink} numberOfLines={1} style={{ textAlign: 'center', paddingVertical: 8 }}>{`${email} 로그인됨`}</T></> : on ? <><LoginButtons onPick={setWay} /><Btn title="비회원으로 시작하기" kind="tone" onPress={go} /><T v="sub" c={C.ink} style={{ textAlign: 'center' }}>{fromHome ? '홈 화면에 추가한 앱은 브라우저와 따로 저장돼요. 쓰던 계정으로 한 번만 로그인하면 기록을 다시 불러와요.' : '비회원도 모두 쓸 수 있어요. 로그인하면 기록이 백업돼요.'}</T></> : <Btn title="시작하기" onPress={go} />}{config.sample && <Btn title="샘플 기록으로 둘러보기" kind="tone" onPress={seedDemo} />}</View><LoginSheet way={way} onClose={() => setWay(null)} />
  </Block>{PEEK > 0 && <Intro />}</ScrollView></View>;
}
/** 화면 절반을 채우는 선택지 */
function Tile({ name, art, tone, on, h, onPress }: { name: string; art: ArtName; tone: ToneName; on: boolean; h: number; onPress: () => void }) {
  const t = TONE[tone]; return <Pressable accessibilityRole="radio" aria-checked={on} accessibilityLabel={name} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flex: 1, height: h, borderRadius: 32, backgroundColor: t.bg, overflow: 'hidden', borderWidth: 4, borderColor: on ? C.ink : t.bg, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
    <View style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 64 }}><D size={28}>{name}</D>{on && <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={17} color={C.white} width={3} /></View>}</View>
    <View style={{ position: 'absolute', left: -10, right: -10, bottom: -h * 0.06, alignItems: 'center' }}><Art name={art} size={Math.min(h * 0.66, 220)} /></View></Pressable>;
}

/** 숫자와 소수점 하나만 남긴다 */
const num = (x: string) => x.replace(',', '.').replace(/[^\d.]/g, '').replace(/^(\d*\.?\d?).*$/, '$1');
const first = (goal: Draft['goal'], d: Draft) => String(goalDefault(goal as 'lose', parseNum(d.weight), parseNum(d.height)));
export function Onboarding() {
  const win = useWindowDimensions(); const small = win.height < 640; const tile = small ? 150 : 230; const kgBox = useRef<React.ComponentRef<typeof TextInput>>(null); const set = useStore(s => s.set); const setWeight = useStore(s => s.setWeight); const reminders = useStore(s => s.reminders);
  const [id, setId] = useState<Step>('start'); const [dir, setDir] = useState(1); const [picked, setPicked] = useState<Record<string, boolean>>({}); const [bells, setBells] = useState<Record<string, boolean>>({}); const [busy, setBusy] = useState(false);
  const [d, setD] = useState<Draft>({ name: '', sex: 'female', age: '', height: '', weight: '', goalWeight: '', goal: 'keep', activity: 'light', diet: 'balanced', care: false }); const up = (p: Partial<Draft>) => setD(x => ({ ...x, ...p }));
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(wait.current), []);
  const next = (n: Draft = d) => {
    clearTimeout(wait.current); const to = ORDER[Math.min(ORDER.length - 1, ORDER.indexOf(id) + 1)]; const p: Partial<Draft> = {};
    // 앞에서 몸 정보를 고쳤다면 이제 맞지 않는 목표를 지운다
    if (to === 'goal') { if (!goalsFor(n).some(g => g.id === n.goal)) { p.goal = 'keep'; p.goalWeight = ''; setPicked(x => ({ ...x, goal: false })); } else if (n.goal !== 'keep' && goalError(n)) p.goalWeight = first(n.goal, n); }
    setD({ ...n, ...p }); setDir(1); setId(to);
  };
  // 로그인했는데 백업이 없으면 바로 내 정보를 묻는다. 뒤로 돌아온 사람을 다시 보내지 않게 한 번만 한다
  const signed = useAccount(a => !!a.email && a.state === ''), sent = useRef(false);
  useEffect(() => { if (id !== 'start' || !signed || sent.current) return; const x = setTimeout(() => { sent.current = true; next(); }, 900); return () => clearTimeout(x); }, [id, signed]);
  const back = useCallback(() => { clearTimeout(wait.current); setDir(-1); setId(x => { const o = ORDER.filter(s => s !== 'making' || x === 'making'); return o[Math.max(0, o.indexOf(x) - 1)]; }); }, []);
  useEffect(() => { if (Platform.OS === 'web') return; const s = BackHandler.addEventListener('hardwareBackPress', () => { if (id === 'start') return false; back(); return true; }); return () => s.remove(); }, [id, back]);
  /** 하나만 고르는 질문은 고른 표시를 잠깐 보여주고 스스로 넘어간다 */
  const choose = (p: Partial<Draft>) => { const n = { ...d, ...p }; setD(n); setPicked(x => ({ ...x, [id]: true })); clearTimeout(wait.current); wait.current = setTimeout(() => next(n), 320); };
  const finish = (on?: string[]) => { const p = toProfile(d); useLayout.getState().start(); set({ profile: p, date: ymd(), ...(on ? { reminders: reminders.map(r => (on.includes(r.id) ? { ...r, on: true } : r)) } : null) }); setWeight(ymd(), p.startWeight); void sync(); };
  /** 치료 중인 분에게는 몸무게 재기 알림을 먼저 권하지 않는다 */
  const bellOn = (k: string) => bells[k] ?? (k === 'lunch' || k === 'dinner' || (k === 'weight' && !d.care));
  const ring = async () => { setBusy(true); let ok = false; try { ok = await askNotify(); } catch { /* 권한 창을 띄우지 못해도 앱은 시작한다 */ } if (!ok) toast('알림은 휴대폰 설정에서 켤 수 있어요'); finish(ok ? reminders.filter(r => bellOn(r.id)).map(r => r.id) : undefined); };

  if (id === 'start') return <Start go={() => next()} />;
  const quiz = ORDER.filter(s => !TONES[s]); const typed = !!d.height && !!d.weight; const err = id === 'who' ? bodyError({ ...d, height: '165', weight: '60' }) : id === 'size' ? bodyError(d) : id === 'goal' && picked.goal ? goalError(d) : '';
  const kg = parseNum(d.weight), cm = parseNum(d.height); const why = loseHidden(d);
  const main = (title: string, off = false, go = () => next()) => <Btn title={title} off={off} onPress={go} />;
  const footer = { start: null, who: main('다음', !picked.sex || !!err), size: main('다음', !!err), care: main('다음', !picked.care), goal: main('다음', !picked.goal || !!err), activity: main('다음', !picked.activity), making: null, result: main(BELL ? '다음' : '기록 시작하기', false, BELL ? undefined : () => finish()), bell: <><Btn title="켜기" busy={busy} off={!reminders.some(r => bellOn(r.id))} onPress={ring} /><Btn title="나중에 할게요" kind="tone" off={busy} onPress={() => finish()} /></> }[id];
  const bad = !!err && <T v="strong" c={C.fireText} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{err}</T>;
  return <><Frame id={id} dir={dir} tone={TONES[id]} progress={TONES[id] ? undefined : quiz.indexOf(id) / (quiz.length - 1) * 0.86 + 0.14} onBack={back} footer={footer}>{h => <>
    {id === 'who' && <><Ask q={'먼저 성별과\n만 나이를 알려주세요'} sub={`만 ${config.minAge}세부터 쓸 수 있어요.`} />
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 12 }}><Tile name="여성" art="walk" tone="mood" h={tile} on={!!picked.sex && d.sex === 'female'} onPress={() => { setPicked(x => ({ ...x, sex: true })); up({ sex: 'female' }); }} /><Tile name="남성" art="hi" tone="water" h={tile} on={!!picked.sex && d.sex === 'male'} onPress={() => { setPicked(x => ({ ...x, sex: true })); up({ sex: 'male' }); }} /></View>
      <Field label="만 나이" unit="세" placeholder="예) 27" keyboardType="number-pad" inputMode="numeric" maxLength={3} value={d.age} onSubmitEditing={() => !err && picked.sex && next()} onChangeText={x => up({ age: x.replace(/\D/g, '') })} />{d.age.length > 1 && bad}</>}
    {id === 'size' && <><Ask q={'키와 몸무게를\n알려주세요'} sub="대략 적어도 괜찮아요. 언제든 고칠 수 있어요." />
      <View style={{ gap: 18 }}><Field label="키" unit="cm" placeholder="예) 168" keyboardType="decimal-pad" inputMode="decimal" maxLength={5} value={d.height} autoFocus={Platform.OS !== 'web'} returnKeyType="next" onSubmitEditing={() => kgBox.current?.focus()} onChangeText={x => up({ height: num(x) })} /><Field ref={kgBox} label="몸무게" unit="kg" placeholder="예) 62.5" keyboardType="decimal-pad" inputMode="decimal" maxLength={5} value={d.weight} onSubmitEditing={() => !err && next()} onChangeText={x => up({ weight: num(x) })} /></View>
      {typed && d.height.length > 2 && d.weight.length > 1 && bad}<T v="sub">몸무게는 이 기기에 저장되고 다른 사람에게 보이지 않아요.</T></>}
    {id === 'care' && <><Ask q={'혹시 해당되는\n건강 상태가 있나요?'} /><View style={{ gap: 6 }}>{['임신 중이거나 수유 중이에요', '섭식장애로 치료받고 있어요', '당뇨 등으로 식사 관리를 받고 있어요'].map(x => <View key={x} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 32 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.fire }} /><T style={{ flex: 1, fontSize: 17 }}>{x}</T></View>)}</View>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}><Option name="해당 없어요" on={!!picked.care && !d.care} onPress={() => choose({ care: false })} /><Option name="해당돼요" on={!!picked.care && d.care} onPress={() => { clearTimeout(wait.current); setPicked(x => ({ ...x, care: true })); up({ care: true, goal: 'keep', goalWeight: '' }); }} /></View>
      <T v="sub" accessibilityLiveRegion="polite">{picked.care && d.care ? '알려주셔서 고마워요. 감량 목표와 단식은 보이지 않게 해둘게요. 식사는 담당 의료진과 정한 방법을 먼저 따라주세요.' : '답은 이 기기에 저장되고, 안전한 목표를 정하는 데 써요.'}</T></>}
    {id === 'goal' && <><Ask q={'어떤 목표로\n시작할까요?'} /><View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 10 }}>{goalsFor(d).map(g => { const on = !!picked.goal && d.goal === g.id; return <Pressable key={g.id} accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${g.name}. ${g.hint}`} onPress={() => { tap(); setPicked(x => ({ ...x, goal: true })); if (d.goal !== g.id || (g.id !== 'keep' && !d.goalWeight)) up({ goal: g.id, goalWeight: g.id === 'keep' ? '' : first(g.id, d) }); }} style={({ pressed }) => ({ flex: 1, minHeight: 132, borderRadius: 26, backgroundColor: on ? C.soft2 : C.soft, borderWidth: 3, borderColor: on ? C.ink : C.soft, alignItems: 'center', justifyContent: 'center', gap: 6, transform: [{ scale: pressed ? 0.98 : 1 }] })}><Art name={g.art!} size={70} /><T v="strong" style={{ fontSize: 17 }}>{g.name}</T></Pressable>; })}</View>
      {!!why && <T v="body" c={C.sub}>{`${why}${!d.care && parseNum(d.age) >= 19 && kg < minHealthyWeight(cm) ? ' 천천히 늘려서 건강한 범위에 가까워지는 걸 추천해요.' : ''}`}</T>}
      {!!picked.goal && d.goal !== 'keep' && (() => { const w = guideFor(d), g = parseNum(d.goalWeight), x = Math.round(Math.abs(kg - g) * 10) / 10, lose = d.goal === 'lose'; return <View style={{ gap: 18 }}>
        {err ? <T v="strong" c={C.fireText} accessibilityLiveRegion="polite">{err}</T> : <D size={22} accessibilityLiveRegion="polite">{'지금보다 '}<D size={22} c={C.fireText}>{`${x}kg`}</D>{lose ? ' 가볍게' : ' 든든하게'}</D>}
        <Dial key={d.goal} label="목표 몸무게" unit="kg" decimal value={d.goalWeight} min={lose ? Math.floor(minHealthyWeight(cm)) : Math.floor(kg)} max={lose ? Math.floor(kg) : Math.min(299, Math.floor(kg) + 60)} onChange={goalWeight => up({ goalWeight })} onSubmit={() => !err && next()} />
        {w && <>{!err && <RangeBar w={w} now={kg} goal={g} />}<GuideText d={d} w={w} /></>}</View>; })()}</>}
    {id === 'activity' && <><Ask q={'평소에 얼마나\n움직이세요?'} /><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{ACTIVITY.map(a => <Option key={a.id} art={MOVE_ART[a.id]} name={a.name} hint={a.hint} on={!!picked.activity && d.activity === a.id} onPress={() => choose({ activity: a.id })} />)}</View></>}
    {id === 'making' && <Making p={toProfile(d)} h={h} onDone={() => { clearTimeout(wait.current); wait.current = setTimeout(() => next(), 900); }} />}
    {id === 'result' && <><Result p={toProfile(d)} /><T v="sub">이름과 식단 방식은 내 정보에서 언제든 정할 수 있어요.</T></>}
    {id === 'bell' && <><D accessibilityRole="header" size={small ? 32 : 40}>{'잊지 않게\n알려드릴까요?'}</D><View style={{ gap: 10 }}>{reminders.map(r => <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: small ? 56 : 62, borderRadius: 22, backgroundColor: C.white, paddingHorizontal: 18 }}><D size={24} c={C.ink} style={{ width: 72 }}>{`${two(r.hour)}:${two(r.minute)}`}</D><T v="strong" c={C.ink} style={{ flex: 1 }}>{r.label}</T><Toggle label={`${r.label} 알림`} on={bellOn(r.id)} onPress={() => setBells(x => ({ ...x, [r.id]: !bellOn(r.id) }))} /></View>)}</View>
      <T>시간은 내 정보에서 바꿀 수 있어요.</T><View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}><Art name="alarm" size={Math.max(110, Math.min(260, h - 560))} bob /></View></>}
  </>}</Frame></>;
}
