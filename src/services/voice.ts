import { Platform } from 'react-native';
import { create } from 'zustand';
import app from '../../app.json';
import { useStore } from '../store';
import { call } from './api';
import { online } from './community';
export type VoiceKind = 'bad' | 'want' | 'good';
export type VoiceState = 'new' | 'seen' | 'doing' | 'done' | 'hold';
export interface VoiceItem { id: string; kind: VoiceKind; body: string; state: VoiceState; reply: string | null; replied: string | null; created: string }
export interface VoiceNews { id: string; title: string; body: string; people: number; created: string }
const V = '/v1/voice'; const device = `${Platform.OS === 'web' ? '웹' : Platform.OS === 'ios' ? 'iPhone' : 'Android'} ${app.expo.version}`;
/** 내가 보낸 의견과 바뀐 점. 기기에는 저장하지 않는다. 쓰던 글은 화면을 나가도 남겨 둔다 */
export const useVoice = create<{ mine: VoiceItem[] | null; news: VoiceNews[]; msg: string; at: number; kind: VoiceKind; draft: string }>(() => ({ mine: null, news: [], msg: '', at: 0, kind: 'bad', draft: '' }));
const mark = (p: Partial<ReturnType<typeof useStore.getState>['voice']>) => { const s = useStore.getState(); s.set({ voice: { ...s.voice, ...p } }); };
export const voice = {
  mark,
  async load(force = true) {
    if (!online()) return void useVoice.setState({ mine: [], msg: '', at: Date.now() }); if (!force && Date.now() - useVoice.getState().at < 18e5) return;
    try { const r = await call<{ mine: VoiceItem[]; news: VoiceNews[] }>(V); useVoice.setState({ ...r, msg: '', at: Date.now() }); } catch (e) { useVoice.setState(s => ({ mine: s.mine, msg: e instanceof Error ? e.message : '불러오지 못했어요.' })); }
  },
  async send(kind: VoiceKind, body: string) { const r = await call<{ mine?: VoiceItem[]; care?: 'self' }>(V, { kind, body, device }); if (r.mine) { useVoice.setState({ mine: r.mine, draft: '' }); mark({ sent: true }); } return r; },
  async remove(id: string) { await call(`${V}/${id}`, undefined, undefined, 'DELETE'); useVoice.setState(s => ({ mine: s.mine?.filter(x => x.id !== id) ?? null })); },
  /** 모든 기록 삭제에서 부른다 */
  async removeAll() { if (online()) await call(V, undefined, undefined, 'DELETE'); useVoice.setState({ mine: null, news: [], at: 0, draft: '' }); },
};
const after = (t: string | null, x: number) => !!t && Date.parse(t) > x;
/** 휴대폰 시계가 서버보다 늦어도 같은 창이 다시 뜨지 않게, 지금까지 온 것 가운데 가장 늦은 시각을 쓴다 */
export const latest = () => { const { mine, news } = useVoice.getState(); return Math.max(Date.now(), ...news.map(n => Date.parse(n.created)), ...(mine ?? []).map(x => (x.replied ? Date.parse(x.replied) : 0))); };
/** 아직 읽지 않은 답장 */
export const unread = (mine: VoiceItem[] | null, seen: number) => mine?.filter(x => x.reply && after(x.replied, seen)).length ?? 0;
export type Pop = { type: 'hello' } | { type: 'reply'; item: VoiceItem } | { type: 'news'; item: VoiceNews };
/** 오늘 화면에 띄울 창. 같은 것은 한 번만 띄운다. 기록을 이틀 해 본 뒤에 처음 인사하고, 답장과 바뀐 점은 새로 생겼을 때만 알린다 */
export function popFor(o: { days: number; mine: VoiceItem[] | null; news: VoiceNews[]; seen: number; pop: number; hello: boolean; off: boolean }): Pop | null {
  const last = Math.max(o.seen, o.pop); const item = o.mine?.find(x => x.reply && after(x.replied, last)); if (item) return { type: 'reply', item };
  if (o.off) return null; if (!o.hello) return o.days >= 2 && !o.seen ? { type: 'hello' } : null;
  const n = o.news.find(x => after(x.created, last)); return n ? { type: 'news', item: n } : null;
}
