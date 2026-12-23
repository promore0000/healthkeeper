import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ACTIVITY, bmr, DIETS, loseBlock, goalNote, minHealthyWeight, parseNum, target, weightGuide } from '../lib/nutrition';
import type { Profile } from '../lib/types';
import { ymd } from '../lib/date';
import { useStore } from '../store';
import { config } from '../config';
import { seedDemo } from '../services/demo';
import { Bar, Btn, Card, Field, Screen, Seg, T, Toggle } from '../ui/kit';
import { Icon } from '../ui/Icon'; import { Keepy } from '../ui/Keepy'; import { C } from '../ui/theme';

export const Pick = ({ name, hint, on, onPress }: { name: string; hint: string; on: boolean; onPress: () => void }) => (
  <Pressable accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, backgroundColor: C.card, borderWidth: 2, borderColor: on ? C.green : C.card }}>
    <View style={{ flex: 1, gap: 2 }}><T v="strong">{name}</T><T v="sub">{hint}</T></View>{on && <Icon name="check" color={C.green} />}
  </Pressable>
);
export interface Draft { name: string; sex: Profile['sex']; age: string; height: string; weight: string; goalWeight: string; goal: Profile['goal']; activity: Profile['activity']; diet: Profile['diet']; care: boolean }
export const bodyError = (d: Draft) => {
  const a = parseNum(d.age), h = parseNum(d.height), w = parseNum(d.weight);
  if (a < config.minAge) return `만 ${config.minAge}세부터 사용할 수 있어요.`; if (a > 100) return '나이를 다시 확인해 주세요.'; if (h < 120 || h > 230) return '키를 cm로 입력해 주세요.'; if (w < 25 || w > 300) return '몸무게를 kg으로 입력해 주세요.'; return '';
};
export const goalError = (d: Draft) => {
  const w = parseNum(d.weight), g = parseNum(d.goalWeight), min = minHealthyWeight(parseNum(d.height)); if (d.goal === 'keep') return '';
  if (d.goal === 'lose') { if (g >= w) return '지금보다 가벼운 목표를 입력해 주세요.'; if (g < min) return `${min}kg보다 가벼우면 저체중이에요. 더 무거운 목표를 입력해 주세요.`; }
  if (d.goal === 'gain' && (g <= w || g > 300)) return '지금보다 무거운 목표를 입력해 주세요.'; return '';
};
export const toProfile = (d: Draft): Profile => ({ name: d.name.trim(), sex: d.sex, age: Math.round(parseNum(d.age)), height: parseNum(d.height), startWeight: parseNum(d.weight), goalWeight: d.goal === 'keep' ? parseNum(d.weight) : parseNum(d.goalWeight), goal: d.goal, activity: d.activity, diet: d.diet, care: d.care });
export function GoalFields({ d, up }: { d: Draft; up: (p: Partial<Draft>) => void }) {
  const block = loseBlock({ age: parseNum(d.age), height: parseNum(d.height), care: d.care }, parseNum(d.weight)); const err = d.goalWeight ? goalError(d) : '';
  const w = bodyError(d) ? null : weightGuide({ sex: d.sex, age: parseNum(d.age), height: parseNum(d.height), care: d.care }); const note = w && !err ? goalNote(d.goal, parseNum(d.goalWeight), parseNum(d.height), w) : '';
  return <>
    <Seg items={[...(block ? [] : [{ id: 'lose' as const, name: '감량' }]), { id: 'keep' as const, name: '유지' }, ...(parseNum(d.age) < 19 ? [] : [{ id: 'gain' as const, name: '증량' }])]} value={d.goal} onChange={goal => up({ goal, goalWeight: '' })} />
    {block && <Card style={{ backgroundColor: C.cornSoft }}><T v="body">{block}</T></Card>}
    {d.goal !== 'keep' && <View style={{ gap: 6 }}><Field label="목표 몸무게" unit="kg" keyboardType="decimal-pad" value={d.goalWeight} onChangeText={goalWeight => up({ goalWeight })} />{!!err && <T v="sub" c={C.fireText}>{err}</T>}</View>}
    {w && <Card style={{ gap: 4 }}><T v="strong">{`내 키의 표준 체중은 ${w.std}kg이에요`}</T><T v="sub">{`정상 범위는 ${w.min}~${w.max}kg이에요. 근육량에 따라 알맞은 체중은 달라질 수 있어요.`}</T>{!!note && <T v="sub" c={C.ink}>{note}</T>}</Card>}
  </>;
}
export const CareRow = ({ d, up }: { d: Draft; up: (p: Partial<Draft>) => void }) => <Card style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1, gap: 2 }}><T v="strong">건강 상태 확인</T><T v="sub">임신·수유 중이거나 섭식장애, 당뇨 등으로 치료받고 있어요. 켜면 감량 목표와 단식을 숨겨요.</T></View><Toggle label="건강 상태 확인" on={d.care} onPress={() => up({ care: !d.care, goal: d.care ? d.goal : 'keep' })} /></Card>;

