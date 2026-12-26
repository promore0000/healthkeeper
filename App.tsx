import React, { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native'; import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'; import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'; import { StatusBar } from 'expo-status-bar';
import { ymd } from './src/lib/date'; import { canFast } from './src/lib/nutrition'; import { shouldAutoStart } from './src/lib/fasting';
import { trouble, useStore, weightOn } from './src/store'; import type { Stack as P } from './src/nav';
import { initPurchases } from './src/services/purchases'; import { syncNotifications } from './src/services/notify'; import { syncHealth } from './src/services/healthSync';
import { Onboarding } from './src/screens/Onboarding'; import { Today } from './src/screens/Today'; import { AddFood, MealScreen, MyFood } from './src/screens/Food'; import { Amount } from './src/screens/Amount'; import { Shared, ShareMeal } from './src/screens/Share'; import { Ai } from './src/screens/Ai'; import { Fasting, Weight, WorkoutScreen } from './src/screens/Body'; import { Diary, DiaryEdit } from './src/screens/Diary'; import { Coach } from './src/screens/Coach'; import { Report, Stats } from './src/screens/Stats'; import { Me, Plus, ProfileEdit, Reminders, Supplements } from './src/screens/Me';
import { Scan } from './src/screens/Scan'; import { Label } from './src/screens/Label'; import { Suggest } from './src/screens/Suggest'; import { Tune } from './src/screens/Tune'; import { Plan, Shopping } from './src/screens/Plan'; import { JoinRoom, Room, Together } from './src/screens/Together'; import { Badges } from './src/screens/Badges'; import { Lift } from './src/screens/Lift'; import { Community, Post, WritePost } from './src/screens/Community'; import { MyRoom } from './src/screens/MyRoom'; import { Shop } from './src/screens/Shop'; import { Voice } from './src/screens/Voice';
import { checkGrowth, growthChanged, missionsNow, newsLine } from './src/lib/growth'; import { syncRooms } from './src/services/rooms'; import { wakeServer } from './src/services/foods'; import { updateWidget } from './src/widget'; import { linking } from './src/widget/links'; import { LoadFailed } from './src/ui/LoadFailed';
import { Account, welcome } from './src/screens/Account'; import { flush, initAccount, later, returned, sync, syncChanged } from './src/services/account'; import { loadLimits } from './src/services/api'; import { Host, toast } from './src/ui/kit'; import { TabIcon } from './src/ui/Icon'; import { C, FONT } from './src/ui/theme';
const Tab = createBottomTabNavigator(); const Stack = createNativeStackNavigator<P>();
const TABS: [string, 'today' | 'coach' | 'stats' | 'together' | 'me', React.ComponentType][] = [['오늘', 'today', Today], ['통계', 'stats', Stats], ['코치', 'coach', Coach], ['함께', 'together', Community], ['내 정보', 'me', Me]];
function Tabs() { const { bottom } = useSafeAreaInsets(); return <Tab.Navigator screenOptions={{ headerShown: false, tabBarActiveTintColor: C.ink, tabBarInactiveTintColor: C.faint, tabBarHideOnKeyboard: true, tabBarLabelPosition: 'below-icon', tabBarLabelStyle: { fontFamily: FONT, fontSize: 12, fontWeight: '600', letterSpacing: -0.2 }, tabBarStyle: { backgroundColor: C.white, borderTopWidth: 0, elevation: 0, height: 66 + bottom, paddingTop: 6, paddingBottom: bottom + 5 } }}>{TABS.map(([n, i, S]) => <Tab.Screen key={n} name={n} component={S} options={{ tabBarIcon: ({ focused }) => <TabIcon name={i} color={focused ? C.ink : C.off} /> }} />)}</Tab.Navigator>; }
/** 앱이 켜지거나 돌아올 때: 날짜 갱신, 예약 단식 시작, 건강 앱 새로고침 */
let seenDay = ymd();
function wake() {
  const s = useStore.getState(); const t = ymd(); if (t !== seenDay) { if (s.date === seenDay) s.set({ date: t }); seenDay = t; }
  if (!s.profile) return;
  if (!s.fast && canFast(s.profile, weightOn(s, t))) { const f = shouldAutoStart(s.schedule, s.fasts, new Date()); if (f) s.startFast(f); }
  if (s.healthOn) syncHealth(false).catch(() => {});
  if (s.rooms.length) syncRooms().catch(() => {});
  grow(); updateWidget();
}
/** 기록이 바뀌면 코인·배지·미션을 챙긴다. 잇따라 바뀔 때는 한 번만 계산한다 */
let growing: ReturnType<typeof setTimeout> | undefined;
function grow() {
  clearTimeout(growing); growing = setTimeout(() => {
    const s = useStore.getState(); if (!s.profile) return; const r = checkGrowth(s); if (!r) return;
    s.set(r.patch); // 한 끼마다 뜨면 다른 알림을 덮는다. 배지와 미션처럼 드문 일만 알린다
    if (s.rewardsOn && r.news.some(n => n.type !== 'coin')) { const t = newsLine(r.news); const m = r.news.find(n => n.type === 'mission'); const late = !!m && m.type === 'mission' && missionsNow(useStore.getState()).some(x => x.id === m.id && x.waiting); if (t) toast(late ? `${t}. 코인은 내일 들어와요` : t, true); }
  }, 400);
}
export default function App() {
  const [bad, setBad] = useState(false); const [ready, setReady] = useState(useStore.persist.hasHydrated()); const has = useStore(s => !!s.profile);
  useEffect(() => useStore.persist.onFinishHydration(() => { setBad(false); setReady(true); }), []);
  useEffect(() => { trouble.on = k => { if (k === 'read') setBad(true); else toast('기록을 저장하지 못했어요. 저장 공간을 확인해 주세요.'); }; if (!useStore.persist.hasHydrated()) useStore.persist.rehydrate(); wakeServer(); }, []);
  useEffect(() => {
    if (!ready) return; initPurchases(); loadLimits(); wake(); initAccount().then(async () => { const l = await returned().catch(e => { toast(e instanceof Error ? e.message : '로그인하지 못했어요'); return null; }); if (l) await welcome(l); else sync(); }); syncNotifications();
    const a = AppState.addEventListener('change', x => { if (x === 'active') { wake(); sync(); } else flush(); });
    const u = useStore.subscribe((n, o) => { if (n.reminders !== o.reminders || n.profile !== o.profile || n.schedule !== o.schedule || n.fast !== o.fast) syncNotifications(); if (n.schedule !== o.schedule) wake(); if (growthChanged(n, o)) grow(); if (syncChanged(n, o)) later(); if (n.meals !== o.meals || n.water !== o.water || n.profile !== o.profile || n.tunes !== o.tunes || n.plus !== o.plus) updateWidget(); });
    return () => { a.remove(); u(); };
  }, [ready]);
  if (bad && !ready) return <SafeAreaProvider><LoadFailed onRetry={() => useStore.persist.rehydrate()} /></SafeAreaProvider>;
  if (!ready) return <View style={{ flex: 1, backgroundColor: C.fire }} />;
  return (
    <SafeAreaProvider><StatusBar style="auto" />
      {has ? <NavigationContainer linking={Platform.OS === 'web' ? undefined : linking} documentTitle={{ enabled: false }} theme={{ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: C.ground } }}><Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={Tabs} /><Stack.Screen name="Meal" component={MealScreen} /><Stack.Screen name="AddFood" component={AddFood} /><Stack.Screen name="Amount" component={Amount} /><Stack.Screen name="Shared" component={Shared} /><Stack.Screen name="ShareMeal" component={ShareMeal} /><Stack.Screen name="MyFood" component={MyFood} /><Stack.Screen name="Ai" component={Ai} /><Stack.Screen name="Workout" component={WorkoutScreen} /><Stack.Screen name="Weight" component={Weight} /><Stack.Screen name="Fasting" component={Fasting} /><Stack.Screen name="DiaryEdit" component={DiaryEdit} /><Stack.Screen name="Report" component={Report} /><Stack.Screen name="Profile" component={ProfileEdit} /><Stack.Screen name="Reminders" component={Reminders} /><Stack.Screen name="Supplements" component={Supplements} /><Stack.Screen name="Plus" component={Plus} /><Stack.Screen name="Tune" component={Tune} /><Stack.Screen name="Plan" component={Plan} /><Stack.Screen name="Shopping" component={Shopping} />
        <Stack.Screen name="Scan" component={Scan} /><Stack.Screen name="Label" component={Label} /><Stack.Screen name="Suggest" component={Suggest} /><Stack.Screen name="Together" component={Together} /><Stack.Screen name="Room" component={Room} /><Stack.Screen name="JoinRoom" component={JoinRoom} /><Stack.Screen name="Badges" component={Badges} /><Stack.Screen name="Lift" component={Lift} /><Stack.Screen name="Calendar" component={Diary} /><Stack.Screen name="Post" component={Post} /><Stack.Screen name="WritePost" component={WritePost} /><Stack.Screen name="MyRoom" component={MyRoom} /><Stack.Screen name="Shop" component={Shop} /><Stack.Screen name="Voice" component={Voice} /><Stack.Screen name="Account" component={Account} />
      </Stack.Navigator></NavigationContainer> : <Onboarding />}<Host />
    </SafeAreaProvider>
  );
}
