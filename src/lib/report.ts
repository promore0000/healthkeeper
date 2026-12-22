import type { Nutri } from './types';
export interface DayStat { date: string; intake: Nutri; burned: number; minutes: number; water: number; logged: boolean; weight?: number }
export interface Score { total: number; parts: { name: string; score: number; max: number; note: string }[]; days: number }
const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
/** 주간 점수. 적게 먹는다고 점수가 오르지 않는다: 목표 ±15% 안이 만점이고, 모자라도 넘쳐도 똑같이 깎인다. */
export function score(days: DayStat[], goal: Nutri, waterGoal: number): Score {
  const on = days.filter(d => d.logged);
  const near = (v: number, g: number) => { const off = Math.abs(v / g - 1); return off <= 0.15 ? 1 : Math.max(0, 1 - (off - 0.15) / 0.45); };
  const kcal = on.length ? avg(on.map(d => near(d.intake.kcal, goal.kcal))) : 0;
  const pro = on.length ? avg(on.map(d => Math.min(1, d.intake.protein / goal.protein))) : 0;
  const move = Math.min(1, days.reduce((s, d) => s + d.minutes, 0) / 150);
  const water = avg(days.map(d => Math.min(1, d.water / waterGoal)));
  const parts = [
    { name: '꾸준한 기록', score: Math.round(on.length / 7 * 25), max: 25, note: `7일 중 ${on.length}일 기록` },
    { name: '적정 열량', score: Math.round(kcal * 30), max: 30, note: on.length ? `하루 평균 ${Math.round(avg(on.map(d => d.intake.kcal))).toLocaleString()}kcal` : '기록이 없어요' },
    { name: '단백질', score: Math.round(pro * 15), max: 15, note: on.length ? `하루 평균 ${Math.round(avg(on.map(d => d.intake.protein)))}g` : '기록이 없어요' },
    { name: '운동', score: Math.round(move * 20), max: 20, note: `이번 주 ${days.reduce((s, d) => s + d.minutes, 0)}분` },
    { name: '물', score: Math.round(water * 10), max: 10, note: `하루 평균 ${Math.round(avg(days.map(d => d.water))).toLocaleString()}ml` },
  ];
  return { total: parts.reduce((s, x) => s + x.score, 0), parts, days: on.length };
}
export function tips(s: Score, days: DayStat[], goal: Nutri): string[] {
  const on = days.filter(d => d.logged); if (!on.length) return ['하루 한 끼만 적어도 다음 주 리포트가 달라져요.'];
  const out: string[] = []; const m = (k: keyof Nutri) => avg(on.map(d => d.intake[k]));
  if (m('kcal') < goal.kcal * 0.8) out.push('목표보다 적게 드시고 있어요. 끼니를 거르지 말고 조금 더 드세요.');
  if (m('kcal') > goal.kcal * 1.15) out.push('목표를 조금 넘겼어요. 간식이나 음료부터 살펴보세요.');
  if (m('protein') < goal.protein * 0.8) out.push('단백질이 부족해요. 끼니마다 달걀, 두부, 생선 중 하나를 더해보세요.');
  if (m('sodium') > goal.sodium * 1.2) out.push('나트륨이 높은 편이에요. 국물은 조금 남겨보세요.');
  if (s.parts[3].score < 10) out.push('운동 시간이 짧았어요. 하루 20분 걷기부터 더해보세요.');
  if (s.parts[4].score < 6) out.push('물을 더 자주 드세요. 끼니 사이에 한 잔씩이 쉬워요.');
  return out.length ? out.slice(0, 3) : ['지금 흐름이 좋아요. 다음 주도 이대로 이어가세요.'];
}
/** 7일 이동 평균: 하루 변동보다 흐름을 보여준다 */
export const smooth = (pts: { date: string; kg: number }[]) => pts.map((p, i) => ({ date: p.date, kg: avg(pts.slice(Math.max(0, i - 6), i + 1).map(x => x.kg)) }));
