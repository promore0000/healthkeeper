/** 함께하기 방과 배틀. 받는 것은 별명, 색, 날짜별 기록 여부, 배틀 점수뿐이다. db는 pg Pool처럼 query(sql, params) => {rows}를 가진 객체 */
import { randomInt, randomUUID } from 'node:crypto';
import { authorOf } from './shared.js';
export const MAX_ROOMS = 5, MAX_PEOPLE = 20, CAPS = { days: 1, minutes: 90, steps: 15000, water: 1 }, STICKERS = ['clap', 'star', 'water', 'walk', 'rest', 'heart'];
const MODES = ['each', 'team', 'coop']; const COLORS = ['yellow', 'orange', 'pink', 'sky', 'mint', 'lilac', 'white', 'navy'];
// 헷갈리는 0, O, 1, I, L은 쓰지 않는다. 31의 6제곱이라 하루 30번으로는 맞힐 수 없다
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; const newCode = () => Array.from({ length: 6 }, () => ABC[randomInt(ABC.length)]).join('');
const BAD = /씨발|시발|씨벌|병신|개새|좆|보지|자지|섹스|야동|창녀|한남|한녀|김치녀|자살|자해|먹토|씹뱉|뼈말라|프로아나|개말라|굶|무쫄|카톡|카카오톡|오픈채팅|오픈톡|텔레그램|라인\s*id|토토|바카라|카지노|대출|조건만남|운영자|관리자|고객센터|하루 ?끼니|헬스키퍼|https?:|www\.|\.com|\.kr|@|\d{2,3}[\s.-]?\d{3,4}[\s.-]?\d{4}/i;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i; const DAY = /^\d{4}-\d{2}-\d{2}$/;
const kst = (n = 0, now = Date.now()) => new Date(now + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);
const plus = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
/** 마지막 날 기록이 늦게 올라올 수 있어 다음 날 낮 12시까지 기다렸다가 결과를 정한다 */
export const stateOf = (finish, now = Date.now()) => (kst(0, now) <= finish ? 'run' : now + 9 * 3600e3 < Date.parse(plus(finish, 1) + 'T12:00:00Z') ? 'count' : 'done');
/** 보이지 않는 글자와 띄어쓰기를 정리한다. 문제가 있으면 null */
export const cleanName = (v, max) => { const s = typeof v === 'string' ? v.normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, '').replace(/\s+/g, ' ').trim() : ''; return s && [...s].length <= max && /[\p{L}\p{N}]/u.test(s) && !BAD.test(s) && !BAD.test(s.replace(/[\s._\-~*!]/g, '')) ? s : null; };
const HIDDEN = '별명 숨김'; const D = c => `to_char(${c}, 'YYYY-MM-DD')`;

