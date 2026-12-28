/** 원하는 사람만 쓰는 로그인과 기록 백업. 이메일은 저장하지 않고, Google 번호는 되돌릴 수 없게 바꿔 저장한다. 백업은 암호화한다 */
import express from 'express'; import { createCipheriv, createDecipheriv, createHash, createHmac, createPublicKey, hkdfSync, randomBytes, randomUUID, timingSafeEqual, verify } from 'node:crypto';
import { promisify } from 'node:util'; import { gunzip, gzip } from 'node:zlib';
const zip = promisify(gzip), unzip = promisify(gunzip); const sha = s => createHash('sha256').update(s).digest('base64url');
export const MAX_ZIP = 2_000_000, MAX_RAW = 24_000_000; const DAYS = 180;
/** Google이 돌려준 코드를 신분증으로 바꾼다. Google 서버와 직접 주고받으므로 서명 대신 받는 사람과 만료를 확인한다 */
export const googleExchange = ({ id, secret }) => async (code, redirect) => {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }), signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('google ' + r.status); const c = JSON.parse(Buffer.from(String((await r.json()).id_token).split('.')[1], 'base64url').toString());
  if (c.aud !== id || !['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.exp * 1000 < Date.now() || !c.sub) throw new Error('google token'); return { sub: String(c.sub), email: c.email ?? '' };
};
const post = async (url, body) => { const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded;charset=utf-8' }, body: new URLSearchParams(body), signal: AbortSignal.timeout(10000) }); const j = await r.json().catch(() => ({})); if (!r.ok || !j.access_token) throw new Error('token ' + r.status); return j.access_token; };
const mine = async (url, token) => { const r = await fetch(url, { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('me ' + r.status); return r.json(); };
/** 카카오와 네이버에서는 회원 번호만 쓴다. 이름, 이메일, 전화번호는 받아도 버린다 */
export const kakaoExchange = ({ id, secret }) => async (code, redirect) => { const t = await post('https://kauth.kakao.com/oauth/token', { grant_type: 'authorization_code', client_id: id, client_secret: secret, redirect_uri: redirect, code }); const me = await mine('https://kapi.kakao.com/v2/user/me', t); if (!me.id) throw new Error('kakao id'); return { sub: String(me.id), email: '' }; };
export const naverExchange = ({ id, secret }) => async (code, _redirect, state) => { const t = await post('https://nid.naver.com/oauth2.0/token', { grant_type: 'authorization_code', client_id: id, client_secret: secret, code, state }); const me = await mine('https://openapi.naver.com/v1/nid/me', t); if (!me.response?.id) throw new Error('naver id'); return { sub: String(me.response.id), email: '' }; };
/** 카카오가 보낸 알림이 진짜인지 카카오의 공개키로 확인한다. 가짜면 이유를 던진다 */
export function kakaoNotice({ id, keys = async () => { const r = await fetch('https://kauth.kakao.com/.well-known/jwks.json', { signal: AbortSignal.timeout(2000) }); if (!r.ok) throw new Error('jwks ' + r.status); return (await r.json()).keys; }, now = Date.now }) {
  let had = [], at = 0; const bad = err => Object.assign(new Error(err), { err });
  return async text => {
    const [h, p, s, more] = String(text ?? '').trim().split('.'); let head, body; try { head = JSON.parse(Buffer.from(h, 'base64url').toString()); body = JSON.parse(Buffer.from(p, 'base64url').toString()); } catch { throw bad('invalid_request'); }
    if (!s || more !== undefined || head?.alg !== 'RS256' || typeof head.kid !== 'string' || !body || typeof body !== 'object') throw bad('invalid_request'); if (body.iss !== 'https://kauth.kakao.com') throw bad('invalid_issuer'); if (body.aud !== id) throw bad('invalid_audience');
    // 모르는 열쇠면 다시 받되, 가짜 요청이 몰려도 1분에 한 번만 받는다
    if ((!had.some(k => k.kid === head.kid) || now() - at > 864e5) && now() - at > 60e3) { at = now(); had = await keys(); }
    const k = had.find(x => x.kid === head.kid && x.kty === 'RSA'); if (!k || !verify('RSA-SHA256', Buffer.from(`${h}.${p}`), createPublicKey({ key: k, format: 'jwk' }), Buffer.from(s, 'base64url'))) throw bad('invalid_key'); return body;
  };
}
const UNLINKED = 'https://schemas.openid.net/secevent/oauth/event-type/user-unlinked';
const DOOR = { google: ['https://accounts.google.com/o/oauth2/v2/auth', { scope: 'openid email', prompt: 'select_account', hl: 'ko' }], kakao: ['https://kauth.kakao.com/oauth/authorize', {}], naver: ['https://nid.naver.com/oauth2.0/authorize', {}] };
export const waysOf = (account, logins) => (account ? Object.keys(DOOR).filter(k => logins?.[k]) : []);
export async function createAccount(db, { dataKey }) {
  if ((dataKey ?? '').length < 32) throw new Error('DATA_KEY는 32자 이상이어야 해요');
  for (const q of [
    'create table if not exists accounts (id uuid primary key, who text unique not null, user_id uuid unique not null, agreed timestamptz not null default now(), created timestamptz not null default now())',
    'create table if not exists account_sessions (token text primary key, account uuid not null references accounts(id) on delete cascade, seen timestamptz not null default now())',
    'create index if not exists account_sessions_account on account_sessions(account)',
    // prev는 바로 앞의 백업이다. 잘못 덮어썼을 때 운영자가 되돌릴 수 있게 하나만 둔다
    `create table if not exists account_backups (account uuid primary key references accounts(id) on delete cascade, rev int not null, data bytea not null, prev bytea, device text not null default '', updated timestamptz not null default now())`,
  ]) await db.query(q);
  const key = Buffer.from(hkdfSync('sha256', dataKey, 'harukkini', 'backup-v1', 32)), who = (sub, way) => createHmac('sha256', hkdfSync('sha256', dataKey, 'harukkini', 'who-v1', 32)).update(way + ':' + sub).digest('base64url');
  const seal = async (account, text) => { const z = await zip(Buffer.from(text)); if (z.length > MAX_ZIP) return null; const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key, iv); c.setAAD(Buffer.from(account)); return Buffer.concat([iv, c.update(z), c.final(), c.getAuthTag()]); };
  const open = async (account, b) => { const d = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12)); d.setAAD(Buffer.from(account)); d.setAuthTag(b.subarray(-16)); return (await unzip(Buffer.concat([d.update(b.subarray(12, -16)), d.final()]), { maxOutputLength: MAX_RAW })).toString(); };
  const head = async id => { const r = (await db.query('select rev, device, updated from account_backups where account = $1', [id])).rows[0]; return r ? { rev: r.rev, device: r.device, at: new Date(r.updated).getTime() } : null; };
  return {
    /** 처음이면 계정을 만들고 이 기기의 번호를 잇는다. 이미 다른 계정에 이어진 번호면 새 번호를 준다 */
    async login(sub, userId, way = 'google') {
      const w = who(sub, way); let a = (await db.query('select id, user_id from accounts where who = $1', [w])).rows[0]; const isNew = !a;
      if (!a) {
        const taken = (await db.query('select 1 from accounts where user_id = $1', [userId])).rows.length > 0;
        await db.query('insert into accounts (id, who, user_id) values ($1,$2,$3) on conflict do nothing', [randomUUID(), w, taken ? randomUUID() : userId]);
        a = (await db.query('select id, user_id from accounts where who = $1', [w])).rows[0]; if (!a) throw new Error('login race');
      } else await db.query('update accounts set agreed = now() where id = $1', [a.id]);
      const token = randomBytes(32).toString('base64url'); await db.query('insert into account_sessions (token, account) values ($1,$2)', [sha(token), a.id]);
      await db.query(`delete from account_sessions where seen < now() - interval '${DAYS} days'`);
      return { token, userId: a.user_id, isNew, backup: await head(a.id) };
    },
    async who(token) {
      const r = (await db.query(`select account, seen < now() - interval '1 day' as old from account_sessions where token = $1 and seen > now() - interval '${DAYS} days'`, [sha(token)])).rows[0]; if (!r) return null;
      if (r.old) await db.query('update account_sessions set seen = now() where token = $1', [sha(token)]); return r.account;
    },
    async logout(token) { await db.query('delete from account_sessions where token = $1', [sha(token)]); },
    async read(id, rev) { const h = await head(id); if (!h) return { rev: 0 }; if (h.rev === rev) return { rev, at: h.at, same: true }; const r = (await db.query('select rev, data, device, updated from account_backups where account = $1', [id])).rows[0]; return { rev: r.rev, device: r.device, at: new Date(r.updated).getTime(), data: JSON.parse(await open(id, Buffer.from(r.data))) }; },
    /** base가 서버의 번호와 같을 때만 저장한다. 다른 기기가 먼저 바꿨으면 false, 너무 크면 null */
    async write(id, base, text, device) {
      const b = await seal(id, text); if (!b) return null;
      const r = base === 0 ? await db.query('insert into account_backups (account, rev, data, device) values ($1, 1, $2, $3) on conflict do nothing returning rev, updated', [id, b, device])
        : await db.query('update account_backups set prev = data, data = $3, rev = rev + 1, device = $4, updated = now() where account = $1 and rev = $2 returning rev, updated', [id, base, b, device]);
      return r.rows[0] ? { rev: r.rows[0].rev, at: new Date(r.rows[0].updated).getTime() } : false;
    },
    async remove(id) { await db.query('delete from accounts where id = $1', [id]); },
    /** 로그인 서비스에서 연결을 끊은 사람의 계정과 백업을 지운다. 늦게 온 알림이 그 뒤에 다시 동의하고 로그인한 계정을 지우지 않게 시각을 본다 */
    async unlink(sub, way, sec) { return (await db.query('delete from accounts where who = $1 and agreed < to_timestamp($2) returning id', [who(sub, way), sec + 1])).rows.length; },
    async count() { return (await db.query('select count(*)::int as n from accounts')).rows[0].n; },
  };
}
/** 로그인한 앱이 보낸 표 */
export const tokenOf = req => /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization') ?? '')?.[1];
const B64 = /^[A-Za-z0-9_-]{43}$/, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** 로그인은 브라우저에서 하고, 앱은 한 번만 쓰는 표를 받아 자기만 아는 값(verifier)과 함께 내야 로그인된다 */
export function accountRoutes(app, { account, logins, bump, site, app: scheme = 'harukkini://login', now = Date.now }) {
  const redirect = way => `${site}/auth/${way}/callback`, ways = waysOf(account, logins), secret = randomBytes(32), tickets = new Map();
  const sign = s => createHmac('sha256', secret).update(s).digest('base64url'); const ip = req => createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16);
  const safe = f => async (req, res) => { res.set('cache-control', 'no-store'); try { await f(req, res); } catch (e) { console.error('account', e?.message); if (!res.headersSent) res.status(500).json({ error: '잠시 후 다시 시도해 주세요.' }); } };
  const need = f => safe(async (req, res) => {
    if (!account) return res.status(503).json({ error: '로그인을 준비하고 있어요.' }); const t = tokenOf(req);
    const id = req.account ?? (t && await account.who(t)); if (!id) return res.status(401).json({ error: '다시 로그인해 주세요.' }); req.account = id; req.token = t; await f(req, res);
  });
  app.post('/v1/auth/start', safe(async (req, res) => {
    const { challenge, to, agreed, way = 'google' } = req.body ?? {}; if (!ways.includes(way)) return res.status(503).json({ error: '로그인을 준비하고 있어요.' });
    if (!B64.test(challenge ?? '') || !['app', 'web'].includes(to) || agreed !== true) return res.status(400).json({ error: '잘못된 요청이에요.' });
    if (!bump('login:' + ip(req), 60)) return res.status(429).json({ error: '잠시 후 다시 시도해 주세요.' });
    const body = Buffer.from(JSON.stringify({ c: challenge, t: to, w: way, e: now() + 600e3 })).toString('base64url'); const u = new URL(DOOR[way][0]);
    u.search = new URLSearchParams({ client_id: logins[way].id, redirect_uri: redirect(way), response_type: 'code', ...DOOR[way][1], state: `${body}.${sign(body)}` }); res.json({ url: u.href });
  }));
  app.get('/auth/:way/callback', async (req, res) => {
    res.set({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' }); const [body = '', mac = ''] = String(req.query.state ?? '').split('.'); const good = Buffer.from(sign(body)), got = Buffer.from(mac);
    let s = null; if (good.length === got.length && timingSafeEqual(good, got)) s = JSON.parse(Buffer.from(body, 'base64url').toString());
    if (!s || s.w !== req.params.way || !ways.includes(s.w)) return res.status(400).type('html').send('<!doctype html><meta charset="utf-8"><title>하루끼니</title><p>로그인 시간이 지났어요. 하루끼니로 돌아가 다시 로그인해 주세요.</p>');
    const back = q => res.redirect(302, s.t === 'web' ? `${site}/#login=${q.ticket ?? ''}${q.error ? '&error=' + q.error : ''}` : `${scheme}?${new URLSearchParams(q)}`);
    if (s.e < now()) return back({ error: 'late' }); if (typeof req.query.code !== 'string') return back({ error: 'cancel' });
    try {
      const g = await logins[s.w].exchange(req.query.code, redirect(s.w), String(req.query.state)); for (const [k, v] of tickets) if (v.e < now()) tickets.delete(k);
      const ticket = randomBytes(32).toString('base64url'); tickets.set(ticket, { ...g, w: s.w, c: s.c, e: now() + 120e3 }); back({ ticket });
    } catch (e) { console.error('login', s.w, e?.message); back({ error: 'google' }); }
  });
  const notice = logins?.kakao && (logins.kakao.notice ?? kakaoNotice({ id: logins.kakao.id }));
  app.post('/auth/kakao/events', express.text({ type: () => true, limit: '32kb' }), async (req, res) => {
    if (!account || !notice) return res.status(404).end(); let b; try { b = await notice(req.body); } catch (e) { if (!e?.err) { console.error('kakao notice', e?.message); return res.status(500).end(); } return res.status(400).json({ err: e.err, description: e.err }); }
    const ev = b.events?.[UNLINKED], sub = ev?.subject?.sub ?? b.sub, sec = b.toe ?? b.iat;
    try { if (ev && sub && Number.isFinite(sec)) console.log('카카오 연결 끊김', await account.unlink(String(sub), 'kakao', sec)); res.status(202).end(); } catch (e) { console.error('kakao unlink', e?.message); res.status(500).end(); }
  });
  app.post('/v1/auth/finish', safe(async (req, res) => {
    const { ticket, verifier } = req.body ?? {}, user = req.get('x-user-id') ?? ''; if (!account) return res.status(503).json({ error: '로그인을 준비하고 있어요.' });
    const t = tickets.get(ticket); tickets.delete(ticket); if (!t || t.e < now() || typeof verifier !== 'string' || sha(verifier) !== t.c || !UUID.test(user)) return res.status(400).json({ error: '로그인 시간이 지났어요. 다시 해주세요.' });
    res.json({ ...await account.login(t.sub, user, t.w), email: t.email, way: t.w });
  }));
  app.post('/v1/auth/logout', need(async (req, res) => { await account.logout(req.token); res.json({ ok: true }); }));
  app.get('/v1/backup', need(async (req, res) => res.json(await account.read(req.account, Number(req.query.rev) || 0))));
  app.post('/v1/backup', need(async (req, res) => {
    const { base, data, device } = req.body ?? {}; if (!Number.isInteger(base) || base < 0 || !data || typeof data !== 'object' || Array.isArray(data) || !data.profile) return res.status(400).json({ error: '잘못된 요청이에요.' });
    if (!bump('backup:' + req.account, 1000)) return res.status(429).json({ error: '오늘은 백업을 너무 많이 했어요. 내일 다시 이어서 할게요.' });
    const r = await account.write(req.account, base, JSON.stringify(data), ['Android', 'iPhone', '웹'].includes(device) ? device : '');
    if (r === null) return res.status(413).json({ error: '기록이 너무 커서 백업하지 못했어요. 의견함으로 알려 주세요.' }); if (!r) return res.status(409).json({ error: '다른 기기에서 먼저 바뀌었어요.' }); res.json(r);
  }));
  app.delete('/v1/account', need(async (req, res) => { await account.remove(req.account); res.json({ ok: true }); }));
}
