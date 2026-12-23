import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { burn, PARTS, searchExercises, toolsOf, type Exercise } from '../../data/exercises';
import { lastSets, recentExercises, setText } from '../../lib/lift';
import { useStore } from '../../store';
import { Btn, Chip, Chips, D, Field, T, tap, useTone } from '../../ui/kit'; import { Art } from '../../ui/fx'; import { Icon } from '../../ui/Icon'; import { C } from '../../ui/theme';
import { won } from '../today/parts';
const RECENT = '최근', ANY = '모든 도구', STEP = 30;
/** 운동 찾기. 이름, 같은 말, 초성, 부위, 도구로 거른다. picked를 주면 여러 개를 고르는 목록이 된다 */
export function Picker({ kg, onPick, picked, lock, memo, onQuery }: { kg: number; onPick: (e: Exercise) => void; picked?: string[]; /** 이미 들어 있어 뺄 수 없는 것 */ lock?: string[]; memo?: (name: string) => void; onQuery?: (q: string) => void }) {
  const t = useTone(); const works = useStore(s => s.workouts); const recent = useMemo(() => recentExercises(works), [works]);
  const [q, setQ] = useState(''); const [part, setPart] = useState(recent.length > 2 ? RECENT : PARTS[0]); const [tool, setTool] = useState(ANY); const [n, setN] = useState(STEP);
  const tools = part === RECENT || part === PARTS[0] ? [] : toolsOf(part); const name = q.trim();
  const list = useMemo(() => (part === RECENT && !q.trim() ? searchExercises(q, '전체').filter(e => recent.includes(e)).sort((a, b) => recent.indexOf(a) - recent.indexOf(b)) : searchExercises(q, part === RECENT ? PARTS[0] : part, tool)), [q, part, tool, recent]);
  const go = (p: string) => { setPart(p); setTool(ANY); setN(STEP); };
  const own = memo && !!name && <Pressable accessibilityRole="button" onPress={() => { tap(); memo(name); }} style={({ pressed }) => ({ borderRadius: 24, backgroundColor: t.deep, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.75 : 1 })}><Icon name="pen" size={22} color={t.mark} width={2.2} /><View style={{ flex: 1 }}><T v="strong" numberOfLines={1}>{name}</T><T v="sub">열량 없이 메모로 남기기</T></View></Pressable>;
  return <View style={{ gap: 14 }}>
    <Field placeholder="운동 이름 찾기" value={q} maxLength={60} onChangeText={x => { setQ(x); setN(STEP); onQuery?.(x.trim()); }} returnKeyType="search" />
    <Chips>{[...(recent.length > 2 ? [RECENT] : []), PARTS[0], ...PARTS.slice(1)].map(p => <Chip key={p} label={p} on={(part === RECENT && name ? PARTS[0] : part) === p} onPress={() => go(p)} />)}</Chips>
    {tools.length > 0 && <Chips>{tools.map(x => <Chip key={x} label={x} on={tool === x} onPress={() => { setTool(x); setN(STEP); }} />)}</Chips>}
    {list.length ? <View>{list.slice(0, n).map((e, i, a) => { const on = picked?.includes(e.name); const last = e.mode === 'time' ? null : lastSets(works, e.name);
      return <Pressable key={e.id} accessibilityRole={picked ? 'checkbox' : 'button'} aria-checked={picked ? !!on : undefined} disabled={lock?.includes(e.name)} onPress={() => { tap(); onPick(e); }} style={({ pressed }) => [{ minHeight: 64, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: pressed ? 0.6 : 1 }, i < a.length - 1 && { borderBottomWidth: 1.5, borderBottomColor: t.deep }]}>
        <View style={{ flex: 1, gap: 1 }}><T v="strong" style={{ fontSize: 17 }}>{e.name}</T><T v="sub" numberOfLines={1}>{`${e.part}, ${e.tool}${last ? `, 지난번 ${setText(last.sets[0], e.mode)}` : ''}`}</T></View>
        {lock?.includes(e.name) ? <T v="sub">넣었어요</T> : picked ? <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.ink : t.deep }}><Icon name={on ? 'check' : 'plus'} size={17} color={on ? C.white : t.on} width={2.8} /></View>
          : e.mode === 'time' ? <View style={{ alignItems: 'flex-end' }}><D size={19} c={t.mark}>{`${won(burn(e.met, kg, 30))}kcal`}</D><T v="tiny">30분</T></View>
            : <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><T v="strong" c={t.mark}>{e.mode === 'hold' ? '세트와 초' : '세트'}</T><Icon name="next" size={17} color={t.mark} width={2.4} /></View>}
      </Pressable>; })}{list.length > n && <Btn title={`${list.length - n}개 더 보기`} kind="tone" onPress={() => setN(n + STEP * 2)} style={{ marginTop: 12 }} />}</View>
      : <View style={{ alignItems: 'center', gap: 8, paddingVertical: 12 }}><Art name="empty" size={140} /><T v="sub" style={{ textAlign: 'center' }}>{memo && name ? '찾는 운동이 없어요.\n아래에서 메모로 그대로 남길 수 있어요.' : '찾는 운동이 없어요.\n부위나 도구를 바꿔 보세요.'}</T></View>}
    {own}
  </View>;
}
