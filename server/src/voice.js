/** 의견함. 사용자가 불편한 점과 바라는 점을 보내면 운영자가 읽고 답한다. 의견은 다른 사용자에게 보이지 않고 AI에도 보내지 않는다.
 *  운영자가 쓴 "바뀐 점"만 모두에게 보인다. 그 소식에 묶은 의견을 보낸 사람 수를 함께 센다 */
import { randomUUID } from 'node:crypto';
import { authorOf } from './shared.js';
import { scan } from './words.js';
export const VOICE_KINDS = ['bad', 'want', 'good'], STATES = ['new', 'seen', 'doing', 'done', 'hold'];
const DAILY = 10, UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function createVoice(db) {
  for (const q of [
    `create table if not exists voice_news (id uuid primary key, title text not null, body text not null default '', created timestamptz not null default now())`,
    `create table if not exists voices (id uuid primary key, author text not null, kind text not null, body text not null, device text not null default '', state text not null default 'new', reply text, replied timestamptz, news uuid references voice_news(id) on delete set null, created timestamptz not null default now())`,
    `create index if not exists voices_author on voices(author)`, `create index if not exists voices_state on voices(state, created)`,
  ]) await db.query(q);
  const NEWS = `select n.id, n.title, n.body, n.created, (select count(distinct v.author)::int from voices v where v.news = n.id) as people from voice_news n order by n.created desc`;
  const mine = async a => (await db.query('select id, kind, body, state, reply, replied, created from voices where author = $1 order by created desc limit 50', [a])).rows;
  return {
    async home(user) { return { mine: await mine(authorOf(user)), news: (await db.query(NEWS + ' limit 30')).rows }; },
    async add(user, { kind, body, device }) { const id = randomUUID(); await db.query('insert into voices (id, author, kind, body, device) values ($1,$2,$3,$4,$5)', [id, authorOf(user), kind, body, device]); return mine(authorOf(user)); },
    async remove(user, id) { return (await db.query('delete from voices where id = $1 and author = $2 returning id', [id, authorOf(user)])).rows.length > 0; },
    async removeAll(user) { await db.query('delete from voices where author = $1', [authorOf(user)]); },
    // ---- 운영자용 ----
    async adminList(view) {
      await db.query(`delete from voices where created < now() - interval '1 year'`);
      const where = { new: `state = 'new'`, doing: `state in ('seen', 'doing')`, done: `state in ('done', 'hold')`, all: 'true' }[view];
      return { items: (await db.query(`select id, left(author, 6) as who, kind, body, device, state, reply, news, created from voices where ${where} order by created ${view === 'new' ? 'asc' : 'desc'} limit 100`)).rows, news: (await db.query(NEWS + ' limit 30')).rows, fresh: (await db.query(`select count(*)::int as n from voices where state = 'new'`)).rows[0].n };
    },
    /** 상태와 답장을 바꾼다. 답장이 새로 생기거나 달라졌을 때만 받은 시각을 고친다 */
    async answer(id, { state, reply }) {
      return (await db.query(`update voices set state = coalesce($2, state), replied = case when $3::text is not null and $3 is distinct from reply then now() else replied end, reply = coalesce($3, reply) where id = $1 returning id`, [id, state, reply])).rows.length > 0;
    },
    async link(id, news) { return (await db.query(`update voices set news = $2, state = 'done' where id = $1 returning id`, [id, news])).rows.length > 0; },
    async publish({ title, body }) { const id = randomUUID(); await db.query('insert into voice_news (id, title, body) values ($1,$2,$3)', [id, title, body]); return id; },
    async unpublish(id) { return (await db.query('delete from voice_news where id = $1 returning id', [id])).rows.length > 0; },
    async drop(id) { return (await db.query('delete from voices where id = $1 returning id', [id])).rows.length > 0; },
  };
}
/** app: express, d: { store, who, safe, admin, clip, limit } */
export function mountVoice(app, d) {
  const { store, who, safe, admin, clip, limit } = d; const V = '/v1/voice', A = '/admin/api/voice'; const none = (_q, r) => r.status(503).json({ error: '의견함을 준비하고 있어요. 잠시 후 다시 들어와 주세요.' });
  if (!store) { app.use(V, none); return void app.use(A, none); }
  const flat = (s, max) => clip(typeof s === 'string' ? s.replace(/\r/g, '').replace(/[^\S\n]+/g, ' ').replace(/\n{3,}/g, '\n\n') : '', max);
  app.get(V, who, safe(async (req, res) => res.json(await store.home(req.user))));
  app.post(V, who, (req, res, next) => {
    const b = req.body ?? {}; const body = flat(b.body, 1000); if (!VOICE_KINDS.includes(b.kind) || body.length < 2) return res.status(400).json({ error: '의견을 두 글자 넘게 적어주세요.' });
    // 의견이 아니라 도움이 필요한 이야기면 저장하지 않고 도움받을 곳을 보여 준다
    if (scan(body).care === 'self') return res.json({ care: 'self' }); req.voice = { kind: b.kind, body, device: flat(b.device, 40).replace(/\n/g, ' ') }; next();
  }, limit('voice', DAILY), safe(async (req, res) => res.json({ mine: await store.add(req.user, req.voice) })));
  app.delete(V, who, safe(async (req, res) => { await store.removeAll(req.user); res.json({ ok: true }); }));
  app.delete(V + '/:id', who, safe(async (req, res) => { (await store.remove(req.user, req.params.id)) ? res.json({ ok: true }) : res.status(404).json({ error: '찾을 수 없어요.' }); }));

  const id = (req, res, next) => (UUID.test(req.params.id) ? next() : res.sendStatus(404)); const done = (res, ok) => (ok ? res.json({ ok: true }) : res.status(404).json({ error: '이미 지워진 의견이에요.' }));
  app.get(A, admin, safe(async (req, res) => { const v = String(req.query.view ?? 'new'); if (!['new', 'doing', 'done', 'all'].includes(v)) return res.sendStatus(400); res.json(await store.adminList(v)); }));
  app.post(A + '/news', admin, safe(async (req, res) => { const title = flat(req.body?.title, 60).replace(/\n/g, ' '), body = flat(req.body?.body, 500), v = req.body?.voice; if (title.length < 2 || (v != null && !UUID.test(v))) return res.status(400).json({ error: '바뀐 점을 적어주세요.' }); const n = await store.publish({ title, body }); if (v) await store.link(v, n); res.json({ id: n }); }));
  app.delete(A + '/news/:id', admin, id, safe(async (req, res) => done(res, await store.unpublish(req.params.id))));
  app.post(A + '/:id', admin, id, safe(async (req, res) => {
    const { state = null, reply = null, news } = req.body ?? {}; if (news !== undefined) { if (!UUID.test(news)) return res.sendStatus(400); return done(res, await store.link(req.params.id, news)); }
    const text = reply === null ? null : flat(reply, 1000); if ((state !== null && !STATES.includes(state)) || (state === null && !text)) return res.status(400).json({ error: '답장을 적어주세요.' }); done(res, await store.answer(req.params.id, { state, reply: text || null }));
  }));
  app.delete(A + '/:id', admin, id, safe(async (req, res) => done(res, await store.drop(req.params.id))));
}
