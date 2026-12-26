import { claude, gemini } from './ai.js';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createShared } from './shared.js';
import { createFoodbank } from './foodbank.js';
import { createBarcode } from './barcode.js'; import { createRooms } from './rooms.js'; import { createSuggest } from './suggest.js'; import { createCommunity } from './community.js'; import { createVoice } from './voice.js';
import { createAccount, googleExchange, kakaoExchange, naverExchange } from './account.js';
import { createApp, today } from './app.js';
const { ANTHROPIC_API_KEY, GEMINI_API_KEY, GEMINI_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-3.5-flash', AI_PROVIDER = 'claude', GEMINI_PAID_KEY, GEMINI_PAID_MODELS = 'gemini-3.5-flash-lite,gemini-3.1-flash-lite', PLUS_LIMIT = '30', RC_SECRET_KEY, MODEL = 'claude-haiku-5-5', PORT = 3000, DATABASE_URL, ADMIN_KEY = '', DAILY_LIMIT = '300', FREE_LIMIT = '3', AD_LIMIT = '3', GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, KAKAO_REST_KEY, KAKAO_CLIENT_SECRET, NAVER_CLIENT_ID, NAVER_CLIENT_SECRET, NAVER_OPEN = '', DATA_KEY = '' } = process.env;
// 셋이 모두 있어야 로그인을 켠다. DATA_KEY를 잃어버리거나 바꾸면 저장된 백업을 열 수 없다
const door = (id, secret, f) => (id && secret && DATA_KEY.length >= 32 ? { id: id.trim(), exchange: f({ id: id.trim(), secret: secret.trim() }) } : null);
// 열쇠를 넣은 곳만 앱에 단추가 나온다
const logins = { google: door(GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, googleExchange), kakao: door(KAKAO_REST_KEY, KAKAO_CLIENT_SECRET, kakaoExchange), naver: door(NAVER_CLIENT_ID, NAVER_CLIENT_SECRET, naverExchange) }; if (logins.naver) logins.naver.trial = NAVER_OPEN !== '1'; /* 네이버 검수를 통과하면 1로 바꾼다. 그 전에는 주소 뒤에 ?naver를 붙인 사람에게만 보인다 */ const anyLogin = Object.values(logins).some(Boolean);
const provider = GEMINI_API_KEY || ANTHROPIC_API_KEY ? 'free' : AI_PROVIDER; const aiReady = !!(GEMINI_API_KEY || ANTHROPIC_API_KEY);
if (!aiReady) console.warn('AI 키가 없어 AI 기능이 꺼져 있습니다.');
let shared = null; // 저장소가 이어지면 채워진다
const track = paid => u => shared?.addUsage({ ...u, paid }).catch(e => console.error('usage', e.message));
// 새 앱은 Claude를 쓴다. Google에 보낸다고 동의받은 예전 앱만 Gemini를 계속 쓴다. 한쪽이 안 될 때 다른 쪽으로 넘기지 않는다
const claudeAi = ANTHROPIC_API_KEY ? claude({ key: ANTHROPIC_API_KEY, model: MODEL, onUsage: track(false) }) : null;
const ai = GEMINI_API_KEY ? gemini({ onUsage: track(false), key: GEMINI_API_KEY, models: GEMINI_MODELS.split(',').map(x => x.trim()).filter(Boolean) }) : null;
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
const base = { logins, adminKey: ADMIN_KEY, ai, claudeAi, aiPlus, isPlus, foods: async () => [], aiReady, provider, webDir: fileURLToPath(new URL('../public', import.meta.url)), limits: { total: Number(DAILY_LIMIT), free: Number(FREE_LIMIT), ad: Number(AD_LIMIT), plus: Number(PLUS_LIMIT) } };
const wait = ms => new Promise(r => setTimeout(r, ms));
/** 무료 저장소는 쉬고 있다가 늦게 깬다. 이어질 때까지 간격을 늘려 가며 계속 시도한다 */
async function connect() {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5, connectionTimeoutMillis: 10000 }); pool.on('error', e => console.error('db', e.message));
  for (let i = 1; ; i++) try { shared = await createShared(pool); break; } catch (e) { console.error(`저장소 연결 실패 ${i}:`, e.message); await wait(Math.min(60000, i * 1500)); }
  const open = async (name, f) => { for (let i = 1; i <= 3; i++) try { return await f(pool); } catch (e) { console.error(name, e.message); await wait(i * 1000); } return null; };
  const bank = await open('foods', createFoodbank), barcode = await open('barcode', createBarcode), rooms = await open('rooms', createRooms), suggest = await open('suggest', createSuggest), community = await open('community', createCommunity), voice = await open('voice', createVoice), account = anyLogin ? await open('account', p => createAccount(p, { dataKey: DATA_KEY })) : null;
  const spent = await open('spent', () => shared.spent()); console.log('저장소 연결됨', spent ? `오늘 AI ${spent.free + spent.paid}회` : ''); return { spent, shared, bank, barcode, rooms, suggest, community, voice, account, counts: { save: (d, k, n) => shared.saveCount(d, k, n) }, seed: await open('counts', () => shared.loadCounts(today())), foods: async q => (bank ? bank.find(q) : []) };
}
// 서버를 먼저 열고 저장소는 뒤에서 잇는다. 앱 화면, 상태 확인, AI는 바로 되고, 저장소가 필요한 요청만 잠깐 기다린다
let app = createApp(base), ready = !DATABASE_URL; const linked = DATABASE_URL ? connect().then(x => { app = createApp({ ...base, ...x }); ready = true; }).catch(e => console.error('connect', e)) : null;
const NEEDS = /^\/(v1\/(?!(meal|workout|coach|report|extra)\b)|admin\/api\/)/;
const server = createServer(async (req, res) => { if (!ready && NEEDS.test(req.url ?? '')) await Promise.race([linked, wait(12000)]); app(req, res); });
server.listen(PORT, () => console.log('harukkini-server', PORT));
process.on('SIGTERM', () => { server.close(() => process.exit(0)); setTimeout(() => process.exit(0), 8000).unref(); });
