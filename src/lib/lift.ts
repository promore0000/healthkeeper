/** 근력 기록 계산. 화면과 저장소에 기대지 않아 따로 시험할 수 있다 */
import { burn, findExercise, type Exercise, type ExMode } from '../data/exercises';
import type { Routine, SetLog, Workout } from './types';

/** 적는 중인 한 세트. 숫자를 지우고 다시 적을 수 있게 비어 있을 수 있다 */
export interface DraftSet { kg?: number; reps?: number; done: boolean }
export interface LiftItem { key: string; name: string; mode: ExMode; sets: DraftSet[]; /** 시간으로 적는 운동 */ minutes: number; done: boolean }
export interface Draft { date: string; start: number; /** 마지막으로 세트를 끝낸 때 */ last: number; items: LiftItem[] }

const WEIGHTED = ['바벨', '덤벨', '머신', '케이블', '스미스머신', '케틀벨'];
export const modeOf = (name: string): ExMode => findExercise(name)?.mode ?? 'set';
/** 무게를 꼭 적어야 하는 운동인지 */
export const needsKg = (name: string) => { const e = findExercise(name); return !!e && e.mode === 'set' && WEIGHTED.includes(e.tool); };
/** 기계가 몸을 들어 주는 운동은 무게가 클수록 쉬워서 기록 비교와 총 무게에서 뺀다 */
export const assisted = (name: string) => name.startsWith('어시스트') || name === '밴드 풀업';
/** 추정 1회 최대 무게(Epley). 횟수가 많으면 어긋나서 12회까지만 어림한다 */
export const oneRm = (kg?: number, reps?: number) => (!kg || !reps || reps > 12 ? null : reps === 1 ? kg : Math.round(kg * (1 + reps / 30) * 10) / 10);
export const volume = (name: string, sets: DraftSet[]) => (modeOf(name) !== 'set' || assisted(name) ? 0 : sets.reduce((a, x) => a + (x.done ? (x.kg ?? 0) * (x.reps ?? 0) : 0), 0));
export const totalVolume = (items: LiftItem[]) => items.reduce((a, i) => a + (i.mode === 'time' ? 0 : volume(i.name, i.sets)), 0);
export const doneSets = (items: LiftItem[]) => items.reduce((a, i) => a + (i.mode === 'time' ? 0 : i.sets.filter(x => x.done).length), 0);
export const anyDone = (items: LiftItem[]) => items.some(i => (i.mode === 'time' ? i.done && i.minutes > 0 : i.sets.some(x => x.done)));

/** 같은 운동의 가장 최근 세트 기록. 같은 날에 두 번 했으면 나중 것 */
export function lastSets(workouts: Workout[], name: string): { date: string; sets: SetLog[] } | null {
  let best: Workout | null = null; for (const w of workouts) if (w.name === name && w.sets?.length && (!best || w.date >= best.date)) best = w;
  return best ? { date: best.date, sets: best.sets! } : null;
}
export interface Best { rm: number; reps: number }
export function bestOf(sets: DraftSet[]): Best { return sets.reduce<Best>((b, x) => (x.done ? { rm: Math.max(b.rm, oneRm(x.kg, x.reps) ?? 0), reps: Math.max(b.reps, x.kg ? 0 : x.reps ?? 0) } : b), { rm: 0, reps: 0 }); }
export const bestBefore = (workouts: Workout[], name: string) => bestOf(workouts.filter(w => w.name === name).flatMap(w => w.sets ?? []));
/** 이번 세트가 지금까지의 최고를 넘었는지. 견줄 지난 기록이 없으면 최고라고 하지 않는다 */
export function record(name: string, set: DraftSet, before: Best): { kind: 'rm' | 'reps'; value: number } | null {
  if (assisted(name)) return null; const now = bestOf([{ ...set, done: true }]);
  if (now.rm && before.rm && now.rm > before.rm) return { kind: 'rm', value: now.rm };
  if (now.reps && before.reps && now.reps > before.reps) return { kind: 'reps', value: now.reps };
  return null;
}
/** 이번에 새로 세운 최고 기록 */
export const records = (workouts: Workout[], items: LiftItem[]) => items.flatMap(i => {
  if (i.mode === 'time') return []; const b = bestBefore(workouts, i.name);
  const top = i.sets.flatMap(x => (x.done ? record(i.name, x, b) ?? [] : [])).sort((a, z) => z.value - a.value)[0]; return top ? [{ name: i.name, mode: i.mode, ...top }] : [];
});

export const num = (n: number) => (Math.round(n * 100) / 100).toLocaleString('ko-KR');
export const setText = (x: { kg?: number; reps?: number }, mode: ExMode = 'set') => (mode === 'hold' ? `${x.kg ? `${num(x.kg)}kg ` : ''}${x.reps ?? 0}초` : x.kg ? `${num(x.kg)}kg ${x.reps ?? 0}회` : `${x.reps ?? 0}회`);

/** 무게를 고치면 아직 안 한 다음 세트 가운데 비었거나 같은 값이던 것도 함께 바꾼다 */
export function editSet(sets: DraftSet[], at: number, p: Partial<DraftSet>): DraftSet[] {
  const old = sets[at]; return sets.map((x, i) => {
    if (i === at) return { ...x, ...p }; if (i < at || x.done) return x; const n = { ...x };
    if ('kg' in p && (x.kg === undefined || x.kg === old.kg)) n.kg = p.kg; if ('reps' in p && (x.reps === undefined || x.reps === old.reps)) n.reps = p.reps; return n;
  });
}
/** 비워 둔 칸은 지난번 값으로 채운다 */
export const fillSet = (x: DraftSet, prev?: SetLog): DraftSet => (prev ? { ...x, kg: x.kg ?? prev.kg, reps: x.reps || prev.reps } : x);
/** 체크할 수 있는지. 못 하면 까닭을 돌려준다 */
export const problem = (name: string, mode: ExMode, x: DraftSet) => (!x.reps ? (mode === 'hold' ? '버틴 시간을 적어 주세요' : '횟수를 적어 주세요') : needsKg(name) && x.kg === undefined ? '무게를 적어 주세요' : '');

