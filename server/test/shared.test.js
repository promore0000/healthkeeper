import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js';
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`; const IMG = '/9j/' + 'A'.repeat(40);
const food = { name: '컵라면', serving: '1개 110g', kcal: 480, carb: 70, protein: 9, fat: 18, sugar: 4, sodium: 1600 };
const db = new PGlite(); const shared = await createShared(db); let verdict = { photoOk: true, textOk: true };
const s = createApp({ ai: async () => JSON.stringify(verdict), isPlus: async () => false, foods: async () => [], shared, adminKey: 'k'.repeat(16), limits: { share: 5 } }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const go = async (m, p, u, b, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', 'x-user-id': u, connection: 'close', ...h }, body: b && JSON.stringify(b) }); return { status: r.status, body: r.headers.get('content-type')?.includes('json') ? await r.json() : await r.arrayBuffer() }; };
const find = async (u, q) => (await go('GET', '/v1/shared?q=' + encodeURIComponent(q), u)).body.items;
test('공유하고 다른 사용자가 찾아 쓴다', async () => {
  const a = await go('POST', '/v1/shared', U(1), { title: '왕뚜껑', foods: [food], image: IMG }); assert.equal(a.body.photo, true);
  const [x] = await find(U(2), '왕 뚜껑'); assert.equal(x.title, '왕뚜껑'); assert.equal(x.foods[0].kcal, 480); assert.equal(x.mine, false); assert.ok(!JSON.stringify(x).includes(U(1)));
  assert.equal((await find(U(1), '컵라면'))[0].mine, true); const p = await go('GET', `/v1/shared/${x.id}/photo`, ''); assert.equal(p.status, 200); assert.equal(Buffer.from(p.body).toString('base64').slice(0, 4), '/9j/');
  await go('POST', `/v1/shared/${x.id}/use`, U(2)); await go('POST', `/v1/shared/${x.id}/use`, U(2)); await go('POST', `/v1/shared/${x.id}/use`, U(1)); assert.equal((await find(U(3), '왕뚜껑'))[0].uses, 1);
});
test('부적절한 사진은 빼고, 이상한 값과 연락처는 거절', async () => {
  verdict = { photoOk: false, textOk: true }; const r = await go('POST', '/v1/shared', U(4), { title: '김밥', foods: [food], image: IMG }); assert.equal(r.body.photo, false); assert.match(r.body.note, /사진 없이/);
  verdict = { photoOk: true, textOk: false }; assert.equal((await go('POST', '/v1/shared', U(4), { title: '광고', foods: [food], image: IMG })).status, 400); verdict = { photoOk: true, textOk: true };
  assert.equal((await go('POST', '/v1/shared', U(4), { title: '문의 010-1234-5678', foods: [food] })).status, 400); assert.equal((await go('POST', '/v1/shared', U(4), { title: '이상함', foods: [{ ...food, kcal: 20 }] })).status, 400); assert.equal((await go('POST', '/v1/shared', U(4), { title: '빈 것', foods: [] })).status, 400);
});
test('신고한 사람에게는 바로, 3명이면 모두에게 숨기고 운영자가 되돌린다', async () => {
  const { id } = (await go('POST', '/v1/shared', U(5), { title: '신고대상', foods: [food], image: IMG })).body; await go('POST', `/v1/shared/${id}/report`, U(6), { reason: 'x' }); await go('POST', `/v1/shared/${id}/report`, U(6), { reason: 'x' });
  assert.equal((await find(U(6), '신고대상')).length, 0); assert.equal((await find(U(9), '신고대상')).length, 1); for (const n of [7, 8]) await go('POST', `/v1/shared/${id}/report`, U(n), { reason: 'x' }); assert.equal((await find(U(9), '신고대상')).length, 0); assert.equal((await go('GET', `/v1/shared/${id}/photo`, '')).status, 404);
  assert.equal((await go('GET', '/admin/shared', U(1))).status, 404); const k = { 'x-admin-key': 'k'.repeat(16) }; assert.equal((await go('GET', '/admin/shared', U(1), undefined, k)).body.items.length, 1); await go('POST', `/admin/shared/${id}/restore`, U(1), {}, k); assert.equal((await find(U(9), '신고대상')).length, 1);
});
test('내 것만 지울 수 있고, 하루 횟수를 넘으면 막는다', async () => {
  const [x] = await find(U(1), '왕뚜껑'); assert.equal((await go('DELETE', '/v1/shared/' + x.id, U(2))).status, 404); assert.equal((await go('DELETE', '/v1/shared', U(1))).status, 200); assert.equal((await find(U(2), '왕뚜껑')).length, 0); assert.equal((await find(U(2), "%")).length, 0);
  let last; for (let i = 0; i < 6; i++) last = await go('POST', '/v1/shared', U(10), { title: '반복' + i, foods: [food] }); assert.equal(last.status, 429);
});
