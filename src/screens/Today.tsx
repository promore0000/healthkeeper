import React from 'react';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native'; import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ymd } from '../lib/date'; import { useStore } from '../store'; import { useNow } from './useNow'; import { C } from '../ui/theme';
import { Title, Week } from './today/Head'; import { Eat } from './today/Eat'; import { BodyField, Burn, Drink, Night } from './today/Fields';
/** 흰 머리 아래로 기능마다 색 면 하나씩. 한 주 줄은 위에 붙어 있다 */
export function Today() {
  const win = useWindowDimensions().width; const wide = Math.min(win, 620); const i = useSafeAreaInsets(); const focus = useIsFocused(); const now = new Date(useNow(60000)); const date = useStore(s => s.date); const day = ymd(now); const today = date === day; const p = { date, today, wide, win };
  return <View style={{ flex: 1, paddingTop: i.top, backgroundColor: C.ground }}>{focus && <StatusBar style="dark" />}
    <ScrollView stickyHeaderIndices={[1]} showsVerticalScrollIndicator={false}>
      <Title today={day} />
      <Week today={day} wide={wide} />
      <Eat date={date} today={today} hour={now.getHours()} wide={wide} />
      <Burn {...p} /><Drink {...p} /><BodyField {...p} />{today && <Night wide={wide} />}
    </ScrollView></View>;
}
