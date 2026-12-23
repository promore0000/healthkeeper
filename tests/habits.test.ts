import { describe, expect, it } from 'vitest';
import { gap, habitDates, habits, type HabitDay } from '../src/lib/habits';
import { parse } from '../src/lib/date';
const T = '2026-12-24'; const isWe = (d: string) => [0, 6].includes(parse(d).getDay()); const wob = (i: number, n: number) => ((i * 7) % 5 - 2) * n;
const make = (f: (d: string, i: number) => Partial<HabitDay>): HabitDay[] => habitDates(T).map((date, i) => ({ date, logged: true, kcal: 1700 + wob(i, 40), protein: 75 + wob(i, 3), water: 1500 + wob(i, 60), minutes: 0, slots: {}, ...f(date, i) }));
const ids = (a: HabitDay[], soft?: boolean) => habits(a, soft).map(h => h.id);
describe('나의 습관', () => {
  it('오늘을 빼고 28일을 본다', () => { const d = habitDates(T); expect(d).toHaveLength(28); expect(d[27]).toBe('2026-12-23'); });
  it('차이가 없으면 말하지 않는다', () => expect(habits(make(() => ({})))).toEqual([]));
  it('기록이 모자라면 말하지 않는다', () => expect(habits(make((d, i) => ({ logged: i > 16, protein: isWe(d) ? 30 : 80 })))).toEqual([]));
  it('주말에 단백질이 줄면 찾는다', () => { const h = habits(make((d, i) => ({ protein: (isWe(d) ? 50 : 80) + wob(i, 3) }))); expect(h[0].id).toBe('weekend-protein'); expect(h[0].title).toContain('줄어드는 편'); expect(h[0].a.v).toBeLessThan(h[0].b.v); });
  it('들쭉날쭉한 기록의 평균 차이는 습관으로 보지 않는다', () => expect(gap([20, 140, 30, 120], [60, 150, 40, 130, 100], 4, 0.15)).toBe(0));
  it('아침과 저녁은 저녁을 적은 날끼리만 견준다', () => {
    const f = (d: string, i: number) => ({ slots: i % 2 ? { breakfast: 350, dinner: 450 + wob(i, 10) } : { dinner: 700 + wob(i, 10) } }); expect(ids(make(f))).toContain('breakfast-dinner');
    expect(ids(make((d, i) => ({ slots: i % 2 ? { breakfast: 350, dinner: 600 + wob(i, 10) } : i % 4 ? {} : { dinner: 600 + wob(i, 10) } })))).not.toContain('breakfast-dinner');
  });
  it('양을 줄이면 안 되는 사람에게는 열량을 견주지 않는다', () => { const a = make((d, i) => ({ kcal: (isWe(d) ? 2400 : 1600) + wob(i, 30) })); expect(ids(a)).toContain('weekend-kcal'); expect(ids(a, true)).not.toContain('weekend-kcal'); });
  it('같은 요일에 세 번 이상 겹쳐야 요일을 말한다', () => { expect(ids(make((d, i) => ({ minutes: parse(d).getDay() === 2 || i === 3 ? 30 : 0 })))).toContain('move-day'); expect(ids(make((_, i) => ({ minutes: i % 5 ? 0 : 30 })))).not.toContain('move-day'); });
});
