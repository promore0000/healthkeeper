export interface Plan { id: string; title: string; price: string; period: 'month' | 'year'; /** 처음 구독하는 사람의 무료 기간. 스토어에 정해 두었고 받을 수 있을 때만 있다 */ trial?: string; buy: () => Promise<boolean> }
export const initPurchases = async () => {};
export const getPlans = async (): Promise<Plan[]> => [];
export const restore = async (): Promise<boolean> => false;
