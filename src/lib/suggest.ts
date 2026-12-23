/** 남은 열량과 단백질에 맞는 한 끼. 모두 휴대폰 안에서 고른다. 서버에는 열량 범위와 끼니만 묻고, 서버가 없어도 앱 안의 음식으로 동작한다 */
import { FOODS } from '../data/foods';
import { sum } from './nutrition';
import type { Diet, Food, Nutri, Slot } from './types';
export type Place = 'home' | 'out' | 'store';
export interface Dish extends Food { qty: number }
export interface Combo { id: string; place: Place; name: string; /** 가장 큰 자리를 차지하는 음식의 자리 */ main: number; foods: Dish[]; total: Nutri }
export interface Need { /** 이번 끼니에 알맞은 열량 */ kcal: number; protein: number; min: number; max: number; /** plenty 여유 있음, little 거의 다 먹음, over 목표를 넘김 */ state: 'plenty' | 'little' | 'over' }
/** 끼니로 권하는 가장 적은 열량. 다 먹었거나 넘겼어도 이보다 적게는 권하지 않는다 */
export const LEAST = 250;
const SHARE: Record<Slot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 }; const ORDER: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const ten = (n: number) => Math.round(n / 10) * 10;
/** 남은 양을 아직 먹지 않은 끼니에 나눈다 */
export function need(goal: Nutri, eaten: Nutri, done: Slot[], slot: Slot): Need {
  const rest = ORDER.slice(ORDER.indexOf(slot)).filter(s => s === slot || !done.includes(s)), part = SHARE[slot] / rest.reduce((a, s) => a + SHARE[s], 0); const left = goal.kcal - eaten.kcal;
  if (!done.length) { const kcal = ten(Math.max(LEAST + 50, goal.kcal * SHARE[slot])); return { kcal, protein: Math.round(Math.max(12, Math.min(45, goal.protein * SHARE[slot]))), min: Math.max(LEAST, ten(kcal * 0.75)), max: Math.max(LEAST + 150, ten(kcal * 1.15)), state: 'plenty' }; } // 오늘 적은 것이 없으면 앞 끼니를 걸렀다고 보지 않고 평소 한 끼로 잡는다
  const kcal = ten(Math.max(LEAST + 50, Math.min(Math.max(left * part, 0), Math.max(500, goal.kcal * SHARE[slot] * 1.4)))); const state = left < 0 ? 'over' : left < LEAST ? 'little' : 'plenty';
  return { kcal, protein: Math.round(Math.max(12, Math.min(45, Math.max(0, goal.protein - eaten.protein) * part))), min: Math.max(LEAST, ten(kcal * 0.75)), max: Math.max(LEAST + 150, ten(kcal * 1.15)), state };
}

