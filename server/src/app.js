import express from 'express';
import { accountRoutes, tokenOf, waysOf } from './account.js';
import { createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { checkSchema, checkSystem, coachPublic, coachSchema, coachSystem, mealSchema, mealSystem, reportSchema, reportSystem, workoutSchema, workoutSystem } from './prompts.js';
import { clip, mealText, shapeCoach, shapeMeal, shapeReport, shapeWorkout } from './shape.js';
import { page } from './pages.js';
import { cacheFor, packedJson, packedStatic } from './compress.js';
import { KINDS } from './foodbank.js';
import { mountBarcode } from './barcode.js'; import { mountRooms } from './rooms.js'; import { mountSuggest } from './suggest.js'; import { mountCommunity, cleanJpeg } from './community.js'; import { mountVoice } from './voice.js';

export const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Gemini 무료 API를 쓸 수 없는 지역: EEA, 스위스, 영국
const NO_FREE = new Set('AT BE BG HR CY CZ DK EE FI FR DE GR HU IE IT LV LT LU MT NL PL PT RO SK SI ES SE IS LI NO CH GB'.split(' '));
/** provider가 claude가 아니면 개인 기록을 AI에 보내지 않는 방식이다. claudeAi: x-ai 머리말로 Claude에 동의했다고 알린 앱이 쓴다
 * ai({system, messages, schema, maxTokens}) => string, isPlus(userId) => Promise<boolean>, foods(q) => Promise<Food[]> */
const MOVED = /^\/(about\/?|privacy|terms|support|index\.html)?$/;
export function createApp({ ai, isPlus, foods, limits = {}, aiReady = true, webDir, provider = 'claude', claudeAi = null, aiPlus = null, shared = null, bank = null, barcode = null, rooms = null, suggest = null, community = null, voice = null, account = null, logins = null, site = 'https://harukkini.onrender.com', adminKey = '', spent = null, counts = null, seed = null }) {
  // 통신사는 여러 사람이 주소 하나를 같이 쓴다. 주소 한도는 기계로 몰아치는 것만 막게 넉넉히 둔다
  const L = { free: 3, ad: 3, plus: 30, total: 2000, plusTotal: 2000, share: 20, minute: 600, ...limits }; L.ip ??= Math.min(300, Math.max(60, Math.floor(L.total / 5))); // 한 곳에서 모두의 하루 몫을 다 쓰지 못하게 5분의 1까지만
  let day = today(); let used = new Map(seed?.day === day ? seed.used : []); const from = spent?.day === day ? spent : null; let total = from?.free ?? 0; let plusTotal = from?.paid ?? 0; // 전체 횟수는 ai_usage의 오늘 합계에서 이어 센다
  // 무료 서버는 쉴 때마다 메모리가 빈다. 사람별 횟수는 임의 번호와 숫자만 하루 저장해, 하루 한도가 쉴 때마다 다시 채워지지 않게 한다. 접속 주소는 저장하지 않는다
  const keep = k => { if (counts && !/^(ip|adip):/.test(k)) counts.save(day, k, used.get(k) ?? 0).catch(e => console.error('counts', e?.message)); };
  const bump = (k, max) => { const n = used.get(k) ?? 0; if (n >= max) return false; used.set(k, n + 1); return true; };
  const free = provider !== 'claude', isClaude = req => free && req.get('x-ai') === 'claude', pick = req => (isClaude(req) ? claudeAi : ai);
  const blocked = req => free && !isClaude(req) && NO_FREE.has(req.get('cf-ipcountry') ?? '');
  const app = express();
  app.set('trust proxy', 1); app.disable('x-powered-by');
  app.use((req, res, next) => { res.set({ 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST,DELETE', 'access-control-allow-headers': 'content-type,x-user-id,x-ai,authorization', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'content-security-policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'none'", 'referrer-policy': 'no-referrer', 'strict-transport-security': 'max-age=15552000' }); req.method === 'OPTIONS' ? res.sendStatus(204) : next(); });
  // 사진과 음식 자료를 보내는 길만 크게 받는다. 나머지는 작은 요청만 읽어 메모리를 지킨다
  // 압축한 요청은 받지 않는다. 작은 요청이 풀리면서 수십 MB로 커지는 공격을 막는다
  const J = limit => express.json({ limit, inflate: false }), huge = J('24mb'), big = J('4mb'), small = J('256kb'); const BIG = /^\/(v1\/(meal|label|shared|community)|admin\/api\/foods)\/?$/;
  let minute0 = 0, flood = new Map(); const ipOf = req => req.get('cf-connecting-ip') ?? req.ip ?? ''; const ipKey = req => createHash('sha256').update(ipOf(req)).digest('hex').slice(0, 16);
  app.use(/^\/(v1|auth|admin\/api)\//, (req, res, next) => { const m = Math.floor(Date.now() / 60e3); if (m !== minute0) { minute0 = m; flood = new Map(); } const n = (flood.get(ipOf(req)) ?? 0) + 1; flood.set(ipOf(req), n); n > L.minute ? res.status(429).json({ error: '요청이 너무 많아요. 잠시 후 다시 해주세요.' }) : next(); });
  // 로그인한 사람만 큰 백업을 보낼 수 있다. 확인하기 전에는 내용을 읽지 않는다. 동시에 받는 큰 요청의 합도 묶어 메모리를 지킨다
  let holding = 0; const HOLD = 80e6;
  const heavy = (parse, max) => (req, res, next) => { const n = Math.min(max, Number(req.get('content-length') ?? max) || 0); if (n > 256e3) { if (holding + n > HOLD) return res.set('connection', 'close').status(503).json({ error: '지금은 요청이 많아요. 잠시 후 다시 해주세요.' }); holding += n; res.once('close', () => { holding -= n; }); } parse(req, res, next); };
  const bigIn = heavy(big, 4e6), hugeIn = heavy(huge, 24e6);
  app.use(async (req, res, next) => {
    if (req.path !== '/v1/backup' || req.method !== 'POST') return (BIG.test(req.path) ? bigIn : small)(req, res, next);
    if (!account) return res.set('connection', 'close').status(503).json({ error: '로그인을 준비하고 있어요.' });
    try { const t = tokenOf(req), id = t && await account.who(t); if (!id) return res.set('connection', 'close').status(401).json({ error: '다시 로그인해 주세요.' }); req.account = id; } catch (e) { console.error('account', e?.message); return res.set('connection', 'close').status(500).json({ error: '잠시 후 다시 시도해 주세요.' }); }
    hugeIn(req, res, next);
  });
  app.use(packedJson);
  // 옛 주소의 화면은 새 사이트로 넘긴다. 앱이 쓰는 /v1, 상태 확인, 관리자 화면은 여기 남는다
  app.get(MOVED, (req, res, next) => (req.hostname === 'healthkeeper-bknw.onrender.com' ? res.set('cache-control', 'public, max-age=3600').redirect(301, 'https://harukkini.onrender.com' + (req.path === '/index.html' ? '/' : req.path)) : next()));
  app.get('/health', (_q, r) => r.json({ ok: true, ai: aiReady, provider, claude: !!claudeAi, shared: !!shared, login: waysOf(account, logins).includes('google'), logins: waysOf(account, logins).filter(k => !logins[k].trial), trial: waysOf(account, logins).filter(k => logins[k].trial), plus: !!aiPlus, limits: { free: L.free, plus: L.plus, ad: L.ad } }));
  for (const p of ['privacy', 'terms', 'support']) app.get('/' + p, (_q, r) => r.type('html').send(page(p, claudeAi ? 'claude-free' : provider, !!aiPlus)));

  if (webDir) app.use(packedStatic(webDir), express.static(webDir, { setHeaders: (res, p) => res.set('cache-control', cacheFor(p)) }));

  const guard = async (req, res, next) => {
    const id = req.get('x-user-id') ?? ''; if (!UUID.test(id)) return res.status(401).json({ error: '잘못된 요청이에요.' });
    if (!aiReady) return res.status(503).json({ error: 'AI 키가 아직 연결되지 않았어요. 운영자가 설정을 마치면 바로 쓸 수 있어요.' });
    const plus = await isPlus(id).catch(e => { console.error('plus', e?.message); return false; });
    // Plus는 유료 AI를 따로 쓴다. 무료 한도와 섞이지 않는다
    const paid = plus && !!aiPlus; req.ai = paid ? aiPlus : pick(req); req.paid = paid;
    if (!req.ai) return res.status(503).json({ error: isClaude(req) ? 'AI를 준비하고 있어요. 잠시 후 다시 이용해 주세요.' : '앱을 새 버전으로 업데이트하면 AI를 쓸 수 있어요.' });
    if (!paid && blocked(req)) return res.status(503).json({ error: '이 지역에서는 AI 기능을 쓸 수 없어요.' });
    if (day !== today()) { day = today(); used = new Map(); total = 0; plusTotal = 0; }
    if (paid ? plusTotal >= L.plusTotal : total >= L.total) return res.status(429).json({ error: '오늘은 이용이 많아 AI 기능을 잠시 쉬고 있어요. 내일 다시 이용해 주세요.' });
    const ip = 'ip:' + createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16);
    if (!plus && !bump(ip, L.ip)) return res.status(429).json({ error: '잠시 후 다시 이용해 주세요.' });
    if (!bump(id, plus ? L.plus : L.free + (used.get('ad:' + id) ?? 0))) return res.status(402).json({ error: plus ? '오늘 사용할 수 있는 횟수를 모두 썼어요. 내일 다시 이용해 주세요.' : `오늘 쓸 수 있는 무료 AI를 모두 썼어요. 내일 다시 쓸 수 있어요.` });
    const mark = () => keep(id); if (paid) plusTotal++; else total++; mark(); req.refund = () => { used.set(id, Math.max(0, (used.get(id) ?? 1) - 1)); if (paid) plusTotal--; else total--; mark(); };
    next();
  };
  const run = f => async (req, res) => {
    try { const out = await f(req.body ?? {}, req.ai, req.paid); if (!out) { req.refund(); return res.status(400).json({ error: '내용을 입력해 주세요.' }); } res.json(out); }
    catch (e) { req.refund(); console.error('ai', e?.status ?? '', e?.message); if (e?.busy) return res.status(429).json({ error: '지금은 AI 이용이 많아요. 잠시 후나 내일 다시 이용해 주세요.' }); res.status(502).json({ error: '지금은 답을 가져오지 못했어요.' }); }
  };

  // ---- 광고를 보고 받는 추가 횟수 ----
  // 번호는 앱이 스스로 만든 값이라 광고를 정말 봤는지 따져도 막는 힘이 없다. 하루 L.ad번, 접속 주소 한도, 전체 한도로 지킨다
  const mine = (req, res, next) => { req.user = req.get('x-user-id') ?? ''; if (!UUID.test(req.user)) return res.status(401).json({ error: '잘못된 요청이에요.' }); roll(); res.set('cache-control', 'no-store'); next(); };
  const extra = id => (!aiReady || total >= L.total ? 0 : Math.max(0, L.ad - (used.get('ad:' + id) ?? 0)));
  app.get('/v1/extra', mine, (req, res) => res.json({ left: extra(req.user) }));
  app.post('/v1/extra', mine, (req, res) => { const ip = 'adip:' + createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16); if (!bump(ip, L.ip) || !bump('ad:' + req.user, L.ad)) return res.status(429).json({ error: '오늘은 더 받을 수 없어요.' }); keep('ad:' + req.user); res.json({ left: extra(req.user) }); });

  app.post('/v1/meal', guard, run(async (b, ai) => {
    const text = clip(b.text, 500); const image = typeof b.image === 'string' && b.image.length < 3500000 && /^[A-Za-z0-9+/=]+$/.test(b.image) ? b.image : '';
    if (!text && !image) return null;
    const content = [...(image ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }] : []), { type: 'text', text: mealText(text, clip(b.before, 500)) }];
    return shapeMeal(JSON.parse(await ai({ system: mealSystem, messages: [{ role: 'user', content }], schema: mealSchema, maxTokens: 1500 })));
  }));
  app.post('/v1/workout', guard, run(async (b, ai) => {
    const text = clip(b.text, 500); if (!text) return null;
    return shapeWorkout(JSON.parse(await ai({ system: workoutSystem, messages: [{ role: 'user', content: text }], schema: workoutSchema, maxTokens: 800 })));
  }));
  app.post('/v1/coach', guard, run(async (b, ai, paid) => {
    const msgs = (Array.isArray(b.messages) ? b.messages : []).slice(-12).map(m => ({ role: m?.role === 'assistant' ? 'assistant' : 'user', content: clip(m?.text, m?.role === 'assistant' ? 1800 : 1000) })).filter(m => m.content);
    while (msgs.length && msgs[0].role !== 'user') msgs.shift();
    if (!msgs.length || msgs.at(-1).role !== 'user') return null;
    // 무료 AI에는 개인 기록을 보내지 않는다. 앱이 보내더라도 버린다. Plus도 동의해서 앱이 보낸 때만 쓴다.
    const system = (free && !paid) || (paid && !clip(b.context, 3000)) ? `${coachPublic}\n현재 한국 시각: ${new Date(Date.now() + 9 * 3600e3).toISOString().slice(11, 16)}` : `${coachSystem}\n\n<user_data>\n${clip(b.context, 3000).replace(/[<>]/g, '')}\n</user_data>`;
    const out = shapeCoach(await ai({ system, messages: msgs, schema: coachSchema, maxTokens: 2500, fast: true }), msgs.filter(m => m.role === 'user').map(m => m.content).join('\n')); if (!out.text) throw new Error('empty'); return out;
  }));
  app.post('/v1/report', guard, run(async (b, ai, paid) => {
    const c = clip(b.context, 3000); if (!c || (free && !paid)) return null;
    return shapeReport(JSON.parse(await ai({ system: reportSystem, messages: [{ role: 'user', content: c }], schema: reportSchema, maxTokens: 800 })));
  }));
  // ---- 식단 공유 ----
  const who = (req, res, next) => {
    if (!shared) return res.status(503).json({ error: '식단 공유를 준비하고 있어요.' });
    req.user = req.get('x-user-id') ?? ''; if (!UUID.test(req.user)) return res.status(401).json({ error: '잘못된 요청이에요.' });
    if (req.params.id && !UUID.test(req.params.id)) return res.status(404).json({ error: '찾을 수 없어요.' }); next();
  };
  const safe = f => async (req, res) => { try { await f(req, res); } catch (e) { console.error('shared', e?.message); if (!res.headersSent) res.status(500).json({ error: '잠시 후 다시 시도해 주세요.' }); } };
  /** 같은 곳에서 같은 것을 신고하면 하루에 한 번만 센다. 한 사람이 번호를 바꿔 가며 남의 글을 숨기지 못하게 한다 */
  const alone = (req, id) => { roll(); return bump(`one:${id}:${ipKey(req)}`, 1); };
  const roll = () => { if (day !== today()) { day = today(); used = new Map(); total = 0; plusTotal = 0; } };
  app.post('/v1/ai-report', who, safe(async (req, res) => {
    const b = req.body ?? {}, text = clip(b.text, 2000), reason = clip(b.reason, 60); if (!['coach', 'meal', 'report', 'food'].includes(b.kind) || !text || !reason) return res.status(400).json({ error: '잘못된 요청이에요.' });
    roll(); if (!bump('flag:' + req.user, 20) || !bump('fip:' + createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16), 60)) return res.status(429).json({ error: '오늘은 더 신고할 수 없어요.' });
    await shared.flagAi({ kind: b.kind, reason, text }); res.json({ ok: true });
  }));
  app.get('/v1/shared', who, safe(async (req, res) => res.json({ items: await shared.find(req.user, clip(req.query.q, 30)) })));
  app.post('/v1/shared', who, safe(async (req, res) => {
    const b = req.body ?? {}; const v = shared.check(b); if (typeof v === 'string') return res.status(400).json({ error: v });
    if (await shared.banned(req.user)) return res.status(403).json({ error: '운영 규칙을 어겨 식단 공유가 제한됐어요. 기록 기능은 계속 쓸 수 있어요.' });
    roll(); const ip = 'sip:' + createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16);
    if (!bump('share:' + req.user, L.share) || !bump(ip, L.share * 3)) return res.status(429).json({ error: `하루에 ${L.share}개까지 공유할 수 있어요.` });
    const image = typeof b.image === 'string' && b.image.length < 700000 && /^\/9j[A-Za-z0-9+/=]+$/.test(b.image) ? cleanJpeg(Buffer.from(b.image, 'base64'))?.data.toString('base64') ?? '' : ''; let photo = null, note = b.image && !image ? '올릴 수 없는 형식이라 사진 없이 공유했어요.' : ''; // 찍은 장소 같은 촬영 정보는 지운다
    // 사진은 AI가 음식 사진인지 확인한 뒤에만 공개한다. 확인할 수 없으면 사진 없이 공유한다.
    if (image) {
      if (!aiReady || !pick(req) || blocked(req) || total >= L.total || !bump('ip:' + ipKey(req), L.ip)) note = '사진을 확인할 수 없어서 사진 없이 공유했어요.';
      else try {
        total++; const r = JSON.parse(await pick(req)({ system: checkSystem, messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: `제목: ${v.title}\n음식: ${v.foods.map(f => f.name).join(', ')}` }] }], schema: checkSchema, maxTokens: 200 }));
        if (r.textOk === false) return res.status(400).json({ error: '음식과 관련 없는 이름은 공유할 수 없어요.' });
        if (r.photoOk === true) photo = Buffer.from(image, 'base64'); else note = '음식만 나온 사진이 아니어서 사진 없이 공유했어요.';
      } catch (e) { console.error('check', e?.message); note = '사진을 확인할 수 없어서 사진 없이 공유했어요.'; }
    }
    res.json({ id: await shared.add(req.user, { ...v, photo }), photo: !!photo, note });
  }));
  app.get('/v1/shared/:id/photo', safe(async (req, res) => { const p = shared && UUID.test(req.params.id) ? await shared.photo(req.params.id) : null; p ? res.set('cache-control', 'public, max-age=3600').type('jpeg').send(p) : res.sendStatus(404); }));
  app.post('/v1/shared/:id/use', who, (req, res, next) => limit('suse', 200)(req, res, next), safe(async (req, res) => { await shared.use(req.user, req.params.id); res.json({ ok: true }); }));
  app.post('/v1/shared/:id/report', who, safe(async (req, res) => { roll(); if (!bump('report:' + req.user, 20)) return res.status(429).json({ error: '내일 다시 신고해 주세요.' }); await shared.report(req.user, req.params.id, req.body?.reason, !alone(req, req.params.id)); res.json({ ok: true }); }));
  app.delete('/v1/shared', who, safe(async (req, res) => { await shared.removeAll(req.user); res.json({ ok: true }); }));
  app.delete('/v1/shared/:id', who, safe(async (req, res) => { (await shared.remove(req.user, req.params.id)) ? res.json({ ok: true }) : res.status(404).json({ error: '찾을 수 없어요.' }); }));
  // ---- 관리자 ----
  const dig = v => createHash('sha256').update(v).digest(); const tries = new Map();
  const admin = (req, res, next) => {
    res.set('cache-control', 'no-store'); if (!shared || adminKey.length < 16) return res.status(503).json({ error: '관리자 기능이 꺼져 있어요.' });
    const ip = req.get('cf-connecting-ip') ?? req.ip ?? ''; const t = tries.get(ip); const open = !t || t.until < Date.now();
    if (!open && t.n >= 10) return res.status(429).json({ error: '여러 번 틀려서 잠시 막았어요. 1시간 뒤에 다시 해주세요.' });
    if (timingSafeEqual(dig(req.get('x-admin-key') ?? ''), dig(adminKey))) { tries.delete(ip); return next(); }
    if (tries.size > 5000) tries.clear(); tries.set(ip, { n: open ? 1 : t.n + 1, until: open ? Date.now() + 3600e3 : t.until }); res.status(401).json({ error: '관리자 키가 맞지 않아요.' });
  };
  const adminFile = f => (_q, res) => res.set({ 'cache-control': 'no-cache', 'x-robots-tag': 'noindex', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', 'content-security-policy': "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'" }).sendFile(fileURLToPath(new URL('../admin/' + f, import.meta.url)));
  app.get('/admin', adminFile('index.html')); app.get('/admin/app.js', adminFile('app.js')); app.get('/admin/csv.js', adminFile('csv.js'));
  app.get('/admin/api/summary', admin, safe(async (_q, res) => { roll(); res.json({ ...await shared.adminSummary(), ai: { used: total, limit: L.total, on: aiReady, users: [...used.keys()].filter(k => UUID.test(k)).length, days: await shared.usage() } }); }));
  app.get('/admin/api/items', admin, safe(async (req, res) => { const v = req.query.view; if (!['reported', 'hidden', 'all'].includes(v)) return res.sendStatus(400); res.json({ items: await shared.adminList(v, clip(req.query.q, 30)) }); }));
  app.get('/admin/api/items/:id/photo', admin, safe(async (req, res) => { const p = UUID.test(req.params.id) ? await shared.adminPhoto(req.params.id) : null; p ? res.type('jpeg').send(p) : res.sendStatus(404); }));
  app.post('/admin/api/items/:id/:action', admin, safe(async (req, res) => { if (!UUID.test(req.params.id) || !['delete', 'restore', 'hide'].includes(req.params.action)) return res.sendStatus(404); await shared.moderate(req.params.id, req.params.action); res.json({ ok: true }); }));
  app.get('/admin/api/ai', admin, safe(async (_q, res) => { res.json({ items: await shared.aiReports() }); }));
  app.post('/admin/api/ai/:id/done', admin, safe(async (req, res) => { if (!UUID.test(req.params.id)) return res.sendStatus(404); await shared.clearAi(req.params.id); res.json({ ok: true }); }));
  app.post('/admin/api/authors/:author/:action', admin, safe(async (req, res) => { if (!/^[0-9a-f]{20}$/.test(req.params.author) || !['ban', 'unban'].includes(req.params.action)) return res.sendStatus(404); await shared.ban(req.params.author, req.params.action === 'ban'); res.json({ ok: true }); }));

  /** 하루에 max번까지만 허락한다. 사람과 접속 주소를 함께 센다 */
  const limit = (name, max) => (req, res, next) => { roll(); const ip = createHash('sha256').update(req.get('cf-connecting-ip') ?? req.ip ?? '').digest('hex').slice(0, 16); const id = UUID.test(req.get('x-user-id') ?? '') ? req.get('x-user-id') : ip; bump(`${name}ip:${ip}`, max * 5) && bump(`${name}:${id}`, max) ? next() : res.status(429).json({ error: '오늘은 더 할 수 없어요. 내일 다시 해주세요.' }); };
  /** 커뮤니티 확인도 하루 전체 한도에 넣고, 무료 AI를 쓸 수 없는 지역은 거른다 */
  const mayAi = req => { roll(); if (!pick(req) || blocked(req) || total >= L.total || !bump('ip:' + ipKey(req), L.ip)) return false; total++; return true; };
  accountRoutes(app, { account, logins, site, bump: (k, n) => { roll(); return bump(k, n); } });
  const deps = { alone, who, safe, admin, clip, limit, pick, aiReady, mayAi, guard, run, bank }; mountBarcode(app, { ...deps, store: barcode }); mountRooms(app, { ...deps, store: rooms }); mountSuggest(app, { ...deps, store: suggest }); mountCommunity(app, { ...deps, store: community }); mountVoice(app, { ...deps, store: voice });

  const seen = new Map(); const kindOk = k => KINDS.includes(k);
  app.get('/admin/api/foods', admin, safe(async (_q, res) => { bank ? res.json({ sets: await bank.status() }) : res.status(503).json({ error: '음식 저장소가 연결되지 않았어요.' }); }));
  app.post('/admin/api/foods', admin, safe(async (req, res) => {
    const { kind, run, rows, done } = req.body ?? {}; if (!bank) return res.status(503).json({ error: '음식 저장소가 연결되지 않았어요.' });
    if (!kindOk(kind) || !Number.isSafeInteger(run) || run <= 0) return res.status(400).json({ error: '잘못된 요청이에요.' });
    if (done) { const r = await bank.finish(kind, run); seen.clear(); return r.ok ? res.json(r) : res.status(409).json({ error: '들어온 음식이 예전보다 너무 적어서 예전 자료를 지우지 않았어요. 파일을 확인해 주세요.' }); }
    if (!Array.isArray(rows) || rows.length > 3000) return res.status(400).json({ error: '잘못된 요청이에요.' }); res.json({ n: await bank.put(kind, run, rows) });
  }));
  /** 저장소를 부르는 검색은 접속 주소마다 1분에 300번까지. 통신사는 여러 사람이 한 주소를 쓰므로 넉넉히 둔다 */
  let minute = 0, hits = new Map();
  const calm = (req, res, next) => { const m = Math.floor(Date.now() / 60e3); if (m !== minute) { minute = m; hits = new Map(); } const ip = req.get('cf-connecting-ip') ?? req.ip ?? '', n = (hits.get(ip) ?? 0) + 1; hits.set(ip, n); n > 300 ? res.status(429).json({ error: '잠시 후 다시 찾아주세요.' }) : next(); };
  app.get('/v1/foods', calm, async (req, res) => {
    const q = clip(req.query.q, 30).replace(/\s+/g, ' ').toLowerCase(); if (!q || (q.length < 2 && !/[가-힣]/.test(q))) return res.json({ foods: [] });
    try {
      // 답 대신 약속을 담아 두면 같은 말을 동시에 찾아도 저장소는 한 번만 부른다. 40개짜리 답이 하나에 20KB쯤이라 1,000개까지만 둔다
      let f = seen.get(q); if (f) seen.delete(q); else { f = foods(q); f.catch(() => seen.delete(q)); if (seen.size >= 1000) seen.delete(seen.keys().next().value); } seen.set(q, f);
      const r = await f; if (!bank) seen.delete(q); res.set('cache-control', 'public, max-age=600').json({ foods: r, ...(r.hint && { hint: r.hint }) });
    } catch (e) { console.error('foods', e?.message); res.status(503).json({ error: '음식 자료를 잠시 불러오지 못했어요.' }); }
  });
  app.use((err, _q, res, _n) => { const c = err.status >= 400 && err.status < 500 ? err.status : 500; if (c === 500) console.error('app', err?.message); if (!res.headersSent) res.status(c).json({ error: '요청을 처리하지 못했어요.' }); });
  return app;
}
