import { test } from 'node:test'; import assert from 'node:assert/strict'; import { PGlite } from '@electric-sql/pglite'; import { createApp } from '../src/app.js'; import { createShared, authorOf } from '../src/shared.js'; import { cleanName, createRooms, stateOf } from '../src/rooms.js';
const U = n => `00000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`; const K = { 'x-admin-key': 'k'.repeat(16) };
let clock = Date.parse('2026-12-21T03:00:00Z'); const db = new PGlite(); const shared = await createShared(db); const rooms = await createRooms(db, { now: () => clock });
const s = createApp({ ai: async () => '{}', isPlus: async () => false, foods: async () => [], shared, rooms, adminKey: 'k'.repeat(16) }).listen(0); s.unref(); const base = `http://127.0.0.1:${s.address().port}`; let ip = 0;
const go = async (m, p, n, b, h = {}) => { const r = await fetch(base + p, { method: m, headers: { 'content-type': 'application/json', 'x-user-id': typeof n === 'number' ? U(n) : '', 'cf-connecting-ip': `10.0.${++ip >> 8}.${ip & 255}`, connection: 'close', ...h }, body: b && JSON.stringify(b) }); return { status: r.status, body: await r.json().catch(() => ({})) }; };
const make = async (n, name = '아침 산책') => (await go('POST', '/v1/rooms', n, { name, color: 'sky', nick: '방장' + n, mine: 'mint' })).body;
const join = (n, code, nick = '친구' + n) => go('POST', '/v1/rooms/join', n, { code, nick, color: 'pink' }); const see = async (n, id) => (await go('GET', '/v1/rooms/' + id, n)).body; const mid = (r, nick) => r.members.find(m => m.nick === nick)?.id;
const day = n => new Date(clock + 9 * 3600e3 + n * 864e5).toISOString().slice(0, 10);

