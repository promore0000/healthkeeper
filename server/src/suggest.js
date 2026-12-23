/** 남은 열량에 맞는 메뉴. 받는 것은 열량 범위와 끼니뿐이다. AI를 쓰지 않고 음식 자료에서 고른다 */
import { maker } from './foodbank.js';
const SLOTS = ['breakfast', 'lunch', 'dinner', 'snack'];
const CHAINS = ['맥도날드', '버거킹', '롯데리아', '맘스터치', '서브웨이', '써브웨이', '본죽', '본도시락', '한솥', '김가네', '바르다김선생', '이삭토스트', '파리바게뜨', '뚜레쥬르', '스타벅스', '투썸플레이스', '이디야', '노브랜드버거', '신전떡볶이', '도미노피자', '피자헛', '미스터피자', '샐러디', '교촌치킨', '교촌', '굽네치킨', '놀부', '새마을식당', '홍콩반점', '역전우동', 'KFC'];
/** 편의점과 마트에서 바로 먹을 수 있는 것. 이름이 이 말로 끝나는 상품만 고른다 */
const READY = { meal: ['도시락', '김밥', '삼각김밥', '주먹밥', '샌드위치', '덮밥', '비빔밥', '볶음밥', '컵밥', '샐러드', '죽', '파스타', '버거', '닭가슴살'], snack: ['샌드위치', '삼각김밥', '주먹밥', '샐러드', '단백질바', '프로틴바', '닭가슴살', '요거트', '그래놀라', '구운란'] };
const DRINK = /^(커피|차|주스|음료|프라푸치노|스무디|에이드|라떼|쉐이크|셰이크|빙수|케이크|아이스크림|쿠키|마카롱|도넛|초콜릿|녹차|밀크티|핫초코|[^(]*차\()/; const NOT = '소스|드레싱|양념|이유식|유아|아기|육수|시즈닝|토핑|용\\)|믹스|키트|재료|속재료|과자|세트';
const day = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const okRow = r => r.kcal > 0 && r.sodium <= 2500 && Math.abs(r.carb * 4 + r.protein * 4 + r.fat * 9 - r.kcal) <= r.kcal * 0.25; // 입력이 틀린 자료와 지나치게 짠 것은 권하지 않는다
export async function createSuggest(db) {
  const COL = 'id, kind, name, brand, nkey, serving, kcal, carb, protein, fat, sugar, sodium'; const cache = new Map(); let bi = false;
  const shape = r => ({ id: 'p' + r.id, name: r.name, brand: maker(r.brand) || undefined, serving: r.serving, kcal: r.kcal, carb: r.carb, protein: r.protein, fat: r.fat, sugar: r.sugar, sodium: r.sodium, source: 'public' });
  /** 같은 이름과 같은 회사가 줄을 채우지 않게 고른다 */
  const pick = (rows, n, per) => { const names = new Set(), brands = new Map(), out = []; for (const r of rows) { const b = maker(r.brand); if (!okRow(r) || names.has(r.nkey) || (brands.get(b) ?? 0) >= per) continue; names.add(r.nkey); brands.set(b, (brands.get(b) ?? 0) + 1); out.push(shape(r)); if (out.length >= n) break; } return out; };
  return {
    async menus({ min, max, slot }) {
      const lo = Math.floor(min / 50) * 50, hi = Math.ceil(max / 50) * 50, d = day(), k = `${d}|${lo}|${hi}|${slot === 'snack' ? 's' : 'm'}`; const old = cache.get(k); if (old) return old;
      const job = (async () => {
        // 두 글자 색인(foodbank)이 있으면 쓴다. 색인을 만드는 중이면 부담이 큰 상품 찾기는 건너뛴다
        bi ||= (await db.query(`select exists (select 1 from pg_index i join pg_class c on c.oid = i.indexrelid where c.relname = 'foods_bi' and i.indisvalid) as ok`)).rows[0].ok;
        const out = (await db.query(`select ${COL} from foods where kind = 'D' and brand = any($1::text[]) and kcal between $2 and $3 and serving like '1인분%' and serving !~ '^1인분 100(g|ml)$' order by md5(id || $4) limit 200`, [CHAINS, lo, hi, d])).rows.filter(r => !DRINK.test(r.name));
        const words = slot === 'snack' ? READY.snack : READY.meal; let store = [];
        // 하나씩 묻는다. 한 질의로 합치면 저장소가 준비(JIT)에 몇 배의 시간을 쓴다
        if (bi) for (const w of words) store.push(...(await db.query(`select ${COL} from foods where food_bi(skey) @> $5::text[] and kind = 'P' and nkey like $6 and kcal between $1 and $2 and serving like '1개%' and brand ~ '^[^A-Za-z]' and name !~ $4 order by md5(id || $3) limit 12`, [Math.max(100, lo - 200), hi, d, NOT, [...w].slice(1).map((c, i) => w[i] + c), '%' + w])).rows);
        store.sort((a, b) => (a.id < b.id ? -1 : 1));
        return { v: { out: pick(out, 24, 4), store: pick(store, 30, 2) }, bi };
      })();
      if (cache.size > 300) cache.clear(); const p = job.then(x => x.v); cache.set(k, p); job.then(x => { if (!x.bi) cache.delete(k); }, () => cache.delete(k)); return p;
    },
  };
}
const int = v => (/^\d{1,4}$/.test(String(v ?? '')) ? Number(v) : NaN);
/** app: express, d: { store, who, safe, admin, clip, limit, ai, aiReady, guard, run, bank } */
export function mountSuggest(app, d) {
  app.get('/v1/suggest', d.limit('suggest', 300), d.safe(async (req, res) => {
    const min = int(req.query.min), max = int(req.query.max), slot = String(req.query.slot ?? ''); if (!(min >= 200 && max <= 2500 && min < max) || !SLOTS.includes(slot)) return res.status(400).json({ error: '잘못된 요청이에요.' });
    if (!d.store?.menus) return res.json({ out: [], store: [] }); // 저장소가 없으면 앱 안의 음식으로 보여 준다
    res.set('cache-control', 'private, max-age=3600').json(await d.store.menus({ min, max, slot }));
  }));
}
