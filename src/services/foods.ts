import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { config } from '../config';
import { emptyBox, getBox, putBox, type Box } from '../lib/quick';
import type { Food } from '../lib/types';
import { useStore } from '../store';
// 무료 서버는 쉬다가 깨어나는 데 1분쯤 걸린다. 그동안은 응답이 없거나 502, 503, 504가 온다.
const WAKE = [502, 503, 504]; const TRY_MS = 25000, GIVE_UP = 80000;
export class FoodError extends Error { constructor(public why: 'offline' | 'server') { super(why); } }
const rest = (ms: number, stop?: AbortSignal) => new Promise<void>(r => { const t = setTimeout(r, ms); stop?.addEventListener('abort', () => { clearTimeout(t); r(); }); });
/** 서버가 깨어날 때까지 다시 묻는다. 인터넷이 끊긴 때(바로 실패)는 세 번만 해 보고 알린다 */
export async function patient(path: string, stop?: AbortSignal, giveUp = GIVE_UP): Promise<unknown> {
  const end = Date.now() + giveUp; let cut = 0, bad = 0;
  for (let i = 0; ; i++) {
    if (stop?.aborted) throw new FoodError('offline');
    const ctl = new AbortController(); const kill = () => ctl.abort(); let late = false; const t = setTimeout(() => { late = true; ctl.abort(); }, Math.min(TRY_MS, Math.max(1000, end - Date.now()))); stop?.addEventListener('abort', kill);
    try {
      const r = await fetch(config.api + path, { signal: ctl.signal, headers: { 'x-user-id': useStore.getState().userId } });
      if (r.ok) return await r.json();
      if (!WAKE.includes(r.status) && ++bad >= 2) throw new FoodError('server');
    } catch (e) { if (e instanceof FoodError) throw e; if (!late && !stop?.aborted && ++cut >= 3) throw new FoodError('offline'); }
    finally { clearTimeout(t); stop?.removeEventListener('abort', kill); }
    if (Date.now() >= end) throw new FoodError('server');
    await rest(Math.min(4000, 800 * (i + 1)), stop);
  }
}
let waking: Promise<boolean> | null = null; let awakeAt = 0;
/** 앱을 켜거나 음식을 찾기 직전에 부른다. 10분 안에 답을 받았으면 다시 묻지 않는다 */
export function wakeServer(): Promise<boolean> {
  if (config.demo || !config.api) return Promise.resolve(false); if (Date.now() - awakeAt < 600000) return Promise.resolve(true);
  return (waking ??= patient('/health').then(() => { awakeAt = Date.now(); return true; }, () => false).finally(() => { waking = null; }));
}

const KEY = 'healthkeeper-foods-v1'; let box: Promise<Box> | null = null;
const load = () => (box ??= AsyncStorage.getItem(KEY).then(x => { const b = x ? JSON.parse(x) as Box : null; return b?.words && b.foods ? b : emptyBox(); }).catch(emptyBox));
const keep = (q: string, foods: Food[]) => { const next = load().then(b => putBox(b, q, foods)); box = next; return next.then(b => AsyncStorage.setItem(KEY, JSON.stringify(b))).catch(() => {}); };
export const savedFoods = async (q: string) => getBox(await load(), q);
/** 검색어도 개인 기록이므로 "모든 기록 삭제"를 하면 함께 지운다 */
export const clearFoods = () => { box = Promise.resolve(emptyBox()); return AsyncStorage.removeItem(KEY).catch(() => {}); };
useStore.subscribe((n, o) => { if (o.profile && !n.profile) clearFoods(); });
export async function findFoods(q: string, stop?: AbortSignal): Promise<Food[] & { hint?: string }> {
  if (config.demo || !config.api) return [];
  const r = (await patient('/v1/foods?q=' + encodeURIComponent(q.trim()), stop)) as { foods?: Food[]; hint?: string }; const foods: Food[] & { hint?: string } = r.foods ?? []; if (r.hint) foods.hint = String(r.hint).slice(0, 30); awakeAt = Date.now();
  if (foods.length) await keep(q, foods); return foods;
}
/** wait 찾는 중, slow 2초 넘게 걸림, saved 연결이 안 되어 보관한 결과를 보여줌, fail 보여줄 것도 없음 */
export type Search = { pub: Food[]; state: 'idle' | 'wait' | 'slow' | 'done' | 'saved' | 'fail'; why?: FoodError['why']; /** 서버가 고쳐서 찾은 말 */ hint?: string; retry: () => void };
/** 식약처 자료에서 찾기. 보관한 결과를 먼저 보여주고, 입력을 멈추면 서버에 묻는다 */
export function usePublic(q: string): Search {
  const key = q.trim(); const [x, set] = useState<Omit<Search, 'retry'>>({ pub: [], state: 'idle' }); const [n, setN] = useState(0);
  useEffect(() => {
    if (key.length < 2 && !/^[가-힣]$/.test(key)) { set({ pub: [], state: 'idle' }); return; }
    const stop = new AbortController(); let old: Food[] = [], end = false; set({ pub: [], state: 'wait' });
    savedFoods(key).then(f => { old = f; if (!stop.signal.aborted && !end && f.length) set(s => ({ ...s, pub: f })); });
    const slow = setTimeout(() => set(s => (s.state === 'wait' ? { ...s, state: 'slow' } : s)), 2300);
    const t = setTimeout(() => findFoods(key, stop.signal).then(f => { if (!stop.signal.aborted) set({ pub: f.length ? f : old, state: 'done', hint: f.length ? f.hint : undefined }); })
      .catch(e => { if (!stop.signal.aborted) set({ pub: old, state: old.length ? 'saved' : 'fail', why: e instanceof FoodError ? e.why : 'server' }); }).finally(() => { end = true; clearTimeout(slow); }), 300);
    return () => { stop.abort(); clearTimeout(t); clearTimeout(slow); };
  }, [key, n]);
  return { ...x, retry: useCallback(() => setN(v => v + 1), []) };
}
