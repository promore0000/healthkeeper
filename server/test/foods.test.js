import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm'; import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js'; import { createFoodbank, maker, portion, shapeRow } from '../src/foodbank.js'; import '../admin/csv.js';
const db = new PGlite({ extensions: { pg_trgm } }), shared = await createShared(db), bank = await createFoodbank(db), K = 'k'.repeat(16);
const s = createApp({ ai: async () => '', isPlus: async () => false, foods: q => bank.find(q), shared, bank, adminKey: K }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const adm = async (body, key = K) => { const r = await fetch(base + '/admin/api/foods', { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', 'x-admin-key': key, connection: 'close' }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
const find = async q => (await (await fetch(`${base}/v1/foods?q=${encodeURIComponent(q)}`, { headers: { connection: 'close' } })).json()).foods;
const D = (code, name, origin, base, kcal, ref, brand = '') => [code, name, origin, base, kcal, '6.47', '4.70', '0.47', '3.54', '329', ref, '해당없음', brand];
const P = (code, name, kcal, ref, w, brand) => [code, name, '', '100g', kcal, '60', '8', '16', '4', '1,500', ref, w, brand];
test('1회 분량으로 바꾼다', () => {
  const x = shapeRow('D', D('D4', '가오리_회무침', '4', '100ml', '47', '270ml')); assert.equal(x.name, '가오리(회무침)'); assert.equal(x.serving, '1인분 270ml'); assert.equal(x.kcal, 127); assert.equal(x.sodium, 888); assert.equal(x.carb, 17.5);
  const c = shapeRow('P', P('P1', '왕뚜껑', '430', '80g', '110g', '(주)팔도')); assert.equal(c.serving, '1개 110g'); assert.equal(c.brand, '팔도'); assert.equal(c.kcal, 473); assert.equal(c.sodium, 1650);
  assert.equal(maker('㈜빙그레 논산공장'), '빙그레'); assert.equal(maker('농심 제2공장'), '농심'); assert.equal(maker('만두공장'), '만두공장'); assert.equal(maker('(주)빙그레김해공장'), '빙그레'); assert.equal(maker('농심안양2공장'), '농심'); assert.equal(maker('오뚜기제2공장'), '오뚜기'); assert.equal(maker('해당없음'), '');
  assert.deepEqual(portion('P', { n: 100, u: 'g' }, '30g', '1.5kg'), { n: 30, u: 'g', t: '1회' }); assert.deepEqual(portion('R', { n: 100, u: 'g' }, '', ''), { n: 100, u: 'g', t: '' });
  assert.equal(shapeRow('D', D('D', '이상함', '1', '100g', '4700', '100g')), null); assert.equal(shapeRow('D', D('D', '값없음', '1', '100g', '', '100g')), null); assert.equal(shapeRow('P', P('P', '틀림', '20', '', '', '')), null);
});
test('관리자만 넣고, 넣은 음식을 찾는다', async () => {
  const rows = [D('D3', '김치찌개', '3', '100g', '60', '400g'), D('D4', '김치찌개', '4', '100g', '55', '400g'), D('D5', '돼지고기 김치찌개', '4', '100g', '70', '400g')];
  assert.equal((await adm({ kind: 'D', run: 1, rows }, 'x')).status, 401); assert.equal((await adm({ kind: 'X', run: 1, rows })).status, 400); assert.equal((await adm({ kind: 'D', run: 1, rows })).body.n, 3); assert.equal((await adm({ kind: 'D', run: 1, done: true })).body.n, 3);
  await adm({ kind: 'P', run: 1, rows: [P('P1', '신라면', '420', '', '120g', '(주)농심'), P('P2', '김치찌개라면', '430', '', '120g', '㈜농심'), P('P2', '김치찌개라면', '430', '', '120g', '㈜농심')] }); await adm({ kind: 'P', run: 1, done: true });
  assert.deepEqual((await find('김치 찌개')).map(f => f.name), ['김치찌개', '김치찌개라면', '돼지고기 김치찌개']); assert.equal((await find('김치찌개'))[0].kcal, 240);
  assert.equal((await find('농심 신라면'))[0].brand, '농심'); assert.equal((await find('신라면농심')).length, 1); assert.equal((await find('농심신라')).length, 1); assert.equal((await find('%%')).length, 0); assert.equal((await find("';--")).length, 0);
});
test('새 자료로 바꾸고, 잘린 파일은 막는다', async () => {
  assert.equal((await adm({ kind: 'D', run: 2, done: true })).status, 409); await adm({ kind: 'D', run: 2, rows: [D('D3', '김치찌개', '3', '100g', '65', '400g')] }); assert.equal((await adm({ kind: 'D', run: 2, done: true })).body.n, 1); assert.equal((await find('김치찌개'))[0].kcal, 260); assert.equal((await find('돼지고기')).length, 0);
  const { sets } = (await adm()).body; assert.deepEqual(sets.map(x => x.n), [1, 2, 0, 0]);
});
test('원재료 두 파일은 서로 지우지 않는다', async () => {
  const R = (code, name) => [code, name, '', '100g', '80', '3', '12', '2', '0', '200', '', '', '', '국립수산과학원(표준수산물성분표)']; assert.equal(shapeRow('RS', R('R2', '홍합류_참담치(홍합)_육_생것_수입_평균')).name, '참담치(홍합), 육, 생것, 수입');
  assert.equal(rawKind('농촌진흥청_국립식량과학원_통합식품영양성분정보.csv', [R('R2', 'x')]), 'RA'); assert.equal(rawKind('해양수산부_국립수산과학원.csv'.normalize('NFD'), []), 'RS'); assert.equal(rawKind('data.csv', [R('R2', 'x')]), 'RS'); assert.equal(rawKind('data.csv', []), 'RA');
  await adm({ kind: 'RA', run: 5, rows: [R('R1', '사과_부사_생것')] }); assert.equal((await adm({ kind: 'RA', run: 5, done: true })).status, 200); await adm({ kind: 'RS', run: 6, rows: [R('R2', '홍합류_참담치(홍합)_육_생것')] }); assert.equal((await adm({ kind: 'RS', run: 6, done: true })).status, 200);
  assert.equal((await find('사과'))[0].name, '사과, 부사, 생것'); assert.equal((await find('홍합 생것')).length, 1); assert.deepEqual((await adm()).body.sets.map(x => x.n), [1, 2, 1, 1]);
});
test('같은 상품은 한 번만, 1인분을 아는 음식을 먼저', async () => {
  await adm({ kind: 'P', run: 9, rows: [P('P1', '메로나', '160', '100g', '75g', '(주)빙그레'), P('P2', '메로나', '160', '100g', '75g', '(주)빙그레김해공장'), P('P3', '메로나', '160', '100g', '', '(주)빙그레')].map(r => { const x = [...r]; x[6] = '1'; x[7] = '6'; return x; }) });
  assert.deepEqual((await find('메로나')).map(f => [f.brand, f.serving, f.kcal]), [['빙그레', '1개 75g', 120]]);
  await adm({ kind: 'D', run: 9, rows: [D('D3', '비빔밥', '3', '100g', '142', '100g'), D('D4', '비빔밥', '4', '100g', '140', '400g')] }); assert.deepEqual((await find('비빔밥')).map(f => f.serving), ['1인분 400g']);
});
test('CSV를 조각내어 읽어도 칸이 어긋나지 않는다', async () => {
  const head = '식품코드,식품명,식품기원코드,영양성분함량기준량,에너지(kcal),수분(g),단백질(g),지방(g),탄수화물(g),당류(g),나트륨(mg),1인(회)분량 참고량,식품중량,업체명\r\n'; const body = 'D1,"국, ""매운"" 국",1,100g,50,80,3,2,5,1,300,250g,해당없음,\r\nD2,김밥,3,100g,180,50,6,5,28,2,400,230g,,가게';
  const euc = Uint8Array.from([0xbd, 0xc4, 0xc7, 0xb0, 0xc4, 0xda, 0xb5, 0xe5]); assert.equal(new TextDecoder('euc-kr').decode(euc), '식품코드');
  for (const n of [1, 7, 64, 1 << 20]) { const got = []; await readFoods(new Blob(['\ufeff' + head + body]), async r => { got.push(...r); }, n); assert.equal(got.length, 2); assert.equal(got[0][1], '국, "매운" 국'); assert.deepEqual(got[1], ['D2', '김밥', '3', '100g', '180', '28', '6', '5', '2', '400', '230g', '', '가게', '']); }
  await assert.rejects(readFoods(new Blob(['이름,나이\n가,1']), async () => {}), /파일이 아니에요/);
});
