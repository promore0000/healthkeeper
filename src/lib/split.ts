/**
 * 기록을 달마다 나누어 저장한다.
 * Android는 한 칸에 약 2MB까지만 읽을 수 있어, 한 칸에 모두 넣으면 몇 년 뒤 기록 전체를 못 읽게 된다.
 * 바뀐 달만 다시 쓰므로 저장도 가볍다.
 */
export interface Kv { getItem(k: string): Promise<string | null>; setItem(k: string, v: string): Promise<void>; removeItem(k: string): Promise<void> }
export interface Saved<S> { state: S; version?: number }
type Any = Record<string, unknown>;
/** 날짜가 키인 값과, date가 들어 있는 목록을 달마다 나눈다 */
const BY_DAY = ['meals', 'diary'] as const; const BY_ITEM = ['workouts'] as const;
/** 따로 한 칸씩 쓰는 큰 값 */
const ALONE = ['chat', 'reports', 'coins', 'myFoods'] as const;
type Part = { key: string; refs: unknown[]; make: () => string };

export function parts(state: Any): { core: Any; list: Part[] } {
  const core: Any = { ...state }; const months = new Map<string, Any>(); const refs = new Map<string, unknown[]>();
  const put = (field: string, month: string, ref: unknown, add: (x: Any) => void) => {
    const k = `${field}:${month}`; if (!months.has(k)) { months.set(k, {}); refs.set(k, []); } add(months.get(k)!); refs.get(k)!.push(ref);
  };
  for (const f of BY_DAY) { for (const [d, v] of Object.entries((state[f] ?? {}) as Any)) { const k = d.slice(0, 7); put(f, k, d, x => { x[d] = v; }); refs.get(`${f}:${k}`)!.push(v); } delete core[f]; }
  for (const f of BY_ITEM) { for (const v of (state[f] ?? []) as { date?: string }[]) put(f, String(v.date ?? '').slice(0, 7) || 'none', v, x => { ((x.items ??= []) as unknown[]).push(v); }); delete core[f]; }
  const list: Part[] = [...months].map(([key, v]) => ({ key, refs: refs.get(key)!, make: () => JSON.stringify(v) }));
  for (const f of ALONE) { if (state[f] === undefined) continue; list.push({ key: f, refs: [state[f]], make: () => JSON.stringify(state[f]) }); delete core[f]; }
  return { core, list };
}
export function join(core: Any, found: Record<string, unknown>): Any {
  const s: Any = { ...core }; for (const f of BY_DAY) s[f] = {}; for (const f of BY_ITEM) s[f] = [];
  for (const [k, v] of Object.entries(found)) {
    const [f] = k.split(':');
    if ((BY_DAY as readonly string[]).includes(f)) Object.assign(s[f] as Any, v); else if ((BY_ITEM as readonly string[]).includes(f)) (s[f] as unknown[]).push(...((v as Any).items as unknown[] ?? [])); else s[f] = v;
  }
  return s;
}
const same = (a: unknown[] | undefined, b: unknown[]) => !!a && a.length === b.length && a.every((x, i) => x === b[i]);

export function splitStorage<S>(kv: Kv, onFail: (kind: 'read' | 'write') => void) {
  const before = new Map<string, unknown[]>(); let known: string[] = []; let blocked = false; let failing = false;
  let next: { name: string; v: Saved<S> } | null = null; let busy: Promise<void> | null = null;
  const write = async ({ name, v }: { name: string; v: Saved<S> }) => {
    const { core, list } = parts(v.state as Any); const done: [string, unknown[]][] = [];
    for (const p of list) if (!same(before.get(p.key), p.refs)) { await kv.setItem(`${name}/${p.key}`, p.make()); done.push([p.key, p.refs]); }
    const keys = list.map(p => p.key);
    // 조각을 모두 쓴 뒤에 목록을 바꾼다. 중간에 꺼져도 앞의 목록으로 읽을 수 있다
    await kv.setItem(name, JSON.stringify({ state: core, version: v.version, parts: keys }));
    for (const [k, r] of done) before.set(k, r);
    for (const k of known) if (!keys.includes(k)) { before.delete(k); await kv.removeItem(`${name}/${k}`); }
    known = keys;
  };
  const flush = async () => { while (next) { const n = next; next = null; try { await write(n); failing = false; } catch { if (!failing) { failing = true; onFail('write'); } } } busy = null; };
  return {
    /** 밀린 저장이 끝날 때까지 기다린다 */ idle: async () => { await busy; },
    async getItem(name: string): Promise<Saved<S> | null> {
      try {
        const raw = await kv.getItem(name); if (!raw) { blocked = false; return null; }
        const top = JSON.parse(raw) as { state: Any; version?: number; parts?: string[] };
        if (!top.parts) { blocked = false; return { state: top.state as S, version: top.version }; } // 나누기 전 형식
        const found: Record<string, unknown> = {};
        for (const k of top.parts) { const t = await kv.getItem(`${name}/${k}`); if (t) found[k] = JSON.parse(t); }
        const state = join(top.state, found); known = top.parts; blocked = false;
        for (const p of parts(state).list) if (found[p.key]) before.set(p.key, p.refs);
        return { state: state as S, version: top.version };
      } catch (e) { blocked = true; onFail('read'); throw e; } // 못 읽었을 때 빈 기록으로 덮어쓰지 않는다
    },
    setItem(name: string, v: Saved<S>): Promise<void> { if (blocked) return Promise.resolve(); next = { name, v }; return (busy ??= Promise.resolve().then(flush)); },
    async removeItem(name: string) { for (const k of known) await kv.removeItem(`${name}/${k}`); await kv.removeItem(name); before.clear(); known = []; },
  };
}
