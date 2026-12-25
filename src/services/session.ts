/** 로그인 표는 휴대폰의 보안 저장소에, 웹에서는 이 브라우저에 둔다 */
import { Platform } from 'react-native'; import * as Secure from 'expo-secure-store';
const KEY = 'harukkini-session'; const web = Platform.OS === 'web';
export const loadToken = async (): Promise<string | null> => { try { return web ? localStorage.getItem(KEY) : await Secure.getItemAsync(KEY); } catch { return null; } };
export const saveToken = async (t: string | null) => { if (web) { if (t) localStorage.setItem(KEY, t); else localStorage.removeItem(KEY); } else if (t) await Secure.setItemAsync(KEY, t); else await Secure.deleteItemAsync(KEY); };