export const blank = (n: number): DraftSet[] => Array.from({ length: n }, () => ({ done: false }));
export function makeItem(key: string, name: string, p?: { minutes?: number; sets?: { kg?: number; reps: number }[] }): LiftItem {
  const time = modeOf(name) === 'time' || (!!p && !p.sets?.length && !!p.minutes);
  return { key, name, mode: time ? 'time' : modeOf(name), sets: time ? [] : p?.sets?.length ? p.sets.map(x => ({ kg: x.kg, reps: x.reps || undefined, done: false })) : blank(3), minutes: p?.minutes || (time ? 20 : 0), done: false };
}
/** 새로 더한 운동은 지난번에 한 세트 수만큼 빈칸을 만든다 */
export const startItem = (key: string, name: string, workouts: Workout[]): LiftItem => { const i = makeItem(key, name), l = lastSets(workouts, name); return i.mode === 'time' || !l ? i : { ...i, sets: blank(l.sets.length) }; };
export const routineItems = (items: LiftItem[]): Routine['items'] => items.map(i => (i.mode === 'time' ? { name: i.name, minutes: i.minutes } : { name: i.name, minutes: 0, sets: i.sets.map(x => ({ kg: x.kg, reps: x.reps ?? 0 })) }));
export const routineText = (r: Pick<Routine, 'items'>) => { const n = r.items.map(i => i.name); return n.length > 3 ? `${n.slice(0, 2).join(', ')} 외 ${n.length - 2}개` : n.join(', '); };

/** 세트 하나에 걸린 시간(분). 앱을 켜 둔 채 잊었거나, 끝나고 몰아 적어도 엉뚱한 시간이 되지 않게 한다 */
const EACH = 2.5;
export function liftMinutes(d: Draft): number {
  const n = doneSets(d.items); if (!n) return 0; const time = d.items.reduce((a, i) => a + (i.mode === 'time' && i.done ? i.minutes : 0), 0);
  const real = (d.last - d.start) / 6e4 - time; return Math.max(1, Math.round(real < n * 0.75 || real > n * 7 + 15 ? n * EACH : real));
}
/** 끝낸 것만 운동 기록으로 바꾼다. 근력 시간은 세트 수대로 나누고 합이 그대로 맞게 한다 */
export function toWorkouts(d: Draft, minutes: number, kg: number, k: number, id: () => string, note = ''): Workout[] {
  const all = doneSets(d.items); let seen = 0, used = 0; const out: Workout[] = [];
  for (const i of d.items) {
    const met = findExercise(i.name)?.met ?? 4;
    if (i.mode === 'time') { if (i.done && i.minutes > 0) out.push({ id: id(), date: d.date, name: i.name, minutes: i.minutes, kcal: burn(met, kg, i.minutes, k) }); continue; }
    const sets = i.sets.filter(x => x.done).map(x => ({ kg: x.kg, reps: x.reps ?? 0, done: true })); if (!sets.length) continue;
    seen += sets.length; const upto = Math.round(minutes * seen / all); const m = upto - used; used = upto;
    const top = sets.reduce((a, x) => ((x.kg ?? 0) > (a.kg ?? 0) || ((x.kg ?? 0) === (a.kg ?? 0) && x.reps > a.reps) ? x : a));
    out.push({ id: id(), date: d.date, name: i.name, minutes: m, kcal: burn(met, kg, m, k), memo: `${sets.length}세트, ${assisted(i.name) ? '' : '최고 '}${setText(top, i.mode)}`, sets });
  }
  if (note && out[0]) out[0].memo = [out[0].memo, note].filter(Boolean).join(', ');
  return out;
}
/** 최근에 한 운동 이름. 목록에 있는 것만 */
export function recentExercises(workouts: Workout[], n = 12): Exercise[] {
  const out: Exercise[] = []; for (const w of [...workouts].sort((a, b) => (a.date < b.date ? 1 : -1))) { const e = findExercise(w.name); if (e && !out.includes(e)) out.push(e); if (out.length >= n) break; } return out;
}
/** 루틴이 없을 때 고를 수 있는 시작용 묶음. 무게는 사람마다 달라서 비워 둔다 */
const S = (name: string, n: number, reps: number) => ({ name, minutes: 0, sets: Array.from({ length: n }, () => ({ reps })) });
export const STARTERS: (Omit<Routine, 'id'> & { hint: string })[] = [
  { name: '집에서 맨몸 전신', hint: '도구 없이 약 20분', items: [S('스쿼트', 3, 12), S('무릎 푸시업', 3, 8), S('글루트 브리지', 3, 12), S('플랭크', 3, 20), S('버드 독', 2, 10)] },
  { name: '헬스장 머신 전신', hint: '처음 가도 할 수 있는 기계로', items: [{ name: '러닝머신 걷기', minutes: 10 }, S('레그 프레스', 3, 12), S('체스트 프레스', 3, 12), S('랫 풀다운', 3, 12), S('숄더 프레스 머신', 3, 10), S('레그 컬', 3, 12)] },
  { name: '덤벨 상체', hint: '덤벨 한 쌍으로', items: [S('덤벨 프레스', 3, 10), S('덤벨 로우', 3, 10), S('덤벨 숄더 프레스', 3, 10), S('덤벨 컬', 3, 12), S('킥백', 3, 12)] },
];
