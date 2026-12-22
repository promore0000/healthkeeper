export const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const p = (n: number) => String(n).padStart(2, '0');
/** 기기 시간대 기준 YYYY-MM-DD (toISOString은 UTC라 쓰지 않는다) */
export const ymd = (d: Date = new Date()) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
export const label = (s: string) => { const d = parse(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEK[d.getDay()]}요일`; };
export const short = (s: string) => { const d = parse(s); return `${d.getMonth() + 1}.${d.getDate()}`; };
export const range = (end: string, n: number) => Array.from({ length: n }, (_, i) => addDays(end, i - n + 1));
export const hm = (d: Date) => `${p(d.getHours())}:${p(d.getMinutes())}`;
export const hms = (ms: number) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${p(Math.floor(s / 3600))}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
/** 그 날짜가 속한 주의 월요일 */
export const monday = (s: string) => addDays(s, -((parse(s).getDay() + 6) % 7));
export const monthGrid = (y: number, m: number) => {
  const lead = new Date(y, m, 1).getDay(); const days = new Date(y, m + 1, 0).getDate();
  return [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => ymd(new Date(y, m, i + 1)))] as (string | null)[];
};
