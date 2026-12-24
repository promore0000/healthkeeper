/** app.json에 광고 설정을 더한다. 광고 번호는 비밀이 아니지만 빌드마다 달라 환경 값으로 받는다.
 *  EXPO_PUBLIC_ADS: 비우면 광고 버튼이 없다. test는 Google의 시험 광고, on은 진짜 광고(출시용) */
const SAMPLE = { android: 'ca-app-pub-3940256099942544~3347511713', ios: 'ca-app-pub-3940256099942544~1458002511' };
const e = process.env;
module.exports = ({ config }) => {
  if (e.EXPO_PUBLIC_ADS === 'on') for (const [k, re] of [['ADMOB_ANDROID_APP', /^ca-app-pub-\d{16}~\d{10}$/], ['EXPO_PUBLIC_AD_ANDROID', /^ca-app-pub-\d{16}\/\d{10}$/]]) if (!re.test(e[k] ?? '') || e[k].includes('3940256099942544')) throw new Error(`진짜 광고를 켜려면 ${k}에 AdMob 번호를 넣어야 해요`);
  return { ...config,
    android: { ...config.android, blockedPermissions: [...config.android.blockedPermissions, 'com.google.android.gms.permission.AD_ID', 'android.permission.ACCESS_ADSERVICES_AD_ID', 'android.permission.ACCESS_ADSERVICES_ATTRIBUTION', 'android.permission.ACCESS_ADSERVICES_TOPICS'] },
    // 광고 부품은 사용자가 광고 보기를 누른 뒤에야 켠다
    plugins: [...config.plugins, ['react-native-google-mobile-ads', { androidSdk: 'classic', androidAppId: e.ADMOB_ANDROID_APP || SAMPLE.android, iosAppId: e.ADMOB_IOS_APP || SAMPLE.ios, delayAppMeasurementInit: true, skAdNetworkItems: ['cstr6suwn9.skadnetwork'] }]] };
};
