/** 식약처 통합식품영양성분정보(공공데이터포털, 이용허락범위 제한 없음). 관리자 화면에서 CSV를 넣으면 여기에 쌓인다 */
import { createHash } from 'node:crypto';
import { clip } from './shape.js';
import { choMatch, choRegex, distance, expand, HOT, isCho, isHot, nearest, norm, settle, typos } from './foodwords.js';
export { norm };
const num = v => { const s = String(v ?? '').replace(/,/g, '').trim(); const n = Number(s); return s && Number.isFinite(n) && n >= 0 ? n : null; };
const none = v => { const s = String(v ?? '').trim(); return !s || /^(해당\s*없음|없음|미상|-|null)$/i.test(s) ? '' : s; };
const size = v => { const m = String(v ?? '').replace(/,/g, '').match(/(\d+(?:\.\d+)?)\s*(kg|g|ml|l)(?![a-z])/i); if (!m) return null; const k = /^(kg|l)$/i.test(m[2]) ? 1000 : 1; const n = Number(m[1]) * k; return n > 0 ? { n, u: /g$/i.test(m[2]) ? 'g' : 'ml' } : null; };
const CITY = '서울|부산|대구|인천|광주|대전|울산|세종|수원|성남|용인|안양|안산|안성|평택|시흥|화성|김포|파주|이천|여주|양주|남양주|포천|오산|군포|의왕|하남|구리|고양|춘천|원주|강릉|횡성|청주|충주|제천|진천|음성|증평|괴산|천안|아산|논산|공주|서산|당진|예산|홍성|금산|전주|익산|군산|정읍|김제|완주|남원|목포|여수|순천|나주|광양|담양|장성|포항|경주|구미|김천|안동|영천|경산|칠곡|상주|창원|진주|김해|양산|밀양|거창|함안|창녕|제주|도농|기흥|반월|시화|신갈|대관령';
export const maker = v => none(v).replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|농업회사법인|농업회사|\(재\)/g, ' ')
  .replace(/\s+/g, ' ').trim().replace(/\s+\S*(공장|사업장)$/, '').replace(new RegExp(`(?<=\\S{2})\\s*(((${CITY})\\s?제?\\s?\\d*)|(제?\\s?\\d+))\\s?공장$`), '').trim(); // "빙그레 논산공장"은 "빙그레"로 보여준다
