import { claude, gemini } from './ai.js';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createShared } from './shared.js';
import { createFoodbank } from './foodbank.js';
import { createBarcode } from './barcode.js'; import { createRooms } from './rooms.js'; import { createSuggest } from './suggest.js'; import { createCommunity } from './community.js';
import { createApp } from './app.js';
const { ANTHROPIC_API_KEY, GEMINI_API_KEY, GEMINI_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash', AI_PROVIDER = 'claude', GEMINI_PAID_KEY, GEMINI_PAID_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite', PLUS_LIMIT = '30', RC_SECRET_KEY, MODEL = 'claude-haiku-5-5', PORT = 3000, DATABASE_URL, ADMIN_KEY = '', DAILY_LIMIT = '300', FREE_LIMIT = '3' } = process.env;
const provider = GEMINI_API_KEY ? 'gemini' : ANTHROPIC_API_KEY ? 'claude' : AI_PROVIDER; const aiReady = !!(GEMINI_API_KEY || ANTHROPIC_API_KEY);
if (!aiReady) console.warn('AI 키가 없어 AI 기능이 꺼져 있습니다.');
let shared = null;
const track = paid => u => shared?.addUsage({ ...u, paid }).catch(e => console.error('usage', e.message));
const ai = GEMINI_API_KEY ? gemini({ onUsage: track(false), key: GEMINI_API_KEY, models: GEMINI_MODELS.split(',').map(x => x.trim()).filter(Boolean) }) : claude({ key: ANTHROPIC_API_KEY || 'missing', model: MODEL });
// 결제를 연결한 별도 Google 프로젝트의 키. 이 키로 보낸 내용은 Google의 제품 개선에 쓰이지 않는다
const aiPlus = GEMINI_PAID_KEY ? gemini({ onUsage: track(true), key: GEMINI_PAID_KEY, models: GEMINI_PAID_MODELS.split(',').map(x => x.trim()).filter(Boolean) }) : null;
if (RC_SECRET_KEY && !aiPlus) console.warn('GEMINI_PAID_KEY가 없어 Plus도 무료 AI를 씁니다.');
const cache = new Map();
const isPlus = async id => {
  if (!RC_SECRET_KEY) return false; const c = cache.get(id); if (c && c.until > Date.now()) return c.v;
  const r = await fetch('https://api.revenuecat.com/v1/subscribers/' + id, { headers: { authorization: 'Bearer ' + RC_SECRET_KEY }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('revenuecat ' + r.status);
  const e = (await r.json()).subscriber?.entitlements?.plus; const v = !!e && (e.expires_date === null || new Date(e.expires_date) > new Date());
  if (cache.size > 20000) cache.clear(); cache.set(id, { v, until: Date.now() + (v ? 300e3 : 30e3) }); return v;
};
/** 식약처 음식 자료. 관리자 화면에서 넣는다 */
let bank = null, barcode = null, rooms = null, suggest = null, community = null; const foods = async q => (bank ? bank.find(q) : []);
if (DATABASE_URL) {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 10000 }); pool.on('error', e => console.error('db', e.message));
  // 무료 저장소는 쉬고 있다가 깨어나느라 첫 연결이 늦을 수 있어 다시 시도한다
  for (let i = 1; i <= 4 && !shared; i++) try { shared = await createShared(pool); console.log('공유 저장소 연결됨'); } catch (e) { console.error(`공유 저장소 연결 실패 ${i}/4:`, e.message); await new Promise(r => setTimeout(r, i * 1500)); }
  const open = async (name, f) => { try { return await f(pool); } catch (e) { console.error(name, e.message); return null; } };
  if (shared) try { bank = await createFoodbank(pool); console.log('음식 저장소 연결됨'); } catch (e) { console.error('음식 저장소:', e.message); }
  if (shared) { barcode = await open('barcode', createBarcode); rooms = await open('rooms', createRooms); suggest = await open('suggest', createSuggest); community = await open('community', createCommunity); }
}
createApp({ shared, bank, barcode, rooms, suggest, community, adminKey: ADMIN_KEY, ai, aiPlus, isPlus, foods, aiReady, provider, webDir: fileURLToPath(new URL('../public', import.meta.url)), limits: { total: Number(DAILY_LIMIT), free: Number(FREE_LIMIT), plus: Number(PLUS_LIMIT) } }).listen(PORT, () => console.log('healthkeeper-server', PORT));
