import type { ArtName } from '../../ui/art'; import type { Hard, Meal, Slot } from '../../lib/types';
/** 먹은 비율에 맞는 키피 모습 */
export const keepyFor = (r: number): ArtName => (r <= 0 ? 'hungry' : r < 0.8 ? 'eat' : r <= 1.12 ? 'full' : 'over');
/** 시간과 기록에 맞춘 한마디. 적게 먹은 것을 칭찬하거나 많이 먹은 것을 나무라지 않는다 */
export function say(r: number, hour: number, today: boolean, day: Partial<Record<Slot, Meal>>, hard?: Hard): string {
  const any = Object.keys(day).length > 0;
  if (!today) return any ? '이날은 이렇게 먹었어요' : '이날 먹은 것도 적을 수 있어요';
  if (r > 1.12) return hour < 17 ? '든든해요, 천천히 소화시켜요' : '맛있게 먹었으면 됐어요';
  if (r >= 0.8) return hour < 17 ? '벌써 든든하네요' : '배불러요, 잘 먹었어요';
  if (hour < 5) return any ? '늦은 밤이에요, 푹 쉬어요' : '늦은 밤이네요, 배고파요?';
  if (!any && hard === 'log') return '사진 한 장이면 충분해요';
  if (!any && hard === 'forget') return '생각난 김에 적어볼까요?';
  if (!any) return hour < 10 ? '좋은 아침, 뭐 먹을까요?' : hour < 15 ? '점심은 뭐 먹을까요?' : hour < 21 ? '오늘 뭐 먹었어요?' : '늦어도 괜찮아요, 적어봐요';
  if (hour < 11) return day.breakfast ? '아침 잘 먹었어요' : '아침도 챙겨 먹어요';
  if (hour < 15) return day.lunch ? '점심 맛있었어요' : '점심 먹을 시간이에요';
  if (hour < 17) return '오후엔 간식도 좋아요';
  if (hour < 21) return day.dinner ? '저녁까지 잘 먹었어요' : '저녁도 든든하게 먹어요';
  return r < 0.6 ? '배고프면 더 먹어도 돼요' : '오늘도 고생했어요';
}
