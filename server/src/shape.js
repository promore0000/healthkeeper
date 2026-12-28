/** AI 결과를 앱이 쓸 수 있는 형태와 범위로 다듬는다. 서버와 웹 미리보기가 함께 쓴다. */
export const clip = (v, n) => (typeof v === 'string' ? v.replace(/\0/g, '').trim().slice(0, n).toWellFormed() : '');
const num = (v, max) => Math.min(max, Math.max(0, Number(v) || 0));
const list = (v, n) => (Array.isArray(v) ? v.slice(0, n) : []);
/** "빅맥 세트"와 "빅맥"이 함께 오면 같은 음식을 두 번 센 것이다. 구성품이 다 있으면 세트를, 아니면 겹치는 것을 뺀다 */
export const once = foods => { const flat = x => x.replace(/\s/g, ''); const set = foods.find(f => /세트$|세트\s*\d*개?$/.test(f.name)); if (!set || foods.length < 2) return foods; const rest = foods.filter(f => f !== set), whole = flat(set.name + set.serving); const dup = rest.filter(f => whole.includes(flat(f.name))); if (!dup.length) return foods; const sum = rest.reduce((a, f) => a + f.kcal, 0); return sum >= set.kcal * 0.8 && dup.length > 1 ? rest : foods.filter(f => !dup.includes(f)); };
export const shapeMeal = r => ({ note: clip(r?.note, 200), foods: once(list(r?.foods, 15).map(f => ({ name: clip(f?.name, 40), ...(clip(f?.brand, 30) && { brand: clip(f.brand, 30) }), serving: clip(f?.serving, 30) || '1인분', kcal: num(f?.kcal, 5000), carb: num(f?.carb, 1000), protein: num(f?.protein, 500), fat: num(f?.fat, 500), sugar: num(f?.sugar, 500), sodium: num(f?.sodium, 20000), guess: !!f?.guess })).filter(f => f.name)) });
export const shapeWorkout = r => ({ items: list(r?.items, 15).map(i => ({ name: clip(i?.name, 40), minutes: Math.round(num(i?.minutes, 600)), met: num(i?.met, 15) })).filter(i => i.name) });
export const shapeReport = r => ({ summary: clip(r?.summary, 300), good: list(r?.good, 3).map(x => clip(x, 80)).filter(Boolean), improve: list(r?.improve, 3).map(x => clip(x, 80)).filter(Boolean) });
export const mealText = (text, before) => [text && `사용자 메모: ${text}`, before && `이전 분석: ${before}\n위 분석이 틀려서 사용자가 메모로 바로잡았다. 메모를 반영해 처음부터 다시 분석한다.`].filter(Boolean).join('\n') || '이 사진의 음식을 분석해 주세요.';
const TOPICS = ['food', 'protein', 'craving', 'workout', 'water', 'weight', 'general', 'none'];
const plain = (v, n) => clip(typeof v === 'string' ? v.replace(/\*\*|__|^#+\s*/gm, '') : '', n);
/** AI가 만든 이름이 답변 글이나 질문에 나온 말인지 본다. 낱말의 절반도 없으면 오타로 보고 뺀다 */
const PRIVATE = /성관|성행위|섹스|자위|성관계/;
export const known = (name, text) => { const flat = text.replace(/\s/g, ''); const w = name.split(/[\s,()·/~]+/).map(x => x.replace(/[0-9]+(분|회|세트|g|kg|ml|개|초)?/g, '')).filter(x => x.length > 1); return !w.length || flat.includes(name.replace(/\s/g, '')) || w.filter(x => flat.includes(x)).length >= w.length / 2; };
/** 코치 답변. JSON이 아니면 글만 담는다. text는 대화 기록과 예전 앱을 위한 전체 글이다. */
export function shapeCoach(raw, asked = '') {
  let r = raw; if (typeof raw === 'string') { try { r = JSON.parse(raw); } catch { r = { answer: raw, topic: 'none' }; } } if (!r || typeof r !== 'object') r = {};
  const topic = TOPICS.includes(r.topic) ? r.topic : 'general'; const quiet = topic === 'none';
  const sections = list(r.sections, 4).map(s => ({ title: plain(s?.title, 30), steps: !!s?.steps, items: list(s?.items, 12).map(x => plain(x, 250).replace(/^(\d+[.)]|[-•])\s*/, '')).filter(Boolean) })).filter(s => s.items.length);
  const o = { answer: plain(r.answer, 800), sections, tip: plain(r.tip, 300), topic, foods: quiet ? [] : shapeMeal({ foods: list(r.foods, 3) }).foods.map(({ guess: _g, ...f }, i) => ({ ...f, vegan: !!r.foods[i]?.vegan })).filter(f => f.kcal > 0), workouts: quiet ? [] : shapeWorkout({ items: list(r.workouts, 6) }).items.filter(w => w.minutes > 0 && w.met > 0), next: list(r.next, 3).map(x => plain(x, 40)).filter(Boolean) };
  const text = [o.answer, ...sections.map(s => [s.title, ...s.items.map((x, i) => (s.steps ? `${i + 1}. ${x}` : `- ${x}`))].filter(Boolean).join('\n')), o.tip].filter(Boolean).join('\n\n');
  const said = `${text}\n${asked}`; const ok = x => known(x.name, said) && !PRIVATE.test(x.name);
  return { text, ...o, foods: o.foods.filter(ok), workouts: o.workouts.filter(ok) };
}
