import React from 'react';
import { View } from 'react-native';
import { goalNote, loseBlock, minHealthyWeight, noRoom, parseNum, weightGuide } from '../../lib/nutrition';
import type { Hard, Profile } from '../../lib/types';
import { config } from '../../config';
import { Card, Field, Option, T, Toggle } from '../../ui/kit';
import type { ArtName } from '../../ui/art'; import { C } from '../../ui/theme';

export const Pick = (p: { name: string; hint: string; on: boolean; onPress: () => void; art?: ArtName }) => <Option art={p.art} name={p.name} hint={p.hint} on={p.on} onPress={p.onPress} />;
export const HARD: { id: Hard; name: string; art: ArtName }[] = [{ id: 'night', name: '야식이 당겨요', art: 'o_moon' }, { id: 'log', name: '기록이 귀찮아요', art: 'o_pencil' }, { id: 'menu', name: '뭘 먹을지 모르겠어요', art: 'o_dinner' }, { id: 'forget', name: '자꾸 잊어버려요', art: 'o_bell' }];
export interface Draft { name: string; sex: Profile['sex']; age: string; height: string; weight: string; goalWeight: string; goal: Profile['goal']; activity: Profile['activity']; diet: Profile['diet']; care: boolean; hard?: Hard }
export const bodyError = (d: Draft) => {
  const a = parseNum(d.age), h = parseNum(d.height), w = parseNum(d.weight);
  if (a < config.minAge) return `만 ${config.minAge}세부터 사용할 수 있어요.`; if (a > 100) return '나이를 다시 확인해주세요.'; if (h < 120 || h > 230) return '키를 cm로 입력해주세요.'; if (w < 25 || w > 300) return '몸무게를 kg으로 입력해주세요.'; return '';
};
export const goalError = (d: Draft) => {
  const w = parseNum(d.weight), g = parseNum(d.goalWeight), min = minHealthyWeight(parseNum(d.height)); if (d.goal === 'keep') return '';
  if (d.goal === 'lose') { if (g >= w) return '지금보다 가벼운 목표를 입력해주세요.'; if (g < min) return `${min}kg보다 가벼우면 저체중이에요. 더 무거운 목표를 입력해주세요.`; }
  if (d.goal === 'gain' && (g <= w || g > 300)) return '지금보다 무거운 목표를 입력해주세요.'; return '';
};
export const toProfile = (d: Draft): Profile => ({ name: d.name.trim(), sex: d.sex, age: Math.round(parseNum(d.age)), height: parseNum(d.height), startWeight: parseNum(d.weight), goalWeight: d.goal === 'keep' ? parseNum(d.weight) : parseNum(d.goalWeight), goal: d.goal, activity: d.activity, diet: d.care && d.diet === 'keto' ? 'balanced' : d.diet, care: d.care, ...(d.hard ? { hard: d.hard } : null) });

export const body = (d: Draft) => ({ sex: d.sex, age: parseNum(d.age), height: parseNum(d.height), care: d.care });
/** 감량을 보여주지 않는 이유. 없으면 빈 글 */
export const loseHidden = (d: Draft) => loseBlock(body(d), parseNum(d.weight)) ?? (noRoom(parseNum(d.weight), parseNum(d.height)) ? '이미 건강한 범위에서 가벼운 쪽이라 감량 목표는 만들지 않아요.' : '');
const GOALS: { id: Profile['goal']; name: string; hint: string; art: ArtName }[] = [
  { id: 'lose', name: '감량', hint: '천천히 가벼워질래요', art: 'lose' }, { id: 'keep', name: '유지', hint: '지금 몸무게가 좋아요', art: 'keep' }, { id: 'gain', name: '증량', hint: '든든하게 늘릴래요', art: 'gain' },
];
/** keepNow는 이미 감량 중인 사람이 최소 체중 가까이 왔을 때 고른 항목이 사라지지 않게 한다 */
export const goalsFor = (d: Draft, keepNow = false) => { const no = keepNow && d.goal === 'lose' ? loseBlock(body(d), parseNum(d.weight)) : loseHidden(d); return GOALS.filter(g => (g.id === 'lose' ? !no : g.id === 'gain' ? parseNum(d.age) >= 19 : true)); };
export const guideFor = (d: Draft) => (bodyError(d) ? null : weightGuide(body(d)));

