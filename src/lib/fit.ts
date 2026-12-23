/** 코치 답변을 내 목표와 오늘 기록에 맞춘다. 모두 휴대폰 안에서 계산하고 AI에는 보내지 않는다. */
import { burn } from '../data/exercises';
import { loseBlock } from './nutrition';
import type { CoachFood, CoachReply, Nutri, Profile, Slot } from './types';
export interface Me { p: Profile; kg: number; goal: Nutri; eaten: Nutri; done: Slot[]; slot: Slot; weekMinutes: number; water: number; waterGoal: number; weightDiff: number | null }
export interface Fit { lines: string[]; best: number; qty: number }
const SHARE: Record<Slot, number> = { breakfast: 0.25, lunch: 0.35, dinner: 0.3, snack: 0.1 }; const ORDER: Slot[] = ['breakfast', 'lunch', 'dinner', 'snack'];
const NAME: Record<Slot, string> = { breakfast: '아침', lunch: '점심', dinner: '저녁', snack: '간식' };
export const slotAt = (h: number): Slot => (h >= 4 && h < 10 ? 'breakfast' : h >= 10 && h < 15 ? 'lunch' : h >= 17 && h < 21 ? 'dinner' : 'snack');
const jong = (w: string) => { const c = w.trim().charCodeAt(w.trim().length - 1) - 0xac00; return c >= 0 && c < 11172 && c % 28 > 0; };
export const josa = (w: string, a: string, b: string) => w + (jong(w) ? a : b);
const r = Math.round; const tens = (n: number) => r(n / 10) * 10; const n = (x: number) => r(x).toLocaleString('ko-KR');
export const portion = (q: number) => (q === 0.5 ? '반 인분' : q === 0.75 ? '3/4인분' : '1인분');
/** 이번 끼니에 알맞은 열량. 남은 양이 적어도 끼니를 거르게 하지 않는다. */
export function budget(m: Me): number {
  if (!m.done.length) return tens(m.goal.kcal * SHARE[m.slot]);
  const left = ORDER.slice(ORDER.indexOf(m.slot)).filter(s => s === m.slot || !m.done.includes(s)); const part = SHARE[m.slot] / left.reduce((a, s) => a + SHARE[s], 0);
  return tens(Math.min(m.goal.kcal * SHARE[m.slot] * 1.4, Math.max(m.goal.kcal * SHARE[m.slot] * 0.7, (m.goal.kcal - m.eaten.kcal) * part)));
}
export function fit(a: Pick<CoachReply, 'topic' | 'foods' | 'workouts'>, m: Me): Fit | null {
  if (a.topic === 'none') return null;
  const lines: string[] = []; const soft = !!loseBlock(m.p, m.kg); const needP = Math.max(0, m.goal.protein - m.eaten.protein); let best = 0, qty = 1;
  if (a.foods.length) {
    const b = budget(m); const slot = NAME[m.slot]; const miss = (f: CoachFood) => Math.abs(f.kcal - b) / b - Math.min(f.protein, needP) / 60 + (m.p.diet === 'vegan' && !f.vegan ? 5 : 0) + (m.p.diet === 'keto' ? f.carb / 80 : 0);
    best = a.foods.reduce((x, f, i) => (miss(f) < miss(a.foods[x]) ? i : x), 0); const f = a.foods[best];
    if (a.foods.length > 1) lines.push(`지금은 ${josa(f.name, '이', '가')} 가장 잘 맞아요.`);
    if (soft) lines.push('지금은 양을 줄이기보다 골고루 챙겨 드세요.');
    else {
      if (f.kcal > b * 1.2 && m.p.goal !== 'gain') qty = f.kcal * 0.75 <= b * 1.2 ? 0.75 : 0.5;
      const k = f.kcal * qty;
      lines.push(qty < 1 ? `1인분은 ${n(f.kcal)}kcal로 이번 ${slot}에 알맞은 양(약 ${n(b)}kcal)보다 많아요. ${portion(qty)}(${n(k)}kcal)만 덜어 드세요.`
        : k < b * 0.7 && m.slot !== 'snack' ? `1인분 ${n(k)}kcal이라 이번 ${slot}에 ${n(tens(b - k))}kcal 정도 여유가 있어요. ${needP - f.protein > 15 ? (m.p.diet === 'vegan' ? '두부나 콩을' : '달걀이나 두부를') : '밥이나 과일을'} 곁들이세요.`
          : `1인분 ${n(k)}kcal이면 이번 ${slot}에 알맞은 양(약 ${n(b)}kcal)이에요.`);
    }
    if (m.done.length) { const after = m.eaten.protein + f.protein * qty; lines.push(after >= m.goal.protein ? `먹고 나면 오늘 단백질이 ${n(after)}g이라 목표 ${n(m.goal.protein)}g을 채워요.` : `먹고 나면 오늘 단백질은 ${n(after)}g이고, 목표까지 ${n(m.goal.protein - after)}g 남아요.`); }
    else lines.push(`단백질 ${n(f.protein * qty)}g으로 하루 목표 ${n(m.goal.protein)}g의 ${n(f.protein * qty / m.goal.protein * 100)}%예요. 오늘 먹은 것을 기록하면 남은 양에 맞춰드려요.`);
    const salt = m.eaten.sodium + f.sodium * qty; if (salt > m.goal.sodium) lines.push(`오늘 나트륨이 약 ${n(tens(salt))}mg이 돼요. 하루 기준 ${n(m.goal.sodium)}mg을 넘으니 국물과 양념은 남기세요.`);
    if (m.p.diet === 'vegan' && !f.vegan) lines.push('비건 식단으로 설정했는데 동물성 재료가 들어가요.'); if (m.p.diet === 'keto' && f.carb * qty > m.goal.carb * 0.6) lines.push(`키토 식단으로는 탄수화물 ${n(f.carb * qty)}g이 많아요. 밥이나 면을 빼세요.`);
  } else if (a.workouts.length) {
    const t = a.workouts.reduce((x, w) => x + w.minutes, 0); lines.push(`내 몸무게로 계산하면 ${t}분에 약 ${n(a.workouts.reduce((x, w) => x + burn(w.met, m.kg, w.minutes), 0))}kcal을 써요.`, `이번 주는 ${m.weekMinutes}분 운동했어요. 이걸 더하면 ${m.weekMinutes + t}분이에요. (권장 주 150분)`); if (m.p.care) lines.push('시작하기 전에 담당 의료진에게 괜찮은지 확인하세요.');
  } else if (a.topic === 'protein') {
    if (!m.done.length) lines.push(`내 하루 단백질 목표는 ${n(m.goal.protein)}g이에요. 세 끼로 나누면 한 끼에 약 ${n(m.goal.protein / 3)}g이에요.`);
    else lines.push(needP > 3 ? `오늘 단백질 ${n(m.eaten.protein)}g을 먹었고, 목표까지 ${n(needP)}g 남았어요.` : `오늘 단백질 목표 ${n(m.goal.protein)}g을 다 채웠어요.`);
  } else if (a.topic === 'craving' && !soft) {
    const left = m.goal.kcal - m.eaten.kcal; if (m.done.length) lines.push(left > 100 ? `오늘 ${n(tens(left))}kcal 여유가 있어요. 배가 고프면 참지 말고 가볍게 드세요.` : '오늘 목표만큼 먹었어요. 그래도 배가 고프면 조금 드셔도 괜찮아요.');
    if (needP > 15 && m.done.length) lines.push(`단백질이 ${n(needP)}g 모자라요. 그래서 허전할 수 있으니 ${m.p.diet === 'vegan' ? '두유나 두부' : '우유나 삶은 달걀'}부터 드셔보세요.`);
  } else if (a.topic === 'workout') lines.push(`이번 주는 ${m.weekMinutes}분 운동했어요. ${m.weekMinutes >= 150 ? '권장량 150분을 채웠어요.' : `권장량 150분까지 ${150 - m.weekMinutes}분 남았어요.`}`);
  else if (a.topic === 'water') lines.push(m.water >= m.waterGoal ? `오늘 물 ${n(m.water)}ml로 목표를 채웠어요.` : `오늘 물 ${n(m.water)}ml를 마셨고, 목표까지 ${n(m.waterGoal - m.water)}ml 남았어요.`);
  else if (a.topic === 'weight' && !soft) { lines.push(`내 하루 목표는 ${n(m.goal.kcal)}kcal이고, 단백질은 ${n(m.goal.protein)}g이에요.`); if (m.weightDiff !== null) lines.push(Math.abs(m.weightDiff) < 0.2 ? '최근 2주 동안 몸무게가 거의 그대로예요.' : `최근 2주 동안 ${Math.abs(m.weightDiff).toFixed(1)}kg ${m.weightDiff < 0 ? '줄었어요' : '늘었어요'}.`); }
  return lines.length ? { lines, best, qty } : null;
}
