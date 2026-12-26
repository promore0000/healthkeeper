import type { MyRoomState, Placed } from '../lib/types';
/** wall 벽에 건다, floor 바닥에 선다, mat 바닥에 깐다, small 바닥이나 가구 위에 올린다 */
export type Place = 'wall' | 'floor' | 'mat' | 'small';
export type WearSpot = keyof MyRoomState['wear'];
export type Kind = 'item' | 'wall' | 'floor' | 'wear' | 'color';
export interface Item {
  id: string; name: string; kind: Kind; price: number;
  place?: Place; /** 방의 짧은 쪽을 1로 본 너비 */ w?: number; /** 높이 나누기 너비. 그림이 오면 그림의 비율을 쓴다 */ r?: number; /** 소품을 올리는 윗면의 높이(물건 높이에 대한 비율, 아래가 0) */ top?: number;
  spot?: WearSpot; /** 색 견본. 그림이 없을 때도 쓴다 */ c: string; /** Plus 이용자가 코인 없이 받는 것. 한 번 받으면 구독이 끝나도 남는다 */ plus?: boolean;
}
const it = (id: string, name: string, price: number, place: Place, w: number, r: number, c: string, top?: number): Item => ({ id, name, kind: 'item', price, place, w, r, c, top });
const pl = (kind: 'wall' | 'floor' | 'color', id: string, name: string, price: number, c: string): Item => ({ id, name, kind, price, c });
const we = (id: string, name: string, price: number, spot: WearSpot, c: string): Item => ({ id, name, kind: 'wear', price, spot, c });
export const ITEMS: Item[] = [
  it('w_window', '구름 창문', 0, 'wall', 0.46, 1, '#A9DDF5'), it('m_rug', '둥근 러그', 0, 'mat', 0.66, 0.32, '#FF9E73'),
  it('f_sofa', '두 사람 소파', 180, 'floor', 0.62, 0.52, '#6FB7E8'), it('f_bed', '포근한 침대', 220, 'floor', 0.62, 0.8, '#C6B3FA'), it('f_table', '둥근 탁자', 90, 'floor', 0.4, 0.5, '#D9A066', 0.76), it('f_shelf', '낮은 책장', 160, 'floor', 0.42, 0.95, '#E0A96D', 0.955),
  it('f_fridge', '동글 냉장고', 200, 'floor', 0.34, 1.9, '#9ADBC0'), it('f_plant', '잎이 큰 화분', 100, 'floor', 0.3, 1.45, '#4E9B6B'), it('f_lamp', '키 큰 조명', 110, 'floor', 0.22, 2.9, '#FFD66B'), it('f_bean', '빈백 의자', 120, 'floor', 0.38, 0.85, '#FFB13B'),
  it('f_rack', '덤벨 거치대', 180, 'floor', 0.5, 0.7, '#5B6470'), it('f_run', '러닝머신', 220, 'floor', 0.5, 1, '#6B7280'), it('f_bike', '실내 자전거', 200, 'floor', 0.44, 1, '#EF6C5B'), it('f_ball', '짐볼', 80, 'floor', 0.3, 1, '#F48FB1'), it('m_yoga', '요가 매트', 70, 'mat', 0.6, 0.3, '#8E9BF0'),
  it('w_clock', '둥근 시계', 70, 'wall', 0.2, 1, '#FFFFFF'), it('w_frame', '사과 액자', 70, 'wall', 0.24, 1.25, '#EF6C5B'), it('w_shelf', '벽 선반', 80, 'wall', 0.46, 0.25, '#D9A066', 0.78), it('w_garland', '삼각 깃발', 60, 'wall', 0.66, 0.26, '#FFC93C'), it('w_neon', '번개 네온', 130, 'wall', 0.24, 1.1, '#D6F56B'), it('w_medal', '메달 걸이', 120, 'wall', 0.36, 0.75, '#FFC93C'),
  it('s_fruit', '과일 바구니', 60, 'small', 0.2, 0.95, '#EF6C5B'), it('s_plant', '꼬마 선인장', 50, 'small', 0.14, 1.35, '#4E9B6B'), it('s_radio', '라디오', 70, 'small', 0.2, 0.75, '#6FB7E8'), it('s_books', '책과 머그잔', 60, 'small', 0.18, 0.9, '#C6B3FA'),
  pl('wall', 'wall_cream', '크림', 0, '#FFE9C7'), pl('wall', 'wall_mint', '민트 줄무늬', 80, '#BFE6D4'), pl('wall', 'wall_sky', '구름 하늘', 90, '#BFE3F7'), pl('wall', 'wall_pink', '분홍 물방울', 80, '#FFD0DB'), pl('wall', 'wall_check', '초록 체크', 90, '#CFE3A8'), pl('wall', 'wall_night', '별밤', 120, '#2D356B'),
  { ...pl('wall', 'wall_sunset', '노을 언덕', 0, '#FFB48A'), plus: true }, { ...pl('wall', 'wall_heart', '하트 벽지', 0, '#F7C6E0'), plus: true },
  pl('floor', 'floor_wood', '나무 바닥', 0, '#E3A869'), pl('floor', 'floor_tile', '체크 타일', 80, '#F3E3CF'), pl('floor', 'floor_carpet', '폭신한 카펫', 80, '#F2A7B5'), pl('floor', 'floor_gym', '운동 매트', 90, '#5C7FA8'), pl('floor', 'floor_stone', '조약돌', 90, '#C9C6D6'), pl('floor', 'floor_grass', '잔디밭', 100, '#8CC96B'),
  { ...pl('floor', 'floor_cloud', '구름 바닥', 0, '#CFE8FA'), plus: true }, { ...pl('floor', 'floor_star', '별빛 바닥', 0, '#4A4E96'), plus: true },
  we('h_cap', '야구 모자', 100, 'head', '#EF6C5B'), we('h_beanie', '방울 털모자', 110, 'head', '#6FB7E8'), we('h_band', '운동 머리띠', 70, 'head', '#FFFFFF'), we('h_chef', '요리사 모자', 130, 'head', '#FFF5E6'),
  we('e_round', '동그란 안경', 80, 'face', '#5B6470'), we('e_sun', '선글라스', 100, 'face', '#17181A'),
  we('b_scarf', '목도리', 90, 'body', '#EF6C5B'), we('b_apron', '앞치마', 110, 'body', '#9ADBC0'), we('b_cape', '망토', 160, 'body', '#EF4F4F'),
  we('d_dumbbell', '꼬마 아령', 80, 'hand', '#6FB7E8'), we('d_bottle', '물병', 70, 'hand', '#A9DDF5'), we('d_flag', '응원 깃발', 80, 'hand', '#FFC93C'),
  pl('color', 'yellow', '기본 노랑', 0, '#FFC21F'), pl('color', 'sky', '하늘', 100, '#4FA8EC'), pl('color', 'pink', '분홍', 100, '#F77E93'), pl('color', 'mint', '민트', 100, '#5CCBA5'), pl('color', 'lilac', '연보라', 100, '#A98BF0'), pl('color', 'orange', '주황', 100, '#FF8A3D'),
];
const BY = new Map(ITEMS.map(i => [i.id, i]));
export const itemOf = (id: string) => BY.get(id);
/** 처음에 받는 물건 두 개 */
export const GIFTS = ['w_window', 'm_rug'];
/** 값이 0인 것은 모두가 처음부터 가지고 있다. Plus로 받는 것은 받은 뒤에만 있다 */
export const has = (owned: string[], id: string) => { const i = BY.get(id); return owned.includes(id) || (i?.price === 0 && !i.plus); };
export const SHELVES: { id: string; name: string; test: (i: Item) => boolean }[] = [
  { id: 'furniture', name: '가구', test: i => i.place === 'floor' || i.place === 'mat' }, { id: 'small', name: '소품', test: i => i.place === 'small' || i.place === 'wall' },
  { id: 'wear', name: '옷', test: i => i.kind === 'wear' }, { id: 'color', name: '캐릭터 색', test: i => i.kind === 'color' }, { id: 'wall', name: '벽지', test: i => i.kind === 'wall' }, { id: 'floor', name: '바닥', test: i => i.kind === 'floor' },
];
export const SPOT: Record<WearSpot, string> = { head: '머리', face: '얼굴', body: '몸', hand: '손' };

