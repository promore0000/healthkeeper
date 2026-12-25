import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SAMPLE } from '../lib/sync'; import { endDemo } from '../services/demo'; import { ymd } from '../lib/date'; import { canFast } from '../lib/nutrition'; import { useStore, weightOn } from '../store'; import { useNow } from './useNow'; import { anyDone } from '../lib/lift'; import { useLift } from '../lib/liftStore'; import { useNav } from '../nav'; import { Block, Btn, T, tap, Chip, Chips, toast } from '../ui/kit'; import { Art } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { C, TONE } from '../ui/theme';
import { Title, Week } from './today/Head'; import { Eat } from './today/Eat'; import { BodyField, Burn, Drink, MoodField, Night } from './today/Fields'; import { Goal } from './today/Goal'; import { EditToday } from './today/Edit'; import { VoiceDoor, VoicePop } from './Voice'; import { arrange, FIRST, useLayout, type Part, PARTS } from './today/layout';
/** 칸이 나란히 설 때 짧은 쪽 아래를 채우는 색. 물은 아래까지 물로 채운다 */
const FILL: Record<Part, string> = { goal: TONE.mood.bg, water: TONE.water.deep, burn: TONE.burn.bg, body: TONE.body.bg, mood: TONE.mood.bg, night: TONE.night.bg };
/** 하던 근력 운동이 있으면 어디까지 했는지 알려 주고 바로 돌아가게 한다. 어느 날짜를 보고 있든 맨 위에 둔다 */
function Going({ page }: { page: number }) {
  const nav = useNav(); const d = useLift(s => s.draft); if (!d || !anyDone(d.items)) return null; const B = TONE.burn; const sets = d.items.flatMap(x => (x.mode === 'set' ? x.sets : [])).filter(x => x.done).length; const what = d.items.length > 1 ? `${d.items[0].name} 외 ${d.items.length - 1}개` : d.items[0].name;
  return <Pressable accessibilityRole="button" accessibilityLabel={`하던 운동 이어서 하기, ${what}`} onPress={() => { tap(); nav.navigate('Lift', { date: d.date }); }} style={({ pressed }) => ({ backgroundColor: pressed ? B.deep : B.bg })}><View style={{ width: '100%', maxWidth: page, alignSelf: 'center', minHeight: 72, paddingLeft: 12, paddingRight: 20, flexDirection: 'row', alignItems: 'center', gap: 10 }}><Art name="lift" size={58} /><View style={{ flex: 1 }}><T v="strong" c={C.white} numberOfLines={1}>{what}</T><T v="sub" c={B.sub}>{sets ? `${sets}세트까지 했어요` : '하던 운동이 있어요'}</T></View><T v="strong" c={B.mark}>이어서 하기</T><Icon name="next" size={17} color={B.mark} width={2.6} /></View></Pressable>;
}
/** 흰 머리 아래로 기능마다 색 면 하나씩. 한 주 줄은 위에 붙어 있고, 넓은 화면에서는 두 칸씩 나란히 놓는다 */
export function Today() {
  const screen = useWindowDimensions().width; /* 웹은 가운데 620 폭 안에 그린다 */ const win = Platform.OS === 'web' ? Math.min(screen, 620) : screen; const two = win >= 720; const page = two ? Math.min(win, 1040) : 620; const i = useSafeAreaInsets(); const focus = useIsFocused(); const now = new Date(useNow(60000)); const date = useStore(s => s.date); const day = ymd(now); const today = date === day; const [edit, setEdit] = useState(false);
  const sample = useStore(s => s.syncMark === SAMPLE); const { order, hide, save } = useLayout(); const fun = useStore(s => s.rewardsOn); const works = useStore(s => s.workouts.filter(w => w.date === date).length); const fast = useStore(s => !!s.fast); const fastOk = useStore(s => !!s.profile && (!!s.fast || canFast(s.profile, weightOn(s, day))));
  const can = FIRST.filter(x => (x !== 'night' || fastOk) && (x !== 'goal' || fun)); const show = arrange(order, fast).filter(x => can.includes(x) && (!hide.includes(x) || (x === 'night' && fast) || (x === 'burn' && works > 0)) && (today || (x !== 'night' && x !== 'goal')));
  const more = today ? can.filter(x => hide.includes(x) && !show.includes(x)) : [];
  const draw = (x: Part, w: number) => { const p = { date, today, win: w, wide: Math.min(w, 620) }; return { goal: <Goal wide={p.wide} />, water: <Drink {...p} />, burn: <Burn {...p} />, body: <BodyField {...p} />, mood: <MoodField {...p} />, night: <Night wide={p.wide} /> }[x]; };
  // 두 줄로 나눌 때는 짧은 쪽에 다음 칸을 이어 붙여 빈 곳을 줄인다. 높이는 어림값이면 충분하다
  const cols: Part[][] = [[], []]; const tall = [0, 0];
  if (two) show.forEach(x => { const c = tall[1] < tall[0] ? 1 : 0; cols[c].push(x); tall[c] += { goal: win * 0.3 + 380, water: 312, burn: 340 + Math.min(works, 4) * 66, body: 300, mood: 330, night: fast ? 560 : 300 }[x]; });
  return <View style={{ flex: 1, paddingTop: i.top, backgroundColor: C.ground }}>{focus && <StatusBar style="dark" />}
    <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false}>
      <Title today={day} page={Math.min(win, page)} />
      <Week today={day} page={Math.min(win, page)} />
      <Going page={page} />
      {sample && <Pressable accessibilityRole="button" accessibilityLabel="샘플 기록 그만 보기" onPress={() => { tap(); endDemo(); }} style={({ pressed }) => ({ backgroundColor: C.ink, opacity: pressed ? 0.85 : 1 })}><View style={{ width: '100%', maxWidth: page, alignSelf: 'center', minHeight: 56, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><T v="sub" c={C.white} style={{ flex: 1 }}>샘플 기록을 보고 있어요</T><T v="strong" c={C.yellow}>그만 보기</T></View></Pressable>}
      <Eat date={date} today={today} hour={now.getHours()} win={win} page={page} />
      {two ? <View style={{ flexDirection: 'row' }}>{cols.map((c, k) => c.length > 0 && <View key={k} style={{ flex: 1 }}>{c.map(x => <React.Fragment key={x}>{draw(x, cols[1].length ? win / 2 : win)}</React.Fragment>)}<View style={{ flex: 1, marginTop: -1, backgroundColor: FILL[c[c.length - 1]] }} /></View>)}</View> : show.map(x => <React.Fragment key={x}>{draw(x, win)}</React.Fragment>)}
      <Block tone="plain" round style={{ paddingTop: 26, paddingBottom: 30, alignItems: 'center' }}>{more.length > 0 && <View style={{ alignSelf: 'stretch', gap: 12, marginBottom: 8 }}><T v="strong">더 기록하고 싶다면</T><Chips wrap>{more.map(x => <Chip key={x} icon="plus" label={PARTS[x]} onPress={() => { save(order, hide.filter(y => y !== x)); toast(`${PARTS[x]}${/[가-힣]$/.test(PARTS[x]) && (PARTS[x].charCodeAt(PARTS[x].length - 1) - 44032) % 28 ? '을' : '를'} 오늘 화면에 더했어요`); }} />)}</Chips></View>}<VoiceDoor /><Btn title="이 화면 꾸미기" kind="soft" onPress={() => setEdit(true)} style={{ minWidth: 200, minHeight: 50 }} /></Block>
    </ScrollView><EditToday open={edit} onClose={() => setEdit(false)} parts={can} /><VoicePop /></View>;
}
