import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C } from './theme';
const HANDLE = 'M33 58C27 44 20 30 21 20 22 9 32 4 44 4h32c12 0 22 5 23 16 1 10-6 24-12 38zM44 47h32c4-9 8-18 8-24 0-4-4-6-9-6H45c-5 0-9 2-9 6 0 6 4 15 8 24z';
const BODY = 'M60 40c27 0 45 18 45 43 0 14-6 26-15 34-2 2-5 3-8 3H38c-3 0-6-1-8-3-9-8-15-20-15-34 0-25 18-43 45-43z';
/** 먹은 만큼 아래부터 칠해지는 무쇠 케틀벨 */
export function Bell({ size, level = 0, body = C.iron, fill = C.fire }: { size: number; level?: number; body?: string; fill?: string }) {
  const id = 'b' + useId().replace(/\W/g, ''); const y = 120 - 80 * Math.min(1, Math.max(0, level));
  return <Svg width={size} height={size} viewBox="0 0 120 124"><Defs><ClipPath id={id}><Path d={BODY} /></ClipPath></Defs><Path d={HANDLE} fill={body} fillRule="evenodd" /><Path d={BODY} fill={body} />{level > 0 && <G clipPath={`url(#${id})`}><Rect x={0} y={y} width={120} height={130} fill={fill} /></G>}</Svg>;
}
/** 일기와 컨디션에 붙이는 표정 스티커. 흰 테두리까지 오려 낸 모양이다 */
export type Mood = 'great' | 'good' | 'soso' | 'tired' | 'sad' | 'angry' | 'proud';
/** 어떤 이야기의 스티커인지 색 말고도 알 수 있게 붙이는 작은 소품 */
export type Prop = 'moon' | 'patch' | 'roll' | 'drop';
const INK = '#17181A';
const GRIP = 'M36 50C27 30 33 15 60 15s33 15 24 35';
const EGG = 'M60 36c29 0 47 16 47 39 0 14-6 25-15 31-4 3-8 4-13 4H41c-5 0-9-1-13-4-9-6-15-17-15-31 0-23 18-39 47-39z';
const lum = (h: string) => { const n = parseInt(h.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11; };
const eye = (x: number, y: number, r = 6.5) => <G key={x}><Circle cx={x} cy={y} r={r} fill={INK} /><Circle cx={x + 2} cy={y - 2.4} r={r * 0.34} fill="#FFFFFF" /></G>;
const FACE: Record<Mood, React.ReactNode> = {
  great: <><Path d="M32 72q7-11 14 0M74 72q7-11 14 0" /><Path d="M44 79h32c0 12-6 19-16 19s-16-7-16-19z" fill={INK} /><Path d="M51 93c3-6 15-6 18 0-5 5-13 5-18 0z" fill="#FF6F7D" stroke="none" /></>,
  good: <>{eye(40, 72)}{eye(80, 72)}<Path d="M49 82q11 11 22 0" /></>,
  soso: <>{eye(42, 73)}{eye(82, 73)}<Path d="M52 87h17" /></>,
  tired: <><Path d="M31 70h17M72 70h17" /><Path d="M34 77q5 3 10 0M76 77q5 3 10 0" strokeWidth={3} /><Ellipse cx={60} cy={90} rx={6} ry={7} fill={INK} stroke="none" /></>,
  sad: <>{eye(40, 73)}{eye(80, 73)}<Path d="M31 63q6-1 11-6M89 63q-6-1-11-6" strokeWidth={4} /><Path d="M50 93q10-10 20 0" /><Path d="M86 82c5 6 7 9 7 12a7 7 0 0 1-14 0c0-3 2-6 7-12z" fill="#8FD8FF" strokeWidth={3.5} /></>,
  angry: <>{eye(41, 75)}{eye(79, 75)}<Path d="M30 61l17 8M90 61l-17 8" strokeWidth={6} /><Path d="M48 92l6-5 6 5 6-5 6 5" /></>,
  proud: <><Path d="M32 70q7 8 14 0M74 70q7 8 14 0" /><Path d="M46 82q14 14 28 0" /></>,
};
const PROP: Record<Prop, { d: string; fill: string; more?: React.ReactNode }> = {
  moon: { d: 'M101 9a18 18 0 1 0 14 27A15 15 0 0 1 101 9z', fill: '#FFD66B' },
  drop: { d: 'M98 8c9 11 14 17 14 24a14 14 0 0 1-28 0c0-7 5-13 14-24z', fill: '#E83E5B', more: <Path d="M92 33q1 5 5 6" stroke="#FFFFFF" strokeWidth={3} /> },
  patch: { d: 'M84 32l20-20a7.500 7.500 0 0 1 11 11L95 43a7.500 7.500 0 0 1-11-11z', fill: '#FFE1C2', more: <Path d="M96 24l7 7M103 24l-7 7" strokeWidth={3} /> },
  roll: { d: 'M83 17c0-5 7-8 15-8s15 3 15 8v23q-4-4-7.500 0t-7.500 0-7.500 0-7.500 0z', fill: '#FFFFFF', more: <Ellipse cx={98} cy={17} rx={5} ry={2.500} fill={INK} stroke="none" /> },
};
export function Keepy({ size = 40, mood, color = C.yellow, prop, ghost }: { size?: number; mood: Mood; color?: string; prop?: Prop; /** 떼어 낸 자리처럼 빈 모양만 남긴다 */ ghost?: boolean }) {
  const line = { fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }; const x = prop && PROP[prop];
  if (ghost) return <Svg width={size} height={size} viewBox="0 0 120 120"><G {...line} stroke="#E6E8EC"><Path d={GRIP} strokeWidth={26} /><Path d={EGG} strokeWidth={12} fill="#E6E8EC" />{x && <Path d={x.d} strokeWidth={12} fill="#E6E8EC" />}</G></Svg>;
  const dark = lum(color) < 90;
  return <Svg width={size} height={size} viewBox="0 0 120 120"><G {...line}>
    <G stroke="#FFFFFF"><Path d={GRIP} strokeWidth={28} /><Path d={EGG} strokeWidth={18} fill="#FFFFFF" />{x && <Path d={x.d} strokeWidth={14} fill="#FFFFFF" />}</G>
    <Path d={GRIP} stroke={INK} strokeWidth={17} /><Path d="M37 32q3-13 17-15" stroke="#FFFFFF" strokeWidth={3.500} opacity={0.55} />
    <Path d={EGG} fill={color} stroke={INK} strokeWidth={7} /><Path d="M26 64q4-11 15-16" stroke="#FFFFFF" strokeWidth={5} opacity={0.75} />
    {dark && <Ellipse cx={60} cy={79} rx={38} ry={24} fill="#FFFFFF" />}
    <G stroke={INK} strokeWidth={5.500}><Ellipse cx={29} cy={86} rx={7} ry={4.500} fill="#FF5C73" opacity={0.5} stroke="none" /><Ellipse cx={91} cy={86} rx={7} ry={4.500} fill="#FF5C73" opacity={0.5} stroke="none" />{FACE[mood]}</G>
    {x && <G stroke={INK} strokeWidth={5}><Path d={x.d} fill={x.fill} />{x.more}</G>}
  </G></Svg>;
}