export function Onboarding() {
  const i = useSafeAreaInsets(); const set = useStore(s => s.set); const setWeight = useStore(s => s.setWeight); const [step, go] = useState(0);
  const [d, setD] = useState<Draft>({ name: '', sex: 'female', age: '', height: '', weight: '', goalWeight: '', goal: 'keep', activity: 'light', diet: 'balanced', care: false }); const up = (p: Partial<Draft>) => setD(x => ({ ...x, ...p }));
  if (step === 0) return (
    <View style={{ flex: 1, backgroundColor: C.green, paddingTop: i.top + 24, paddingBottom: i.bottom + 24, paddingHorizontal: 24, alignItems: 'center' }}><StatusBar style="light" />
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 26 }}><Keepy size={210} mood="great" body={C.glass} liquid={C.fire} level={0.62} face={C.ink} /><View style={{ gap: 10, alignItems: 'center' }}><T v="h1" c={C.white} style={{ fontSize: 32, lineHeight: 42, textAlign: 'center' }}>{'먹은 만큼 차오르고,\n움직인 만큼 단단해져요'}</T><T c={C.glass} style={{ textAlign: 'center' }}>식사와 운동을 키피와 함께 기록해 보세요.</T></View></View>
      <View style={{ width: '100%', maxWidth: 420, gap: 10 }}><Btn title="시작하기" kind="line" onPress={() => go(1)} />{config.sample && <Btn title="샘플 기록으로 둘러보기" onPress={seedDemo} style={{ backgroundColor: C.greenUp }} />}</View>
    </View>
  );
  const err = step === 1 ? (d.age && d.height && d.weight ? bodyError(d) : ' ') : step === 3 ? (d.goal !== 'keep' && !d.goalWeight ? ' ' : goalError(d)) : '';
  const p = step === 4 ? toProfile(d) : null; const g = p && target(p, p.startWeight);
  const next = () => {
    if (step === 1) { const b = loseBlock({ age: parseNum(d.age), height: parseNum(d.height), care: d.care }, parseNum(d.weight)); up({ goal: b ? 'keep' : 'lose', goalWeight: '' }); }
    if (p) { set({ profile: p, date: ymd() }); setWeight(ymd(), p.startWeight); return; } go(step + 1);
  };
  return (
    <Screen footer={<View style={{ flexDirection: 'row', gap: 8 }}><Btn title="이전" kind="soft" onPress={() => go(step - 1)} style={{ width: 92 }} /><Btn title={step === 4 ? '기록 시작하기' : '다음'} off={!!err} onPress={next} style={{ flex: 1 }} /></View>}>
      <Bar v={step / 4} color={C.fire} h={6} />
      {step === 1 && <><T v="h1">{'몸에 맞는 목표를\n계산해 드릴게요'}</T><Field label="이름 또는 별명" placeholder="앱에서 부를 이름" value={d.name} maxLength={12} onChangeText={name => up({ name })} /><Seg items={[{ id: 'female', name: '여성' }, { id: 'male', name: '남성' }]} value={d.sex} onChange={sex => up({ sex })} />
        <Field label="나이" unit="만 세" keyboardType="number-pad" value={d.age} onChangeText={age => up({ age })} /><View style={{ flexDirection: 'row', gap: 10 }}><Field style={{ flex: 1 }} label="키" unit="cm" keyboardType="decimal-pad" value={d.height} onChangeText={height => up({ height })} /><Field style={{ flex: 1 }} label="몸무게" unit="kg" keyboardType="decimal-pad" value={d.weight} onChangeText={weight => up({ weight })} /></View>
        {!!err.trim() && <T v="sub" c={C.fireText}>{err}</T>}<CareRow d={d} up={up} /></>}
      {step === 2 && <><T v="h1">{'평소에 얼마나\n움직이세요?'}</T><View style={{ gap: 10 }}>{ACTIVITY.map(a => <Pick key={a.id} {...a} on={d.activity === a.id} onPress={() => up({ activity: a.id })} />)}</View></>}
      {step === 3 && <><T v="h1">어떤 목표로 시작할까요?</T><GoalFields d={d} up={up} /><T v="h2">식단 방식</T><View style={{ gap: 10 }}>{DIETS.map(x => <Pick key={x.id} name={x.name} hint={`${x.hint} 탄 ${x.ratio[0]} 단 ${x.ratio[1]} 지 ${x.ratio[2]}`} on={d.diet === x.id} onPress={() => up({ diet: x.id })} />)}</View></>}
      {p && g && <><T v="h1">{`${p.name ? `${p.name}님의` : '나의'} 하루 목표예요`}</T><View style={{ alignItems: 'center', backgroundColor: C.green, borderRadius: 24, padding: 24, gap: 6 }}><Keepy size={130} mood="proud" body={C.glass} liquid={C.fire} level={0.7} face={C.ink} /><T v="big" c={C.white}>{g.kcal.toLocaleString()}<T c={C.glass}> kcal</T></T><T c={C.glass}>{`탄수화물 ${g.carb}g, 단백질 ${g.protein}g, 지방 ${g.fat}g`}</T></View>
        <Card><T v="strong">이렇게 계산했어요</T><T v="sub">{`기초대사량은 ${bmr(p, p.startWeight).toLocaleString()}kcal(Mifflin-St Jeor 공식)이고, 여기에 활동량을 더했어요. 감량 목표는 하루 최대 500kcal까지만 줄이고 기초대사량 아래로는 내려가지 않아요.`}</T></Card><T v="sub">헬스키퍼는 의료 서비스가 아니에요. 질환이 있다면 먼저 의료진과 상의하세요.</T></>}
    </Screen>
  );
}
