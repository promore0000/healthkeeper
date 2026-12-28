/** 공격 시험. 남의 것 건드리기, 가짜 로그인, 혼자서 여러 명인 척하기, 큰 요청 몰아치기, 이상한 값 넣기 */
import { test, after } from 'node:test'; import assert from 'node:assert/strict'; import { createHash, randomBytes, randomUUID } from 'node:crypto'; import http from 'node:http'; import { PGlite } from '@electric-sql/pglite';
import { createApp } from '../src/app.js'; import { createShared } from '../src/shared.js'; import { createCommunity } from '../src/community.js'; import { createRooms } from '../src/rooms.js'; import { createVoice } from '../src/voice.js'; import { createBarcode } from '../src/barcode.js'; import { createAccount } from '../src/account.js';
const pg = new PGlite(), db = { query: (q, p) => pg.query(q, p) }, KEY = 'k'.repeat(40), DATA = 'd'.repeat(40);
const shared = await createShared(db), community = await createCommunity(db), rooms = await createRooms(db), voice = await createVoice(db), barcode = await createBarcode(db), account = await createAccount(db, { dataKey: DATA });
const google = { id: 'cid', exchange: async code => ({ sub: code, email: '' }) }; const ai = async () => JSON.stringify({ foods: [], photoOk: true, textOk: true, care: 'none', note: '' });
const srv = createApp({ ai, isPlus: async () => false, foods: async () => [], shared, community, rooms, voice, barcode, account, logins: { google }, adminKey: KEY, provider: 'free', claudeAi: ai, limits: { total: 300, free: 3 } }).listen(0); const port = srv.address().port, base = `http://127.0.0.1:${port}`; after(() => { srv.close(); srv.closeAllConnections?.(); return pg.close(); });
const go = async (m, p, { u, ip = '9.9.9.9', t, b, h = {} } = {}) => { const r = await fetch(base + p, { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip, 'x-ai': 'claude', ...(u && { 'x-user-id': u }), ...(t && { authorization: 'Bearer ' + t }), ...h }, body: b === undefined ? undefined : typeof b === 'string' ? b : JSON.stringify(b) }); const x = Buffer.from(await r.arrayBuffer()); let j = null; try { j = JSON.parse(x); } catch {} return { s: r.status, j, x, h: r.headers }; };
const food = { name: '비빔밥', serving: '1인분', kcal: 500, carb: 80, protein: 15, fat: 12, sodium: 900 }, A = randomUUID(), B = randomUUID();
const share = async (u, more = {}) => (await go('POST', '/v1/shared', { u, ip: '1.1.1.1', b: { title: '점심 비빔밥', foods: [food], ...more } })).j;

