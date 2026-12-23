import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { create } from 'zustand';
import { config } from '../config';
import { useStore } from '../store';
import type { Food, Slot } from '../lib/types';
import { call } from './api';
import { photoUri, pickPhoto, removePhoto } from './photos';
export type TopicId = 'meal' | 'workout' | 'recipe' | 'worry' | 'free';
export type Care = 'self' | 'eat' | 'extreme';
type PostFood = Omit<Food, 'id' | 'source'>;
export interface PostItem { id: string; author: string; nick: string; tag: number; topic: TopicId; body: string; ask: number | null; meal: { slot: Slot; foods: PostFood[] } | null; workout: { name: string; minutes: number } | null; photo: boolean; ratio: number | null; takes: number; hearts: number; liked: boolean; comments: number; mine: boolean; created: string }
export interface CommentItem { id: string; author: string; nick: string; tag: number; body: string; mine: boolean; /** 글쓴이의 댓글 */ writer: boolean; created: string }
export interface Me { nick: string; tag: number; author: string }
interface Draft { topic: TopicId; body: string; ask: number | null; image: string }
const V = '/v1/community';
export const postPhoto = (id: string) => `${config.api}${V}/photo/${id}`;
/** 이 기기가 서버에 연결되어 있어야 쓸 수 있다. 미리보기에서는 빈 화면을 보여 준다 */
export const online = () => !config.demo && !!config.api;
export const emptyDraft = (): Draft => ({ topic: 'free', body: '', ask: null, image: '' });
/** 보고 있는 목록과 쓰던 글. 글 화면에서 응원하거나 지우면 목록도 함께 바뀐다. 기기에 저장하지 않는다 */
export const useFeed = create<{ topic: TopicId | ''; mine: boolean; items: PostItem[] | null; next: string | null; me: Me | null; msg: string; more: boolean; at: number; draft: Draft; fresh: string }>(() => ({ topic: '', mine: false, items: null, next: null, me: null, msg: '', more: false, at: 0, draft: emptyDraft(), fresh: '' }));
const F = useFeed; let turn = 0; /** 서버에 마지막으로 알린 차단 목록. 앱을 켠 뒤 처음에는 늘 알린다 */ let sent: string | null = null;
const path = (before?: string | null) => { const { topic, mine } = F.getState(); return `${V}?topic=${topic}${mine ? '&mine=1' : ''}${before ? `&before=${before}` : ''}`; };
interface Page { items: PostItem[]; next: string | null; me: Me | null }
export const community = {
  async load() {
    const n = ++turn; if (!online()) { F.setState({ items: [], next: null, msg: '', at: Date.now() }); return; }
    try {
      // 차단은 기기에 저장한 목록이 기준이다. 바뀌었으면 서버에 먼저 알린다
      const b = [...useStore.getState().blocked].sort().join(); if (b !== sent) { await call(`${V}/blocks`, { authors: b ? b.split(',') : [] }); sent = b; }
      let r = await call<Page>(path()); const st = useStore.getState();
      // 동의한 사람인데 서버에 별명이 없으면 다시 알려 준다
      if (!r.me && st.communityOk && st.nick) try { r = { ...r, me: await call<Me>(`${V}/me`, { nick: st.nick, agree: true }) }; } catch { st.set({ communityOk: false }); }
      if (n === turn) F.setState({ items: r.items, next: r.next, me: r.me, msg: '', more: false, at: Date.now() });
    } catch (e) { if (n === turn) F.setState(s => ({ items: s.items ?? [], msg: e instanceof Error ? e.message : '불러오지 못했어요.', more: false })); }
  },
  async more() {
    const s = F.getState(); if (!s.next || s.more || !s.items) return; const n = turn; F.setState({ more: true });
    try { const r = await call<Page>(path(s.next)); if (n === turn) F.setState(x => ({ items: [...(x.items ?? []), ...r.items.filter(p => !x.items?.some(y => y.id === p.id))], next: r.next, more: false })); } catch { if (n === turn) F.setState({ more: false }); }
  },
  pick(topic: TopicId | '', mine = false) { F.setState({ topic, mine, items: null, next: null, msg: '' }); return this.load(); },
  async join(nick: string) { const me = await call<Me>(`${V}/me`, { nick, agree: true }); useStore.getState().set({ nick: me.nick, communityOk: true }); F.setState(s => ({ me, items: s.items?.map(p => (p.mine ? { ...p, nick: me.nick, tag: me.tag } : p)) ?? null })); return me; },
  open: (id: string) => call<{ post: PostItem; comments: CommentItem[] }>(`${V}/post/${id}`),
  add: (b: { topic: TopicId; body: string; ask: number | null; image?: string; meal?: { slot: Slot; foods: PostFood[] }; workout?: { name: string; minutes: number } }) => call<{ post?: PostItem; note?: string; care?: Care }>(V, b),
  comment: (id: string, body: string) => call<{ comments?: CommentItem[]; care?: Care }>(`${V}/post/${id}/comments`, { body }),
  heart: (id: string, on: boolean) => call(`${V}/post/${id}/heart`, { on }),
  took: (id: string) => call(`${V}/post/${id}/take`, {}),
  report: (kind: 'post' | 'comment', id: string, reason: string) => call(`${V}/${kind}/${id}/report`, { reason }),
  remove: (kind: 'post' | 'comment', id: string) => call(`${V}/${kind}/${id}`, undefined, undefined, 'DELETE'),
  /** 모든 기록 삭제에서 부른다 */
  removeAll: async () => { if (online()) await call(V, undefined, undefined, 'DELETE'); sent = null; F.setState({ topic: '', mine: false, items: null, next: null, me: null, draft: emptyDraft(), fresh: '', at: 0 }); },
};
export const patchPost = (id: string, f: (p: PostItem) => PostItem) => F.setState(s => ({ items: s.items?.map(p => (p.id === id ? f(p) : p)) ?? null }));
export const dropPosts = (f: (p: PostItem) => boolean) => F.setState(s => ({ items: s.items?.filter(p => !f(p)) ?? null }));
/** 긴 쪽을 1080으로 줄인다. 새로 만든 파일이라 촬영 위치 같은 정보는 남지 않는다. 서버는 700KB까지 받는다 */
async function shrink(uri: string) {
  for (const [max, q] of [[1080, 0.72], [900, 0.6], [640, 0.5]]) {
    const src = await ImageManipulator.manipulate(uri).renderAsync(); const ctx = ImageManipulator.manipulate(uri);
    if (Math.max(src.width, src.height) > max) ctx.resize(src.width >= src.height ? { width: max } : { height: max });
    const o = await (await ctx.renderAsync()).saveAsync({ compress: q, format: SaveFormat.JPEG, base64: true }); const b = (o.base64 ?? '').replace(/^data:[^,]+,/, ''); if (b.length < 940000) return b;
  }
  throw new Error('사진이 너무 커요.');
}
export const photoFromRecord = (p: string) => shrink(photoUri(p));
export async function photoForPost(from: 'camera' | 'library'): Promise<string | null | 'denied'> { const r = await pickPhoto(from); if (!r || r === 'denied') return r; removePhoto(r.saved); return r.base64; }

