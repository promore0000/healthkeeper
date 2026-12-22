import React, { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as ST } from 'react-native-svg';
import { short } from '../lib/date';
import { C } from './theme';
const useW = () => { const [w, set] = useState(0); return { w, on: (e: { nativeEvent: { layout: { width: number } } }) => set(e.nativeEvent.layout.width) }; };
export function WeightChart({ pts, avg, goal, days }: { pts: { date: string; kg: number }[]; avg: { kg: number }[]; goal: number; days: string[] }) {
  const { w, on } = useW(); const H = 190, T = 14, B = 26, R = 34; const all = [...pts.map(p => p.kg), goal]; let lo = Math.floor(Math.min(...all) - 0.5), hi = Math.ceil(Math.max(...all) + 0.5);
  const x = (d: string) => 6 + days.indexOf(d) / Math.max(1, days.length - 1) * (w - R - 12); const y = (k: number) => T + (hi - k) / (hi - lo) * (H - T - B);
  const step = Math.max(1, Math.ceil((hi - lo) / 4)); const ticks: number[] = []; for (let k = lo; k <= hi; k += step) ticks.push(k);
  const last = pts[pts.length - 1];
  return <View onLayout={on} accessible accessibilityLabel={last ? `체중 그래프. 최근 ${last.kg}kg, 목표 ${goal}kg` : '체중 그래프'} style={{ height: H }}>{w > 0 && <Svg width={w} height={H}>
    {ticks.map(k => <React.Fragment key={k}><Line x1={0} x2={w - R} y1={y(k)} y2={y(k)} stroke={C.line} /><ST x={w} y={y(k) + 4} fontSize={12} fill={C.sub} textAnchor="end">{k}</ST></React.Fragment>)}
    <Line x1={0} x2={w - R} y1={y(goal)} y2={y(goal)} stroke={C.fire} strokeWidth={1.5} strokeDasharray="5 5" /><ST x={4} y={y(goal) - 6} fontSize={12} fontWeight="600" fill={C.fireText}>{`목표 ${goal}kg`}</ST>
    {pts.map(p => <Circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r={2.6} fill="#A9BDB4" />)}
    {pts.length > 1 && <Path d={pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(avg[i].kg)}`).join('')} stroke={C.green} strokeWidth={3} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
    {last && <Circle cx={x(last.date)} cy={y(avg[avg.length - 1].kg)} r={5} fill={C.green} stroke={C.white} strokeWidth={2} />}
    {[days[0], days[Math.floor(days.length / 2)], days[days.length - 1]].map((d, i) => <ST key={d} x={x(d)} y={H - 6} fontSize={12} fill={C.sub} textAnchor={i === 0 ? 'start' : i === 1 ? 'middle' : 'end'}>{short(d)}</ST>)}
  </Svg>}</View>;
}
export function KcalChart({ data, goal, tick }: { data: { key: string; v: number }[]; goal: number; tick: (k: string, i: number) => string }) {
  const { w, on } = useW(); const H = 184, B = 24, T = 28; const max = Math.max(goal * 1.15, ...data.map(d => d.v)); const y = (v: number) => T + (1 - v / max) * (H - T - B); const slot = w / data.length; const bw = Math.min(28, slot * 0.62);
  return <View onLayout={on} accessible accessibilityLabel={`섭취 열량 그래프. 목표 ${goal}kcal`} style={{ height: H }}>{w > 0 && <Svg width={w} height={H}>
    {data.map((d, i) => <React.Fragment key={d.key}>{d.v > 0 ? <Rect x={i * slot + (slot - bw) / 2} y={y(d.v)} width={bw} height={H - B - y(d.v)} rx={Math.min(6, bw / 2)} fill={d.v > goal * 1.15 ? C.fire : C.green} /> : <Rect x={i * slot + (slot - bw) / 2} y={H - B - 3} width={bw} height={3} rx={1.5} fill={C.line} />}<ST x={(i + 0.5) * slot} y={H - 5} fontSize={12} fill={C.sub} textAnchor="middle">{tick(d.key, i)}</ST></React.Fragment>)}
    <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={C.fire} strokeWidth={1.5} strokeDasharray="5 5" /><Line x1={0} x2={18} y1={8} y2={8} stroke={C.fire} strokeWidth={1.5} strokeDasharray="5 4" /><ST x={24} y={12} fontSize={12} fontWeight="600" fill={C.fireText}>{`목표 ${goal.toLocaleString()}kcal`}</ST>
  </Svg>}</View>;
}
export function Ring({ size, v, color, bg, width = 14, children }: { size: number; v: number; color: string; bg: string; width?: number; children?: React.ReactNode }) {
  const r = (size - width) / 2, c = 2 * Math.PI * r;
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}><Svg width={size} height={size} style={{ position: 'absolute' }}><Circle cx={size / 2} cy={size / 2} r={r} stroke={bg} strokeWidth={width} fill="none" /><Path d={`M${size / 2} ${width / 2}a${r} ${r} 0 1 1 -.01 0`} stroke={color} strokeWidth={width} strokeLinecap="round" fill="none" strokeDasharray={`${c * v} ${c}`} /></Svg>{children}</View>;
}
