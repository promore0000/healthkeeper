import type { Activity, Diet, Eaten, Nutri, Profile } from './types';

export const ZERO: Nutri = { kcal: 0, carb: 0, protein: 0, fat: 0, sugar: 0, sodium: 0 };
const FACTOR: Record<Activity, number> = { low: 1.2, light: 1.375, mid: 1.55, high: 1.725 };
export const ACTIVITY: { id: Activity; name: string; hint: string }[] = [
  { id: 'low', name: '거의 앉아 있어요', hint: '운동을 거의 하지 않아요' },
  { id: 'light', name: '가볍게 움직여요', hint: '주 1~3회 운동해요' },
  { id: 'mid', name: '꾸준히 운동해요', hint: '주 3~5회 운동해요' },
  { id: 'high', name: '아주 활동적이에요', hint: '주 6회 이상 운동해요' },
];
/** 탄수화물 : 단백질 : 지방 (열량 비율) */
export const DIETS: { id: Diet; name: string; hint: string; ratio: [number, number, number] }[] = [
  { id: 'balanced', name: '균형 식단', hint: '골고루 먹어요.', ratio: [50, 20, 30] },
  { id: 'active', name: '운동 식단', hint: '단백질을 더 챙겨요.', ratio: [40, 30, 30] },
  { id: 'keto', name: '키토 식단', hint: '탄수화물을 크게 줄여요.', ratio: [10, 20, 70] },
  { id: 'vegan', name: '비건 식단', hint: '식물성으로 먹어요.', ratio: [55, 18, 27] },
];
/** 임신이나 수유 중이거나 치료 중이면 탄수화물을 크게 줄이는 식단은 권하지 않는다 */
export const dietsFor = (care: boolean) => DIETS.filter(d => !(care && d.id === 'keto'));
/** Mifflin-St Jeor */
export const bmr = (p: Pick<Profile, 'sex' | 'age' | 'height'>, kg: number) =>
  Math.round(10 * kg + 6.25 * p.height - 5 * p.age + (p.sex === 'male' ? 5 : -161));
export const tdee = (p: Profile, kg: number) => Math.round(bmr(p, kg) * FACTOR[p.activity]);
export const bmi = (kg: number, cm: number) => kg / (cm / 100) ** 2;
export const HEALTHY_BMI = 18.5;
export const minHealthyWeight = (cm: number) => Math.ceil(HEALTHY_BMI * (cm / 100) ** 2 * 10) / 10;
/** 국내 성인 기준: 정상 BMI 18.5~22.9(대한비만학회), 표준 체중은 키(m)²×22(남), ×21(여). 성장기와 임신 중에는 쓰지 않는다. */
export function weightGuide(p: Pick<Profile, 'sex' | 'age' | 'height' | 'care'>): { min: number; max: number; std: number } | null {
  if (p.age < 19 || p.care) return null; const m2 = (p.height / 100) ** 2;
  return { min: minHealthyWeight(p.height), max: Math.floor(22.9 * m2 * 10) / 10, std: Math.round((p.sex === 'male' ? 22 : 21) * m2 * 10) / 10 };
}
/** 목표 몸무게에 덧붙일 말. 문제가 없으면 빈 글 */
export function goalNote(goal: Profile['goal'], kg: number, height: number, w: { min: number; max: number; std: number }): string {
  if (goal === 'keep' || !kg) return '';
  if (kg > w.max) return goal === 'gain' ? `목표 ${kg}kg은 정상 범위보다 높아요. 근육을 늘리는 목표라면 허리둘레도 함께 재보세요.` : '';
  if (goal === 'lose' && kg >= w.min && bmi(kg, height) < 20) return `목표 ${kg}kg은 정상 범위의 낮은 쪽이에요. 표준 체중 ${w.std}kg에 가까운 목표를 권해요.`;
  return '';
}
/** 하루 권장 섭취량의 하한. 이 아래로는 목표를 만들지 않는다. */
export const floorKcal = (sex: Profile['sex']) => (sex === 'male' ? 1500 : 1200);

/** 감량 목표를 만들면 안 되는 이유. 없으면 null */
export function loseBlock(p: Pick<Profile, 'age' | 'care' | 'height'>, kg: number): string | null {
  if (p.age < 19) return '성장기에는 감량 대신 균형 잡힌 유지 목표를 추천해요.';
  if (p.care) return '지금은 감량보다 담당 의료진과 정한 식사가 우선이에요.';
  if (bmi(kg, p.height) < HEALTHY_BMI) return '이미 저체중 범위라 감량 목표는 만들 수 없어요.';
  return null;
}
export const canFast = (p: Pick<Profile, 'age' | 'care' | 'height'>, kg: number) => loseBlock(p, kg) === null;

