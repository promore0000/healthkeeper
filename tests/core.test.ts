import { describe, expect, it } from 'vitest';
import { bmr, canFast, floorKcal, loseBlock, goalNote, macroPct, minHealthyWeight, sum, target, tdee, weightGuide, weeksToGoal, goalDefault, noRoom, bmi } from '../src/lib/nutrition';
import { FOODS, searchFoods } from '../src/data/foods';
import { burn, EXERCISES } from '../src/data/exercises';
import { MAX_HOURS, PLANS, scheduled, shouldAutoStart } from '../src/lib/fasting';
import { score, type DayStat } from '../src/lib/report';
import { addDays, monday, monthGrid, ymd } from '../src/lib/date';
import type { CoachFood, Profile } from '../src/lib/types';
import { budget, fit, josa, slotAt, type Me } from '../src/lib/fit';
const P: Profile = { name: 't', sex: 'female', age: 28, height: 163, startWeight: 62, goalWeight: 56, goal: 'lose', activity: 'light', diet: 'balanced', care: false };
describe('목표 열량', () => {
  it('Mifflin-St Jeor', () => { expect(bmr(P, 62)).toBe(1338); expect(bmr({ sex: 'male', age: 30, height: 175 }, 70)).toBe(1649); });
  it('하한과 기초대사량 아래로 내려가지 않는다', () => {
    for (const sex of ['female', 'male'] as const) for (let kg = 45; kg < 120; kg += 5) for (const activity of ['low', 'high'] as const) {
      const t = target({ ...P, sex, activity }, kg); expect(t.kcal).toBeGreaterThanOrEqual(floorKcal(sex)); expect(t.kcal).toBeGreaterThanOrEqual(bmr({ ...P, sex }, kg) - 5);
    }
  });
  it('미성년·저체중·치료 중이면 감량과 단식이 막힌다', () => {
    expect(loseBlock({ ...P, age: 17 }, 62)).toBeTruthy(); expect(loseBlock({ ...P, care: true }, 62)).toBeTruthy(); expect(canFast(P, 47)).toBe(false); expect(canFast(P, 62)).toBe(true);
    expect(target({ ...P, age: 17 }, 62).kcal).toBe(target({ ...P, age: 17, goal: 'keep' }, 62).kcal);
  });
  it('표준 체중과 정상 범위', () => {
    const w = weightGuide({ sex: 'male', age: 19, height: 171.1, care: false })!; expect(w).toEqual({ min: 54.2, max: 67, std: 64.4 }); expect(weightGuide({ ...P, age: 17 })).toBeNull(); expect(weightGuide({ ...P, care: true })).toBeNull();
    expect(goalNote('gain', 72, 171.1, w)).toContain('높아요'); expect(goalNote('lose', 55, 171.1, w)).toContain('64.4kg'); expect(goalNote('gain', 65, 171.1, w)).toBe('');
  });
  it('최소 건강 체중', () => expect(minHealthyWeight(163)).toBeCloseTo(49.2, 1));
  it('비율 합은 100', () => { for (let i = 1; i < 50; i++) expect(macroPct({ kcal: 0, carb: i, protein: i * 1.7, fat: i * .3 + 1, sugar: 0, sodium: 0 }).reduce((a, b) => a + b)).toBe(100); });
  it('수량을 곱해 더한다', () => expect(sum([{ kcal: 100, carb: 1, protein: 2, fat: 3, sugar: 0, sodium: 5, qty: 1.5 }]).kcal).toBe(150));
});
describe('데이터', () => {
  it('음식 열량이 탄단지와 크게 어긋나지 않는다', () => {
    const bad = FOODS.filter(f => !['맥주', '소주', '막걸리', '와인'].includes(f.name) && f.kcal > 40).filter(f => Math.abs(f.carb * 4 + f.protein * 4 + f.fat * 9 - f.kcal) / f.kcal > 0.15).map(f => `${f.name} ${f.kcal} vs ${f.carb * 4 + f.protein * 4 + f.fat * 9}`);
    expect(bad).toEqual([]); expect(FOODS.every(f => [f.kcal, f.carb, f.sodium].every(Number.isFinite) && f.sugar <= f.carb)).toBe(true);
    expect(new Set(FOODS.map(f => f.name)).size).toBe(FOODS.length);
  });
  it('검색', () => { expect(searchFoods('닭 가슴살')[0].name).toContain('닭가슴살'); expect(searchFoods('라면')[0].name).toBe('라면'); expect(searchFoods('')).toEqual([]); });
  it('운동 소모량', () => { expect(burn(8.3, 60, 30)).toBe(249); expect(EXERCISES.every(e => e.met > 1 && e.met < 15)).toBe(true); });
});
describe('단식', () => {
  const sc = { on: true, days: [false, true, false, false, false, false, false], hour: 20, hours: 16 };
  it('16시간이 최대', () => { expect(Math.max(...PLANS.map(p => p.hours))).toBe(MAX_HOURS); expect(scheduled({ ...sc, hours: 40 }, new Date(2026, 11, 21, 21))!.hours).toBe(16); });
  it('자정을 넘겨도 이어진다', () => { // 2026-12-21은 월요일
    expect(scheduled(sc, new Date(2026, 11, 21, 19, 59))).toBeNull(); expect(scheduled(sc, new Date(2026, 11, 22, 3))).not.toBeNull(); expect(scheduled(sc, new Date(2026, 11, 22, 12))).toBeNull();
  });
  it('끝낸 예약은 다시 시작하지 않는다', () => { const s = scheduled(sc, new Date(2026, 11, 22, 3))!; expect(shouldAutoStart(sc, [{ ...s, id: 'a', end: s.start + 3600e3 }], new Date(2026, 11, 22, 3))).toBeNull(); });
});
describe('주간 점수', () => {
  const goal = target(P, 62); const day = (kcal: number): DayStat => ({ date: '2026-12-21', intake: { ...goal, kcal }, burned: 200, minutes: 30, water: 2000, logged: true });
  it('만점은 100', () => expect(score(Array(7).fill(day(goal.kcal)), goal, 1900).total).toBe(100));
  it('적게 먹어도 점수가 깎인다', () => expect(score(Array(7).fill(day(goal.kcal * .5)), goal, 1900).total).toBeLessThan(80));
  it('빈 주는 0', () => expect(score(Array(7).fill({ ...day(0), minutes: 0, water: 0, logged: false }), goal, 1900).total).toBe(0));
});
it('날짜', () => { expect(addDays('2026-12-31', 1)).toBe('2027-01-01'); expect(monday('2026-12-27')).toBe('2026-12-21'); expect(ymd(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05'); expect(monthGrid(2026, 11).filter(Boolean).length).toBe(31); });
import { amountText, fromQty, measure, toQty, units } from '../src/lib/amount';
describe('먹은 양', () => {
  const b = { serving: '1개 100g', kcal: 90 };
  it('kcal로 적으면 무게와 영양이 함께 바뀐다', () => { const q = toQty(b, 20, 'kcal'); expect(Math.round(q * 90)).toBe(20); expect(amountText(b, q)).toBe('22.2g'); expect(fromQty(b, q, 'kcal')).toBe(20); });
  it('단위를 읽는다', () => { expect(measure('1잔 355ml')).toEqual({ n: 355, u: 'ml' }); expect(measure('1인분 (전체의 1/2)')).toBeNull(); expect(measure('250g')).toEqual({ n: 250, u: 'g' }); expect(units({ serving: '1캔 355ml', kcal: 0 }).map(x => x.id)).toEqual(['g', 'qty']); });
});

describe('코치 답변을 나에게 맞추기', () => {
  const Z = { kcal: 0, carb: 0, protein: 0, fat: 0, sugar: 0, sodium: 0 }; const goal = target(P, 62);
  const me = (o: Partial<Me> = {}): Me => ({ p: P, kg: 62, goal, eaten: Z, done: [], slot: 'dinner', weekMinutes: 60, water: 500, waterGoal: 1900, weightDiff: null, ...o });
  const food = (o: Partial<CoachFood> = {}): CoachFood => ({ ...Z, name: '들깨탕', serving: '1그릇', kcal: 450, protein: 35, sodium: 1500, vegan: false, ...o }); const ask = (foods: CoachFood[], m: Me) => fit({ topic: 'food', foods, workouts: [] }, m)!;
  it('많으면 덜어 먹고, 적으면 곁들이고, 끼니를 거르게 하지 않는다', () => {
    expect(ask([food()], me()).qty).toBe(1); expect(ask([food({ kcal: 900 })], me()).qty).toBe(0.5); expect(ask([food({ kcal: 200, protein: 5 })], me()).lines.join()).toContain('곁들이세요'); expect(ask([food({ kcal: 900 })], me({ p: { ...P, goal: 'gain' } })).qty).toBe(1);
    expect(budget(me({ eaten: { ...Z, kcal: 5000 }, done: ['lunch'] }))).toBeGreaterThan(goal.kcal * 0.2);
  });
  it('기록에 따라 단백질과 나트륨을 알려준다', () => { const l = ask([food()], me({ eaten: { ...Z, kcal: 900, protein: 30, sodium: 1200 }, done: ['breakfast', 'lunch'] })).lines.join(); expect(l).toContain('65g'); expect(l).toContain('2,700mg'); });
  it('감량이 막힌 사람에게는 줄이라고 하지 않고, 힘든 이야기에는 숫자를 붙이지 않는다', () => { const f = ask([food({ kcal: 1200 })], me({ p: { ...P, care: true } })); expect(f.qty).toBe(1); expect(f.lines.join()).not.toContain('덜어'); expect(fit({ topic: 'none', foods: [], workouts: [] }, me())).toBeNull(); expect(fit({ topic: 'weight', foods: [], workouts: [] }, me({ p: { ...P, care: true } }))).toBeNull(); });
  it('여러 메뉴 중 맞는 것을 고른다', () => { const f = ask([food({ name: '라면', kcal: 1100, protein: 10 }), food({ name: '두부 비빔밥', vegan: true })], me({ p: { ...P, diet: 'vegan' } })); expect(f.best).toBe(1); expect(f.lines[0]).toContain('두부 비빔밥이'); expect(josa('샐러드', '이', '가')).toBe('샐러드가'); expect(slotAt(19)).toBe('dinner'); });
});
describe('목표까지 걸리는 시간', () => {
  it('하루 열량 차이로 어림한다', () => {
    const w = weeksToGoal(P)!; const gap = (kg: number) => tdee(P, kg) - target(P, kg).kcal; expect(w).toBe(Math.ceil(6 * 7700 / ((gap(62) + gap(56)) / 2) / 7)); expect(w).toBeGreaterThan(10); expect(w).toBeLessThan(30);
    expect(Math.abs(weeksToGoal({ ...P, goal: 'gain', goalWeight: 65 })! - 3 * 7700 / 300 / 7)).toBeLessThan(1.5); // 목표 열량을 10 단위로 맞춰 조금 달라진다
  });
  it('유지, 막힌 감량, 방향이 다른 목표, 차이가 거의 없으면 null', () => {
    expect(weeksToGoal({ ...P, goal: 'keep', goalWeight: 62 })).toBeNull(); expect(weeksToGoal({ ...P, care: true })).toBeNull(); expect(weeksToGoal({ ...P, age: 18 })).toBeNull(); expect(weeksToGoal({ ...P, goalWeight: 70 })).toBeNull(); expect(weeksToGoal({ ...P, goalWeight: 62 })).toBeNull();
    expect(weeksToGoal({ ...P, age: 80, height: 145, startWeight: 45, goalWeight: 42, activity: 'low' })).toBeNull();
  });
  it('목표 제안은 건강한 최소 체중 아래로 가지 않는다', () => {
    for (let cm = 140; cm <= 200; cm += 3) for (let kg = 35; kg < 150; kg += 1.3) { const k = Math.round(kg * 10) / 10;
      if (bmi(k, cm) >= 18.5 && !noRoom(k, cm)) { const g = goalDefault('lose', k, cm); expect(g).toBeLessThan(k); expect(g).toBeGreaterThanOrEqual(minHealthyWeight(cm)); }
      const u = goalDefault('gain', k, cm); expect(u).toBeGreaterThan(k); expect(u).toBeGreaterThanOrEqual(minHealthyWeight(cm)); }
  });
});
