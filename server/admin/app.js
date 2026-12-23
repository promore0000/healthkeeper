// 서버에서 온 값은 모두 글자로만 넣는다 (textContent)
const $ = id => document.getElementById(id); let key = ''; let view = 'reported'; let turn = 0; let urls = [];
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
// Gemini 유료 요금(100만 토큰당 달러: 입력, 출력). 2026년 12월 기준이고 환율은 1달러 1,500원으로 넉넉히 잡는다
const PRICE = { 'gemini-3.5-flash-lite': [0.3, 2.5], 'gemini-3.1-flash-lite': [0.25, 1.5], 'gemini-3.5-flash': [1.5, 9] };
const costText = d => { const n = d.reduce((a, x) => a + x.calls, 0); if (!n) return 'AI 비용은 사용 기록이 쌓이면 보여요.'; const won = d.reduce((a, x) => { const [i, o] = PRICE[x.model] ?? [1.5, 9]; return a + (x.tin * i + x.tout * o) / 1e6 * 1500; }, 0); return `최근 14일 AI ${n.toLocaleString()}번. 유료로 치면 한 번에 약 ${(won / n).toFixed(1)}원, 모두 약 ${Math.round(won).toLocaleString()}원`; };
async function summary() {
  const s = await call('summary'); const all = s.reported + s.flags; $('n').textContent = all ? `확인할 신고 ${all}건` : '확인할 신고가 없어요'; document.querySelector('[data-v=ai]').textContent = s.flags ? `AI ${s.flags}` : 'AI'; $('late').textContent = s.late ? `${s.late}건은 24시간이 지났어요. 먼저 처리해 주세요.` : s.reported ? '24시간 안에 처리해 주세요.' : s.flags ? 'AI 답변 신고예요. AI 탭에서 확인해 주세요.' : '새 신고가 들어오면 여기에 보여요.';
  $('total').textContent = `${s.total.toLocaleString()}개`; $('ai').textContent = s.ai.on ? `${s.ai.used} / ${s.ai.limit}번` : '꺼짐'; $('cost').textContent = costText(s.ai.days); $('size').textContent = `${(s.bytes / 1048576).toFixed(0)}MB`; return s;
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
    el('div', { className: 'tags' }, el('span', { className: 'tag', textContent: `공유한 사람 ${x.author.slice(0, 6)}` }), x.hidden && el('span', { className: 'tag hot', textContent: '숨겨짐' }), x.banned && el('span', { className: 'tag hot', textContent: '공유 제한됨' })));
  if (x.reports.length) { const n = new Map(); x.reports.forEach(r => n.set(r.reason || '이유 없음', (n.get(r.reason || '이유 없음') ?? 0) + 1)); a.append(el('div', { className: 'why' }, el('b', { textContent: `신고 ${x.reports.length}건, 첫 신고 ${ago(x.reports[0].at)}` }), ...[...n].map(([r, c]) => el('p', { textContent: `${r}${c > 1 ? ` (${c}명)` : ''}` })))); }
  a.append(el('ul', {}, ...x.foods.map(f => el('li', {}, el('span', { textContent: `${f.brand ? f.brand + " " : ""}${f.name} ${f.serving}` }), el('span', { textContent: `${Math.round(f.kcal)}kcal` }))), el('li', {}, el('span', { className: 'sub', textContent: `탄 ${sum(x, 'carb')}g, 단 ${sum(x, 'protein')}g, 지 ${sum(x, 'fat')}g` }), el('span', {}))));
  a.append(el('div', { className: 'acts' },
    x.reports.length || x.hidden ? act(x.hidden ? '다시 보이기' : '문제없음', '', 'main', go('restore', '문제없음으로 처리했어요')) : null, x.hidden ? (x.reports.length ? act('숨긴 채 두기', '', '', go('hide', '숨긴 상태로 처리했어요')) : null) : act('숨기기', '', '', go('hide', '숨겼어요')),
    act('삭제', '정말 삭제하기', 'danger', go('delete', '삭제했어요')), x.banned ? null : act('공유 제한', '모두 숨기고 제한', 'danger', async () => { await call(`authors/${x.author}/ban`, 'POST'); say('이 사람의 공유를 제한했어요'); })));
  return a;
}
const sum = (x, k) => Math.round(x.foods.reduce((a, f) => a + f[k], 0));
const EMPTY = { reported: '처리할 신고가 없어요.', hidden: '숨긴 기록이 없어요.', all: '아직 공유된 식단이 없어요.', bans: '공유를 제한한 사람이 없어요.' };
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
  const mine = ++turn; for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-selected', b.dataset.v === view); $('q').hidden = ['bans', 'foods', 'ai'].includes(view);
  if (view === 'ai') { const [, r] = await Promise.all([summary(), call('ai')]); if (mine === turn) { urls.forEach(URL.revokeObjectURL); urls = []; $('list').replaceChildren(...(r.items.length ? r.items.map(x => el('article', {}, el('div', {}, el('h2', { textContent: x.reason }), el('p', { className: 'sub', textContent: `${{ coach: '코치 답변', meal: '음식·운동 분석', report: '주간 분석' }[x.kind]}, ${ago(x.created)}` })), el('p', { textContent: x.body, style: 'white-space:pre-wrap;overflow-wrap:anywhere' }), act('확인했어요', '', 'main', async () => { await call(`ai/${x.id}/done`, 'POST'); say('처리했어요'); }))) : [el('p', { className: 'empty', textContent: '신고된 AI 답변이 없어요.' })])); } return; }
  if (view === 'foods') { const [, f] = await Promise.all([summary(), call('foods')]); if (mine === turn) { urls.forEach(URL.revokeObjectURL); urls = []; $('list').replaceChildren(...foodCards(f.sets)); } return; }
  const q = $('q').value.trim(); const [s, r] = await Promise.all([summary(), view === 'bans' ? null : call(`items?view=${view}&q=${encodeURIComponent(q)}`)]); if (mine !== turn) return;
  urls.forEach(URL.revokeObjectURL); urls = [];
  const kids = view === 'bans' ? s.bans.map(b => el('article', {}, el('div', {}, el('h2', { textContent: `공유한 사람 ${b.author.slice(0, 6)}` }), el('p', { className: 'sub', textContent: `${ago(b.created)} 제한. 풀어도 숨긴 기록은 숨김에 남아요.` })), act('제한 풀기', '', '', async () => { await call(`authors/${b.author}/unban`, 'POST'); say('제한을 풀었어요'); }))) : r.items.map(card);
  $('list').replaceChildren(...(kids.length ? kids : [el('p', { className: 'empty', textContent: q && view !== 'bans' ? '검색 결과가 없어요.' : EMPTY[view] })]));
}
const start = async () => { try { await load(); $('login').hidden = true; $('app').hidden = false; return true; } catch (e) { $('err').textContent = e.message; return false; } };
$('login').onsubmit = async e => { e.preventDefault(); key = $('key').value.trim(); if (!/^[\x21-\x7e]+$/.test(key)) { $('err').textContent = '관리자 키가 맞지 않아요.'; return; } $('err').textContent = '확인하고 있어요…'; if (await start()) { $('key').value = ''; $('err').textContent = ''; try { localStorage.setItem('hk-admin', key); } catch { /* */ } } };
$('out').onclick = () => lock(); document.querySelector('nav').onclick = e => { const v = e.target.dataset.v; if (v && busy) say('음식 자료를 넣는 중이에요.'); else if (v) { view = v; load().catch(x => say(x.message)); } };
let wait; $('q').oninput = () => { clearTimeout(wait); wait = setTimeout(() => load().catch(x => say(x.message)), 350); };
document.addEventListener('visibilitychange', () => { if (!document.hidden && key && !$('app').hidden) load().catch(() => {}); });
if (key) start();
