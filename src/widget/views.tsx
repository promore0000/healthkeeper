import React from 'react';
import { FlexWidget, ImageWidget, SvgWidget, TextWidget, type ColorProp } from 'react-native-android-widget';
import { CUP, type WidgetData } from './data';
/** 위젯은 앱 글꼴 이름이 아니라 assets/fonts의 파일 이름으로 글꼴을 찾는다 */
const FAT = 'BagelFatOne-Regular', BOLD = 'Pretendard-Bold', SEMI = 'Pretendard-SemiBold';
const INK = '#17181A', ORANGE = '#FF7A3D', DEEP = '#E25A22', BROWN = '#3F1603', WHITE = '#FFFFFF', SKY = '#BFE7FA', NAVY = '#24506B', BLUE = '#0B7FC1';
const EAT = require('../../assets/art/eat.webp'), HI = require('../../assets/art/hi.webp');
const n = (x: number) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const icon = (d: string, c: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="${c}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const CAM = 'M4 8h3l1.5-2.5h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1zM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z', FIND = 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16.2 16.2L21 21', DROP = 'M12 3.5c3.4 3.9 6 7 6 10.300a6 6 0 0 1-12 0c0-3.300 2.600-6.400 6-10.300z';
export interface ViewProps { d: WidgetData; width: number; height: number }
/** 이 라이브러리의 flex는 정수만 받고, 폭을 0으로 두어야 비율대로 나뉜다. 목표를 넘어도 넘쳤다고 다그치지 않고 가득 찬 막대로만 보여 준다 */
const Track = ({ v, color, bg, h = 8 }: { v: number; color: ColorProp; bg: ColorProp; h?: number }) => { const p = Math.round(Math.min(1, Math.max(0, v || 0)) * 100); return <FlexWidget style={{ width: 'match_parent', height: h, borderRadius: h / 2, backgroundColor: bg, flexDirection: 'row' }}>{p > 0 && <FlexWidget style={{ flex: p, width: 0, height: h, borderRadius: h / 2, backgroundColor: color }} />}{p < 100 && <FlexWidget style={{ flex: 100 - p, width: 0, height: h }} />}</FlexWidget>; };
const root = { width: 'match_parent', height: 'match_parent', borderRadius: 26 } as const;
/** 처음 설정을 하기 전 */
function Start({ width, height }: { width: number; height: number }) {
  const wide = width > 230; const art = Math.min(wide ? 118 : 92, height * (wide ? 0.8 : 0.52));
  return <FlexWidget clickAction="OPEN_APP" accessibilityLabel="헬스키퍼 열고 시작하기" style={{ ...root, backgroundColor: ORANGE, padding: 14, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'center', flexGap: wide ? 12 : 4 }}><ImageWidget image={HI} imageWidth={art} imageHeight={art} /><FlexWidget style={{ alignItems: wide ? 'flex-start' : 'center' }}><TextWidget text="오늘부터 기록해요" maxLines={1} allowFontScaling={false} style={{ fontFamily: FAT, fontSize: wide ? Math.min(22, (width - art - 44) / 7.6) : Math.min(16, (width - 28) / 7.6), color: INK }} /><TextWidget text="눌러서 시작하기" maxLines={1} allowFontScaling={false} style={{ fontFamily: SEMI, fontSize: 13, color: BROWN }} /></FlexWidget></FlexWidget>;
}
const said = (d: WidgetData) => `오늘 먹은 양 ${n(d.kcal)}킬로칼로리, 목표 ${n(d.goal)}킬로칼로리`;
/** 작은 위젯(2x2): 오늘 먹은 양과 목표 */
export function EatWidget({ d, width, height }: ViewProps) {
  if (!d.ready) return <Start width={width} height={height} />;
  const art = Math.min(82, height - 128, width * 0.5); const num = n(d.kcal); const size = Math.min(42, (width - 28) / (num.length * 0.6), height * 0.26);
  return <FlexWidget clickAction={d.logged ? 'OPEN_APP' : 'OPEN_URI'} clickActionData={d.logged ? undefined : { uri: 'healthkeeper://food' }} accessibilityLabel={d.logged ? said(d) : '오늘 먹은 것 기록하기'} style={{ ...root, backgroundColor: ORANGE, paddingHorizontal: 14, paddingVertical: 13, justifyContent: 'space-between' }}>
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', alignItems: 'flex-start' }}><FlexWidget style={{ flex: 1, width: 0 }}><TextWidget text={art >= 44 ? '오늘\n먹은 양' : '오늘 먹은 양'} maxLines={2} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 14, color: BROWN }} /></FlexWidget>{art >= 44 && <ImageWidget image={EAT} imageWidth={art} imageHeight={art} />}</FlexWidget>
    <FlexWidget style={{ width: 'match_parent', flexGap: 5 }}>
      <TextWidget text={d.logged ? num : '첫 끼를 남겨요'} maxLines={1} allowFontScaling={false} style={{ fontFamily: FAT, fontSize: d.logged ? size : Math.min(21, (width - 28) / 6.4), color: d.logged ? WHITE : INK }} />
      <Track v={d.kcal / d.goal} color={WHITE} bg={DEEP} /><TextWidget text={`목표 ${n(d.goal)}kcal`} maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 12, color: BROWN }} /></FlexWidget>
  </FlexWidget>;
}
const Quick = ({ d, text, uri, bg = WHITE, c = INK, say }: { d: string; text: string; uri?: string; bg?: ColorProp; c?: string; say: string }) => <FlexWidget clickAction={uri ? 'OPEN_URI' : 'WATER'} clickActionData={uri ? { uri } : {}} accessibilityLabel={say} style={{ flex: 1, width: 0, height: 46, borderRadius: 23, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexGap: 5 }}><SvgWidget svg={icon(d, c)} style={{ width: 19, height: 19 }} /><TextWidget text={text} maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 14, color: c as ColorProp }} /></FlexWidget>;
/** 넓은 위젯(4x2): 먹은 양, 물, 바로 기록 버튼 셋 */
export function QuickWidget({ d, width, height }: ViewProps) {
  if (!d.ready) return <Start width={width} height={height} />;
  const low = height < 134, slim = width < 270; const num = n(d.kcal); const size = low ? 26 : slim ? 30 : 34;
  return <FlexWidget style={{ ...root, backgroundColor: ORANGE, padding: 12, flexGap: low ? 8 : 10 }}>
    <FlexWidget style={{ width: 'match_parent', height: 0, flex: 1, flexDirection: 'row', flexGap: 10 }}>
      <FlexWidget clickAction="OPEN_APP" accessibilityLabel={said(d)} style={{ flex: 4, width: 0, height: 'match_parent', paddingLeft: 4, justifyContent: low ? 'center' : 'space-between' }}>
        {!low && <TextWidget text={d.logged ? '오늘 먹은 양' : '오늘 첫 끼를 남겨요'} maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 13, color: BROWN }} />}
        <FlexWidget style={{ flexDirection: 'row', alignItems: low ? 'center' : 'flex-end', flexGap: 4 }}><TextWidget text={num} maxLines={1} allowFontScaling={false} style={{ fontFamily: FAT, fontSize: size, color: WHITE }} /><TextWidget text="kcal" maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 13, color: BROWN, paddingBottom: low ? 0 : 5 }} /></FlexWidget>
        {!low && <FlexWidget style={{ width: 'match_parent', flexGap: 3 }}><Track v={d.kcal / d.goal} color={WHITE} bg={DEEP} /><TextWidget text={`목표 ${n(d.goal)}kcal`} maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 12, color: BROWN }} /></FlexWidget>}</FlexWidget>
      <FlexWidget clickAction="OPEN_APP" accessibilityLabel={`오늘 마신 물 ${n(d.water)}밀리리터, 목표 ${n(d.waterGoal)}밀리리터`} style={{ flex: 3, width: 0, height: 'match_parent', borderRadius: 18, backgroundColor: SKY, paddingHorizontal: 12, paddingVertical: low ? 0 : 9, alignItems: low ? 'center' : 'flex-start', justifyContent: low ? 'center' : 'space-between' }}>
        {!low && <TextWidget text="물" maxLines={1} allowFontScaling={false} style={{ fontFamily: BOLD, fontSize: 13, color: NAVY }} />}
        <TextWidget text={`${low ? '물 ' : ''}${n(d.water)}ml`} maxLines={1} allowFontScaling={false} style={{ fontFamily: FAT, fontSize: low ? 14 : slim ? 19 : 23, color: INK }} />
        {!low && <Track v={d.water / d.waterGoal} color={BLUE} bg={WHITE} h={6} />}</FlexWidget></FlexWidget>
    <FlexWidget style={{ width: 'match_parent', flexDirection: 'row', flexGap: 8 }}><Quick d={CAM} text="사진" uri="healthkeeper://photo" say="사진으로 식단 기록하기" /><Quick d={FIND} text="검색" uri="healthkeeper://food" say="음식 이름으로 찾아 기록하기" /><Quick d={DROP} text={slim ? '한 잔' : '물 한 잔'} bg={INK} c={WHITE} say={`물 ${CUP}밀리리터 더하기`} /></FlexWidget>
  </FlexWidget>;
}
