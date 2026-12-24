import { describe, expect, it, vi } from 'vitest';
vi.mock('react-native', () => ({ Platform: { OS: 'web' } })); vi.mock('../src/store', () => ({ useStore: { getState: () => ({}) } })); vi.mock('../src/services/api', () => ({ call: vi.fn() })); vi.mock('../src/services/community', () => ({ online: () => true }));
import { popFor, unread, type VoiceItem, type VoiceNews } from '../src/services/voice';
const T = Date.parse('2026-12-24T00:00:00Z'), at = (h: number) => new Date(T + h * 36e5).toISOString(); const item = (h: number | null): VoiceItem => ({ id: 'a', kind: 'bad', body: 'x', state: 'seen', reply: h === null ? null : '네', replied: h === null ? null : at(h), created: at(-9) }); const news = (h: number): VoiceNews => ({ id: 'n', title: 't', body: '', people: 1, created: at(h) });
const base = { days: 5, mine: [], news: [], seen: 0, pop: 0, hello: false, off: false };
describe('의견 창', () => {
  it('이틀 기록한 뒤에 한 번만 인사한다', () => { expect(popFor({ ...base, days: 1 })).toBeNull(); expect(popFor(base)?.type).toBe('hello'); expect(popFor({ ...base, hello: true, pop: T })).toBeNull(); expect(popFor({ ...base, seen: T })).toBeNull(); });
  it('새 답장과 바뀐 점만 알린다', () => { const o = { ...base, hello: true, pop: T }; expect(popFor({ ...o, mine: [item(1)], news: [news(1)] })?.type).toBe('reply'); expect(popFor({ ...o, news: [news(1)] })?.type).toBe('news'); expect(popFor({ ...o, news: [news(-1)], mine: [item(-1), item(null)] })).toBeNull(); });
  it('그만 보기를 누르면 답장만 알린다', () => { const o = { ...base, hello: true, pop: T, off: true }; expect(popFor({ ...o, news: [news(1)] })).toBeNull(); expect(popFor({ ...base, off: true })).toBeNull(); expect(popFor({ ...o, mine: [item(1)] })?.type).toBe('reply'); });
  it('읽지 않은 답장을 센다', () => { expect(unread([item(1), item(-1), item(null)], T)).toBe(1); expect(unread(null, 0)).toBe(0); });
});
