import React from 'react';
import { View } from 'react-native';
import { Art } from './fx';
import { Btn, D, T } from './kit';
import { C } from './theme';
/** 저장된 기록을 못 읽었을 때. 빈 앱을 보여 주면 기록이 사라진 줄 알게 되므로 여기서 멈춘다 */
export function LoadFailed({ onRetry }: { onRetry: () => void }) {
  return <View style={{ flex: 1, backgroundColor: C.white, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 12 }}>
    <Art name="think" size={190} /><D size={26} style={{ textAlign: 'center' }}>기록을 불러오지 못했어요</D>
    <T c={C.sub} style={{ textAlign: 'center' }}>기록은 지우지 않고 그대로 두었어요. 휴대폰의 저장 공간을 확인하고 다시 시도해 주세요.</T>
    <Btn title="다시 시도" onPress={onRetry} style={{ alignSelf: 'stretch', marginTop: 12 }} />
  </View>;
}