/** 날마다 하나씩 돌아가는 키피의 질문. 몸무게, 먹은 양, 굶기를 묻지 않는다. 글에 번호가 저장되므로 순서를 바꾸지 말고 뒤에만 더한다 */
export const ASKS: { q: string; topic: TopicId; hint: string }[] = [
  { q: '오늘 먹은 것 중에\n제일 맛있던 건?', topic: 'meal', hint: '김치찌개에 두부를 듬뿍 넣었더니...' },
  { q: '요즘 자주 걷는\n길이 있나요?', topic: 'workout', hint: '집 앞 천변 길이요. 해 질 때 걸으면...' },
  { q: '5분이면 되는\n한 끼를 알려 주세요', topic: 'recipe', hint: '달걀 두 개랑 두부만 있으면...' },
  { q: '운동 가기 싫은 날,\n어떻게 하세요?', topic: 'worry', hint: '일단 운동화만 신어 봐요. 그러면...' },
  { q: '운동할 때 듣는\n노래는요?', topic: 'free', hint: '요즘은 이 노래만 들으면 발이...' },
  { q: '냉장고에 늘 있는\n재료는 뭐예요?', topic: 'recipe', hint: '두부, 달걀, 그리고...' },
  { q: '오늘 나를 칭찬한다면\n뭐라고 할래요?', topic: 'free', hint: '바쁜데도 점심을 잘 챙겨 먹었어요' },
  { q: '제일 좋아하는\n운동은 뭐예요?', topic: 'workout', hint: '필라테스요. 끝나고 나면...' },
  { q: '비 오는 날엔\n뭘 먹나요?', topic: 'meal', hint: '저는 칼국수요. 바지락 넣고...' },
  { q: '밤에 출출할 때\n뭐가 좋을까요?', topic: 'worry', hint: '따뜻한 우유나 바나나가...' },
  { q: '자신 있는\n샐러드 소스는?', topic: 'recipe', hint: '올리브유, 레몬, 꿀 조금이면...' },
  { q: '오늘 몸을 움직인\n순간이 있었나요?', topic: 'workout', hint: '지하철 대신 한 정거장 걸었어요' },
  { q: '도시락을 싼다면\n꼭 넣는 반찬은?', topic: 'meal', hint: '달걀말이요. 식어도 맛있어서...' },
  { q: '처음 운동하는 친구에게\n한마디 한다면?', topic: 'workout', hint: '무게보다 자세부터 천천히...' },
];
export const askOfDay = (ymd: string) => Math.floor(Date.parse(ymd) / 864e5) % ASKS.length;
