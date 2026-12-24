import { Platform } from 'react-native';
import mobileAds, { AdEventType, MaxAdContentRating, RewardedAd, RewardedAdEventType, TestIds } from 'react-native-google-mobile-ads';
import { config } from '../config';
import type { Watched } from './ads';
const unit = config.ads === 'test' ? TestIds.REWARDED : config.ads === 'on' ? (Platform.OS === 'ios' ? config.adIos : config.adAndroid) : '';
export const canAds = () => !!unit;
let ready: Promise<unknown> | null = null;
/** 광고 보기를 처음 누를 때 켠다. 그 전에는 광고 회사로 아무것도 보내지 않는다 */
const start = () => (ready ??= mobileAds().setRequestConfiguration({ maxAdContentRating: MaxAdContentRating.PG }).then(() => mobileAds().initialize()).catch(e => { ready = null; throw e; }));
let busy = false;
/** 광고 하나를 불러와 보여준다. done 끝까지 봄, closed 중간에 닫음, none 보여줄 광고가 없음 */
export async function watchAd(): Promise<Watched> {
  if (!unit || busy) return 'none'; busy = true;
  try {
    await start();
    return await new Promise<Watched>(done => {
      // 맞춤 광고를 요청하지 않고, 기록이나 건강 정보는 넘기지 않는다
      const ad = RewardedAd.createForAdRequest(unit, { requestNonPersonalizedAdsOnly: true }); let got = false, shown = false; const off: (() => void)[] = [];
      const end = (r: Watched) => { clearTimeout(slow); off.forEach(f => f()); done(r); }; const slow = setTimeout(() => end('none'), 15000);
      off.push(ad.addAdEventListener(RewardedAdEventType.LOADED, () => { if (shown) return; shown = true; clearTimeout(slow); ad.show().catch(() => end('none')); }),
        ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => { got = true; }),
        ad.addAdEventListener(AdEventType.CLOSED, () => end(got ? 'done' : 'closed')),
        ad.addAdEventListener(AdEventType.ERROR, () => end(got ? 'done' : 'none')));
      ad.load();
    });
  } catch { return 'none'; } finally { busy = false; }
}