export async function createRooms(db, { now = () => Date.now() } = {}) {
  for (const q of [
    `create table if not exists rooms (id uuid primary key, name text not null, color text not null, code text not null unique, host text not null, created timestamptz not null default now(), used timestamptz not null default now())`,
    `create table if not exists room_members (room uuid not null references rooms(id) on delete cascade, who text not null, id uuid not null unique, nick text not null, color text not null, joined timestamptz not null default clock_timestamp(), primary key (room, who))`,
    `create index if not exists room_members_who on room_members(who)`,
    `create table if not exists room_kicks (room uuid not null references rooms(id) on delete cascade, who text not null, primary key (room, who))`,
    `create table if not exists room_days (who text not null, day date not null, logged boolean not null, moved boolean not null, water boolean not null, primary key (who, day))`,
    `create table if not exists room_cheers (room uuid not null references rooms(id) on delete cascade, who text not null, target text not null, day date not null, sticker text not null, primary key (room, who, target, day))`,
    `create table if not exists room_battles (id uuid primary key, room uuid not null references rooms(id) on delete cascade, kind text not null, mode text not null, start date not null, finish date not null, who text not null, created timestamptz not null default now())`,
    `create index if not exists room_battles_room on room_battles(room)`,
    `create table if not exists room_players (battle uuid not null references room_battles(id) on delete cascade, who text not null, team int not null default 0, joined timestamptz not null default clock_timestamp(), primary key (battle, who))`,
    `create table if not exists room_scores (battle uuid not null references room_battles(id) on delete cascade, who text not null, day date not null, v int not null, primary key (battle, who, day))`,
    `create table if not exists room_reports (id uuid primary key, room uuid not null references rooms(id) on delete cascade, who text not null, target text not null, body text not null, reason text not null, done boolean not null default false, created timestamptz not null default now(), unique (room, who, target))`,
    `create table if not exists share_bans (author text primary key, created timestamptz not null default now())`,
  ]) await db.query(q);
  const q = async (sql, p = []) => (await db.query(sql, p)).rows; const one = async (sql, p) => (await q(sql, p))[0]; const today = () => kst(0, now());
  let swept = 0;
  const api = { today,
    /** 90일 동안 아무도 쓰지 않은 방과 오래된 기록을 지운다 */
    async sweep(force) {
      if (!force && now() - swept < 3600e3) return; swept = now();
      await q(`delete from rooms where used < $1::timestamptz - interval '90 days'`, [new Date(now()).toISOString()]);
      await q(`delete from room_days where day < $1::date - 13 or not exists (select 1 from room_members m where m.who = room_days.who)`, [today()]); await q('delete from room_cheers where day < $1::date - 6', [today()]); await q('delete from room_battles where finish < $1::date - 30', [today()]);
    },
    async banned(me) { return !!await one('select 1 from share_bans where author = $1', [me]); },
    async inRoom(me, room) { return one('select m.*, r.host = m.who as host from room_members m join rooms r on r.id = m.room where m.room = $1 and m.who = $2', [room, me]); },
    async count(me) { return (await one('select count(*)::int as n from room_members where who = $1', [me])).n; },
    async create(me, { name, color, nick, mine }) {
      const id = randomUUID();
      for (let i = 0; i < 5; i++) { const code = newCode(); if (await one(`with r as (insert into rooms (id, name, color, code, host) values ($1,$2,$3,$4,$5) on conflict (code) do nothing returning id) insert into room_members (room, who, id, nick, color) select id, $5, $6, $7, $8 from r returning room`, [id, name, color, code, me, randomUUID(), nick, mine])) return { id, code }; }
      throw new Error('code');
    },
    async peek(me, code) { return one(`select r.id, r.name, r.color, (select count(*)::int from room_members where room = r.id) as count, exists (select 1 from room_members where room = r.id and who = $2) as joined from rooms r where code = $1 and not exists (select 1 from room_kicks k where k.room = r.id and k.who = $2)`, [code, me]); },
    async join(me, room, { nick, color }) {
      if (await one('select 1 from room_members where room = $1 and nick = $2 and who <> $3', [room, nick, me])) return '이 방에 같은 별명이 있어요. 다른 별명을 적어주세요.';
      await q('insert into room_members (room, who, id, nick, color) values ($1,$2,$3,$4,$5) on conflict do nothing', [room, me, randomUUID(), nick, color]);
      // 동시에 들어와도 정원을 넘지 않게, 넣은 뒤에 순서를 다시 센다
      const n = (await one('select count(*)::int as n from room_members a, room_members b where a.room = $1 and a.who = $2 and b.room = a.room and (b.joined, b.who) <= (a.joined, a.who)', [room, me])).n;
      if (n > MAX_PEOPLE) { await q('delete from room_members where room = $1 and who = $2', [room, me]); return '방이 가득 찼어요. 한 방에 20명까지 들어올 수 있어요.'; } return null;
    },
    async list(me) {
      const rooms = await q(`select r.id, r.name, r.color, m.nick, (select json_agg(json_build_object('color', x.color, 'me', x.who = $1, 'logged', exists (select 1 from room_days d where d.who = x.who and d.day = $2 and d.logged)) order by x.joined) from room_members x where x.room = r.id) as people from room_members m join rooms r on r.id = m.room where m.who = $1 order by m.joined`, [me, today()]);
      const bs = await q(`select b.id, b.room, b.kind, b.mode, ${D('b.start')} as start, ${D('b.finish')} as finish, p.who is not null as joined from room_battles b join room_members m on m.room = b.room and m.who = $1 left join room_players p on p.battle = b.id and p.who = $1 where b.finish >= $2::date - 1`, [me, today()]);
      return rooms.map(r => ({ ...r, battles: bs.filter(b => b.room === r.id).map(({ room: _r, ...b }) => ({ ...b, state: stateOf(b.finish, now()) })).filter(b => b.state !== 'done') }));
    },
    async room(me, id) {
      const r = await one('select id, name, color, code, host from rooms where id = $1', [id]);
      const ms = await q(`select m.id, m.who, m.nick, m.color, exists (select 1 from room_reports x where x.room = m.room and x.target = m.who and x.who = $2) as mine_reported, (select count(*)::int from room_reports x where x.room = m.room and x.target = m.who and x.body = m.nick) as reports,
        (select coalesce(json_object_agg(${D('d.day')}, json_build_array(d.logged, d.moved, d.water)), '{}'::json) from room_days d where d.who = m.who and d.day > $3::date - 7) as days from room_members m where m.room = $1 order by m.joined`, [id, me, today()]);
      const pid = Object.fromEntries(ms.map(m => [m.who, m.id])); const muted = new Set(ms.filter(m => m.mine_reported).map(m => m.who));
      const cheers = (await q('select who, target, sticker from room_cheers where room = $1 and day = $2 order by who', [id, today()])).filter(c => pid[c.who] && pid[c.target] && !muted.has(c.who)).map(c => ({ from: pid[c.who], to: pid[c.target], sticker: c.sticker }));
      const bs = await q(`select b.id, b.kind, b.mode, ${D('b.start')} as start, ${D('b.finish')} as finish, b.who, (select coalesce(json_agg(json_build_object('who', p.who, 'team', p.team, 'v', (select coalesce(sum(v), 0)::int from room_scores s where s.battle = b.id and s.who = p.who)) order by p.joined), '[]'::json) from room_players p where p.battle = b.id) as players from room_battles b where b.room = $1 order by b.created desc limit 6`, [id]);
      const battles = bs.map(({ who, players, ...b }) => ({ ...b, state: stateOf(b.finish, now()), mine: who === me, players: players.filter(p => pid[p.who]).map(p => ({ id: pid[p.who], team: b.mode === 'team' ? p.team : null, v: p.v })) }));
      return { id: r.id, name: r.name, color: r.color, code: r.code, host: r.host === me, today: today(), members: ms.map(m => ({ id: m.id, nick: m.mine_reported || m.reports >= 3 ? HIDDEN : m.nick, color: m.color, me: m.who === me, host: m.who === r.host, reported: m.mine_reported, days: m.days })), cheers, battle: battles.find(b => b.state !== 'done') ?? null, last: battles.find(b => b.state === 'done') ?? null };
    },
    async edit(id, { name, color }) { await q('update rooms set name = $2, color = $3 where id = $1', [id, name, color]); },
    async me(me, id, { nick, color }) { if (await one('select 1 from room_members where room = $1 and nick = $2 and who <> $3', [id, nick, me])) return false; await q('update room_members set nick = $3, color = $4 where room = $1 and who = $2', [id, me, nick, color]); return true; },
    async renew(id) { for (let i = 0; i < 5; i++) { const code = newCode(); if (await one('update rooms set code = $2 where id = $1 and not exists (select 1 from rooms where code = $2) returning id', [id, code])) return code; } throw new Error('code'); },
    async byId(room, id) { return UUID.test(id ?? '') ? one('select who, nick from room_members where room = $1 and id = $2', [room, id]) : null; },
    /** 방에서 나간다. 그 방에 남긴 응원과 배틀 점수도 함께 지우고, 방장이면 먼저 들어온 사람에게 넘긴다 */
    async leave(who, room) {
      await q('delete from room_members where room = $1 and who = $2', [room, who]); await q('delete from room_cheers where room = $1 and (who = $2 or target = $2)', [room, who]);
      for (const t of ['room_players', 'room_scores']) await q(`delete from ${t} where who = $2 and battle in (select id from room_battles where room = $1)`, [room, who]);
      await q('update rooms r set host = (select m.who from room_members m where m.room = r.id order by m.joined, m.who limit 1) where id = $1 and host = $2 and exists (select 1 from room_members m where m.room = r.id)', [room, who]);
      await q('delete from rooms r where id = $1 and not exists (select 1 from room_members m where m.room = r.id)', [room]);
      await q('delete from room_days where who = $1 and not exists (select 1 from room_members where who = $1)', [who]);
    },
    async kick(who, room) { await q('insert into room_kicks (room, who) values ($1,$2) on conflict do nothing', [room, who]); await api.leave(who, room); },
    /** 모든 기록 삭제. 신고 기록에 남은 내 표시도 지운다 */
    async leaveAll(me) { for (const r of await q('select room from room_members where who = $1', [me])) await api.leave(me, r.room); await q('delete from room_reports where who = $1', [me]); await q('delete from room_kicks where who = $1', [me]); await q('delete from room_days where who = $1', [me]); },
    async cheer(me, room, target, sticker) { await q('insert into room_cheers (room, who, target, day, sticker) values ($1,$2,$3,$4,$5) on conflict (room, who, target, day) do update set sticker = excluded.sticker', [room, me, target, today(), sticker]); },
    async report(me, room, target, body, reason) { await q('insert into room_reports (id, room, who, target, body, reason) values ($1,$2,$3,$4,$5,$6) on conflict (room, who, target) do update set body = excluded.body, reason = excluded.reason, done = false', [randomUUID(), room, me, target, body, reason]); },
    async running(room) { return (await q(`select id, ${D('finish')} as finish from room_battles where room = $1 and finish >= $2::date - 1`, [room, today()])).some(b => stateOf(b.finish, now()) !== 'done'); },
    async startBattle(me, room, { kind, mode }) { const id = randomUUID(); await q('insert into room_battles (id, room, kind, mode, start, finish, who) values ($1,$2,$3,$4,$5::date,$5::date + 6,$6)', [id, room, kind, mode, today(), me]); await q('insert into room_players (battle, who) values ($1,$2)', [id, me]); return id; },
    async battle(room, id) { const b = UUID.test(id ?? '') && await one(`select id, kind, mode, who, ${D('start')} as start, ${D('finish')} as finish from room_battles where id = $1 and room = $2`, [id, room]); return b ? { ...b, state: stateOf(b.finish, now()) } : null; },
    /** 사람이 적은 팀에 넣는다 */
    async joinBattle(me, id) { await q('insert into room_players (battle, who, team) select $1, $2, case when count(*) filter (where team = 1) < count(*) filter (where team = 0) then 1 else 0 end from room_players where battle = $1 on conflict do nothing', [id, me]); },
    async quitBattle(me, id) { await q('delete from room_players where battle = $1 and who = $2', [id, me]); await q('delete from room_scores where battle = $1 and who = $2', [id, me]); await q('delete from room_battles b where id = $1 and not exists (select 1 from room_players where battle = b.id)', [id]); },
    async endBattle(id) { await q('delete from room_battles where id = $1', [id]); },
    /** 최근 7일만 받는다. 배틀 점수는 참가한 배틀의 기간 안에서 하루 상한까지만 받는다 */
    async sync(me, { days, battles }) {
      if (!await api.count(me)) return; const t = today(), from = plus(t, -6), to = plus(t, 1); const ok = d => DAY.test(d) && d >= from && d <= to;
      for (const d of (Array.isArray(days) ? days : []).slice(0, 8)) if (d && ok(d.day)) await q('insert into room_days (who, day, logged, moved, water) values ($1,$2,$3,$4,$5) on conflict (who, day) do update set logged = excluded.logged, moved = excluded.moved, water = excluded.water', [me, d.day, d.logged === true, d.moved === true, d.water === true]);
      for (const x of (Array.isArray(battles) ? battles : []).slice(0, MAX_ROOMS)) {
        if (!UUID.test(x?.id ?? '') || !x.days || typeof x.days !== 'object') continue; const b = await one(`select b.kind, ${D('b.start')} as start, ${D('b.finish')} as finish from room_battles b join room_players p on p.battle = b.id and p.who = $2 join room_members m on m.room = b.room and m.who = $2 where b.id = $1`, [x.id, me]); if (!b || stateOf(b.finish, now()) === 'done') continue;
        for (const [d, v] of Object.entries(x.days).slice(0, 8)) if (ok(d) && d >= b.start && d <= b.finish && Number.isFinite(v)) await q('insert into room_scores (battle, who, day, v) values ($1,$2,$3,$4) on conflict (battle, who, day) do update set v = excluded.v', [x.id, me, d, Math.min(CAPS[b.kind], Math.max(0, Math.round(v)))]);
      }
      await q('update rooms set used = $2 where id in (select room from room_members where who = $1)', [me, new Date(now()).toISOString()]);
    },
    // ---- 운영자용 ----
    async adminList() { return q(`select x.id, x.body, x.reason, x.created, x.target = 'room' as is_room, x.target, r.name as room from room_reports x join rooms r on r.id = x.room where not x.done order by x.created limit 200`); },
    /** hide 별명이나 방 이름을 지운다, ban 별명을 지우고 함께하기를 못 쓰게 한다, keep 그대로 둔다 */
    async moderate(id, action) {
      const x = await one('select room, target from room_reports where id = $1', [id]); if (!x) return false; const isRoom = x.target === 'room';
      if (action !== 'keep') { if (isRoom) await q(`update rooms set name = '모임방' where id = $1`, [x.room]); else await q(`update room_members set nick = '하루' || substr(id::text, 1, 4) where who = $1`, [x.target]); }
      if (action === 'ban' && !isRoom) { await q('insert into share_bans (author) values ($1) on conflict do nothing', [x.target]); for (const r of await q('select room from room_members where who = $1', [x.target])) await api.leave(x.target, r.room); }
      await q('update room_reports set done = true where target = $1 and room = $2', [x.target, x.room]);
      // 운영자가 문제없다고 본 별명은 신고 수로 다시 가려지지 않게 한다. 신고한 사람에게는 계속 가린다
      if (action === 'keep') await q(`update room_reports set body = '' where target = $1 and room = $2`, [x.target, x.room]); return true;
    },
  };
  await api.sweep(true); return api;
}

