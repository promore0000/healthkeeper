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
  ]) await db.query(q);
  const out = me => r => ({ id: r.id, title: r.title, foods: r.foods, photo: r.photo, uses: r.uses, mine: r.author === me, author: r.author });
  const COLS = 'id, author, title, foods, (photo is not null) as photo, uses';
  return {
    /** 문제가 있으면 문자열로 이유를, 없으면 저장할 값을 돌려준다 */
    check(b) {
      const title = clip(b.title, 40); const foods = shapeMeal({ foods: b.foods }).foods.map(({ guess: _g, ...f }) => f);
      if (title.length < 2) return '이름을 두 글자 이상 적어주세요.'; if (!foods.length) return '음식을 먼저 추가해 주세요.';
      if (BAD.test([title, ...foods.flatMap(f => [f.name, f.serving])].join(' '))) return '공유할 수 없는 표현이나 연락처, 링크가 들어 있어요.';
      if (foods.some(f => f.carb * 4 + f.protein * 4 + f.fat * 9 > f.kcal * 1.4 + 30)) return '열량과 탄수화물, 단백질, 지방이 서로 맞지 않아요. 영양 정보를 확인해 주세요.';
      return { title, foods };
    },
    async add(user, { title, foods, photo }) {
      const id = randomUUID(), author = authorOf(user);
      await db.query('insert into shares (id, author, title, foods, search, photo) values ($1,$2,$3,$4,$5,$6)', [id, author, title, JSON.stringify(foods), norm([title, ...foods.map(f => f.name)].join('|')), photo ?? null]);
      return id;
    },
    async find(user, q) {
      const k = norm(q).replace(/[\\%_]/g, '\\$&'); const me = authorOf(user);
      const r = await db.query(`select ${COLS} from shares where not hidden and ($1 = '' or search like '%' || $1 || '%') and not exists (select 1 from share_marks m where m.share = shares.id and m.who = $2 and m.kind = 'report') order by uses desc, created desc limit 30`, [k, me]);
      return r.rows.map(out(me));
    },
    async photo(id) { const r = await db.query('select photo from shares where id = $1 and not hidden', [id]); return r.rows[0]?.photo ? Buffer.from(r.rows[0].photo) : null; },
    async use(user, id) {
      const r = await db.query(`insert into share_marks (share, who, kind) select id, $2, 'use' from shares where id = $1 and author <> $2 on conflict do nothing returning share`, [id, authorOf(user)]);
      if (r.rows.length) await db.query('update shares set uses = uses + 1 where id = $1', [id]);
    },
    async report(user, id, reason) {
      await db.query(`insert into share_marks (share, who, kind, reason) select id, $2, 'report', $3 from shares where id = $1 on conflict do nothing`, [id, authorOf(user), clip(reason, 60)]);
      await db.query(`update shares set hidden = true where id = $1 and (select count(*) from share_marks where share = $1 and kind = 'report') >= ${HIDE_AT}`, [id]);
    },
    async remove(user, id) { return (await db.query('delete from shares where id = $1 and author = $2 returning id', [id, authorOf(user)])).rows.length > 0; },
    async removeAll(user) { const me = authorOf(user); await db.query('delete from shares where author = $1', [me]); await db.query('delete from share_marks where who = $1', [me]); },
    async reported() { return (await db.query(`select ${COLS}, hidden, (select json_agg(m.reason) from share_marks m where m.share = shares.id and m.kind = 'report') as reasons from shares where hidden or exists (select 1 from share_marks m where m.share = shares.id and m.kind = 'report') order by created desc limit 100`)).rows; },
    async moderate(id, action) { if (action === 'delete') await db.query('delete from shares where id = $1', [id]); else { await db.query(`delete from share_marks where share = $1 and kind = 'report'`, [id]); await db.query('update shares set hidden = false where id = $1', [id]); } },
  };
}
