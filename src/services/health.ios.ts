import { isHealthDataAvailable, queryQuantitySamples, queryStatisticsForQuantity, queryWorkoutSamples, requestAuthorization, WorkoutActivityType } from '@kingstinct/react-native-healthkit';
import { addDays, parse, range, ymd } from '../lib/date';
import type { HealthData } from './health';
export const healthName: string | null = '건강 앱';
const NAMES: Partial<Record<number, string>> = {
  [WorkoutActivityType.walking]: '걷기', [WorkoutActivityType.running]: '달리기', [WorkoutActivityType.cycling]: '자전거', [WorkoutActivityType.swimming]: '수영',
  [WorkoutActivityType.yoga]: '요가', [WorkoutActivityType.pilates]: '필라테스', [WorkoutActivityType.hiking]: '등산', [WorkoutActivityType.traditionalStrengthTraining]: '근력 운동', [WorkoutActivityType.functionalStrengthTraining]: '기능성 근력 운동',
};
export async function readHealth(days: number, _ask = false): Promise<HealthData | null> {
  if (!isHealthDataAvailable()) return null;
  await requestAuthorization({ toRead: ['HKQuantityTypeIdentifierStepCount', 'HKQuantityTypeIdentifierBodyMass', 'HKQuantityTypeIdentifierActiveEnergyBurned', 'HKWorkoutTypeIdentifier'] });
  const list = range(ymd(), days); const date = { startDate: parse(list[0]), endDate: new Date() };
  const out: HealthData = { steps: {}, weights: {}, workouts: [] };
  for (const d of list) {
    const r = await queryStatisticsForQuantity('HKQuantityTypeIdentifierStepCount', ['cumulativeSum'], { filter: { date: { startDate: parse(d), endDate: parse(addDays(d, 1)) } }, unit: 'count' });
    if (r.sumQuantity) out.steps[d] = Math.round(r.sumQuantity.quantity);
  }
  for (const s of await queryQuantitySamples('HKQuantityTypeIdentifierBodyMass', { filter: { date }, unit: 'kg', limit: 0, ascending: true })) out.weights[ymd(s.startDate)] = Math.round(s.quantity * 10) / 10;
  for (const w of await queryWorkoutSamples({ filter: { date }, limit: 0, ascending: true })) {
    const kcal = await w.getStatistic('HKQuantityTypeIdentifierActiveEnergyBurned', 'kcal');
    out.workouts.push({ id: 'hk-' + w.uuid, date: ymd(w.startDate), name: NAMES[w.workoutActivityType] ?? '운동', minutes: Math.round((w.endDate.getTime() - w.startDate.getTime()) / 6e4), kcal: Math.round(kcal?.sumQuantity?.quantity ?? 0) });
  }
  return out;
}