test('방을 만들고 코드로 들어온다. 번호는 드러나지 않는다', async () => {
  const { id, code } = await make(1); assert.match(code, /^[A-HJKMNP-Z2-9]{6}$/); const p = (await go('POST', '/v1/rooms/peek', 2, { code: code.toLowerCase().slice(0, 3) + ' ' + code.slice(3) })).body; assert.equal(p.name, '아침 산책'); assert.equal(p.count, 1); assert.equal(p.joined, false); assert.ok(!JSON.stringify(p).includes('방장1'));
  assert.equal((await go('GET', '/v1/rooms/' + id, 2)).status, 404); assert.equal((await join(2, code)).status, 200); assert.equal((await join(2, code)).status, 200); assert.equal((await join(3, code, '친구2')).status, 400);
  const r = await see(2, id); assert.equal(r.members.length, 2); assert.equal(r.host, false); assert.equal(r.members[1].me, true); const raw = JSON.stringify(r); for (const n of [1, 2]) assert.ok(!raw.includes(U(n)) && !raw.includes(authorOf(U(n))));
  assert.equal((await go('POST', '/v1/rooms/peek', 9, { code: 'AAAAAA' })).status, 404); assert.equal((await go('GET', '/v1/rooms', 'x')).status, 401);
});
test('나쁜 이름과 연락처를 막는다', async () => {
  for (const x of ['', '  ', '씨 발', '010-1234-5678', '먹토방', '이틀 굶기', '\u200b', '...', '가'.repeat(11), 'http://a.b', 5, null]) assert.equal(cleanName(x, 10), null, String(x));
  assert.equal(cleanName('  하늘\u200b  달 ', 10), '하늘 달'); assert.equal((await go('POST', '/v1/rooms', 4, { name: '카톡 아이디', nick: '가나' })).status, 400); assert.equal((await go('POST', '/v1/rooms', 4, { name: '산책', nick: '병신' })).status, 400);
});
test('한 사람 5개, 한 방 20명', async () => {
  const ids = []; for (let i = 0; i < 5; i++) ids.push(await make(10, '방' + i)); assert.match((await go('POST', '/v1/rooms', 10, { name: '여섯', nick: '가' })).body.error, /5개/);
  const got = await Promise.all(Array.from({ length: 21 }, (_, i) => join(20 + i, ids[0].code))); assert.equal(got.filter(x => x.status === 200).length, 19); assert.equal((await see(10, ids[0].id)).members.length, 20);
});
test('기록 여부는 최근 7일만, 배틀 점수는 상한까지만 받는다', async () => {
  const { id, code } = await make(41); assert.equal((await go('POST', `/v1/rooms/${id}/battle`, 41, { kind: 'minutes', mode: 'each' })).status, 400); await join(42, code); await join(43, code);
  for (const kind of ['weight', 'kcal', 'fast', 'toString']) assert.equal((await go('POST', `/v1/rooms/${id}/battle`, 41, { kind, mode: 'each' })).status, 400);
  const b = (await go('POST', `/v1/rooms/${id}/battle`, 41, { kind: 'minutes', mode: 'team' })).body.id; assert.equal((await go('POST', `/v1/rooms/${id}/battle`, 42, { kind: 'days', mode: 'each' })).status, 400);
  await go('POST', `/v1/rooms/${id}/battle/${b}/join`, 42);
  await go('POST', '/v1/rooms/sync', 41, { days: [{ day: day(0), logged: true, moved: true, water: 'yes', weight: 60, nick: 'x' }, { day: day(-9), logged: true }, { day: 'x', logged: true }], battles: [{ id: b, days: { [day(0)]: 999, [day(-1)]: 50, [day(9)]: 50 } }] });
  await go('POST', '/v1/rooms/sync', 43, { days: [], battles: [{ id: b, days: { [day(0)]: 80 } }] });
  const r = await see(42, id); const m = r.members[0]; assert.deepEqual(m.days, { [day(0)]: [true, true, false] }); assert.equal(r.battle.players.length, 2); assert.deepEqual(r.battle.players.map(p => p.v), [90, 0]); assert.deepEqual(r.battle.players.map(p => p.team), [0, 1]); assert.equal(r.battle.state, 'run'); assert.equal(r.battle.finish, day(6));
  assert.equal((await go('DELETE', `/v1/rooms/${id}/battle/${b}`, 42)).status, 403);
  clock += 3 * 864e5; assert.equal((await go('POST', `/v1/rooms/${id}/battle/${b}/join`, 43)).status, 400);
  clock += 4 * 864e5 - 6 * 3600e3; let c = await see(42, id); assert.equal(c.battle.state, 'count'); await go('POST', '/v1/rooms/sync', 42, { battles: [{ id: b, days: { [day(-1)]: 30 } }] });
  clock += 6 * 3600e3; c = await see(42, id); assert.equal(c.battle, null); assert.equal(c.last.id, b); assert.deepEqual(c.last.players.map(p => p.v), [90, 30]);
  await go('POST', '/v1/rooms/sync', 42, { battles: [{ id: b, days: { [day(-1)]: 90 } }] }); assert.equal((await see(42, id)).last.players[1].v, 30);
  await go('POST', '/v1/rooms/sync', 41, { days: [{ day: day(0), logged: true }] }); const l = (await go('GET', '/v1/rooms', 42)).body.rooms[0]; assert.equal(l.people.filter(p => p.logged).length, 1); assert.deepEqual(l.battles, []);
});
test('결과는 마지막 날 다음 날 낮 12시에 정해진다', () => { const f = '2026-12-27'; assert.equal(stateOf(f, Date.parse('2026-12-27T14:59:00Z')), 'run'); assert.equal(stateOf(f, Date.parse('2026-12-27T15:01:00Z')), 'count'); assert.equal(stateOf(f, Date.parse('2026-12-28T03:01:00Z')), 'done'); });
test('응원, 별명 신고, 운영자 처리', async () => {
  const { id, code } = await make(51); for (const n of [52, 53, 54, 55]) await join(n, code); let r = await see(52, id); const bad = mid(r, '친구55');
  assert.equal((await go('POST', `/v1/rooms/${id}/cheer`, 52, { to: mid(r, '방장51'), sticker: '안녕' })).status, 400); assert.equal((await go('POST', `/v1/rooms/${id}/cheer`, 52, { to: mid(r, '친구52'), sticker: 'clap' })).status, 404); await go('POST', `/v1/rooms/${id}/cheer`, 55, { to: mid(r, '친구52'), sticker: 'clap' }); await go('POST', `/v1/rooms/${id}/cheer`, 55, { to: mid(r, '친구52'), sticker: 'star' });
  assert.deepEqual((await see(52, id)).cheers.map(c => c.sticker), ['star']); await go('POST', `/v1/rooms/${id}/report`, 52, { member: bad, reason: '불쾌한 별명' }); r = await see(52, id); assert.equal(r.members[4].nick, '별명 숨김'); assert.equal(r.cheers.length, 0); assert.equal((await see(53, id)).members[4].nick, '친구55');
  for (const n of [53, 54]) await go('POST', `/v1/rooms/${id}/report`, n, { member: bad }); assert.equal((await see(51, id)).members[4].nick, '별명 숨김');
  assert.equal((await go('GET', '/admin/api/rooms', '')).status, 401); let l = (await go('GET', '/admin/api/rooms', '', undefined, K)).body.items; assert.equal(l.length, 3); await go('POST', `/admin/api/rooms/${l[0].id}/keep`, '', undefined, K); assert.equal((await see(51, id)).members[4].nick, '친구55'); assert.equal((await see(52, id)).members[4].nick, '별명 숨김');
  await go('POST', `/v1/rooms/${id}/report`, 54, { reason: '방 이름' }); l = (await go('GET', '/admin/api/rooms', '', undefined, K)).body.items; assert.equal(l[0].is_room, true); await go('POST', `/admin/api/rooms/${l[0].id}/hide`, '', undefined, K); assert.equal((await see(51, id)).name, '모임방');
  await go('POST', `/v1/rooms/${id}/report`, 53, { member: bad }); l = (await go('GET', '/admin/api/rooms', '', undefined, K)).body.items; await go('POST', `/admin/api/rooms/${l[0].id}/ban`, '', undefined, K); assert.equal((await see(51, id)).members.length, 4); assert.equal((await join(55, code)).status, 403);
});
test('내보내기, 새 코드, 방장 넘기기, 마지막 사람이 나가면 삭제', async () => {
  const { id, code } = await make(61); await join(62, code); await join(63, code); let r = await see(61, id); assert.equal((await go('POST', `/v1/rooms/${id}/kick`, 62, { member: mid(r, '친구63') })).status, 403); await go('POST', `/v1/rooms/${id}/kick`, 61, { member: mid(r, '친구63') }); assert.equal((await go('GET', '/v1/rooms/' + id, 63)).status, 404); assert.equal((await join(63, code)).status, 404);
  const n = (await go('POST', `/v1/rooms/${id}/code`, 61)).body.code; assert.notEqual(n, code); assert.equal((await join(64, code)).status, 404); assert.equal((await go('POST', `/v1/rooms/${id}/edit`, 61, { name: '저녁 걷기', color: 'pink' })).status, 200); assert.equal((await go('POST', `/v1/rooms/${id}/me`, 62, { nick: '방장61', color: 'navy' })).status, 400);
  await go('DELETE', '/v1/rooms/' + id, 61); r = await see(62, id); assert.equal(r.host, true); assert.equal(r.name, '저녁 걷기'); await go('POST', '/v1/rooms/sync', 62, { days: [{ day: day(0), logged: true }] }); await go('DELETE', '/v1/rooms', 62);
  for (const t of ['room_members', 'room_days']) assert.equal((await db.query(`select 1 from ${t} where who = $1`, [authorOf(U(62))])).rows.length, 0); assert.equal((await db.query('select 1 from rooms where id = $1', [id])).rows.length, 0);
});
test('코드를 계속 맞혀 보면 막는다', async () => { let last; for (let i = 0; i < 31; i++) last = await go('POST', '/v1/rooms/peek', 70, { code: 'BBBBBB' }); assert.equal(last.status, 429); });
test('90일 동안 쓰지 않은 방을 지운다', async () => { const a = await make(81), b = await make(82); await db.query('update rooms set used = $1', [new Date(clock).toISOString()]); clock += 80 * 864e5; await go('POST', '/v1/rooms/sync', 82, { days: [] }); clock += 11 * 864e5; await rooms.sweep(true); assert.equal((await go('GET', '/v1/rooms/' + a.id, 81)).status, 404); assert.equal((await go('GET', '/v1/rooms/' + b.id, 82)).status, 200); });
