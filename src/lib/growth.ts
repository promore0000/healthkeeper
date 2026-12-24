import { addDays, monday, ymd } from './date'; import { sum, target, waterGoal } from './nutrition';
import type { Coin, Diary, Meal, MyRoomState, Profile, RoomRef, Slot, Workout } from './types';
import { GIFT_ROOM, GIFTS } from '../data/items';
/** 코인, 배지, 미션, 연속 기록의 규칙. 저장소를 부르지 않는 순수 함수만 둔다.
 * 코인은 기록하고 움직인 것에만 준다. 먹은 양, 줄어든 몸무게, 단식 시간은 어떤 규칙에서도 읽지 않는다. */
export interface Grow {
  profile: Profile | null; meals: Record<string, Partial<Record<Slot, Meal>>>; workouts: Workout[]; weights: Record<string, number>; water: Record<string, number>; diary: Record<string, Diary>;
  coins: Coin[]; badges: Record<string, string>; rests: string[]; missions: Record<string, string>; owned: string[]; room: MyRoomState; rooms: RoomRef[]; /** 끄면 조용히 쌓기만 한다 */ rewardsOn?: boolean;
}
export const COIN = { first: 10, meal: 5, move: 10, water: 5, weight: 5, diary: 5, welcome: 100 };
export const DAY_MAX = 60;
/** 광고 하나에 주는 코인과 하루에 볼 수 있는 수. 기록으로 모으는 60개보다 적게 두어 기록이 먼저가 되게 한다 */
export const AD_COIN = 10, AD_DAY = 3;
export const adCoinsLeft = (coins: Coin[], day: string) => Math.max(0, AD_DAY - coins.filter(c => c.key.startsWith(`ad:${day}:`)).length);
/** 지난 날짜를 적어도 이틀 전까지만 코인을 준다 */
export const BACK_DAYS = 2;
export const RULES: { name: string; hint: string; n: number }[] = [
  { name: '하루 첫 기록', hint: '무엇이든 하나만 적어도 받아요', n: COIN.first }, { name: '식사 기록', hint: '한 끼마다 받아요', n: COIN.meal }, { name: '운동하기', hint: '하루에 한 번, 가벼운 걷기도 좋아요', n: COIN.move },
  { name: '물 목표 채우기', hint: '하루에 한 번', n: COIN.water }, { name: '하루 일기', hint: '하루에 한 번', n: COIN.diary }, { name: '몸무게 재기', hint: '일주일에 한 번만 받아요. 매일 재지 않아도 돼요', n: COIN.weight },
];
/** 배지를 셀 때 날마다 부르므로 날짜 정렬은 한 번만 한다 */
const sorted = new WeakMap<object, string[]>();
function kgOn(s: Pick<Grow, 'weights' | 'profile'>, d: string): number {
  let k = sorted.get(s.weights); if (!k) sorted.set(s.weights, k = Object.keys(s.weights).sort());
  let a = 0, b = k.length; while (a < b) { const m = (a + b) >> 1; if (k[m] <= d) a = m + 1; else b = m; } return a ? s.weights[k[a - 1]] : s.profile?.startWeight ?? 60;
}
const foodsOn = (s: Pick<Grow, 'meals'>, d: string) => Object.values(s.meals[d] ?? {}).flatMap(m => m?.foods ?? []);
const mealsOn = (s: Pick<Grow, 'meals'>, d: string) => (Object.keys(s.meals[d] ?? {}) as Slot[]).filter(k => { const m = s.meals[d]?.[k]; return !!m && (m.foods.length > 0 || !!m.photo); });
const wrote = (d?: Diary) => !!d && Object.values(d).some(Boolean);
const drank = (s: Grow, d: string) => (s.water[d] ?? 0) >= waterGoal(kgOn(s, d));
/** 단백질 목표의 90%를 채운 날. 열량이 많고 적음은 보지 않는다 */
const strong = (s: Grow, d: string) => !!s.profile && foodsOn(s, d).length > 0 && sum(foodsOn(s, d)).protein >= target(s.profile, kgOn(s, d)).protein * 0.9;
const VEG = ['시금치', '콩나물', '숙주', '브로콜리', '양배추', '배추', '당근', '오이', '토마토', '상추', '깻잎', '버섯', '가지', '애호박', '단호박', '호박', '파프리카', '피망', '양파', '무생채', '고사리', '미역', '김치', '샐러드', '나물', '아스파라거스', '셀러리', '케일', '비트', '연근', '우엉', '부추', '쑥갓', '열무', '청경채', '도라지', '로메인', '루꼴라'];
const NOT_VEG = /케첩|칩|과자|주스|볶음밥|전$|튀김|아이스|빵|파이/;
export const vegOf = (name: string): string | undefined => { if (NOT_VEG.test(name)) return; const v = VEG.find(x => name.includes(x)); return v === '애호박' || v === '단호박' ? '호박' : v; };

