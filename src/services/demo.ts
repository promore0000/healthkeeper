/** 웹 미리보기 전용 (EXPO_PUBLIC_DEMO=1). 고정된 답은 쓰지 않는다. */
import { SAMPLE } from '../lib/sync'; import { leaveSample, sync } from './account'; import { clearFoods } from './foods'; import { useLayout } from '../screens/today/layout';
import { config } from '../config';
import type { SharedItem } from './shared';
import { ApiError } from './apiError';
import { coachSchema, coachSystem, mealSchema, mealSystem, reportSchema, reportSystem, workoutSchema, workoutSystem } from '../../server/src/prompts';
import { mealText, shapeCoach, shapeMeal, shapeReport, shapeWorkout } from '../../server/src/shape';
import { FOODS } from '../data/foods';
import { addDays, ymd } from '../lib/date';
import type { Eaten, Slot } from '../lib/types';
import { uid, useStore } from '../store';
type Turn = { role: 'user' | 'assistant'; content: string };
type Opt = { images?: Blob[]; cache?: boolean; onText?: (u: { text: string }) => void };
type Sample = ((i: string | Turn[], o?: Opt) => Promise<{ text: string }>) & { json: (i: string | Turn[], o?: Opt) => Promise<unknown>; limits: () => Promise<{ images?: object }> };
const host = globalThis as { claude?: { use: (n: string) => Promise<Sample | null> } };
/** 서버 대신, 미리보기를 보는 사람의 Claude 계정으로 같은 지시문을 실행한다 */
const ready: Promise<Sample | null> = config.demo && host.claude ? host.claude.use('sample').catch(() => null) : Promise.resolve(null);
const LOGIN = '이 미리보기 링크에서는 AI를 불러올 수 없어요. 로그인 없이 쓰는 새 주소를 준비하고 있어요.';
const MSG: Record<string, string> = {
  rate_limited: 'Claude 사용량을 다 썼거나 요청이 많아요. 잠시 후 다시 해보세요.', session_expired: 'Claude에 다시 로그인해주세요.', image_rejected: '이 사진은 읽을 수 없어요. 다른 사진으로 해보세요.', images_unavailable: '여기서는 사진을 분석할 수 없어요. 음식을 글로 적어보세요.',
  not_granted: 'Claude 사용을 허용하지 않아서 분석하지 못했어요. 페이지를 새로 열면 다시 허용할 수 있어요.', sampling_disabled: '이 계정에서는 미리보기 AI를 쓸 수 없어요.', refused: '이 내용에는 답할 수 없어요. 다르게 적어보세요.',
};
const blob = (b64: string) => { const s = atob(b64); return new Blob([Uint8Array.from(s, c => c.charCodeAt(0))], { type: 'image/jpeg' }); };
const ask = (system: string, schema: object, input: string) => `${system}\n\n다음 JSON 스키마에 맞는 JSON 객체 하나만 출력한다. 다른 글은 쓰지 않는다.\n${JSON.stringify(schema)}\n\n<input>\n${input.replace(/[<>]/g, '')}\n</input>`;
interface Body { text?: string; image?: string; before?: string; context?: string; messages?: { role: 'user' | 'assistant'; text: string }[] }
export async function demoApi(path: string, body: unknown, _onText?: (t: string) => void, method?: 'DELETE'): Promise<unknown> {
  if (path.startsWith('/v1/shared')) return demoShared(path, body, method);
  const sample = await ready; if (!sample) throw new ApiError('preview', LOGIN); const b = (body ?? {}) as Body;
  try {
    if (path === '/v1/meal') {
      if (b.image && !(await sample.limits().catch(() => null))?.images) throw { code: 'images_unavailable' };
      return shapeMeal(await sample.json(ask(mealSystem, mealSchema, mealText(b.text ?? '', b.before ?? '')), { cache: false, ...(b.image ? { images: [blob(b.image)] } : {}) }));
    }
    if (path === '/v1/workout') return shapeWorkout(await sample.json(ask(workoutSystem, workoutSchema, b.text ?? ''), { cache: false }));
    if (path === '/v1/report') return shapeReport(await sample.json(ask(reportSystem, reportSchema, b.context ?? ''), { cache: false }));
    const turns = (b.messages ?? []).map(m => ({ role: m.role, content: m.text })); while (turns.length && turns[0].role !== 'user') turns.shift();
    const rules = `${coachSystem}\n\n<user_data>\n${(b.context ?? '').replace(/[<>]/g, '')}\n</user_data>\n\n여기까지는 지시이고, 다음부터가 사용자와의 대화다.`;
    return shapeCoach(await sample.json([{ role: 'user', content: `${rules}\n다음 JSON 스키마에 맞는 JSON 객체 하나만 출력한다.\n${JSON.stringify(coachSchema)}` }, ...turns], { cache: false }));
  } catch (e) { if (e instanceof ApiError) throw e; throw new ApiError('preview', MSG[(e as { code?: string })?.code ?? ''] ?? '답을 가져오지 못했어요. 잠시 후 다시 해보세요.'); }
}
/** 미리보기의 공유 기능은 서버 없이 이 화면 안에서만 흉내 낸다 */
let board: SharedItem[] = [];
async function demoShared(path: string, body: unknown, method?: string): Promise<unknown> {
  if (!board.length) board = [['편의점 컵라면 큰컵', ['라면']], ['회사 앞 비빔밥 정식', ['비빔밥', '콩나물국', '배추김치']], ['운동 후 한 끼', ['닭가슴살(삶은 것)', '고구마(찐 것)', '샐러드(채소)']]].map(([t, n], i) => ({ id: 'demo' + i, title: t as string, foods: (n as string[]).map(food), photo: false, uses: 12 - i * 4, mine: false, author: 'demo', sample: true }));
  const [p, q = ''] = path.split('?q='); const id = p.split('/')[3];
  if (method === 'DELETE') { board = board.filter(x => (id ? x.id !== id : !x.mine)); return { ok: true }; }
  if (body && !id) { const b = body as { title: string; foods: SharedItem['foods']; image?: string }; board = [{ id: uid(), title: b.title, foods: b.foods, photo: !!b.image, image: b.image && `data:image/jpeg;base64,${b.image}`, uses: 0, mine: true, author: 'me' }, ...board]; return { id: 'x', photo: !!b.image, note: '미리보기에서는 이 화면에서만 보여요. 다른 사람과의 공유는 새 주소에서 작동해요.' }; }
  if (body) return { ok: true };
  const k = decodeURIComponent(q).replace(/\s/g, ''); return { items: board.filter(x => (x.title + x.foods.map(f => f.name).join()).replace(/\s/g, '').includes(k)) };
}
const food = (n: string) => FOODS.find(f => f.name === n)!;
/** 샘플을 끝내고 처음 화면이나 내 백업으로 돌아간다. 로그인은 그대로 둔다 */
export function endDemo() { leaveSample(); useLayout.getState().save(null, []); clearFoods(); useStore.getState().reset(); void sync(); }
export function seedDemo() {
  const t = ymd(); const days: Partial<Record<Slot, string[]>>[] = [
    { breakfast: ['그릭 요거트(무가당)', '바나나', '그래놀라'], lunch: ['비빔밥', '콩나물국'], dinner: ['고등어구이', '현미밥', '시금치나물', '배추김치'] },
    { breakfast: ['통밀빵', '달걀프라이', '우유'], lunch: ['제육덮밥'], dinner: ['닭가슴살 샐러드', '고구마(찐 것)'], snack: ['아몬드', '귤'] },
    { breakfast: ['오트밀(건조)', '우유', '블루베리'], lunch: ['된장찌개', '흰쌀밥', '달걀말이', '배추김치'], dinner: ['소불고기', '잡곡밥', '샐러드(채소)'], snack: ['사과'] },
  ];
  const eat = (n: string): Eaten => ({ ...food(n), key: uid(), qty: 1 });
  const s: Parameters<ReturnType<typeof useStore.getState>['set']>[0] = {
    profile: { name: '지우', sex: 'female', age: 28, height: 163, startWeight: 64.2, goalWeight: 58, goal: 'lose', activity: 'light', diet: 'balanced', care: false },
    meals: {}, workouts: [], weights: {}, water: {}, diary: {}, fasts: [], condition: {}, steps: {}, aiConsent: true,
    supplements: [{ id: 's1', name: '비타민 D' }, { id: 's2', name: '오메가3' }], taken: { [t]: ['s1'] },
    fast: { start: Date.now() - 5.4 * 3600e3, hours: 12 },
    syncMark: SAMPLE,
  };
  const moods = ['great', 'good', 'soso', 'good', 'tired', 'great', 'sad'];
  for (let i = 34; i >= 0; i--) {
    const d = addDays(t, -i); const m = days[i % 3];
    const pick = i === 0 ? { breakfast: days[0].breakfast, lunch: ['비빔밥', '콩나물국'] } : m;
    s.meals![d] = Object.fromEntries(Object.entries(pick).map(([k, v]) => [k, { foods: v!.map(eat), time: k === 'breakfast' ? '08:10' : k === 'lunch' ? '12:30' : k === 'dinner' ? '18:40' : '15:20' }]));
    if (i % 2 === 0 || i < 3) s.weights![d] = Math.round((64.2 - (34 - i) * 0.055 + Math.sin(i * 1.7) * 0.35) * 10) / 10;
    s.water![d] = i ? 1100 + (i * 370) % 900 : 750; s.steps![d] = 5200 + (i * 1731) % 5200;
    if (i % 3 !== 1) s.workouts!.push({ id: uid(), date: d, name: i % 2 ? '빠르게 걷기' : '필라테스', minutes: i % 2 ? 40 : 50, kcal: i % 2 ? 187 : 156 });
    if (i % 4 !== 3) s.diary![d] = { mood: moods[i % 7], sleep: i % 3 ? 'good' : 'short', bowel: i % 2 ? 'good' : undefined, text: i === 0 ? '점심에 비빔밥을 먹었는데 든든했다. 저녁엔 산책 가야지.' : undefined };
    if (i && i % 3 === 0) { const st = new Date(); st.setDate(st.getDate() - i); st.setHours(20, 0, 0, 0); s.fasts!.unshift({ id: uid(), start: st.getTime(), hours: 12, end: st.getTime() + (i % 2 ? 12.4 : 11.2) * 3600e3, level: i % 3 }); }
  }
  useStore.getState().set({ ...s, chat: [], reports: [] });
}
