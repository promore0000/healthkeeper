import React from 'react';
import { Pressable, View } from 'react-native';
import { Btn, Sheet, T, tap, Toggle } from '../../ui/kit'; import { Art } from '../../ui/fx'; import { Icon } from '../../ui/Icon'; import type { ArtName } from '../../ui/art'; import { C } from '../../ui/theme';
import { arrange, PARTS, useLayout, type Part } from './layout';
const ART: Record<Part, ArtName> = { goal: 'o_trophy', water: 'o_water', burn: 'o_shoe', body: 'o_scale', mood: 'o_heart', night: 'o_moon' };
/** 오늘 화면에서 볼 칸과 순서를 고른다. 끌기 대신 위아래 버튼이라 화면 읽기로도 옮길 수 있다 */
export function EditToday({ open, onClose, parts }: { open: boolean; onClose: () => void; /** 이 사람이 쓸 수 있는 칸 */ parts: Part[] }) {
  const { order, hide, first, save } = useLayout(); const same = !order && hide.length === first.length && hide.every(x => first.includes(x)); const all = arrange(order); const list = all.filter(x => parts.includes(x));
  const move = (p: Part, d: number) => { const to = list[list.indexOf(p) + d]; if (!to) return; tap(); save(all.map(x => (x === p ? to : x === to ? p : x)), hide); };
  const arrow = (p: Part, d: number, off: boolean) => <Pressable accessibilityRole="button" accessibilityLabel={`${PARTS[p]} ${d < 0 ? '위로' : '아래로'} 옮기기`} aria-disabled={off} disabled={off} onPress={() => move(p, d)} style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1, transform: [{ rotate: d < 0 ? '-90deg' : '90deg' }] })}><Icon name="next" size={20} color={off ? C.off : C.ink} width={2.4} /></Pressable>;
  return <Sheet open={open} onClose={onClose} title={'오늘 화면에\n무엇을 보여드릴까요?'}>
    <T v="sub" style={{ marginTop: -8 }}>먹은 기록은 늘 맨 위에 있어요. 숨겨도 기록은 지워지지 않아요.</T>
    <View>{list.map((p, i) => { const on = !hide.includes(p); return <View key={p} style={{ minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 4 }}><View style={{ opacity: on ? 1 : 0.35, marginRight: 8 }}><Art name={ART[p]} size={44} /></View><T v="strong" c={on ? C.ink : C.sub} style={{ flex: 1 }}>{PARTS[p]}</T>{arrow(p, -1, !i)}{arrow(p, 1, i === list.length - 1)}<View style={{ marginLeft: 8 }}><Toggle label={`${PARTS[p]} 보이기`} on={on} onPress={() => save(order, on ? [...hide, p] : hide.filter(x => x !== p))} /></View></View>; })}</View>
    <View style={{ flexDirection: 'row', gap: 8 }}><Btn title="처음 모양으로" kind="soft" off={same} onPress={() => save(null, first)} style={{ flex: 1, paddingHorizontal: 8 }} /><Btn title="다 했어요" onPress={onClose} style={{ flex: 1, paddingHorizontal: 8 }} /></View>
  </Sheet>;
}
