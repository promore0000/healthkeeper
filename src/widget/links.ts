/** 위젯과 초대 링크로 화면 열기. 끼니와 날짜는 주소에 넣지 않고 여는 순간에 정한다. 위젯은 몇 시간 전에 그려졌을 수 있다 */
import { ymd } from '../lib/date';
import { slotAt } from '../lib/fit';
import type { Stack } from '../nav';
type Route = { [K in keyof Stack]: { name: K; params?: Stack[K] } }[keyof Stack];
export function routeFor(path: string, now = new Date()): Route | null {
  const [head, arg = ''] = path.replace(/^[/]+/, '').split(/[?#]/)[0].split('/'); const date = ymd(now), slot = slotAt(now.getHours());
  switch (head) {
    case 'photo': return { name: 'Ai', params: { kind: 'meal', slot, date } };
    case 'food': return { name: 'AddFood', params: { slot, date } };
    case 'scan': return { name: 'Scan', params: { slot, date } };
    case 'room': return { name: 'MyRoom' };
    case 'workout': return { name: 'Workout', params: { date } };
    // 초대 번호는 채워 주기만 하고, 들어갈지는 화면에서 직접 고른다
    case 'join': return { name: 'JoinRoom', params: /^[A-Za-z0-9]{4,12}$/.test(arg) ? { code: arg.toUpperCase() } : {} };
    default: return null;
  }
}
/** NavigationContainer의 linking에 그대로 넣는다 */
export const linking = {
  prefixes: ['harukkini://'],
  // 로그인하고 돌아오는 주소는 로그인 쪽에서 받는다
  filter: (url: string) => !url.startsWith('harukkini://login'),
  // 뒤로 가면 오늘 화면이 나오게 하고, 앱이 켜져 있을 때는 하던 화면 위에 얹는다
  config: { initialRouteName: 'Tabs' as const, screens: {} },
  getStateFromPath: (path: string) => { const r = routeFor(path); return { routes: r ? [{ name: 'Tabs' }, r] : [{ name: 'Tabs' }] }; },
};