/** rate는 내 기록으로 고친 소모량의 비율(adapt.ts). 하한은 그대로 지킨다 */
export function target(p: Profile, kg: number, rate = 1): Nutri {
  const keep = Math.round(tdee(p, kg) * rate);
  const goal = p.goal === 'lose' && loseBlock(p, kg) ? 'keep' : p.goal;
  let kcal = keep;
  // 감량은 하루 최대 500kcal, 유지 열량의 20%까지만 줄인다
  if (goal === 'lose') kcal = Math.max(keep - Math.min(500, keep * 0.2), floorKcal(p.sex), bmr(p, kg));
  if (goal === 'gain') kcal = keep + 300;
  kcal = Math.round(kcal / 10) * 10;
  const [c, pr, f] = DIETS.find(d => d.id === p.diet)!.ratio;
  return { kcal, carb: Math.round(kcal * c / 400), protein: Math.round(kcal * pr / 400), fat: Math.round(kcal * f / 900), sugar: Math.round(kcal * 0.1 / 4), sodium: 2000 };
}
export function sum(items: Pick<Eaten, keyof Nutri | 'qty'>[]): Nutri {
  const t = { ...ZERO };
  for (const i of items) for (const k of Object.keys(ZERO) as (keyof Nutri)[]) t[k] += (i[k] || 0) * i.qty;
  return t;
}
export const add = (a: Nutri, b: Nutri): Nutri => { const t = { ...ZERO }; for (const k of Object.keys(ZERO) as (keyof Nutri)[]) t[k] = a[k] + b[k]; return t; };
/** 탄단지 열량 비율(%) 합계가 항상 100이 되게 반올림 */
export function macroPct(n: Nutri): [number, number, number] {
  const v = [n.carb * 4, n.protein * 4, n.fat * 9]; const s = v[0] + v[1] + v[2];
  if (!s) return [0, 0, 0];
  const raw = v.map(x => x / s * 100); const r = raw.map(Math.floor); let left = 100 - r[0] - r[1] - r[2];
  raw.map((x, i) => [x - r[i], i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (left-- > 0) r[i]++; });
  return r as [number, number, number];
}
export const waterGoal = (kg: number) => Math.min(2500, Math.max(1500, Math.round(kg * 30 / 100) * 100));
export const parseNum = (s: string) => { const n = parseFloat(s.replace(/,/g, '')); return Number.isFinite(n) && n >= 0 ? n : 0; };
/** 감량 목표로 고를 수 있는 여유가 없으면(이미 정상 범위의 맨 아래) true */
export const noRoom = (kg: number, cm: number) => kg - minHealthyWeight(cm) < 0.5;
/** 목표 몸무게의 첫 제안. 감량은 5%쯤, 되도록 BMI 20 아래로는 권하지 않고 건강한 최소 체중 밑으로는 절대 내려가지 않는다 */
export function goalDefault(goal: Profile['goal'], kg: number, cm: number): number {
  const r = (n: number) => Math.round(n * 10) / 10; const min = minHealthyWeight(cm), soft = Math.ceil(20 * (cm / 100) ** 2 * 10) / 10;
  if (goal === 'lose') { const g = Math.max(r(Math.round(kg * 0.95 * 2) / 2), kg > soft + 1 ? soft : min); return g < kg ? g : r(Math.max(min, kg - 0.1)); }
  if (goal === 'gain') return Math.min(300, Math.max(r(kg + 2), min));
  return kg;
}
/** 목표까지 걸리는 주 수의 어림값. 체중 1kg을 7700kcal로 보고, 처음과 목표 체중에서의 하루 열량 차이를 평균 낸다. 유지이거나 차이가 거의 없으면 null */
export function weeksToGoal(p: Profile): number | null {
  if (p.goal === 'keep' || (p.goal === 'lose' && loseBlock(p, p.startWeight))) return null;
  const gap = (kg: number) => target(p, kg).kcal - tdee(p, kg); const day = (gap(p.startWeight) + gap(p.goalWeight)) / 2, diff = p.goalWeight - p.startWeight;
  if (Math.abs(day) < 30 || diff * day <= 0) return null;
  return Math.max(1, Math.ceil(diff * 7700 / day / 7));
}