/** 정상 범위 띠 위에 지금과 목표를 찍는다 */
export function RangeBar({ w, now, goal }: { w: { min: number; max: number; std: number }; now: number; goal: number }) {
  const lo = Math.min(w.min, now, goal), hi = Math.max(w.max, now, goal), pad = (hi - lo) * 0.14 + 1.5; const at = (x: number) => (x - lo + pad) / (hi - lo + pad * 2) * 100;
  const near = Math.abs(at(now) - at(goal)) < 20; const mid = { position: 'absolute' as const, width: 80, marginLeft: -40, alignItems: 'center' as const };
  return <View accessible accessibilityRole="image" accessibilityLabel={`정상 범위 ${w.min}에서 ${w.max}kg, 지금 ${now}kg, 목표 ${goal}kg`}>
    <View style={{ height: 30 }}>{!near && <View style={[mid, { left: `${at(now)}%`, top: 6 }]}><T v="tiny" style={{ fontWeight: '600' }}>지금</T></View>}<View style={[mid, { left: `${at(goal)}%` }]}><View style={{ backgroundColor: C.ink, borderRadius: 13, paddingHorizontal: 11, height: 26, justifyContent: 'center' }}><T v="tiny" c={C.white} style={{ fontWeight: '700' }}>목표</T></View></View></View>
    <View style={{ height: 16, marginTop: 4, borderRadius: 8, backgroundColor: C.soft2 }}><View style={{ position: 'absolute', top: 0, bottom: 0, left: `${at(w.min)}%`, width: `${at(w.max) - at(w.min)}%`, backgroundColor: C.yellow, borderRadius: 8 }} />
      <View style={{ position: 'absolute', left: `${at(now)}%`, top: 1, marginLeft: -7, width: 14, height: 14, borderRadius: 7, backgroundColor: C.white, borderWidth: 3, borderColor: C.faint }} /><View style={{ position: 'absolute', left: `${at(goal)}%`, top: -4, marginLeft: -12, width: 24, height: 24, borderRadius: 12, backgroundColor: C.ink, borderWidth: 4, borderColor: C.white }} /></View>
    <View style={{ height: 24, marginTop: 6 }}><View style={[mid, { left: `${at(w.min)}%` }]}><T v="tiny">{w.min}</T></View><View style={[mid, { left: `${at(w.max)}%` }]}><T v="tiny">{w.max}</T></View></View>
  </View>;
}
export function GuideText({ d, w }: { d: Draft; w: { min: number; max: number; std: number } }) {
  const g = parseNum(d.goalWeight); const note = g && !goalError(d) ? goalNote(d.goal, g, parseNum(d.height), w) : '';
  return <View style={{ gap: 4 }}><T v="strong">{`내 키의 표준 체중은 ${w.std}kg이에요`}</T><T v="sub">{`정상 범위는 ${w.min}~${w.max}kg이에요. 근육량에 따라 알맞은 체중은 달라질 수 있어요.`}</T>{!!note && <T v="sub" c={C.ink} style={{ fontWeight: '600' }}>{note}</T>}</View>;
}
export function GoalFields({ d, up }: { d: Draft; up: (p: Partial<Draft>) => void }) {
  const why = loseHidden(d); const err = d.goalWeight ? goalError(d) : ''; const w = guideFor(d); const g = parseNum(d.goalWeight);
  return <View style={{ gap: 16 }}>
    <View accessibilityRole="radiogroup" style={{ gap: 10 }}>{goalsFor(d, true).map(x => <Option key={x.id} art={x.art} name={x.name} hint={x.hint} on={d.goal === x.id} onPress={() => { if (d.goal !== x.id) up({ goal: x.id, goalWeight: '' }); }} />)}</View>
    {!!why && <T v="sub">{why}</T>}
    {d.goal !== 'keep' && <View style={{ gap: 6 }}><Field label="목표 몸무게" unit="kg" keyboardType="decimal-pad" value={d.goalWeight} onChangeText={goalWeight => up({ goalWeight })} />{!!err && <T v="sub" c={C.fireText}>{err}</T>}</View>}
    {w && d.goal !== 'keep' && g > 0 && !err && <RangeBar w={w} now={parseNum(d.weight)} goal={g} />}
    {w && <GuideText d={d} w={w} />}
  </View>;
}
export const CareRow = ({ d, up }: { d: Draft; up: (p: Partial<Draft>) => void }) => <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 16, backgroundColor: C.soft }}><View style={{ flex: 1, gap: 4 }}><T v="strong" style={{ fontSize: 17 }}>건강 상태 확인</T><T v="sub">임신이나 수유 중이거나 섭식장애, 당뇨 등으로 치료받고 있어요. 켜면 감량 목표와 단식을 숨겨요.</T></View><Toggle label="건강 상태 확인" on={d.care} onPress={() => up({ care: !d.care, goal: d.care ? d.goal : 'keep' })} /></Card>;
