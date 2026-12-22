/** AI 결과를 앱이 쓸 수 있는 형태와 범위로 다듬는다. 서버와 웹 미리보기가 함께 쓴다. */
export const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
const num = (v, max) => Math.min(max, Math.max(0, Number(v) || 0));
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
export const shapeMeal = r => ({ note: clip(r?.note, 200), foods: list(r?.foods, 15).map(f => ({ name: clip(f?.name, 40), serving: clip(f?.serving, 30) || '1인분', kcal: num(f?.kcal, 5000), carb: num(f?.carb, 1000), protein: num(f?.protein, 500), fat: num(f?.fat, 500), sugar: num(f?.sugar, 500), sodium: num(f?.sodium, 20000), guess: !!f?.guess })).filter(f => f.name) });
export const shapeWorkout = r => ({ items: list(r?.items, 15).map(i => ({ name: clip(i?.name, 40), minutes: Math.round(num(i?.minutes, 600)), met: num(i?.met, 15) })).filter(i => i.name) });
export const shapeReport = r => ({ summary: clip(r?.summary, 300), good: list(r?.good, 3).map(x => clip(x, 80)).filter(Boolean), improve: list(r?.improve, 3).map(x => clip(x, 80)).filter(Boolean) });
export const mealText = (text, before) => [text && `사용자 메모: ${text}`, before && `이전 분석: ${before}\n위 분석이 틀려서 사용자가 메모로 바로잡았다. 메모를 반영해 처음부터 다시 분석한다.`].filter(Boolean).join('\n') || '이 사진의 음식을 분석해 주세요.';
