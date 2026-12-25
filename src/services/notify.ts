import { Platform } from 'react-native';
import * as N from 'expo-notifications';
import { useStore, weightOn } from '../store';
import { ymd } from '../lib/date';
import { canFast } from '../lib/nutrition';
import { endsAt, scheduled } from '../lib/fasting';
const web = Platform.OS === 'web';
/** 세트 사이 휴식이 끝났다는 알림. 기록 알림과 달리 소리 없이 진동만 한다 */
const REST = 'lift-rest'; let restOnScreen = false;
/** 휴식 시계가 보이는 동안에는 화면이 직접 진동하므로 알림을 겹쳐 띄우지 않는다 */
export const setRestOnScreen = (on: boolean) => { restOnScreen = on; };
if (!web) N.setNotificationHandler({ handleNotification: async n => { const rest = n.request.identifier === REST, show = !(rest && restOnScreen); return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: !rest, shouldSetBadge: false }; } });
/** Android 13부터는 채널이 있어야 권한을 묻는 창이 뜬다. 12 이하는 묻지 않으므로 예약할 때도 만든다 */
async function channels() {
  if (Platform.OS !== 'android') return;
  await N.setNotificationChannelAsync('default', { name: '기록 알림', importance: N.AndroidImportance.DEFAULT });
  await N.setNotificationChannelAsync('rest', { name: '운동 휴식 시간', importance: N.AndroidImportance.HIGH, sound: null, enableVibrate: true, vibrationPattern: [0, 300, 150, 300] });
}
export async function askNotify(): Promise<boolean> {
  if (web) return true;
  await channels();
  const cur = await N.getPermissionsAsync(); if (cur.granted) return true;
  return (await N.requestPermissionsAsync()).granted;
}
let chain = Promise.resolve(); const line = (f: () => Promise<unknown>) => { chain = chain.then(f).then(() => {}, e => console.warn('notify', e)); };
/** 알림을 모두 지우고 현재 설정대로 다시 만든다. 겹쳐 호출돼도 순서대로 실행된다. */
export function syncNotifications() {
  if (!web) line(run);
}
/** 휴식이 끝나는 때에 알림 하나를 예약한다. null이면 지운다. 정확한 알람 권한은 받지 않아서 화면을 꺼 두면 조금 늦을 수 있다 */
export function setRest(end: number | null) {
  if (web) return;
  line(async () => {
    await N.cancelScheduledNotificationAsync(REST); if (!end || end <= Date.now() || !(await N.getPermissionsAsync()).granted) return; await channels();
    await N.scheduleNotificationAsync({ identifier: REST, content: { title: '휴식이 끝났어요', body: '준비되면 다음 세트를 시작하세요.', sound: false }, trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: new Date(end), channelId: 'rest' } });
  });
}
const MEAL_SAY: Record<string, { title: string; body: string }> = { lunch: { title: '점심은 뭐 드셨어요?', body: '사진 한 장이나 한 줄이면 돼요.' }, dinner: { title: '저녁은 뭐 드셨어요?', body: '오늘 먹은 것을 적고 하루를 마무리해요.' } };
async function run() {
  // 휴식 알림은 운동 화면이 따로 관리한다
  for (const x of await N.getAllScheduledNotificationsAsync()) if (x.identifier !== REST) await N.cancelScheduledNotificationAsync(x.identifier);
  if (!(await N.getPermissionsAsync()).granted) return; await channels();
  const st = useStore.getState(); const { reminders, fast, profile } = st;
  // 단식을 할 수 없는 상태로 바뀌었으면 예전에 켜 둔 예약도 알리지 않는다
  const ok = !!profile && canFast(profile, weightOn(st, ymd())); const schedule = ok ? st.schedule : { ...st.schedule, on: false }; const T = N.SchedulableTriggerInputTypes;
  for (const r of reminders.filter(x => x.on)) await N.scheduleNotificationAsync({ content: MEAL_SAY[r.id] ?? { title: r.label, body: '지금 잠깐 기록해 볼까요?' }, trigger: { type: T.DAILY, hour: r.hour, minute: r.minute, channelId: 'default' } });
  if (schedule.on) for (let d = 0; d < 7; d++) if (schedule.days[d]) {
    const end = schedule.hour + schedule.hours; // expo의 요일은 1=일요일
    await N.scheduleNotificationAsync({ content: { title: '단식을 시작할 시간이에요', body: `${schedule.hours}시간 뒤에 알려드릴게요. 물은 자유롭게 드세요.` }, trigger: { type: T.WEEKLY, weekday: d + 1, hour: schedule.hour, minute: 0, channelId: 'default' } });
    await N.scheduleNotificationAsync({ content: { title: '단식이 끝났어요', body: '천천히, 충분히 드세요.' }, trigger: { type: T.WEEKLY, weekday: (d + Math.floor(end / 24)) % 7 + 1, hour: end % 24, minute: 0, channelId: 'default' } });
  }
  // 예약으로 시작한 단식은 위의 요일 알림이 끝을 알린다. 직접 시작한 단식만 따로 알린다
  if (fast && endsAt(fast) > Date.now() && scheduled(schedule, new Date(fast.start))?.start !== fast.start) await N.scheduleNotificationAsync({ content: { title: '단식이 끝났어요', body: '천천히, 충분히 드세요.' }, trigger: { type: T.DATE, date: new Date(endsAt(fast)), channelId: 'default' } });
}
