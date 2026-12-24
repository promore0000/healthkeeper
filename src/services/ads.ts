/** 웹에는 광고가 없다. 휴대폰 앱은 ads.native.ts를 쓴다 */
export type Watched = 'done' | 'closed' | 'none';
export const canAds = () => false;
export const watchAd = async (): Promise<Watched> => 'none';
