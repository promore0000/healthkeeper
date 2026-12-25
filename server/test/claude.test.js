import { test } from 'node:test'; import assert from 'node:assert/strict'; import { claude } from '../src/ai.js'; import { createApp } from '../src/app.js';
const id = '00000000-0000-4000-8000-000000000001';
const open = o => { const s = createApp({ provider: 'free', isPlus: async () => false, foods: async () => [], ...o }).listen(0); return { url: `http://127.0.0.1:${s.address().port}`, end: () => { s.close(); s.closeAllConnections(); } }; };
const post = (url, path, body, h = {}) => fetch(url + path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-user-id': id, ...h }, body: JSON.stringify(body) });
const reply = JSON.stringify({ answer: '두부 반 모를 드셔보세요.', sections: [], tip: '', topic: 'food', foods: [], workouts: [], next: [] });
test('Claude에 동의한 앱만 Claude로, 예전 앱은 Gemini로 보낸다', async () => {
  const c = [], g = []; const s = open({ claudeAi: async a => { c.push(a); return reply; }, ai: async a => { g.push(a); return reply; } }); const body = { messages: [{ role: 'user', text: '아침 뭐 먹지' }], context: '체중 70kg' };
  assert.equal((await post(s.url, '/v1/coach', body, { 'x-ai': 'claude' })).status, 200); assert.deepEqual([c.length, g.length], [1, 0]); assert.ok(!JSON.stringify(c).includes('70kg'));
  assert.equal((await post(s.url, '/v1/coach', body)).status, 200); assert.deepEqual([c.length, g.length], [1, 1]);
  assert.equal((await post(s.url, '/v1/coach', body, { 'cf-ipcountry': 'DE' })).status, 503); assert.equal((await post(s.url, '/v1/report', body, { 'x-ai': 'claude' })).status, 400);
  const t = await (await fetch(s.url + '/privacy')).text(); assert.match(t, /Claude API/); assert.ok(!t.includes('위 요약')); assert.match(await (await fetch(s.url + '/terms')).text(), /만 18세/); assert.equal((await (await fetch(s.url + '/health')).json()).claude, true); s.end();
});
test('Claude 키가 없으면 다른 회사로 넘기지 않는다', async () => {
  let g = 0; const s = open({ ai: async () => { g++; return reply; } }); const r = await post(s.url, '/v1/coach', { messages: [{ role: 'user', text: '안녕' }] }, { 'x-ai': 'claude' }); assert.equal(r.status, 503); assert.equal(g, 0); s.end();
});
test('Claude 요청 모양과 사용량 기록', async () => {
  const seen = [], use = []; const ai = claude({ onUsage: u => use.push(u), client: { messages: { create: async x => { seen.push(x); return { stop_reason: 'end_turn', content: [{ type: 'thinking' }, { type: 'text', text: '{}' }], usage: { input_tokens: 10, output_tokens: 3 } }; } } } });
  assert.equal(await ai({ system: 's', messages: [], schema: { type: 'object' }, maxTokens: 200 }), '{}'); assert.equal(seen[0].output_config.format.type, 'json_schema'); assert.ok(seen[0].max_tokens > 1000); assert.deepEqual(use, [{ model: 'claude-haiku-5-5', tin: 10, tout: 3 }]);
});
