import Anthropic from '@anthropic-ai/sdk';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { createShared } from './shared.js';
import { createApp } from './app.js';
const { ANTHROPIC_API_KEY, RC_SECRET_KEY, FOOD_API_KEY, FOOD_API_URL, MODEL = 'claude-haiku-5-5', PORT = 3000, DATABASE_URL, ADMIN_KEY = '', DAILY_LIMIT = '300', FREE_LIMIT = '3' } = process.env;
if (!ANTHROPIC_API_KEY) console.warn('ANTHROPIC_API_KEY가 없어 AI 기능이 꺼져 있습니다.');
const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY ?? 'missing', timeout: 45000, maxRetries: 1 });
const ai = async ({ system, messages, schema, maxTokens }) => {
  const r = await client.messages.create({ model: MODEL, max_tokens: maxTokens, system, messages, ...(schema ? { output_config: { format: { type: 'json_schema', schema } } } : {}) });
  if (schema && r.stop_reason !== 'end_turn') throw new Error('incomplete: ' + r.stop_reason);
  const t = r.content.filter(c => c.type === 'text').map(c => c.text).join(''); if (!t) throw new Error('empty'); return t;
};
const cache = new Map();
const isPlus = async id => {
  if (!RC_SECRET_KEY) return false; const c = cache.get(id); if (c && c.until > Date.now()) return c.v;
  const r = await fetch('https://api.revenuecat.com/v1/subscribers/' + id, { headers: { authorization: 'Bearer ' + RC_SECRET_KEY }, signal: AbortSignal.timeout(5000) });
  if (!r.ok) throw new Error('revenuecat ' + r.status);
  const e = (await r.json()).subscriber?.entitlements?.plus; const v = !!e && (e.expires_date === null || new Date(e.expires_date) > new Date());
  if (cache.size > 20000) cache.clear(); cache.set(id, { v, until: Date.now() + (v ? 300e3 : 30e3) }); return v;
};
/** 식약처 식품영양성분 API. 주소와 항목 이름은 공공데이터포털에서 활용신청 후 받은 명세로 확인하고 필요하면 고친다. */
const foods = async q => {
  if (!FOOD_API_KEY || !FOOD_API_URL) return [];
  const u = new URL(FOOD_API_URL); Object.entries({ serviceKey: FOOD_API_KEY, type: 'json', pageNo: '1', numOfRows: '30', FOOD_NM_KR: q }).forEach(([k, v]) => u.searchParams.set(k, v));
  const j = await (await fetch(u, { signal: AbortSignal.timeout(8000) })).json(); const n = v => Number(String(v ?? '').replace(/,/g, '')) || 0;
  return (j.body?.items ?? []).map(i => ({ id: 'p' + i.FOOD_CD, name: i.FOOD_NM_KR, brand: i.MAKER_NM || undefined, serving: i.SERVING_SIZE || '100g', kcal: n(i.AMT_NUM1), protein: n(i.AMT_NUM3), fat: n(i.AMT_NUM4), carb: n(i.AMT_NUM6), sugar: n(i.AMT_NUM7), sodium: n(i.AMT_NUM13), source: 'public' })).filter(f => f.name && f.kcal);
};
let shared = null;
if (DATABASE_URL) try {
  const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5, ssl: /sslmode=require/.test(DATABASE_URL) ? { rejectUnauthorized: true } : undefined }); pool.on('error', e => console.error('db', e.message)); shared = await createShared(pool);
} catch (e) { console.error('공유 저장소에 연결하지 못했습니다:', e.message); }
createApp({ shared, adminKey: ADMIN_KEY, ai, isPlus, foods, aiReady: !!ANTHROPIC_API_KEY, webDir: fileURLToPath(new URL('../public', import.meta.url)), limits: { total: Number(DAILY_LIMIT), free: Number(FREE_LIMIT) } }).listen(PORT, () => console.log('healthkeeper-server', PORT));
