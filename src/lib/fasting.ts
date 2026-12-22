import type { FastRecord, FastSchedule, FastSession } from './types';
/** 16시간까지만 제공한다. 그보다 긴 단식은 의료진 감독 없이 권하지 않는다. */
export const PLANS = [
  { hours: 12, name: '12:12', step: '1단계', hint: '저녁을 먹고 야식만 끊어요. 처음이라면 여기서 시작하세요.' },
  { hours: 14, name: '14:10', step: '2단계', hint: '12시간이 2주 정도 편했다면 넘어가 보세요.' },
  { hours: 16, name: '16:8', step: '3단계', hint: '식사는 8시간 안에, 양은 줄이지 말고 충분히 드세요.' },
];
export const MAX_HOURS = 16;
export const LEVELS = ['아주 쉬웠어요', '괜찮았어요', '조금 힘들었어요', '많이 힘들었어요'];
const H = 3600e3;
export const progress = (s: FastSession, now: number) => Math.min(1, Math.max(0, (now - s.start) / (s.hours * H)));
export const endsAt = (s: FastSession) => s.start + s.hours * H;
/** 지금이 예약된 단식 시간 안이라면 그 세션을, 아니면 null */
export function scheduled(sc: FastSchedule, now: Date): FastSession | null {
  if (!sc.on) return null;
  for (const back of [0, 1]) {
    const st = new Date(now.getFullYear(), now.getMonth(), now.getDate() - back, sc.hour);
    const s = { start: st.getTime(), hours: Math.min(sc.hours, MAX_HOURS) };
    if (sc.days[st.getDay()] && now.getTime() >= s.start && now.getTime() < endsAt(s)) return s;
  }
  return null;
}
/** 이미 끝냈거나 건너뛴 예약은 다시 시작하지 않는다 */
export const shouldAutoStart = (sc: FastSchedule, history: FastRecord[], now: Date) => {
  const s = scheduled(sc, now);
  return s && !history.some(h => h.end > s.start) ? s : null;
};
