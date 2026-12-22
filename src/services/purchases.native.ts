import { Platform } from 'react-native';
import Purchases, { PACKAGE_TYPE, type CustomerInfo } from 'react-native-purchases';
import { config } from '../config';
import { useStore } from '../store';
import type { Plan } from './purchases';
let ready = false;
const apply = (i: CustomerInfo) => { const plus = !!i.entitlements.active[config.entitlement]; useStore.getState().set({ plus }); return plus; };
export const initPurchases = async () => {
  const apiKey = Platform.OS === 'ios' ? config.rcIos : config.rcAndroid; if (!apiKey || ready) return;
  Purchases.configure({ apiKey, appUserID: useStore.getState().userId }); ready = true;
  Purchases.addCustomerInfoUpdateListener(apply);
  try { apply(await Purchases.getCustomerInfo()); } catch { /* 오프라인이면 마지막 상태 유지 */ }
};
export const getPlans = async (): Promise<Plan[]> => {
  if (!ready) return [];
  const o = await Purchases.getOfferings();
  return (o.current?.availablePackages ?? []).filter(p => p.packageType === PACKAGE_TYPE.MONTHLY || p.packageType === PACKAGE_TYPE.ANNUAL).map(p => ({
    id: p.identifier, title: p.packageType === PACKAGE_TYPE.ANNUAL ? '1년' : '1개월', price: p.product.priceString, period: p.packageType === PACKAGE_TYPE.ANNUAL ? 'year' : 'month',
    buy: async () => { try { return apply((await Purchases.purchasePackage(p)).customerInfo); } catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; } },
  }));
};
export const restore = async () => (ready ? apply(await Purchases.restorePurchases()) : false);
