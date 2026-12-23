import { beforeEach, describe, expect, it, vi } from 'vitest';
const data = { steps: {}, weights: { '2026-12-20': 61, '2026-12-21': 60.5 }, workouts: [{ id: 'hc-1', date: '2026-12-20', name: '걷기', minutes: 30, kcal: 100 }] };
vi.mock('../src/services/health', () => ({ healthName: '헬스 커넥트', readHealth: async () => data }));
vi.mock('@react-native-async-storage/async-storage', () => ({ default: { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} } }));
vi.mock('expo-crypto', () => ({ randomUUID: () => crypto.randomUUID() }));
const { useStore } = await import('../src/store'); const { syncHealth } = await import('../src/services/healthSync');
describe('건강 앱 기록', () => {
  beforeEach(() => useStore.getState().reset());
  it('지운 운동과 몸무게는 다시 가져오지 않는다', async () => {
    await syncHealth(); const s = useStore.getState(); expect(s.workouts).toHaveLength(1); s.dropWorkout('hc-1'); s.setWeight('2026-12-20', null); await syncHealth();
    expect(useStore.getState().workouts).toHaveLength(0); expect(useStore.getState().weights).toEqual({ '2026-12-21': 60.5 });
    useStore.getState().setWeight('2026-12-20', 62); await syncHealth(); expect(useStore.getState().weights['2026-12-20']).toBe(62);
  });
});
