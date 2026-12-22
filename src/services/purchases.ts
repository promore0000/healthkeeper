export interface Plan { id: string; title: string; price: string; period: 'month' | 'year'; buy: () => Promise<boolean> }
export const initPurchases = async () => {};
export const getPlans = async (): Promise<Plan[]> => [];
export const restore = async (): Promise<boolean> => false;