// ── 연속 기록 ──
/** 무엇이든 음식을 적은 날들 */
export const loggedDays = (s: Pick<Grow, 'meals'>) => new Set(Object.keys(s.meals).filter(d => foodsOn(s, d).length > 0));
/** 일주일에 하루, 빠진 날을 쉬는 날로 지켜 준다. 사이가 모두 메워질 때만 지킨다 */
export function restDays(days: Set<string>, today: string): string[] {
  const list = [...days].filter(d => d <= today).sort(); const out: string[] = []; const used = new Set<string>();
  list.forEach((d, i) => {
    const next = list[i + 1] ?? today; const gap: string[] = []; for (let x = addDays(d, 1); x < next && gap.length < 3; x = addDays(x, 1)) gap.push(x);
    const weeks = gap.map(monday); if (gap.length && gap.length < 3 && new Set(weeks).size === gap.length && !weeks.some(w => used.has(w))) { out.push(...gap); weeks.forEach(w => used.add(w)); }
  });
  return out;
}
/** 이어서 기록한 날 수. 쉬는 날은 끊지 않지만 세지도 않는다 */
export function streakOf(days: Set<string>, rests: string[], today: string): number {
  const rest = new Set(rests); let d = days.has(today) ? today : addDays(today, -1), n = 0;
  for (;;) { if (days.has(d)) n++; else if (!rest.has(d)) return n; d = addDays(d, -1); }
}
function longest(days: Set<string>, rests: string[]): number {
  const rest = new Set(rests); let best = 0;
  for (const d of days) { let p = addDays(d, 1); while (rest.has(p)) p = addDays(p, 1); if (!days.has(p)) best = Math.max(best, streakOf(days, rests, d)); }
  return best;
}
/** 화면에서 쓰는 연속 기록 한 벌 */
export function streakNow(s: Pick<Grow, 'meals'>, today = ymd()) { const days = loggedDays(s); const rests = restDays(days, today); return { n: streakOf(days, rests, today), rested: rests.includes(addDays(today, -1)), restLeft: !rests.some(r => monday(r) === monday(today)) }; }

