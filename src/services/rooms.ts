import { Platform, Share } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { config } from '../config';
import { dayScore, showCode, type BattleKind, type BattleMode, type DayValue } from '../lib/battle';
import { addDays, range, ymd } from '../lib/date';
import { dayStat, useStore, waterGoalOn } from '../store';
import { call } from './api';
import { ApiError } from './apiError';
export type Sticker = 'clap' | 'star' | 'water' | 'walk' | 'rest' | 'heart';
export interface Battle { id: string; kind: BattleKind; mode: BattleMode; start: string; finish: string; state: 'run' | 'count' | 'done'; mine: boolean; players: { id: string; team: number | null; v: number }[] }
/** days: 날짜 → [기록함, 운동함, 물 마심] */
export interface Member { id: string; nick: string; color: string; me: boolean; host: boolean; reported: boolean; days: Record<string, [boolean, boolean, boolean]> }
export interface RoomInfo { id: string; name: string; color: string; code: string; host: boolean; today: string; members: Member[]; cheers: { from: string; to: string; sticker: Sticker }[]; battle: Battle | null; last: Battle | null }
export interface RoomCard { id: string; name: string; color: string; nick: string; people: { color: string; me: boolean; logged: boolean }[]; battles: { id: string; kind: BattleKind; mode: BattleMode; start: string; finish: string; state: Battle['state']; joined: boolean }[] }
export interface Peek { id: string; name: string; color: string; count: number; joined: boolean }
const R = '/v1/rooms'; const go = <X>(path = '', body?: unknown, method?: 'DELETE') => { if (config.demo) throw new ApiError('preview', '이 미리보기에서는 모임방을 열 수 없어요.'); return call<X>(R + path, body, undefined, method); };
/** 서버에서 확인한 방 목록을 기기에 맞춰 둔다. 내보내진 방은 여기서 빠진다 */
const keep = (rs: RoomCard[]) => useStore.getState().set({ rooms: rs.map(({ id, name, nick }) => ({ id, name, nick })) });
const list = async () => { const { rooms } = await go<{ rooms: RoomCard[] }>(); keep(rooms); return rooms; };
export const valueOn = (d: string): DayValue => { const s = useStore.getState(); const x = dayStat(s, d); return { logged: x.logged, minutes: x.minutes, steps: s.steps[d] ?? 0, water: x.water, waterGoal: waterGoalOn(s, d) }; };
/** 최근 7일에 기록했는지와 참가한 배틀의 점수만 올린다. 들어간 방이 없으면 서버에 아무것도 보내지 않는다 */
export async function syncRooms(): Promise<RoomCard[]> {
  if (!useStore.getState().rooms.length || config.demo) return [];
  const rooms = await list(); if (!rooms.length) return rooms; const week = range(ymd(), 7);
  const battles = rooms.flatMap(r => r.battles).filter(b => b.joined).map(b => ({ id: b.id, days: Object.fromEntries(week.filter(d => d >= b.start && d <= b.finish).map(d => [d, dayScore(b.kind, valueOn(d))])) }));
  await go('/sync', { days: week.map(d => { const v = valueOn(d); return { day: d, logged: v.logged, moved: v.minutes > 0, water: v.water > 0 }; }), battles });
  const mine = valueOn(ymd()).logged; return rooms.map(r => ({ ...r, people: r.people.map(p => (p.me ? { ...p, logged: mine } : p)) }));
}
const enter = (id: string, name: string, nick: string) => { const s = useStore.getState(); s.set({ nick: s.nick || nick, rooms: [...s.rooms.filter(r => r.id !== id), { id, name, nick }] }); return syncRooms().catch(() => []); };
/** 모든 기록 삭제에서 부른다. 들어간 방이 있는데 서버에 닿지 못하면 오류를 던져 삭제를 멈추게 한다 */
export async function leaveAll() {
  if (config.demo) return; const has = useStore.getState().rooms.length > 0;
  try { await go('', undefined, 'DELETE'); useStore.getState().set({ rooms: [] }); } catch (e) { if (has) throw e; }
}
export const rooms = {
  open: async (id: string) => { await syncRooms(); return go<RoomInfo>('/' + id); },
  look: (id: string) => go<RoomInfo>('/' + id),
  create: async (p: { name: string; color: string; nick: string; mine: string }) => { const r = await go<{ id: string; code: string }>('', p); await enter(r.id, p.name, p.nick); return r.id; },
  peek: (code: string) => go<Peek>('/peek', { code }),
  join: async (p: { code: string; nick: string; color: string }, name: string) => { const { id } = await go<{ id: string }>('/join', p); await enter(id, name, p.nick); return id; },
  leave: async (id: string) => { await go('/' + id, undefined, 'DELETE'); const s = useStore.getState(); s.set({ rooms: s.rooms.filter(r => r.id !== id) }); },
  edit: (id: string, p: { name: string; color: string }) => go(`/${id}/edit`, p),
  me: (id: string, p: { nick: string; color: string }) => go(`/${id}/me`, p),
  renew: (id: string) => go<{ code: string }>(`/${id}/code`, {}),
  kick: (id: string, member: string) => go(`/${id}/kick`, { member }),
  cheer: (id: string, to: string, sticker: Sticker) => go(`/${id}/cheer`, { to, sticker }),
  report: (id: string, member: string | null, reason: string) => go(`/${id}/report`, { member, reason }),
  battle: async (id: string, p: { kind: BattleKind; mode: BattleMode }) => { await go(`/${id}/battle`, p); },
  joinBattle: async (id: string, b: string) => { await go(`/${id}/battle/${b}/join`, {}); },
  quitBattle: (id: string, b: string) => go(`/${id}/battle/${b}/quit`, {}),
  endBattle: (id: string, b: string) => go(`/${id}/battle/${b}`, undefined, 'DELETE'),
};
export const copyCode = (code: string) => Clipboard.setStringAsync(code);
/** 공유 창을 열 수 없는 곳에서는 초대 글을 복사한다. 복사했으면 true */
export async function invite(name: string, code: string): Promise<boolean> {
  const message = `하루끼니 모임방 "${name}"에서 같이 기록해요.\n하루끼니 앱을 열고 함께, 모임방, 초대 코드로 들어가기를 누른 뒤 이 코드를 적어주세요.\n초대 코드: ${showCode(code)}`;
  return sendText(message);
}
/** 공유 창으로 글을 보낸다. 복사로 대신했으면 true */
export async function sendText(message: string): Promise<boolean> {
  if (Platform.OS === 'web' && !globalThis.navigator?.share) { await Clipboard.setStringAsync(message); return true; }
  try { await Share.share({ message }); return false; } catch (e) { if ((e as Error)?.name === 'AbortError') return false; await Clipboard.setStringAsync(message); return true; }
}
/** 남은 날. 오늘이 마지막 날이면 0 */
export const daysLeft = (finish: string, today = ymd()) => { let n = 0; while (n < 8 && addDays(today, n) < finish) n++; return n; };
