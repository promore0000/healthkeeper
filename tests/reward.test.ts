import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ watch: 'done', fail: 0, posts: 0, s: { coins: [] as { key: string; label: string; n: number; at: number }[], owed: '' } }));
vi.mock('react-native', () => ({ Platform: { OS: 'android' } })); vi.mock('../src/services/ads', () => ({ canAds: () => true, watchAd: async () => m.watch }));
vi.mock('../src/services/api', () => ({ call: async () => { m.posts++; if (m.fail-- > 0) throw new Error('x'); return { left: 2 }; } }));
vi.mock('../src/store', () => ({ useStore: { getState: () => ({ ...m.s, set: (p: object) => Object.assign(m.s, p), earn: (key: string, label: string, n: number) => { if (m.s.coins.some(c => c.key === key)) return false; m.s.coins.push({ key, label, n, at: Date.now() }); return true; } }) } }));
import { adForAi, adForCoin, claim } from '../src/services/reward'; import { AD_COIN, adCoinsLeft, earnedOn } from '../src/lib/growth'; import { ymd } from '../src/lib/date';
beforeEach(() => { m.watch = 'done'; m.fail = 0; m.posts = 0; m.s.coins = []; m.s.owed = ''; });
describe('광고 보고 받기', () => {
  it('코인은 하루 세 번까지, 기록 코인 한도와 따로 센다', async () => { for (let i = 0; i < 5; i++) await adForCoin(); expect(m.s.coins.map(c => c.n)).toEqual([AD_COIN, AD_COIN, AD_COIN]); expect(adCoinsLeft(m.s.coins, ymd())).toBe(0); expect(earnedOn(m.s.coins, ymd())).toBe(0); });
  it('중간에 닫으면 주지 않는다', async () => { m.watch = 'closed'; expect(await adForCoin()).toBe('closed'); expect(await adForAi()).toBe('closed'); expect(m.s.coins).toEqual([]); expect(m.posts).toBe(0); });
  it('연결이 끊겨도 본 광고의 몫은 남는다', async () => { vi.useFakeTimers({ toFake: ['setTimeout'] }); m.fail = 3; const p = adForAi(); await vi.advanceTimersByTimeAsync(5000); expect(await p).toBe('late'); vi.useRealTimers(); expect(m.s.owed).toBe(ymd()); expect(await claim(1)).toBe(true); expect(m.s.owed).toBe(''); expect(await claim(1)).toBe(false); });
  it('어제 몫은 오늘 쓰지 않는다', async () => { m.s.owed = '2020-01-01'; expect(await claim(1)).toBe(false); expect(m.posts).toBe(0); });
});
