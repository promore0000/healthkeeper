import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
import { C } from './theme';
/** 헬스키퍼의 캐릭터 "키피": 먹은 만큼 몸이 차오르는 케틀벨 */
export type Mood = 'great' | 'good' | 'soso' | 'tired' | 'sad' | 'angry' | 'sleep' | 'proud';
const BODY = 'M60 44c-27 0-44 18-44 41 0 15 7 27 16 34 2 2 5 3 8 3h40c3 0 6-1 8-3 9-7 16-19 16-34 0-23-17-41-44-41z';
const eye = (m: Mood) => m === 'sleep' || m === 'proud' ? null : [42, 78];
export function Keepy({ size = 96, mood = 'good', body = C.green, liquid, level, face = C.white }: { size?: number; mood?: Mood; body?: string; liquid?: string; level?: number; face?: string }) {
  const id = 'k' + useId().replace(/\W/g, ''); const y = 122 - 78 * Math.min(1, Math.max(0, level ?? 0)); const E = eye(mood);
  const mouth: Record<Mood, string> = { great: 'M51 90q9 13 18 0z', good: 'M52 91q8 7 16 0', soso: 'M53 93h14', tired: 'M53 95q3.5-4 7 0t7 0', sad: 'M52 97q8-8 16 0', angry: 'M53 96q7-5 14 0', sleep: 'M57 94a3 3 0 1 0 6 0 3 3 0 1 0-6 0', proud: 'M52 91q8 8 16 0' };
  return (
    <Svg width={size} height={size * 1.05} viewBox="0 0 120 126">
      <Defs><ClipPath id={id}><Path d={BODY} /></ClipPath></Defs>
      <Path d="M36 60L31 30Q29 9 48 9h24q19 0 17 21l-5 30" stroke={body} strokeWidth={13} fill="none" strokeLinecap="round" />
      <Path d={BODY} fill={body} />
      {liquid && level !== undefined && level > 0 && <G clipPath={`url(#${id})`}><Rect x={0} y={y + 4} width={120} height={130} fill={liquid} /><Path d={`M0 ${y + 5}q15-9 30 0t30 0 30 0 30 0v9H0z`} fill={liquid} /></G>}
      <Path d="M27 74q4-13 15-18" stroke={C.white} strokeOpacity={0.45} strokeWidth={5} strokeLinecap="round" fill="none" />
      {E ? E.map(x => <Circle key={x} cx={x} cy={80} r={4.6} fill={face} />) : [42, 78].map(x => <Path key={x} d={mood === 'proud' ? `M${x - 6} 82q6-8 12 0` : `M${x - 6} 79q6 7 12 0`} stroke={face} strokeWidth={3.6} fill="none" strokeLinecap="round" />)}
      {mood === 'angry' && <Path d="M35 70l11 5M85 70l-11 5" stroke={face} strokeWidth={3.6} strokeLinecap="round" />}
      {mood === 'tired' && <Path d="M36 72h12M72 72h12" stroke={face} strokeWidth={3.2} strokeLinecap="round" />}
      {(mood === 'great' || mood === 'proud') && [31, 89].map(x => <Ellipse key={x} cx={x} cy={90} rx={6} ry={3.8} fill={face} opacity={0.35} />)}
      <Path d={mouth[mood]} stroke={face} strokeWidth={3.6} fill={mood === 'great' || mood === 'sleep' ? face : 'none'} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}
