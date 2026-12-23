import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as ST } from 'react-native-svg';
import { short } from '../lib/date';
import { isStill, useTween } from './fx';
import { D, T as Tx, tap, useTone } from './kit';
import { C, FONT } from './theme';
const useW = () => { const [w, set] = useState(0); return { w, on: (e: { nativeEvent: { layout: { width: number } } }) => set(e.nativeEvent.layout.width) }; };
/** 막대 하나. v가 null이면 기록이 없는 칸이다. say는 화면 읽기가 읽어 줄 문장 */
export interface Point { key: string; top: string; tick: string; tick2?: string; v: number | null; say: string }
interface Field { data: Point[]; sel: number; onSel: (i: number) => void; goal?: number; /** 고르지 않은 막대 색 */ rest: string; /** 고른 막대 색 */ hot: string; height?: number }
const T = 30, B = 48;
/** 값과 목표선이 겹쳐도 읽히게 글자 둘레를 바탕색으로 한 번 두른다 */
function Tag({ x, y, text, size, bold, c, bg }: { x: number; y: number; text: string; size: number; bold?: boolean; c: string; bg: string }) {
  const p = { x, y, fontFamily: FONT, fontSize: size, fontWeight: bold ? '800' as const : '600' as const, textAnchor: 'middle' as const };
  return <><ST {...p} fill={bg} stroke={bg} strokeWidth={6} strokeLinejoin="round">{text}</ST><ST {...p} fill={c}>{text}</ST></>;
}
/** 눌러서 고르는 자리. 막대보다 넓게, 칸 전체를 누를 수 있다 */
const Hits = ({ data, sel, onSel }: Pick<Field, 'data' | 'sel' | 'onSel'>) => <View style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, flexDirection: 'row' }}>{data.map((d, i) => <Pressable key={d.key} accessibilityRole="button" aria-pressed={i === sel} accessibilityLabel={d.say} onPress={() => { tap(); onSel(i); }} style={{ flex: 1 }} />)}</View>;
function Ticks({ data, sel, slot, H }: { data: Point[]; sel: number; slot: number; H: number }) {
  const t = useTone(); const fs = slot < 42 ? 12 : 13;
  return <>{data.map((d, i) => <React.Fragment key={d.key}>{i === sel && <Rect x={(i + 0.5) * slot - Math.min(slot, 64) / 2 + 1} y={H - B + 8} width={Math.min(slot, 64) - 2} height={B - 8} rx={14} fill={t.deep} />}<ST x={(i + 0.5) * slot} y={H - (d.tick2 ? 24 : 15)} fontFamily={FONT} fontSize={fs + 1} fontWeight={i === sel ? '800' : '600'} fill={i === sel ? t.on : t.sub} textAnchor="middle">{d.tick}</ST>{!!d.tick2 && <ST x={(i + 0.5) * slot} y={H - 8} fontFamily={FONT} fontSize={11.5} fontWeight="500" fill={i === sel ? t.on : t.sub} textAnchor="middle">{d.tick2}</ST>}</React.Fragment>)}</>;
}
/** 색 면 위의 굵은 막대. 값은 막대 위에, 목표는 점선으로 */
export function BarField({ data, sel, onSel, goal, rest, hot, height = 270 }: Field) {
  const { w, on } = useW(); const t = useTone(); const k = useTween(1, 800, isStill() ? 1 : 0); const H = height; const max = Math.max((goal ?? 0) * 1.12, ...data.map(d => d.v ?? 0), 1); const slot = w / data.length; const bw = Math.min(44, slot * 0.66); const h = (v: number) => v / max * (H - T - B) * k;
  return <View onLayout={on} style={{ height: H }}>{w > 0 && <><Svg width={w} height={H} aria-hidden>
    {data.map((d, i) => { const x = (i + 0.5) * slot - bw / 2; const bh = d.v ? Math.max(bw * 0.6, h(d.v)) : 0; return d.v ? <Rect key={d.key} x={x} y={H - B - bh} width={bw} height={bh} rx={Math.min(bw * 0.36, bh / 2)} fill={i === sel ? hot : rest} /> : <Rect key={d.key} x={x} y={H - B - 6} width={bw} height={6} rx={3} fill={t.deep} />; })}
    {!!goal && <Line x1={0} x2={w} y1={H - B - goal / max * (H - T - B)} y2={H - B - goal / max * (H - T - B)} stroke={t.on} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />}
    {!!goal && (data[sel]?.v ?? 0) > goal * 1.02 && <Line x1={(sel + 0.5) * slot - bw / 2 + 5} x2={(sel + 0.5) * slot + bw / 2 - 5} y1={H - B - goal / max * (H - T - B)} y2={H - B - goal / max * (H - T - B)} stroke={t.bg} strokeWidth={2.5} strokeDasharray="2 7" strokeLinecap="round" />}
    {data.map((d, i) => d.v ? <Tag key={d.key} x={(i + 0.5) * slot} y={H - B - Math.max(bw * 0.6, h(d.v)) - 9} text={d.top} size={slot < 42 ? 12 : i === sel ? 16 : 13} bold={i === sel} c={t.on} bg={t.bg} /> : null)}
    <Ticks data={data} sel={sel} slot={slot} H={H} />
  </Svg><Hits data={data} sel={sel} onSel={onSel} /></>}</View>;
}
/** 색 면 위의 굵은 선. 목표가 멀면 선이 납작해지지 않게 화면 밖으로 두고 far를 알려준다 */
export const goalFar = (vs: number[], goal: number) => { const lo = Math.min(...vs), hi = Math.max(...vs); const off = goal < lo ? lo - goal : goal > hi ? goal - hi : 0; return off > Math.max(1.5, (hi - lo) * 1.2); };
export function LineField({ data, sel, onSel, goal, rest, hot, height = 270 }: Field) {
  const { w, on } = useW(); const t = useTone(); const k = useTween(1, 800, isStill() ? 1 : 0); const H = height; const vs = data.flatMap(d => (d.v === null ? [] : [d.v])); const far = goal !== undefined && goalFar(vs, goal); const all = goal !== undefined && !far ? [...vs, goal] : vs;
  const mid = (Math.min(...all) + Math.max(...all)) / 2, half = Math.max(0.6, (Math.max(...all) - Math.min(...all)) / 2) * 1.15; const slot = w / data.length; const x = (i: number) => (i + 0.5) * slot; const y = (v: number) => T + 14 + (1 - ((v - mid) / half * k + 1) / 2) * (H - T - B - 34);
  const pts = data.flatMap((d, i) => (d.v === null ? [] : [{ i, x: x(i), y: y(d.v), d }]));
  // 양옆보다 낮은 점은 값을 아래에 적어야 선과 겹치지 않는다
  const dip = (n: number) => { const a = pts[n - 1], b = pts[n + 1], y = pts[n].y; return (!!a || !!b) && (!a || a.y < y - 4) && (!b || b.y < y - 4); };
  return <View onLayout={on} style={{ height: H }}>{w > 0 && pts.length > 0 && <><Svg width={w} height={H} aria-hidden>
    {goal !== undefined && !far && <Line x1={0} x2={w} y1={y(goal)} y2={y(goal)} stroke={t.on} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" />}
    {pts.some(p => p.i === sel) && <Line x1={x(sel)} x2={x(sel)} y1={pts.find(p => p.i === sel)!.y} y2={H - B + 8} stroke={t.deep} strokeWidth={Math.min(44, slot * 0.66)} strokeLinecap="round" />}
    <Path d={pts.map((p, n) => `${n ? 'L' : 'M'}${p.x} ${p.y}`).join('')} stroke={rest} strokeWidth={9} fill="none" strokeLinejoin="round" strokeLinecap="round" />
    {pts.map(p => <Circle key={p.d.key} cx={p.x} cy={p.y} r={p.i === sel ? 12 : 8} fill={p.i === sel ? hot : t.bg} stroke={rest} strokeWidth={5} />)}
    {pts.map((p, n) => <Tag key={p.d.key} x={p.x} y={dip(n) ? p.y + 32 : p.y - 21} text={p.d.top} size={slot < 42 ? 12 : p.i === sel ? 17 : 13} bold={p.i === sel} c={t.on} bg={p.i === sel && dip(n) ? t.deep : t.bg} />)}
    <Ticks data={data} sel={sel} slot={slot} H={H} />
  </Svg><Hits data={data} sel={sel} onSel={onSel} /></>}</View>;
}
/** 긴 기간의 몸무게 흐름. 선은 7일 평균, 점은 실제 기록 */
export function WeightChart({ pts, avg, goal, days }: { pts: { date: string; kg: number }[]; avg: { kg: number }[]; goal: number; days: string[] }) {
  const { w, on } = useW(); const H = 210, T = 18, B = 28, R = 34; const all = [...pts.map(p => p.kg), goal]; const lo = Math.floor(Math.min(...all) - 0.5), hi = Math.ceil(Math.max(...all) + 0.5);
  const x = (d: string) => 8 + days.indexOf(d) / Math.max(1, days.length - 1) * (w - R - 22); const y = (k: number) => T + (hi - k) / (hi - lo) * (H - T - B);
  const step = Math.max(1, Math.ceil((hi - lo) / 4)); const ticks: number[] = []; for (let k = lo; k <= hi; k += step) ticks.push(k);
  const last = pts[pts.length - 1];
  return <View onLayout={on} accessible accessibilityRole="image" accessibilityLabel={last ? `몸무게 흐름 그래프. 처음 ${pts[0].kg}kg, 최근 ${last.kg}kg, 목표 ${goal}kg` : '몸무게 흐름 그래프'} style={{ height: H }}>{w > 0 && <Svg width={w} height={H}>
    {ticks.map(k => <React.Fragment key={k}><Line x1={0} x2={w - R} y1={y(k)} y2={y(k)} stroke={C.line} /><ST x={w} y={y(k) + 4} fontFamily={FONT} fontSize={12} fill={C.sub} textAnchor="end">{k}</ST></React.Fragment>)}
    <Line x1={0} x2={w - R} y1={y(goal)} y2={y(goal)} stroke={C.ink} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" /><ST x={4} y={y(goal) - 8} fontFamily={FONT} fontSize={13} fontWeight="700" fill={C.ink}>{`목표 ${goal}kg`}</ST>
    {pts.length > 1 && <Path d={pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date)} ${y(avg[i].kg)}`).join('')} stroke="#F2799A" strokeWidth={7} fill="none" strokeLinejoin="round" strokeLinecap="round" />}
    {pts.map(p => <Circle key={p.date} cx={x(p.date)} cy={y(p.kg)} r={3} fill={C.ink} />)}
    {last && <Circle cx={x(last.date)} cy={y(avg[avg.length - 1].kg)} r={8} fill={C.white} stroke={C.ink} strokeWidth={4} />}
    {[days[0], days[Math.floor(days.length / 2)], days[days.length - 1]].map((d, i) => <ST key={d} x={x(d)} y={H - 6} fontFamily={FONT} fontSize={12} fill={C.sub} textAnchor={i === 0 ? 'start' : i === 1 ? 'middle' : 'end'}>{short(d)}</ST>)}
  </Svg>}</View>;
}
/** 점수 그림. 칸 너비는 배점, 채워진 높이는 얻은 비율이라 칠해진 넓이가 곧 점수다 */
export function ScoreBlocks({ parts, height = 190 }: { parts: { name: string; score: number; max: number; color: string }[]; height?: number }) {
  const t = useTone(); const k = useTween(1, 900, isStill() ? 1 : 0);
  return <View accessible accessibilityRole="image" accessibilityLabel={`점수 구성. ${parts.map(p => `${p.name} ${p.max}점 중 ${p.score}점`).join(', ')}`} style={{ flexDirection: 'row', gap: 5 }}>{parts.map(p => { const f = p.score / p.max; const low = f * height < 34; return <View key={p.name} style={{ flex: p.max, gap: 8, alignItems: 'center' }}>
    <View style={{ height, alignSelf: 'stretch', borderRadius: 14, backgroundColor: t.deep, overflow: 'hidden', justifyContent: 'flex-end' }}><View style={{ height: `${f * k * 100}%`, borderRadius: 14, backgroundColor: p.color }} /><D size={p.max < 15 ? 18 : 24} c={low ? t.on : C.ink} style={{ position: 'absolute', left: 0, right: 0, textAlign: 'center', bottom: low ? f * height + 6 : 8 }}>{p.score}</D></View>
    <Tx v="tiny" c={t.on} style={{ fontWeight: '600' }} numberOfLines={1}>{p.name}</Tx></View>; })}</View>;
}
