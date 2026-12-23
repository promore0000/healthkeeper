import { addDays, monday } from './date';
/** 겨루는 것은 기록하고 움직인 것뿐이다. 몸무게, 먹은 열량, 단식 시간은 넣지 않는다 */
export type BattleKind = 'days' | 'minutes' | 'steps' | 'water';
export type BattleMode = 'each' | 'team' | 'coop';
/** cap 하루에 세는 상한, goal 한 사람이 일주일에 닿으면 완주로 보는 값 */
export const KINDS: { id: BattleKind; name: string; short: string; unit: string; cap: number; goal: number; hint: string; art: 'o_note' | 'o_dumbbell' | 'o_shoe' | 'o_water' }[] = [
  { id: 'days', name: '기록한 날', short: '기록', unit: '일', cap: 1, goal: 7, hint: '하루에 한 끼만 적어도 하루로 세요', art: 'o_note' },
  { id: 'minutes', name: '운동한 시간', short: '운동', unit: '분', cap: 90, goal: 150, hint: '하루 90분까지만 세요. 쉬는 날도 있어야 해요', art: 'o_dumbbell' },
  { id: 'steps', name: '걸음 수', short: '걸음', unit: '걸음', cap: 15000, goal: 49000, hint: '하루 15,000걸음까지만 세요', art: 'o_shoe' },
  { id: 'water', name: '물 목표를 채운 날', short: '물', unit: '일', cap: 1, goal: 7, hint: '각자 자기 목표를 채우면 하루로 세요', art: 'o_water' },
];
export const MODES: { id: BattleMode; name: string; hint: string; art: 'run' | 'team' | 'cheer' }[] = [
  { id: 'coop', name: '같이 하기', hint: '겨루지 않고 모두의 기록을 모아 목표를 채워요', art: 'cheer' },
  { id: 'each', name: '개인전', hint: '한 사람씩 달려요', art: 'run' },
  { id: 'team', name: '두 팀으로', hint: '들어온 순서대로 나누고, 팀 평균으로 겨뤄요', art: 'team' },
];
export const TEAMS = [{ name: '하늘팀', color: 'sky' }, { name: '분홍팀', color: 'pink' }] as const;
export const kindOf = (k: BattleKind) => KINDS.find(x => x.id === k)!;
export const COLORS: { id: string; name: string; hex: string }[] = [
  { id: 'yellow', name: '노랑', hex: '#FFC93C' }, { id: 'orange', name: '주황', hex: '#FF9254' }, { id: 'pink', name: '분홍', hex: '#FF93AC' }, { id: 'sky', name: '하늘', hex: '#7CCBF5' },
  { id: 'mint', name: '초록', hex: '#6FD3A4' }, { id: 'lilac', name: '연보라', hex: '#BBA5FA' }, { id: 'white', name: '흰색', hex: '#F1F2F4' }, { id: 'navy', name: '남색', hex: '#4A5594' },
];
export const hexOf = (id?: string) => (COLORS.find(c => c.id === id) ?? COLORS[0]).hex;
export interface DayValue { logged: boolean; minutes: number; steps: number; water: number; waterGoal: number }
/** 하루에 세는 값. 상한을 넘은 것은 버린다 */
export function dayScore(k: BattleKind, d: DayValue): number {
  const v = k === 'days' ? +d.logged : k === 'water' ? +(d.waterGoal > 0 && d.water >= d.waterGoal) : k === 'minutes' ? d.minutes : d.steps;
  return Math.min(kindOf(k).cap, Math.max(0, Math.round(Number.isFinite(v) ? v : 0)));
}
const add = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** 결승선. 모두가 완주를 노릴 수 있게 기준값에 두고, 더 멀리 간 사람이 있으면 그만큼 뒤로 민다 */
export const finishOf = (k: BattleKind, best: number) => Math.max(kindOf(k).goal, best);
/** 같은 점수는 같은 순위 */
export const rankOf = (vs: number[], v: number) => 1 + vs.filter(x => x > v).length;
export interface Player { id: string; v: number; team?: number | null }
export const teamAvg = (ps: Player[], t: number) => { const m = ps.filter(p => p.team === t); return m.length ? Math.round(add(m.map(p => p.v)) / m.length * 10) / 10 : 0; };
/** 같이 하기의 목표. 한 사람에게 매일을 요구하지 않도록 일주일에 닷새만큼만 잡는다 */
export const coopGoal = (k: BattleKind, n: number) => (k === 'days' || k === 'water' ? 5 : kindOf(k).goal) * Math.max(1, n);
export const total = (ps: Player[]) => add(ps.map(p => p.v));
export type Outcome = 'win' | 'draw' | 'done';
/** win 앞섰거나 함께 목표를 채움, draw 비김, done 끝까지 참가함. 진 쪽을 따로 부르지 않는다 */
export function outcome(mode: BattleMode, kind: BattleKind, ps: Player[], me: string): Outcome {
  const mine = ps.find(p => p.id === me); if (!mine) return 'done';
  if (mode === 'coop') return total(ps) >= coopGoal(kind, ps.length) ? 'win' : 'done';
  if (mode === 'team') { const a = teamAvg(ps, mine.team ?? 0), b = teamAvg(ps, mine.team ? 0 : 1); return !ps.some(p => p.team !== mine.team) || !a ? 'done' : a > b ? 'win' : a === b ? 'draw' : 'done'; }
  const top = ps.filter(p => p.v >= mine.v); if (ps.length < 2 || !mine.v || top.some(p => p.v > mine.v)) return 'done'; return top.length > 1 ? 'draw' : 'win';
}
/** 참가한 모두에게 30개, 앞선 사람에게 10개 더. 기록이 하나도 없으면 주지 않는다 */
export const reward = (o: Outcome, v: number) => (v <= 0 ? 0 : o === 'done' ? 30 : 40);
export const SOLO_COIN = 15; export const WEEK_REWARDS = 2;
/** 방을 여러 개 만들어 코인을 모으지 못하게, 최근 7일에 받은 배틀 보상을 센다 */
export const canReward = (coins: { key: string; at: number; n: number }[], now: number) => coins.filter(c => c.n > 0 && c.key.startsWith('battle:') && !c.key.startsWith('battle:solo:') && now - c.at < 6.5 * 864e5).length < WEEK_REWARDS;
/** 지난주의 나와 겨루기. 기기 안에서만 계산한다. 지난주는 같은 요일까지의 기록으로 견준다 */
export function solo(k: BattleKind, today: string, day: (d: string) => DayValue) {
  const from = monday(today); const back = addDays(from, -7); const week = Array.from({ length: 7 }, (_, i) => i);
  const now = week.map(i => (addDays(from, i) <= today ? dayScore(k, day(addDays(from, i))) : null)); const last = week.map(i => dayScore(k, day(addDays(back, i))));
  const n = now.filter(x => x !== null).length; const me = add(now.map(x => x ?? 0)); const ghost = add(last.slice(0, n)); const all = add(last);
  return { from, now, last, me, ghost, lastTotal: all, left: 7 - n, finish: finishOf(k, Math.max(me, all)) };
}
/** 길 위에서 겹치지 않게 비슷한 자리의 사람을 한 무리로 묶는다. 나는 늘 무리의 맨 앞에 보인다 */
export function crowd<P extends { at: number; me?: boolean }>(ps: P[], gap = 0.09): { at: number; who: P[] }[] {
  const out: { at: number; who: P[] }[] = [];
  for (const p of [...ps].sort((a, b) => b.at - a.at)) { const g = out[out.length - 1]; if (g && g.at - p.at < gap) g.who.push(p); else out.push({ at: p.at, who: [p] }); }
  for (const g of out) g.who.sort((a, b) => +!!b.me - +!!a.me);
  return out;
}
export const cleanCode = (s: string) => s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const showCode = (s: string) => `${s.slice(0, 3)} ${s.slice(3)}`;
