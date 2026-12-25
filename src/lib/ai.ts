import { useStore, dayStat, daysBack, goalOn, weightOn } from '../store';
import { confirm, toast } from '../ui/kit';
import { config } from '../config';
import { alert } from '../ui/kit';
import { bmi, sum } from './nutrition'; import { hm, WEEK, ymd } from './date'; import { SLOTS } from './types'; import { slotAt, type Me } from './fit'; import { addDays, monday } from './date';
import { score } from './report'; import { waterGoalOn } from '../store';
export async function askConsent(): Promise<boolean> {
  const age = useStore.getState().profile?.age ?? 0;
  if (age < config.minAge) { await alert('AI 기능을 쓸 수 없어요', `AI 기능은 만 ${config.minAge}세부터 쓸 수 있어요.`); return false; }
  if (config.freeAi) { if (!(await askFree())) return false; const s = useStore.getState(); if (config.plusAi && s.plus && s.plusAiConsent === null) await askPersonal(); return true; }
  if (useStore.getState().aiConsent) return true;
  const y = await confirm({ title: 'AI 기능을 켤까요?', ok: '동의하고 켜기', body: '답변을 만들기 위해 아래 정보를 AI 제공사 Anthropic(미국)에 보내요.\n\n• 직접 입력한 글과 선택한 음식 사진\n• 나이대, 성별, 키, 체중, 목표, 건강 상태 확인 여부\n• 최근 7일의 식사, 운동, 물 기록 요약\n\n이름과 일기는 보내지 않아요. 동의하지 않아도 다른 기능은 모두 쓸 수 있고, 내 정보에서 언제든 끌 수 있어요.' });
  if (y) { useStore.getState().set({ aiConsent: true }); toast('AI 기능을 켰어요'); } return y;
}
/** 내 기록을 AI에 보내도 되는 상태: 유료 AI를 쓰는 Plus이고, 따로 동의했을 때만 */
export const canPersonal = (s = useStore.getState()) => !config.freeAi || (config.plusAi && s.plus && s.plusAiConsent === true);
/** 기록을 보낼지는 켜고 끌 수 있고, 거절해도 AI는 그대로 쓴다 */
export async function askPersonal(): Promise<boolean> {
  const y = await confirm({ title: '내 기록을 보고 답할까요?', ok: '동의하기', body: '더 정확한 답을 위해 질문과 함께 아래 정보를 Google(미국)의 Gemini 유료 API에 보내요.\n\n• 나이대, 성별, 키, 체중, 목표, 건강 상태 확인 여부\n• 최근 7일의 식사, 운동, 물 기록 요약\n\n유료 API에 보낸 내용은 Google이 제품 개선에 쓰지 않아요. 이름과 일기는 보내지 않아요. 동의하지 않아도 Plus를 쓸 수 있고, 내 정보에서 언제든 바꿀 수 있어요.' });
  useStore.getState().set({ plusAiConsent: y }); return y;
}
/** 받는 회사가 바뀌면 다시 동의를 받는다 */
export const freeOk = (s = useStore.getState()) => (config.claude ? s.claudeConsent : s.freeAiConsent);
async function askFree(): Promise<boolean> {
  if (freeOk()) return true;
  const y = await confirm({ title: 'AI 기능을 켤까요?', ok: '동의하고 켜기', body: config.claude ? '적은 글과 고른 음식 사진을 AI 제공사 Anthropic(미국)의 Claude API에 보내 답을 받아요.\n\n• Anthropic은 보낸 내용을 AI 학습에 쓰지 않고, 보통 30일 안에 지워요.\n• 이름, 연락처, 얼굴, 병력 같은 개인정보는 적거나 올리지 마세요.\n• 체중, 목표, 식사 기록, 일기는 보내지 않아요.\n\n동의하지 않아도 다른 기능은 모두 쓸 수 있고, 내 정보에서 언제든 끌 수 있어요.' : '적은 글과 고른 음식 사진을 Google(미국)의 Gemini 무료 API에 보내 답을 받아요.\n\n• 보낸 내용은 Google이 제품과 AI를 개선하는 데 쓰거나 사람이 검토할 수 있어요.\n• 이름, 연락처, 얼굴, 병력 같은 개인정보는 적거나 올리지 마세요.\n• 체중, 목표, 식사 기록, 일기는 보내지 않아요.\n\n동의하지 않아도 다른 기능은 모두 쓸 수 있고, 내 정보에서 언제든 끌 수 있어요.' });
  if (y) { useStore.getState().set(config.claude ? { claudeConsent: true, aiConsent: true } : { freeAiConsent: true, aiConsent: true }); toast('AI 기능을 켰어요'); } return y;
}
/** AI에 보낼 최소한의 요약. 이름과 일기는 넣지 않는다. */
export function aiContext(end = ymd()): string {
  const s = useStore.getState(), p = s.profile; if (!p || !canPersonal(s)) return ''; const kg = weightOn(s, end), g = goalOn(s, end), days = daysBack(s, end, 7), sc = score(days, g, waterGoalOn(s, end));
  const goalName = { lose: '감량', keep: '유지', gain: '증량' }[p.goal];
  const today = days[days.length - 1]; const now = new Date();
  return [
    end === ymd() ? `현재: ${end} ${WEEK[now.getDay()]}요일 ${hm(now)}` : `대상 주 마지막 날: ${end}`,
    `나이대: ${p.age < 19 ? '19세 미만' : `${Math.floor(p.age / 10) * 10}대`}, 성별: ${p.sex === 'female' ? '여성' : '남성'}, 키 ${p.height}cm, 체중 ${kg}kg (BMI ${bmi(kg, p.height).toFixed(1)}), 목표: ${goalName} ${p.goalWeight}kg`,
    p.care ? '임신이나 수유 중이거나 식이 관련 치료를 받는 중이라고 표시함' : '', `하루 목표: ${g.kcal}kcal, 탄 ${g.carb}g 단 ${g.protein}g 지 ${g.fat}g, 식단: ${p.diet}`, `주간 점수: ${sc.total}/100`,
    ...days.map(d => `${d.date}: ${d.logged ? `${Math.round(d.intake.kcal)}kcal 단백질 ${Math.round(d.intake.protein)}g 나트륨 ${Math.round(d.intake.sodium)}mg` : '식사 기록 없음'}, 운동 ${d.minutes}분, 물 ${d.water}ml${d.weight ? `, ${d.weight}kg` : ''}`),
    ...(end === ymd() ? [`오늘 남은 양: ${Math.round(g.kcal - today.intake.kcal)}kcal, 단백질 ${Math.round(g.protein - today.intake.protein)}g`, ...SLOTS.map(x => { const f = s.meals[end]?.[x.id]?.foods ?? []; return `오늘 ${x.name}: ${f.length ? `${f.map(y => y.name).join(', ')} (${Math.round(sum(f).kcal)}kcal)` : '기록 없음'}`; })] : []),
  ].filter(Boolean).join('\n');
}
/** 휴대폰 안에서만 쓰는 내 상태. 서버로 보내지 않는다. */
export function meNow(): Me | null {
  const s = useStore.getState(), d = ymd(), p = s.profile; if (!p) return null; const t = dayStat(s, d); const mon = monday(d); const old = Object.keys(s.weights).filter(x => x >= addDays(d, -14) && x <= d).sort();
  return { p, kg: weightOn(s, d), goal: goalOn(s, d), eaten: t.intake, done: SLOTS.map(x => x.id).filter(x => s.meals[d]?.[x]?.foods.length), slot: slotAt(new Date().getHours()), weekMinutes: s.workouts.filter(w => w.date >= mon && w.date <= d).reduce((a, w) => a + w.minutes, 0), water: t.water, waterGoal: waterGoalOn(s, d), weightDiff: old.length > 1 ? s.weights[old[old.length - 1]] - s.weights[old[0]] : null };
}