// ── 주간 미션 ──
export interface Mission { id: string; name: string; hint: string; goal: number; coin: number; unit: string; count: (s: Grow, week: string[]) => number }
const daysWith = (f: (s: Grow, d: string) => boolean) => (s: Grow, week: string[]) => week.filter(d => f(s, d)).length;
const moved = (s: Grow, d: string) => s.workouts.some(w => w.date === d);
const veg = (s: Grow, d: string) => foodsOn(s, d).some(f => vegOf(f.name));
const LOG: Mission = { id: 'log4', name: '4일 기록하기', hint: '한 끼만 적어도 하루로 세요', goal: 4, coin: 30, unit: '일', count: daysWith((s, d) => foodsOn(s, d).length > 0) };
const MOVES: Mission[] = [
  { id: 'move2', name: '이틀 움직이기', hint: '가벼운 걷기도 좋아요', goal: 2, coin: 40, unit: '일', count: daysWith(moved) },
  { id: 'move3', name: '사흘 움직이기', hint: '무엇이든 10분이면 돼요', goal: 3, coin: 50, unit: '일', count: daysWith(moved) },
];
const EXTRA: Mission[] = [
  { id: 'veg3', name: '채소 먹은 날 3일', hint: '반찬 하나면 충분해요', goal: 3, coin: 40, unit: '일', count: daysWith(veg) },
  { id: 'water3', name: '물 목표 3일 채우기', hint: '한 컵씩 나눠 마셔요', goal: 3, coin: 30, unit: '일', count: daysWith(drank) },
  { id: 'protein3', name: '단백질 챙긴 날 3일', hint: '목표의 90%를 채우면 돼요', goal: 3, coin: 40, unit: '일', count: daysWith(strong) },
  { id: 'diary2', name: '일기 두 번 쓰기', hint: '기분만 골라도 돼요', goal: 2, coin: 30, unit: '번', count: daysWith((s, d) => wrote(s.diary[d])) },
  { id: 'morning3', name: '아침 챙긴 날 3일', hint: '아침 식사를 적으면 돼요', goal: 3, coin: 30, unit: '일', count: daysWith((s, d) => mealsOn(s, d).includes('breakfast')) },
  { id: 'new3', name: '새로운 음식 3가지', hint: '지난 4주에 없던 음식이에요', goal: 3, coin: 40, unit: '가지', count: (s, week) => { const old = new Set(Array.from({ length: 28 }, (_, i) => foodsOn(s, addDays(week[0], -1 - i))).flat().map(f => f.name)); return new Set(week.flatMap(d => foodsOn(s, d)).map(f => f.name).filter(n => !old.has(n))).size; } },
];
export const MISSIONS = [LOG, ...MOVES, ...EXTRA];
/** 그 주의 미션 세 가지. 모두에게 같고 주마다 바뀐다 */
export function missionsFor(day: string): Mission[] { const w = Math.round(Date.UTC(...(monday(day).split('-').map((x, i) => Number(x) - (i === 1 ? 1 : 0)) as [number, number, number])) / 6048e5); return [LOG, MOVES[w % 2], EXTRA[w % EXTRA.length]]; }
const weekOf = (day: string, last: string) => { const m = monday(day); return Array.from({ length: 7 }, (_, i) => addDays(m, i)).filter(d => d <= last); };
export interface MissionNow extends Mission { n: number; done: boolean; /** 끝냈지만 하루 상한 때문에 코인이 아직인 것 */ waiting: boolean }
export function missionsNow(s: Grow, today = ymd()): MissionNow[] {
  const week = weekOf(today, today); return missionsFor(today).map(m => { const key = `${week[0]}:${m.id}`; const done = !!s.missions[key]; return { ...m, n: done ? m.goal : Math.min(m.goal, m.count(s, week)), done, waiting: done && !s.coins.some(c => c.key === `mission:${key}`) }; });
}

