import { aggregateRecord, ExerciseType, getGrantedPermissions, getSdkStatus, initialize, readRecords, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect';
import { addDays, parse, range, ymd } from '../lib/date';
import type { HealthData } from './health';
export const healthName: string | null = '헬스 커넥트';
const NAMES: Partial<Record<number, string>> = {
  [ExerciseType.WALKING]: '걷기', [ExerciseType.RUNNING]: '달리기', [ExerciseType.BIKING]: '자전거', [ExerciseType.SWIMMING_POOL]: '수영', [ExerciseType.YOGA]: '요가', [ExerciseType.PILATES]: '필라테스', [ExerciseType.HIKING]: '등산', [ExerciseType.STRENGTH_TRAINING]: '근력 운동',
};
export async function readHealth(days: number, ask = false): Promise<HealthData | null> {
  if (await getSdkStatus() !== SdkAvailabilityStatus.SDK_AVAILABLE || !(await initialize())) return null;
  // 앱으로 돌아올 때마다 허용 창이 뜨지 않게, 처음 연결할 때만 묻는다
  const granted = !ask ? await getGrantedPermissions() : await requestPermission([{ accessType: 'read', recordType: 'Steps' }, { accessType: 'read', recordType: 'Weight' }, { accessType: 'read', recordType: 'ExerciseSession' }, { accessType: 'read', recordType: 'ActiveCaloriesBurned' }]);
  const ok = (t: string) => granted.some(g => g.recordType === t); if (!granted.length) return null;
  const list = range(ymd(), days); const between = (a: Date, b: Date) => ({ operator: 'between' as const, startTime: a.toISOString(), endTime: b.toISOString() });
  const all = between(parse(list[0]), new Date()); const out: HealthData = { steps: {}, weights: {}, workouts: [] };
  if (ok('Steps')) for (const d of list) { const r = await aggregateRecord({ recordType: 'Steps', timeRangeFilter: between(parse(d), parse(addDays(d, 1))) }); if (r.COUNT_TOTAL) out.steps[d] = r.COUNT_TOTAL; }
  if (ok('Weight')) for (const w of (await readRecords('Weight', { timeRangeFilter: all })).records) out.weights[ymd(new Date(w.time))] = Math.round(w.weight.inKilograms * 10) / 10;
  if (ok('ExerciseSession')) for (const e of (await readRecords('ExerciseSession', { timeRangeFilter: all })).records) {
    const a = new Date(e.startTime), b = new Date(e.endTime);
    const k = ok('ActiveCaloriesBurned') ? await aggregateRecord({ recordType: 'ActiveCaloriesBurned', timeRangeFilter: between(a, b) }) : null;
    out.workouts.push({ id: 'hc-' + (e.metadata?.id ?? e.startTime), date: ymd(a), name: e.title || NAMES[e.exerciseType] || '운동', minutes: Math.round((b.getTime() - a.getTime()) / 6e4), kcal: Math.round(k?.ACTIVE_CALORIES_TOTAL?.inKilocalories ?? 0) });
  }
  return out;
}
