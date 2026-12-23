/** 하는 중인 운동. 화면을 나가거나 앱이 꺼져도 남도록 기록과 따로 저장한다 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { useStore } from '../store';
import type { Draft } from './lift';
interface LiftState {
  draft: Draft | null; /** 세트 사이 휴식. end는 끝나는 때 */ rest: { end: number; total: number } | null;
  /** 휴식 시간(초). 0이면 쓰지 않는다 */ restSec: number; awake: boolean; /** 알림 허락을 한 번 물었는지 */ asked: boolean;
  edit: (f: (d: Draft) => Draft) => void; clear: () => void;
}
export const useLift = create<LiftState>()(persist((set, get) => ({
  draft: null, rest: null, restSec: 90, awake: true, asked: false,
  edit: f => { const d = get().draft; if (d) set({ draft: f(d) }); },
  clear: () => set({ draft: null, rest: null }),
}), { name: 'healthkeeper-lift', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: ({ edit: _e, clear: _c, ...d }) => d as LiftState }));
// 모든 기록을 지우면 하던 운동도 함께 지운다
useStore.subscribe((n, o) => { if (o.profile && !n.profile) useLift.getState().clear(); });