// ── 배지 ──
export type BadgeKind = 'log' | 'move' | 'water' | 'food' | 'mind' | 'together';
export interface Badge { id: string; kind: BadgeKind; name: string; how: string; goal: number; unit: string; art: string }
export const BADGES: Badge[] = [
  { id: 'log1', kind: 'log', name: '첫 숟갈', how: '음식을 처음 기록하기', goal: 1, unit: '일', art: 'o_pencil' }, { id: 'log7', kind: 'log', name: '일곱 날', how: '기록한 날 모두 7일', goal: 7, unit: '일', art: 'o_note' },
  { id: 'log30', kind: 'log', name: '서른 날', how: '기록한 날 모두 30일', goal: 30, unit: '일', art: 'o_calendar' }, { id: 'log100', kind: 'log', name: '백 날', how: '기록한 날 모두 100일', goal: 100, unit: '일', art: 'o_trophy' },
  { id: 'run7', kind: 'log', name: '일주일 이어 쓰기', how: '7일 이어서 기록하기. 쉬는 날은 지켜드려요', goal: 7, unit: '일', art: 'o_fire' }, { id: 'run30', kind: 'log', name: '한 달 이어 쓰기', how: '30일 이어서 기록하기. 쉬는 날은 지켜드려요', goal: 30, unit: '일', art: 'o_star' },
  { id: 'meal3', kind: 'log', name: '든든한 세 끼', how: '아침, 점심, 저녁을 모두 적은 날 7일', goal: 7, unit: '일', art: 'o_rice' },
  { id: 'move1', kind: 'move', name: '첫걸음', how: '운동을 처음 기록하기', goal: 1, unit: '번', art: 'o_shoe' }, { id: 'move10', kind: 'move', name: '몸이 풀렸다', how: '운동한 날 모두 10일', goal: 10, unit: '일', art: 'run' },
  { id: 'move50', kind: 'move', name: '움직이는 사람', how: '운동한 날 모두 50일', goal: 50, unit: '일', art: 'gain' }, { id: 'hour10', kind: 'move', name: '열 시간', how: '운동한 시간 모두 600분', goal: 600, unit: '분', art: 'o_bell' },
  { id: 'kind5', kind: 'move', name: '이것저것 다섯', how: '서로 다른 운동 5가지 해 보기', goal: 5, unit: '가지', art: 'keep' }, { id: 'set50', kind: 'move', name: '쉰 세트', how: '근력 운동 50세트 끝내기', goal: 50, unit: '세트', art: 'o_dumbbell' },
  { id: 'water7', kind: 'water', name: '물 한 병', how: '물 목표를 채운 날 7일', goal: 7, unit: '일', art: 'o_water' }, { id: 'water30', kind: 'water', name: '맑은 샘', how: '물 목표를 채운 날 30일', goal: 30, unit: '일', art: 'peek' },
  { id: 'veg5', kind: 'food', name: '초록 다섯', how: '서로 다른 채소 5가지 먹기', goal: 5, unit: '가지', art: 'o_salad' }, { id: 'veg15', kind: 'food', name: '텃밭 주인', how: '서로 다른 채소 15가지 먹기', goal: 15, unit: '가지', art: 'o_avocado' },
  { id: 'protein7', kind: 'food', name: '단백질 챙김', how: '단백질 목표를 채운 날 7일', goal: 7, unit: '일', art: 'o_chicken' }, { id: 'food50', kind: 'food', name: '넓은 식탁', how: '서로 다른 음식 50가지 기록하기', goal: 50, unit: '가지', art: 'eat' },
  { id: 'diary1', kind: 'mind', name: '오늘의 마음', how: '일기를 처음 쓰기', goal: 1, unit: '번', art: 'o_chat' }, { id: 'diary20', kind: 'mind', name: '마음 스무 장', how: '일기 쓴 날 모두 20일', goal: 20, unit: '일', art: 'o_moon' },
  { id: 'back', kind: 'mind', name: '다시 만난 날', how: '일주일 넘게 쉬었다가 다시 기록하기', goal: 1, unit: '번', art: 'hi' },
  { id: 'crew', kind: 'together', name: '함께라서', how: '모임방에 들어가기', goal: 1, unit: '번', art: 'o_people' }, { id: 'home5', kind: 'together', name: '하루네 집', how: '하루네 집에 물건 5개 놓기', goal: 5, unit: '개', art: 'sofa' },
];
/** 배지마다 지금까지 한 만큼 */
export function badgeCounts(s: Grow, today = ymd()): Record<string, number> {
  const days = loggedDays(s); const list = [...days].filter(d => d <= today).sort(); const names = new Set<string>(), vegs = new Set<string>(); let meal3 = 0, protein = 0;
  for (const d of list) { for (const f of foodsOn(s, d)) { names.add(f.name); const v = vegOf(f.name); if (v) vegs.add(v); } const m = mealsOn(s, d); if ((['breakfast', 'lunch', 'dinner'] as const).every(x => m.includes(x))) meal3++; if (strong(s, d)) protein++; }
  const run = longest(new Set(list), restDays(days, today)); const moves = new Set(s.workouts.map(w => w.date)).size; const water = Object.keys(s.water).filter(d => drank(s, d)).length; const diary = Object.values(s.diary).filter(wrote).length;
  return {
    log1: list.length, log7: list.length, log30: list.length, log100: list.length, run7: run, run30: run, meal3, move1: s.workouts.length, move10: moves, move50: moves, hour10: s.workouts.reduce((a, w) => a + w.minutes, 0), kind5: new Set(s.workouts.map(w => w.name)).size, set50: s.workouts.reduce((a, w) => a + (w.sets?.filter(x => x.done).length ?? 0), 0),
    water7: water, water30: water, veg5: vegs.size, veg15: vegs.size, protein7: protein, food50: names.size, diary1: diary, diary20: diary, back: list.some((d, i) => i > 0 && addDays(list[i - 1], 8) <= d) ? 1 : 0, crew: s.rooms.length, home5: s.room.items.length,
  };
}

