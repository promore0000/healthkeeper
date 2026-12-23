import React, { useId } from 'react';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, Rect } from 'react-native-svg';
/** 바탕, 몸, 볼. 몸과 바탕이 섞이지 않게 짝을 정해 둔다 */
const LOOK = [['#FFE7A6', '#FFB800'], ['#FFD3BF', '#FF7A3D'], ['#CDEBD9', '#2FA777'], ['#C9E9FA', '#3BA7DE'], ['#FFD2DD', '#F4799A'], ['#DDD1FF', '#9C7DEB'], ['#E0EDF3', '#6FA8C9'], ['#D9DDF7', '#5B68C4']];
const INK = '#17181A';
const GRIP = 'M33 47C25 27 34 14 50 14s25 13 17 33', BODY = 'M50 38c29 0 45 18 45 41 0 20-14 33-45 33S5 99 5 79c0-23 16-41 45-41z';
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ (h >>> 15)) >>> 0; };
const EYES = [
  <G key="e"><Circle cx={35} cy={69} r={5.5} fill={INK} /><Circle cx={65} cy={69} r={5.5} fill={INK} /><Circle cx={36.8} cy={67} r={1.9} fill="#FFFFFF" /><Circle cx={66.8} cy={67} r={1.9} fill="#FFFFFF" /></G>,
  <Path key="e" d="M28 71q7-10 14 0M58 71q7-10 14 0" />,
  <G key="e"><Circle cx={35} cy={69} r={5.5} fill={INK} /><Circle cx={36.8} cy={67} r={1.9} fill="#FFFFFF" /><Path d="M58 70q7-8 14 0" /></G>,
  <G key="e"><Ellipse cx={35} cy={69} rx={4.5} ry={7} fill={INK} /><Ellipse cx={65} cy={69} rx={4.5} ry={7} fill={INK} /><Circle cx={36.5} cy={66} r={1.8} fill="#FFFFFF" /><Circle cx={66.5} cy={66} r={1.8} fill="#FFFFFF" /></G>,
];
const MOUTH = [<Path key="m" d="M42 80q8 8 16 0" />, <Path key="m" d="M41 78h18c0 8-4 12-9 12s-9-4-9-12z" fill={INK} strokeWidth={2} stroke={INK} />, <Path key="m" d="M42 81q4 5 8 0 4 5 8 0" />, <Ellipse key="m" cx={50} cy={82} rx={4} ry={4.5} fill={INK} />];
/** 별명으로 정해지는 동그란 키피 얼굴. 같은 별명과 번호면 늘 같은 얼굴이 나온다. color를 주면 몸 색을 그 색으로 바꾼다. 옆에 별명이 함께 있으므로 화면 읽기에서는 뺀다 */
export function Avatar({ name, tag = 0, size = 40, color }: { name: string; tag?: number; size?: number; color?: string }) {
  const id = 'av' + useId().replace(/\W/g, ''); const h = hash(`${name}#${tag}`); const [bg, body] = LOOK[h % LOOK.length];
  return <Svg width={size} height={size} viewBox="0 0 100 100" aria-hidden><Defs><ClipPath id={id}><Circle cx={50} cy={50} r={50} /></ClipPath></Defs><G clipPath={`url(#${id})`}>
    <Rect width={100} height={100} fill={bg} /><Path d={GRIP} stroke={INK} strokeWidth={13} strokeLinecap="round" fill="none" /><Path d={BODY} fill={color ?? body} /><Ellipse cx={27} cy={53} rx={9} ry={4.5} fill="#FFFFFF" opacity={0.45} transform="rotate(-32 27 53)" />
    <Ellipse cx={24} cy={80} rx={6.5} ry={4} fill="#FFFFFF" opacity={0.4} /><Ellipse cx={76} cy={80} rx={6.5} ry={4} fill="#FFFFFF" opacity={0.4} />
    <G stroke={INK} strokeWidth={4.5} strokeLinecap="round" strokeLinejoin="round" fill="none">{EYES[(h >>> 8) % 4]}{MOUTH[(h >>> 16) % 4]}</G>
  </G></Svg>;
}
