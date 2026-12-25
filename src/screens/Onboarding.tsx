import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar'; import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVITY, canFast, DIETS, dietsFor, goalDefault, minHealthyWeight, parseNum } from '../lib/nutrition';
import { ymd } from '../lib/date'; import type { Hard } from '../lib/types'; import { burn } from '../data/exercises';
import { useStore } from '../store'; import { config } from '../config'; import { seedDemo } from '../services/demo'; import { askNotify } from '../services/notify'; import { useAccount } from '../services/account'; import { LoginSheet } from './Account';
import { Block, Btn, Bubble, Count, D, Field, Option, s as S, Sheet, T, tap, toast, Toggle } from '../ui/kit';
import { Art } from '../ui/fx'; import type { ArtName } from '../ui/art'; import { Icon } from '../ui/Icon'; import { C, MACRO, TONE, type ToneName } from '../ui/theme';
import { body, bodyError, CareRow, goalError, GoalFields, goalsFor, guideFor, GuideText, loseHidden, Pick, RangeBar, toProfile, type Draft } from './onboarding/draft';
import { Ask, Dial, Frame } from './onboarding/parts'; import { Making, Result } from './onboarding/Plan';
export { bodyError, CareRow, goalError, GoalFields, Pick, toProfile, type Draft };

type Step = 'start' | 'name' | 'sex' | 'age' | 'height' | 'weight' | 'care' | 'goal' | 'goalKg' | 'activity' | 'burn' | 'hard' | 'diet' | 'making' | 'result' | 'bell';
const TONES: Partial<Record<Step, ToneName>> = { start: 'eat', burn: 'burn', making: 'dark', bell: 'eat' };
/** 웹에서는 알림이 오지 않으므로 묻지 않는다 */
const BELL = Platform.OS !== 'web';
const order = (d: Draft): Step[] => ['start', 'name', 'sex', 'age', 'height', 'weight', 'care', 'goal', ...(d.goal === 'keep' ? [] : ['goalKg' as const]), 'activity', 'burn', 'hard', 'diet', 'making', 'result', ...(BELL ? ['bell' as const] : [])];
const MOVE_ART: Record<Draft['activity'], ArtName> = { low: 'sofa', light: 'walk', mid: 'run', high: 'lift' };
const DIET_ART: Record<Draft['diet'], ArtName> = { balanced: 'o_rice', active: 'o_chicken', keto: 'o_avocado', vegan: 'o_salad' };
const HARD: { id: Hard; name: string; art: ArtName }[] = [{ id: 'night', name: '야식이 당겨요', art: 'o_moon' }, { id: 'log', name: '기록이 귀찮아요', art: 'o_pencil' }, { id: 'menu', name: '뭘 먹을지 모르겠어요', art: 'o_dinner' }, { id: 'forget', name: '자꾸 잊어버려요', art: 'o_bell' }];
const HELP: Record<Hard | 'nightCare', { title: string; text: string; say: string; art: ArtName; tone: ToneName }> = {
  night: { title: '저녁과 아침 사이를\n타이머로 재볼 수 있어요', text: '12시간부터 시작해요. 끼니를 거르지 않고 밤사이만 쉬어요.', say: '밤 8시부터 아침 8시까지', art: 'sleep', tone: 'night' },
  nightCare: { title: '배고플 땐 드시고\n간식 칸에 적어두세요', text: '언제 무엇이 당겼는지 남겨두면 다음 끼니를 정하기 쉬워요.', say: '참지 않아도 괜찮아요', art: 'eat', tone: 'night' },
  log: { title: '사진 한 장이면\n음식을 찾아드려요', text: '접시를 찍으면 AI가 음식과 양을 어림해요. 틀린 건 바로 고칠 수 있어요.', say: '찰칵, 한 번이면 돼요', art: 'camera', tone: 'eat' },
  menu: { title: '고민될 땐\n코치에게 물어보세요', text: '묻기만 하면 메뉴를 추천해요. 하루 목표에 맞는지도 함께 보여드려요.', say: '저녁 뭐 먹을까요?', art: 'coach', tone: 'burn' },
  forget: { title: '적을 시간을\n알림으로 챙겨드려요', text: '시간은 내 정보에서 언제든 바꿀 수 있어요.', say: '지금 잠깐 기록해 볼까요?', art: 'alarm', tone: 'mood' },
};
const two = (n: number) => String(n).padStart(2, '0');

