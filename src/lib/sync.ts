/** 두 기기의 기록을 합친다. 기록을 작은 조각으로 나누고, 마지막으로 맞춘 때의 지문과 견줘 어느 쪽이 바꿨는지 안다 */
import type { Eaten, Meal } from './types';
type Bag = Record<string, unknown>; export type Flat = Record<string, unknown>; export type Prints = Record<string, string>;
/** 날짜나 이름으로 찾는 값 */ const MAPS = ['weights', 'water', 'steps', 'taken', 'condition', 'diary', 'badges', 'missions'];
/** 번호가 있는 목록 */ const LISTS: Record<string, string> = { workouts: 'id', supplements: 'id', fasts: 'id', saved: 'id', routines: 'id', myFoods: 'id', favs: 'id', reminders: 'id', rooms: 'id', coins: 'key', tunes: 'at' };
/** 있고 없음만 뜻이 있는 목록 */ const SETS = ['rests', 'owned', 'avoid', 'gone', 'blocked'];
/** 통째로 하나인 값 */ const ONES = ['profile', 'schedule', 'fast', 'nick', 'room', 'rewardsOn', 'communityOk', 'recent', 'plan'];
export const KEYS = ['meals', ...MAPS, ...Object.keys(LISTS), ...SETS, ...ONES];
const print = (v: unknown) => { const s = JSON.stringify(v) ?? ''; let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return ((b >>> 0) * 2097152 + (a >>> 11)).toString(36); };
/** 서버에 보낼 값만 고른다. 사진은 이 휴대폰에만 있으므로 뺀다 */
export function pack(s: Bag): Bag {
  const o: Bag = {}; for (const k of KEYS) if (k !== 'meals' && s[k] !== undefined) o[k] = s[k];
  const meals: Bag = {}; for (const [d, day] of Object.entries((s.meals ?? {}) as Record<string, Record<string, Meal>>)) for (const [slot, m] of Object.entries(day ?? {})) { if (!m || (!m.foods?.length && !m.memo)) continue; const { photo: _p, ...r } = m; ((meals[d] ??= {}) as Bag)[slot] = r; }
  o.meals = meals; return o;
}
export function flat(b: Bag): Flat {
  const f: Flat = {}; const obj = (v: unknown) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v as Bag) : []); const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  for (const [d, day] of obj(b.meals)) for (const [slot, m] of obj(day)) f[`meals|${d}|${slot}`] = m;
  for (const k of MAPS) for (const [x, v] of obj(b[k])) f[`${k}|${x}`] = v;
  for (const [k, id] of Object.entries(LISTS)) for (const v of arr(b[k])) if (v?.[id] !== undefined) f[`${k}|${v[id]}`] = v;
  for (const k of SETS) for (const v of arr(b[k])) f[`${k}|${v}`] = 1;
  for (const k of ONES) if (b[k] !== undefined) f[k] = b[k];
  return f;
}
export const prints = (f: Flat): Prints => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, print(v)]));
export const same = (a: Prints, b: Prints) => { const x = Object.keys(a); return x.length === Object.keys(b).length && x.every(k => a[k] === b[k]); };
const both = (l: Meal, r: Meal): Meal => ({ ...r, ...l, ...(l.memo || r.memo ? { memo: l.memo && r.memo && l.memo !== r.memo ? `${l.memo}\n${r.memo}` : l.memo || r.memo } : {}), foods: [...l.foods, ...r.foods.filter((x: Eaten) => !l.foods.some(y => y.key === x.key))] });
/** base는 마지막으로 맞춘 지문이다. 한쪽만 바꿨으면 그쪽을, 둘 다 바꿨으면 지운 것보다 고친 것을, 같은 끼니는 음식을 모두 살린다 */
export function merge(base: Prints, local: Flat, remote: Flat, prefer: 'local' | 'remote' = 'local'): Flat {
  const l = prints(local), r = prints(remote), out: Flat = {};
  for (const k of new Set([...Object.keys(remote), ...Object.keys(local)])) {
    let v: unknown;
    if (l[k] === r[k] || r[k] === base[k]) v = local[k]; else if (l[k] === base[k]) v = remote[k];
    else if (l[k] === undefined) v = remote[k]; else if (r[k] === undefined) v = local[k];
    else if (k.startsWith('meals|')) v = both(local[k] as Meal, remote[k] as Meal); else v = prefer === 'local' ? local[k] : remote[k];
    if (v !== undefined) out[k] = v;
  }
  return out;
}
/** 조각을 다시 기록 모양으로. like의 차례를 지키고, 이 휴대폰에만 있는 사진을 되돌려 붙인다 */
export function build(f: Flat, like: Bag = {}): Bag {
  const o: Bag = { meals: {} }; for (const k of MAPS) o[k] = {}; for (const k of [...Object.keys(LISTS), ...SETS]) o[k] = [];
  const order: Record<string, number> = {}; Object.keys(flat(like)).forEach((k, i) => { order[k] = i; });
  for (const k of Object.keys(f).sort((a, b) => (order[a] ?? 1e9) - (order[b] ?? 1e9))) {
    const [head, ...rest] = k.split('|'), x = rest.join('|');
    if (head === 'meals') { const m = o.meals as Record<string, Bag>; (m[rest[0]] ??= {})[rest[1]] = f[k]; }
    else if (SETS.includes(head)) (o[head] as unknown[]).push(x); else if (LISTS[head]) (o[head] as unknown[]).push(f[k]); else if (MAPS.includes(head)) ((o[head] ??= {}) as Bag)[x] = f[k]; else o[head] = f[k];
  }
  (o.coins as { at: number }[]).sort((a, b) => b.at - a.at); (o.fasts as { end: number }[]).sort((a, b) => b.end - a.end);
  for (const [d, day] of Object.entries((like.meals ?? {}) as Record<string, Record<string, Meal>>)) for (const [slot, m] of Object.entries(day ?? {})) { if (!m?.photo) continue; const days = o.meals as Record<string, Record<string, Meal>>; if (days[d]?.[slot]) days[d][slot] = { ...days[d][slot], photo: m.photo }; else if (!m.foods?.length && !m.memo) (days[d] ??= {})[slot] = m; }
  return o;
}
/** 저장소가 깨져 기록이 통째로 빈 것을 '모두 지웠다'고 잘못 읽지 않게 한다 */
export const suspicious = (base: Prints, local: Prints) => { const n = Object.keys(base); return n.length > 40 && n.filter(k => !(k in local)).length > n.length * 0.6; };
/** 샘플 기록을 보고 있다는 표시. 이 값이 있으면 백업하지 않는다 */
export const SAMPLE = 'sample';
/** 표시 없이 다른 기기로 넘어간 샘플도 알아본다. 샘플의 몸 정보를 하나도 고치지 않은 기록이다 */
export const isSample = (p: unknown) => { const x = p as { name?: string; age?: number; height?: number; startWeight?: number; goalWeight?: number } | null | undefined; return !!x && x.name === '지우' && x.age === 28 && x.height === 163 && x.startWeight === 64.2 && x.goalWeight === 58; };
