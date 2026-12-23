import { describe, expect, it, vi } from 'vitest';
vi.mock('../src/store', () => ({ uid: () => 'x', useStore: { getState: () => ({ myFoods: [], recent: [], userId: '' }) } })); vi.mock('../src/services/api', () => ({ call: vi.fn(), ApiError: Error })); vi.mock('../src/config', () => ({ config: {} }));
import { cleanCode, labelDoubt, localCode, perOne } from '../src/services/barcode';
const v = { kcal: 200, carb: 20, protein: 5, fat: 10, sugar: 8, sodium: 100 }; const l = { ...v, basis: 'total' as const, unitAmount: null, totalAmount: 120, measure: 'g' as const, pieces: 1 };
describe('바코드', () => {
  it('검사 숫자가 맞는 번호만 받는다', () => { expect(cleanCode('8801043015653')).toBe('8801043015653'); expect(cleanCode('8801043015654')).toBe(''); expect(cleanCode('036000291452')).toBe('0036000291452'); expect(cleanCode('96385074')).toBe('96385074'); expect(cleanCode('0')).toBe(''); });
  it('줄인 UPC-E를 편다', () => { expect(cleanCode('04252614', 'upc_e')).toBe('0042100005264'); expect(cleanCode('04252615', 'upc_e')).toBe(''); });
  it('매장 번호를 가린다', () => { expect(localCode('2100000000005')).toBe(true); expect(localCode('8801043015653')).toBe(false); });
});
describe('영양성분표를 한 개 기준으로', () => {
  it('총 내용량당', () => { expect(perOne(l)).toMatchObject({ serving: '1개 120g', kcal: 200 }); expect(perOne({ ...l, totalAmount: 500, pieces: 10, kcal: 2000 })).toMatchObject({ serving: '1개 50g', kcal: 200, carb: 2 }); expect(perOne({ ...l, totalAmount: null })).toBeNull(); });
  it('1회 분량당', () => { const u = { ...l, basis: 'unit' as const, unitAmount: 30 }; expect(perOne({ ...u, totalAmount: 60 })).toMatchObject({ serving: '1개 60g', kcal: 400 }); expect(perOne({ ...u, totalAmount: 300 })).toMatchObject({ serving: '1회 30g', kcal: 200 }); expect(perOne({ ...u, totalAmount: null })).toMatchObject({ serving: '1회 30g' }); expect(perOne({ ...u, totalAmount: 300, pieces: 10 })).toMatchObject({ serving: '1개 30g', kcal: 200 }); });
  it('100g당', () => { const p = { ...l, basis: 'per100' as const }; expect(perOne({ ...p, totalAmount: 250 })).toMatchObject({ serving: '1개 250g', kcal: 500 }); expect(perOne({ ...p, totalAmount: 1000, measure: 'ml' })).toMatchObject({ serving: '100ml', kcal: 200 }); expect(perOne({ ...p, totalAmount: null })).toMatchObject({ serving: '100g' }); });
  it('안 맞는 숫자를 알려준다', () => { expect(labelDoubt(v)).toBe(''); expect(labelDoubt({ ...v, kcal: 20 })).toContain('맞지'); expect(labelDoubt({ ...v, sugar: 30 })).toContain('당류'); });
});