function Start({ go }: { go: () => void }) {
  const on = useAccount(a => a.on); const [login, setLogin] = useState(false);
  const i = useSafeAreaInsets(); const win = useWindowDimensions(); const [h, setH] = useState(win.height); const small = win.height < 640; const z = Math.min(win.width * 0.165, small ? 50 : 76);
  const room = win.height - i.top - i.bottom - (small ? 330 : 420); const art = Math.min(room, (Math.min(win.width, 620) + 24) / 1.5, 380);
  return <View style={{ flex: 1, backgroundColor: C.fire }}><StatusBar style="dark" /><ScrollView onLayout={e => setH(e.nativeEvent.layout.height)} contentContainerStyle={{ flexGrow: 1 }}><Block tone="eat" style={{ minHeight: h, paddingTop: i.top + (small ? 28 : 56), paddingBottom: Math.max(i.bottom, 16), justifyContent: 'space-between', gap: 0 }}>
    <View style={{ gap: small ? 8 : 14 }}><D accessibilityRole="header" size={z} style={{ lineHeight: z * 1.14 }}>{'오늘 뭐\n먹었어요?'}</D><T style={{ fontSize: 17, lineHeight: 26, fontWeight: '500' }}>{'먹은 것과 움직인 것을 적으면\n하루가 한눈에 보여요.'}</T></View>
    <View style={{ alignItems: 'center', marginHorizontal: -20 }}><Art name="team" size={art} bob /></View>
    <View style={{ gap: 8 }}><Btn title="시작하기" onPress={go} />{config.sample && <Btn title="샘플 기록으로 둘러보기" kind="tone" onPress={seedDemo} />}{on && <Pressable accessibilityRole="button" onPress={() => { tap(); setLogin(true); }} style={{ minHeight: 44, alignItems: 'center', justifyContent: 'center' }}><T v="strong" c={C.ink} style={{ textDecorationLine: 'underline' }}>백업한 기록이 있어요</T></Pressable>}</View><LoginSheet open={login} onClose={() => setLogin(false)} />
  </Block></ScrollView></View>;
}
/** 화면 절반을 채우는 선택지 */
function Tile({ name, art, tone, on, h, onPress }: { name: string; art: ArtName; tone: ToneName; on: boolean; h: number; onPress: () => void }) {
  const t = TONE[tone]; return <Pressable accessibilityRole="radio" aria-checked={on} accessibilityLabel={name} onPress={() => { tap(); onPress(); }} style={({ pressed }) => ({ flex: 1, height: h, borderRadius: 32, backgroundColor: t.bg, overflow: 'hidden', borderWidth: 4, borderColor: on ? C.ink : t.bg, transform: [{ scale: pressed ? 0.98 : 1 }] })}>
    <View style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', height: 64 }}><D size={28}>{name}</D>{on && <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={17} color={C.white} width={3} /></View>}</View>
    <View style={{ position: 'absolute', left: -10, right: -10, bottom: -h * 0.06, alignItems: 'center' }}><Art name={art} size={Math.min(h * 0.66, 220)} /></View></Pressable>;
}

