import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js'; import { checkProduct, cleanCode, createBarcode, fromOff, linkBank, localCode, shapeLabel } from '../src/barcode.js';
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`; const digit = c => { for (let i = 0; i < 10; i++) if (cleanCode(c + i)) return c + i; };
const RAMEN = digit('880104300001'), BAR = digit('880111100002'), NONE = digit('880222200003'), SLOW = digit('880333300004'), HALF = digit('880444400005');
const off = { product_name: 'Choco Bar', brands: 'Acme, Other', product_quantity: '45', product_quantity_unit: 'g', nutriments: { 'energy-kcal_100g': 500, carbohydrates_100g: 60, proteins_100g: 6, fat_100g: 26, sugars_100g: 50, sodium_100g: 0.2 } };
const ramen = { name: '신라면', brand: '농심', serving: '1개 120g', kcal: 500, carb: 79, protein: 10, fat: 16, sugar: 4, sodium: 1790, source: 'public' };
const asked = []; const json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const fetcher = async (url, o) => {
  asked.push({ url, ua: o.headers?.['user-agent'] });
  if (url.includes('foodsafetykorea')) { const c = url.split('BAR_CD=')[1]; return json({ C005: c === RAMEN ? { total_count: '1', row: [{ BAR_CD: c, PRDLST_NM: '신라면', BSSH_NM: '(주)농심 안양공장', PRMS_DT: '20200101' }], RESULT: { CODE: 'INFO-000' } } : c === HALF ? { row: [{ BAR_CD: c, PRDLST_NM: '없는과자', BSSH_NM: '(주)어디' }], RESULT: { CODE: 'INFO-000' } } : { RESULT: { CODE: 'INFO-200' } } }); }
  if (url.includes(SLOW)) throw new Error('timeout'); return url.includes(BAR) ? json({ status: 1, product: off }) : json({ status: 0 }, 404);
};
const bank = { find: async q => [{ ...ramen, brand: '다른회사', kcal: 1 }, ramen].filter(f => f.name.includes(q.trim())) };
const db = new PGlite(); const shared = await createShared(db); const barcode = await createBarcode(db, { key: 'k', fetcher, perMinute: 100 }); let answer = {}; let seen;
const s = createApp({ ai: async a => { seen = a; return JSON.stringify(answer); }, isPlus: async () => false, foods: async () => [], shared, barcode, bank, adminKey: 'k'.repeat(16), limits: { free: 50 } }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const go = async (m, p, u, b, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', 'x-user-id': u, 'cf-connecting-ip': u, connection: 'close', ...h }, body: b && JSON.stringify(b) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const mine = { name: '우리과자', brand: '우리', serving: '1개 50g', kcal: 250, carb: 30, protein: 3, fat: 13, sugar: 10, sodium: 200 };
test('바코드 검사 숫자와 매장 번호', () => {
  assert.equal(cleanCode('8801043015653').length, 13); assert.equal(cleanCode('8801043015654'), ''); assert.equal(cleanCode('036000291452'), '0036000291452'); assert.equal(cleanCode('96385074'), '96385074'); assert.equal(cleanCode('96385075'), ''); assert.equal(cleanCode('123'), ''); assert.equal(cleanCode('0000000000000'), '');
  assert.ok(localCode('2100000000005')); assert.ok(localCode('9788900000000')); assert.ok(!localCode('8801043015653')); assert.ok(!localCode('0036000291452'));
});
test('상품 값 검사', () => {
  assert.equal(checkProduct(mine).name, '우리과자'); for (const x of [{ kcal: 20 }, { serving: '1개' }, { name: '문의 010-1234-5678' }, { name: '먹토 과자' }, { sugar: 40 }, { serving: '1개 10g' }, { carb: '' }, { carb: 0, protein: 0, fat: 0, sugar: 0 }]) assert.equal(typeof checkProduct({ ...mine, ...x }), 'string', JSON.stringify(x));
  assert.equal(typeof checkProduct({ name: '참소주', serving: '1병 360ml', kcal: 400, carb: 0, protein: 0, fat: 0, sugar: 0, sodium: 0 }), 'object'); assert.equal(typeof checkProduct({ name: '제로콜라', serving: '1개 355ml', kcal: 0, carb: 0, protein: 0, fat: 0, sugar: 0, sodium: 10 }), 'object');
});
test('Open Food Facts 응답을 한 개 기준으로 바꾼다', () => {
  assert.deepEqual(fromOff(off).food, { name: 'Choco Bar', brand: 'Acme', serving: '1개 45g', kcal: 225, carb: 27, protein: 2.7, fat: 11.7, sugar: 22.5, sodium: 90 });
  assert.equal(fromOff({ ...off, nutriments: { 'energy-kcal_100g': 500 } }).food, null); assert.equal(fromOff({ ...off, nutriments: { ...off.nutriments, 'energy-kcal_100g': 50 } }).food, null); assert.equal(fromOff({}), null);
  assert.equal(fromOff({ ...off, product_quantity: 1000, serving_quantity: 30 }).food.serving, '1회 30g'); assert.equal(fromOff({ ...off, product_quantity: undefined }).food.serving, '100g');
});
test('이름과 회사가 모두 맞을 때만 식약처 자료를 잇는다', async () => { assert.equal((await linkBank(bank, '신라면', '(주)농심 안양공장')).kcal, 500); assert.equal((await linkBank(bank, '신라면 120g', '농심')).kcal, 500); assert.equal(await linkBank(bank, '신라면', '삼양식품'), null); assert.equal(await linkBank(null, '신라면', '농심'), null); });
test('찾은 상품은 저장해서 다시 묻지 않는다', async () => {
  const a = await go('GET', '/v1/barcode/' + RAMEN, U(1)); assert.equal(a.body.from, 'public'); assert.equal(a.body.kcal, 500); const n = asked.length; assert.equal((await go('GET', '/v1/barcode/' + RAMEN, U(2))).body.name, '신라면'); assert.equal(asked.length, n);
  const b = await go('GET', '/v1/barcode/' + BAR, U(1)); assert.equal(b.body.from, 'off'); assert.match(asked.at(-1).ua, /^Harukkini\//); const m = asked.length; await go('GET', '/v1/barcode/' + BAR, U(1)); assert.equal(asked.length, m); assert.ok(!asked.some(x => x.url.includes(U(1))));
});
test('없으면 404, 바깥이 답하지 않으면 503, 번호가 틀리면 400', async () => {
  assert.equal((await go('GET', '/v1/barcode/' + NONE, U(1))).status, 404); const n = asked.length; await go('GET', '/v1/barcode/' + NONE, U(1)); assert.equal(asked.length, n);
  const h = await go('GET', '/v1/barcode/' + HALF, U(1)); assert.equal(h.status, 404); assert.equal(h.body.name, '없는과자'); assert.equal(h.body.brand, '어디');
  assert.equal((await go('GET', '/v1/barcode/' + SLOW, U(1))).status, 503); assert.equal((await go('GET', '/v1/barcode/8801043015654', U(1))).status, 400); assert.equal((await go('GET', '/v1/barcode/' + NONE, 'x')).status, 401);
  const k = asked.length; assert.equal((await go('GET', '/v1/barcode/' + digit('210000000000'), U(1))).status, 404); assert.equal(asked.length, k);
});
test('등록하면 다른 사람이 찾고, 공식 자료와 남의 등록은 덮어쓰지 않는다', async () => {
  assert.equal((await go('POST', '/v1/barcode/' + RAMEN, U(1), mine)).status, 409); assert.equal((await go('POST', '/v1/barcode/' + NONE, U(1), { ...mine, kcal: 20 })).status, 400); assert.equal((await go('POST', '/v1/barcode/' + digit('210000000000'), U(1), mine)).status, 400);
  assert.equal((await go('POST', '/v1/barcode/' + NONE, U(1), mine)).status, 200); const r = (await go('GET', '/v1/barcode/' + NONE, U(2))).body; assert.equal(r.from, 'user'); assert.equal(r.mine, false); assert.equal(r.author, undefined);
  assert.equal((await go('POST', '/v1/barcode/' + NONE, U(2), mine)).status, 409); assert.equal((await go('POST', '/v1/barcode/' + NONE, U(1), { ...mine, kcal: 255 })).status, 200); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(1))).body.kcal, 255);
});
test('신고한 사람에게는 바로, 3명이면 모두에게 숨기고 운영자가 처리한다', async () => {
  const k = { 'x-admin-key': 'k'.repeat(16) }; const { id } = (await go('GET', '/v1/barcode/' + NONE, U(9))).body; await go('POST', `/v1/barcode/${id}/report`, U(1), { reason: '내 것' }); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(1))).status, 200);
  for (const n of [2, 2, 3]) await go('POST', `/v1/barcode/${id}/report`, U(n), { reason: '값이 달라요' }); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(2))).status, 404); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(9))).status, 200); await go('POST', `/v1/barcode/${id}/report`, U(4), {}); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(9))).status, 404);
  assert.equal((await go('POST', '/v1/barcode/' + NONE, U(1), mine)).status, 403); assert.equal((await go('GET', '/admin/api/barcodes', '')).status, 401); const it = (await go('GET', '/admin/api/barcodes?view=reported', '', undefined, k)).body.items; assert.equal(it.length, 1); assert.equal(it[0].reports.length, 3);
  await go('POST', `/admin/api/barcodes/${id}/restore`, '', undefined, k); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(9))).status, 200); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(2))).status, 404); assert.equal((await go('GET', '/admin/api/barcodes', '', undefined, k)).body.items.length, 0);
  await shared.ban(it[0].author, true); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(9))).status, 404); assert.equal((await go('POST', '/v1/barcode/' + NONE, U(1), mine)).status, 403); await shared.ban(it[0].author, false);
  await go('POST', `/admin/api/barcodes/${id}/delete`, '', undefined, k); assert.equal((await go('GET', '/admin/api/barcodes?view=all&q=' + NONE, '', undefined, k)).body.items.length, 0);
});
test('내 등록만 지우고, 하루 횟수를 넘으면 막는다', async () => {
  await go('POST', '/v1/barcode/' + NONE, U(5), mine); assert.equal((await go('DELETE', '/v1/barcode/' + NONE, U(6))).status, 404); assert.equal((await go('DELETE', '/v1/barcode/' + NONE, U(5))).status, 200); await go('POST', '/v1/barcode/' + NONE, U(5), mine); await go('DELETE', '/v1/barcode', U(5)); assert.equal((await go('GET', '/v1/barcode/' + NONE, U(6))).status, 404);
  let last; for (let i = 0; i < 21; i++) last = await go('POST', '/v1/barcode/' + NONE, U(7), mine); assert.equal(last.status, 429);
});
test('바깥 자료를 1분에 정한 횟수보다 많이 부르지 않는다', async () => { let n = 0; const b = await createBarcode(new PGlite(), { key: '', perMinute: 2, fetcher: async () => { n++; return json({ status: 0 }, 404); } }); const r = []; for (const c of ['880500000001', '880500000002', '880500000003']) r.push(await b.find(U(1), digit(c), null)); assert.equal(n, 2); assert.equal(r[2].failed, true); });
test('영양성분표: 적힌 값을 그대로, 못 읽은 칸은 비운다', async () => {
  answer = { found: true, name: '새우깡', brand: '농심', basis: 'total', unitAmount: -1, totalAmount: 90, measure: 'g', pieces: 1, kcal: 455, carb: 58, protein: 6, fat: 22, sugar: -1, sodium: 540, note: '' };
  const r = await go('POST', '/v1/label', U(8), { image: '/9j/' + 'A'.repeat(40) }); assert.equal(r.body.sugar, null); assert.equal(r.body.unitAmount, null); assert.equal(r.body.totalAmount, 90); assert.ok(seen.schema.properties.basis.enum.includes('per100')); assert.match(seen.system, /1회 제공량당/);
  assert.equal((await go('POST', '/v1/label', U(8), { image: 'no!' })).status, 400); assert.equal(shapeLabel({ found: true, kcal: -1 }).found, false); const x = shapeLabel({ basis: 'x', kcal: 1e9, pieces: 1e6, measure: 'kg' }); assert.deepEqual([x.basis, x.kcal, x.pieces, x.measure], ['total', 5000, 1, 'g']);
});
