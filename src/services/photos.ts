import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Directory, File, Paths } from 'expo-file-system';
import { randomUUID } from 'expo-crypto';
/** iOS는 앱 업데이트 때 저장 경로가 바뀌므로 파일 이름만 저장하고, 읽을 때 경로를 붙인다 */
export const photoUri = (p: string) => (Platform.OS === 'web' || p.includes(':') ? p : new File(Paths.document, p).uri);
export async function pickPhoto(from: 'camera' | 'library'): Promise<{ saved: string; base64: string } | null | 'denied'> {
  if (from === 'camera' && Platform.OS !== 'web') { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return 'denied'; }
  const opt: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };
  const r = from === 'camera' && Platform.OS !== 'web' ? await ImagePicker.launchCameraAsync(opt) : await ImagePicker.launchImageLibraryAsync(opt);
  if (r.canceled || !r.assets[0]) return null;
  const a = r.assets[0]; const max = 1024;
  const ctx = ImageManipulator.manipulate(a.uri);
  if (Math.max(a.width, a.height) > max) ctx.resize(a.width >= a.height ? { width: max } : { height: max });
  const out = await (await ctx.renderAsync()).saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  const base64 = (out.base64 ?? '').replace(/^data:[^,]+,/, '');
  if (Platform.OS === 'web') { // 브라우저 저장 공간이 작아서 보관용은 더 작게 줄인다
    const small = await (await ImageManipulator.manipulate(a.uri).resize(a.width >= a.height ? { width: 400 } : { height: 400 }).renderAsync()).saveAsync({ compress: 0.6, format: SaveFormat.JPEG, base64: true });
    return { saved: `data:image/jpeg;base64,${(small.base64 ?? '').replace(/^data:[^,]+,/, '')}`, base64 };
  }
  // 사진은 따로 모아 자동 백업에서 뺀다. 사진 때문에 용량이 넘치면 기록까지 백업되지 않는다
  const dir = new Directory(Paths.document, 'photos'); if (!dir.exists) dir.create();
  const name = `photos/meal-${randomUUID()}.jpg`; await new File(out.uri).copy(new File(Paths.document, name));
  return { saved: name, base64 };
}
export function removePhoto(p?: string) { if (!p || Platform.OS === 'web' || p.includes(':')) return; try { const f = new File(Paths.document, p); if (f.exists) f.delete(); } catch { /* 이미 지워진 사진 */ } }
/** 공유용으로 작게 다시 만든다. 새로 저장하므로 위치 같은 촬영 정보는 남지 않는다. */
export async function photoForShare(p: string): Promise<string> { const o = await (await ImageManipulator.manipulate(photoUri(p)).resize({ width: 640 }).renderAsync()).saveAsync({ compress: 0.65, format: SaveFormat.JPEG, base64: true }); return (o.base64 ?? '').replace(/^data:[^,]+,/, ''); }
