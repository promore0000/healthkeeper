import React from 'react';
import { View } from 'react-native';
import { useNav } from '../nav';
import { Btn, D, DeepCard, T } from './kit'; import { Art } from './fx'; import type { ArtName } from './art';
/** Plus에서 열리는 자리. 무엇을 볼 수 있는지 먼저 말하고, 무료로 되는 것은 막지 않는다 */
export function PlusLock({ title, body, art = 'cheer' }: { title: string; body: string; art?: ArtName }) {
  const nav = useNav(); return <DeepCard style={{ borderRadius: 28, padding: 22, gap: 14 }}><View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><D size={23} style={{ flex: 1 }}>{title}</D><Art name={art} size={92} style={{ marginRight: -8, marginVertical: -6 }} /></View><T>{body}</T><Btn title="Plus 알아보기" onPress={() => nav.navigate('Plus')} /></DeepCard>;
}
