import { Platform } from 'react-native';
import * as N from 'expo-notifications';
import { useStore } from '../store';
import { endsAt } from '../lib/fasting';
const web = Platform.OS === 'web';
if (!web) N.setNotificationHandler({ handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }) });
export async function askNotify(): Promise<boolean> {
  if (web) return true;
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('default', { name: '기록 알림', importance: N.AndroidImportance.DEFAULT });
  const cur = await N.getPermissionsAsync(); if (cur.granted) return true;
  return (await N.requestPermissionsAsync()).granted;
}
let chain = Promise.resolve();
/** 알림을 모두 지우고 현재 설정대로 다시 만든다. 겹쳐 호출돼도 순서대로 실행된다. */
export function syncNotifications() {
  if (web) return; chain = chain.then(run).catch(e => console.warn('notify', e));
}
async function run() {
  await N.cancelAllScheduledNotificationsAsync();
  if (!(await N.getPermissionsAsync()).granted) return;
  const { reminders, schedule, fast } = useStore.getState(); const T = N.SchedulableTriggerInputTypes;
  for (const r of reminders.filter(x => x.on)) await N.scheduleNotificationAsync({ content: { title: r.label, body: '지금 잠깐 기록해 볼까요?' }, trigger: { type: T.DAILY, hour: r.hour, minute: r.minute, channelId: 'default' } });
  if (schedule.on) for (let d = 0; d < 7; d++) if (schedule.days[d]) {
    const end = schedule.hour + schedule.hours; // expo의 요일은 1=일요일
    await N.scheduleNotificationAsync({ content: { title: '단식을 시작할 시간이에요', body: `${schedule.hours}시간 뒤에 알려드릴게요. 물은 자유롭게 드세요.` }, trigger: { type: T.WEEKLY, weekday: d + 1, hour: schedule.hour, minute: 0, channelId: 'default' } });
    await N.scheduleNotificationAsync({ content: { title: '단식이 끝났어요', body: '천천히, 충분히 드세요.' }, trigger: { type: T.WEEKLY, weekday: (d + Math.floor(end / 24)) % 7 + 1, hour: end % 24, minute: 0, channelId: 'default' } });
  }
  if (!schedule.on && fast && endsAt(fast) > Date.now()) await N.scheduleNotificationAsync({ content: { title: '단식이 끝났어요', body: '천천히, 충분히 드세요.' }, trigger: { type: T.DATE, date: new Date(endsAt(fast)), channelId: 'default' } });
}
