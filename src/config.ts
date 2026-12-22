import { Platform } from 'react-native';
/** 비밀 키는 앱에 넣지 않는다. 아래 값은 모두 공개되어도 되는 값이다. */
/** 웹 버전은 서버가 화면까지 함께 제공하므로 같은 주소를 쓴다 */
const sameOrigin = process.env.EXPO_PUBLIC_WEB === '1' && Platform.OS === 'web' ? globalThis.location?.origin ?? '' : '';
export const config = {
  api: (process.env.EXPO_PUBLIC_API_URL || sameOrigin).replace(/\/$/, ''),
  /** 무료 하루 횟수. 서버의 FREE_LIMIT과 같아야 한다 */
  free: Number(process.env.EXPO_PUBLIC_FREE_LIMIT ?? 3),
  sample: process.env.EXPO_PUBLIC_WEB === '1' || process.env.EXPO_PUBLIC_DEMO === '1',
  rcIos: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
  rcAndroid: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
  demo: process.env.EXPO_PUBLIC_DEMO === '1',
  entitlement: 'plus',
};
