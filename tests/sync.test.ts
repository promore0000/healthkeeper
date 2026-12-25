import { describe, expect, it } from 'vitest'; import { build, flat, merge, pack, prints, same, suspicious, type Flat } from '../src/lib/sync';
const food = (key: string) => ({ key, id: key, name: key, serving: '1', source: 'mine', qty: 1, kcal: 100, carb: 1, protein: 1, fat: 1, sugar: 0, sodium: 0 });
const day = (over: object = {}) => ({ profile: { name: '가', goalWeight: 50 }, meals: { '2026-12-25': { lunch: { foods: [food('a')], time: '12:00', photo: 'file:///x.jpg' } } }, weights: { '2026-12-25': 60 }, workouts: [{ id: 'w1', date: '2026-12-25', name: '걷기', minutes: 10, kcal: 30 }], coins: [{ key: 'c1', label: '', n: 5, at: 1 }], owned: ['hat'], water: {}, ...over });
const go = (base: object, l: object, r: object, p?: 'local' | 'remote') => build(merge(prints(flat(pack(base as never))), flat(pack(l as never)), flat(pack(r as never)), p), l as never) as any;
describe('기록 합치기', () => {
  it('사진은 보내지 않고 이 휴대폰에는 남긴다', () => { const p = pack(day() as never); expect(JSON.stringify(p)).not.toContain('file:'); const b = build(flat(p), day() as never) as any; expect(b.meals['2026-12-25'].lunch.photo).toBe('file:///x.jpg'); });
  it('사진만 있는 끼니도 사라지지 않는다', () => { const l = day({ meals: { '2026-12-24': { dinner: { foods: [], photo: 'file:///y.jpg' } } } }); expect(go({}, l, day()).meals['2026-12-24'].dinner.photo).toBe('file:///y.jpg'); });
  it('서로 다른 날에 적은 것을 모두 살린다', () => { const m = go(day(), day({ weights: { '2026-12-25': 60, '2026-12-26': 59 } }), day({ water: { '2026-12-26': 500 } })); expect(m.weights['2026-12-26']).toBe(59); expect(m.water['2026-12-26']).toBe(500); });
  it('같은 끼니를 두 기기에서 고치면 음식을 모두 살린다', () => { const mk = (k: string) => day({ meals: { '2026-12-25': { lunch: { foods: [food('a'), food(k)], time: '12:00' } } } }); expect(go(day(), mk('b'), mk('c')).meals['2026-12-25'].lunch.foods.map((f: any) => f.key)).toEqual(['a', 'b', 'c']); });
  it('한쪽에서 지운 것은 지워지고, 다른 쪽에서 고쳤으면 남는다', () => { expect(go(day(), day(), day({ workouts: [] })).workouts).toEqual([]); expect(go(day(), day({ workouts: [] }), day()).workouts).toEqual([]); const e = { id: 'w1', date: '2026-12-25', name: '걷기', minutes: 40, kcal: 120 }; expect(go(day(), day({ workouts: [] }), day({ workouts: [e] })).workouts).toEqual([e]); });
  it('처음 로그인하면 양쪽을 더하고 프로필은 백업을 쓴다', () => { const m = go({}, day({ profile: { name: '새' }, coins: [{ key: 'c2', label: '', n: 1, at: 9 }], owned: ['cap'] }), day(), 'remote'); expect(m.profile.name).toBe('가'); expect(m.coins.map((c: any) => c.key)).toEqual(['c2', 'c1']); expect(m.owned.sort()).toEqual(['cap', 'hat']); });
  it('같은 코인을 두 번 주지 않는다', () => { expect(go({}, day(), day()).coins).toHaveLength(1); });
  it('나눴다 합쳐도 값이 그대로다', () => { const p = pack(day() as never); expect(same(prints(flat(p)), prints(flat(pack(build(flat(p)) as never))))).toBe(true); });
  it('아무 순서로 맞춰도 두 기기가 같아진다', () => {
    let seed = 7; const rnd = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let t = 0; t < 200; t++) {
      const dev = [0, 1].map(() => ({ s: pack(day() as never) as any, base: {} as Record<string, string> })); let server: Flat | null = null;
      const sync = (i: number) => { const d = dev[i], f = flat(d.s), m = server ? merge(d.base, f, server) : f; server = m; d.base = prints(m); d.s = build(m, d.s); };
      sync(0); sync(1); const kept = new Set<string>();
      for (let k = 0; k < 12; k++) { const i = rnd(2), d = dev[i]; const id = 'n' + t + '-' + k; if (rnd(3)) { d.s = { ...d.s, workouts: [...d.s.workouts, { id, date: 'x', name: id, minutes: 1, kcal: 1 }] }; kept.add(id); } else if (d.s.workouts.length) { const x = d.s.workouts[rnd(d.s.workouts.length)]; d.s = { ...d.s, workouts: d.s.workouts.filter((w: any) => w !== x) }; kept.delete(x.id); } if (rnd(2)) sync(i); }
      sync(0); sync(1); sync(0); const ids = dev.map(d => d.s.workouts.map((w: any) => w.id).sort()); expect(ids[0]).toEqual(ids[1]); for (const k of kept) expect(ids[0]).toContain(k);
    }
  });
  it('기록이 통째로 비면 의심한다', () => { const many = Object.fromEntries(Array.from({ length: 60 }, (_, i) => ['weights|' + i, 'x'])); expect(suspicious(many, {})).toBe(true); expect(suspicious(many, many)).toBe(false); expect(suspicious({ a: '1' }, {})).toBe(false); });
});
