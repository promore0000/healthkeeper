import { useStore } from '../store'; import { barcode } from './barcode'; import { community } from './community'; import { leaveAll } from './rooms'; import { shared } from './shared'; import { voice } from './voice';
/** 서버에 남긴 것을 지운다. 지울 것이 남아 있는데 닿지 못하면 오류를 던진다 */
export async function clearServer() {
  const st = useStore.getState(); const net = async (f: () => Promise<unknown>, must: boolean, what: string) => { try { await f(); } catch { if (must) throw new Error(what + ' 지우려면 인터넷 연결이 필요해요. 연결한 뒤 다시 해주세요.'); } };
  await net(barcode.removeAll, st.myFoods.some(f => f.posted), '등록한 바코드 정보를');
  if (st.shareOk) await net(shared.removeAll, true, '공유한 식단을');
  await net(community.removeAll, st.communityOk, '함께에 쓴 글을');
  await net(voice.removeAll, st.voice.sent, '보낸 의견을');
  await net(leaveAll, true, '모임방 기록을');
}
