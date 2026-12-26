/** 먹은 양과 몸무게 흐름으로 하루에 실제로 쓰는 열량을 어림한다. 기기 안에서만 계산한다.
 * 덜 적은 기록을 적게 먹은 것으로 읽으면 목표가 위험하게 낮아진다. 그래서 낮추는 쪽을 더 조심한다. */
import { bmr, loseBlock, target, tdee } from './nutrition';
import type { DayStat } from './report';
import type { Activity, Profile } from './types';
/** 목표를 바꾼 기록. rate는 공식으로 구한 소모량에 곱하는 값이다 */
export interface Tune { at: string; rate: number; activity: Activity }
export const LOOK = 28, FULL_DAYS = 14, WEIGHS = 6, WIDE = 14, AGAIN = 7;
export const LOW = 0.85, HIGH = 1.2, STEP = 0.08;
const KG = 7700;
export interface Trend { /** 하루에 바뀌는 kg */ slope: number; /** 기울기가 흔들리는 정도 */ se: number }
/** 몸무게 점들에 맞춘 곧은 선 */
export function trend(pts: { x: number; kg: number }[]): Trend | null {
  const n = pts.length; if (n < 3) return null; const mx = pts.reduce((a, p) => a + p.x, 0) / n, my = pts.reduce((a, p) => a + p.kg, 0) / n; const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0); if (!sxx) return null;
  const slope = pts.reduce((a, p) => a + (p.x - mx) * (p.kg - my), 0) / sxx; const res = Math.sqrt(pts.reduce((a, p) => a + (p.kg - my - slope * (p.x - mx)) ** 2, 0) / Math.max(1, n - 2));
  return { slope, se: Math.max(0.3, res) / Math.sqrt(sxx) }; // 물 때문에 흔들리는 몫으로 적어도 0.3kg은 본다
}
/** 그 날짜에 쓰는 비율. 활동량을 바꾸면 예전 비율은 맞지 않으므로 쓰지 않는다 */
export function rateOn(tunes: Tune[], p: Profile, kg: number, date: string): number {
  if (loseBlock(p, kg)) return 1; const t = tunes.filter(x => x.at <= date).sort((a, b) => (a.at < b.at ? -1 : 1)).pop();
  return t && t.activity === p.activity && Number.isFinite(t.rate) ? Math.min(HIGH, Math.max(LOW, t.rate)) : 1;
}
export type Reading =
  | { state: 'off'; why: string }
  | { state: 'more'; days: number; weighs: number; wide: number }
  | { state: 'check'; avg: number }
  | { state: 'ready'; /** 공식으로 구한 소모량 */ formula: number; /** 기록으로 구한 소모량 */ burn: number; avg: number; /** 한 주에 바뀌는 kg */ week: number; rate: number; old: number; next: number; /** 바꿀 만큼 다른지 */ change: boolean; /** 너무 빨리 줄고 있는지 */ fast: boolean; /** 다시 바꿀 수 있을 때까지 남은 날 */ wait: number };
/** days는 어제까지의 LOOK일. 오늘은 아직 다 먹지 않은 날이라 넣지 않는다 */
export function reading(p: Profile, kg: number, days: DayStat[], tunes: Tune[], today: string): Reading {
  const why = loseBlock(p, kg); if (why) return { state: 'off', why };
  const least = Math.max(800, bmr(p, kg) * 0.6); const on = days.filter(d => d.logged), whole = on.filter(d => d.intake.kcal >= least);
  const pts = days.flatMap((d, x) => (d.weight ? [{ x, kg: d.weight }] : [])); const wide = pts.length ? pts[pts.length - 1].x - pts[0].x : 0;
  if (whole.length < FULL_DAYS || pts.length < WEIGHS || wide < WIDE) return { state: 'more', days: whole.length, weighs: pts.length, wide };
  const avg = whole.reduce((a, d) => a + d.intake.kcal, 0) / whole.length; const t = trend(pts)!; const formula = tdee(p, kg); const raw = (avg - t.slope * KG) / formula;
  // 끼니를 빠뜨린 날이 많거나 어림값이 터무니없이 낮으면 몸이 아니라 기록이 빠진 것이다
  if (on.length - whole.length > on.length / 4 || raw < 0.75) return { state: 'check', avg };
  // 흔들림이 클수록 공식 쪽에 가깝게 둔다
  const prior = 0.12, noise = Math.hypot(t.se * KG, 120) / formula, trust = prior ** 2 / (prior ** 2 + noise ** 2); const cur = rateOn(tunes, p, kg, today);
  const want = Math.min(HIGH, Math.max(LOW, 1 + (raw - 1) * trust)); const rate = Math.round(Math.min(cur + STEP, Math.max(cur - STEP, want)) * 1000) / 1000;
  const old = target(p, kg, cur).kcal; const week = t.slope * 7, fast = week < -kg * 0.01; let next = target(p, kg, rate).kcal; let use = rate; if (fast && next < old) { next = old; use = cur; } // 빠르게 줄고 있을 때는 더 낮추지 않는다
  const last = tunes.filter(x => x.at <= today).map(x => x.at).sort().pop(); const gone = last ? Math.round((Date.parse(today) - Date.parse(last)) / 864e5) : AGAIN;
  return { state: 'ready', formula, burn: Math.round(formula * use / 10) * 10, avg, week, rate: use, old, next, change: Math.abs(next - old) >= 30, fast, wait: Math.max(0, AGAIN - gone) };
}
