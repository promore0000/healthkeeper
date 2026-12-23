import { config } from '../config';
import type { Food, Slot } from '../lib/types';
import type { Need } from '../lib/suggest';
import { call } from './api';
export interface Menus { out: Food[]; store: Food[] }
const kept = new Map<string, Menus>();
/** 상표가 있는 외식 메뉴와 편의점 상품. 열량 범위와 끼니만 보낸다. 몸무게, 목표, 식단 방식, 싫어하는 음식은 휴대폰 밖으로 나가지 않는다 */
export async function loadMenus(n: Pick<Need, 'min' | 'max'>, slot: Slot): Promise<Menus> {
  if (config.demo || !config.api) return { out: [], store: [] };
  const min = Math.floor(n.min / 50) * 50, max = Math.ceil(n.max / 50) * 50, k = `${min}-${max}-${slot}`; const old = kept.get(k); if (old) return old;
  const r = await call<Menus>(`/v1/suggest?min=${min}&max=${max}&slot=${slot}`); const v = { out: Array.isArray(r.out) ? r.out : [], store: Array.isArray(r.store) ? r.store : [] }; kept.set(k, v); return v;
}
