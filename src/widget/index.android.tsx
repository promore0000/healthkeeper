import React from 'react';
import { registerWidgetTaskHandler, requestWidgetUpdate, type WidgetInfo } from 'react-native-android-widget';
import { ymd } from '../lib/date';
import { saved, useStore } from '../store';
import { CUP, widgetData } from './data';
import { EatWidget, QuickWidget } from './views';
const NAMES = ['Eat', 'Quick'] as const;
const view = (i: WidgetInfo) => { const p = { d: widgetData(useStore.getState()), width: i.width, height: i.height }; return i.widgetName === 'Eat' ? <EatWidget {...p} /> : <QuickWidget {...p} />; };
/** 저장된 기록을 다 읽을 때까지 기다린다. 못 읽었으면 false */
const loaded = () => useStore.persist.hasHydrated() ? Promise.resolve(true) : new Promise<boolean>(done => { const stop = useStore.persist.onFinishHydration(() => { clearTimeout(t); stop(); done(true); }); const t = setTimeout(() => { stop(); done(false); }, 8000); });
let drawn = '';
async function draw() { await Promise.all(NAMES.map(widgetName => requestWidgetUpdate({ widgetName, renderWidget: view }))); }
export function updateWidget() {
  if (!useStore.persist.hasHydrated()) return; const key = JSON.stringify(widgetData(useStore.getState())); if (key === drawn) return;
  drawn = key; draw().catch(e => { drawn = ''; console.warn('widget', e); });
}
/** 앱이 켜져 있으면 같은 JS에서 돌기 때문에(ReactHost가 하나) 저장소를 둘이 나눠 쓰는 일은 없다 */
export function registerWidget() {
  registerWidgetTaskHandler(async ({ widgetInfo, widgetAction, clickAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    // 기록을 못 읽은 채로 물을 더하면 빈 기록이 저장될 수 있어서 그대로 둔다
    if (!(await loaded())) return;
    if (widgetAction === 'WIDGET_CLICK') {
      const s = useStore.getState(); if (clickAction !== 'WATER' || !s.profile) return;
      s.addWater(ymd(), CUP); drawn = JSON.stringify(widgetData(useStore.getState())); await draw();
      // 앱이 꺼진 채 눌렀을 때 저장이 끝나기 전에 멈추지 않게, 저장을 기다린다
      await saved(); return;
    }
    renderWidget(view(widgetInfo));
  });
}