// ── 코인 ──
interface Due { key: string; label: string; n: number }
/** 그날 한 일로 받을 코인. 양이 아니라 했는지만 본다 */
export function dueOn(s: Grow, d: string): Due[] {
  const meals = mealsOn(s, d); const move = moved(s, d), water = drank(s, d), diary = wrote(s.diary[d]), weight = !!s.weights[d]; const out: Due[] = [];
  if (meals.length || move || (s.water[d] ?? 0) > 0 || diary || weight) out.push({ key: `first:${d}`, label: '하루 첫 기록', n: COIN.first });
  const NAME = { breakfast: '아침', lunch: '점심', dinner: '저녁', snack: '간식' }; for (const m of meals) out.push({ key: `meal:${d}:${m}`, label: `${NAME[m]} 기록`, n: COIN.meal });
  if (move) out.push({ key: `move:${d}`, label: '운동하기', n: COIN.move }); if (water) out.push({ key: `water:${d}`, label: '물 목표 채우기', n: COIN.water }); if (diary) out.push({ key: `diary:${d}`, label: '하루 일기', n: COIN.diary });
  if (weight) out.push({ key: `weight:${monday(d)}`, label: '이번 주 몸무게', n: COIN.weight });
  return out;
}
/** 오늘 받은 코인. 처음 받는 선물과 배틀 보상은 하루 상한에 세지 않는다 */
export const earnedOn = (coins: Coin[], day: string) => coins.reduce((a, c) => a + (c.n > 0 && c.key !== 'welcome' && !c.key.startsWith('battle:') && !c.key.startsWith('ad:') && ymd(new Date(c.at)) === day ? c.n : 0), 0);
export type News = { type: 'coin'; n: number; label: string } | { type: 'badge'; id: string; name: string } | { type: 'mission'; id: string; name: string; coin: number } | { type: 'rest'; date: string } | { type: 'welcome'; n: number };
export type Patch = Partial<Pick<Grow, 'coins' | 'badges' | 'rests' | 'missions' | 'owned' | 'room'>>;
/** 저장된 값을 보고 새로 줄 코인, 배지, 미션을 한 번에 계산한다. 줄 것이 없으면 null.
 * 결과의 patch를 저장한 뒤 다시 불러도 같은 것을 또 주지 않는다. 보상 보기를 끄면 patch는 같고 news만 비운다. */
