import { measure } from './amount';
import { addDays, label, ymd } from './date';
import type { Eaten, Food, Meal, Slot } from './types';
type Meals = Record<string, Partial<Record<Slot, Meal>>>;
const ORDER: Slot[] = ['breakfast', 'lunch', 'snack', 'dinner'];
const flat = (s = '') => s.normalize('NFC').toLowerCase().replace(/\(주\)|㈜|주식회사/g, '').replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ%.]/g, '');
/** 자료를 새로 넣으면 id가 바뀌므로 이름과 회사로 같은 음식인지 본다 */
export const foodKey = (f: Pick<Food, 'name' | 'brand'>) => `${flat(f.name)}|${flat(f.brand)}`;
/** 지금 목록에서 바로 이 줄의 음식인지. 이름이 같아도 자료마다 분량과 열량이 다르다 */
export const sameRow = (a: Food, b: Food) => foodKey(a) === foodKey(b) && a.serving === b.serving && a.kcal === b.kcal;
export const isFav = (favs: Food[], f: Food) => { const k = foodKey(f); return favs.some(x => foodKey(x) === k); };
/** 기록할 때만 쓰는 값(key, qty)은 떼고 음식 정보만 남긴다 */
export const plain = (f: Food): Food => { const { key: _k, qty: _q, ...r } = f as Eaten; return r; };
export const toggleFav = (favs: Food[], f: Food) => (isFav(favs, f) ? favs.filter(x => foodKey(x) !== foodKey(f)) : [plain(f), ...favs]);

/** 음식마다 가장 최근에 먹은 기록 */
export function lastEaten(meals: Meals): Map<string, Eaten> {
  const m = new Map<string, Eaten>();
  for (const d of Object.keys(meals).sort().reverse()) for (const s of [...ORDER].reverse()) for (const f of [...(meals[d]?.[s]?.foods ?? [])].reverse()) { const k = foodKey(f); if (!m.has(k)) m.set(k, f); }
  return m;
}
/** 지난번에 먹은 양을 이 자료의 1회 분량으로 바꾼다. 분량을 서로 비교할 수 없으면 1 */
export function usualQty(last: Map<string, Eaten>, f: Food): number {
  const o = last.get(foodKey(f)); if (!o) return 1;
  const a = measure(o.serving), b = measure(f.serving); const q = a && b && a.u === b.u ? (o.qty * a.n) / b.n : o.serving === f.serving ? o.qty : 1;
  const r = Math.round(q * 1e4) / 1e4; return r > 0 && r <= 50 ? r : 1;
}
/** 이 끼니에 두 번 넘게 먹은 음식. 최근에 먹은 것에 무게를 더 둔다 */
export function frequent(meals: Meals, slot: Slot, date: string, n = 4, days = 60): Food[] {
  const m = new Map<string, { f: Food; n: number; p: number }>();
  for (let i = 0; i < days; i++) {
    const seen = new Set<string>();
    for (const f of meals[addDays(date, -i)]?.[slot]?.foods ?? []) { const k = foodKey(f); if (seen.has(k)) continue; seen.add(k); const x = m.get(k) ?? { f: plain(f), n: 0, p: 0 }; x.n++; x.p += 0.96 ** i; m.set(k, x); }
  }
  return [...m.values()].filter(x => x.n > 1).sort((a, b) => b.p - a.p).slice(0, n).map(x => x.f);
}
/** 최근 먹은 음식. 저장해 둔 목록에 지난 기록을 이어 붙인다 */
export function recents(saved: Food[], last: Map<string, Eaten>, n = 20): Food[] {
  const seen = new Set<string>(), out: Food[] = [];
  for (const f of [...saved, ...last.values()]) { const k = foodKey(f); if (seen.has(k)) continue; seen.add(k); out.push(plain(f)); if (out.length >= n) break; }
  return out;
}
export interface Past { date: string; slot: Slot; foods: Eaten[] }
/** 지난 며칠의 같은 끼니. 최근 것부터 */
export const pastMeals = (meals: Meals, slot: Slot, date: string, days = 7): Past[] => Array.from({ length: days }, (_, i) => addDays(date, -i - 1)).flatMap(d => { const foods = meals[d]?.[slot]?.foods ?? []; return foods.length ? [{ date: d, slot, foods }] : []; });
/** 어제, 그제, 이번 한 주 안은 요일, 그보다 멀면 날짜 */
export const dayWord = (d: string, today = ymd()) => (d === today ? '오늘' : d === addDays(today, -1) ? '어제' : d === addDays(today, -2) ? '그제' : d < today && d > addDays(today, -7) ? label(d).split(' ')[2] : label(d).split(' ').slice(0, 2).join(' '));
export const namesOf = (foods: Pick<Food, 'name'>[], n = 2) => foods.slice(0, n).map(f => f.name).join(', ') + (foods.length > n ? ` 외 ${foods.length - n}개` : '');
/** 뺀 음식을 있던 자리에 되돌린다. 마지막 음식을 빼면 끼니가 통째로 지워지므로 시간도 되살린다 */
export const putBack = (now: Meal, before: Meal, key: string): Meal => {
  const i = before.foods.findIndex(f => f.key === key); if (i < 0 || now.foods.some(f => f.key === key)) return now;
  const foods = [...now.foods]; foods.splice(Math.min(i, foods.length), 0, before.foods[i]); return { ...now, time: now.time ?? before.time, foods };
};

