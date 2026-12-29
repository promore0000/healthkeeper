import { config } from '../config';
import type { Food, Nutri } from '../lib/types';
import { uid, useStore } from '../store';
import { ApiError, call } from './api';
export const NUTS = [['kcal', '열량', 'kcal'], ['carb', '탄수화물', 'g'], ['protein', '단백질', 'g'], ['fat', '지방', 'g'], ['sugar', '당류', 'g'], ['sodium', '나트륨', 'mg']] as const;
/** off는 Open Food Facts, user는 다른 사용자가 올린 값 */
export type From = 'public' | 'off' | 'user';
export interface Product extends Nutri { id: string; code: string; from: From; mine: boolean; name: string; brand: string; serving: string }
export type Found = { kind: 'mine'; food: Food } | { kind: 'item'; item: Product } | { kind: 'none'; name: string; brand: string };

const digits = (v: string) => v.replace(/\D/g, '');
function check(c: string) { const d = [...c].map(Number), last = d.pop()!; const s = d.reverse().reduce((a, x, i) => a + x * (i % 2 ? 1 : 3), 0); return (10 - s % 10) % 10 === last; }
/** 짧게 줄인 UPC-E를 원래 12자리로 편다 */
function openUpcE(c: string) { const [n, a, b, d, e, f, k, x] = c; const m = k === '0' || k === '1' || k === '2' ? `${a}${b}${k}0000${d}${e}${f}` : k === '3' ? `${a}${b}${d}00000${e}${f}` : k === '4' ? `${a}${b}${d}${e}00000${f}` : `${a}${b}${d}${e}${f}0000${k}`; return n + m + x; }
/** 검사 숫자까지 맞으면 13자리(또는 8자리)로 돌려주고, 아니면 빈 글자 */
export function cleanCode(v: string, type = ''): string {
  const c = digits(v); if (/^0*$/.test(c)) return '';
  if (c.length === 8) { if (!/upc/i.test(type) && check(c)) return c; const o = /^[01]/.test(c) ? openUpcE(c) : ''; return o && check(o) ? '0' + o : ''; }
  return c.length === 12 && check(c) ? '0' + c : c.length === 13 && check(c) ? c : '';
}
/** 매장에서 붙인 번호와 책, 쿠폰. 서버의 localCode와 같다 */
export const localCode = (c: string) => (c.length === 8 ? /^[02]/ : /^(2|02|04|05|97[789]|98|99)/).test(c);
export const spaced = (c: string) => (c.length === 13 ? `${c[0]} ${c.slice(1, 7)} ${c.slice(7)}` : c.length === 8 ? `${c.slice(0, 4)} ${c.slice(4)}` : c);

/** 내 음식 → 서버 순서로 찾는다. 연결이 안 되면 예전에 담았던 같은 상품을 쓴다 */
export async function findProduct(code: string): Promise<Found> {
  const s = useStore.getState(); const mine = s.myFoods.find(f => f.barcode === code) as (Food & { posted?: boolean }) | undefined; if (mine && !mine.posted) return { kind: 'mine', food: mine };
  if (mine) return ask(code).then(r => (r.kind === 'item' && r.item.mine ? r : { kind: 'mine' as const, food: mine }), () => ({ kind: 'mine' as const, food: mine })); // 내가 등록한 상품은 지울 수 있게 등록한 정보를 보여준다
  return ask(code);
}
async function ask(code: string): Promise<Found> {
  const s = useStore.getState(); if (config.demo) return { kind: 'none', name: '', brand: '' };
  const old = () => { const f = s.recent.find(x => x.barcode === code); return f ? { kind: 'mine' as const, food: f } : null; };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 14000);
  try {
    if (!config.api) throw new Error('no api');
    // 없는 상품(404)과 연결 문제를 나눠 보여줘야 해서 call을 쓰지 않는다
    const r = await fetch(`${config.api}/v1/barcode/${code}`, { signal: ctl.signal, headers: { 'x-user-id': s.userId } }); const j = await r.json().catch(() => null);
    if (r.ok && j?.name) return { kind: 'item', item: j as Product }; if (r.status === 404 && j) return { kind: 'none', name: j.name ?? '', brand: j.brand ?? '' };
    const f = old(); if (f) return f; throw new ApiError(r.status === 429 ? 'quota' : 'server', j?.error ?? '지금은 상품을 찾지 못했어요. 잠시 후 다시 해주세요.');
  } catch (e) { if (e instanceof ApiError) throw e; const f = old(); if (f) return f; throw new ApiError('offline', '인터넷 연결을 확인하고 다시 찾아주세요.'); } finally { clearTimeout(t); }
}
/** 정부 자료의 공식 출처. Google Play 정책에 따라 자료를 보여 주는 곳에 링크를 둔다 */
export const GOV = 'https://www.data.go.kr/data/15100070/standard.do';
export const CREDIT: Record<From, string> = { public: '식품의약품안전처 자료', off: 'Open Food Facts 자료(ODbL)', user: '사용자 등록' };
/** credit은 어디서 온 값인지 보여주는 글이다. 기록과 함께 저장된다 */
export const toFood = (p: Product): Food & { credit: string } => ({ id: uid(), name: p.name, brand: p.brand || undefined, barcode: p.code, serving: p.serving, kcal: p.kcal, carb: p.carb, protein: p.protein, fat: p.fat, sugar: p.sugar, sodium: p.sodium, source: p.from === 'user' ? 'shared' : 'public', credit: CREDIT[p.from] });

