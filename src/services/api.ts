import { config } from '../config';
import { useStore } from '../store';
import { demoApi } from './demo';
import type { AiReport, ChatMsg, CoachReply, Food } from '../lib/types';
import { ApiError } from './apiError'; import { useAccount } from './account';
export { ApiError };
export async function call<T>(path: string, body?: unknown, onText?: (t: string) => void, method?: 'DELETE'): Promise<T> {
  if (config.demo) return demoApi(path, body, onText, method) as Promise<T>;
  if (!config.api) throw new ApiError('offline', '서버가 아직 연결되지 않았어요.');
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 60000);
  try {
    const r = await fetch(config.api + path, { method: method ?? (body ? 'POST' : 'GET'), signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-user-id': useStore.getState().userId, ...(config.claude && { 'x-ai': 'claude' }) }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 429 || r.status === 402) throw new ApiError('quota', (await r.json().catch(() => ({}))).error ?? '오늘 사용할 수 있는 횟수를 모두 썼어요.', r.status === 402);
    if (!r.ok) throw new ApiError('server', (await r.json().catch(() => ({}))).error ?? '지금은 답을 가져오지 못했어요. 잠시 후 다시 시도해주세요.');
    return await r.json() as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('offline', '연결이 원활하지 않아요. 인터넷 상태를 확인해주세요.');
  } finally { clearTimeout(t); }
}
export interface AiFood extends Omit<Food, 'id' | 'source'> { guess: boolean }
export interface AiWorkout { name: string; minutes: number; met: number }
export const api = {
  meal: (p: { text?: string; image?: string; before?: string }) => call<{ foods: AiFood[]; note: string }>('/v1/meal', p),
  workout: (text: string) => call<{ items: AiWorkout[] }>('/v1/workout', { text }),
  coach: (messages: Pick<ChatMsg, 'role' | 'text'>[], context: string, onText?: (t: string) => void) => call<CoachReply>('/v1/coach', { messages, context }, onText),
  flag: (p: { kind: string; reason: string; text: string }) => call<{ ok: boolean }>('/v1/ai-report', p),
  report: (context: string) => call<Omit<AiReport, 'week'>>('/v1/report', { context }),
  foods: async (q: string): Promise<Food[]> => (config.demo || !config.api ? [] : (await call<{ foods: Food[] }>('/v1/foods?q=' + encodeURIComponent(q))).foods),
};
/** 하루 횟수는 서버 설정을 따른다. 실패하면 앱에 든 값을 쓴다 */
export async function loadLimits() {
  if (config.demo || !config.api) return;
  try { const h = await (await fetch(config.api + '/health')).json(), l = h.limits; if (l?.free > 0) config.free = l.free; if (l?.plus > 0) config.plusLimit = l.plus; if (Number.isInteger(l?.ad)) config.adMax = l.ad; useAccount.setState({ ways: Array.isArray(h.logins) ? [...h.logins, ...(Array.isArray(h.trial) && typeof location !== 'undefined' ? h.trial.filter((k: string) => (location.search + location.hash).toLowerCase().includes(k)) : [])] : h.login === true ? ['google'] : [] }); } catch { /* 오프라인 */ }
}
