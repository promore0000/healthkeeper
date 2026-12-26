import React, { useMemo } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { addDays, short, ymd } from '../lib/date'; import { FULL_DAYS, LOOK, reading, WEIGHS, WIDE, type Reading } from '../lib/adapt'; import { slotAt } from '../lib/fit'; import { bmr } from '../lib/nutrition';
import { daysBack, goalOn, hasPlus, rateFor, useStore, weightOn } from '../store'; import { useNav } from '../nav';
import { Bar, Block, Btn, confirm, Count, D, DeepCard, IconBtn, Row, Screen, Section, T, tap, toast, useTone } from '../ui/kit'; import { Art } from '../ui/fx'; import { Icon } from '../ui/Icon'; import { PlusLock } from '../ui/PlusLock'; import { C, TONE } from '../ui/theme';
const n0 = (n: number) => Math.round(n).toLocaleString('ko-KR'); const n1 = (n: number) => (Math.round(Math.abs(n) * 10) / 10).toLocaleString('ko-KR');
/** 어제까지의 기록으로 읽은 내 소모량 */
export function useReading(): Reading { const st = useStore(); const today = ymd(); return useMemo(() => { const kg = weightOn(st, today); return reading(st.profile!, kg, daysBack(st, addDays(today, -1), LOOK), st.tunes, today); }, [today, st.profile, st.meals, st.weights, st.tunes]); }
/** 오늘 화면의 한 줄. 바꿀 만한 새 목표가 나왔을 때만 보인다 */
export function TuneNote() {
  const nav = useNav(); const plus = useStore(hasPlus); const r = useReading(); if (!plus || r.state !== 'ready' || !r.change || r.wait) return null;
  return <Pressable accessibilityRole="button" onPress={() => { tap(); nav.navigate('Tune'); }} style={({ pressed }) => ({ marginTop: 14, minHeight: 56, borderRadius: 28, paddingLeft: 20, paddingRight: 16, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.white, opacity: pressed ? 0.8 : 1 })}><T v="strong" c={C.ink} style={{ flex: 1 }}>내 기록에 맞는 새 목표가 나왔어요</T><Icon name="next" size={18} color={C.ink} width={2.6} /></Pressable>;
}
const Side = ({ name, v, top, big }: { name: string; v: number; top: number; big?: boolean }) => { const t = useTone(); return <View accessible accessibilityLabel={`${name} ${n0(v)}kcal`} style={{ gap: 5 }}><View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}><T v="strong">{name}</T><D size={big ? 28 : 21}>{n0(v)}<D size={15}>kcal</D></D></View><Bar v={v / top} color={big ? C.ink : C.white} bg={t.deep} h={24} /></View>; };
const Need = ({ name, v, max, unit }: { name: string; v: number; max: number; unit: string }) => { const t = useTone(); return <View style={{ gap: 6 }}><View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><T v="strong">{name}</T><T v="strong">{`${Math.min(v, max)} / ${max}${unit}`}</T></View><Bar v={v / max} color={C.ink} bg={t.deep} h={14} /></View>; };
export function Tune() {
  const st = useStore(); const nav = useNav(); const i = useSafeAreaInsets(); const slim = useWindowDimensions().width < 360; const today = ymd(); const r = useReading(); const plus = hasPlus(st); const kg = weightOn(st, today); const goal = goalOn(st, today).kcal; const cur = rateFor(st, today); const show = plus && r.state === 'ready';
  const save = (rate: number) => st.set({ tunes: [...st.tunes.filter(t => t.at !== today), { at: today, rate, activity: st.profile!.activity }] });
  const apply = () => { if (r.state !== 'ready') return; save(r.rate); toast(`하루 목표를 ${n0(r.next)}kcal로 바꿨어요`); };
  const back = async () => { if (await confirm({ title: '공식 계산으로 돌아갈까요?', body: '오늘부터 키, 나이, 몸무게, 활동량으로 계산한 목표를 써요. 나중에 다시 바꿀 수 있어요.', ok: '돌아가기' })) { save(1); toast('공식 계산으로 돌아왔어요'); } };
  const burn = r.state === 'ready' ? (r.wait ? Math.round(r.formula * cur / 10) * 10 : r.burn) : 0; const diff = r.state === 'ready' ? burn - r.formula : 0;
  const title = r.state === 'off' ? '지금은 기본 목표가\n가장 알맞아요' : r.state === 'more' ? '조금만 더 적으면\n내 몸에 맞춰져요' : r.state === 'check' ? '빠진 기록이\n있는 것 같아요' : show ? '내 몸이 하루에\n쓰는 열량' : '내 기록으로\n계산할 준비가 됐어요';
  return <Screen hero={<Block tone="body" style={{ paddingTop: i.top + 6, paddingBottom: 34, gap: 16 }}>
    <View style={{ marginLeft: -11 }}><IconBtn name="back" label="뒤로" onPress={() => nav.goBack()} /></View>
    <View style={{ flexDirection: 'row', alignItems: 'center' }}><View style={{ flex: 1 }}><D size={slim ? 25 : 29} accessibilityRole="header">{title}</D>{show && <Count to={burn} unit="kcal" size={slim ? 44 : 56} />}</View><Art name={r.state === 'ready' ? 'lift' : r.state === 'off' ? 'hug' : 'plan'} size={slim ? 96 : 132} bob style={{ marginRight: -8 }} /></View>
    {r.state === 'off' && <T>{r.why}</T>}
    {r.state === 'more' && <><T>{`최근 ${LOOK}일의 식사와 몸무게로 하루에 실제로 쓰는 열량을 어림해요. 공식보다 더 쓰는지 덜 쓰는지 알 수 있어요.`}</T><Need name="하루 식사를 거의 다 적은 날" v={r.days} max={FULL_DAYS} unit="일" /><Need name="몸무게를 잰 날" v={r.weighs} max={WEIGHS} unit="일" />{r.weighs >= WEIGHS && r.wide < WIDE && <T v="sub">{`처음 잰 날과 마지막에 잰 날이 ${WIDE}일 넘게 떨어져야 흐름이 보여요.`}</T>}<View style={{ flexDirection: 'row', gap: 10 }}><Btn title="식사 적기" onPress={() => nav.navigate('Meal', { slot: slotAt(new Date().getHours()), date: today })} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn title="몸무게 적기" kind="tone" onPress={() => nav.navigate('Weight', { date: today })} style={{ flex: 1, paddingHorizontal: 8 }} /></View></>}
    {r.state === 'check' && <T>{`적은 양이 하루 평균 ${n0(r.avg)}kcal인데, 몸무게 흐름과 맞지 않아요. 간식이나 음료처럼 빠뜨린 것이 있으면 목표가 너무 낮게 나올 수 있어서 계산하지 않았어요. 며칠 더 빠짐없이 적으면 다시 계산해요.`}</T>}
    {show && r.state === 'ready' && <><T>{Math.abs(diff) < 40 ? '공식으로 계산한 값과 거의 같아요.' : `공식으로 계산한 값보다 ${n0(Math.abs(diff))}kcal ${diff > 0 ? '더' : '덜'} 쓰는 편이에요.`}</T><View style={{ gap: 14 }}><Side name="내 기록" v={burn} top={Math.max(burn, r.formula)} big /><Side name="공식" v={r.formula} top={Math.max(burn, r.formula)} /></View></>}
    {!plus && r.state === 'ready' && <PlusLock title={'내 소모량과\n새 목표 보기'} body="키와 나이로 구한 평균 대신, 내가 먹은 양과 몸무게 흐름으로 목표를 맞춰요. 매주 다시 계산해요." />}
  </Block>}>
    {show && r.state === 'ready' && <><Section top title={r.wait ? '내 기록에 맞춘 목표예요' : !r.change ? '지금 목표가 잘 맞아요' : '새 목표를 추천해요'}>
      {r.wait || !r.change ? <><D size={40}>{n0(goal)}<D size={18}>kcal</D></D><T v="sub">{r.wait ? `목표를 바꾼 지 얼마 되지 않았어요. ${r.wait}일 뒤에 다시 계산해요.` : r.fast ? '몸무게가 빠르게 줄고 있어서 더 낮추지 않았어요.' : '크게 다르지 않아서 바꾸지 않아도 돼요.'}</T></> : <><View accessible accessibilityLabel={`${n0(r.old)}kcal에서 ${n0(r.next)}kcal로`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><D size={24} c={C.sub}>{n0(r.old)}</D><Icon name="next" size={20} color={C.sub} width={2.6} /><D size={44}>{n0(r.next)}<D size={18}>kcal</D></D></View><Btn title="이 목표로 바꾸기" onPress={apply} /></>}
      {r.fast && <View style={{ backgroundColor: C.fireSoft, borderRadius: 20, padding: 16 }}><T v="sub" c={C.ink}>한 주에 몸무게의 1%보다 빠르게 줄고 있어요. 끼니를 거르지 말고 목표만큼 챙겨 드세요. 어지럽거나 힘들면 의료진과 상의하세요.</T></View>}</Section>
      <Section title="이렇게 계산했어요"><View><Row title="하루 평균 먹은 양" sub={`최근 ${LOOK}일 가운데 거의 다 적은 날`} right={`${n0(r.avg)}kcal`} /><Row title="몸무게 흐름" sub="한 주에 바뀌는 정도" right={Math.abs(r.week) < 0.05 ? '그대로' : `${n1(r.week)}kg ${r.week < 0 ? '감소' : '증가'}`} /><Row last title="기초대사량" sub="감량 목표는 이 아래로 내려가지 않아요" right={`${n0(bmr(st.profile!, kg))}kcal`} /></View></Section>
      {st.tunes.length > 0 && <Section title="바꾼 기록"><View>{[...st.tunes].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 6).map((t, x, a) => <Row key={t.at} last={x === a.length - 1} title={short(t.at)} right={t.rate === 1 ? '공식 계산' : `공식의 ${Math.round(t.rate * 100)}%`} />)}</View></Section>}</>}
    {plus && cur !== 1 && <Btn title="공식 계산으로 돌아가기" kind="soft" onPress={back} />}
    <T v="tiny">기록과 몸무게로 구한 어림값이고 의학적 진단이 아니에요. 휴대폰 안에서만 계산해요. 활동량을 바꾸면 처음부터 다시 계산해요.</T>
  </Screen>;
}
