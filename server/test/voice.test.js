import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js'; import { createVoice } from '../src/voice.js';
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`, KEY = { 'x-admin-key': 'k'.repeat(16) }; const db = new PGlite(), shared = await createShared(db), voice = await createVoice(db);
const s = createApp({ ai: async () => { throw new Error('AI를 부르면 안 된다'); }, isPlus: async () => false, foods: async () => [], shared, voice, adminKey: 'k'.repeat(16) }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const go = async (m, p, u, b, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', 'x-user-id': u, connection: 'close', ...h }, body: b && JSON.stringify(b) }); return { status: r.status, body: await r.json().catch(() => ({})) }; }; const adm = (m, p, b) => go(m, '/admin/api/voice' + p, '', b, KEY); const send = (n, body, kind = 'bad') => go('POST', '/v1/voice', U(n), { kind, body, device: 'Android 1.0.0' });
test('의견을 보내면 나와 운영자만 본다', async () => {
  assert.equal((await send(1, 'ㅇ')).status, 400); assert.equal((await send(1, '글자가 작아요', 'x')).status, 400); assert.equal((await go('GET', '/v1/voice', 'x')).status, 401);
  const r = await send(1, '글자가 작아요\n\n\n\n키워주세요'); assert.equal(r.body.mine[0].state, 'new'); assert.equal(r.body.mine[0].body, '글자가 작아요\n\n키워주세요'); assert.equal((await go('GET', '/v1/voice', U(2))).body.mine.length, 0);
  assert.equal((await go('GET', '/admin/api/voice', '')).status, 401); const l = (await adm('GET', '?view=new')).body; assert.equal(l.fresh, 1); assert.equal(l.items[0].device, 'Android 1.0.0'); assert.ok(!JSON.stringify(l).includes(U(1)));
});
test('답장과 상태가 돌아오고, 상태만 바꾸면 답장 시각은 그대로다', async () => {
  const id = (await go('GET', '/v1/voice', U(1))).body.mine[0].id; assert.equal((await adm('POST', '/' + id, {})).status, 400); assert.equal((await adm('POST', '/' + id, { state: 'zz' })).status, 400);
  await adm('POST', '/' + id, { state: 'doing', reply: '키우는 중이에요' }); const a = (await go('GET', '/v1/voice', U(1))).body.mine[0]; assert.equal(a.reply, '키우는 중이에요'); assert.equal(a.state, 'doing'); assert.ok(a.replied);
  await adm('POST', '/' + id, { state: 'hold' }); const b = (await go('GET', '/v1/voice', U(1))).body.mine[0]; assert.equal(b.replied, a.replied); assert.equal(b.reply, a.reply); assert.equal((await adm('POST', '/' + U(9), { state: 'seen' })).status, 404);
});
test('바뀐 점은 모두에게 보이고 의견을 준 사람 수를 센다', async () => {
  const [id] = (await go('GET', '/v1/voice', U(1))).body.mine.map(x => x.id), other = (await send(2, '저도 글자가 작아요')).body.mine[0].id; assert.equal((await adm('POST', '/news', { title: '' })).status, 400);
  const n = (await adm('POST', '/news', { title: '글자를 키웠어요', body: '식단 화면이요', voice: id })).body.id; await adm('POST', '/' + other, { news: n }); const x = (await go('GET', '/v1/voice', U(3))).body.news; assert.equal(x.length, 1); assert.equal(x[0].people, 2); assert.ok(!JSON.stringify(x).includes('저도')); assert.equal((await go('GET', '/v1/voice', U(2))).body.mine[0].state, 'done');
  await adm('DELETE', '/news/' + n); assert.equal((await go('GET', '/v1/voice', U(1))).body.news.length, 0); assert.equal((await go('GET', '/v1/voice', U(1))).body.mine.length, 1);
});
test('힘든 이야기는 저장하지 않고 안내한다', async () => { assert.deepEqual((await send(4, '요즘 죽고 싶어요')).body, { care: 'self' }); assert.equal((await go('GET', '/v1/voice', U(4))).body.mine.length, 0); });
test('내 것만 지우고, 하루 횟수를 넘으면 막는다', async () => {
  const id = (await go('GET', '/v1/voice', U(1))).body.mine[0].id; assert.equal((await go('DELETE', '/v1/voice/' + id, U(2))).status, 404); assert.equal((await go('DELETE', '/v1/voice/' + id, U(1))).status, 200); await go('DELETE', '/v1/voice', U(2)); assert.equal((await go('GET', '/v1/voice', U(2))).body.mine.length, 0);
  for (let i = 0; i < 10; i++) assert.equal((await send(5, '의견 ' + i)).status, 200); assert.equal((await send(5, '하나 더')).status, 429);
});
