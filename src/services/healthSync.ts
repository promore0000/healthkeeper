import { useStore } from '../store';
import { healthName, readHealth } from './health';
export { healthName };
/** 직접 적은 몸무게는 덮어쓰지 않고, 같은 운동은 다시 넣지 않는다 */
export async function syncHealth(ask = true): Promise<boolean> {
  const d = await readHealth(30, ask); if (!d) return false; const s = useStore.getState();
  const had = new Set([...s.workouts.map(w => w.id), ...s.gone]); const weights = Object.fromEntries(Object.entries(d.weights).filter(([k]) => !s.gone.includes('w:' + k)));
  s.set({ healthOn: true, steps: { ...s.steps, ...d.steps }, weights: { ...weights, ...s.weights }, workouts: [...s.workouts, ...d.workouts.filter(w => !had.has(w.id) && w.minutes > 0)] });
  return true;
}