test('남의 식단, 글, 방, 의견은 지우거나 바꿀 수 없다', async () => {
  const s = await share(A); assert.equal((await go('DELETE', '/v1/shared/' + s.id, { u: B })).s, 404);
  for (const [u, n] of [[A, '가나다'], [B, '라마바']]) assert.equal((await go('POST', '/v1/community/me', { u, b: { agree: true, nick: n } })).s, 200);
  const p = (await go('POST', '/v1/community', { u: A, b: { topic: (await import('../src/community.js')).TOPICS?.[0] ?? 'meal', body: '오늘 점심 맛있었어요' } })).j; const id = p?.post?.id; assert.ok(id, JSON.stringify(p));
  assert.equal((await go('DELETE', '/v1/community/post/' + id, { u: B })).s, 404);
  const r = (await go('POST', '/v1/rooms', { u: A, b: { name: '우리방', nick: '가나' } })).j; assert.ok(r.id); assert.equal((await go('GET', '/v1/rooms/' + r.id, { u: B })).s, 404);
  for (const x of ['edit', 'code', 'kick', 'me', 'cheer', 'battle']) assert.ok([403, 404].includes((await go('POST', `/v1/rooms/${r.id}/${x}`, { u: B, b: { name: '뺏음', nick: '도둑' } })).s), x);
  await go('POST', '/v1/voice', { u: A, b: { kind: 'bad', body: '글자가 작아요' } }); assert.equal((await go('GET', '/v1/voice', { u: B })).j.mine.length, 0); const v = (await go('GET', '/v1/voice', { u: A })).j.mine[0].id; assert.equal((await go('DELETE', '/v1/voice/' + v, { u: B })).s, 404);
});
test('다른 사람이 쓰는 번호는 어떤 답에도 나오지 않는다', async () => {
  for (const p of ['/v1/shared', '/v1/community', '/v1/rooms', '/v1/voice']) assert.ok(!(await go('GET', p, { u: B })).x.toString().includes(A), p);
});
test('관리자 화면은 열쇠 없이 열리지 않고 열 번 틀리면 막힌다', async () => {
  for (const p of ['summary', 'items?view=all', 'ai', 'foods', 'rooms', 'community', 'community/summary', 'voice', 'barcodes', 'community/photo/' + A, 'items/' + A + '/photo']) assert.equal((await go('GET', '/admin/api/' + p, { ip: 'x' + p })).s, 401, p);
  let last; for (let i = 0; i < 12; i++) last = (await go('GET', '/admin/api/summary', { ip: '6.6.6.6', h: { 'x-admin-key': 'bad' + i } })).s; assert.equal(last, 429);
  for (const p of ['/admin/../src/index.js', '/admin/%2e%2e/src/index.js', '/admin/..%2fpackage.json', '/.env', '/../package.json', '/admin/index.html%00']) assert.ok((await go('GET', p)).s >= 400, p);
});
test('가짜 로그인, 훔친 표, 다시 쓴 표는 통하지 않는다', async () => {
  const v = randomBytes(32).toString('base64url'), c = createHash('sha256').update(v).digest('base64url'); const st = new URL((await go('POST', '/v1/auth/start', { b: { challenge: c, to: 'web', agreed: true } })).j.url).searchParams.get('state');
  const cb = async (s, code = 'victim') => (await go('GET', `/auth/google/callback?state=${encodeURIComponent(s)}&code=${code}`)); assert.equal((await cb(st.slice(0, -2) + 'xx')).s, 400); assert.equal((await cb('')).s, 400); assert.equal((await go('GET', `/auth/kakao/callback?state=${st}&code=a`)).s, 400); assert.equal((await go('GET', '/auth/google/callback?state[a]=1&code[]=2')).s, 400);
  const loc = (await cb(st)).h.get('location'); assert.ok(loc.startsWith('https://harukkini.onrender.com/#login=')); const ticket = loc.split('=')[1];
  assert.equal((await go('POST', '/v1/auth/finish', { u: B, b: { ticket, verifier: 'guess' } })).s, 400); assert.equal((await go('POST', '/v1/auth/finish', { u: B, b: { ticket, verifier: v } })).s, 400);
  const t = (await cb(st)).h.get('location').split('=')[1], ok = await go('POST', '/v1/auth/finish', { u: A, b: { ticket: t, verifier: v } }); assert.equal(ok.s, 200); assert.equal((await go('POST', '/v1/auth/finish', { u: A, b: { ticket: t, verifier: v } })).s, 400);
  for (const bad of ['a'.repeat(43), ok.j.token.slice(0, -1) + (ok.j.token.endsWith('A') ? 'B' : 'A')]) assert.equal((await go('GET', '/v1/backup', { t: bad })).s, 401);
  assert.equal((await go('GET', '/v1/backup', { t: ok.j.token })).s, 200);
  const rows = JSON.stringify((await pg.query('select * from accounts a join account_sessions s on s.account = a.id')).rows); assert.ok(!rows.includes('victim') && !rows.includes(ok.j.token));
});
test('로그인하지 않으면 큰 요청을 끝까지 읽지 않는다', async () => {
  const sent = await new Promise(done => { let n = 0, over = false; const r = http.request({ port, path: '/v1/backup', method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + 'a'.repeat(43), 'content-length': 20e6, 'cf-connecting-ip': '7.7.7.7' } }, res => { over = true; res.resume(); done({ n, s: res.statusCode }); r.destroy(); }); r.on('error', () => done({ n, s: 0 })); const chunk = Buffer.alloc(64e3, 0x20); const push = () => { if (over) return; if (n >= 20e6) return r.end(); n += Math.min(chunk.length, 20e6 - n); r.write(chunk.subarray(0, 64e3), () => setImmediate(push)); }; push(); });
  assert.ok(sent.n < 5e6, `${sent.n}바이트를 읽고 ${sent.s}`); assert.equal(sent.s, 401);
});
test('한 곳에서 여러 명인 척 신고해도 남의 글을 숨길 수 없다', async () => {
  const s = await share(A, { title: '저녁 비빔밥' }); for (let i = 0; i < 6; i++) await go('POST', `/v1/shared/${s.id}/report`, { u: randomUUID(), ip: '5.5.5.5', b: { reason: 'x' } }); assert.equal((await pg.query('select hidden from shares where id = $1', [s.id])).rows[0].hidden, false, '식단');
  const p = (await pg.query('select id from comm_posts limit 1')).rows[0].id; for (let i = 0; i < 6; i++) await go('POST', `/v1/community/post/${p}/report`, { u: randomUUID(), ip: '5.5.5.5', b: { reason: 'x' } }); assert.equal((await pg.query('select hidden from comm_posts where id = $1', [p])).rows[0].hidden, false, '글');
  for (let i = 0; i < 3; i++) await go('POST', `/v1/shared/${s.id}/report`, { u: randomUUID(), ip: '5.5.6.' + i, b: { reason: 'x' } }); assert.equal((await pg.query('select hidden from shares where id = $1', [s.id])).rows[0].hidden, true, '서로 다른 세 곳의 신고는 숨긴다');
});
test('한 곳에서 모두의 AI 횟수를 다 쓸 수 없다', async () => {
  let ok = 0; for (let i = 0; i < 320; i++) if ((await go('POST', '/v1/workout', { u: randomUUID(), ip: '4.4.4.4', b: { text: '걷기 30분' } })).s !== 429) ok++; assert.ok(ok <= 100, `한 곳에서 ${ok}번`); assert.notEqual((await go('POST', '/v1/workout', { u: randomUUID(), ip: '4.4.4.5', b: { text: '걷기' } })).s, 429);
});
test('공유한 사진에 찍은 장소가 남지 않는다', async () => {
  const seg = (m, d) => { const h = Buffer.from([0xff, m, 0, 0]); h.writeUInt16BE(d.length + 2, 2); return Buffer.concat([h, d]); }; const sof = Buffer.from([8, 0, 10, 0, 10, 1, 1, 0x11, 0]);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'latin1')), seg(0xe1, Buffer.from('Exif\0\0GPS-37.5665-126.9780')), seg(0xdb, Buffer.alloc(65, 1)), seg(0xc0, sof), seg(0xda, Buffer.from([1, 1, 0, 0, 63, 0])), Buffer.alloc(60, 7), Buffer.from([0xff, 0xd9])]);
  const s = await share(A, { title: '사진 비빔밥', image: jpg.toString('base64') }); assert.equal(s.photo, true, JSON.stringify(s)); const p = await go('GET', `/v1/shared/${s.id}/photo`); assert.equal(p.s, 200); assert.ok(!p.x.includes('GPS-37'), '위치가 남았다');
});
test('이상한 값과 DB 명령을 넣어도 멈추거나 새지 않는다', async () => {
  const odd = ["' or 1=1; drop table shares; --", '%_\\', '\u0000', '__proto__', '{"$ne":null}', '𠮷'.repeat(50), 'a'.repeat(5000), '-1', '1e309'], log = console.error; console.error = () => {}; const bad = [];
  const gets = ['/v1/shared?q=', '/v1/foods?q=', '/v1/community?topic=', '/v1/community?before=', '/v1/community/post/', '/v1/rooms/', '/v1/barcode/', '/v1/suggest?slot=', '/v1/shared/', '/auth/google/callback?state='];
  for (const p of gets) for (const o of odd) { const r = await go('GET', p + encodeURIComponent(o), { u: B, ip: 'f1' }); if (r.s >= 500 && r.s !== 503) bad.push([p, o.slice(0, 20), r.s]); }
  for (const p of ['/v1/shared?q[a]=1', '/v1/foods?q[]=1&q[]=2', '/v1/community?topic[x]=1&before[]=3', '/%ff', '/v1/shared/%E0%A4%A']) { const r = await go('GET', p, { u: B, ip: 'f1' }); if (r.s >= 500) bad.push([p, r.s]); }
  const posts = ['/v1/shared', '/v1/community', '/v1/community/me', '/v1/community/blocks', '/v1/rooms', '/v1/rooms/sync', '/v1/rooms/join', '/v1/rooms/peek', '/v1/voice', '/v1/ai-report', '/v1/auth/start', '/v1/auth/finish', '/v1/barcode/8801043015653', '/v1/meal', '/v1/coach', '/v1/label', '/v1/workout', '/v1/report', '/auth/kakao/events'];
  const vals = ['null', '[]', '"x"', '1', '{', '{"title":{},"foods":{"length":9},"body":{},"nick":[],"name":[1],"authors":{"a":1},"days":[null,1,{"day":{}}],"battles":[null,{"id":[]}],"code":{},"kind":{},"text":[],"messages":[null,1,{"text":{}}],"image":{},"challenge":{},"way":["google"],"ticket":{},"verifier":{},"topic":{},"meal":{"foods":[null]},"workout":{"name":{}}}', '{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}', '{"title":"a\\u0000b","foods":[{"name":"a\\u0000b","kcal":1}],"body":"a\\u0000b","nick":"a\\u0000b","name":"a\\u0000b","kind":"bad","topic":"free"}'];
  for (const p of posts) for (const v of vals) { const r = await go('POST', p, { u: randomUUID(), ip: 'f' + randomUUID(), b: v }); if (r.s >= 500 && ![502, 503].includes(r.s)) bad.push([p, v.slice(0, 40), r.s]); }
  console.error = log; assert.deepEqual(bad, []); assert.equal({}.admin, undefined); assert.ok((await pg.query('select count(*) from shares')).rows.length); assert.equal((await go('GET', '/health')).s, 200);
});