export function checkGrowth(s: Grow, now = new Date()): { patch: Patch; news: News[] } | null {
  if (!s.profile) return null; const today = ymd(now); const patch: Patch = {}; const news: News[] = []; const at = now.getTime();
  const keys = new Set(s.coins.map(c => c.key)); const add: Coin[] = [];
  if (!keys.has('welcome')) {
    add.push({ key: 'welcome', label: '처음 만난 선물', n: COIN.welcome, at }); patch.owned = [...new Set([...s.owned, ...GIFTS])]; if (!s.room.items.length) patch.room = { ...s.room, items: GIFT_ROOM }; news.push({ type: 'welcome', n: COIN.welcome });
  }
  // 미션: 이번 주와 지난주(이틀 전까지 늦게 적은 기록)를 본다
  const missions = { ...s.missions }; let fresh = false;
  for (const last of new Set([addDays(today, -BACK_DAYS), today])) { const week = weekOf(last, today); for (const m of missionsFor(last)) { const key = `${week[0]}:${m.id}`; if (!missions[key] && m.count(s, week) >= m.goal) { missions[key] = today; fresh = true; news.push({ type: 'mission', id: m.id, name: m.name, coin: m.coin }); } } }
  if (fresh) patch.missions = missions;
  let room = DAY_MAX - earnedOn(s.coins, today);
  const give = (d: Due) => { if (keys.has(d.key) || d.n > room) return; keys.add(d.key); room -= d.n; add.push({ ...d, at }); if (!d.key.startsWith('mission:')) news.push({ type: 'coin', n: d.n, label: d.label }); };
  const owed = Object.entries(missions).map(([k, day]) => { const m = MISSIONS.find(x => k.endsWith(`:${x.id}`)); return m ? { day, key: `mission:${k}`, label: m.name, n: m.coin } : null; }).filter(x => !!x);
  // 어제 상한에 걸려 밀린 미션을 먼저 준다. 나머지는 사라지기 쉬운 오래된 날부터
  const pay = ({ key, label, n }: Due) => give({ key, label, n });
  owed.filter(m => m.day < today).forEach(pay); for (let i = BACK_DAYS; i >= 0; i--) dueOn(s, addDays(today, -i)).forEach(pay); owed.filter(m => m.day === today).forEach(pay);
  if (add.length) patch.coins = [...add.reverse(), ...s.coins];
  const count = badgeCounts({ ...s, room: patch.room ?? s.room }, today); const got = BADGES.filter(b => !s.badges[b.id] && count[b.id] >= b.goal);
  if (got.length) { patch.badges = { ...s.badges, ...Object.fromEntries(got.map(b => [b.id, today])) }; news.push(...got.map(b => ({ type: 'badge' as const, id: b.id, name: b.name }))); }
  const rests = restDays(loggedDays(s), today); if (rests.join() !== s.rests.join()) { patch.rests = rests; const y = addDays(today, -1); if (rests.includes(y) && !s.rests.includes(y)) news.push({ type: 'rest', date: y }); }
  return Object.keys(patch).length ? { patch, news: s.rewardsOn === false ? [] : news } : null;
}
/** App의 구독에서 헛계산을 막는다. 규칙이 읽는 값이 바뀌었을 때만 true */
export const growthChanged = (n: Grow, o: Grow) => (['profile', 'meals', 'workouts', 'weights', 'water', 'diary', 'room', 'rooms'] as const).some(k => n[k] !== o[k]);
/** 한 줄 알림. 여러 개면 가장 반가운 것을 앞세운다 */
export function newsLine(news: News[]): string {
  const b = news.filter(n => n.type === 'badge'), m = news.find(n => n.type === 'mission'), c = news.filter(n => n.type === 'coin').reduce((a, n) => a + n.n, 0);
  if (b.length) return b.length > 1 ? `새 배지 ${b.length}개를 받았어요` : `'${b[0].name}' 배지를 받았어요`;
  if (m) return `미션을 끝냈어요: ${m.name}`; const w = news.find(n => n.type === 'welcome'); if (w) return `선물로 ${w.n}코인을 드려요`;
  if (c) return `${c}코인을 받았어요`; return news.some(n => n.type === 'rest') ? '어제는 쉬는 날로 지켜드렸어요' : '';
}
