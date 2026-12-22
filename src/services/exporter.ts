import { File, Paths } from 'expo-file-system'; import * as Sharing from 'expo-sharing';
import { ymd } from '../lib/date'; import { useStore } from '../store';
export async function exportData() {
  const { userId: _u, ...s } = useStore.getState(); const data = JSON.stringify(s, (_k, v) => (typeof v === 'function' ? undefined : v), 2);
  const f = new File(Paths.cache, `healthkeeper-${ymd()}.json`); if (f.exists) f.delete(); f.create(); f.write(data); await Sharing.shareAsync(f.uri, { mimeType: 'application/json' });
}
