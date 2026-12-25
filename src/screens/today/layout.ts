import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
/** 먹은 기록은 늘 맨 위에 있어서 여기에 없다 */
export const PARTS = { goal: '하루네 집과 미션', water: '물', burn: '운동', body: '몸무게', mood: '컨디션과 영양제', night: '단식' } as const;
export type Part = keyof typeof PARTS;
export const FIRST: Part[] = ['water', 'goal', 'burn', 'body', 'mood', 'night'];
/** 새로 시작하는 사람에게 처음에는 숨겨 두는 칸. 먹은 양, 물, 몸무게만 보인다 */
export const LATER: Part[] = ['goal', 'burn', 'mood', 'night'];
interface Layout { order: Part[] | null; hide: Part[]; /** 처음 모양에서 숨기는 칸. 예전부터 쓰던 사람은 비어 있다 */ first: Part[]; /** 처음 설정을 마쳤을 때 부른다 */ start: () => void; save: (order: Part[] | null, hide: Part[]) => void }
/** 이 기기의 화면 모양일 뿐이라 기록과 따로 저장한다 */
export const useLayout = create<Layout>()(persist(set => ({ order: null, hide: [], first: [], start: () => set({ order: null, hide: LATER, first: LATER }), save: (order, hide) => set({ order, hide }) }), { name: 'healthkeeper-today-v1', storage: createJSONStorage(() => AsyncStorage), partialize: ({ order, hide, first }) => ({ order, hide, first }) as Layout }));
/** 저장한 뒤에 새로 생긴 칸은 끝에 붙이고, 없어진 칸은 버린다. 순서를 바꾼 적이 없으면 단식 중에는 단식을 위로 올린다 */
export function arrange(order: Part[] | null, fasting = false): Part[] { if (!order) return fasting ? ['night', ...FIRST.filter(x => x !== 'night')] : FIRST; const keep = order.filter(x => x in PARTS); return [...keep, ...FIRST.filter(x => !keep.includes(x))]; }