// ---- 싫어하는 음식 ----
/** 이름만으로는 알 수 없는 재료(김밥의 햄, 만두의 고기)는 has에 적는다 */
export const AVOID: { id: string; name: string; re: RegExp; has?: string }[] = [
  { id: 'pork', name: '돼지고기', re: /돼지|삼겹|목살|제육|족발|보쌈|햄|소시지|베이컨|돈가스|돈까스|돈카츠|탕수육|순대|감자탕|부대찌개|스팸|수육|비엔나|페퍼로니|육전/, has: '김밥|참치김밥|짜장면|짬뽕|만두(군만두)|만두(찐만두)|김치찌개|핫도그|피자(콤비네이션)|볶음밥|김치볶음밥|라면|마라탕|잡채|주먹밥|삼각김밥' },
  { id: 'beef', name: '소고기', re: /소고기|쇠고기|불고기|한우|갈비탕|설렁탕|육개장|차돌|스테이크|육회|우삼겹|비프|규동|사골|버거/, has: '비빔밥|돌솥비빔밥|미역국|잡채|쌀국수|샤부샤부|물냉면|비빔냉면|오므라이스|카레라이스|라면|주먹밥|삼각김밥' },
  { id: 'chicken', name: '닭고기', re: /닭|치킨|삼계|너겟|윙/ }, { id: 'egg', name: '달걀', re: /달걀|계란|에그|오믈렛|오므라이스|지단|란$/, has: '김밥|참치김밥|비빔밥|돌솥비빔밥|김치볶음밥|볶음밥|물냉면|비빔냉면|시저 샐러드|샌드위치(햄치즈)|샌드위치(닭가슴살)|초밥(모둠)|돈가스|라면' },
  { id: 'sea', name: '해산물', re: /연어|참치|새우|오징어|고등어|갈치|멸치|진미채|초밥|회|해물|해산물|낙지|주꾸미|쭈꾸미|문어|조개|홍합|굴|게살|맛살|크랩|랍스터|명란|어묵|장어|명태|동태|황태|북어|아귀|전복|생선|피쉬|쉬림프|튜나/, has: '짬뽕|배추김치|깍두기|잔치국수|칼국수|우동|메밀소바|김밥|떡볶이|월남쌈|샤부샤부|마라탕|콩나물국|된장찌개|순두부찌개|두부조림|시금치나물|콩나물무침|김치찌개|김치볶음밥|비빔냉면|주먹밥|삼각김밥|미역국' },
  { id: 'milk', name: '유제품', re: /우유|치즈|요거트|요구르트|라테|라떼|크림|버터|밀크|모차렐라|카푸치노/, has: '피자(콤비네이션)|시저 샐러드|단백질 셰이크|크루아상|샌드위치(햄치즈)|베이글|단백질 바' },
  { id: 'bean', name: '콩과 두부', re: /콩|두부|두유|낫토|된장|청국장|유부/, has: '비빔밥|돌솥비빔밥' }, { id: 'nut', name: '견과', re: /아몬드|호두|땅콩|견과|캐슈|피스타치오|피넛|잣|그래놀라/, has: '단백질 바' },
  { id: 'wheat', name: '밀가루', re: /면$|국수|우동|소바|파스타|스파게티|알리오|피자|빵|버거|샌드위치|토스트|베이글|만두|돈가스|돈까스|튀김|핫도그|도넛|케이크|크루아상|쿠키|호떡|수제비|랩|또띠아|부리또|시리얼|치킨|탕수육|짬뽕/, has: '부대찌개|소고기 카레|카레라이스|어묵볶음' },
  { id: 'hot', name: '매운 음식', re: /매운|매콤|불닭|마라|떡볶이|짬뽕|육개장|제육|김치찌개|순두부찌개|부대찌개|닭갈비|닭볶음탕|비빔냉면|비빔면|오징어볶음|낙지|쭈꾸미|주꾸미|스파이시|페퍼|청양/, has: '감자탕|닭발' },
];
const hasSet = new Map(AVOID.map(a => [a.id, new Set(a.has?.split('|') ?? [])]));
/** 싫어하는 음식인지. avoid에는 묶음 이름(pork 등)과 직접 적은 말이 섞여 있다 */
export const disliked = (name: string, avoid: string[]) => { const flat = name.replace(/\s/g, ''); return avoid.some(a => { const g = AVOID.find(x => x.id === a); return g ? g.re.test(flat) || hasSet.get(a)!.has(name) : a.length > 0 && flat.includes(a.replace(/\s/g, '')); }); };

