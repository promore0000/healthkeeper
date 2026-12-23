import { test } from 'node:test'; import assert from 'node:assert/strict'; import http from 'node:http'; import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs'; import { tmpdir } from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { brotliDecompressSync, gunzipSync } from 'node:zlib'; import { createApp } from '../src/app.js';
const top = mkdtempSync(path.join(tmpdir(), 'hk-')), web = path.join(top, 'web'); mkdirSync(web); const JS = 'console.log("안녕");\n'.repeat(400), NAME = `index-${'a1'.repeat(16)}.js`; writeFileSync(path.join(web, NAME), JS); writeFileSync(path.join(web, 'index.html'), '<!doctype html>' + '<p>하루끼니</p>'.repeat(200)); writeFileSync(path.join(web, 'a.png'), Buffer.alloc(3000)); writeFileSync(path.join(top, 'secret.txt'), 'x'.repeat(3000));
let calls = 0, fail = false; const many = Array.from({ length: 40 }, (_, i) => ({ id: 'p' + i, name: '김치찌개 ' + i, kcal: 200 }));
const s = createApp({ ai: async () => '{}', isPlus: async () => false, bank: {}, webDir: web, foods: async () => { calls++; if (fail) throw new Error('x'); await new Promise(r => setTimeout(r, 30)); return Object.assign([...many], { hint: '김치찌개' }); } }).listen(0); s.unref();
const ask = (p, h = {}, body) => new Promise((ok, no) => { const r = http.request({ port: s.address().port, path: p, method: body ? 'POST' : 'GET', headers: { connection: 'close', ...(body && { 'content-type': 'application/json' }), ...h } }, x => { const b = []; x.on('data', d => b.push(d)).on('end', () => ok({ status: x.statusCode, h: x.headers, body: Buffer.concat(b) })); }); r.on('error', no); r.end(body); });
test('화면 파일은 압축하고 오래 담아 둔다', async () => {
  for (const [enc, un] of [['br', brotliDecompressSync], ['gzip', gunzipSync]]) { const r = await ask('/' + NAME, { 'accept-encoding': enc }); assert.equal(r.h['content-encoding'], enc); assert.equal(un(r.body).toString(), JS); assert.match(r.h['cache-control'], /immutable/); assert.match(r.h.vary, /Accept-Encoding/); assert.ok(r.body.length < JS.length / 5); }
  const root = await ask('/', { 'accept-encoding': 'br' }); assert.equal(root.h['cache-control'], 'no-cache'); assert.match(root.h['content-type'], /html/); assert.equal((await ask('/', { 'accept-encoding': 'br', 'if-none-match': root.h.etag })).status, 304);
  const raw = await ask('/' + NAME); assert.equal(raw.h['content-encoding'], undefined); assert.equal(raw.body.toString(), JS); assert.equal((await ask('/a.png', { 'accept-encoding': 'br' })).h['content-encoding'], undefined);
});
test('폴더 밖의 파일은 주지 않는다', async () => { for (const p of ['/../secret.txt', '/..%2fsecret.txt', '/%2e%2e/secret.txt', '/x/../../secret.txt', '/%00.js', '/%E0%A4%A.js']) { const r = await ask(p, { 'accept-encoding': 'br' }); assert.ok(r.status >= 400 && r.status < 500, p + r.status); } });
test('검색 답은 압축하고, 같은 말은 저장소를 한 번만 부른다', async () => {
  const q = '/v1/foods?q=' + encodeURIComponent('김치찌개'); const [a, b] = await Promise.all([ask(q, { 'accept-encoding': 'gzip' }), ask(q)]); assert.equal(calls, 1); assert.equal(a.h['content-encoding'], 'gzip'); assert.deepEqual(JSON.parse(gunzipSync(a.body)), JSON.parse(b.body)); assert.equal(JSON.parse(b.body).hint, '김치찌개'); assert.equal(JSON.parse(b.body).foods.length, 40);
  fail = true; const bad = '/v1/foods?q=' + encodeURIComponent('실패'); assert.equal((await ask(bad)).status, 503); fail = false; assert.equal((await ask(bad)).status, 200); // 실패는 담아 두지 않는다
  assert.deepEqual(JSON.parse((await ask('/v1/foods?q=a')).body), { foods: [] }); assert.deepEqual(JSON.parse((await ask('/v1/foods?q[]=aa&q[]=bb')).body), { foods: [] });
});
test('큰 요청과 깨진 요청', async () => { assert.equal((await ask('/v1/coach', {}, JSON.stringify({ text: 'a'.repeat(300000) }))).status, 413); assert.equal((await ask('/v1/coach', {}, '{bad')).status, 400); assert.equal((await ask('/v1/meal', {}, JSON.stringify({ image: 'a'.repeat(300000) }))).status, 401); });
test('검색을 너무 자주 하면 잠시 막는다', async () => { let last; for (let i = 0; i < 310; i++) last = await ask('/v1/foods?q=aa', { 'cf-connecting-ip': '9.9.9.9' }); assert.equal(last.status, 429); assert.equal((await ask('/v1/foods?q=aa')).status, 200); });
test('저장소가 없거나 늦어도 서버는 먼저 열린다', async () => {
  const port = 38000 + Math.floor(Math.random() * 2000), p = spawn(process.execPath, [fileURLToPath(new URL('../src/index.js', import.meta.url))], { env: { ...process.env, PORT: String(port), DATABASE_URL: 'postgres://x@127.0.0.1:1/x', ADMIN_KEY: 'k'.repeat(16) }, stdio: 'ignore' });
  try { let r; const t = Date.now(); while (Date.now() - t < 10000) { r = await fetch(`http://127.0.0.1:${port}/health`).catch(() => null); if (r) break; await new Promise(x => setTimeout(x, 100)); } assert.equal(r?.status, 200); assert.equal((await r.json()).shared, false); assert.equal((await fetch(`http://127.0.0.1:${port}/privacy`)).status, 200); } finally { p.kill(); }
});
test('검색 로봇이 읽을 파일과 소개 페이지가 있다', async () => {
  const { readFileSync } = await import('node:fs'); const pub = f => readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
  assert.match(pub('robots.txt'), /Disallow: \/admin/); assert.match(pub('sitemap.xml'), /<loc>https:\/\/[^<]+\/about\/<\/loc>/); assert.match(pub('index.html'), /<h1>하루끼니<\/h1>/); assert.match(pub('about/index.html'), /rel="canonical"/); assert.doesNotMatch(pub('index.html'), /noindex/);
});
test('옛 주소의 화면만 새 사이트로 넘긴다', async () => {
  const { createApp } = await import('../src/app.js'); const { request } = await import('node:http'); const s = createApp({ ai: {}, aiReady: false, limits: {}, foods: async () => [], webDir: null }).listen(0); await new Promise(r => s.once('listening', r));
  const get = (p, host) => new Promise((ok, no) => request({ port: s.address().port, path: p, headers: { host } }, r => { r.resume(); ok([r.statusCode, r.headers.location]); }).on('error', no).end()); const old = 'healthkeeper-bknw.onrender.com';
  try {
    assert.deepEqual(await get('/', old), [301, 'https://harukkini.onrender.com/']); assert.deepEqual(await get('/privacy', old), [301, 'https://harukkini.onrender.com/privacy']); assert.deepEqual(await get('/about/', old), [301, 'https://harukkini.onrender.com/about/']);
    for (const p of ['/health', '/privacy']) assert.equal((await get(p, p === '/health' ? old : 'localhost'))[0], 200); assert.equal((await get('/admin', old))[1], undefined); assert.equal((await get('/v1/foods?q=a', old))[1], undefined);
  } finally { s.close(); }
});
