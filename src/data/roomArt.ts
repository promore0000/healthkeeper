import type { Item } from './items';
/** 마이룸의 3D 그림. 크기는 파일에서 읽은 값이라 방에 놓을 때 비율이 틀어지지 않는다 */
export const ROOM_ART: Record<string, { src: number; w: number; h: number } | undefined> = {

};
export const ratio = (i: Item) => { const a = ROOM_ART[i.id]; return a ? a.h / a.w : i.r ?? 1; };
