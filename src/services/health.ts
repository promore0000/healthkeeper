export interface HealthData { steps: Record<string, number>; weights: Record<string, number>; workouts: { id: string; date: string; name: string; minutes: number; kcal: number }[] }
/** 웹에는 건강 앱이 없다. 실제 구현은 health.ios.ts, health.android.ts */
export const healthName: string | null = null;
export async function readHealth(_days: number, _ask = false): Promise<HealthData | null> { return null; }