// ---- 영양성분표 ----
export type Basis = 'total' | 'unit' | 'per100';
type Vals = { [K in keyof Nutri]: number | null };
export interface LabelRead extends Vals { found: boolean; name: string; brand: string; basis: Basis; unitAmount: number | null; totalAmount: number | null; measure: 'g' | 'ml'; pieces: number; note: string }
const r1 = (n: number) => Math.round(n * 10) / 10;
/** 포장에 적힌 값을 한 개 기준으로 바꾼다. 낱개 무게를 모르면 1회 분량이나 100g으로 둔다 */
export function perOne(l: Pick<LabelRead, 'basis' | 'unitAmount' | 'totalAmount' | 'measure' | 'pieces'> & Vals): (Nutri & { serving: string }) | null {
  const total = l.totalAmount ?? 0, unit = l.unitAmount ?? 0, one = total / Math.max(1, l.pieces); let k = 1, n = 100, t = '';
  if (l.basis === 'total') { if (!total) return null; n = one; t = '1개 '; k = 1 / Math.max(1, l.pieces); }
  else if (l.basis === 'unit') { if (!unit) return null; const whole = one > 0 && one <= 600 && one >= unit * 0.98 && one <= unit * 3; n = whole ? one : unit; t = whole ? '1개 ' : '1회 '; k = n / unit; }
  else if (one > 0 && one <= 600) { n = one; t = '1개 '; k = one / 100; }
  const v = (x: number | null, d = 1) => Math.round((x ?? 0) * k * 10 ** d) / 10 ** d;
  return { serving: `${t}${r1(n)}${l.measure}`, kcal: v(l.kcal, 0), carb: v(l.carb), protein: v(l.protein), fat: v(l.fat), sugar: v(l.sugar), sodium: v(l.sodium, 0) };
}
/** 숫자를 잘못 옮겼을 때 알려주는 말. 막지는 않는다 */
export function labelDoubt(l: Vals): string {
  if (l.kcal === null || l.carb === null || l.protein === null || l.fat === null) return ''; if ((l.sugar ?? 0) > l.carb + 1) return '당류가 탄수화물보다 많아요. 숫자를 한 번 더 봐주세요.';
  return l.carb * 4 + l.protein * 4 + l.fat * 9 > l.kcal * 1.6 + 40 || l.protein * 4 + l.fat * 9 > l.kcal * 1.25 + 15 ? '열량과 탄수화물, 단백질, 지방이 서로 맞지 않아요. 숫자를 한 번 더 봐주세요.' : '';
}
export const barcode = {
  label: (image: string) => { if (config.demo) throw new ApiError('preview', '미리보기에서는 성분표를 읽을 수 없어요. 직접 적어주세요.'); return call<LabelRead>('/v1/label', { image }); },
  /** 상품 정보만 올린다. 언제 얼마나 먹었는지는 보내지 않는다 */
  add: (code: string, p: { name: string; brand: string; serving: string } & Vals) => call<{ id: string }>(`/v1/barcode/${code}`, p),
  report: (id: string, reason: string) => call(`/v1/barcode/${id}/report`, { reason }),
  remove: (code: string) => call(`/v1/barcode/${code}`, undefined, undefined, 'DELETE'),
  removeAll: () => call('/v1/barcode', undefined, undefined, 'DELETE'),
};
