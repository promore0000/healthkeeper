/** 일주일 식단표. 한 끼 추천(suggest.ts)을 이어 붙여 일주일 동안 되도록 겹치지 않게 짠다. 모두 휴대폰 안에서 한다 */
import { AISLES, COOK } from '../data/cook';
import { addDays } from './date';
import { combos, dishName, LEAST, type Combo, type Dish, type Need, type Place } from './suggest';
import type { Diet, Nutri, Slot } from './types';
export type PlanSlot = Exclude<Slot, 'snack'>; export const PLAN_SLOTS: PlanSlot[] = ['breakfast', 'lunch', 'dinner'];
export type Where = Place | 'off'; export type Places = Record<PlanSlot, Where>;
export interface PlanMeal { place: Place; main: number; foods: Dish[] }
export interface WeekPlan { start: string; diet: Diet; places: Places; people: number; days: Record<string, Partial<Record<PlanSlot, PlanMeal>>>; /** 장보기에서 이미 산 것 */ got: string[] }
export const SPAN = 7; const SHARE: Record<PlanSlot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3 }; const ten = (n: number) => Math.round(n / 10) * 10;
export const DEFAULT_PLACES: Places = { breakfast: 'home', lunch: 'out', dinner: 'home' };
/** 하루 목표의 10%는 간식 몫으로 남긴다. 거르는 끼니의 몫은 나머지에 나누되 한 끼가 하루의 45%를 넘지 않게 한다 */
export function planNeed(goal: Nutri, places: Places, slot: PlanSlot): Need {
  const all = PLAN_SLOTS.filter(s => places[s] !== 'off').reduce((a, s) => a + SHARE[s], 0) || 1; const part = Math.min(0.45, SHARE[slot] / all * 0.9); const kcal = ten(Math.max(LEAST + 50, goal.kcal * part));
  return { kcal, protein: Math.round(Math.max(12, Math.min(50, goal.protein * part))), min: Math.max(LEAST, ten(kcal * 0.8)), max: ten(kcal * 1.15), state: 'plenty' };
}
interface Opt { start: string; goal: Nutri; diet: Diet; avoid: string[]; places: Places; people?: number; seed?: string }
const mainId = (m: PlanMeal) => m.foods[m.main].id; const meal = (c: Combo): PlanMeal => ({ place: c.place, main: c.main, foods: c.foods });
export function makePlan({ start, goal, diet, avoid, places, people = 1, seed = '' }: Opt): WeekPlan {
  const days: WeekPlan['days'] = {}; const dates = Array.from({ length: SPAN }, (_, i) => addDays(start, i)); dates.forEach(d => { days[d] = {}; }); const used = new Map<string, number[]>();
  for (const slot of PLAN_SLOTS) {
    const place = places[slot]; if (place === 'off') continue; const list = combos({ need: planNeed(goal, places, slot), diet, avoid, place, slot, seed: `${start}${slot}${seed}`, limit: 14 }).map(meal); if (!list.length) continue;
    // 같은 주메뉴는 하루에 두 번 나오지 않고, 되도록 멀리 떨어지게 한다
    dates.forEach((d, i) => { const cost = (m: PlanMeal, k: number) => (used.get(mainId(m)) ?? []).reduce((a, x) => a + (x === i ? 100 : Math.abs(x - i) < 3 ? 12 : 5), 0) + k * 0.1; const best = list.map((m, k) => ({ m, c: cost(m, k) })).sort((a, b) => a.c - b.c)[0].m; days[d][slot] = best; used.set(mainId(best), [...(used.get(mainId(best)) ?? []), i]); });
  }
  return { start, diet, places, people, days, got: [] };
}
/** 한 끼만 다른 메뉴로. 그날과 앞뒤 날에 나온 주메뉴는 피한다 */
export function swapMeal(plan: WeekPlan, date: string, slot: PlanSlot, goal: Nutri, avoid: string[], seed: string): WeekPlan {
  const now = plan.days[date]?.[slot]; const place = now?.place ?? plan.places[slot]; if (place === 'off') return plan; const near = new Set([-1, 0, 1].flatMap(n => Object.values(plan.days[addDays(date, n)] ?? {})).map(m => mainId(m!)));
  const list = combos({ need: planNeed(goal, plan.places, slot), diet: plan.diet, avoid, place, slot, seed: `${date}${slot}${seed}`, limit: 12 }).map(meal).filter(m => !now || mainId(m) !== mainId(now)); const m = list.find(x => !near.has(mainId(x))) ?? list[0]; if (!m) return plan;
  return { ...plan, days: { ...plan.days, [date]: { ...plan.days[date], [slot]: m } } };
}
export interface Shelf { id: string; name: string; items: { key: string; name: string; text: string }[] }
/** 아직 지나지 않은 날의 재료를 모은다. 외식은 살 것이 없고, 편의점 끼니는 물건 그대로 적는다 */
export function shopping(plan: WeekPlan, from: string): { shelves: Shelf[]; sauce: string[] } {
  const sums = new Map<string, { name: string; n: number; unit: string; shelf: string }>(); const sauce = new Set<string>();
  const put = (shelf: string, name: string, n: number, unit: string) => { const k = `${shelf}:${name}:${unit}`; const x = sums.get(k); if (x) x.n += n; else sums.set(k, { name, n, unit, shelf }); };
  for (const [d, day] of Object.entries(plan.days)) if (d >= from) for (const m of Object.values(day)) { if (!m || m.place === 'out') continue; for (const f of m.foods) { const q = f.qty * plan.people; if (m.place === 'store') { put('store', dishName(f), q, '개'); continue; } const c = COOK.get(f.name); if (!c) { put('veg', dishName(f), q, '인분'); continue; } for (const b of c.need) put(AISLES.find(a => a.re.test(b.name))!.id, b.name, b.n * q, b.unit); c.sauce.forEach(s => sauce.add(s)); } }
  const text = (n: number, unit: string) => (unit === 'g' && n >= 1000 ? `${Math.ceil(n / 100) / 10}kg` : `${(unit === 'g' && n >= 50 ? Math.ceil(n / 10) * 10 : Math.ceil(n)).toLocaleString('ko-KR')}${unit}`);
  const shelves = [...AISLES, { id: 'store', name: '편의점에서' }].map(a => ({ id: a.id, name: a.name, items: [...sums].filter(([, v]) => v.shelf === a.id).sort((x, y) => x[1].name.localeCompare(y[1].name, 'ko')).map(([key, v]) => ({ key, name: v.name, text: text(v.n, v.unit) })) })).filter(s => s.items.length);
  return { shelves, sauce: [...sauce].sort((a, b) => a.localeCompare(b, 'ko')) };
}
export const listText = (l: ReturnType<typeof shopping>, got: string[]) => ['장보기 목록', ...l.shelves.flatMap(s => { const left = s.items.filter(i => !got.includes(i.key)); return left.length ? ['', `[${s.name}]`, ...left.map(i => `- ${i.name} ${i.text}`)] : []; }), ...(l.sauce.length ? ['', `집에 있는지 볼 양념: ${l.sauce.join(', ')}`] : [])].join('\n');