const MACROS = ['carb', 'protein', 'fat'] as const;
/** 식단마다 영양소 비율을 띠로 보여주는 선택지 */
function DietOption({ x, on, onPress }: { x: (typeof DIETS)[number]; on: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="radio" aria-checked={on} accessibilityLabel={`${x.name}. ${x.hint} 탄수화물 ${x.ratio[0]}%, 단백질 ${x.ratio[1]}%, 지방 ${x.ratio[2]}%`} onPress={() => { tap(); onPress(); }} style={({ pressed }) => [S.option, { minHeight: 100, backgroundColor: on ? C.soft2 : C.soft, transform: [{ scale: pressed ? 0.985 : 1 }] }]}><Art name={DIET_ART[x.id]} size={60} /><View style={{ flex: 1, gap: 7 }}><View><T v="strong" style={{ fontSize: 17 }}>{x.name}</T><T v="sub">{x.hint}</T></View>
    <View style={{ flexDirection: 'row', gap: 3 }}>{MACROS.map((m, i) => <View key={m} style={{ flex: x.ratio[i], minWidth: 20, gap: 3 }}><View style={{ height: 8, borderRadius: 4, backgroundColor: MACRO[m].color }} /><T v="tiny" style={{ fontWeight: '600' }}>{x.ratio[i]}</T></View>)}</View></View><View style={[S.check, on && { backgroundColor: C.ink }]}>{on && <Icon name="check" size={17} color={C.white} width={3} />}</View></Pressable>;
}

export function Onboarding() {
  const win = useWindowDimensions(); const small = win.height < 640; const set = useStore(s => s.set); const setWeight = useStore(s => s.setWeight); const reminders = useStore(s => s.reminders);
  const [id, setId] = useState<Step>('start'); const [dir, setDir] = useState(1); const [picked, setPicked] = useState<Record<string, boolean>>({}); const [help, setHelp] = useState(false); const [ready, setReady] = useState(false); const [bells, setBells] = useState<Record<string, boolean>>({}); const [busy, setBusy] = useState(false);
  const [d, setD] = useState<Draft>({ name: '', sex: 'female', age: '30', height: '', weight: '', goalWeight: '', goal: 'keep', activity: 'light', diet: 'balanced', care: false }); const up = (p: Partial<Draft>) => setD(x => ({ ...x, ...p }));
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(wait.current), []);
  /** 다음 화면으로. 숫자 화면은 들어갈 때 알맞은 첫 값을 채워 둔다 */
  const next = (n: Draft = d) => {
    clearTimeout(wait.current); const o = order(n); const to = o[Math.min(o.length - 1, o.indexOf(id) + 1)]; const p: Partial<Draft> = {};
    if (to === 'height' && !n.height) p.height = n.sex === 'male' ? '173' : '161';
    if (to === 'weight' && !n.weight) p.weight = String(Math.round((n.sex === 'male' ? 23 : 22) * (parseNum(n.height) / 100) ** 2));
    // 앞에서 몸 정보를 고쳤다면 이제 맞지 않는 목표를 지운다
    if (to === 'goal' && !goalsFor(n).some(g => g.id === n.goal)) { p.goal = 'keep'; p.goalWeight = ''; setPicked(x => ({ ...x, goal: false })); }
    if (to === 'goalKg' && (!n.goalWeight || goalError(n))) p.goalWeight = String(goalDefault(n.goal, parseNum(n.weight), parseNum(n.height)));
    if (to === 'making') setReady(false);
    setD({ ...n, ...p }); setDir(1); setId(to);
  };
  const back = useCallback(() => { clearTimeout(wait.current); setHelp(false); setDir(-1); setId(x => { const o = order(d).filter(s => s !== 'making' || x === 'making'); return o[Math.max(0, o.indexOf(x) - 1)]; }); }, [d]);
  useEffect(() => { if (Platform.OS === 'web') return; const s = BackHandler.addEventListener('hardwareBackPress', () => { if (id === 'start') return false; back(); return true; }); return () => s.remove(); }, [id, back]);
  /** 하나만 고르는 질문은 고른 표시를 잠깐 보여주고 스스로 넘어간다 */
  const choose = (p: Partial<Draft>) => { const n = { ...d, ...p }; setD(n); setPicked(x => ({ ...x, [id]: true })); clearTimeout(wait.current); wait.current = setTimeout(() => next(n), 320); };
  const finish = (on?: string[]) => { const p = toProfile(d); set({ profile: p, date: ymd(), ...(on ? { reminders: reminders.map(r => (on.includes(r.id) ? { ...r, on: true } : r)) } : null) }); setWeight(ymd(), p.startWeight); };
  /** 치료 중인 분에게는 몸무게 재기 알림을 먼저 권하지 않는다 */
  const bellOn = (k: string) => bells[k] ?? (k === 'lunch' || k === 'dinner' || (k === 'weight' && !d.care));
  const ring = async () => { setBusy(true); let ok = false; try { ok = await askNotify(); } catch { /* 권한 창을 띄우지 못해도 앱은 시작한다 */ } if (!ok) toast('알림은 휴대폰 설정에서 켤 수 있어요'); finish(ok ? reminders.filter(r => bellOn(r.id)).map(r => r.id) : undefined); };

  if (id === 'start') return <Start go={() => next()} />;
  const quiz = order(d).filter(s => !TONES[s]); const err = ['age', 'height', 'weight'].includes(id) ? bodyError({ ...d, height: d.height || '165', weight: d.weight || '60' }) : id === 'goalKg' ? goalError(d) : '';
  const kg = parseNum(d.weight), cm = parseNum(d.height); const calm = d.care || !canFast(body(d), kg);
  const main = (title: string, off = false, go = () => next()) => <Btn title={title} off={off} onPress={go} />;
  const footer = { start: null, name: main(d.name.trim() ? '다음' : '건너뛰기'), sex: main('다음', !picked.sex), age: main('다음', !!err), height: main('다음', !!err), weight: main('다음', !!err), care: main('다음', !picked.care), goal: main('다음', !picked.goal), goalKg: main('다음', !!err), activity: main('다음', !picked.activity), burn: main('다음'), hard: main('다음', !d.hard), diet: main('다음', !picked.diet), making: main('계획 보기', !ready), result: main(BELL ? '다음' : '기록 시작하기', false, BELL ? undefined : () => finish()), bell: <><Btn title="켜기" busy={busy} off={!reminders.some(r => bellOn(r.id))} onPress={ring} /><Btn title="나중에 할게요" kind="tone" off={busy} onPress={() => finish()} /></> }[id];
  const bad = !!err && <T v="strong" c={C.fireText} accessibilityLiveRegion="polite" style={{ textAlign: 'center' }}>{err}</T>;
  const tip = HELP[d.hard === 'night' && calm ? 'nightCare' : d.hard ?? 'log'];
  return <><Frame id={id} dir={dir} tone={TONES[id]} progress={TONES[id] ? undefined : quiz.indexOf(id) / (quiz.length - 1) * 0.94 + 0.06} onBack={back} footer={footer}>{h => <>
    {id === 'name' && <><Ask q={'반가워요!\n뭐라고 불러드릴까요?'} sub="나중에 바꿀 수 있어요." /><Field accessibilityLabel="이름 또는 별명" placeholder="이름 또는 별명" value={d.name} maxLength={12} returnKeyType="next" autoFocus={Platform.OS !== 'web'} onSubmitEditing={() => next()} onChangeText={name => up({ name })} />
      <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', gap: 8 }}><Bubble text={d.name.trim() ? `${d.name.trim()}님, 잘 부탁해요` : '저는 하루예요'} bg={C.yellow} /><Art name="hi" size={small ? 130 : 220} bob /></View></>}
    {id === 'sex' && <><Ask q={'성별을\n알려주세요'} sub="기초대사량 공식이 성별에 따라 달라요." /><View accessibilityRole="radiogroup" style={{ flexDirection: 'row', gap: 12 }}><Tile name="여성" art="walk" tone="mood" h={Math.min(310, Math.max(200, h - 190))} on={!!picked.sex && d.sex === 'female'} onPress={() => choose({ sex: 'female' })} /><Tile name="남성" art="hi" tone="water" h={Math.min(310, Math.max(200, h - 190))} on={!!picked.sex && d.sex === 'male'} onPress={() => choose({ sex: 'male' })} /></View></>}
    {id === 'age' && <><Ask q={'만 나이가\n어떻게 되세요?'} sub={`만 ${config.minAge}세부터 사용할 수 있어요.`} /><Dial label="만 나이" unit="세" value={d.age} min={config.minAge} max={100} rows={small ? 3 : 5} onChange={age => up({ age })} onSubmit={() => !err && next()} />{bad}</>}
    {id === 'height' && <><Ask q={'키가\n얼마나 되세요?'} sub="소수점까지 넣으려면 직접 입력을 눌러주세요." /><Dial label="키" unit="cm" value={d.height} min={120} max={230} rows={small ? 3 : 5} onChange={height => up({ height })} onSubmit={() => !err && next()} />{bad}</>}
    {id === 'weight' && <><Ask q={'지금 몸무게를\n알려주세요'} sub="대략 적어도 괜찮아요. 언제든 고칠 수 있어요." /><Dial label="몸무게" unit="kg" decimal value={d.weight} min={25} max={299} rows={small ? 3 : 5} onChange={weight => up({ weight })} onSubmit={() => !err && next()} />{bad}</>}
    {id === 'care' && <><Ask q={'혹시 해당되는\n건강 상태가 있나요?'} /><View style={{ gap: 6 }}>{['임신 중이거나 수유 중이에요', '섭식장애로 치료받고 있어요', '당뇨 등으로 식사 관리를 받고 있어요'].map(x => <View key={x} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', minHeight: 32 }}><View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: C.fire }} /><T style={{ flex: 1, fontSize: 17 }}>{x}</T></View>)}</View>
      <View accessibilityRole="radiogroup" style={{ gap: 10 }}><Option name="해당 없어요" on={!!picked.care && !d.care} onPress={() => choose({ care: false })} /><Option name="해당돼요" on={!!picked.care && d.care} onPress={() => { clearTimeout(wait.current); setPicked(x => ({ ...x, care: true })); up({ care: true, goal: 'keep', goalWeight: '' }); }} /></View>
      <T v="sub" accessibilityLiveRegion="polite">{picked.care && d.care ? '알려주셔서 고마워요. 감량 목표와 단식은 보이지 않게 해둘게요. 식사는 담당 의료진과 정한 방법을 먼저 따라주세요.' : '답은 이 기기에 저장되고, 안전한 목표를 정하는 데 써요.'}</T></>}
    {id === 'goal' && <><Ask q={'어떤 목표로\n시작할까요?'} /><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{goalsFor(d).map(g => <Option key={g.id} art={g.art} name={g.name} hint={g.hint} on={!!picked.goal && d.goal === g.id} onPress={() => choose(d.goal === g.id ? {} : { goal: g.id, goalWeight: '' })} />)}</View>{!!loseHidden(d) && <T v="body" c={C.sub}>{`${loseHidden(d)}${!d.care && parseNum(d.age) >= 19 && kg < minHealthyWeight(cm) ? ' 천천히 늘려서 건강한 범위에 가까워지는 걸 추천해요.' : ''}`}</T>}</>}
    {id === 'goalKg' && (() => { const w = guideFor(d); const g = parseNum(d.goalWeight); const x = Math.round(Math.abs(kg - g) * 10) / 10; const lose = d.goal === 'lose'; return <><Ask q={'목표 몸무게를\n정해볼까요?'} />
      {err ? <T v="strong" c={C.fireText} accessibilityLiveRegion="polite" style={{ marginTop: -14 }}>{err}</T> : <D size={22} style={{ marginTop: -14 }} accessibilityLiveRegion="polite">{'지금보다 '}<D size={22} c={C.fireText}>{`${x}kg`}</D>{lose ? ' 가볍게' : ' 든든하게'}</D>}
      <Dial key={d.goal} label="목표 몸무게" unit="kg" decimal value={d.goalWeight} min={lose ? Math.floor(minHealthyWeight(cm)) : Math.floor(kg)} max={lose ? Math.floor(kg) : Math.min(299, Math.floor(kg) + 60)} onChange={goalWeight => up({ goalWeight })} onSubmit={() => !err && next()} />
      {w && <>{!err && <RangeBar w={w} now={kg} goal={g} />}<GuideText d={d} w={w} /></>}</>; })()}
    {id === 'activity' && <><Ask q={'평소에 얼마나\n움직이세요?'} /><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{ACTIVITY.map(a => <Option key={a.id} art={MOVE_ART[a.id]} name={a.name} hint={a.hint} on={!!picked.activity && d.activity === a.id} onPress={() => choose({ activity: a.id })} />)}</View></>}
    {id === 'burn' && <><D accessibilityRole="header" size={small ? 32 : 38}>{'운동을 적으면\n쓴 열량도 계산돼요'}</D><View><T v="strong">{`${kg}kg인 내가 30분 빠르게 걸으면`}</T><Count to={burn(4.5, kg, 30)} from={0} size={small ? 60 : 84} unit="kcal" c={TONE.burn.mark} /></View><View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', marginBottom: -20 }}><Art name="run" size={Math.max(140, Math.min(360, h - 300, win.width - 20))} bob /></View></>}
    {id === 'hard' && <><Ask q={'어떤 점이\n가장 어려우세요?'} /><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{HARD.map(x => <Option key={x.id} art={x.art} name={x.name} on={d.hard === x.id} onPress={() => { up({ hard: x.id }); clearTimeout(wait.current); wait.current = setTimeout(() => setHelp(true), 180); }} />)}</View></>}
    {id === 'diet' && <><Ask q={'어떤 식단이\n편하세요?'} /><View style={{ gap: 12 }}><View style={{ flexDirection: 'row', gap: 14 }}>{MACROS.map(m => <View key={m} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: MACRO[m].color }} /><T v="sub">{MACRO[m].name}</T></View>)}<T v="sub">(%)</T></View><View accessibilityRole="radiogroup" style={{ gap: 10 }}>{dietsFor(d.care).map(x => <DietOption key={x.id} x={x} on={!!picked.diet && d.diet === x.id} onPress={() => choose({ diet: x.id })} />)}</View></View></>}
    {id === 'making' && <Making p={toProfile(d)} h={h} onDone={() => setReady(true)} />}
    {id === 'result' && <Result p={toProfile(d)} />}
    {id === 'bell' && <><D accessibilityRole="header" size={small ? 32 : 40}>{'잊지 않게\n알려드릴까요?'}</D><View style={{ gap: 10 }}>{reminders.map(r => <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: small ? 56 : 62, borderRadius: 22, backgroundColor: C.white, paddingHorizontal: 18 }}><D size={24} c={C.ink} style={{ width: 72 }}>{`${two(r.hour)}:${two(r.minute)}`}</D><T v="strong" c={C.ink} style={{ flex: 1 }}>{r.label}</T><Toggle label={`${r.label} 알림`} on={bellOn(r.id)} onPress={() => setBells(x => ({ ...x, [r.id]: !bellOn(r.id) }))} /></View>)}</View>
      <T>시간은 내 정보에서 바꿀 수 있어요.</T><View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center' }}><Art name="alarm" size={Math.max(110, Math.min(260, h - 560))} bob /></View></>}
  </>}</Frame>
  <Sheet open={help} onClose={() => setHelp(false)} title={tip.title}><T v="body" c={C.sub} style={{ marginTop: -6 }}>{tip.text}</T><View style={{ borderRadius: 28, overflow: 'hidden', backgroundColor: TONE[tip.tone].bg, alignItems: 'center', paddingTop: 22, gap: 8 }}><Bubble text={tip.say} /><Art name={tip.art} size={small ? 130 : 200} /></View><Btn title="좋아요, 다음" onPress={() => { setHelp(false); next(); }} /></Sheet></>;
}
