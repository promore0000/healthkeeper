import { Platform } from 'react-native';
import Purchases, { INTRO_ELIGIBILITY_STATUS, PACKAGE_TYPE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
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
const UNIT: Record<string, string> = { DAY: '일', WEEK: '주', MONTH: '개월', YEAR: '년' }; const span = (n: number, unit: string) => (UNIT[unit] ? (unit === 'WEEK' ? `${n * 7}일` : `${n}${UNIT[unit]}`) : undefined);
/** 무료 기간. Android는 받을 수 있는 혜택만 내려오고, iPhone은 받을 수 있는지 따로 물어야 한다 */
async function trials(list: PurchasesPackage[]): Promise<Record<string, string | undefined>> {
  if (Platform.OS === 'android') return Object.fromEntries(list.map(p => { const b = p.product.defaultOption?.freePhase?.billingPeriod; return [p.identifier, b ? span(b.value, b.unit) : undefined]; }));
  const free = list.filter(p => p.product.introPrice?.price === 0); if (!free.length) return {};
  try { const ok = await Purchases.checkTrialOrIntroductoryPriceEligibility(free.map(p => p.product.identifier)); return Object.fromEntries(free.filter(p => ok[p.product.identifier]?.status === INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE).map(p => { const i = p.product.introPrice!; return [p.identifier, span(i.periodNumberOfUnits, i.periodUnit)]; })); } catch { return {}; }
}
export const getPlans = async (): Promise<Plan[]> => {
  if (!ready) return [];
  const o = await Purchases.getOfferings();
  const list = (o.current?.availablePackages ?? []).filter(p => p.packageType === PACKAGE_TYPE.MONTHLY || p.packageType === PACKAGE_TYPE.ANNUAL); const free = await trials(list);
  return list.map(p => ({
    trial: free[p.identifier],
    id: p.identifier, title: p.packageType === PACKAGE_TYPE.ANNUAL ? '1년' : '1개월', price: p.product.priceString, period: p.packageType === PACKAGE_TYPE.ANNUAL ? 'year' : 'month',
    buy: async () => { try { return apply((await Purchases.purchasePackage(p)).customerInfo); } catch (e) { if ((e as { userCancelled?: boolean }).userCancelled) return false; throw e; } },
  }));
};
export const restore = async () => (ready ? apply(await Purchases.restorePurchases()) : false);
