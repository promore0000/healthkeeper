import React, { useState } from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ymd } from '../lib/date'; import { canFast } from '../lib/nutrition'; import { useStore, weightOn } from '../store'; import { useNow } from './useNow'; import { Block, Btn } from '../ui/kit'; import { C, TONE } from '../ui/theme';
import { Title, Week } from './today/Head'; import { Eat } from './today/Eat'; import { BodyField, Burn, Drink, MoodField, Night } from './today/Fields'; import { Goal } from './today/Goal'; import { EditToday } from './today/Edit'; import { arrange, FIRST, useLayout, type Part } from './today/layout';
/** 칸이 나란히 설 때 짧은 쪽 아래를 채우는 색. 물은 아래까지 물로 채운다 */
const FILL: Record<Part, string> = { goal: TONE.mood.bg, water: TONE.water.deep, burn: TONE.burn.bg, body: TONE.body.bg, mood: TONE.mood.bg, night: TONE.night.bg };
/** 흰 머리 아래로 기능마다 색 면 하나씩. 한 주 줄은 위에 붙어 있고, 넓은 화면에서는 두 칸씩 나란히 놓는다 */
export function Today() {
  const win = useWindowDimensions().width; const two = win >= 720; const page = two ? Math.min(win, 1040) : 620; const i = useSafeAreaInsets(); const focus = useIsFocused(); const now = new Date(useNow(60000)); const date = useStore(s => s.date); const day = ymd(now); const today = date === day; const [edit, setEdit] = useState(false);
  const { order, hide } = useLayout(); const fun = useStore(s => s.rewardsOn); const works = useStore(s => s.workouts.filter(w => w.date === date).length); const fast = useStore(s => !!s.fast); const fastOk = useStore(s => !!s.profile && (!!s.fast || canFast(s.profile, weightOn(s, day))));
  const can = FIRST.filter(x => (x !== 'night' || fastOk) && (x !== 'goal' || fun)); const show = arrange(order, fast).filter(x => can.includes(x) && !hide.includes(x) && (today || (x !== 'night' && x !== 'goal')));
  const draw = (x: Part, w: number) => { const p = { date, today, win: w, wide: Math.min(w, 620) }; return { goal: <Goal wide={p.wide} />, water: <Drink {...p} />, burn: <Burn {...p} />, body: <BodyField {...p} />, mood: <MoodField {...p} />, night: <Night wide={p.wide} /> }[x]; };
  // 두 줄로 나눌 때는 짧은 쪽에 다음 칸을 이어 붙여 빈 곳을 줄인다. 높이는 어림값이면 충분하다
  const cols: Part[][] = [[], []]; const tall = [0, 0];
  if (two) show.forEach(x => { const c = tall[1] < tall[0] ? 1 : 0; cols[c].push(x); tall[c] += { goal: win * 0.3 + 380, water: 312, burn: 340 + Math.min(works, 4) * 66, body: 300, mood: 330, night: fast ? 560 : 300 }[x]; });
  return <View style={{ flex: 1, paddingTop: i.top, backgroundColor: C.ground }}>{focus && <StatusBar style="dark" />}
    <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false}>
      <Title today={day} page={Math.min(win, page)} />
      <Week today={day} page={Math.min(win, page)} />
      <Eat date={date} today={today} hour={now.getHours()} win={win} page={page} />
      {two ? <View style={{ flexDirection: 'row' }}>{cols.map((c, k) => c.length > 0 && <View key={k} style={{ flex: 1 }}>{c.map(x => <React.Fragment key={x}>{draw(x, cols[1].length ? win / 2 : win)}</React.Fragment>)}<View style={{ flex: 1, marginTop: -1, backgroundColor: FILL[c[c.length - 1]] }} /></View>)}</View> : show.map(x => <React.Fragment key={x}>{draw(x, win)}</React.Fragment>)}
      <Block tone="plain" round style={{ paddingTop: 26, paddingBottom: 30, alignItems: 'center' }}><Btn title="이 화면 꾸미기" kind="soft" onPress={() => setEdit(true)} style={{ minWidth: 200, minHeight: 50 }} /></Block>
    </ScrollView><EditToday open={edit} onClose={() => setEdit(false)} parts={can} /></View>;
}
