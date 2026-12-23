// 공공데이터포털의 통합식품영양성분정보 CSV를 조금씩 읽는다. 큰 파일도 메모리에 다 올리지 않는다
/** 따옴표와 줄바꿈이 든 칸까지 나누는 CSV 해석기. push(글자)는 끝난 줄들을 돌려준다 */
function csvParser() {
  let row = [], cell = '', quoted = false, closing = false;
  return {
    push(text) {
      const out = [];
      for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (closing) { closing = false; if (c === '"') { cell += '"'; continue; } quoted = false; }
        if (quoted) { if (c === '"') closing = true; else cell += c; continue; }
        if (c === '"' && !cell) quoted = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); cell = ''; out.push(row); row = []; } else if (c !== '\r') cell += c;
      }
      return out;
    },
    end() { if (!cell && !row.length) return []; row.push(cell); const r = row; row = []; cell = ''; return [r]; },
  };
}
const HEAD = [['식품코드'], ['식품명'], ['식품기원코드'], ['영양성분함량기준량'], ['에너지(kcal)'], ['탄수화물(g)'], ['단백질(g)'], ['지방(g)'], ['당류(g)'], ['나트륨(mg)'], ['1인(회)분량참고량', '1회섭취참고량', '1회분량참고량'], ['식품중량'], ['업체명', '제조사명'], ['출처명']];
function columns(head) {
  const h = head.map(x => x.replace(/^\ufeff/, '').replace(/\s/g, '')); const at = HEAD.map(names => h.findIndex(x => names.includes(x)));
  if ([0, 1, 3, 4, 5, 6, 7].some(i => at[i] < 0)) throw new Error('통합식품영양성분정보 파일이 아니에요. 아래에서 받는 곳을 확인해 주세요.');
  return at;
}
/** each(줄들, 읽은 비율)을 차례로 부른다 */
async function readFoods(file, each, size = 1 << 20) {
  const first = new Uint8Array(await file.slice(0, 65536).arrayBuffer()); let enc = 'utf-8';
  try { new TextDecoder('utf-8', { fatal: true }).decode(first, { stream: true }); } catch { enc = 'euc-kr'; }
  const dec = new TextDecoder(enc), csv = csvParser(); let at = null;
  for (let p = 0; p < file.size; p += size) {
    const last = p + size >= file.size, text = dec.decode(await file.slice(p, p + size).arrayBuffer(), { stream: !last }); let rows = csv.push(text); if (last) rows = rows.concat(csv.end());
    if (!at) { if (!rows.length) continue; at = columns(rows.shift()); }
    await each(rows.map(r => at.map(i => (i < 0 ? '' : (r[i] ?? '').trim()))).filter(r => /^[DPR]/.test(r[0])), Math.min(1, (p + size) / file.size));
  }
  if (!at) throw new Error('빈 파일이에요.');
}
/** 원재료는 농축산물과 수산물 파일이 따로 나온다. 서로 지우지 않게 나눠 둔다 */
const rawKind = (name, rows) => (/수산/.test(name.normalize('NFC')) || (!/농촌|농업|식량/.test(name.normalize('NFC')) && rows.some(r => /수산/.test(r[13]))) ? 'RS' : 'RA');
globalThis.rawKind = rawKind;
globalThis.readFoods = readFoods;
