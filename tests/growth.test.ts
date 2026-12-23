import { describe, expect, it } from 'vitest';
import { BADGES, badgeCounts, checkGrowth, COIN, DAY_MAX, dueOn, earnedOn, loggedDays, MISSIONS, missionsFor, missionsNow, newsLine, restDays, streakNow, streakOf, vegOf, type Grow } from '../src/lib/growth';
import { boxes, boxOf, GIFT_ROOM, has, HORIZON, ITEMS, moveItem, settle, SHELVES, spotFor, TALL } from '../src/data/items';
import { addDays, monday, ymd } from '../src/lib/date';
import type { Eaten, Meal, Profile, Slot } from '../src/lib/types';
const P: Profile = { name: 't', sex: 'female', age: 28, height: 163, startWeight: 62, goalWeight: 56, goal: 'lose', activity: 'light', diet: 'balanced', care: false };
const T = '2026-12-24'; const at = (d: string, h = 12) => { const [y, m, x] = d.split('-').map(Number); return new Date(y, m - 1, x, h); };
const food = (name = '현미밥', kcal = 300, protein = 7): Eaten => ({ id: name, key: name + Math.random(), name, serving: '1', source: 'basic', qty: 1, kcal, carb: 0, protein, fat: 0, sugar: 0, sodium: 0 });
const meal = (...n: string[]): Meal => ({ foods: n.map(x => food(x)) });
const base = (p: Partial<Grow> = {}): Grow => ({ profile: P, meals: {}, workouts: [], weights: {}, water: {}, diary: {}, coins: [{ key: 'welcome', label: '', n: 100, at: 0 }], badges: {}, rests: [], missions: {}, owned: [], rooms: [], room: { wall: 'wall_cream', floor: 'floor_wood', items: [], wear: {}, color: 'yellow' }, ...p });
const work = (date: string, name = '걷기', minutes = 30) => ({ id: date + name, date, name, minutes, kcal: 100 });
/** 줄 것이 없을 때까지 App처럼 되풀이한다 */
const run = (s: Grow, now = at(T)): Grow => { for (let i = 0; i < 5; i++) { const r = checkGrowth(s, now); if (!r) return s; s = { ...s, ...r.patch }; } throw new Error('끝나지 않는다'); };
const got = (s: Grow, day = T) => earnedOn(s.coins, day);
describe('코인', () => {
  it('처음 온 사람에게 100코인과 물건 두 개를 한 번만 준다', () => {
    const s = run(base({ coins: [] })); expect(s.coins.reduce((a, c) => a + c.n, 0)).toBe(100); expect(s.owned).toHaveLength(2); expect(s.room.items).toEqual(GIFT_ROOM); expect(checkGrowth(s, at(T))).toBeNull();
    expect(checkGrowth(base({ profile: null, coins: [] }), at(T))).toBeNull();
  });
  it('첫 기록 10, 한 끼 5를 한 번씩만', () => {
    let s = run(base({ meals: { [T]: { lunch: meal('김밥') } } })); expect(got(s)).toBe(COIN.first + COIN.meal);
    s = run({ ...s, meals: { [T]: { lunch: meal('김밥', '우동') } } }); expect(got(s)).toBe(15); s = run({ ...s, meals: {} }); s = run({ ...s, meals: { [T]: { lunch: meal('김밥') } } }); expect(got(s)).toBe(15);
  });
  it('많이 먹든 적게 먹든, 몸무게가 줄든 늘든 같다', () => {
    const f = (kcal: number, kg: number) => got(run(base({ meals: { [T]: { lunch: { foods: [food('밥', kcal)] } } }, weights: { '2026-12-01': 62, [T]: kg } }))); expect(f(100, 50)).toBe(f(3000, 80));
    expect(JSON.stringify([BADGES, MISSIONS])).not.toMatch(/감량|단식|줄었|적게/);
  });
  it('단식과 몸무게 변화는 규칙이 읽지 않는다', () => { const seen = new Set<string>(); const s = new Proxy(base({ meals: { [T]: { lunch: meal('밥') } } }) as object, { get: (o, k) => { seen.add(String(k)); return Reflect.get(o, k); }, ownKeys: o => Reflect.ownKeys(o) }) as Grow; checkGrowth(s, at(T)); expect([...seen].filter(k => /fast/.test(k))).toEqual([]); });
  it('몸무게는 한 주에 한 번만', () => {
    const w = monday(T); const s = run(base({ weights: { [addDays(w, 2)]: 60, [T]: 60.5 } })); expect(s.coins.filter(c => c.key.startsWith('weight:'))).toHaveLength(1);
  });
  it('하루에 60까지만, 넘친 미션은 다음 날 먼저 준다', () => {
    const w = monday(T); const days = [0, 1, 2, 3].map(i => addDays(w, i)); expect(days[3]).toBe(T);
    const full = { breakfast: meal('시금치나물'), lunch: meal('김치'), dinner: meal('브로콜리'), snack: meal('토마토') };
    let s = run(base({ meals: Object.fromEntries(days.map(d => [d, full])), workouts: days.map(d => work(d)), water: Object.fromEntries(days.map(d => [d, 2500])), diary: Object.fromEntries(days.map(d => [d, { mood: 'good' }])), weights: { [T]: 60 } }));
    expect(got(s)).toBeLessThanOrEqual(DAY_MAX); const wait = missionsNow(s, T).filter(m => m.waiting); expect(wait.length).toBeGreaterThan(0);
    const next = addDays(T, 1); s = run(s, at(next)); expect(got(s, next)).toBeLessThanOrEqual(DAY_MAX); expect(missionsNow(s, next).filter(m => m.waiting).length).toBeLessThan(wait.length);
  });
  it('지난 날짜는 이틀 전까지만', () => {
    const f = (n: number) => got(run(base({ meals: { [addDays(T, -n)]: { lunch: meal('김밥') } } }))); expect(f(1)).toBe(15); expect(f(2)).toBe(15); expect(f(3)).toBe(0); expect(f(-1)).toBe(0);
  });
  it('하루에 다 해도 상한을 넘지 않는다', () => { const s = base({ meals: { [T]: { breakfast: meal('a'), lunch: meal('b'), dinner: meal('c'), snack: meal('d') } }, workouts: [work(T)], water: { [T]: 3000 }, diary: { [T]: { mood: 'good' } }, weights: { [T]: 60 } }); expect(dueOn(s, T).reduce((a, x) => a + x.n, 0)).toBeLessThanOrEqual(DAY_MAX); });
});
describe('연속 기록', () => {
  const set = (...n: number[]) => new Set(n.map(x => addDays(T, -x)));
  it('일주일에 하루는 쉬어도 이어진다', () => { const d = set(1, 2, 4, 5); const r = restDays(d, T); expect(r).toEqual([addDays(T, -3)]); expect(streakOf(d, r, T)).toBe(4); });
  it('같은 주에 이틀 빠지면 새로 시작한다', () => { const d = set(0, 3, 4); expect(restDays(d, T)).toEqual([]); expect(streakOf(d, [], T)).toBe(1); });
  it('어제 빠졌으면 바로 지켜 주고 알린다', () => { const m = Object.fromEntries([2, 3].map(n => [addDays(T, -n), { lunch: meal('밥') }])); const r = checkGrowth(base({ meals: m }), at(T))!; expect(r.patch.rests).toEqual([addDays(T, -1)]); expect(r.news.some(n => n.type === 'rest')).toBe(true); expect(streakNow({ meals: m }, T)).toMatchObject({ n: 2, rested: true, restLeft: false }); });
  it('기록이 없으면 0', () => expect(streakNow({ meals: {} }, T)).toMatchObject({ n: 0, rested: false, restLeft: true }));
});
describe('배지와 미션', () => {
  it('배지 조건마다 값을 센다', () => { const c = badgeCounts(base(), T); for (const b of BADGES) expect(c[b.id], b.id).toBeTypeOf('number'); expect(new Set(BADGES.map(b => b.id)).size).toBe(BADGES.length); });
  it('다시 돌아온 날', () => { const m = (...n: number[]) => Object.fromEntries(n.map(x => [addDays(T, -x), { lunch: meal('밥') }])); expect(badgeCounts(base({ meals: m(0, 9) }), T).back).toBe(1); expect(badgeCounts(base({ meals: m(0, 3) }), T).back).toBe(0); });
  it('한 번 받은 배지는 기록을 지워도 남는다', () => { const s = run(base({ workouts: [work(T)] })); expect(s.badges.move1).toBe(T); expect(run({ ...s, workouts: [] }).badges.move1).toBe(T); });
  it('채소 이름', () => { expect(vegOf('시금치나물')).toBe('시금치'); expect(vegOf('토마토케첩')).toBeUndefined(); expect(vegOf('애호박볶음')).toBe('호박'); expect(vegOf('흰쌀밥')).toBeUndefined(); });
  it('미션은 한 주 내내 같고 세 가지, 30에서 50코인', () => { for (let i = 0; i < 30; i++) { const w = addDays(monday(T), i * 7); const m = missionsFor(w); expect(new Set(m.map(x => x.id)).size).toBe(3); expect(missionsFor(addDays(w, 6)).map(x => x.id)).toEqual(m.map(x => x.id)); for (const x of m) { expect(x.coin).toBeGreaterThanOrEqual(30); expect(x.coin).toBeLessThanOrEqual(50); } } });
  it('보상 보기를 끄면 똑같이 쌓이고 알림만 없다', () => { const s = base({ workouts: [work(T)] }); const on = checkGrowth({ ...s, rewardsOn: true }, at(T))!, off = checkGrowth({ ...s, rewardsOn: false }, at(T))!; expect(off.patch).toEqual(on.patch); expect(on.news.length).toBeGreaterThan(0); expect(off.news).toEqual([]); });
  it('알림 한 줄', () => { const r = checkGrowth(base({ workouts: [work(T)] }), at(T))!; expect(newsLine(r.news)).toContain('배지'); expect(newsLine([])).toBe(''); });
});
describe('마이룸', () => {
  it('상점 물건은 빠짐없이 한 칸에만 있다', () => { for (const i of ITEMS) expect(SHELVES.filter(x => x.test(i)), i.id).toHaveLength(1); expect(new Set(ITEMS.map(i => i.id)).size).toBe(ITEMS.length); expect(has([], 'wall_cream')).toBe(true); expect(has([], 'f_sofa')).toBe(false); });
  it('벽 물건은 벽에, 가구는 바닥에만', () => { expect(settle({ id: 'w_clock', x: 0.5, y: 0.95 }, []).y).toBeLessThan(HORIZON); expect(settle({ id: 'f_sofa', x: 0.5, y: 0.1 }, []).y).toBeGreaterThan(HORIZON); });
  const table = { id: 'f_table', x: 0.5, y: 0.8 }; const above = boxOf(table, 0)!.y / TALL - 0.03; const radio = settle({ id: 's_radio', x: 0.5, y: above }, [table]);
  it('소품은 탁자 위에 붙고 탁자보다 앞에 그린다', () => { expect(radio.y).toBeLessThan(0.8); expect(boxes([radio, table]).map(x => x.item.id)).toEqual(['f_table', 's_radio']); expect(settle({ id: 's_radio', x: 0.05, y: 0.3 }, [table]).y).toBeGreaterThan(HORIZON); });
  it('탁자를 옮기면 위에 올린 소품도 같이 간다', () => { const [r, t] = moveItem([radio, table], { ...table, x: 0.3, y: 0.7 }); expect(t.x).toBeCloseTo(0.3); expect(r.x).toBeCloseTo(0.3); expect(boxes([r, t]).map(x => x.item.id)).toEqual(['f_table', 's_radio']); expect(r.y).toBeLessThan(t.y); });
  it('살짝 떠 있던 소품도 선반과 함께 움직인다', () => { const shelf = { id: 'w_shelf', x: 0.27, y: 0.3 }; const out = moveItem([shelf, { id: 's_plant', x: 0.16, y: 0.26 }], { ...shelf, x: 0.66, y: 0.38 }); expect(out[1].x).toBeCloseTo(out[0].x - 0.11); expect(out[1].y).toBeGreaterThan(0.3); expect(out[1].y).toBeLessThan(0.4); });
  it('탁자를 치우면 소품이 바닥으로 내려온다', () => { const b = boxes([{ ...radio, y: 0.35 }])[0]; expect((b.y + b.h) / TALL).toBeGreaterThan(HORIZON); });
  it('물건을 모두 사서 놓아도 방 안에 있다', () => { let all = GIFT_ROOM; for (const i of ITEMS.filter(x => x.place)) { const p = spotFor(i.id, all); all = [...all.filter(q => q.id !== i.id), p]; expect(p.x).toBeGreaterThan(0); expect(p.x).toBeLessThan(1); expect(p.y).toBeLessThanOrEqual(1); } });
});
/** 경제 계산: 규칙을 그대로 돌려 여러 사용자의 하루하루를 흉내 낸다 */
export function simulate(kind: 'light' | 'normal' | 'heavy', weeks: number) {
  interface Plan { days: number[]; meals: number; move: number[]; water: number[]; diary: number[]; weigh: boolean }
  const plan = ({ light: { days: [0, 2, 4], meals: 1, move: [2], water: [], diary: [], weigh: false }, normal: { days: [0, 1, 2, 3, 5], meals: 3, move: [1, 3], water: [0, 1, 3], diary: [3], weigh: true }, heavy: { days: [0, 1, 2, 3, 4, 5, 6], meals: 3, move: [0, 1, 3, 5], water: [0, 1, 2, 3, 4, 5, 6], diary: [0, 2, 4, 6], weigh: true } } as Record<string, Plan>)[kind];
  const NAMES = ['김치찌개', '시금치나물', '닭가슴살', '현미밥', '두부', '샐러드', '우동', '바나나', '연어', '버섯볶음', '달걀']; let s = base({ coins: [] }); const start = '2026-01-05'; const total: number[] = [];
  for (let i = 0; i < weeks * 7; i++) {
    const d = addDays(start, i), w = i % 7; const n = { ...s, meals: { ...s.meals }, water: { ...s.water }, diary: { ...s.diary }, weights: { ...s.weights } };
    if (plan.days.includes(w)) n.meals[d] = Object.fromEntries((['lunch', 'dinner', 'breakfast'] as Slot[]).slice(0, plan.meals).map((x, k) => [x, { foods: [food(NAMES[(i * 3 + k * 2) % NAMES.length], 400, 25)] }]));
    if (plan.move.includes(w)) n.workouts = [...n.workouts, work(d)]; if (plan.water.includes(w)) n.water[d] = 2500; if (plan.diary.includes(w)) n.diary[d] = { mood: 'good' }; if (plan.weigh && w === 0) n.weights[d] = 62;
    s = run(n, at(d, 21)); expect(earnedOn(s.coins, d)).toBeLessThanOrEqual(DAY_MAX); if (w === 6) total.push(s.coins.reduce((a, c) => a + c.n, 0));
  }
  return total;
}
it('보통 사용자는 첫 주에 두 가지 넘게 사고, 다섯 달쯤 모을 것이 남는다', () => {
  const all = ITEMS.reduce((a, i) => a + i.price, 0); const rows = (['light', 'normal', 'heavy'] as const).map(k => { const t = simulate(k, 12); const week = Math.round((t[11] - 100) / 12); return { k, first: t[0], week, weeks: Math.ceil((all - 100) / week) }; });
  console.log(JSON.stringify({ all, count: ITEMS.filter(i => i.price).length, rows })); const n = rows[1]; expect(n.first).toBeGreaterThan(200); expect(n.weeks).toBeGreaterThan(20); expect(n.weeks).toBeLessThan(40);
});
it('일 년 치 기록에서도 빠르다', () => {
  const days = Array.from({ length: 365 }, (_, i) => addDays(T, -i)); const s = base({ meals: Object.fromEntries(days.map(d => [d, { breakfast: meal('a', 'b'), lunch: meal('c', 'd', 'e'), dinner: meal('f', 'g') }])), weights: Object.fromEntries(days.map(d => [d, 60])), water: Object.fromEntries(days.map(d => [d, 2000])) });
  const t = Date.now(); checkGrowth(s, at(T)); console.log('일 년 치', Date.now() - t, 'ms'); expect(loggedDays(s).size).toBe(365); expect(ymd(at(T))).toBe(T);
});
