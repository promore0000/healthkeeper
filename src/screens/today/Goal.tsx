import React, { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { ymd } from '../../lib/date'; import { missionsNow, streakNow } from '../../lib/growth';
import { TALL } from '../../data/items'; import { coinsOf, useStore } from '../../store'; import { useNav } from '../../nav';
import { Block, Btn, D, T, tap } from '../../ui/kit'; import { Icon } from '../../ui/Icon'; import { C } from '../../ui/theme'; import { Coin, RoomView } from '../../ui/RoomView'; import { MissionLine } from '../Badges';
/** 오늘 화면의 한 칸: 키피의 방과 이번 주 미션. 끝낸 미션은 접어서 남은 것만 보여 준다. 보상 보기를 끈 사람에게는 그리지 않는다 */
export function Goal({ wide }: { wide: number }) { const on = useStore(s => s.rewardsOn); return on ? <Home wide={wide} /> : null; }
function Home({ wide }: { wide: number }) {
  const nav = useNav(); const st = useStore(); const today = ymd(); const all = useMemo(() => missionsNow(st, today), [st, today]); const run = useMemo(() => streakNow({ meals: st.meals }, today), [st.meals, today]); const left = all.filter(m => !m.done), done = all.length - left.length; const w = wide - 40, show = Math.min(230, w * 0.6), h = Math.min(w * TALL, 760);
  return <Block round tone="mood" style={{ paddingTop: 34, paddingBottom: 62, gap: 0 }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}><D size={25} accessibilityRole="header">키피네 집</D><View accessible accessibilityLabel={`가진 코인 ${coinsOf(st)}개`} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><Coin size={26} /><D size={23}>{coinsOf(st).toLocaleString('ko-KR')}</D></View></View>
    <Pressable accessibilityRole="button" accessibilityLabel="키피네 집에 놀러 가기" onPress={() => { tap(); nav.navigate('MyRoom'); }} style={({ pressed }) => ({ marginTop: 14, height: show, borderRadius: 28, overflow: 'hidden', transform: [{ scale: pressed ? 0.985 : 1 }] })}><View aria-hidden pointerEvents="none" style={{ position: 'absolute', bottom: 0 }}><RoomView room={st.room} w={w} h={h} calm /></View><View style={{ position: 'absolute', right: 12, bottom: 12, width: 44, height: 44, borderRadius: 22, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center' }}><Icon name="next" size={20} color={C.ink} width={2.6} /></View></Pressable>
    <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24 }}><D size={21} accessibilityRole="header">이번 주 미션</D><T v="sub" style={{ fontWeight: '600' }}>{`${all.length}개 중 ${done}개 끝`}</T></View>
    {left.length ? left.map((m, i) => <MissionLine key={m.id} m={m} dark last={i === left.length - 1} />) : <T style={{ marginTop: 8 }}>모두 끝냈어요. 다음 주에 새 미션이 와요.</T>}
    <Btn title={run.n > 1 ? `${run.n}일째 기록 중, 배지 보기` : '배지 보기'} kind="tone" style={{ marginTop: 14 }} onPress={() => nav.navigate('Badges')} />
  </Block>;
}
