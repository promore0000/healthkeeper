import { Platform } from 'react-native';
/** 비밀 키는 앱에 넣지 않는다. 아래 값은 모두 공개되어도 되는 값이다. */
/** 웹 버전은 서버가 화면까지 함께 제공하므로 같은 주소를 쓴다 */
const sameOrigin = process.env.EXPO_PUBLIC_WEB === '1' && Platform.OS === 'web' ? globalThis.location?.origin ?? '' : '';
export const config = {
  api: (process.env.EXPO_PUBLIC_API_URL || sameOrigin).replace(/\/$/, ''),
  /** 무료 하루 횟수. 앱이 켜질 때 서버의 FREE_LIMIT 값으로 바뀐다 */
  free: Number(process.env.EXPO_PUBLIC_FREE_LIMIT ?? 3),
  sample: process.env.EXPO_PUBLIC_WEB === '1' || process.env.EXPO_PUBLIC_DEMO === '1',
  rcIos: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
  rcAndroid: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
  demo: process.env.EXPO_PUBLIC_DEMO === '1',
  entitlement: 'plus',
  /** Gemini 무료 API: 개인 기록을 보내지 않고, 만 18세 이상만 쓴다. 서버의 제공사와 같아야 한다. */
  freeAi: process.env.EXPO_PUBLIC_AI === 'gemini',
  /** Plus에서 유료 AI로 내 기록을 보고 답한다. 서버에 GEMINI_PAID_KEY를 넣은 뒤에만 켠다 */
  plusAi: process.env.EXPO_PUBLIC_PLUS_AI === '1',
  plusLimit: 30,
  aiName: process.env.EXPO_PUBLIC_AI === 'gemini' ? 'Google Gemini' : 'Anthropic',
  minAge: process.env.EXPO_PUBLIC_AI === 'gemini' ? 18 : 14,
};