/** app: express, d: { store, who, safe, admin, clip, limit, ai, aiReady, guard, run, bank } */
export function mountRooms(app, d) {
  const { store: S, who, safe, admin, clip, limit } = d;
  if (!S) { app.use('/v1/rooms', (_q, r) => r.status(503).json({ error: '모임방을 준비하고 있어요. 잠시 후 다시 해주세요.' })); return; }
  const no = (res, error, code = 400) => void res.status(code).json({ error }); const color = v => (COLORS.includes(v) ? v : 'yellow');
  const go = f => [who, safe(async (req, res) => { req.me = authorOf(req.user); await f(req, res, req.body ?? {}); })];
  /** 방 안의 사람만 */
  const inside = f => go(async (req, res, b) => { const m = await S.inRoom(req.me, req.params.id); if (!m) return no(res, '이 방에 들어가 있지 않아요.', 404); await f(req, res, b, m); });
  const host = f => inside(async (req, res, b, m) => (m.host ? f(req, res, b, m) : no(res, '방장만 할 수 있어요.', 403)));
  const NICK = '별명을 다시 적어주세요. 10자까지 쓰고, 연락처나 거친 말은 쓸 수 없어요.', NAME = '방 이름을 다시 적어주세요. 14자까지 쓰고, 연락처나 거친 말은 쓸 수 없어요.', BAN = '운영 규칙을 어겨 모임방 이용이 제한됐어요. 기록 기능은 계속 쓸 수 있어요.', FULL = '모임방은 5개까지 들어갈 수 있어요.';
  const act = limit('room', 300), tries = limit('roomcode', 30), small = limit('roomedit', 40);

  app.get('/v1/rooms', act, go(async (req, res) => { S.sweep().catch(e => console.error('rooms', e?.message)); res.json({ rooms: await S.list(req.me) }); }));
  app.post('/v1/rooms', limit('roomnew', 10), go(async (req, res, b) => {
    const name = cleanName(b.name, 14), nick = cleanName(b.nick, 10); if (!name) return no(res, NAME); if (!nick) return no(res, NICK);
    if (await S.banned(req.me)) return no(res, BAN, 403); if (await S.count(req.me) >= MAX_ROOMS) return no(res, FULL); res.json(await S.create(req.me, { name, color: color(b.color), nick, mine: color(b.mine) }));
  }));
  app.post('/v1/rooms/sync', act, go(async (req, res, b) => { await S.sync(req.me, b); res.json({ ok: true }); }));
  const code = async (req, res, b) => { const c = typeof b.code === 'string' ? b.code.toUpperCase().replace(/[^A-Z0-9]/g, '') : ''; const r = c.length === 6 ? await S.peek(req.me, c) : null; if (!r) no(res, '맞는 방이 없어요. 코드를 다시 확인해 주세요.', 404); return r; };
  app.post('/v1/rooms/peek', tries, go(async (req, res, b) => { const r = await code(req, res, b); if (r) res.json({ id: r.id, name: r.name, color: r.color, count: r.count, joined: r.joined }); }));
  app.post('/v1/rooms/join', tries, go(async (req, res, b) => {
    const nick = cleanName(b.nick, 10); if (!nick) return no(res, NICK); if (await S.banned(req.me)) return no(res, BAN, 403); const r = await code(req, res, b); if (!r) return; if (r.joined) return res.json({ id: r.id });
    if (await S.count(req.me) >= MAX_ROOMS) return no(res, FULL); const err = await S.join(req.me, r.id, { nick, color: color(b.color) }); err ? no(res, err) : res.json({ id: r.id });
  }));
  app.delete('/v1/rooms', go(async (req, res) => { await S.leaveAll(req.me); res.json({ ok: true }); }));
  app.get('/v1/rooms/:id', act, inside(async (req, res) => res.json(await S.room(req.me, req.params.id))));
  app.delete('/v1/rooms/:id', inside(async (req, res) => { await S.leave(req.me, req.params.id); res.json({ ok: true }); }));
  app.post('/v1/rooms/:id/edit', small, host(async (req, res, b) => { const name = cleanName(b.name, 14); if (!name) return no(res, NAME); await S.edit(req.params.id, { name, color: color(b.color) }); res.json({ ok: true }); }));
  app.post('/v1/rooms/:id/me', small, inside(async (req, res, b) => { const nick = cleanName(b.nick, 10); if (!nick) return no(res, NICK); (await S.me(req.me, req.params.id, { nick, color: color(b.color) })) ? res.json({ ok: true }) : no(res, '이 방에 같은 별명이 있어요. 다른 별명을 적어주세요.'); }));
  app.post('/v1/rooms/:id/code', small, host(async (req, res) => res.json({ code: await S.renew(req.params.id) })));
  app.post('/v1/rooms/:id/kick', small, host(async (req, res, b) => { const t = await S.byId(req.params.id, b.member); if (!t || t.who === req.me) return no(res, '찾을 수 없어요.', 404); await S.kick(t.who, req.params.id); res.json({ ok: true }); }));
  app.post('/v1/rooms/:id/cheer', limit('roomcheer', 100), inside(async (req, res, b) => { const t = await S.byId(req.params.id, b.to); if (!t || t.who === req.me) return no(res, '찾을 수 없어요.', 404); if (!STICKERS.includes(b.sticker)) return no(res, '잘못된 요청이에요.'); await S.cheer(req.me, req.params.id, t.who, b.sticker); res.json({ ok: true }); }));
  app.post('/v1/rooms/:id/report', limit('roomreport', 20), inside(async (req, res, b) => {
    const reason = clip(b.reason, 60) || '이유 없음';
    if (b.member) { const t = await S.byId(req.params.id, b.member); if (!t || t.who === req.me) return no(res, '찾을 수 없어요.', 404); await S.report(req.me, req.params.id, t.who, t.nick, reason); } else await S.report(req.me, req.params.id, 'room', (await S.room(req.me, req.params.id)).name, reason);
    res.json({ ok: true });
  }));
  app.post('/v1/rooms/:id/battle', small, inside(async (req, res, b) => {
    if (!Object.hasOwn(CAPS, b.kind) || !MODES.includes(b.mode)) return no(res, '잘못된 요청이에요.'); const r = await S.room(req.me, req.params.id); if (r.members.length < 2) return no(res, '두 명부터 시작할 수 있어요. 친구를 먼저 불러보세요.');
    if (await S.running(req.params.id)) return no(res, '이미 달리고 있는 배틀이 있어요.'); res.json({ id: await S.startBattle(req.me, req.params.id, { kind: b.kind, mode: b.mode }) });
  }));
  const battle = f => inside(async (req, res, b, m) => { const x = await S.battle(req.params.id, req.params.b); if (!x || x.state === 'done') return no(res, '이미 끝난 배틀이에요.', 404); await f(req, res, x, m); });
  app.post('/v1/rooms/:id/battle/:b/join', small, battle(async (req, res, x) => { if (S.today() > plus(x.start, 2)) return no(res, '시작하고 사흘까지만 들어올 수 있어요. 다음 배틀에 함께해요.'); await S.joinBattle(req.me, x.id); res.json({ ok: true }); }));
  app.post('/v1/rooms/:id/battle/:b/quit', small, battle(async (req, res, x) => { await S.quitBattle(req.me, x.id); res.json({ ok: true }); }));
  app.delete('/v1/rooms/:id/battle/:b', small, battle(async (req, res, x, m) => { if (!m.host && x.who !== req.me) return no(res, '방장이나 시작한 사람만 끝낼 수 있어요.', 403); await S.endBattle(x.id); res.json({ ok: true }); }));

  app.get('/admin/api/rooms', admin, safe(async (_q, res) => res.json({ items: await S.adminList() })));
  app.post('/admin/api/rooms/:id/:action', admin, safe(async (req, res) => { if (!UUID.test(req.params.id) || !['keep', 'hide', 'ban'].includes(req.params.action)) return res.sendStatus(404); (await S.moderate(req.params.id, req.params.action)) ? res.json({ ok: true }) : res.sendStatus(404); }));
}