// ---- 고를 음식 ----
const BY = new Map(FOODS.map(f => [f.name, f])); const L = (s: string) => s.split('|').map(n => { const f = BY.get(n); if (!f) throw new Error('없는 음식: ' + n); return f; });
const RICE = L('흰쌀밥|현미밥|잡곡밥|곤약밥');
const SOUP = L('미역국|콩나물국|소고기무국|된장찌개|김치찌개|순두부찌개');
const MAIN = L('소불고기|제육볶음|닭갈비|닭볶음탕|고등어구이|갈치구이|오징어볶음|훈제 닭가슴살|닭가슴살(삶은 것)|달걀말이|달걀찜|두부조림|목살구이|오리구이|소고기 안심구이|새우(데친 것)|달걀프라이|두부|연두부');
const SIDE = L('배추김치|깍두기|시금치나물|콩나물무침|멸치볶음|감자조림|샐러드(채소)|브로콜리(데친 것)|방울토마토|어묵볶음');
const OUT = L('비빔밥|돌솥비빔밥|제육덮밥|설렁탕|갈비탕|삼계탕|순대국|육개장|칼국수|잔치국수|물냉면|비빔냉면|메밀소바|우동|쌀국수|월남쌈|샤부샤부|초밥(모둠)|회(광어)|연어 샐러드|닭가슴살 샐러드|시저 샐러드|파스타(토마토)|알리오올리오|햄버거(불고기)|치즈버거|돈가스|짜장면|마라탕|보쌈|닭갈비|오므라이스|카레라이스|김치볶음밥|된장찌개|순두부찌개|부대찌개');
const STORE = L('삼각김밥|주먹밥|김밥|참치김밥|샌드위치(닭가슴살)|샌드위치(햄치즈)|닭가슴살 샐러드|훈제 닭가슴살|그릭 요거트(무가당)|고구마(찐 것)|단백질 바|오트밀(건조)|연두부');
const PLUS = L('달걀(삶은 것)|우유|저지방 우유|무가당 두유|바나나|훈제 닭가슴살|방울토마토|아몬드|슬라이스 치즈|샐러드(채소)|그릭 요거트(무가당)|귤|사과');
const OUT_PLUS = L('흰쌀밥|샐러드(채소)|달걀(삶은 것)');
// 비건은 동물성 재료가 없다고 확실히 말할 수 있는 것만. 국, 김치, 나물은 멸치 육수나 젓갈이 들어갈 때가 많아 넣지 않는다
const V_MAIN = L('두부|연두부'), V_SIDE = L('브로콜리(데친 것)|방울토마토|오이|당근|샐러드(채소)|단호박(찐 것)|아보카도'), V_BASE = L('현미밥|잡곡밥|흰쌀밥|고구마(찐 것)|감자(찐 것)|옥수수(찐 것)|오트밀(건조)'), V_PLUS = L('무가당 두유|아몬드|호두|바나나|사과|귤|키위|블루베리|땅콩');
const V_STORE = L('고구마(찐 것)|옥수수(찐 것)|바나나|연두부|두부|오트밀(건조)');
export const VEGAN = new Set([...V_MAIN, ...V_SIDE, ...V_BASE, ...V_PLUS, ...V_STORE].map(f => f.name));
const K_MAIN = L('삼겹살구이|목살구이|소고기 등심구이|소고기 안심구이|오리구이|연어(생)|고등어구이|갈치구이|닭가슴살(삶은 것)|달걀프라이|달걀찜|달걀말이|두부|새우(데친 것)'), K_SIDE = L('샐러드(채소)|아보카도|브로콜리(데친 것)|시금치나물|콩나물무침|오이|모차렐라 치즈|달걀(삶은 것)|미역국');
const K_OUT = L('삼겹살구이|목살구이|소고기 등심구이|오리구이|보쌈|연어 샐러드|시저 샐러드|회(광어)|닭가슴살 샐러드|족발'), K_STORE = L('훈제 닭가슴살|닭가슴살 샐러드|참치캔(기름 뺀 것)|연두부|두부'), K_PLUS = L('달걀(삶은 것)|슬라이스 치즈|모차렐라 치즈|아몬드|호두|아보카도|무가당 두유|샐러드(채소)');

