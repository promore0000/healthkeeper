import { describe, expect, it } from 'vitest';
import { EXERCISES, findExercise, PARTS, searchExercises, toolsOf } from '../src/data/exercises';
import { bestBefore, doneSets, editSet, fillSet, lastSets, liftMinutes, makeItem, needsKg, oneRm, problem, record, records, recentExercises, routineItems, STARTERS, totalVolume, toWorkouts, type Draft } from '../src/lib/lift';
import type { Workout } from '../src/lib/types';
const names = (q: string, part = '전체', tool?: string) => searchExercises(q, part, tool).map(e => e.name);
const log = (date: string, name: string, sets: [number | undefined, number][]): Workout => ({ id: date + name, date, name, minutes: 10, kcal: 50, sets: sets.map(([kg, reps]) => ({ kg, reps, done: true })) });
describe('운동 목록', () => {
  it('300개가 넘고 이름이 겹치지 않는다', () => { expect(EXERCISES.length).toBeGreaterThanOrEqual(300); expect(new Set(EXERCISES.map(e => e.name)).size).toBe(EXERCISES.length); });
  it('부위와 값이 빠지지 않는다', () => { for (const e of EXERCISES) { expect(PARTS).toContain(e.part); expect(e.tool, e.name).toBeTruthy(); expect(e.met, e.name).toBeGreaterThan(1.5); expect(e.met, e.name).toBeLessThanOrEqual(12); } for (const p of PARTS.slice(1)) expect(names('', p).length, p).toBeGreaterThan(5); });
  it('같은 말로 찾는다', () => {
    expect(names('벤치')[0]).toBe('벤치프레스'); expect(names('벤치 프레스')[0]).toBe('벤치프레스'); expect(names('스쾃')[0]).toBe('스쿼트'); expect(names('바벨 스쾃')[0]).toBe('바벨 스쿼트'); expect(names('팔굽혀펴기')[0]).toBe('푸시업'); expect(names('턱걸이')[0]).toBe('풀업');
    expect(names('사레레')[0]).toBe('사이드 레터럴 레이즈'); expect(names('팔벌려')[0]).toBe('점핑잭'); expect(names('ㅂㅊㅍ')[0]).toBe('벤치프레스'); expect(names('덤벨 가슴')).toContain('덤벨 플라이'); expect(names('러닝').length).toBeGreaterThan(5); expect(names('없는운동이름')).toEqual([]);
  });
  it('부위와 도구로 거른다', () => { expect(names('', '가슴', '케이블').length).toBeGreaterThan(2); expect(searchExercises('', '가슴', '케이블').every(e => e.part === '가슴' && e.tool === '케이블')).toBe(true); expect(toolsOf('가슴')).toContain('덤벨'); });
});
describe('세트 계산', () => {
  it('추정 1회 최대 무게', () => { expect(oneRm(100, 1)).toBe(100); expect(oneRm(60, 10)).toBe(80); expect(oneRm(60, 13)).toBeNull(); expect(oneRm(undefined, 10)).toBeNull(); });
  it('지난 기록은 가장 최근 것', () => { const w = [log('2026-12-01', '스쿼트', [[undefined, 10]]), log('2026-12-10', '스쿼트', [[undefined, 15]]), log('2026-12-05', '스쿼트', [[undefined, 12]])]; expect(lastSets(w, '스쿼트')?.sets[0].reps).toBe(15); expect(lastSets(w, '런지')).toBeNull(); });
  it('최고 기록은 견줄 기록이 있을 때만', () => {
    const w = [log('2026-12-01', '벤치프레스', [[60, 8]])]; const b = bestBefore(w, '벤치프레스');
    expect(record('벤치프레스', { kg: 62.5, reps: 8, done: true }, b)?.kind).toBe('rm'); expect(record('벤치프레스', { kg: 60, reps: 8, done: true }, b)).toBeNull(); expect(record('바벨 로우', { kg: 60, reps: 8, done: true }, bestBefore(w, '바벨 로우'))).toBeNull();
    expect(record('어시스트 풀업', { kg: 40, reps: 8, done: true }, { rm: 30, reps: 0 })).toBeNull();
    const i = makeItem('a', '벤치프레스'); i.sets = [{ kg: 50, reps: 10, done: true }, { kg: 65, reps: 8, done: true }, { kg: 90, reps: 8, done: false }]; expect(records(w, [i])).toMatchObject([{ name: '벤치프레스', kind: 'rm', value: 82.3 }]);
    const p = makeItem('b', '플랭크'); p.sets = [{ reps: 60, done: true }]; expect(records([log('2026-12-01', '플랭크', [[undefined, 45]])], [p])).toMatchObject([{ kind: 'reps', value: 60, mode: 'hold' }]);
  });
  it('무게를 고치면 안 한 세트가 따라온다', () => { const s = editSet([{ kg: 50, reps: 8, done: true }, { kg: 50, reps: 8, done: false }, { kg: 50, reps: 8, done: false }, { kg: 40, reps: 8, done: false }], 1, { kg: 55 }); expect(s.map(x => x.kg)).toEqual([50, 55, 55, 40]); });
  it('빈칸은 지난번 값으로, 없으면 까닭을 말한다', () => { expect(fillSet({ done: false }, { kg: 60, reps: 8, done: true })).toMatchObject({ kg: 60, reps: 8 }); expect(problem('벤치프레스', 'set', { reps: 8, done: false })).toContain('무게'); expect(problem('푸시업', 'set', { reps: 8, done: false })).toBe(''); expect(needsKg('푸시업')).toBe(false); });
});
describe('운동 끝내기', () => {
  const draft = (): Draft => { const a = makeItem('a', '벤치프레스'), b = makeItem('b', '플랭크'), c = makeItem('c', '러닝머신 걷기', { minutes: 10 }); a.sets = [{ kg: 60, reps: 10, done: true }, { kg: 60, reps: 8, done: true }, { kg: 60, reps: 8, done: false }]; b.sets = [{ reps: 40, done: true }]; c.done = true; return { date: '2026-12-24', start: 0, last: 22 * 6e4, items: [a, b, c] }; };
  it('끝낸 것만 저장하고 시간의 합이 맞는다', () => {
    const d = draft(); expect(totalVolume(d.items)).toBe(1080); expect(doneSets(d.items)).toBe(3); expect(liftMinutes(d)).toBe(12); let n = 0; const w = toWorkouts(d, 12, 60, 1, () => `i${n++}`, '컨디션 좋음');
    expect(w.map(x => x.name)).toEqual(['벤치프레스', '플랭크', '러닝머신 걷기']); expect(w[0].sets).toHaveLength(2); expect(w[0].memo).toBe('2세트, 최고 60kg 10회, 컨디션 좋음'); expect(w[0].minutes + w[1].minutes).toBe(12); expect(w[0].kcal).toBe(40); expect(w[2].sets).toBeUndefined();
  });
  it('잊고 켜 둔 시간과 몰아 적은 시간은 세트 수로 어림한다', () => { const d = draft(); d.last = 9 * 3600e3; expect(liftMinutes(d)).toBe(8); d.last = 1000; expect(liftMinutes(d)).toBe(8); });
  it('루틴으로 저장했다가 되살린다', () => { const r = routineItems(draft().items); const back = r.map((x, i) => makeItem(String(i), x.name, x)); expect(back[0].sets).toHaveLength(3); expect(back[0].sets.every(x => !x.done && x.kg === 60)).toBe(true); expect(back[2]).toMatchObject({ mode: 'time', minutes: 10 }); });
  it('시작용 루틴은 모두 목록에 있는 운동이다', () => { for (const s of STARTERS) for (const i of s.items) expect(findExercise(i.name), i.name).toBeTruthy(); });
  it('최근 운동은 새것부터 한 번씩', () => { expect(recentExercises([log('2026-12-01', '런지', []), log('2026-12-03', '스쿼트', []), log('2026-12-02', '런지', []), log('2026-12-04', '없는 운동', [])]).map(e => e.name)).toEqual(['스쿼트', '런지']); });
});
