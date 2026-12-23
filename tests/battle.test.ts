import { describe, expect, it } from 'vitest';
import { canReward, cleanCode, coopGoal, crowd, dayScore, finishOf, KINDS, outcome, rankOf, reward, solo, teamAvg, type DayValue } from '../src/lib/battle';
const D: DayValue = { logged: true, minutes: 200, steps: 40000, water: 1500, waterGoal: 2000 }; const NO: DayValue = { logged: false, minutes: 0, steps: 0, water: 0, waterGoal: 2000 };
describe('배틀 점수', () => {
  it('하루 상한을 넘은 것은 세지 않는다', () => { expect(dayScore('minutes', D)).toBe(90); expect(dayScore('steps', D)).toBe(15000); expect(dayScore('days', D)).toBe(1); expect(dayScore('water', D)).toBe(0); expect(dayScore('water', { ...D, water: 2000 })).toBe(1); expect(dayScore('minutes', { ...D, minutes: NaN })).toBe(0); });
  it('몸무게, 열량, 단식으로는 겨루지 않는다', () => expect(KINDS.map(k => k.id)).toEqual(['days', 'minutes', 'steps', 'water']));
  it('같은 점수는 같은 순위이고 결승선은 누구나 닿을 수 있다', () => { expect([5, 5, 3].map(v => rankOf([5, 5, 3], v))).toEqual([1, 1, 3]); expect(finishOf('minutes', 40)).toBe(150); expect(finishOf('minutes', 300)).toBe(300); });
});
describe('결과와 코인', () => {
  const p = (id: string, v: number, team?: number) => ({ id, v, team });
  it('개인전', () => { const a = [p('a', 5), p('b', 3)]; expect(outcome('each', 'days', a, 'a')).toBe('win'); expect(outcome('each', 'days', a, 'b')).toBe('done'); expect(outcome('each', 'days', [p('a', 3), p('b', 3)], 'a')).toBe('draw'); expect(outcome('each', 'days', [p('a', 3)], 'a')).toBe('done'); expect(outcome('each', 'days', [p('a', 0), p('b', 0)], 'a')).toBe('done'); });
  it('팀은 평균으로 겨뤄서 사람 수가 달라도 된다', () => { const t = [p('a', 6, 0), p('b', 4, 1), p('c', 4, 1)]; expect(teamAvg(t, 1)).toBe(4); expect(outcome('team', 'days', t, 'a')).toBe('win'); expect(outcome('team', 'days', t, 'b')).toBe('done'); expect(outcome('team', 'days', [p('a', 6, 0)], 'a')).toBe('done'); });
  it('같이 하기는 모두의 합으로 본다', () => { expect(coopGoal('days', 2)).toBe(10); expect(outcome('coop', 'days', [p('a', 7), p('b', 3)], 'b')).toBe('win'); expect(outcome('coop', 'days', [p('a', 3), p('b', 3)], 'b')).toBe('done'); });
  it('참가하면 받고 차이는 작다', () => { expect(reward('done', 1)).toBe(30); expect(reward('win', 1)).toBe(40); expect(reward('win', 0)).toBe(0); });
  it('일주일에 두 번까지만 보상한다', () => { const c = (k: string, at: number) => ({ key: k, at, n: 30 }); expect(canReward([c('battle:1', 9e8), c('battle:solo:x', 9e8)], 9e8)).toBe(true); expect(canReward([c('battle:1', 9e8), c('battle:2', 9e8)], 9e8)).toBe(false); expect(canReward([c('battle:1', 0), c('battle:2', 0)], 9e8)).toBe(true); });
});
describe('지난주의 나', () => {
  it('같은 요일까지의 기록과 견준다', () => { const s = solo('days', '2026-12-23', d => (d === '2026-12-22' || d < '2026-12-21' && d !== '2026-12-14' ? D : NO)); expect(s).toMatchObject({ from: '2026-12-21', me: 1, ghost: 2, lastTotal: 6, left: 4, finish: 7 }); expect(s.now).toEqual([0, 1, 0, null, null, null, null]); });
  it('기록이 없어도 된다', () => expect(solo('steps', '2026-12-21', () => NO)).toMatchObject({ me: 0, ghost: 0, lastTotal: 0, left: 6, finish: 49000 }));
});
describe('화면 도우미', () => {
  it('비슷한 자리는 한 무리로 묶고 나를 앞에 둔다', () => { const g = crowd([{ at: 0.5 }, { at: 0.45, me: true }, { at: 0 }]); expect(g.length).toBe(2); expect(g[0].who[0].me).toBe(true); });
  it('초대 코드의 빈칸과 소문자를 고친다', () => expect(cleanCode(' ab-c 234x')).toBe('ABC234'));
});
