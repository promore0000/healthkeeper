import { describe, expect, it } from 'vitest';
import { linking, routeFor } from '../src/widget/links';
const noon = new Date(2026, 11, 24, 12, 30);
describe('위젯에서 화면 열기', () => {
  it('여는 순간의 날짜와 끼니로 연다', () => { expect(routeFor('photo', noon)).toEqual({ name: 'Ai', params: { kind: 'meal', slot: 'lunch', date: '2026-12-24' } }); expect(routeFor('/food?x=1', new Date(2026, 11, 25, 19))).toEqual({ name: 'AddFood', params: { slot: 'dinner', date: '2026-12-25' } }); });
  it('모르는 주소는 오늘 화면, 초대 번호는 글자와 숫자만', () => { expect(routeFor('nope')).toBeNull(); expect(linking.getStateFromPath('nope').routes).toEqual([{ name: 'Tabs' }]); expect(routeFor('join/ab12cd')).toEqual({ name: 'JoinRoom', params: { code: 'AB12CD' } }); expect(routeFor('join/%3Cscript')).toEqual({ name: 'JoinRoom', params: {} }); });
});
describe('위젯 파일', () => { it('Android에서 빈 파일이 먼저 잡히지 않는다', async () => { const fs: string = 'node:fs'; const { existsSync } = await import(fs); expect(existsSync('src/widget/index.android.tsx')).toBe(true); expect(existsSync('src/widget/index.tsx')).toBe(true); expect(existsSync('src/widget/index.ts')).toBe(false); }); });
