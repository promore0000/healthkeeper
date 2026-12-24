import { config } from '../config'; import { ymd } from '../lib/date'; import { AD_COIN, adCoinsLeft } from '../lib/growth'; import { useStore } from '../store'; import { canAds, watchAd, type Watched } from './ads'; import { call } from './api';
/** 광고 보고 받기를 보여줄지. 서버의 AD_LIMIT을 0으로 하면 앱을 새로 올리지 않아도 모두 꺼진다 */
export const adsOn = () => config.adMax > 0 && canAds();
/** 오늘 더 받을 수 있는 AI 횟수. 서버가 쉬거나 전체 한도가 차면 0이라, 헛되이 광고를 보여주지 않는다 */
export const extraLeft = async () => { try { return (await call<{ left: number }>('/v1/extra')).left; } catch { return 0; } };
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
/** 본 광고의 몫을 서버에 더한다. 연결이 끊기면 owed로 남겨 두고 다음에 다시 한다 */
export async function claim(tries = 3): Promise<boolean> {
  const { set, owed } = useStore.getState(); if (!owed) return false; if (owed !== ymd()) { set({ owed: '' }); return false; }
  for (let i = 0; i < tries; i++) { try { await call('/v1/extra', {}); set({ owed: '' }); return true; } catch { if (i < tries - 1) await wait(1500); } } return false;
}
export async function adForAi(): Promise<Watched | 'late'> { const r = await watchAd(); if (r !== 'done') return r; useStore.getState().set({ owed: ymd() }); return (await claim()) ? 'done' : 'late'; }
export async function adForCoin(): Promise<Watched> {
  const day = ymd(); const left = () => adCoinsLeft(useStore.getState().coins, day); if (!left()) return 'none';
  const r = await watchAd(); if (r === 'done') useStore.getState().earn(`ad:${day}:${left()}`, '광고 보기', AD_COIN); return r;
}
