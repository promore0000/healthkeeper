import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { randomUUID } from 'expo-crypto';
import { range, ymd } from './lib/date';
import { streakNow } from './lib/growth';
import { splitStorage } from './lib/split';
import { rateOn, type Tune } from './lib/adapt'; import { sum, target, waterGoal, ZERO } from './lib/nutrition'; import type { WeekPlan } from './lib/plan'; import { SAMPLE } from './lib/sync';
import type { DayStat } from './lib/report';
import type { AiReport, ChatMsg, Coin, Diary, Eaten, FastRecord, FastSchedule, FastSession, Food, Meal, MyRoomState, Profile, Reminder, RoomRef, Routine, SavedMeal, Slot, Supplement, Workout } from './lib/types';

export const uid = () => randomUUID();
type Meals = Record<string, Partial<Record<Slot, Meal>>>;
interface Data {
  userId: string; profile: Profile | null; date: string;
  meals: Meals; workouts: Workout[]; weights: Record<string, number>; water: Record<string, number>; steps: Record<string, number>;
  supplements: Supplement[]; taken: Record<string, string[]>; condition: Record<string, number>; diary: Record<string, Diary>;
  myFoods: Food[]; saved: SavedMeal[]; recent: Food[];
  fast: FastSession | null; fasts: FastRecord[]; schedule: FastSchedule;
  reminders: Reminder[]; chat: ChatMsg[]; reports: AiReport[]; aiConsent: boolean; healthOn: boolean; plus: boolean; shareOk: boolean; freeAiConsent: boolean; /** Claude로 바뀐 뒤 받은 동의 */ claudeConsent: boolean; plusAiConsent: boolean | null; blocked: string[];
  /** 즐겨찾는 음식 */ favs: Food[]; rooms: RoomRef[]; routines: Routine[]; /** 배지 이름 → 받은 날 */ badges: Record<string, string>; /** 연속 기록을 지켜 준 날(하루 쉼) */ rests: string[]; /** 끝낸 주간 미션 */ missions: Record<string, string>;
  /** 커뮤니티와 배틀에서 쓰는 별명 */ nick: string; communityOk: boolean; coins: Coin[]; owned: string[]; room: MyRoomState;
  /** 코인·미션·축하 표시를 볼지 */ rewardsOn: boolean; /** 추천에서 뺄 음식 */ avoid: string[]; /** 건강 앱에서 가져왔다가 지운 운동 번호와 몸무게 날짜. 다시 가져오지 않는다 */ gone: string[];
  /** 계정의 백업과 맞춰 둔 기록이라는 표시. 비어 있으면 처음부터 합친다 */ syncMark: string;
  /** 광고를 봤지만 서버에 아직 더하지 못한 AI 횟수가 있는 날 */ owed: string;
  /** 내 기록으로 목표를 고친 때와 비율(Plus) */ tunes: Tune[]; /** 일주일 식단표(Plus) */ plan: WeekPlan | null;
  /** 의견함. hello 첫 인사를 했는지, off 창 끄기, seen 의견함을 연 때, pop 창을 띄운 때, sent 보낸 적이 있는지 */ voice: { hello: boolean; off: boolean; seen: number; pop: number; sent: boolean };
}
/** 끼니를 적을 시간. 이 앱에서 가장 자주 쓰는 알림이라 맨 앞에 둔다 */
export const MEAL_BELLS: Reminder[] = [{ id: 'lunch', label: '점심 적기', hour: 12, minute: 50, on: false }, { id: 'dinner', label: '저녁 적기', hour: 19, minute: 40, on: false }];
const fresh = (): Data => ({
  userId: uid(), profile: null, date: ymd(), meals: {}, workouts: [], weights: {}, water: {}, steps: {},
  supplements: [], taken: {}, condition: {}, diary: {}, myFoods: [], saved: [], recent: [],
  fast: null, fasts: [], schedule: { on: false, days: [false, true, true, true, true, true, false], hour: 20, hours: 12 },
  reminders: [
    ...MEAL_BELLS,
    { id: 'weight', label: '몸무게 재기', hour: 7, minute: 30, on: false }, { id: 'water', label: '물 마시기', hour: 14, minute: 0, on: false }, { id: 'move', label: '운동하기', hour: 19, minute: 0, on: false },
  ],
  chat: [], reports: [], aiConsent: false, healthOn: false, plus: false, shareOk: false, freeAiConsent: false, claudeConsent: false, plusAiConsent: null, blocked: [], favs: [], rooms: [], routines: [], badges: {}, rests: [], missions: {}, nick: '', communityOk: false, coins: [], owned: [], room: { wall: 'wall_cream', floor: 'floor_wood', items: [], wear: {}, color: 'yellow' }, rewardsOn: true, avoid: [], gone: [], syncMark: '', owed: '', tunes: [], plan: null, voice: { hello: false, off: false, seen: 0, pop: 0, sent: false },
});
interface Actions {
  set: (p: Partial<Data>) => void;
  meal: (date: string, slot: Slot, f: (m: Meal) => Meal) => void;
  addFoods: (date: string, slot: Slot, foods: Food[], qty?: number) => void;
  setWeight: (date: string, kg: number | null) => void;
  dropWorkout: (id: string) => void;
  addWater: (date: string, ml: number) => void;
  toggleTaken: (date: string, id: string) => void;
  setDiary: (date: string, d: Diary | null) => void;
  startFast: (s: FastSession) => void; endFast: () => FastRecord | null;
  /** 코인을 준다. 같은 key로는 한 번만 준다 */
  earn: (key: string, label: string, n: number) => boolean;
  /** 코인을 쓴다. 모자라면 false */
  spend: (key: string, label: string, n: number) => boolean;
  reset: () => void;
}
/** 저장소를 읽거나 쓰지 못했을 때 알릴 곳. App이 채운다 */
export const trouble: { on: (kind: 'read' | 'write') => void } = { on: () => {} };
const disk = splitStorage<Store>(AsyncStorage, k => trouble.on(k));
/** 밀린 저장이 끝날 때까지 기다린다. 위젯처럼 곧 꺼질 수 있는 곳에서 쓴다 */
export const saved = () => disk.idle();
export const coinsOf = (s: Pick<Data, 'coins'>) => s.coins.reduce((a, c) => a + c.n, 0);
export type Store = Data & Actions;
export const useStore = create<Store>()(persist((set, get) => ({
  ...fresh(),
  set: p => set(p),
  meal: (date, slot, f) => set(s => {
    const m = f(s.meals[date]?.[slot] ?? { foods: [] });
    const day = { ...s.meals[date], [slot]: m };
    if (!m.foods.length && !m.memo && !m.photo) delete day[slot];
    return { meals: { ...s.meals, [date]: day } };
  }),
  addFoods: (date, slot, foods, qty = 1) => {
    const now = new Date();
    get().meal(date, slot, m => ({ ...m, time: m.time ?? (date === ymd() ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}` : undefined), foods: [...m.foods, ...foods.map(f => ({ ...f, key: uid(), qty: (f as Eaten).qty ?? qty }))] }));
    set(s => ({ recent: [...foods.map(f => { const { key: _k, qty: _q, ...r } = f as Eaten; return r as Food; }), ...s.recent].filter((f, i, a) => a.findIndex(x => x.name === f.name && x.brand === f.brand) === i).slice(0, 20) }));
  },
  setWeight: (date, kg) => set(s => { const w = { ...s.weights }; const k = 'w:' + date, gone = s.gone.filter(x => x !== k); if (kg) w[date] = kg; else { delete w[date]; if (s.healthOn) gone.push(k); } return { weights: w, gone: gone.slice(-500) }; }),
  dropWorkout: id => set(s => ({ workouts: s.workouts.filter(w => w.id !== id), gone: /^h[ck]-/.test(id) ? [...s.gone, id].slice(-500) : s.gone })),
  addWater: (date, ml) => set(s => ({ water: { ...s.water, [date]: Math.min(6000, Math.max(0, (s.water[date] ?? 0) + ml)) } })),
  toggleTaken: (date, id) => set(s => { const t = s.taken[date] ?? []; return { taken: { ...s.taken, [date]: t.includes(id) ? t.filter(x => x !== id) : [...t, id] } }; }),
  setDiary: (date, d) => set(s => { const n = { ...s.diary }; if (d && Object.values(d).some(Boolean)) n[date] = d; else delete n[date]; return { diary: n }; }),
  startFast: f => set({ fast: f }),
  endFast: () => { const f = get().fast; if (!f) return null; const r: FastRecord = { ...f, id: uid(), end: Date.now() }; set(s => ({ fast: null, fasts: [r, ...s.fasts] })); return r; },
  earn: (key, label, n) => { if (get().coins.some(c => c.key === key)) return false; set(s => ({ coins: [{ key, label, n, at: Date.now() }, ...s.coins] })); return true; },
  spend: (key, label, n) => { if (coinsOf(get()) < n) return false; set(s => ({ coins: [{ key: `${key}:${Date.now()}`, label, n: -n, at: Date.now() }, ...s.coins] })); return true; },
  // 사용자 번호와 구독 상태는 결제에 연결되어 있어 남긴다
  reset: () => set(s => ({ ...fresh(), userId: s.userId, plus: s.plus })),
}), {
  name: 'healthkeeper-v1', version: 3,
  // v1 미리보기에 저장된 고정 답변과 그 질문을 지운다
  migrate: (old, v) => { const d = old as Data; if (v < 2) { if (d.chat?.some(m => m.demo)) d.chat = []; d.reports = (d.reports ?? []).filter(r => !r.demo); } if (v < 3) d.reminders = [...MEAL_BELLS.filter(b => !(d.reminders ?? []).some(r => r.id === b.id)), ...(d.reminders ?? [])]; return d as Store; },
  storage: disk,
  partialize: ({ date: _d, set: _s, meal: _m, addFoods: _a, setWeight: _w, dropWorkout: _dw, addWater: _wa, toggleTaken: _t, setDiary: _di, startFast: _sf, endFast: _e, earn: _ea, spend: _sp, reset: _r, ...d }) => d as Store,
}));

/** 내보낸 파일에서 되살릴 수 있는 값만 고른다. 우리 파일이 아니면 null */
export function readBackup(text: string): Partial<Data> | null {
  let o: Record<string, unknown>; try { o = JSON.parse(text); } catch { return null; }
  if (!o || typeof o !== 'object' || !o.profile || typeof o.meals !== 'object' || !Array.isArray(o.workouts)) return null;
  const base = fresh() as unknown as Record<string, unknown>; const out: Record<string, unknown> = {};
  // 결제와 서버에 이어진 값은 이 기기의 것을 그대로 쓴다
  const skip = ['userId', 'plus', 'date', 'fast', 'rooms', 'nick', 'communityOk', 'blocked', 'healthOn', 'owed', 'voice', 'syncMark'];
  for (const k of Object.keys(base)) { if (skip.includes(k) || o[k] === undefined || o[k] === null) continue; if (k !== 'profile' && (typeof o[k] !== typeof base[k] || Array.isArray(o[k]) !== Array.isArray(base[k]))) return null; out[k] = o[k]; }
  return out as Partial<Data>;
}

/** 그 날짜 이전의 가장 최근 몸무게 */
export function weightOn(s: Pick<Data, 'weights' | 'profile'>, date: string): number {
  const k = Object.keys(s.weights).filter(d => d <= date).sort().pop();
  return k ? s.weights[k] : s.profile?.startWeight ?? 60;
}
/** 휴대폰 안에서 쓰는 Plus 기능을 열지. 샘플 기록을 볼 때는 미리 써 볼 수 있게 모두 연다. AI 횟수는 서버가 구독을 따로 확인한다 */
export const hasPlus = (s: Pick<Data, 'plus' | 'syncMark'>) => s.plus || s.syncMark === SAMPLE;
export const rateFor = (s: Data, date: string) => (s.profile && hasPlus(s) && s.tunes.length ? rateOn(s.tunes, s.profile, weightOn(s, date), date) : 1);
export const goalOn = (s: Data, date: string) => (s.profile ? target(s.profile, weightOn(s, date), rateFor(s, date)) : ZERO);
export function dayStat(s: Data, date: string): DayStat {
  const foods = Object.values(s.meals[date] ?? {}).flatMap(m => m?.foods ?? []); const w = s.workouts.filter(x => x.date === date);
  return { date, intake: sum(foods), burned: w.reduce((a, x) => a + x.kcal, 0), minutes: w.reduce((a, x) => a + x.minutes, 0), water: s.water[date] ?? 0, logged: foods.length > 0, weight: s.weights[date] };
}
export const daysBack = (s: Data, end: string, n: number) => range(end, n).map(d => dayStat(s, d));
export const waterGoalOn = (s: Data, date: string) => waterGoal(weightOn(s, date));
/** 쉬는 날을 하루 지켜 준 연속 기록 */
export const streak = (s: Pick<Data, 'meals'>) => streakNow(s).n;
