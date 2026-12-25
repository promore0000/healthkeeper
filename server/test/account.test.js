import { test } from 'node:test'; import assert from 'node:assert/strict'; import { createHash, randomBytes } from 'node:crypto'; import { PGlite } from '@electric-sql/pglite'; import { createApp } from '../src/app.js'; import { createAccount } from '../src/account.js';
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`; const db = new PGlite(); const account = await createAccount(db, { dataKey: 'd'.repeat(40) });
const google = { id: 'cid', exchange: async code => { if (code === 'bad') throw new Error('x'); return { sub: code, email: code + '@example.com' }; } };
const s = createApp({ ai: async () => '', isPlus: async () => false, foods: async () => [], account, google }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`;
const go = async (m, p, { u = U(1), t, b } = {}) => { const r = await fetch(base + p, { method: m, redirect: 'manual', headers: { 'content-type': 'application/json', 'x-user-id': u, connection: 'close', ...(t && { authorization: 'Bearer ' + t }) }, body: b && JSON.stringify(b) }); return { status: r.status, to: r.headers.get('location'), body: await r.json().catch(() => ({})) }; };
const start = async (to = 'app') => { const verifier = randomBytes(32).toString('hex'), r = await go('POST', '/v1/auth/start', { b: { challenge: createHash('sha256').update(verifier).digest('base64url'), to, agreed: true } }); return { verifier, url: new URL(r.body.url) }; };
const login = async (sub, u) => { const { verifier, url } = await start(); const r = await go('GET', `/auth/google/callback?code=${sub}&state=${encodeURIComponent(url.searchParams.get('state'))}`); const ticket = new URL(r.to).searchParams.get('ticket'); return (await go('POST', '/v1/auth/finish', { u, b: { ticket, verifier } })).body; };
const data = { profile: { name: '가' }, meals: { a: 1 }, diary: '비밀 일기' };
test('동의 없이는 시작하지 않고, 표는 한 번만 자기만 쓸 수 있다', async () => {
  assert.equal((await go('POST', '/v1/auth/start', { b: { challenge: 'a'.repeat(43), to: 'app' } })).status, 400); const { verifier, url } = await start(); assert.equal(url.host, 'accounts.google.com'); assert.equal(url.searchParams.get('redirect_uri'), 'https://harukkini.onrender.com/auth/google/callback'); assert.equal(url.searchParams.get('scope'), 'openid email');
  const st = encodeURIComponent(url.searchParams.get('state')); assert.equal((await go('GET', `/auth/google/callback?code=a&state=${st}x`)).status, 400); assert.equal((await go('GET', '/auth/google/callback')).status, 400); assert.match((await go('GET', `/auth/google/callback?error=access_denied&state=${st}`)).to, /error=cancel/); assert.match((await go('GET', `/auth/google/callback?code=bad&state=${st}`)).to, /error=google/);
  const to = (await go('GET', `/auth/google/callback?code=zz&state=${st}`)).to; assert.match(to, /^harukkini:\/\/login\?ticket=/); const ticket = new URL(to).searchParams.get('ticket');
  assert.equal((await go('POST', '/v1/auth/finish', { b: { ticket, verifier: 'other' } })).status, 400); assert.equal((await go('POST', '/v1/auth/finish', { b: { ticket, verifier } })).status, 400);
  const w = await start('web'); assert.match((await go('GET', `/auth/google/callback?code=q&state=${encodeURIComponent(w.url.searchParams.get('state'))}`)).to, /^https:\/\/harukkini\.onrender\.com\/#login=/);
});
test('다른 기기에서 로그인하면 같은 번호와 백업을 받는다', async () => {
  const a = await login('kim', U(2)); assert.equal(a.isNew, true); assert.equal(a.userId, U(2)); assert.equal(a.email, 'kim@example.com'); assert.equal(a.backup, null);
  const w = await go('POST', '/v1/backup', { t: a.token, b: { base: 0, data, device: 'Android' } }); assert.equal(w.body.rev, 1); const b = await login('kim', U(3)); assert.equal(b.isNew, false); assert.equal(b.userId, U(2)); assert.equal(b.backup.rev, 1); assert.equal(b.backup.device, 'Android');
  assert.deepEqual((await go('GET', '/v1/backup', { t: b.token })).body.data, data); assert.equal((await go('GET', '/v1/backup?rev=1', { t: b.token })).body.same, true);
  assert.equal((await go('POST', '/v1/backup', { t: b.token, b: { base: 1, data: { ...data, x: 1 }, device: '웹' } })).body.rev, 2); assert.equal((await go('POST', '/v1/backup', { t: a.token, b: { base: 1, data } })).status, 409); assert.equal((await go('POST', '/v1/backup', { t: a.token, b: { base: 0, data } })).status, 409); assert.equal((await go('POST', '/v1/backup', { t: a.token, b: { base: 2, data: { meals: {} } } })).status, 400);
  const c = await login('lee', U(2)); assert.notEqual(c.userId, U(2)); assert.equal((await go('GET', '/v1/backup', { t: c.token })).body.rev, 0);
});
test('저장소에는 이메일, Google 번호, 기록이 그대로 남지 않는다', async () => {
  const rows = JSON.stringify([...(await db.query('select * from accounts')).rows, ...(await db.query('select * from account_sessions')).rows]) + (await db.query('select data from account_backups')).rows.map(r => Buffer.from(r.data).toString('latin1') + Buffer.from(r.data).toString('utf8')).join('');
  for (const x of ['kim', 'example.com', '비밀 일기', 'profile']) assert.ok(!rows.includes(x), x);
});
test('로그아웃과 계정 삭제', async () => {
  const a = await login('kim', U(4)), b = await login('kim', U(5)); assert.equal((await go('GET', '/v1/backup')).status, 401); assert.equal((await go('GET', '/v1/backup', { t: 'z'.repeat(43) })).status, 401); await go('POST', '/v1/auth/logout', { t: a.token }); assert.equal((await go('GET', '/v1/backup', { t: a.token })).status, 401); assert.equal((await go('GET', '/v1/backup', { t: b.token })).status, 200);
  assert.equal((await go('DELETE', '/v1/account', { t: b.token })).status, 200); assert.equal((await go('GET', '/v1/backup', { t: b.token })).status, 401); const n = await login('kim', U(6)); assert.equal(n.isNew, true); assert.equal(n.backup, null); assert.equal((await db.query('select count(*)::int as n from account_backups')).rows[0].n, 0);
});
test('로그인 설정이 없으면 꺼져 있고, 짧은 암호화 키는 받지 않는다', async () => {
  const o = createApp({ ai: async () => '', isPlus: async () => false, foods: async () => [] }).listen(0); const u = `http://127.0.0.1:${o.address().port}`; assert.equal((await (await fetch(u + '/health')).json()).login, false); assert.equal((await fetch(u + '/v1/auth/start', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })).status, 503); o.close(); o.closeAllConnections(); assert.equal((await (await fetch(base + '/health')).json()).login, true); await assert.rejects(createAccount(db, { dataKey: 'short' }));
});
