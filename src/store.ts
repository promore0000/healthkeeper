import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { randomUUID } from 'expo-crypto';
import { addDays, range, ymd } from './lib/date';
import { sum, target, waterGoal, ZERO } from './lib/nutrition';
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
  reminders: Reminder[]; chat: ChatMsg[]; reports: AiReport[]; aiConsent: boolean; healthOn: boolean; plus: boolean; shareOk: boolean; freeAiConsent: boolean; plusAiConsent: boolean | null; blocked: string[];
  /** 즐겨찾는 음식 */ favs: Food[]; rooms: RoomRef[]; routines: Routine[]; /** 배지 이름 → 받은 날 */ badges: Record<string, string>; /** 연속 기록을 지켜 준 날(하루 쉼) */ rests: string[]; /** 끝낸 주간 미션 */ missions: Record<string, string>;
  /** 커뮤니티와 배틀에서 쓰는 별명 */ nick: string; communityOk: boolean; coins: Coin[]; owned: string[]; room: MyRoomState;
}
const fresh = (): Data => ({
  userId: uid(), profile: null, date: ymd(), meals: {}, workouts: [], weights: {}, water: {}, steps: {},
  supplements: [], taken: {}, condition: {}, diary: {}, myFoods: [], saved: [], recent: [],
  fast: null, fasts: [], schedule: { on: false, days: [false, true, true, true, true, true, false], hour: 20, hours: 12 },
  reminders: [
    { id: 'weight', label: '몸무게 재기', hour: 7, minute: 30, on: false }, { id: 'water', label: '물 마시기', hour: 14, minute: 0, on: false }, { id: 'move', label: '운동하기', hour: 19, minute: 0, on: false },
  ],
  chat: [], reports: [], aiConsent: false, healthOn: false, plus: false, shareOk: false, freeAiConsent: false, plusAiConsent: null, blocked: [], favs: [], rooms: [], routines: [], badges: {}, rests: [], missions: {}, nick: '', communityOk: false, coins: [], owned: [], room: { wall: 'wall_cream', floor: 'floor_wood', items: [], wear: {}, color: 'yellow' },
});
interface Actions {
  set: (p: Partial<Data>) => void;
  meal: (date: string, slot: Slot, f: (m: Meal) => Meal) => void;
  addFoods: (date: string, slot: Slot, foods: Food[], qty?: number) => void;
  setWeight: (date: string, kg: number | null) => void;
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
    set(s => ({ recent: [...foods.map(f => { const { key: _k, qty: _q, ...r } = f as Eaten; return r as Food; }), ...s.recent].filter((f, i, a) => a.findIndex(x => x.name === f.name) === i).slice(0, 20) }));
  },
  setWeight: (date, kg) => set(s => { const w = { ...s.weights }; if (kg) w[date] = kg; else delete w[date]; return { weights: w }; }),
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
  name: 'healthkeeper-v1', version: 2,
  // v1 미리보기에 저장된 고정 답변과 그 질문을 지운다
  migrate: (old, v) => { const d = old as Data; if (v < 2) { if (d.chat?.some(m => m.demo)) d.chat = []; d.reports = (d.reports ?? []).filter(r => !r.demo); } return d as Store; },
  storage: createJSONStorage(() => AsyncStorage),
  partialize: ({ date: _d, set: _s, meal: _m, addFoods: _a, setWeight: _w, addWater: _wa, toggleTaken: _t, setDiary: _di, startFast: _sf, endFast: _e, earn: _ea, spend: _sp, reset: _r, ...d }) => d as Store,
}));

/** 그 날짜 이전의 가장 최근 몸무게 */
export function weightOn(s: Pick<Data, 'weights' | 'profile'>, date: string): number {
  const k = Object.keys(s.weights).filter(d => d <= date).sort().pop();
  return k ? s.weights[k] : s.profile?.startWeight ?? 60;
}
export const goalOn = (s: Data, date: string) => (s.profile ? target(s.profile, weightOn(s, date)) : ZERO);
export function dayStat(s: Data, date: string): DayStat {
  const foods = Object.values(s.meals[date] ?? {}).flatMap(m => m?.foods ?? []); const w = s.workouts.filter(x => x.date === date);
  return { date, intake: sum(foods), burned: w.reduce((a, x) => a + x.kcal, 0), minutes: w.reduce((a, x) => a + x.minutes, 0), water: s.water[date] ?? 0, logged: foods.length > 0, weight: s.weights[date] };
}
export const daysBack = (s: Data, end: string, n: number) => range(end, n).map(d => dayStat(s, d));
export const waterGoalOn = (s: Data, date: string) => waterGoal(weightOn(s, date));
export function streak(s: Data) { let d = ymd(); if (!dayStat(s, d).logged) d = addDays(d, -1); let n = 0; while (dayStat(s, d).logged) { n++; d = addDays(d, -1); } return n; }