// ── 방 안의 자리 계산. 화면과 사진이 같은 식을 쓴다 ──
/** 물건의 자리는 너비 1, 높이 1.8인 칸 안에서 정한다. 화면 비율이 달라도 선반 위의 물건이 어긋나지 않는다 */
export const TALL = 1.8;
/** 벽과 바닥이 만나는 높이 */
export const HORIZON = 0.6;
/** 칸을 화면에 맞춘다. 남는 높이는 벽 위로, 남는 너비는 양옆으로 */
export const frame = (w: number, h: number) => { const u = Math.min(w, h / TALL); return { u, left: (w - u) / 2, top: h - u * TALL, horizon: h - u * TALL * (1 - HORIZON) }; };
export type Ratio = (i: Item) => number;
const own: Ratio = i => i.r ?? 1;
/** 앞에 있을수록 조금 크다 */
const near = (y: number) => 0.9 + 0.2 * Math.min(1, Math.max(0, (y - HORIZON) / (1 - HORIZON)));
export interface Box { item: Item; at: number; x: number; y: number; w: number; h: number; z: number; flip: boolean }
/** y는 벽 물건과 깔개면 한가운데, 나머지는 바닥에 닿는 곳이다 */
export function boxOf(p: Placed, at: number, ratio: Ratio = own): Box | null {
  const item = itemOf(p.id); if (!item?.place) return null;
  const wall = item.place === 'wall', w = (item.w ?? 0.3) * (wall ? 1 : near(p.y)), h = w * ratio(item);
  return { item, at, x: p.x - w / 2, y: p.y * TALL - (wall || item.place === 'mat' ? h / 2 : h), w, h, z: wall ? 0 : item.place === 'mat' ? 1 : 10 + p.y * 100, flip: !!p.flip };
}
/** 가구 위에 올린 소품은 그 가구의 바로 앞에 그린다. 받치던 가구를 치웠거나 그림이 바뀌었으면 여기서 다시 붙이거나 바닥에 내려놓는다 */
export function boxes(items: Placed[], ratio: Ratio = own): Box[] {
  const all = items.map((p, i) => boxOf(itemOf(p.id)?.place === 'small' ? settle(p, items.filter(q => q !== p), ratio) : p, i, ratio)).filter(b => !!b);
  for (const s of all) if (s.item.place === 'small') { const on = under(s, all); if (on) s.z = on.z + 0.5; }
  return all.sort((a, b) => a.z - b.z || a.at - b.at);
}
const surface = (b: Box) => b.y + b.h * (1 - (b.item.top ?? 0));
function under(s: Box, all: Box[]): Box | undefined {
  const foot = s.y + s.h, mid = s.x + s.w / 2; return all.find(b => b.item.top && b !== s && mid > b.x && mid < b.x + b.w && Math.abs(surface(b) - foot) < 0.02);
}
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
/** 놓을 수 없는 곳이면 가까운 자리로 옮긴다. 소품은 탁자, 책장, 선반의 윗면에 붙거나 바닥으로 내려온다 */
export function settle(p: Placed, others: Placed[], ratio: Ratio = own): Placed {
  const b = boxOf(p, -1, ratio); if (!b) return p; const half = b.h / 2 / TALL;
  const x = clamp(p.x, b.w * 0.3, 1 - b.w * 0.3);
  if (b.item.place === 'wall') return { ...p, x, y: clamp(p.y, half + 0.09, HORIZON - 0.03 - half) };
  if (b.item.place === 'mat') return { ...p, x, y: clamp(p.y, HORIZON + half + 0.01, 1 - half * 0.6) };
  if (b.item.place === 'small') {
    const foot = p.y * TALL; const tops = others.map((q, i) => boxOf(q, i, ratio)).filter((q): q is Box => !!q?.item.top && x > q.x && x < q.x + q.w && foot < q.y + q.h && foot > surface(q) - 0.25);
    const best = tops.sort((a, c) => Math.abs(surface(a) - foot) - Math.abs(surface(c) - foot))[0]; if (best) return { ...p, x, y: surface(best) / TALL };
  }
  return { ...p, x, y: clamp(p.y, HORIZON + 0.03, 0.985) };
}
/** 물건 하나를 옮긴다. 가구나 선반이 움직이면 위에 올린 소품도 같이 간다 */
export function moveItem(from: Placed[], next: Placed, ratio: Ratio = own): Placed[] {
  // 화면에 보이는 자리에서 시작한다. 저장된 값은 그림이 바뀌기 전의 자리일 수 있다
  const items = from.map(p => (itemOf(p.id)?.place === 'small' ? settle(p, from.filter(q => q !== p), ratio) : p));
  const all = items.map((p, i) => boxOf(p, i, ratio)); const i = items.findIndex(p => p.id === next.id); const old = all[i]; if (!old) return items;
  const real = all.filter(b => !!b); const riders = old.item.top ? new Set(real.filter(b => b.item.place === 'small' && under(b, real) === old).map(b => b.item.id)) : new Set<string>();
  const put = settle(next, items.filter(p => p.id !== next.id && !riders.has(p.id)), ratio); const now = boxOf(put, i, ratio)!;
  return items.map(p => (p.id === next.id ? put : riders.has(p.id) ? { ...p, x: put.x + (p.x - items[i].x), y: surface(now) / TALL } : p));
}
/** 새 물건을 처음 놓는 자리. 이미 있는 것과 되도록 겹치지 않는 곳을 고른다 */
export function spotFor(id: string, items: Placed[], ratio: Ratio = own): Placed {
  const place = itemOf(id)?.place; const ys = place === 'wall' ? [0.27, 0.17, 0.42] : place === 'mat' ? [0.87, 0.76] : place === 'small' ? [0.97, 0.72] : [0.69, 0.75, 0.81]; const xs = [0.2, 0.8, 0.14, 0.86, 0.35, 0.65, 0.5]; // 한가운데는 하루 자리라 마지막에 본다
  let best: Placed = { id, x: 0.5, y: ys[0] }, low = Infinity; const now = boxes(items, ratio).filter(o => (o.item.place === 'mat') === (place === 'mat'));
  for (const y of ys) for (const x of xs) {
    const p = settle({ id, x, y }, items, ratio), b = boxOf(p, -1, ratio)!;
    const over = now.reduce((a, o) => a + Math.max(0, Math.min(b.x + b.w, o.x + o.w) - Math.max(b.x, o.x)) * Math.max(0, Math.min(b.y + b.h, o.y + o.h) - Math.max(b.y, o.y)), 0) / (b.w * b.h);
    const cost = over + (place === 'wall' || place === 'mat' ? 0 : Math.max(0, 0.3 - Math.abs(p.x - 0.5)) * 0.8) + (place === 'mat' ? Math.abs(p.x - 0.5) * 0.1 : 0);
    if (cost < low - 0.02) { low = cost; best = p; }
  }
  return best;
}
export const GIFT_ROOM: Placed[] = [{ id: 'w_window', x: 0.68, y: 0.25 }, { id: 'm_rug', x: 0.5, y: 0.89 }];
/** 같은 물건은 하나만 놓는다. 너무 많으면 느려지고 하루가 안 보인다 */
export const MAX_PLACED = 24;
