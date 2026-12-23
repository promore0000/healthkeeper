/** 최근 4주 기록에서 되풀이되는 모습을 찾는다. 기기 안에서만 계산하고, 자료가 모자라거나 차이가 작으면 아무 말도 하지 않는다. */
import { addDays, parse, range, WEEK } from './date';
import type { Slot } from './types';
export interface HabitDay { date: string; logged: boolean; kcal: number; protein: number; water: number; minutes: number; /** 끼니마다 먹은 열량. 적지 않은 끼니는 없다 */ slots: Partial<Record<Slot, number>>; sleep?: string }
export interface Habit { id: string; topic: 'eat' | 'burn' | 'water' | 'night'; title: string; /** 견준 두 묶음. 첫째가 말하려는 쪽이다 */ a: Side; b: Side; unit: string; note: string }
interface Side { name: string; v: number; n: number }
export const SPAN = 28;
/** 이만큼은 적어야 습관을 찾기 시작한다 */
export const NEED = 14;
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const vari = (a: number[]) => { const m = mean(a); return a.reduce((x, y) => x + (y - m) ** 2, 0) / Math.max(1, a.length - 1); };
/** 두 묶음의 차이가 들쭉날쭉한 정도보다 충분히 큰지 본다. 0이면 말할 만하지 않다 */
export function gap(a: number[], b: number[], min: number, ratio: number): number {
  if (a.length < min || b.length < min) return 0; const x = mean(a), y = mean(b); if (!(x > 0) && !(y > 0)) return 0; if (Math.abs(x - y) < Math.max(x, y) * ratio) return 0;
  const sd = Math.sqrt((vari(a) + vari(b)) / 2); const d = (x - y) / (sd || 1e-6); return Math.abs(d) < 0.8 ? 0 : Math.max(-9, Math.min(9, d));
}
const weekend = (d: HabitDay) => { const x = parse(d.date).getDay(); return !x || x === 6; };
/** soft: 양을 줄이면 안 되는 사람에게는 열량을 견주는 이야기를 하지 않는다 */
export function habits(all: HabitDay[], soft = false): Habit[] {
  const on = all.filter(d => d.logged); if (on.length < NEED) return []; const out: (Habit & { d: number })[] = [];
  const put = (id: string, topic: Habit['topic'], a: HabitDay[], b: HabitDay[], f: (d: HabitDay) => number, names: [string, string], unit: string, say: [string, string], min = 4, ratio = 0.15, note = '') => { const x = a.map(f), y = b.map(f); const d = gap(x, y, min, ratio); if (d) out.push({ id, topic, title: d > 0 ? say[0] : say[1], a: { name: names[0], v: mean(x), n: x.length }, b: { name: names[1], v: mean(y), n: y.length }, unit, note, d: Math.abs(d) }); };
  const split = (xs: HabitDay[], f: (d: HabitDay) => boolean) => [xs.filter(f), xs.filter(d => !f(d))] as const;
  const [we, wd] = split(on, weekend);
  put('weekend-protein', 'eat', we, wd, d => d.protein, ['주말', '평일'], 'g', ['주말에\n단백질을 더 먹는 편이에요', '주말에는\n단백질이 줄어드는 편이에요'], 4, 0.15, '하루에 먹은 단백질의 평균이에요.');
  if (!soft) put('weekend-kcal', 'eat', we, wd, d => d.kcal, ['주말', '평일'], 'kcal', ['주말에\n조금 더 먹는 편이에요', '평일에\n조금 더 먹는 편이에요'], 4, 0.12, '하루에 먹은 열량의 평균이에요.');
  // 저녁을 적은 날끼리만 견준다. 안 적은 날을 0으로 보면 없던 습관이 생긴다
  const dine = on.filter(d => d.slots.dinner); const [am, no] = split(dine, d => !!d.slots.breakfast);
  if (!soft) put('breakfast-dinner', 'eat', am, no, d => d.slots.dinner!, ['아침 먹은 날', '안 적은 날'], 'kcal', ['아침을 먹은 날\n저녁도 든든한 편이에요', '아침을 먹은 날은\n저녁이 가벼운 편이에요'], 4, 0.15, '저녁에 먹은 열량의 평균이에요.');
  const wet = all.filter(d => d.water > 0); const [mv, st] = split(wet, d => d.minutes > 0);
  put('move-water', 'water', mv, st, d => d.water, ['운동한 날', '쉰 날'], 'ml', ['움직인 날\n물을 더 마시는 편이에요', '쉬는 날\n물을 더 마시는 편이에요'], 4, 0.15, '물을 적은 날의 평균이에요.');
  const [wwe, wwd] = split(wet, weekend);
  put('weekend-water', 'water', wwe, wwd, d => d.water, ['주말', '평일'], 'ml', ['주말에\n물을 더 마시는 편이에요', '주말에는\n물을 덜 마시는 편이에요'], 4, 0.15, '물을 적은 날의 평균이에요.');
  const slept = on.filter(d => d.sleep); const [well, bad] = split(slept, d => d.sleep === 'good');
  if (!soft) put('sleep-kcal', 'night', bad, well, d => d.kcal, ['못 잔 날', '푹 잔 날'], 'kcal', ['잠을 설친 날\n더 먹는 편이에요', '푹 잔 날\n더 먹는 편이에요'], 4, 0.12, '일기에 수면을 남긴 날끼리 견줬어요.');
  const act = all.filter(d => d.minutes > 0); // 요일마다 네 번뿐이라 세 번 이상 겹칠 때만 말한다
  if (act.length >= 5) { const by = WEEK.map((_, i) => act.filter(d => parse(d.date).getDay() === i).length); const top = by.indexOf(Math.max(...by)); const rest = by.filter((_, i) => i !== top); if (by[top] >= 3 && by[top] >= mean(rest) * 2 && by.filter(x => x === by[top]).length === 1) out.push({ id: 'move-day', topic: 'burn', title: `${WEEK[top]}요일에\n자주 움직이는 편이에요`, a: { name: `${WEEK[top]}요일`, v: by[top], n: by[top] }, b: { name: '다른 요일', v: Math.round(mean(rest) * 10) / 10, n: act.length - by[top] }, unit: '번', note: '4주 동안 운동을 적은 횟수예요. 다른 요일은 평균이에요.', d: 1.2 }); }
  return out.sort((x, y) => y.d - x.d).slice(0, 4).map(({ d: _d, ...h }) => h);
}
/** 오늘은 아직 끝나지 않은 날이라 어제까지만 본다 */
export const habitDates = (today: string) => range(addDays(today, -1), SPAN);
