import { useEffect, useState } from 'react';
export function useNow(ms: number) { const [n, set] = useState(Date.now()); useEffect(() => { set(Date.now()); const t = setInterval(() => set(Date.now()), ms); return () => clearInterval(t); }, [ms]); return n; }
