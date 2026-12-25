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
  const k = { 'x-admin-key': 'k'.repeat(16) }; const adm = (m, p) => go(m, '/admin/api/' + p, '', undefined, k); assert.equal((await go('GET', '/admin/api/summary', '', undefined, { 'x-admin-key': 'wrong' })).status, 401);
  const sum = (await adm('GET', 'summary')).body; assert.deepEqual(sum.ai.days, []); assert.equal(sum.reported, 1); assert.equal(sum.hidden, 1); assert.ok(sum.bytes > 0); const it = (await adm('GET', 'items?view=reported')).body.items; assert.equal(it.length, 1); assert.equal(it[0].reports.length, 3); assert.equal((await adm('GET', `items/${id}/photo`)).status, 200); assert.equal((await go('GET', `/admin/api/items/${id}/photo`, '')).status, 401);
  await adm('POST', `items/${id}/restore`); assert.equal((await find(U(9), '신고대상')).length, 1); assert.equal((await find(U(6), '신고대상')).length, 0); assert.equal((await adm('GET', 'items?view=reported')).body.items.length, 0);
  await adm('POST', `items/${id}/hide`); assert.equal((await find(U(9), '신고대상')).length, 0); assert.equal((await adm('GET', 'items?view=hidden')).body.items.length, 1);
  const who = it[0].author; await adm('POST', `items/${id}/restore`); await adm('POST', `authors/${who}/ban`); assert.equal((await find(U(9), '신고대상')).length, 0); assert.equal((await go('POST', '/v1/shared', U(5), { title: '또 공유', foods: [food] })).status, 403); await adm('POST', `authors/${who}/unban`); assert.equal((await go('POST', '/v1/shared', U(5), { title: '또 공유', foods: [food] })).status, 200);
  await adm('POST', `items/${id}/delete`); assert.equal((await adm('GET', 'items?view=all&q=' + encodeURIComponent('신고대상'))).body.items.length, 0); assert.equal((await adm('GET', 'items?view=x')).status, 400);
});
test('내 것만 지울 수 있고, 하루 횟수를 넘으면 막는다', async () => {
  const [x] = await find(U(1), '왕뚜껑'); assert.equal((await go('DELETE', '/v1/shared/' + x.id, U(2))).status, 404); assert.equal((await go('DELETE', '/v1/shared', U(1))).status, 200); assert.equal((await find(U(2), '왕뚜껑')).length, 0); assert.equal((await find(U(2), "%")).length, 0);
  let last; for (let i = 0; i < 6; i++) last = await go('POST', '/v1/shared', U(10), { title: '반복' + i, foods: [food] }); assert.equal(last.status, 429);
});
test('AI 답변을 신고하고 운영자가 확인한다', async () => {
  const k = { 'x-admin-key': 'k'.repeat(16) }; assert.equal((await go('POST', '/v1/ai-report', U(30), { kind: 'x', reason: 'a', text: 'b' })).status, 400); assert.equal((await go('POST', '/v1/ai-report', 'x', { kind: 'coach', reason: 'a', text: 'b' })).status, 401);
  assert.equal((await go('POST', '/v1/ai-report', U(30), { kind: 'coach', reason: '사실과 달라요', text: '이상한 답' })).status, 200); const items = (await go('GET', '/admin/api/ai', '', undefined, k)).body.items; assert.equal(items.length, 1); assert.equal(items[0].body, '이상한 답'); assert.ok(!JSON.stringify(items).includes(U(30)));
  assert.equal((await go('GET', '/admin/api/ai', '')).status, 401); assert.equal((await go('GET', '/admin/api/summary', '', undefined, k)).body.flags, 1); await go('POST', `/admin/api/ai/${items[0].id}/done`, '', undefined, k); assert.equal((await go('GET', '/admin/api/ai', '', undefined, k)).body.items.length, 0);
});
test('관리자 키를 10번 틀리면 막는다', async () => { let last; for (let i = 0; i < 12; i++) last = await go('GET', '/admin/api/summary', '', undefined, { 'x-admin-key': 'no' }); assert.equal(last.status, 429); assert.equal((await go('GET', '/admin/api/summary', '', undefined, { 'x-admin-key': 'k'.repeat(16) })).status, 429); const p = await fetch(base + '/admin', { headers: { connection: 'close' } }); assert.equal(p.status, 200); assert.match(p.headers.get('content-security-policy'), /script-src 'self'/); await p.text(); });
test('AI 사용량은 하루 합계로만 쌓는다', async () => { const s = await createShared(new PGlite()); for (let i = 0; i < 2; i++) await s.addUsage({ model: 'm', paid: false, tin: 100, tout: 50 }); assert.deepEqual(await s.usage(), [{ model: 'm', calls: 2, tin: 200, tout: 100, days: 1 }]); });
test('서버가 다시 켜져도 하루 전체 AI 한도를 이어서 센다', async () => {
  await db.query('delete from ai_usage'); await db.query(`insert into ai_usage (day, model, paid, calls) values ((now() at time zone 'Asia/Seoul')::date - 1, 'm', false, 50)`);
  await shared.addUsage({ model: 'm', paid: false, tin: 1, tout: 1 }); await shared.addUsage({ model: 'n', paid: false, tin: 1, tout: 1 }); await shared.addUsage({ model: 'm', paid: true, tin: 1, tout: 1 });
  const spent = await shared.spent(); assert.equal(spent.free, 2); assert.equal(spent.paid, 1); assert.equal(spent.day, new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10));
  const ask = async spent => { const t = createApp({ ai: async () => '좋아요', isPlus: async () => false, foods: async () => [], spent, limits: { total: 2 } }).listen(0); const r = await fetch(`http://127.0.0.1:${t.address().port}/v1/coach`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user-id': U(1), connection: 'close' }, body: JSON.stringify({ messages: [{ role: 'user', text: '안녕' }] }) }); t.close(); return r.status; };
  assert.equal(await ask(spent), 429); assert.equal(await ask({ ...spent, day: '2000-01-01' }), 200);
});
