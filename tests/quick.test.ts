import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dayWord, emptyBox, filterFoods, foodKey, frequent, getBox, isFav, lastEaten, MAX_WORDS, pastMeals, putBack, putBox, recents, toggleFav, usualQty } from '../src/lib/quick';
import type { Eaten, Food } from '../src/lib/types';
const disk = vi.hoisted(() => ({ v: {} as Record<string, string> }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async (k: string) => disk.v[k] ?? null, setItem: async (k: string, v: string) => { disk.v[k] = v; }, removeItem: async (k: string) => { delete disk.v[k]; } } }));
vi.mock('../src/config', () => ({ config: { api: 'http://x', demo: false } }));
vi.mock('../src/store', () => ({ useStore: { getState: () => ({ userId: 'u' }), subscribe: () => () => {} } }));
const F = (name: string, o: Partial<Food> = {}): Food => ({ id: name, name, serving: '1인분 200g', kcal: 100, carb: 1, protein: 1, fat: 1, sugar: 0, sodium: 0, source: 'basic', ...o });
const E = (name: string, qty = 1, o: Partial<Food> = {}): Eaten => ({ ...F(name, o), key: name + qty, qty });
describe('같은 음식 알아보기', () => {
  it('id가 달라도 이름과 회사로 안다', () => { expect(foodKey(F('메로나', { id: 'a', brand: '(주)빙그레' }))).toBe(foodKey(F('메로 나', { id: 'b', brand: '빙그레' }))); expect(foodKey(F('두부', { brand: '풀무원' }))).not.toBe(foodKey(F('두부'))); });
  it('즐겨찾기를 넣고 뺀다', () => { const a = toggleFav([], E('김밥', 2)); expect(a[0]).not.toHaveProperty('qty'); expect(isFav(a, F('김밥', { id: 'new' }))).toBe(true); expect(toggleFav(a, F('김밥', { id: 'new' }))).toEqual([]); });
});
describe('내 기록에서 찾기', () => {
  const meals = { '2026-12-20': { breakfast: { foods: [E('밥'), E('국')] } }, '2026-12-21': { breakfast: { foods: [E('밥'), E('빵')] }, dinner: { foods: [E('고기'), E('밥', 0.5)] } }, '2026-12-22': { breakfast: { foods: [E('빵', 2)] } } };
  it('끼니마다 자주 먹는 음식', () => { expect(frequent(meals, 'breakfast', '2026-12-23').map(f => f.name)).toEqual(['빵', '밥']); expect(frequent(meals, 'dinner', '2026-12-23')).toEqual([]); });
  it('지난번 양을 이 자료의 분량으로 바꾼다', () => { const l = lastEaten(meals); expect(usualQty(l, F('밥'))).toBe(0.5); expect(usualQty(l, F('밥', { serving: '100g' }))).toBe(1); expect(usualQty(l, F('밥', { serving: '1공기' }))).toBe(1); expect(usualQty(l, F('빵', { serving: '1개 300ml' }))).toBe(1); expect(usualQty(l, F('없음'))).toBe(1); });
  it('최근 음식은 겹치지 않는다', () => expect(recents([F('밥', { id: 'z' })], lastEaten(meals)).map(f => f.name)).toEqual(['밥', '빵', '고기', '국']));
  it('최근 7일의 같은 끼니', () => { expect(pastMeals(meals, 'breakfast', '2026-12-23').map(p => p.date)).toEqual(['2026-12-22', '2026-12-21', '2026-12-20']); expect(pastMeals(meals, 'breakfast', '2026-12-30')).toEqual([]); expect(dayWord('2026-12-22', '2026-12-23')).toBe('어제'); expect(dayWord('2026-12-31', '2027-01-01')).toBe('어제'); expect(dayWord('2026-12-21', '2026-12-24')).toBe('월요일'); expect(dayWord('2026-12-17', '2026-12-24')).toBe('12월 17일'); });
  it('뺀 음식을 제자리에 되돌린다', () => { const m = { time: '08:00', foods: [E('a'), E('b'), E('c')] }; const back = putBack({ foods: [m.foods[0], m.foods[2]] }, m, 'b1'); expect(back.foods.map(f => f.name)).toEqual(['a', 'b', 'c']); expect(putBack(back, m, 'b1')).toBe(back); expect(putBack({ foods: [] }, m, 'a1').time).toBe('08:00'); });
  it('거르기', () => { const l = [F('a'), F('b', { source: 'public' }), F('c', { source: 'shared' })]; expect(filterFoods(l, 'public').map(f => f.name)).toEqual(['b']); expect(filterFoods(l, 'noshare').length).toBe(2); expect(filterFoods(l, 'all').length).toBe(3); });
});
describe('검색 보관함', () => {
  it('200개까지, 오래된 것부터 지운다', () => { let b = emptyBox(); for (let i = 0; i < 210; i++) b = putBox(b, `음식${i}`, [F(`음식${i}`, { source: 'public' })]); expect(b.words.length).toBe(MAX_WORDS); expect(Object.keys(b.foods).length).toBe(MAX_WORDS); expect(getBox(b, '음식209')[0]).toEqual(F('음식209', { source: 'public', brand: undefined })); });
  it('찾은 적 없는 말도 보관한 음식에서 찾는다', () => { const b = putBox(emptyBox(), '메로나', [F('메로나', { brand: '빙그레' })]); expect(getBox(b, '빙그레 메로').length).toBe(1); expect(getBox(b, '신라면')).toEqual([]); expect(putBox(b, '없음', [])).toBe(b); });
});
describe('쉬던 서버 깨우기', () => {
  beforeEach(() => { vi.useFakeTimers(); disk.v = {}; }); afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });
  const res = (status: number, body: unknown = {}) => ({ ok: status < 400, status, json: async () => body });
  it('502가 이어지다 깨어나면 결과를 주고 보관한다', async () => {
    const { findFoods, savedFoods } = await import('../src/services/foods'); let n = 0; vi.stubGlobal('fetch', vi.fn(async () => (++n < 5 ? res(502) : res(200, { foods: [F('메로나', { source: 'public' })] }))));
    const p = findFoods('메로나'); await vi.advanceTimersByTimeAsync(30000); expect((await p).length).toBe(1); expect(n).toBe(5); expect((await savedFoods('메로나')).length).toBe(1); expect(Object.keys(disk.v).length).toBe(1);
  });
  it('대답이 없으면 끊고 다시 묻는다', async () => {
    const { patient } = await import('../src/services/foods'); let n = 0; vi.stubGlobal('fetch', vi.fn((_u: string, o: { signal: AbortSignal }) => (++n < 3 ? new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('abort')))) : Promise.resolve(res(200, { a: 1 })))));
    const p = patient('/health'); await vi.advanceTimersByTimeAsync(60000); expect(await p).toEqual({ a: 1 });
  });
  it('인터넷이 없으면 빨리 알리고, 계속 502면 80초쯤 뒤에 그만둔다', async () => {
    const { patient } = await import('../src/services/foods'); vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('x'); })); const a = expect(patient('/health')).rejects.toMatchObject({ why: 'offline' }); await vi.advanceTimersByTimeAsync(3000); await a;
    vi.stubGlobal('fetch', vi.fn(async () => res(502))); const b = expect(patient('/health')).rejects.toMatchObject({ why: 'server' }); await vi.advanceTimersByTimeAsync(90000); await b;
  });
  it('검색어가 바뀌면 멈춘다', async () => { const { patient } = await import('../src/services/foods'); const f = vi.fn(async () => res(502)); vi.stubGlobal('fetch', f); const c = new AbortController(); const p = expect(patient('/health', c.signal)).rejects.toBeTruthy(); await vi.advanceTimersByTimeAsync(100); c.abort(); await p; expect(f).toHaveBeenCalledTimes(1); });
});
