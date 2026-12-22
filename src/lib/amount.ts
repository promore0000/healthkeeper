import type { Food } from './types';
export type Unit = 'qty' | 'g' | 'kcal';
/** "1개 100g", "1잔 355ml"에서 1회 분량의 무게나 부피를 읽는다 */
export function measure(serving: string): { n: number; u: 'g' | 'ml' } | null {
  const m = serving.match(/(\d+(?:\.\d+)?)\s*(g|ml)(?![a-z])/i); const n = m ? Number(m[1]) : 0;
  return m && n > 0 ? { n, u: m[2].toLowerCase() as 'g' | 'ml' } : null;
}
export const units = (f: Pick<Food, 'serving' | 'kcal'>) => { const m = measure(f.serving); return [...(m ? [{ id: 'g' as Unit, name: m.u }] : []), { id: 'qty' as Unit, name: '인분' }, ...(f.kcal > 0 ? [{ id: 'kcal' as Unit, name: 'kcal' }] : [])]; };
export const toQty = (f: Pick<Food, 'serving' | 'kcal'>, v: number, u: Unit) => (u === 'g' ? v / (measure(f.serving)?.n ?? 1) : u === 'kcal' ? v / (f.kcal || 1) : v);
export const fromQty = (f: Pick<Food, 'serving' | 'kcal'>, q: number, u: Unit) => { const v = u === 'g' ? q * (measure(f.serving)?.n ?? 1) : u === 'kcal' ? q * f.kcal : q; return u === 'qty' ? Math.round(v * 100) / 100 : Math.round(v * 10) / 10; };
export const amountText = (f: Pick<Food, 'serving' | 'kcal'>, q: number) => { const m = measure(f.serving); return m ? `${Math.round(q * m.n * 10) / 10}${m.u}` : `${Math.round(q * 100) / 100}인분`; };
export const okQty = (q: number) => Number.isFinite(q) && q > 0 && q <= 50;
