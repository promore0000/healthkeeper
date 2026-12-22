import type { Food } from '../lib/types';
import { call } from './api';
export interface SharedItem { id: string; title: string; foods: Omit<Food, 'id' | 'source'>[]; photo: boolean; uses: number; mine: boolean; author: string; image?: string; sample?: boolean }
export const shared = {
  find: async (q: string) => (await call<{ items: SharedItem[] }>('/v1/shared?q=' + encodeURIComponent(q))).items,
  add: (title: string, foods: Food[], image?: string) => call<{ id: string; photo: boolean; note: string }>('/v1/shared', { title, image, foods: foods.map(({ name, serving, kcal, carb, protein, fat, sugar, sodium }) => ({ name, serving, kcal, carb, protein, fat, sugar, sodium })) }),
  use: (id: string) => call(`/v1/shared/${id}/use`, {}),
  report: (id: string, reason: string) => call(`/v1/shared/${id}/report`, { reason }),
  remove: (id: string) => call(`/v1/shared/${id}`, undefined, undefined, 'DELETE'),
  removeAll: () => call('/v1/shared', undefined, undefined, 'DELETE'),
};
