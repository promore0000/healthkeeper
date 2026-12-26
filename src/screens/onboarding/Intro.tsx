import React from 'react'; import { View, type TextProps } from 'react-native';
import intro from '../../data/intro.json';
import { Block, D, T } from '../../ui/kit'; import { C } from '../../ui/theme';

/** 웹 첫 화면 아래에 이어지는 앱 소개. 처음 온 사람과 검색 로봇이 같은 글을 읽는다. 앱에는 넣지 않는다 */
const level = (n: number) => ({ accessibilityRole: 'header', 'aria-level': n }) as TextProps;
export function Intro() {
  return <Block tone="plain" style={{ paddingTop: 26, paddingBottom: 48, gap: 28 }}>
    <View style={{ gap: 10 }}><D {...level(2)} size={28}>{intro.title}</D><T style={{ fontSize: 17, lineHeight: 26 }}>{intro.lead}</T></View>
    {intro.parts.map(([name, text]) => <View key={name} style={{ gap: 6 }}><T {...level(3)} style={{ fontSize: 19, lineHeight: 27, fontWeight: '700' }}>{name}</T><T style={{ fontSize: 16, lineHeight: 25 }}>{text}</T></View>)}
    <T v="sub">{intro.note}</T>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 20 }}>{intro.links.map(([name, href]) => <T key={href} {...({ href, accessibilityRole: 'link' } as TextProps)} v="strong" c={C.ink} style={{ paddingVertical: 11, textDecorationLine: 'underline' }}>{name}</T>)}</View>
  </Block>;
}
