/** 한 달 리포트. 지난달과 견주고, 되풀이되는 모습은 기록이 충분할 때만 말한다. 기기 안에서만 계산한다 */
import { gap } from './habits'; import { parse, WEEK, ymd } from './date';
import type { Nutri, Slot } from './types';
export interface MonthDay { date: string; logged: boolean; intake: Nutri; goal: Nutri; minutes: number; water: number; weight?: number; foods: { name: string; slot: Slot; kcal: number; protein: number; sodium: number }[] }
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
export interface MonthSum { on: number; kcal: number; protein: number; sodium: number; /** 목표 ±15% 안에 든 날 */ near: number; /** 단백질 목표의 90%를 채운 날 */ strong: number; minutes: number; moves: number; water: number; weight: { from: number; to: number; diff: number } | null }
/** 하루 몸무게는 흔들리므로 첫 세 번과 마지막 세 번의 평균을 견준다 */
function weightOf(days: MonthDay[]): MonthSum['weight'] { const w = days.flatMap(d => (d.weight ? [d.weight] : [])); if (w.length < 4) return null; const k = Math.min(3, Math.floor(w.length / 2)); const r = (n: number) => Math.round(n * 10) / 10; const from = r(mean(w.slice(0, k))), to = r(mean(w.slice(-k))); return { from, to, diff: r(to - from) }; }
export function monthSum(days: MonthDay[]): MonthSum {
  const on = days.filter(d => d.logged), wet = days.filter(d => d.water > 0);
  return { on: on.length, kcal: mean(on.map(d => d.intake.kcal)), protein: mean(on.map(d => d.intake.protein)), sodium: mean(on.map(d => d.intake.sodium)), near: on.filter(d => Math.abs(d.intake.kcal / (d.goal.kcal || 1) - 1) <= 0.15).length, strong: on.filter(d => d.intake.protein >= d.goal.protein * 0.9).length, minutes: days.reduce((a, d) => a + d.minutes, 0), moves: days.filter(d => d.minutes > 0).length, water: mean(wet.map(d => d.water)), weight: weightOf(days) };
}
export interface Often { name: string; n: number }
export const often = (days: MonthDay[], k = 5): Often[] => { const m = new Map<string, Set<string>>(); for (const d of days) for (const f of d.foods) (m.get(f.name) ?? m.set(f.name, new Set()).get(f.name)!).add(d.date); return [...m].map(([name, s]) => ({ name, n: s.size })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, 'ko')).slice(0, k); };
export interface Find { id: string; title: string; note: string }
const SLOT: Record<Slot, string> = { breakfast: '아침', lunch: '점심', dinner: '저녁', snack: '간식' }; const ten = (n: number) => (Math.round(n / 10) * 10).toLocaleString('ko-KR');
/** 최근 석 달에서 찾은 모습. soft는 양을 줄이면 안 되는 사람이라 열량 이야기를 하지 않는다 */
export function finds(days: MonthDay[], soft = false): Find[] {
  const on = days.filter(d => d.logged); if (on.length < 14) return []; const out: Find[] = [];
  if (!soft) { let best = { i: -1, g: 0, more: 0, n: 0 }; WEEK.forEach((_, i) => { const a = on.filter(d => parse(d.date).getDay() === i).map(d => d.intake.kcal), b = on.filter(d => parse(d.date).getDay() !== i).map(d => d.intake.kcal); const g = gap(a, b, 4, 0.1); if (g > best.g) best = { i, g, more: mean(a) - mean(b), n: a.length }; }); if (best.i >= 0) out.push({ id: 'dow', title: `${WEEK[best.i]}요일에 평균 ${ten(best.more)}kcal 더 먹는 편이에요`, note: `기록한 ${WEEK[best.i]}요일 ${best.n}번을 다른 요일과 견줬어요.` }); }
  const kcal = on.reduce((a, d) => a + d.intake.kcal, 0); const snack = on.reduce((a, d) => a + d.foods.filter(f => f.slot === 'snack').reduce((x, f) => x + f.kcal, 0), 0); if (!soft && kcal && snack / kcal >= 0.2) out.push({ id: 'snack', title: `먹은 열량의 ${Math.round(snack / kcal * 100)}%가 간식이에요`, note: '끼니를 조금 더 든든하게 먹으면 간식이 덜 당길 수 있어요.' });
  const goalP = mean(on.map(d => d.goal.protein)), nowP = mean(on.map(d => d.intake.protein)); if (nowP < goalP * 0.9) { const by = (['breakfast', 'lunch', 'dinner'] as Slot[]).map(s => { const have = on.filter(d => d.foods.some(f => f.slot === s)); return { s, n: have.length, v: mean(have.map(d => d.foods.filter(f => f.slot === s).reduce((a, f) => a + f.protein, 0))) }; }).filter(x => x.n >= 7).sort((a, b) => a.v - b.v); if (by.length > 1 && by[0].v < by[1].v * 0.8) out.push({ id: 'protein', title: `단백질이 ${SLOT[by[0].s]}에 가장 적어요`, note: `${SLOT[by[0].s]} 평균 ${Math.round(by[0].v)}g이에요. 달걀이나 두부를 하나 더하면 하루 목표에 가까워져요.` }); }
  const goalS = mean(on.map(d => d.goal.sodium)), nowS = mean(on.map(d => d.intake.sodium)); if (goalS && nowS > goalS * 1.1) { const m = new Map<string, { v: number; n: number }>(); for (const d of on) for (const f of d.foods) { const x = m.get(f.name) ?? { v: 0, n: 0 }; x.v += f.sodium; x.n++; m.set(f.name, x); } const top = [...m].filter(([, x]) => x.n >= 3).sort((a, b) => b[1].v - a[1].v)[0]; if (top && top[1].v / (nowS * on.length) >= 0.08) out.push({ id: 'sodium', title: `나트륨은 ${top[0]}에서 가장 많이 와요`, note: `전체 나트륨의 ${Math.round(top[1].v / (nowS * on.length) * 100)}%예요. 국물이나 양념을 조금 남겨 보세요.` }); }
  const names = new Set(on.flatMap(d => d.foods.map(f => f.name))); const perWeek = names.size / Math.max(1, on.length / 7); out.push({ id: 'kinds', title: `음식을 ${names.size}가지 먹었어요`, note: perWeek < 6 ? '비슷한 음식이 자주 나와요. 이번 주에 새 반찬을 하나 더해 보세요.' : `기록한 ${on.length}일 동안의 가짓수예요.` });
  return out.slice(0, 5);
}
export const monthDates = (ym: string, upto: string) => { const [y, m] = ym.split('-').map(Number); return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => ymd(new Date(y, m - 1, i + 1))).filter(d => d <= upto); };
export const moveMonth = (ym: string, n: number) => { const [y, m] = ym.split('-').map(Number); return ymd(new Date(y, m - 1 + n, 1)).slice(0, 7); };