// 간식은 밥상 대신 가볍게 집어 먹는 것으로
const S_HOME = L('그릭 요거트(무가당)|플레인 요거트|고구마(찐 것)|단호박(찐 것)|감자(찐 것)|옥수수(찐 것)|달걀(삶은 것)|오트밀(건조)|통밀빵|연두부|단백질 셰이크'), S_OUT = L('샌드위치(닭가슴살)|샌드위치(햄치즈)|베이글|크루아상|월남쌈|만두(찐만두)|시저 샐러드|닭가슴살 샐러드|붕어빵'), S_CAFE = L('아메리카노|카페라테|카푸치노|녹차');
const TWO = new Set(['달걀(삶은 것)', '달걀프라이', '주먹밥', '삼각김밥', '훈제 닭가슴살', '모차렐라 치즈']); // 두 개도 흔히 먹는 것
const dish = (f: Food, qty = 1): Dish => ({ ...f, qty }); const amounts = (f: Food) => (TWO.has(f.name) ? [1, 2] : [1]);
/** 같은 날에는 같은 순서, "다른 메뉴"를 누르면 다른 순서가 되게 한다 */
const noise = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 15; return ((Math.imul(h, 2246822519) ^ (h >>> 13)) >>> 0) / 4294967296; };
interface Opt { need: Need; diet: Diet; avoid: string[]; place: Place; slot?: Slot; extra?: Food[]; seed?: string; limit?: number }
function* build(diet: Diet, place: Place, extra: Food[], snack: boolean, light: boolean): Generator<Dish[]> {
  const pair = function* (main: Food[], plus: Food[], more = 2): Generator<Dish[]> { for (const m of main) for (const q of amounts(m)) { yield [dish(m, q)]; for (let i = 0; i < plus.length; i++) for (const p of amounts(plus[i])) { if (plus[i].id === m.id) continue; yield [dish(m, q), dish(plus[i], p)]; if (more > 1) for (let j = i + 1; j < plus.length; j++) if (plus[j].id !== m.id) yield [dish(m, q), dish(plus[i], p), dish(plus[j])]; } } };
  if (diet === 'vegan') { // 외식은 육수와 양념을 알 수 없어 권하지 않는다
    if (snack && place === 'home') return yield* pair(V_STORE, V_PLUS);
    if (place === 'home') for (const b of V_BASE) for (const m of V_MAIN) for (let i = 0; i < V_SIDE.length; i++) { yield [dish(b), dish(m), dish(V_SIDE[i])]; for (const p of V_PLUS) yield [dish(b), dish(m), dish(V_SIDE[i]), dish(p)]; }
    if (place === 'store') yield* pair(V_STORE, V_PLUS); return;
  }
  if (diet === 'keto') { if (place === 'home') { for (const m of K_MAIN) for (let i = 0; i < K_SIDE.length; i++) { yield [dish(m), dish(K_SIDE[i])]; for (let j = i + 1; j < K_SIDE.length; j++) yield [dish(m), dish(K_SIDE[i]), dish(K_SIDE[j])]; } } else yield* pair(place === 'out' ? [...K_OUT, ...extra] : [...K_STORE, ...extra], place === 'out' ? L('샐러드(채소)|달걀찜') : K_PLUS); return; }
  if (snack && place !== 'store') return yield* place === 'home' ? pair(S_HOME, PLUS) : pair([...S_OUT, ...extra], S_CAFE, 1);
  if (place === 'home') { for (const r of RICE) for (const rq of r.name === '곤약밥' ? [1] : [1, 0.5]) for (const m of MAIN) for (const d of SIDE) { yield [dish(r, rq), dish(m), dish(d)]; for (const s of SOUP) yield [dish(r, rq), dish(s), dish(m), dish(d)]; } return; }
  if (place === 'out') { for (const f of [...OUT, ...extra]) { yield [dish(f)]; for (const p of OUT_PLUS) if (p.name === '흰쌀밥' ? /찌개|샤부|보쌈|닭갈비|순대국|육개장|탕$/.test(f.name) : p.name === '샐러드(채소)' ? /돈가스|파스타|알리오|버거|피자|오므|카레/.test(f.name) : /국수|냉면|칼국수|비빔밥|볶음밥|샐러드/.test(f.name)) yield [dish(f), dish(p, p.name === '흰쌀밥' ? 0.5 : 1)]; } return; }
  yield* pair([...(light ? STORE : STORE.filter(f => !/단백질 바|오트밀|요거트/.test(f.name))), ...extra], PLUS); // 점심과 저녁은 끼니다운 것부터
}
const NAME = (d: Dish) => d.name.replace(/\((?:삶은 것|찐 것|데친 것|생|건조|무가당|기름 뺀 것|채소|모둠|광어|불고기|토마토|크림)\)/g, '').trim();
export const dishName = (d: Dish) => (d.name === '흰쌀밥' ? '쌀밥' : /^만두\(/.test(d.name) ? d.name.slice(3, -1) : /^(샐러드|회|햄버거|파스타|초밥|샌드위치)\(/.test(d.name) ? d.name.replace(/^(.*)\((.*)\)$/, '$2 $1') : NAME(d));
export function combos({ need: n, diet, avoid, place, slot, extra = [], seed = '', limit = 6 }: Opt): Combo[] {
  const ok = new Map<string, boolean>(); const bad = (f: Food) => { let v = ok.get(f.id); if (v === undefined) ok.set(f.id, v = disliked(f.name, avoid)); return v; };
  const list: { s: number; foods: Dish[]; total: Nutri }[] = []; const strong = diet === 'active', carbMax = 20, server = diet === 'vegan' ? [] : diet === 'keto' ? extra.filter(f => f.carb <= 12) : extra;
  for (const foods of build(diet, place, server, slot === 'snack', slot === 'snack' || slot === 'breakfast')) {
    if (foods.some(bad)) continue; let kcal = 0, protein = 0, carb = 0, sodium = 0; for (const f of foods) { kcal += f.kcal * f.qty; protein += f.protein * f.qty; carb += f.carb * f.qty; sodium += f.sodium * f.qty; }
    if (kcal < n.min || kcal > n.max || (diet === 'keto' && carb > carbMax)) continue; const goalP = strong ? n.protein * 1.25 : n.protein;
    const same = foods.length > 1 && new Set(foods.map(f => f.name.match(/달걀|닭|두부|요거트|우유|두유|치즈|김치/)?.[0] ?? f.name)).size < foods.length ? 0.35 : 0;
    const s = Math.abs(kcal - n.kcal) / n.kcal + Math.max(0, goalP - protein) / goalP * (strong ? 1.6 : 0.9) + Math.max(0, protein - goalP * 1.6) / 60 + Math.max(0, sodium - 1300) / 4000 + same + (foods.length === 1 && place === 'store' ? 0.15 : 0) + (place === 'home' && slot !== 'snack' && diet !== 'vegan' && diet !== 'keto' && n.kcal >= 400 && foods.length < 4 ? 0.3 : 0) + foods.length * 0.02 + noise(seed + foods.map(f => f.id).join()) * 0.3 + foods.reduce((a, f) => a + noise(seed + '|' + f.id), 0) / foods.length * 0.25;
    list.push({ s, foods, total: { kcal, carb, protein, fat: 0, sugar: 0, sodium } });
  }
  list.sort((a, b) => a.s - b.s); const out: Combo[] = [], used = new Map<string, number>(); const mainAt = (c: Dish[]) => (place === 'home' && slot !== 'snack' && diet !== 'vegan' && diet !== 'keto' ? c.length - 2 : 0);
  // 주메뉴는 겹치지 않게, 나머지도 되도록 두 번까지만 나오게 고른다
  for (const loose of [2, 3, 99]) for (const c of list) { if (out.length >= limit) break; const m = mainAt(c.foods), k = c.foods[m].id; if (used.has('m' + k) || c.foods.some(f => (used.get(f.id) ?? 0) >= loose)) continue; used.set('m' + k, 1); for (const f of c.foods) used.set(f.id, (used.get(f.id) ?? 0) + 1); out.push({ main: m, id: c.foods.map(f => f.id + 'x' + f.qty).join('_'), place, foods: c.foods, name: c.foods.map(dishName).join(', '), total: sum(c.foods) }); }
  // 조건에 맞는 것이 너무 적으면 조금 가벼운 것까지 넓힌다. 그래도 LEAST 아래로는 내려가지 않는다
  if (out.length < 3 && n.min > LEAST) { const more = combos({ need: { ...n, min: LEAST }, diet, avoid, place, slot, extra, seed, limit }); if (more.length > out.length) return more; }
  return out;
}
/** 0.5공기, 2개처럼 실제로 뜨는 양 */
export function servingText(d: Dish): string {
  if (d.qty === 1) return d.serving; const m = d.serving.match(/^(?:반|(\d+(?:\.\d+)?))?\s*([가-힣]+)?\s*(?:(\d+(?:\.\d+)?)(g|ml))?$/); if (!m || !m[2]) return `${d.qty}인분`;
  const n = Number(m[1] ?? 1) * d.qty; return `${n === 0.5 ? '반' : n}${n === 0.5 ? ' ' : ''}${m[2]}${m[3] ? ` ${Math.round(Number(m[3]) * d.qty)}${m[4]}` : ''}`;
}