export const title = v => { const [a, ...b] = none(v).replace(/\s+/g, ' ').split('_').map(x => x.trim()).filter(Boolean); return a ? (b.length ? `${a}(${b.join(', ')})` : a) : ''; };
/** "홍합류_참담치(홍합)_육_생것_수입_평균" → "참담치(홍합), 육, 생것, 수입" */
export const rawTitle = v => { const p = none(v).split('_').map(x => x.trim()).filter(x => x && !/^(해당\s*없음|대표|평균)$/.test(x)); if (p.length > 1 && /류$/.test(p[0])) p.shift(); return p.join(', '); };
const one = (n, d) => Math.round(n * 10 ** d) / 10 ** d;
/** 한 번에 먹는 양. 낱개로 파는 작은 포장은 1개로, 큰 포장은 1회 섭취참고량으로 본다 */
export function portion(kind, base, ref, whole, brand) {
  const r = size(ref), w = size(whole);
  if (kind === 'P') { if (w && w.n >= 5 && w.n <= 600 && (!r || w.n <= r.n * 3)) return { ...w, t: '1개' }; if (r && r.n <= 1000) return { ...r, t: '1회' }; return { ...base, t: '' }; }
  if (kind === 'D') { if (brand && w && w.n <= 1500) return { ...w, t: '1인분' }; if (r && r.n >= 5 && r.n <= 1500) return { ...r, t: '1인분' }; if (w && w.n >= 5 && w.n <= 1500) return { ...w, t: '1인분' }; }
  return { ...base, t: '' };
}
/** row: [식품코드, 식품명, 식품기원코드, 기준량, 열량, 탄수화물, 단백질, 지방, 당류, 나트륨, 1회 분량, 식품중량, 업체명] */
export function shapeRow(kind, row) {
  if (!Array.isArray(row)) return null; const [, rawName, origin, rawBase, kcal, carb, protein, fat, sugar, sodium, ref, whole, rawBrand] = row;
  const name = clip(kind[0] === 'R' ? rawTitle(rawName) : title(rawName), 60), brand = clip(maker(rawBrand), 30), base = size(rawBase) ?? { n: 100, u: 'g' }, k = num(kcal); if (!norm(name) || k === null) return null;
  const c = num(carb) ?? 0, p = num(protein) ?? 0, f = num(fat) ?? 0; const per = 100 / base.n;
  // 자료의 입력 실수를 거른다: 기름(100g에 900kcal)보다 높거나, 단백질과 지방만으로도 적힌 열량을 넘는 것(당알코올이 든 음식은 탄수화물과 맞지 않아 빼고 본다)
  if (k * per > 910 || (c + p + f) * per > 105 || p * 4 + f * 9 > k * 1.3 + 30 * base.n / 100) return null;
  const s = portion(kind, base, ref, whole, brand), x = s.n / base.n; const serving = `${s.t ? s.t + ' ' : ''}${one(s.n, 1)}${s.u}`;
  const nkey = norm(name), bkey = norm(brand); const rank = kind === 'D' ? (brand ? 4 : { 3: 0, 1: 1, 4: 2 }[String(origin).trim()] ?? 3) : kind[0] === 'R' ? 5 : 6;
  return { id: createHash('sha256').update(`${kind}|${rank}|${nkey}|${bkey}|${serving}`).digest('hex').slice(0, 14), kind, rank, name, brand, nkey, skey: `${bkey}${nkey}${bkey}`, serving, kcal: one(k * x, 0), carb: one(c * x, 1), protein: one(p * x, 1), fat: one(f * x, 1), sugar: one((num(sugar) ?? 0) * x, 1), sodium: one((num(sodium) ?? 0) * x, 0) };
}
const COLS = ['id', 'kind', 'rank', 'name', 'brand', 'nkey', 'skey', 'serving', 'kcal', 'carb', 'protein', 'fat', 'sugar', 'sodium'];
const TYPES = ['text', 'text', 'smallint', 'text', 'text', 'text', 'text', 'text', 'real', 'real', 'real', 'real', 'real', 'real'];
export const KINDS = ['D', 'P', 'RA', 'RS']; // 음식, 가공식품, 원재료(농축산물), 원재료(수산물)
const WEAK = ['소스', '시즈닝', '다대기', '분말', '스프', '믹스', '베이스', '양념장', '육수', '향', '가루', '파우더', '사료', '퓨레', '농축액', '시럽', '추출', '토핑', '이유식', '진밥', '캔디', '사탕', '젤리', '크런치', '수육', '페이스트', '프리믹스', '반죽', '용']; // 그 음식 자체가 아니라 재료나 맛만 딴 상품
const PART = new Set(['면', '국물', '건더기', '라면만', '난백', '난황', '흰자', '노른자', '껍질', '분말', '동결건조', '말린것', '추출', '분말화한것']);
const CAFE = new Set(['스타벅스', '메가엠지씨커피', '이디야', '투썸플레이스', '컴포즈커피', '빽다방', '맥도날드', '버거킹', '롯데리아', '맘스터치', '파리바게뜨', '농심', '오뚜기', '오뚜기라면', '삼양식품', '팔도', '빙그레', '코카콜라음료', '매일유업', '서울우유협동조합', '남양유업', '롯데웰푸드', '오리온', '씨제이제일제당', '풀무원식품', '동원에프앤비', '하림'].map(norm));
const KIND = new Set('커피 햄버거 버거 닭튀김 치킨 냉면 주먹밥 초밥 만두 빵 케이크 아이스크림 프라푸치노 음료 차 주스 달걀부침'.split(' ')); // 괄호 안이 재료가 아니라 그 메뉴의 이름인 갈래
/** 찾는 말과 얼마나 어울리는지. 낮을수록 앞에 온다. v는 낱말 묶음, cost는 그 묶음이 얼마나 바뀐 말인지, main은 그 말 자체가 한 음식인지("달걀"을 찾을 때 "라면(달걀)"을 뒤로 보낸다) */
export function score(r, v, cost = 0, main = false) {
  const seg = r.seg ??= r.name.split(/[(),]/).map(norm).filter(Boolean), bkey = r.bkey ??= norm(r.brand); let w = v, byBrand = false;
  // 상표로 이미 맞은 낱말은 빼고 이름을 본다
  if (bkey) { const rest = v.filter(x => x.length < 2 || !bkey.includes(x)); if (rest.length < v.length) { byBrand = true; w = rest; } else if (v.length === 1 && v[0].length > bkey.length + 1 && v[0].startsWith(bkey)) { byBrand = true; w = [v[0].slice(bkey.length)]; } }
  if (byBrand && v.length === 1 && r.nkey.includes(v[0]) && w.length === 0) { byBrand = false; w = v; }
  const q = w.join(''), n = r.nkey, D = r.kind === 'D', raw = r.kind[0] === 'R', own = D && !r.brand; let s;
  if (!q) s = 6 + Math.min(3, n.length * 0.12) - (D ? 1.5 : 0) - (seg.some(isHot) ? 2.5 : 0) - (bkey === v.join('') ? 1 : 0);
  else {
    const at = seg.indexOf(q), rev = [...w].reverse().join('');
    if (raw && seg[0] === q) s = seg.length === 1 ? 0.6 : seg.length > 2 ? 5.5 + seg.length * 0.2 : seg[1] === '생것' ? 0.5 : /^(삶은|찐|구운|데친)것$/.test(seg[1]) ? 0.8 : 5.6;
    else if (n === q || n === rev) s = own ? 0 : D ? 1.5 : 2.5;
    else if (at >= 0) s = own ? (at ? 1.2 : 2) : D ? (at ? 2.2 : 2.6) : raw ? 6.5 : 5;
    else if (w.length > 1 && w.every(x => seg.some(y => y === x))) s = own ? 1.5 : 3.5;
    else if (w.length > 1 && w.every(x => n.includes(x))) s = (own ? 4 : D ? 5 : raw ? 5 : 7) - (seg.some(x => x === q || x === rev) ? 1 : 0) - (n.startsWith(w[0]) ? 0.7 : 0);
    else if (n.startsWith(q)) s = own ? 6 : D ? 7 : raw ? 8 : 7;
    else if (n.endsWith(q) || seg[0].endsWith(q)) s = own ? 6 : D ? 7 : raw ? 9 : 7.6;
    else if (n.includes(q)) s = own ? 8 : D ? 8.6 : raw ? 10 : 9.4;
    else if (w.every(x => r.skey.includes(x))) s = 11; else return Infinity;
    s += Math.min(2.5, Math.max(0, n.length - q.length) * 0.12); if (isHot(n) || (D && seg.some(isHot))) s -= n === q ? 0.5 : own || r.kind === 'P' ? 2 : 0.6;
    if (main && at > 0 && !KIND.has(seg[0]) && !raw) s += 3; const extra = n.replace(q, ''); if (n !== q && WEAK.some(x => extra.includes(x) && !q.includes(x))) s += 4; if (seg.length > 1 && seg.some(x => PART.has(x) && !q.includes(x))) s += 4;
  }
  if (r.brand && /^[^가-힣]*$/.test(r.brand)) s += 5; else if (CAFE.has(bkey)) s -= 0.6; // 외국어로만 적힌 회사는 뒤로
  if (D && /^(1인분 )?100(g|ml)$/.test(r.serving)) s += 1.3; // 1인분이 얼마인지 모르는 자료
  return s + r.rank * 0.05 + cost;
}
const grams = v => [...new Set(v.flatMap(w => Array.from({ length: Math.max(0, w.length - 1) }, (_, i) => w.slice(i, i + 2))))];
const esc = s => s.replace(/[\\%_]/g, '\\$&');
export async function createFoodbank(db) {
  await db.query(`create table if not exists foods (id text primary key, kind text not null, rank smallint not null, name text not null, brand text not null, nkey text not null, skey text not null, serving text not null, kcal real not null, carb real not null, protein real not null, fat real not null, sugar real not null, sodium real not null, run bigint not null)`);
  await db.query('create index if not exists foods_nkey on foods (nkey text_pattern_ops)');
  // 두 글자씩 끊은 색인. 한글은 두 글자 낱말이 많은데 세 글자 단위 색인(pg_trgm)은 두 글자를 찾지 못해 전체를 훑는다.
  // 처음 한 번은 30만 건에 몇십 초가 걸리므로 뒤에서 만들고, 그동안과 실패했을 때는 색인 없이 찾는다
  let fast = false; const ready = (async () => {
    try {
      await db.query(`create index if not exists foods_main on foods (nkey text_pattern_ops) where kind <> 'P'`);
      if (!(await db.query(`select to_regprocedure('food_bi(text)') is not null as ok`)).rows[0].ok) await db.query(`create function food_bi(s text) returns text[] language sql immutable strict parallel safe cost 200 as $$ select coalesce(array_agg(distinct substr(s, i, 2)), '{}') from generate_series(1, length(s) - 1) i $$`);
      await db.query('create index if not exists foods_bi on foods using gin (food_bi(skey))'); fast = true;
      if (!(await db.query(`select count(*)::int as n from pg_statistic s join pg_class c on c.oid = s.starelid where c.relname = 'foods_bi'`)).rows[0].n) await db.query('analyze foods');
    } catch (e) { console.warn('음식 색인:', e.message); }
  })();
  const COL = 'id, kind, rank, name, brand, nkey, skey, serving, kcal, carb, protein, fat, sugar, sodium';
  const near = 'length(nkey), nkey', abroad = `(brand ~ '^[A-Za-z]')`, bind = args => x => `$${args.push(x)}`;
  const run = async (parts, args) => (await db.query(parts.map(p => `(${p})`).join(' union all '), args)).rows;
  const like = ($, v, col = 'skey') => v.map(w => `${col} like ${$(`%${esc(w)}%`)}`).join(' and ');
  /** 먼저 싼 것: 이름이 같은 것, 음식과 원재료(2만 건), 그 말로 시작하는 상품. 값은 모두 $n으로 넘긴다 */
  async function first(vs, split) {
    const args = [], $ = bind(args), joined = [...new Set(vs.flatMap(v => [v.join(''), [...v].reverse().join('')]))], hot = HOT.filter(h => vs.some(v => v.every(w => w.length > 1 && h.includes(w)))).slice(0, 24);
    return run([`select ${COL} from foods where nkey = any(${$([...joined, ...hot])}::text[]) order by ${abroad}, rank limit 160`,
      `select ${COL} from foods where kind <> 'P' and (${[...vs, ...split].map(v => `(${like($, v)})`).join(' or ')}) order by (brand <> ''), ${near} limit 160`,
      `select ${COL} from foods where kind = 'P' and (${vs.map(v => `nkey like ${$(esc(v.join('')) + '%')}`).join(' or ')}) order by ${abroad}, ${near} limit 90`], args);
  }
  /** 이름이나 회사 가운데에 들어 있는 상품. 묶음마다 따로 찾아 합친다(OR로 묶으면 찾은 줄마다 조건을 다시 계산해서 열 배 넘게 느리다). || ''는 느린 세 글자 색인을 고르지 않게 한다 */
  async function inside(vs) {
    const args = [], $ = bind(args), use = vs.filter(v => v.some(w => w.length > 1)); if (!use.length) return [];
    return run([`select ${COL} from (${use.map(v => `select * from foods where ${fast ? `food_bi(skey) @> ${$(grams(v))}::text[] and ` : ''}${like($, v, fast ? `skey || ''` : 'skey')} and kind = 'P'`).join(' union all ')}) x order by ${abroad}, ${near} limit 110`], args);
  }
  /** 점수를 매기고, 조사 방법이나 회사만 다른 같은 음식이 줄을 채우지 않게 고른다 */
  function pick(rows, vs, split, limit) {
    const heads = new Set(vs.map(v => v.join(''))), main = rows.filter(r => (r.kind[0] === 'R' || r.kind === 'D' && !r.brand ? heads.has(norm(r.name.split(/[(,]/)[0])) : heads.has(r.nkey))).length > 1; const ids = new Set(), list = []; for (const r of rows) { if (ids.has(r.id)) continue; ids.add(r.id); r.brand = maker(r.brand); const s = Math.min(...vs.map((v, i) => score(r, v, Math.min(i, 4) * 0.12, main)), ...split.map(v => score(r, v, 2.5))); r.s = s; if (s < 100) list.push([s, r]); }
    list.sort((a, b) => a[0] - b[0] || a[1].nkey.length - b[1].nkey.length || (a[1].nkey < b[1].nkey ? -1 : a[1].nkey > b[1].nkey ? 1 : 0) || a[1].rank - b[1].rank || /^1개/.test(b[1].serving) - /^1개/.test(a[1].serving));
    const seen = new Set(), times = new Map(), keep = [], later = [];
    for (const [, r] of list) {
      if (r.kind === 'D') r.serving = r.serving.replace(/^1인분 (100(g|ml))$/, '$1'); // 1인분이 얼마인지 적히지 않은 자료
      const n = Number(r.serving.match(/([\d.]+)(g|ml)$/)?.[1]) || 100, k = `${r.kind === 'D' ? 'D' : Math.round(r.kcal / n * 25)}|${r.nkey}|${norm(r.brand)}`; if (seen.has(k)) continue; seen.add(k);
      const t = (times.get(r.nkey) ?? 0) + 1; times.set(r.nkey, t); (t > 4 ? later : keep).push(r);
    }
    return [...keep, ...later].slice(0, limit);
  }
  const shape = r => ({ id: 'p' + r.id, name: r.name, brand: r.brand || undefined, serving: r.serving, kcal: r.kcal, carb: r.carb, protein: r.protein, fat: r.fat, sugar: r.sugar, sodium: r.sodium, source: 'public' });
  async function search(words, limit) {
    const vs = expand(words); // "돼지국밥"은 자료에 "국밥(돼지머리)"로 있어서 둘로 나눈 것도 음식 자료에서만 본다
    const split = vs.filter(v => v.length === 1 && v[0].length > 2 && v[0].length < 11).slice(0, 4).flatMap(([a]) => Array.from({ length: a.length - 2 }, (_, i) => [a.slice(0, i + 2), a.slice(i + 2)])).filter(([, b]) => b.length > 1 || /[죽국밥탕찜떡빵면전회]/.test(b)).slice(0, 14);
    const rows = await first(vs, split), got = pick(rows, vs, split, limit); if (got.length >= limit && got[Math.floor(limit / 2)].s < 9) return got;
    return pick([...rows, ...await inside(vs)], vs, split, limit);
  }
  const known = async list => (list.length ? (await db.query('select nkey, count(*)::int as n, min(case when rank <= 5 then 0 else 1 end)::int as p from foods where nkey = any($1::text[]) group by nkey', [list])).rows : []);
  /** 오타를 고친 낱말. 아는 말, 그다음 저장소에 있는 이름 순서로 본다 */
  async function fix(words) {
    const all = words.join(''), one = async w => { const v = nearest(w); if (v && v !== w) return v; if (v === w) return null; const m = typos(w), rows = await known([...m.keys()]); return rows.map(r => [m.get(r.nkey) + r.p * 0.5 - Math.min(0.6, Math.log10(r.n) * 0.3), r.nkey]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null; };
    const whole = await one(all); if (whole) return [whole]; if (words.length < 2) return null;
    const have = new Set((await known(words)).map(r => r.nkey)); const out = []; for (const w of words) out.push(have.has(w) ? w : (await one(w)) ?? w); return out.some((w, i) => w !== words[i]) ? out : null;
  }
  async function byCho(cho, limit) {
    const hot = HOT.filter(h => choMatch(cho, h)).slice(0, 60);
    const rows = (await db.query(`(select ${COL} from foods where nkey = any($1::text[]) order by (kind = 'P'), (brand <> ''), rank limit 160) union all (select ${COL} from foods where kind <> 'P' and nkey ~ $2 order by (brand <> ''), length(nkey), nkey limit 160)`, [hot, '^' + choRegex(cho)])).rows;
    const len = cho.length; for (const r of rows) r.cs = Math.min(8, (norm(r.name.split(/[(,]/)[0]).length - len) * 0.6 + (r.nkey.length - len) * 0.15) + (isHot(r.nkey) ? -3 : 0) + (r.brand ? 1.5 : 0) + (r.kind === 'P' ? 1 : 0) + (hot.indexOf(r.nkey) + 1) * 0.001;
    const m = new Map(); for (const r of rows.sort((a, b) => a.cs - b.cs)) { r.brand = maker(r.brand); const k = r.nkey; const l = m.get(k) ?? []; if (l.length < 2 && !l.some(x => x.brand === r.brand)) { l.push(r); m.set(k, l); } } const out = [...m.values()].flat();
    // 글자 수까지 맞는 흔한 이름이 있으면 그 이름으로 찾은 것을 앞에 둔다
    const same = hot.find(h => h.length === len); if (!same) return out.slice(0, limit); const head = (await search([same], 12)).filter(r => r.s < 5).slice(0, 5), ids = new Set(head.map(r => r.id)); return [...head, ...out.filter(r => !ids.has(r.id))].slice(0, limit);
  }
  return {
    /** 색인이 다 만들어지면 끝난다. 기다리지 않아도 검색은 된다 */ ready,
    async put(kind, run, rows) {
      const m = new Map(); for (const r of rows) { const f = shapeRow(kind, r); if (f) m.set(f.id, f); } const v = [...m.values()]; if (!v.length) return 0;
      const vals = COLS.map(c => v.map(f => f[c]));
      await db.query(`insert into foods (${COLS.join(',')}, run) select u.*, $${COLS.length + 1}::bigint from unnest(${TYPES.map((t, i) => `$${i + 1}::${t}[]`).join(',')}) u on conflict (id) do update set run = excluded.run, ${COLS.slice(8).map(c => `${c} = excluded.${c}`).join(', ')}`, [...vals, run]);
      return v.length;
    },
    /** 이번에 넣지 않은 예전 자료를 지운다. 새 자료가 예전의 절반도 안 되면 잘못된 파일로 보고 새로 들어온 것을 두고 멈춘다 */
    async finish(kind, run) {
      const [c] = (await db.query('select count(*)::int as n, (count(*) filter (where run = $2))::int as fresh from foods where kind = $1', [kind, run])).rows;
      if (!c.fresh || c.fresh < (c.n - c.fresh) / 2) return { ok: false, ...c }; await db.query('delete from foods where kind = $1 and run <> $2', [kind, run]); db.query('analyze foods').catch(() => {}); return { ok: true, n: c.fresh, fresh: c.fresh };
    },
    async status() { const r = (await db.query('select kind, count(*)::int as n, max(run)::float8 as at from foods group by kind')).rows; return KINDS.map(k => ({ kind: k, n: 0, at: null, ...r.find(x => x.kind === k) })); },
    /** 돌려준 배열의 hint에는 고쳐서 찾은 말이 들어 있다. 적은 그대로 찾았으면 없다 */
    async find(q, limit = 40) {
      const words = String(q).split(/\s+/).map(norm).map(settle).filter(Boolean).slice(0, 5), all = words.join(''); if (!all || (all.length < 2 && !/[가-힣]/.test(all)) || /^[%.]+$/.test(all)) return [];
      const give = (rows, hint) => { const out = rows.map(shape); if (hint) out.hint = hint; return out; };
      if (isCho(all)) return give(await byCho(all, limit)); if (all.length < 3 && !/[가-힣]{1}|[0-9a-z]{2}/.test(all)) return [];
      const got = await search(words, limit); if (got.length >= 5 || all.length < 2) return give(got);
      // 결과가 적으면 오타로 보고 고쳐서 한 번 더 찾는다
      const fixed = await fix(words); if (fixed && !(got.length > 1 && distance(fixed.join(''), all) > 0.9)) { const more = await search(fixed, limit); if (more.length > got.length) return give(merge(got.filter(r => distance(r.nkey, all) < 1), more, limit), fixed.join(' ')); }
      if (got.length) return give(got);
      // 그래도 없으면 낱말 안에서 아는 이름을 찾는다. 우리말은 뒤쪽이 음식 종류라서 뒤에 있는 긴 이름을 고른다
      const subs = []; for (let i = 0; i < all.length; i++) for (let j = i + 2; j <= all.length; j++) if (j - i < all.length) subs.push(all.slice(i, j));
      const rows = await known(subs.slice(0, 200)); for (const w of subs) if (isHot(w) && !rows.some(r => r.nkey === w)) rows.push({ nkey: w, n: 1, p: 0 });
      const best = rows.filter(r => !r.p || r.n > 2 || isHot(r.nkey)).sort((a, b) => (b.nkey.length + (all.endsWith(b.nkey) ? 1.5 : 0) - b.p) - (a.nkey.length + (all.endsWith(a.nkey) ? 1.5 : 0) - a.p))[0];
      return best ? give(await search([best.nkey], Math.min(limit, 20)), best.nkey) : [];
    },
  };
}
const merge = (a, b, limit) => { const s = new Set(a.map(r => r.id)); return [...b.slice(0, 3), ...a.filter(r => !b.slice(0, 3).some(x => x.id === r.id)), ...b.slice(3).filter(r => !s.has(r.id))].slice(0, limit); };
