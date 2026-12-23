import { Platform } from 'react-native';
import { File, Paths } from 'expo-file-system'; import * as Sharing from 'expo-sharing';
import { ymd } from '../lib/date'; import type { Meal } from '../lib/types'; import { readBackup, useStore } from '../store';
import { photoUri } from './photos';

export async function exportData() {
  const { userId: _u, ...s } = useStore.getState(); const data = JSON.stringify(s, (_k, v) => (typeof v === 'function' ? undefined : v), 2); const name = `healthkeeper-${ymd()}.json`;
  if (Platform.OS === 'web') { const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); return; }
  const f = new File(Paths.cache, name); if (f.exists) f.delete(); f.create(); f.write(data); await Sharing.shareAsync(f.uri, { mimeType: 'application/json' });
}
function pickText(): Promise<string | null> {
  if (Platform.OS !== 'web') return File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain', 'application/octet-stream'] }).then(r => (r.canceled ? null : r.result.text()));
  return new Promise(done => { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json'; i.onchange = () => { const f = i.files?.[0]; if (f) f.text().then(done, () => done('')); else done(null); }; i.oncancel = () => done(null); i.click(); });
}
/** 내보낸 파일의 기록으로 바꾼다. 고르지 않으면 null, 우리 파일이 아니면 'bad' */
export async function importData(): Promise<'ok' | 'bad' | null> {
  const text = await pickText(); if (text === null) return null; const d = readBackup(text); if (!d) return 'bad';
  // 사진은 파일에 들어 있지 않다. 이 기기에 없는 사진은 연결을 지운다
  if (Platform.OS !== 'web' && d.meals) for (const day of Object.values(d.meals)) for (const m of Object.values(day) as Meal[]) if (m?.photo && !m.photo.startsWith('data:') && !new File(photoUri(m.photo)).exists) delete m.photo;
  useStore.getState().set(d); return 'ok';
}
