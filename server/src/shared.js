/** 사용자들이 공유한 식단. db는 pg Pool처럼 query(sql, params) => {rows}를 가진 객체 */
import { createHash, randomUUID } from 'node:crypto';
import { clip, shapeMeal } from './shape.js';
const BAD = /씨발|시발|병신|개새|좆|보지|자지|섹스|야동|카톡\s*id|텔레그램|토토|바카라|https?:|www\.|\d{2,3}-?\d{3,4}-?\d{4}/i;
const norm = s => s.toLowerCase().replace(/[\s()·,]/g, '');
export const authorOf = id => createHash('sha256').update('hk-author:' + id).digest('hex').slice(0, 20);
export const HIDE_AT = 3;
export async function createShared(db) {
  for (const q of [
    `create table if not exists shares (id uuid primary key, author text not null, title text not null, foods jsonb not null, search text not null, photo bytea, uses int not null default 0, hidden boolean not null default false, created timestamptz not null default now())`,
    `create index if not exists shares_author on shares(author)`,
    `create table if not exists share_marks (share uuid not null references shares(id) on delete cascade, who text not null, kind text not null, reason text, created timestamptz not null default now(), primary key (share, who, kind))`,
    `create table if not exists share_bans (author text primary key, created timestamptz not null default now())`,
    `create table if not exists ai_counts (day date not null, k text not null, n int not null, primary key (day, k))`,
    `create table if not exists ai_usage (day date not null, model text not null, paid boolean not null, calls int not null default 0, tin bigint not null default 0, tout bigint not null default 0, primary key (day, model, paid))`,
    `create table if not exists ai_reports (id uuid primary key, kind text not null, reason text not null, body text not null, created timestamptz not null default now())`,
  ]) await db.query(q);
  const out = me => r => ({ id: r.id, title: r.title, foods: r.foods, photo: r.photo, uses: r.uses, mine: r.author === me, author: r.author });
  const COLS = 'id, author, title, foods, (photo is not null) as photo, uses';
  return {
    /** AI 비용을 어림하기 위한 하루 합계. 누가 무엇을 물었는지는 남기지 않는다 */
    /** 오늘 쓴 AI 횟수. 지난 날의 것은 지운다 */
    async loadCounts(day) { await db.query('delete from ai_counts where day < $1', [day]); return { day, used: (await db.query('select k, n from ai_counts where day = $1', [day])).rows.map(r => [r.k, r.n]) }; },
    async saveCount(day, k, n) { await db.query('insert into ai_counts (day, k, n) values ($1, $2, $3) on conflict (day, k) do update set n = excluded.n', [day, k, n]); },
    async addUsage({ model, paid, tin, tout }) { await db.query(`insert into ai_usage (day, model, paid, calls, tin, tout) values ((now() at time zone 'Asia/Seoul')::date, $1, $2, 1, $3, $4) on conflict (day, model, paid) do update set calls = ai_usage.calls + 1, tin = ai_usage.tin + excluded.tin, tout = ai_usage.tout + excluded.tout`, [model, paid, tin, tout]); },
    /** 한국 날짜로 오늘 부른 AI 횟수. 서버가 다시 켜져도 하루 전체 한도를 이어서 센다 */
    async spent() { const r = (await db.query(`select ((now() at time zone 'Asia/Seoul')::date)::text as day, coalesce(sum(calls) filter (where not paid), 0)::int as free, coalesce(sum(calls) filter (where paid), 0)::int as paid from ai_usage where day = (now() at time zone 'Asia/Seoul')::date`)).rows[0]; return r; },
    async usage() { return (await db.query(`select model, sum(calls)::int as calls, sum(tin)::float8 as tin, sum(tout)::float8 as tout, count(distinct day)::int as days from ai_usage where day > (now() at time zone 'Asia/Seoul')::date - 14 group by model order by calls desc`)).rows; },
    /** 문제가 있으면 문자열로 이유를, 없으면 저장할 값을 돌려준다 */
    check(b) {
      const title = clip(b.title, 40); const foods = shapeMeal({ foods: b.foods }).foods.map(({ guess: _g, ...f }) => f);
      if (title.length < 2) return '이름을 두 글자 이상 적어주세요.'; if (!foods.length) return '음식을 먼저 추가해 주세요.';
      if (BAD.test([title, ...foods.flatMap(f => [f.name, f.brand ?? '', f.serving])].join(' '))) return '공유할 수 없는 표현이나 연락처, 링크가 들어 있어요.';
      if (foods.some(f => f.carb * 4 + f.protein * 4 + f.fat * 9 > f.kcal * 1.4 + 30)) return '열량과 탄수화물, 단백질, 지방이 서로 맞지 않아요. 영양 정보를 확인해 주세요.';
      return { title, foods };
    },
    async add(user, { title, foods, photo }) {
      const id = randomUUID(), author = authorOf(user);
      await db.query('insert into shares (id, author, title, foods, search, photo) values ($1,$2,$3,$4,$5,$6)', [id, author, title, JSON.stringify(foods), norm([title, ...foods.map(f => `${f.brand ?? ''}${f.name}${f.brand ?? ''}`)].join('|')), photo ?? null]);
      return id;
    },
    async find(user, q) {
      const k = norm(q).replace(/[\\%_]/g, '\\$&'); const me = authorOf(user);
      const r = await db.query(`select ${COLS} from shares where not hidden and ($1 = '' or search like '%' || $1 || '%') and not exists (select 1 from share_marks m where m.share = shares.id and m.who = $2 and m.kind in ('report', 'done')) order by uses desc, created desc limit 30`, [k, me]);
      return r.rows.map(out(me));
    },
    async photo(id) { const r = await db.query('select photo from shares where id = $1 and not hidden', [id]); return r.rows[0]?.photo ? Buffer.from(r.rows[0].photo) : null; },
    async use(user, id) {
      const r = await db.query(`insert into share_marks (share, who, kind) select id, $2, 'use' from shares where id = $1 and author <> $2 on conflict do nothing returning share`, [id, authorOf(user)]);
      if (r.rows.length) await db.query('update shares set uses = uses + 1 where id = $1', [id]);
    },
    /** quiet: 같은 곳에서 되풀이한 신고. 그 사람에게만 가리고 수에는 넣지 않는다 */
    async report(user, id, reason, quiet = false) {
      await db.query(`insert into share_marks (share, who, kind, reason) select id, $2, $4, $3 from shares where id = $1 on conflict do nothing`, [id, authorOf(user), clip(reason, 60), quiet ? 'done' : 'report']);
      await db.query(`update shares set hidden = true where id = $1 and (select count(*) from share_marks where share = $1 and kind = 'report') >= ${HIDE_AT}`, [id]);
    },
    async remove(user, id) { return (await db.query('delete from shares where id = $1 and author = $2 returning id', [id, authorOf(user)])).rows.length > 0; },
    async removeAll(user) { const me = authorOf(user); await db.query('delete from shares where author = $1', [me]); await db.query('delete from share_marks where who = $1', [me]); },
    async banned(user) { return (await db.query('select 1 from share_bans where author = $1', [authorOf(user)])).rows.length > 0; },
    /** AI 답변 신고. 누가 보냈는지는 남기지 않고 90일이 지나면 지운다 */
    async flagAi({ kind, reason, text }) { await db.query('insert into ai_reports (id, kind, reason, body) values ($1,$2,$3,$4)', [randomUUID(), kind, reason, text]); await db.query(`delete from ai_reports where created < now() - interval '90 days'`); },
    // ---- 운영자용 ----
    async aiReports() { return (await db.query('select id, kind, reason, body, created from ai_reports order by created desc limit 200')).rows; },
    async clearAi(id) { await db.query('delete from ai_reports where id = $1', [id]); },
    async adminList(view, q) {
      const where = { reported: `exists (select 1 from share_marks m where m.share = shares.id and m.kind = 'report')`, hidden: 'hidden', all: 'true' }[view];
      const r = await db.query(`select ${COLS}, hidden, created, exists (select 1 from share_bans b where b.author = shares.author) as banned,
        (select coalesce(json_agg(json_build_object('reason', m.reason, 'at', m.created) order by m.created), '[]'::json) from share_marks m where m.share = shares.id and m.kind = 'report') as reports
        from shares where ${where} and ($1 = '' or search like '%' || $1 || '%')
        order by ${view === 'reported' ? `(select min(m.created) from share_marks m where m.share = shares.id and m.kind = 'report')` : 'created desc'} limit 100`, [norm(q).replace(/[\\%_]/g, '\\$&')]);
      return r.rows;
    },
    async adminSummary() {
      const r = await db.query(`select (select count(*)::int from shares) as total, (select count(*)::int from shares where created > now() - interval '24 hours') as fresh, (select count(*)::int from shares where hidden) as hidden, (select count(*)::int from ai_reports) as flags,
        (select count(distinct share)::int from share_marks where kind = 'report') as reported, (select count(distinct share)::int from share_marks where kind = 'report' and created < now() - interval '24 hours') as late, pg_database_size(current_database())::float8 as bytes`);
      return { ...r.rows[0], bans: (await db.query('select author, created from share_bans order by created desc limit 200')).rows };
    },
    async adminPhoto(id) { const r = await db.query('select photo from shares where id = $1', [id]); return r.rows[0]?.photo ? Buffer.from(r.rows[0].photo) : null; },
    async moderate(id, action) {
      if (action === 'delete') return void await db.query('delete from shares where id = $1', [id]);
      // 처리한 신고는 done으로 남겨서, 신고한 사람에게는 계속 보이지 않게 한다
      await db.query(`delete from share_marks d using share_marks r where d.share = $1 and d.kind = 'done' and r.share = d.share and r.who = d.who and r.kind = 'report'`, [id]);
      await db.query(`update share_marks set kind = 'done' where share = $1 and kind = 'report'`, [id]);
      await db.query('update shares set hidden = $2 where id = $1', [id, action === 'hide']);
    },
    async ban(author, on) {
      if (!on) return void await db.query('delete from share_bans where author = $1', [author]);
      await db.query('insert into share_bans (author) values ($1) on conflict do nothing', [author]);
      for (const r of (await db.query('select id from shares where author = $1', [author])).rows) await this.moderate(r.id, 'hide');
    },
  };
}
