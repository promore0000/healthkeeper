import React, { memo, useEffect, useRef } from 'react';
import { Platform, Pressable, ScrollView, View } from 'react-native';
import { D, tap } from '../../ui/kit'; import { C } from '../../ui/theme';

export const RH = 72;
const web = Platform.OS === 'web';
/** 가운데와의 거리(0~3)가 바뀔 때만 다시 그려 300개 가까운 숫자도 끊기지 않는다 */
const Cell = memo(({ x, i, far, onPick }: { x: number; i: number; far: number; onPick: (i: number) => void }) => <Pressable tabIndex={-1} aria-hidden importantForAccessibility="no" onPress={() => onPick(i)} style={[{ height: RH, alignItems: 'center', justifyContent: 'center' }, web && ({ scrollSnapAlign: 'center' } as object)]}><D size={[50, 32, 24, 24][far]} c={far ? C.faint : C.ink} style={{ opacity: far > 1 ? 0.7 : 1 }}>{x}</D></Pressable>);

/** 굴리는 숫자판. 손가락, 마우스 휠과 끌기, 누르기, 화살표 키, 화면 읽기의 위아래 쓸기를 모두 받는다 */
export function Roll({ items, value, onChange, label, unit, width, rows }: { items: number[]; value: number; onChange: (v: number) => void; label: string; unit: string; width: number; rows: number }) {
  const ref = useRef<React.ComponentRef<typeof ScrollView>>(null); const at = Math.min(items.length - 1, Math.max(0, items.indexOf(value)));
  const mine = useRef(at), y = useRef(at * RH), aim = useRef(-1), timer = useRef<ReturnType<typeof setTimeout>>(undefined), emit = useRef(onChange), data = useRef(items); emit.current = onChange; data.current = items;
  const drag = useRef<{ y: number; top: number; moved: boolean } | null>(null); const moved = useRef(false);
  const clamp = (i: number) => Math.min(data.current.length - 1, Math.max(0, i));
  const take = (i: number) => { if (i === mine.current) return; mine.current = i; tap(); emit.current(data.current[i]); };
  // 눌러서 옮길 때는 지나가는 숫자를 고른 것으로 치지 않는다
  const go = (i: number, animated = true) => { aim.current = animated ? i : -1; clearTimeout(timer.current); if (animated) timer.current = setTimeout(() => { aim.current = -1; }, 600); ref.current?.scrollTo({ y: i * RH, animated }); };
  const pick = useRef((i: number) => { if (moved.current) return; take(i); go(i); }).current; const step = (n: number) => { const i = clamp(mine.current + n); take(i); go(i); };
  useEffect(() => { if (mine.current !== at) { mine.current = at; go(at, false); } }, [at]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // 웹의 스크롤 영역은 마우스로 끌리지 않아서 직접 옮겨 준다
  const node = () => ref.current?.getScrollableNode?.() as unknown as HTMLElement | undefined;
  const mouse = web ? {
    tabIndex: 0, onKeyDown: (e: { key: string; preventDefault: () => void }) => { const n = { ArrowDown: 1, ArrowUp: -1, PageDown: 10, PageUp: -10 }[e.key]; if (n) { e.preventDefault(); step(n); } },
    onPointerDown: (e: { nativeEvent: PointerEvent }) => { moved.current = false; aim.current = -1; if (e.nativeEvent.pointerType !== 'mouse') return; const el = node(); if (!el) return; drag.current = { y: e.nativeEvent.clientY, top: el.scrollTop, moved: false };
      const move = (m: PointerEvent) => { const g = drag.current; if (!g) return; const dy = m.clientY - g.y; if (Math.abs(dy) > 5 && !g.moved) { g.moved = true; el.style.scrollSnapType = 'none'; } if (g.moved) el.scrollTop = g.top - dy; };
      const up = () => { const g = drag.current; drag.current = null; window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); if (g?.moved) { moved.current = true; go(clamp(Math.round(el.scrollTop / RH))); setTimeout(() => { el.style.scrollSnapType = 'y mandatory'; moved.current = false; }, 420); } };
      window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); },
  } as object : null;
  return <View accessible accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ text: `${value}${unit}` }} aria-valuenow={value} aria-valuemin={items[0]} aria-valuemax={items[items.length - 1]} aria-valuetext={`${value}${unit}`} accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]} onAccessibilityAction={e => step(e.nativeEvent.actionName === 'increment' ? 1 : -1)} {...mouse} style={[{ width, height: RH * rows, overflow: 'hidden' }, web && ({ cursor: 'grab', userSelect: 'none', outlineOffset: -4, borderRadius: 20 } as object)]}>
    <ScrollView ref={ref} nestedScrollEnabled showsVerticalScrollIndicator={false} snapToInterval={RH} decelerationRate="fast" contentOffset={{ x: 0, y: at * RH }} onLayout={() => go(mine.current, false)} scrollEventThrottle={16} onScrollBeginDrag={() => { aim.current = -1; }} style={web ? ({ scrollSnapType: 'y mandatory', overscrollBehavior: 'contain' } as object) : undefined} contentContainerStyle={{ paddingVertical: RH * (rows - 1) / 2 }}
      onScroll={e => { y.current = e.nativeEvent.contentOffset.y; const i = clamp(Math.round(y.current / RH)); if (aim.current >= 0) { if (i === aim.current) aim.current = -1; return; } take(i); }}>
      {items.map((x, i) => <Cell key={x} x={x} i={i} far={Math.min(3, Math.abs(i - at))} onPick={pick} />)}
    </ScrollView></View>;
}
