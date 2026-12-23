/** 식약처 통합식품영양성분정보(공공데이터포털, 이용허락범위 제한 없음). 관리자 화면에서 CSV를 넣으면 여기에 쌓인다 */
import { createHash } from 'node:crypto';
import { clip } from './shape.js';
export const norm = s => String(s ?? '').normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ%.]/g, '');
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
export async function createFoodbank(db) {
  await db.query(`create table if not exists foods (id text primary key, kind text not null, rank smallint not null, name text not null, brand text not null, nkey text not null, skey text not null, serving text not null, kcal real not null, carb real not null, protein real not null, fat real not null, sugar real not null, sodium real not null, run bigint not null)`);
  await db.query('create index if not exists foods_nkey on foods (nkey text_pattern_ops)');
  // 글자 중간 검색을 빠르게 한다. 저장소가 지원하지 않으면 없이도 돌아간다
  try { await db.query('create extension if not exists pg_trgm'); await db.query('create index if not exists foods_skey on foods using gin (skey gin_trgm_ops)'); } catch (e) { console.warn('pg_trgm 없음:', e.message); }
  return {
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
    async find(q, limit = 40) {
      const words = String(q).split(/\s+/).map(norm).filter(Boolean).slice(0, 5), all = words.join(''); if (all.length < 2) return [];
      const esc = s => s.replace(/[\\%_]/g, '\\$&');
      const rows = (await db.query(`select * from foods where ${words.map((_, i) => `skey like $${i + 3}`).join(' and ')} order by (nkey = $1) desc, (nkey like $2) desc, (case when rank <= 4 then 0 else rank end), (kind = 'D' and serving in ('1인분 100g', '1인분 100ml', '100g', '100ml')), rank, length(nkey), nkey, (brand ~ '^[A-Za-z]'), brand, (serving like '1개%') desc limit 240`, [all, esc(all) + '%', ...words.map(w => `%${esc(w)}%`)])).rows;
      const seen = new Set(), out = []; // 조사 방법만 다른 같은 음식은 가장 믿을 만한 것 하나만 보여준다
      for (const r of rows) {
        r.brand = maker(r.brand); if (r.kind === 'D') r.serving = r.serving.replace(/^1인분 (100(g|ml))$/, '$1'); // 1인분이 얼마인지 적히지 않은 자료
        const n = Number(r.serving.match(/([\d.]+)(g|ml)$/)?.[1]) || 100, k = `${r.kind === 'D' ? 'D' : Math.round(r.kcal / n * 25)}|${r.nkey}|${norm(r.brand)}`; if (seen.has(k)) continue; seen.add(k); out.push({ id: 'p' + r.id, name: r.name, brand: r.brand || undefined, serving: r.serving, kcal: r.kcal, carb: r.carb, protein: r.protein, fat: r.fat, sugar: r.sugar, sodium: r.sodium, source: 'public' }); if (out.length >= limit) break; }
      return out;
    },
  };
}
