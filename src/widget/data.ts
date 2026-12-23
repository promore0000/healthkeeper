import { ymd } from '../lib/date';
import { dayStat, goalOn, waterGoalOn, type Store } from '../store';
/** 위젯에 그릴 값. ready가 아니면 아직 처음 설정을 하지 않은 것 */
export interface WidgetData { ready: boolean; date: string; kcal: number; goal: number; logged: boolean; water: number; waterGoal: number }
/** 물 한 잔. 오늘 화면의 버튼과 같은 양 */
export const CUP = 250;
export function widgetData(s: Store): WidgetData {
  const date = ymd(); if (!s.profile) return { ready: false, date, kcal: 0, goal: 0, logged: false, water: 0, waterGoal: 0 };
  const d = dayStat(s, date); return { ready: true, date, kcal: Math.round(d.intake.kcal), goal: Math.round(goalOn(s, date).kcal), logged: d.logged, water: d.water, waterGoal: waterGoalOn(s, date) };
}