export type Filter = 'all' | 'public' | 'noshare';
export const FILTERS: { id: Filter; name: string }[] = [{ id: 'all', name: '전체' }, { id: 'public', name: '식약처 자료' }, { id: 'noshare', name: '사용자 공유 제외' }];
export const filterFoods = (foods: Food[], by: Filter) => (by === 'public' ? foods.filter(f => f.source === 'public') : by === 'noshare' ? foods.filter(f => f.source !== 'shared') : foods);

/** 찾은 음식 보관함. 같은 음식은 한 번만 적어 용량을 줄인다(안드로이드는 한 칸에 2MB까지만 읽는다) */
type Line = [name: string, brand: string, serving: string, kcal: number, carb: number, protein: number, fat: number, sugar: number, sodium: number];
export interface Box { words: [q: string, ids: string[]][]; foods: Record<string, Line> }
export const emptyBox = (): Box => ({ words: [], foods: {} });
export const wordKey = (q: string) => q.trim().replace(/\s+/g, ' ').toLowerCase();
export const MAX_WORDS = 200; const PER_WORD = 30;
export function putBox(b: Box, q: string, foods: Food[]): Box {
  const k = wordKey(q); if (!k || !foods.length) return b;
  const list = foods.slice(0, PER_WORD); const words: Box['words'] = [[k, list.map(f => f.id)], ...b.words.filter(w => w[0] !== k)].slice(0, MAX_WORDS) as Box['words'];
  const all: Box['foods'] = { ...b.foods }; for (const f of list) all[f.id] = [f.name, f.brand ?? '', f.serving, f.kcal, f.carb, f.protein, f.fat, f.sugar, f.sodium];
  const used = new Set(words.flatMap(w => w[1])); return { words, foods: Object.fromEntries(Object.entries(all).filter(([id]) => used.has(id))) };
}
const open = (id: string, l: Line): Food => ({ id, name: l[0], brand: l[1] || undefined, serving: l[2], kcal: l[3], carb: l[4], protein: l[5], fat: l[6], sugar: l[7], sodium: l[8], source: 'public' });
/** 같은 검색어가 없으면 보관한 음식 전체에서 이름과 회사로 찾는다 */
export function getBox(b: Box, q: string, limit = PER_WORD): Food[] {
  const hit = b.words.find(w => w[0] === wordKey(q)); if (hit) return hit[1].flatMap(id => (b.foods[id] ? [open(id, b.foods[id])] : []));
  const parts = wordKey(q).split(' ').map(flat).filter(Boolean); if (parts.join('').length < 2) return [];
  return Object.entries(b.foods).filter(([, l]) => { const t = flat(l[1]) + flat(l[0]) + flat(l[1]); return parts.every(p => t.includes(p)); }).sort((a, c) => a[1][0].length - c[1][0].length).slice(0, limit).map(([id, l]) => open(id, l));
}
