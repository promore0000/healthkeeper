/* 한 번 연 뒤에는 인터넷 없이도 앱이 열린다. 기록은 원래 기기에 있으므로 화면 파일만 저장한다.
   화면은 새것을 먼저 받아 보고, 끊겼거나 4초 넘게 답이 없을 때만 저장해 둔 것을 쓴다 */
const C = 'harukkini-1', HOME = '/';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil((async () => {
  const c = await caches.open(C), r = await fetch(HOME, { cache: 'reload' }), t = await r.clone().text(); if (!r.ok) throw 0; await c.put(HOME, r);
  await c.addAll([...t.matchAll(/(?:src|href)="(\/(?:index-|font\/)[^"]+)"/g)].map(m => m[1])); // 앱 본체와 글꼴 목록
})()); });
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
/* 이름에 내용 표시(해시)가 들어 있어 바뀌지 않는 파일 */
const fixed = u => /^\/(index-[0-9a-f]+\.js|_expo\/|assets\/|font\/)/.test(u.pathname);
const tidy = async c => { const k = (await c.keys()).filter(r => /\/index-[0-9a-f]+\.js/.test(r.url)); await Promise.all(k.slice(0, -2).map(r => c.delete(r))); };
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.mode === 'navigate') { if (u.pathname !== HOME) return;
    const net = fetch(e.request).then(r => { if (!r.ok) throw 0; const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(HOME, k))); return r; });
    e.respondWith(Promise.race([net, new Promise((_, no) => setTimeout(no, 4000))]).catch(async () => (await caches.match(HOME)) || net)); return; }
  if (!fixed(u)) return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(async c => { await c.put(e.request, k); await tidy(c); })); } return r; })));
});
