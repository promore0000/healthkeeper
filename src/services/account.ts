/** 원하는 사람만 쓰는 로그인과 백업. 로그인하지 않으면 아무것도 보내지 않는다 */
import { Platform } from 'react-native'; import AsyncStorage from '@react-native-async-storage/async-storage'; import * as WebBrowser from 'expo-web-browser'; import { CryptoDigestAlgorithm, CryptoEncoding, digestStringAsync, getRandomBytes } from 'expo-crypto';
import { create } from 'zustand'; import { createJSONStorage, persist } from 'zustand/middleware'; import { config } from '../config'; import { uid, useStore } from '../store'; import { build, flat, isSample, KEYS, merge, pack, prints, same, SAMPLE, suspicious, type Prints } from '../lib/sync'; import { ApiError } from './apiError'; import { loadToken, saveToken } from './session';
type Bag = Record<string, unknown>; type State = '' | 'busy' | 'off' | 'error' | 'out';
export type Way = 'kakao' | 'naver' | 'google';
export const WAYS: { id: Way; name: string }[] = [{ id: 'kakao', name: '카카오' }, { id: 'naver', name: '네이버' }, { id: 'google', name: 'Google' }];
export const wayName = (w: Way) => WAYS.find(x => x.id === w)!.name;
interface Acct { /** 서버가 받을 수 있는 로그인 */ ways: Way[]; /** 마지막에 로그인한 곳. 로그아웃해도 남겨서 다음에 알려 준다 */ last: Way | ''; email: string; rev: number; at: number; base: Prints; /** 기록 쪽의 syncMark와 같아야 base를 믿는다 */ mark: string; /** 더 새로운 앱이 넣은 값. 모르는 것도 지우지 않고 돌려보낸다 */ extra: Bag; /** 백업에 샘플 기록이 올라가 있다. 다음에 내 기록으로 통째로 바꾼다 */ over: boolean; state: State; note: string }
const EMPTY = { email: '', rev: 0, at: 0, base: {}, mark: '', extra: {}, over: false, state: '' as State, note: '' };
export const useAccount = create<Acct>()(persist((): Acct => ({ ways: [], last: '', ...EMPTY }), { name: 'harukkini-account', version: 1, storage: createJSONStorage(() => AsyncStorage), partialize: ({ ways: _w, state: _s, note: _n, ...a }) => a as Acct }));
const web = Platform.OS === 'web'; const device = Platform.OS === 'android' ? 'Android' : Platform.OS === 'ios' ? 'iPhone' : '웹'; let token: string | null = null;
export const signedIn = () => !!token && !!useAccount.getState().email;
class Conflict extends Error {}
async function req<T>(method: 'GET' | 'POST' | 'DELETE', path: string, body?: unknown, t = token): Promise<T> {
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 70000);
  try {
    const r = await fetch(config.api + path, { method, signal: ctl.signal, headers: { 'content-type': 'application/json', 'x-user-id': useStore.getState().userId, ...(t && { authorization: 'Bearer ' + t }) }, body: body ? JSON.stringify(body) : undefined });
    if (r.status === 409) throw new Conflict(); const j = await r.json().catch(() => ({}));
    if (r.status === 401 && t) { if (t === token) { token = null; await saveToken(null).catch(() => {}); useAccount.setState({ state: 'out' }); } throw new ApiError('server', '다시 로그인해 주세요.'); }
    if (!r.ok) throw new ApiError('server', j.error ?? '잠시 후 다시 시도해 주세요.'); return j as T;
  } catch (e) { if (e instanceof ApiError || e instanceof Conflict) throw e; throw new ApiError('offline', '연결이 원활하지 않아요. 인터넷 상태를 확인해 주세요.'); } finally { clearTimeout(timer); }
}
/* ───── 맞추기 ───── */
type Pull = { rev: number; at?: number; same?: boolean; data?: Bag };
const extraOf = (d: Bag) => Object.fromEntries(Object.entries(d).filter(([k]) => !KEYS.includes(k)));
/** mode: merge 양쪽을 합친다, take 백업 기록으로 바꾼다, give 이 기기의 기록으로 백업을 바꾼다 */
async function round(mode: 'merge' | 'take' | 'give') {
  for (let n = 0; n < 4; n++) {
    const a = useAccount.getState(), trust = !!a.mark && a.mark === useStore.getState().syncMark;
    const got = await req<Pull>('GET', `/v1/backup?rev=${trust && mode === 'merge' ? a.rev : 0}`);
    if (got.data && isSample(got.data.profile)) mode = 'give'; else if (got.data && useAccount.getState().over) mode = 'merge'; // 잘못 올라간 샘플은 내 기록으로 바꾸고, 그사이 다른 기기가 올린 진짜 기록은 덮지 않고 합친다
    // 기다리는 동안 적은 것까지 담기도록 기록은 답을 받은 뒤에 읽는다
    const s = useStore.getState(), local = flat(pack(s as unknown as Bag)), mine = prints(local); if (!signedIn()) return;
    const mark = s.syncMark || uid(); let base = trust && !suspicious(a.base, mine) ? a.base : {}, all = local, extra = a.extra;
    if (got.same && same(base, mine)) return void useAccount.setState({ at: got.at ?? a.at });
    if (got.same && !Object.keys(base).length) { useAccount.setState({ rev: 0, mark: '' }); continue; }
    if (got.data) {
      const theirs = flat(got.data), seen = prints(theirs); extra = extraOf(got.data);
      if (mode === 'take') all = theirs; else if (mode === 'merge') all = merge(base, local, theirs, trust ? 'local' : 'remote');
      const now = prints(all); if (!same(now, mine)) s.set({ ...build(all, mode === 'take' ? {} : (s as unknown as Bag)), syncMark: mark } as never); else if (s.syncMark !== mark) s.set({ syncMark: mark });
      base = now; if (same(now, seen)) return void useAccount.setState({ rev: got.rev, at: got.at ?? Date.now(), base: now, mark, extra });
    } else if (s.syncMark !== mark) s.set({ syncMark: mark });
    if (!all.profile) return; // 처음 설정을 마치기 전에는 올릴 것이 없다
    try { const w = await req<{ rev: number; at: number }>('POST', '/v1/backup', { base: got.rev, device, data: { ...extra, ...build(all), v: 1 } }); return void useAccount.setState({ rev: w.rev, at: w.at, base: prints(all), mark, extra }); }
    catch (e) { if (!(e instanceof Conflict)) throw e; /* 다른 기기가 먼저 올렸다. 다시 받아 합친다 */ if (mode === 'take') mode = 'merge'; }
  }
  throw new ApiError('server', '다른 기기와 맞추는 중이에요. 잠시 후 다시 해주세요.');
}
let chain: Promise<unknown> = Promise.resolve();
/** 한 번에 하나씩만 맞춘다. 실패해도 기록은 휴대폰에 그대로 있다 */
export function sync(mode: 'merge' | 'take' | 'give' = 'merge'): Promise<boolean> {
  const p = chain.then(async () => {
    // 샘플 기록이 내 백업에 섞이지 않게 한다. 샘플이면 오늘 화면에 그만 보기가 나온다
    if (isSample(useStore.getState().profile) && useStore.getState().syncMark !== SAMPLE) useStore.getState().set({ syncMark: SAMPLE });
    if (!signedIn() || useStore.getState().syncMark === SAMPLE) return false; const over = useAccount.getState().over; useAccount.setState({ state: 'busy' });
    try { await round(over ? 'give' : mode); if (over && useStore.getState().profile) useAccount.setState({ over: false }); if (signedIn()) useAccount.setState({ state: '', note: '' }); return true; }
    catch (e) { if (useAccount.getState().state !== 'out') useAccount.setState({ state: e instanceof ApiError && e.code === 'offline' ? 'off' : 'error', note: e instanceof Error ? e.message : '' }); return false; }
  }); chain = p; return p;
}
/** 샘플을 끝낼 때. 예전 버전이 샘플을 백업했다면 다시 받아 오지 않고 내 기록으로 덮는다 */
export const leaveSample = () => { const a = useAccount.getState(); if (a.email && (a.rev > 0 || a.mark === SAMPLE)) useAccount.setState({ over: true, rev: 0, at: 0, base: {}, mark: '', extra: {} }); };
let timer: ReturnType<typeof setTimeout> | undefined;
/** 기록이 바뀌면 잠시 모았다가 올린다 */
export const later = (ms = 20000) => { if (!signedIn()) return; clearTimeout(timer); timer = setTimeout(() => void sync(), ms); };
export const flush = () => { if (timer) { clearTimeout(timer); timer = undefined; void sync(); } };
export const syncChanged = (n: object, o: object) => KEYS.some(k => (n as Bag)[k] !== (o as Bag)[k]);
export async function initAccount() { if (config.demo) return; if (!useAccount.persist.hasHydrated()) await useAccount.persist.rehydrate(); token = await loadToken(); const a = useAccount.getState(); if (a.email && !token) useAccount.setState({ state: 'out' }); }
/* ───── 로그인 ───── */
const url64 = (s: string) => s.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); const VERIFIER = 'harukkini-login';
const WHY: Record<string, string> = { late: '로그인 시간이 지났어요. 다시 해주세요.', google: '로그인을 확인하지 못했어요. 잠시 후 다시 해주세요.' };
export type Login = { token: string; email: string; userId: string; isNew: boolean; way?: Way; backup: { rev: number; at: number; device: string } | null };
const finish = (ticket: string, verifier: string) => req<Login>('POST', '/v1/auth/finish', { ticket, verifier }, null);
/** Google 창을 열어 로그인한다. 그만두면 null. 웹은 페이지가 넘어갔다가 돌아오므로 returned()가 이어받는다 */
export async function login(way: Way): Promise<Login | null> {
  const verifier = Array.from(getRandomBytes(32), b => b.toString(16).padStart(2, '0')).join(''); const challenge = url64(await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, { encoding: CryptoEncoding.BASE64 }));
  const { url } = await req<{ url: string }>('POST', '/v1/auth/start', { challenge, to: web ? 'web' : 'app', agreed: true, way }, null);
  if (web) { localStorage.setItem(VERIFIER, verifier); location.assign(url); return new Promise(() => {}); }
  const r = await WebBrowser.openAuthSessionAsync(url, 'harukkini://login'); if (r.type !== 'success') return null;
  const q = (k: string) => new RegExp(`[?&]${k}=([A-Za-z0-9_-]+)`).exec(r.url)?.[1], error = q('error'), ticket = q('ticket'); if (error === 'cancel') return null; if (error || !ticket) throw new ApiError('server', WHY[error ?? ''] ?? WHY.google); return finish(ticket, verifier);
}
/** 웹에서 Google에 다녀온 뒤. 다녀온 것이 아니면 null */
export async function returned(): Promise<Login | null> {
  if (!web) return null; const m = /^#login=([A-Za-z0-9_-]*)(?:&error=(\w+))?$/.exec(location.hash); if (!m) return null;
  history.replaceState(null, '', location.pathname + location.search); const verifier = localStorage.getItem(VERIFIER); localStorage.removeItem(VERIFIER); // 홈 화면 앱은 로그인하러 나간 사이 꺼졌다 켜질 수 있어 오래 남는 곳에 둔다
  if (m[2] === 'cancel') return null; if (m[2] || !m[1] || !verifier) throw new ApiError('server', WHY[m[2] ?? 'late'] ?? WHY.google); return finish(m[1], verifier);
}
/** 로그인을 마무리한다. 이 기기의 번호를 계정의 번호로 바꾼다 */
export async function enter(l: Login, mode: 'merge' | 'take') {
  await saveToken(l.token); token = l.token; const way = l.way ?? 'google'; useAccount.setState({ ...EMPTY, last: way, email: l.email || `${wayName(way)} 계정` }); useStore.getState().set({ userId: l.userId, syncMark: '' }); return sync(l.backup ? mode : 'merge');
}
export const drop = (l: Login) => req('POST', '/v1/auth/logout', {}, l.token).catch(() => {});
/** 이 기기에서만 나간다. 기록은 남기고, 커뮤니티와 모임방에 쓰던 번호는 새로 바꾼다 */
async function leave() { clearTimeout(timer); timer = undefined; token = null; await saveToken(null).catch(() => {}); useAccount.setState(EMPTY); useStore.getState().set({ userId: uid(), syncMark: '', rooms: [], nick: '', communityOk: false, blocked: [], voice: { ...useStore.getState().voice, sent: false } }); }
export async function logout() { await sync(); const t = token; if (t) await req('POST', '/v1/auth/logout', {}, t).catch(() => {}); await leave(); }
/** 계정과 백업을 서버에서 지운다. 지우지 못하면 오류를 던지고 아무것도 바꾸지 않는다 */
export async function removeAccount() { await chain; await req('DELETE', '/v1/account'); await leave(); }
