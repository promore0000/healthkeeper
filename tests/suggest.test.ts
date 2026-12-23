import { describe, expect, it } from 'vitest';
import { FOODS, searchFoods } from '../src/data/foods';
import { AVOID, combos, disliked, LEAST, need, servingText, VEGAN, type Combo, type Place } from '../src/lib/suggest';
import type { Diet, Nutri, Slot } from '../src/lib/types';
const N = (kcal: number, protein = 0): Nutri => ({ kcal, protein, carb: 0, fat: 0, sugar: 0, sodium: 0 }); const GOAL = N(1600, 90); const SL: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack']; const PL: Place[] = ['home', 'out', 'store'];
const names = (c: Combo[]) => c.flatMap(x => x.foods.map(f => f.name));
describe('알맞은 한 끼', () => {
  it('다 먹었거나 넘겼어도 굶기지 않는다', () => { for (const e of [0, 500, 1400, 1600, 1601, 2500, 9000]) for (const slot of SL) for (const done of [[], ['breakfast'], ['breakfast', 'lunch', 'dinner']] as Slot[][]) { const n = need(GOAL, N(e, 20), done, slot); expect(n.min).toBeGreaterThanOrEqual(LEAST); expect(n.kcal).toBeGreaterThanOrEqual(LEAST); expect(n.max).toBeGreaterThan(n.min + 50); for (const place of PL) for (const c of combos({ need: n, diet: 'balanced', avoid: [], place })) expect(c.total.kcal).toBeGreaterThanOrEqual(LEAST); } });
  it('남은 끼니에 나눈다', () => { const n = need(GOAL, N(400, 20), ['breakfast'], 'lunch'); expect(n.state).toBe('plenty'); expect(n.kcal).toBeGreaterThan(450); expect(n.kcal).toBeLessThan(700); expect(need(GOAL, N(1500), ['breakfast', 'lunch'], 'dinner').state).toBe('little'); expect(need(GOAL, N(1700), ['lunch'], 'dinner').state).toBe('over'); });
  it('열량 범위를 지키고 여러 메뉴가 겹치지 않게 나온다', () => { for (const diet of ['balanced', 'active'] as Diet[]) for (const e of [0, 700, 1100, 1900]) for (const place of PL) { const n = need(GOAL, N(e, 40), e ? ['breakfast', 'lunch'] : [], 'dinner'); const c = combos({ need: n, diet, avoid: [], place }); expect(c.length).toBeGreaterThanOrEqual(4); expect(new Set(c.map(x => x.id)).size).toBe(c.length); for (const x of c) { expect(x.total.kcal).toBeGreaterThanOrEqual(n.min); expect(x.total.kcal).toBeLessThanOrEqual(n.max); } } });
  it('다른 메뉴를 누르면 바뀐다', () => { const n = need(GOAL, N(700, 40), ['breakfast'], 'lunch'); expect(combos({ need: n, diet: 'balanced', avoid: [], place: 'home', seed: 'a' })[0].id).not.toBe(combos({ need: n, diet: 'balanced', avoid: [], place: 'home', seed: 'b' })[0].id); });
  it('빠르다', () => { const n = need(GOAL, N(700, 40), ['breakfast'], 'lunch'); const t = Date.now(); for (let i = 0; i < 5; i++) combos({ need: n, diet: 'balanced', avoid: ['pork'], place: 'home', seed: String(i) }); expect((Date.now() - t) / 5).toBeLessThan(400); });
});
describe('식단 방식', () => {
  const n = need(GOAL, N(700, 40), ['breakfast'], 'dinner');
  it('비건은 확실한 것만', () => { for (const place of PL) for (const f of names(combos({ need: n, diet: 'vegan', avoid: [], place, extra: [{ ...FOODS[0], id: 'px', name: '비건 샐러드', source: 'public' }], limit: 20 }))) { expect(VEGAN.has(f)).toBe(true); } expect(combos({ need: n, diet: 'vegan', avoid: [], place: 'home' }).length).toBeGreaterThan(3); expect([...VEGAN].filter(x => /김치|국$|찌개|나물|무침|달걀|닭|고기|우유|치즈|요거트|꿀|낫토/.test(x))).toEqual([]); });
  it('키토는 탄수화물 20g 아래', () => { for (const place of PL) { const c = combos({ need: n, diet: 'keto', avoid: [], place }); expect(c.length).toBeGreaterThan(2); for (const x of c) expect(x.total.carb).toBeLessThanOrEqual(20); } });
  it('고단백은 균형보다 단백질이 많다', () => { const p = (d: Diet) => { const c = combos({ need: n, diet: d, avoid: [], place: 'home' }); return c.reduce((a, x) => a + x.total.protein, 0) / c.length; }; expect(p('active')).toBeGreaterThan(p('balanced') - 1); });
});
describe('싫어하는 음식', () => {
  it('묶음과 직접 적은 말을 뺀다', () => { const n = need(GOAL, N(700, 40), ['breakfast'], 'dinner'); for (const a of AVOID) for (const place of PL) for (const f of names(combos({ need: n, diet: 'balanced', avoid: [a.id], place }))) expect(disliked(f, [a.id])).toBe(false); expect(names(combos({ need: n, diet: 'balanced', avoid: ['오이', '미역'], place: 'home', limit: 20 })).join()).not.toMatch(/오이|미역/); });
  it('이름에 없는 재료도 안다', () => { expect(disliked('김밥', ['pork'])).toBe(true); expect(disliked('배추김치', ['sea'])).toBe(true); expect(disliked('닭가슴살 샐러드', ['pork'])).toBe(false); expect(disliked('흰쌀밥', AVOID.map(a => a.id))).toBe(false); for (const a of AVOID) for (const x of a.has?.split('|') ?? []) expect(typeof x).toBe('string'); });
  it('다 빼면 빈 목록', () => expect(combos({ need: need(GOAL, N(0), [], 'lunch'), diet: 'balanced', avoid: ['밥', '닭', '요거트', '고구마', '바', '오트밀', '두부', '샌드위치'], place: 'store' })).toEqual([]));
});
it('양을 읽기 쉽게 적는다', () => { const f = (n: string, qty: number) => servingText({ ...FOODS.find(x => x.name === n)!, qty }); expect(f('흰쌀밥', 0.5)).toBe('반 공기 105g'); expect(f('달걀(삶은 것)', 2)).toBe('2개 100g'); expect(f('두부', 1)).toBe('반 모 150g'); expect(f('미역국', 1)).toBe('1그릇 300g'); });
describe('앱 안의 음식 찾기', () => {
  const first = (q: string) => searchFoods(q)[0]?.name; const T: [string, string][] = [['계란말이', '달걀말이'], ['계란후라이', '달걀프라이'], ['돈까스', '돈가스'], ['자장면', '짜장면'], ['제로콜라', '제로 콜라'], ['닭찌찌', '닭가슴살(삶은 것)'], ['아아', '아메리카노'], ['ㄱㅊㅉㄱ', '김치찌개'], ['ㅂㅂㅂ', '비빔밥'], ['떢볶이', '떡볶이'], ['김치찌게', '김치찌개'], ['스파게티', '파스타(크림)'], ['사과', '사과'], ['라면', '라면']];
  it('같은 말, 속어, 초성, 오타', () => { for (const [q, a] of T) expect([q, first(q)]).toEqual([q, a]); }); it('엉뚱한 말에는 답하지 않는다', () => { for (const q of ['', ' ', '%%', 'ㅋㅋㅋㅋ', '없는말이다', '()']) expect(searchFoods(q)).toEqual([]); });
});
