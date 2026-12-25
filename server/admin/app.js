// 서버에서 온 값은 모두 글자로만 넣는다 (textContent)
const $ = id => document.getElementById(id); let key = ''; let area = 'voice', view = 'new'; let turn = 0; let urls = [];
try { key = localStorage.getItem('hk-admin') ?? ''; } catch { /* 저장소를 못 쓰면 매번 입력 */ }
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k != null && k !== false)); return e; };
const say = t => { $('msg').textContent = t; $('msg').hidden = false; clearTimeout(say.t); say.t = setTimeout(() => { $('msg').hidden = true; }, 2600); };
const lock = t => { key = ''; try { localStorage.removeItem('hk-admin'); } catch { /* */ } $('app').hidden = true; $('login').hidden = false; $('list').replaceChildren(); $('err').textContent = t ?? ''; };
async function call(path, method = 'GET', blob, body) {
  let r; try { r = await fetch('/admin/api/' + path, { method, headers: { 'x-admin-key': key, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) }); } catch { throw new Error('인터넷 연결을 확인해 주세요.'); }
  if (blob && r.ok) return r.blob(); const j = await r.json().catch(() => ({})); if (r.status === 401) { lock(j.error); throw new Error(j.error); }
  if (!r.ok) throw new Error(j.error ?? '잠시 후 다시 시도해 주세요.'); return j;
}
const ago = t => { const m = Math.max(0, Math.floor((Date.now() - new Date(t)) / 6e4)); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; };
// Claude와 Gemini 유료 요금(100만 토큰당 달러: 입력, 출력). 2026년 12월 기준이고 환율은 1달러 1,500원으로 넉넉히 잡는다
const PRICE = { 'claude-haiku-5-5': [0.1, 0.5], 'gemini-3.5-flash-lite': [0.3, 2.5], 'gemini-3.1-flash-lite': [0.25, 1.5], 'gemini-3.5-flash': [1.5, 9] };
const costText = d => { const n = d.reduce((a, x) => a + x.calls, 0); if (!n) return 'AI 비용은 사용 기록이 쌓이면 보여요.'; const won = d.reduce((a, x) => { const [i, o] = PRICE[x.model] ?? [1.5, 9]; return a + (x.tin * i + x.tout * o) / 1e6 * 1500; }, 0); return `최근 14일 AI ${n.toLocaleString()}번. 요금으로 치면 한 번에 약 ${(won / n).toFixed(1)}원, 모두 약 ${Math.round(won).toLocaleString()}원`; };
const NONE = { reported: 0, late: 0, posts: 0, comments: 0 };
async function summary() {
  const [voices, s, c, codes, rooms] = await Promise.all([call('voice?view=new').then(r => r.fresh).catch(() => 0), call('summary'), call('community/summary').catch(() => NONE), call('barcodes?view=reported').then(r => r.items).catch(() => []), call('rooms').then(r => r.items).catch(() => [])]); const old = at => Date.now() - new Date(at) > 864e5;
  const all = c.reported + rooms.length + s.reported + codes.length + s.flags, late = c.late + s.late + rooms.filter(x => old(x.created)).length + codes.filter(x => x.reports[0] && old(x.reports[0].at)).length; $('n').textContent = voices ? `새 의견 ${voices}개` : all ? `확인할 신고 ${all}건` : '모두 확인했어요';
  for (const [a, name, n] of [['voice', '의견', voices], ['people', '커뮤니티', c.reported], ['rooms', '모임방', rooms.length], ['meals', '식단', s.reported], ['codes', '바코드', codes.length], ['ai', 'AI', s.flags]]) document.querySelector(`[data-a=${a}]`).textContent = n ? `${name} ${n}` : name;
  $('late').textContent = voices && all ? `신고도 ${all}건 있어요.${late ? ` ${late}건은 24시간이 지났으니 먼저 처리해 주세요.` : ''}` : voices ? '읽고 답장을 남겨 주세요.' : late ? `${late}건은 24시간이 지났어요. 먼저 처리해 주세요.` : all ? '24시간 안에 처리해 주세요.' : '새 의견이나 신고가 들어오면 여기에 보여요.';
  $('total').textContent = `${s.total.toLocaleString()}개`; $('posts').textContent = `${c.posts.toLocaleString()}개`; $('ai').textContent = s.ai.on ? `${s.ai.used} / ${s.ai.limit}번` : '꺼짐'; $('cost').textContent = costText(s.ai.days); $('size').textContent = `${(s.bytes / 1048576).toFixed(0)}MB`; return { ...s, rooms };
}
/** 되돌리기 어려운 버튼은 두 번 눌러야 실행된다 */
function act(label, sure, cls, run) {
  const b = el('button', { type: 'button', textContent: label, className: cls }); let armed = !sure, t;
  b.onclick = async () => { if (!armed) { armed = true; b.textContent = sure; b.className = 'sure'; t = setTimeout(() => { armed = false; b.textContent = label; b.className = cls; }, 4000); return; } clearTimeout(t); b.disabled = true; try { await run(); await load(); } catch (e) { say(e.message); b.disabled = false; } };
  return b;
}
function card(x) {
  const kcal = Math.round(x.foods.reduce((a, f) => a + f.kcal, 0)); const id = x.id; const go = (a, m) => async () => { await call(`items/${id}/${a}`, 'POST'); say(m); };
  const a = el('article', {}); if (x.photo) { const i = el('img', { alt: `${x.title} 사진` }); a.append(i); const mine = turn; call(`items/${id}/photo`, 'GET', true).then(b => { if (mine !== turn) return; const u = URL.createObjectURL(b); urls.push(u); i.src = u; }).catch(() => { i.alt = '사진을 불러오지 못했어요'; }); }
  a.append(el('div', {}, el('h2', { textContent: x.title }), el('p', { className: 'sub', textContent: `${kcal.toLocaleString()}kcal, ${ago(x.created)} 공유, ${x.uses}명이 가져감` })),
    el('div', { className: 'tags' }, el('span', { className: 'tag', textContent: `공유한 사람 ${x.author.slice(0, 6)}` }), x.hidden && el('span', { className: 'tag hot', textContent: '숨겨짐' }), x.banned && el('span', { className: 'tag hot', textContent: '이용 제한됨' })));
  if (x.reports.length) { const n = new Map(); x.reports.forEach(r => n.set(r.reason || '이유 없음', (n.get(r.reason || '이유 없음') ?? 0) + 1)); a.append(el('div', { className: 'why' }, el('b', { textContent: `신고 ${x.reports.length}건, 첫 신고 ${ago(x.reports[0].at)}` }), ...[...n].map(([r, c]) => el('p', { textContent: `${r}${c > 1 ? ` (${c}명)` : ''}` })))); }
  a.append(el('ul', {}, ...x.foods.map(f => el('li', {}, el('span', { textContent: `${f.brand ? f.brand + " " : ""}${f.name} ${f.serving}` }), el('span', { textContent: `${Math.round(f.kcal)}kcal` }))), el('li', {}, el('span', { className: 'sub', textContent: `탄 ${sum(x, 'carb')}g, 단 ${sum(x, 'protein')}g, 지 ${sum(x, 'fat')}g` }), el('span', {}))));
  a.append(el('div', { className: 'acts' },
    x.reports.length || x.hidden ? act(x.hidden ? '다시 보이기' : '문제없음', '', 'main', go('restore', '문제없음으로 처리했어요')) : null, x.hidden ? (x.reports.length ? act('숨긴 채 두기', '', '', go('hide', '숨긴 상태로 처리했어요')) : null) : act('숨기기', '', '', go('hide', '숨겼어요')),
    act('삭제', '정말 삭제하기', 'danger', go('delete', '삭제했어요')), x.banned ? null : act('이용 제한', '모두 숨기고 제한', 'danger', ban(x.author))));
  return a;
}
// ---- 커뮤니티와 모임방 ----
const TOPIC = { meal: '오늘의 한 끼', workout: '운동 인증', recipe: '레시피', worry: '고민', free: '자유' };
const picture = (a, path, alt) => { const i = el('img', { alt }); a.append(i); const mine = turn; call(path, 'GET', true).then(b => { if (mine !== turn) return; const u = URL.createObjectURL(b); urls.push(u); i.src = u; }).catch(() => { i.alt = '사진을 불러오지 못했어요'; }); };
const why = (reports, at) => { const n = new Map(); reports.forEach(r => n.set(r.reason || '이유 없음', (n.get(r.reason || '이유 없음') ?? 0) + 1)); return el('div', { className: 'why' }, el('b', { textContent: `신고 ${reports.length}건, 첫 신고 ${ago(at)}` }), ...[...n].map(([r, c]) => el('p', { textContent: `${r}${c > 1 ? ` (${c}명)` : ''}` }))); };
/** 사람의 이용 제한은 커뮤니티와 식단 공유에 함께 걸린다 */
const ban = author => async () => { await call(`community/authors/${author}/ban`, 'POST'); await call(`authors/${author}/ban`, 'POST'); say('이 사람의 이용을 제한했어요'); };
function talk(x) {
  const go = (a, m) => async () => { await call(`community/${x.kind}/${x.id}/${a}`, 'POST'); say(m); }; const a = el('article', {}); if (x.photo) picture(a, `community/photo/${x.id}`, '글에 올린 사진');
  a.append(el('div', {}, el('p', { className: 'sub', textContent: [x.name, TOPIC[x.topic], ago(x.created)].filter(Boolean).join(', ') }), el('p', { className: 'said', textContent: x.body || '(글 없음)' }), x.parent != null && el('p', { className: 'sub', textContent: `원래 글: ${x.parent || '(사진)'}` }), x.meal && el('p', { className: 'sub', textContent: `붙인 식단: ${x.meal.foods.map(f => `${f.brand ? f.brand + ' ' : ''}${f.name}`).join(', ')}` }), x.workout && el('p', { className: 'sub', textContent: `붙인 운동: ${x.workout.name}` })),
    el('div', { className: 'tags' }, el('span', { className: 'tag', textContent: x.nick ? `${x.nick} ${x.tag}` : `올린 사람 ${x.author.slice(0, 6)}` }), x.hidden && el('span', { className: 'tag hot', textContent: '숨겨짐' }), x.banned && el('span', { className: 'tag hot', textContent: '이용 제한됨' })), x.reports.length ? why(x.reports, x.reports[0].at) : '');
  a.append(el('div', { className: 'acts' }, ...[x.reports.length || x.hidden ? act(x.hidden ? '다시 보이기' : '문제없음', '', 'main', go('restore', '문제없음으로 처리했어요')) : null, x.hidden ? (x.reports.length ? act('숨긴 채 두기', '', '', go('hide', '숨긴 상태로 처리했어요')) : null) : act('숨기기', '', '', go('hide', '숨겼어요')), act('삭제', '정말 삭제하기', 'danger', go('delete', '삭제했어요')),
    x.nick && x.nick !== '이웃' ? act('별명 지우기', '별명을 지울까요?', '', async () => { await call(`community/authors/${x.author}/rename`, 'POST'); say('별명을 지웠어요'); }) : null, x.banned ? null : act('이용 제한', '모두 숨기고 제한', 'danger', ban(x.author))].filter(Boolean)));
  return a;
}
function room(x) {
  const go = (a, m) => async () => { await call(`rooms/${x.id}/${a}`, 'POST'); say(m); };
  return el('article', {}, el('div', {}, el('p', { className: 'sub', textContent: x.is_room ? '모임방 이름' : `모임방 별명, ${x.room}` }), el('p', { className: 'said', textContent: x.body })), why([{ reason: x.reason }], x.created),
    el('div', { className: 'acts' }, act('문제없음', '', 'main', go('keep', '문제없음으로 처리했어요')), act(x.is_room ? '방 이름 지우기' : '별명 가리기', '', '', go('hide', '가렸어요')), x.is_room ? '' : act('이용 제한', '정말 제한하기', 'danger', go('ban', '이 사람의 이용을 제한했어요'))));
}
// ---- 의견함 ----
const SORT = { bad: '불편해요', want: '바라요', good: '좋아요' }, STEP = { seen: '읽음', doing: '고치는 중', done: '반영함', hold: '지금은 어려움' };
function opinion(x, news) {
  const to = (body, m) => async () => { await call(`voice/${x.id}`, 'POST', false, body()); say(m); }; const text = el('textarea', { defaultValue: x.reply ?? '', maxLength: 1000, placeholder: '답장을 적어 주세요. 보낸 사람의 의견함에 보여요.' }); text.setAttribute('aria-label', '답장');
  const title = el('input', { maxLength: 60, placeholder: '예: 식단 화면 글자를 키웠어요' }), body = el('textarea', { maxLength: 500, placeholder: '어떻게 바뀌었는지 짧게 적어 주세요.' }), pick = el('div', { className: 'pick' }, ...Object.entries(STEP).map(([k, n]) => { const b = act(n, '', '', to(() => ({ state: k }), `${n}(으)로 바꿨어요`)); b.setAttribute('aria-pressed', x.state === k); return b; })); title.setAttribute('aria-label', '바뀐 점 제목'); body.setAttribute('aria-label', '바뀐 점 설명');
  return el('article', {}, el('div', {}, el('p', { className: 'sub', textContent: [SORT[x.kind], ago(x.created), x.device].filter(Boolean).join(', ') }), el('p', { className: 'said', textContent: x.body }), el('p', { className: 'sub', textContent: `보낸 사람 ${x.who}` })), pick, text,
    act(x.reply ? '답장 고치기' : '답장 보내기', '', 'main', to(() => ({ reply: text.value, ...(x.state === 'new' && { state: 'seen' }) }), '답장을 보냈어요')),
    x.news ? el('p', { className: 'sub', textContent: `바뀐 점에 묶음: ${news.find(n => n.id === x.news)?.title ?? ''}` }) : el('details', {}, el('summary', { textContent: '이 의견으로 바뀐 점 알리기' }), el('div', {}, el('p', { className: 'sub', textContent: '모든 사용자의 의견함에 보여요. 실제로 바뀐 뒤에 알려 주세요.' }), title, body, act('모두에게 알리기', '정말 알리기', 'main', async () => { await call('voice/news', 'POST', false, { title: title.value, body: body.value, voice: x.id }); say('바뀐 점을 알렸어요'); }), news.length ? el('p', { className: 'sub', textContent: '이미 알린 소식에 묶기' }) : '', ...news.slice(0, 5).map(n => act(n.title, '여기에 묶기', '', to(() => ({ news: n.id }), '소식에 묶었어요'))))),
    act('지우기', '정말 지우기', 'danger', async () => { await call(`voice/${x.id}`, 'DELETE'); say('의견을 지웠어요'); }));
}
const newsCard = n => el('article', {}, el('div', {}, el('p', { className: 'sub', textContent: `${ago(n.created)}, 의견을 준 사람 ${n.people}명` }), el('h2', { textContent: n.title }), n.body ? el('p', { textContent: n.body, style: 'white-space:pre-wrap' }) : ''), act('내리기', '정말 내리기', 'danger', async () => { await call(`voice/news/${n.id}`, 'DELETE'); say('소식을 내렸어요'); }));
const NOVOICE = { new: '새 의견이 없어요.', doing: '진행 중인 의견이 없어요.', done: '끝난 의견이 없어요.', all: '아직 받은 의견이 없어요.', news: '아직 알린 소식이 없어요. 의견 카드에서 바뀐 점을 알릴 수 있어요.' };
// ---- 바코드 ----
const FROM = { public: '공공 자료', off: 'Open Food Facts', user: '사용자 등록' };
function code(x) {
  const go = (a, m) => async () => { await call(`barcodes/${x.id}/${a}`, 'POST'); say(m); }; const g = v => Math.round((Number(v) || 0) * 10) / 10;
  return el('article', {}, el('div', {}, el('p', { className: 'sub', textContent: [FROM[x.source] ?? x.source, x.code].join(', ') }), el('h2', { textContent: [x.brand, x.name].filter(Boolean).join(' ') }), el('p', { className: 'sub', textContent: x.serving })),
    x.hidden || x.banned ? el('div', { className: 'tags' }, x.hidden ? el('span', { className: 'tag hot', textContent: '숨겨짐' }) : '', x.banned ? el('span', { className: 'tag hot', textContent: '이용 제한됨' }) : '') : '', x.reports.length ? why(x.reports, x.reports[0].at) : '',
    el('ul', {}, ...[['열량', `${Math.round(x.kcal)}kcal`], ['탄수화물', `${g(x.carb)}g`], ['단백질', `${g(x.protein)}g`], ['지방', `${g(x.fat)}g`], ['당류', `${g(x.sugar)}g`], ['나트륨', `${g(x.sodium)}mg`]].map(([n, v]) => el('li', {}, el('span', { textContent: n }), el('span', { textContent: v })))),
    el('div', { className: 'acts' }, ...[x.reports.length || x.hidden ? act(x.hidden ? '다시 보이기' : '문제없음', '', 'main', go('restore', '문제없음으로 처리했어요')) : null, x.hidden ? (x.reports.length ? act('숨긴 채 두기', '', '', go('hide', '숨긴 상태로 처리했어요')) : null) : act('숨기기', '', '', go('hide', '숨겼어요')), act('삭제', '정말 삭제하기', 'danger', go('delete', '삭제했어요')), x.source === 'user' && x.author && !x.banned ? act('이용 제한', '모두 숨기고 제한', 'danger', ban(x.author)) : null].filter(Boolean)));
}
const sum = (x, k) => Math.round(x.foods.reduce((a, f) => a + f[k], 0));
const EMPTY = { reported: '처리할 신고가 없어요.', hidden: '숨긴 기록이 없어요.', all: '아직 공유된 식단이 없어요.', bans: '이용을 제한한 사람이 없어요.' }; const QUIET = { ...EMPTY, hidden: '숨긴 글과 댓글이 없어요.', all: '아직 올라온 글이 없어요.' };
// ---- 음식 자료 ----
const KIND = { D: ['음식', '밥, 국, 반찬, 외식 메뉴', '15100070'], P: ['가공식품', '라면, 과자, 음료, 즉석식품', '15100066'], RA: ['원재료(농축산물)', '과일, 채소, 고기', '15100065'], RS: ['원재료(수산물)', '생선, 조개, 해조류', '15100065'] }; const SETS = Object.keys(KIND); let busy = false;
async function putFoods(file, bar, note) {
  if (!/\.csv$/i.test(file.name)) throw new Error('CSV 파일을 골라주세요.');
  const run = Date.now(), wait = { D: [], P: [], RA: [], RS: [] }, got = { D: 0, P: 0, RA: 0, RS: 0 }; let read = 0, raw = '';
  const send = async body => { for (let i = 0; ; i++) try { return await call('foods', 'POST', false, body); } catch (e) { if (i >= 3 || !key || body.done) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } };
  const flush = async (k, min) => { while (wait[k].length > min) { got[k] += (await send({ kind: k, run, rows: wait[k].splice(0, 2000) })).n; note.textContent = `${read.toLocaleString()}개를 읽고 ${Object.values(got).reduce((a, b) => a + b, 0).toLocaleString()}개를 넣었어요. 이 화면을 켜 두세요.`; } };
  await readFoods(file, async (rows, part) => { for (const r of rows) { read++; if (r[0][0] === 'R') wait[raw ||= rawKind(file.name, rows)].push(r); else wait[r[0][0]]?.push(r); } for (const k of SETS) await flush(k, 1999); bar.value = part; });
  if (!read) throw new Error('이 파일에서 음식을 찾지 못했어요.'); for (const k of SETS) await flush(k, 0);
  const out = []; for (const k of SETS) if (got[k]) out.push(`${KIND[k][0]} ${(await send({ kind: k, run, done: true })).n.toLocaleString()}개`);
  if (!out.length) throw new Error('쓸 수 있는 음식이 없었어요. 파일을 확인해 주세요.'); return out.join(', ');
}
function foodCards(sets) {
  const total = sets.reduce((a, x) => a + x.n, 0), pick = el('input', { type: 'file', accept: '.csv,text/csv', multiple: true, hidden: true }), bar = el('progress', { max: 1, value: 0, hidden: true }), note = el('p', { className: 'sub', textContent: '파일이 크면 10분 넘게 걸려요. 여러 파일을 한 번에 골라도 되고, 같은 파일을 다시 넣어도 겹치지 않아요.' });
  bar.setAttribute('aria-label', '넣는 중'); const btn = el('button', { type: 'button', className: 'main', textContent: 'CSV 파일 넣기', onclick: () => pick.click() });
  pick.onchange = async () => { const all = [...pick.files]; if (!all.length || busy) return; busy = true; btn.disabled = true; bar.hidden = false; try { const t = []; for (const [i, f] of all.entries()) { btn.textContent = all.length > 1 ? `${all.length}개 중 ${i + 1}번째 넣는 중` : '넣는 중'; t.push(await putFoods(f, bar, note)); } busy = false; say(`${t.join(', ')}를 넣었어요`); await load(); } catch (e) { busy = false; btn.disabled = false; btn.textContent = 'CSV 파일 넣기'; bar.hidden = true; pick.value = ''; note.textContent = e.message; } };
  return [el('article', {}, el('h2', { textContent: total ? `검색되는 음식 ${total.toLocaleString()}개` : '아직 넣은 음식 자료가 없어요' }), el('ul', {}, ...sets.map(x => el('li', {}, el('span', { textContent: KIND[x.kind][0] }), el('span', { textContent: x.n ? `${x.n.toLocaleString()}개, ${ago(x.at)}` : '없음' })))), pick, btn, bar, note),
    el('article', {}, el('h2', { textContent: '파일 받는 곳' }), el('p', { className: 'sub', textContent: '식약처 자료예요. 무료이고 이용허락범위 제한이 없어요.' }), el('ul', {}, ...Object.values(KIND).map(([n, d, id]) => el('li', {}, el('a', { href: `https://www.data.go.kr/data/${id}/standard.do`, target: '_blank', rel: 'noreferrer', textContent: n }), el('span', { className: 'sub', textContent: d })))),
      el('ol', { className: 'sub' }, el('li', { style: 'display:list-item;border:0;padding:0', textContent: '페이지에서 “파일데이터 식품의약품안전처_통합식품영양성분정보”를 눌러요.' }), el('li', { style: 'display:list-item;border:0;padding:0', textContent: '창 아래쪽의 데이터 다운로드 CSV를 눌러 받아요.' }), el('li', { style: 'display:list-item;border:0;padding:0', textContent: '원재료는 농촌진흥청과 해양수산부 파일이 따로 있어요. 둘 다 받아요.' }), el('li', { style: 'display:list-item;border:0;padding:0', textContent: '받은 파일을 위의 버튼으로 넣어요.' })))];
}
async function load() {
  if (busy) return;
  const mine = ++turn; for (const b of document.querySelectorAll('[data-a]')) b.setAttribute('aria-selected', b.dataset.a === area); for (const b of document.querySelectorAll('[data-v]')) b.setAttribute('aria-selected', b.dataset.v === view); $('sub').hidden = ['foods', 'ai', 'rooms'].includes(area); document.querySelector('[data-v=user]').hidden = area !== 'codes'; for (const v of ['new', 'doing', 'done', 'news']) document.querySelector(`[data-v=${v}]`).hidden = area !== 'voice'; for (const v of ['reported', 'hidden']) document.querySelector(`[data-v=${v}]`).hidden = area === 'voice'; document.querySelector('[data-v=bans]').hidden = area === 'codes' || area === 'voice'; $('q').placeholder = area === 'codes' ? '상품 이름이나 바코드 검색' : '음식 이름 검색'; $('q').setAttribute('aria-label', $('q').placeholder); $('q').hidden = !['meals', 'codes'].includes(area) || view === 'bans';
  if (area === 'voice') { const [, r] = await Promise.all([summary(), call('voice?view=' + (view === 'news' ? 'all' : view))]); if (mine === turn) { urls.forEach(URL.revokeObjectURL); urls = []; const kids = view === 'news' ? r.news.map(newsCard) : r.items.map(x => opinion(x, r.news)); $('list').replaceChildren(...(kids.length ? kids : [el('p', { className: 'empty', textContent: NOVOICE[view] })])); } return; }
  if (area === 'ai') { const [, r] = await Promise.all([summary(), call('ai')]); if (mine === turn) { urls.forEach(URL.revokeObjectURL); urls = []; $('list').replaceChildren(...(r.items.length ? r.items.map(x => el('article', {}, el('div', {}, el('h2', { textContent: x.reason }), el('p', { className: 'sub', textContent: `${{ coach: '코치 답변', meal: '음식·운동 분석', report: '주간 분석', food: '음식 값' }[x.kind]}, ${ago(x.created)}` })), el('p', { textContent: x.body, style: 'white-space:pre-wrap;overflow-wrap:anywhere' }), act('확인했어요', '', 'main', async () => { await call(`ai/${x.id}/done`, 'POST'); say('처리했어요'); }))) : [el('p', { className: 'empty', textContent: '신고된 AI 답변이나 음식 값이 없어요.' })])); } return; }
  if (area === 'foods') { const [, f] = await Promise.all([summary(), call('foods')]); if (mine === turn) { urls.forEach(URL.revokeObjectURL); urls = []; $('list').replaceChildren(...foodCards(f.sets)); } return; }
  const q = $('q').value.trim();
  if (['people', 'rooms', 'codes'].includes(area) && view !== 'bans') {
    const [s, r] = await Promise.all([summary(), area === 'rooms' ? null : call(area === 'people' ? 'community?view=' + view : `barcodes?view=${view}&q=${encodeURIComponent(q)}`)]); if (mine !== turn) return; urls.forEach(URL.revokeObjectURL); urls = [];
    const kids = area === 'rooms' ? s.rooms.map(room) : r.items.map(area === 'people' ? talk : code); const none = area === 'rooms' ? '처리할 신고가 없어요.' : area === 'people' ? QUIET[view] : q ? '검색 결과가 없어요.' : { reported: '처리할 신고가 없어요.', hidden: '숨긴 바코드가 없어요.', user: '사용자가 등록한 바코드가 없어요.', all: '저장된 바코드가 없어요.' }[view];
    $('list').replaceChildren(...(kids.length ? kids : [el('p', { className: 'empty', textContent: none })])); return;
  }
  const [s, r] = await Promise.all([summary(), view === 'bans' ? null : call(`items?view=${view}&q=${encodeURIComponent(q)}`)]); if (mine !== turn) return;
  urls.forEach(URL.revokeObjectURL); urls = [];
  const kids = view === 'bans' ? s.bans.map(b => el('article', {}, el('div', {}, el('h2', { textContent: `사용자 ${b.author.slice(0, 6)}` }), el('p', { className: 'sub', textContent: `${ago(b.created)} 제한. 커뮤니티와 식단 공유에 함께 적용돼요. 풀어도 숨긴 것은 숨김에 남아요.` })), act('제한 풀기', '', '', async () => { await call(`authors/${b.author}/unban`, 'POST'); say('제한을 풀었어요'); }))) : r.items.map(card);
  $('list').replaceChildren(...(kids.length ? kids : [el('p', { className: 'empty', textContent: q && view !== 'bans' ? '검색 결과가 없어요.' : EMPTY[view] })]));
}
const start = async () => { try { await load(); $('login').hidden = true; $('app').hidden = false; return true; } catch (e) { $('err').textContent = e.message; return false; } };
$('login').onsubmit = async e => { e.preventDefault(); key = $('key').value.trim(); if (!/^[\x21-\x7e]+$/.test(key)) { $('err').textContent = '관리자 키가 맞지 않아요.'; return; } $('err').textContent = '확인하고 있어요…'; if (await start()) { $('key').value = ''; $('err').textContent = ''; try { localStorage.setItem('hk-admin', key); } catch { /* */ } } };
$('out').onclick = () => lock(); for (const n of document.querySelectorAll('nav')) n.onclick = e => { const { a, v } = e.target.dataset; if (!a && !v) return; if (busy) return say('음식 자료를 넣는 중이에요.'); if (a) { area = a; view = a === 'voice' ? 'new' : 'reported'; $('q').value = ''; } else view = v; load().catch(x => say(x.message)); };
let wait; $('q').oninput = () => { clearTimeout(wait); wait = setTimeout(() => load().catch(x => say(x.message)), 350); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && key && !$('app').hidden && ![...$('list').querySelectorAll('textarea, input:not([type=file])')].some(x => x.value !== x.defaultValue)) load().catch(() => {}); });
if (key) start();
