import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { C } from './theme';
const HANDLE = 'M33 58C27 44 20 30 21 20 22 9 32 4 44 4h32c12 0 22 5 23 16 1 10-6 24-12 38zM44 47h32c4-9 8-18 8-24 0-4-4-6-9-6H45c-5 0-9 2-9 6 0 6 4 15 8 24z';
const BODY = 'M60 40c27 0 45 18 45 43 0 14-6 26-15 34-2 2-5 3-8 3H38c-3 0-6-1-8-3-9-8-15-20-15-34 0-25 18-43 45-43z';
/** 먹은 만큼 아래부터 칠해지는 무쇠 케틀벨 */
export function Bell({ size, level = 0, body = C.iron, fill = C.fire }: { size: number; level?: number; body?: string; fill?: string }) {
  const id = 'b' + useId().replace(/\W/g, ''); const y = 120 - 80 * Math.min(1, Math.max(0, level));
  return <Svg width={size} height={size} viewBox="0 0 120 124"><Defs><ClipPath id={id}><Path d={BODY} /></ClipPath></Defs><Path d={HANDLE} fill={body} fillRule="evenodd" /><Path d={BODY} fill={body} />{level > 0 && <G clipPath={`url(#${id})`}><Rect x={0} y={y} width={120} height={130} fill={fill} /></G>}</Svg>;
}
/** 일기와 컨디션에 붙이는 표정 스티커 */
export type Mood = 'great' | 'good' | 'soso' | 'tired' | 'sad' | 'angry' | 'proud';
export function Keepy({ size = 40, mood, color = C.iron }: { size?: number; mood: Mood; color?: string }) {
  const mouth: Record<Mood, string> = { great: 'M47 91h26q-3 14-13 14T47 91z', good: 'M50 95q10 8 20 0', soso: 'M51 97h18', tired: 'M51 99h18', sad: 'M50 102q10-9 20 0', angry: 'M50 101q10-7 20 0', proud: 'M48 93q12 12 24 0' };
  const line = { stroke: C.white, strokeWidth: 5.5, fill: 'none', strokeLinecap: 'round' as const };
  return <Svg width={size} height={size} viewBox="0 0 120 124"><Path d={HANDLE} fill={color} fillRule="evenodd" /><Path d={BODY} fill={color} />
    {mood === 'proud' ? <Path d="M36 78q6-8 12 0M72 78q6-8 12 0" {...line} /> : mood === 'tired' ? <Path d="M35 78h14M71 78h14" {...line} /> : <><Circle cx={42} cy={77} r={6} fill={C.white} /><Circle cx={78} cy={77} r={6} fill={C.white} /></>}
    {mood === 'angry' && <Path d="M33 65l14 6M87 65l-14 6" {...line} />}<Path d={mouth[mood]} {...line} fill={mood === 'great' ? C.white : 'none'} strokeLinejoin="round" /></Svg>;
}
