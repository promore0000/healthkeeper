import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Food, Slot } from './lib/types';
import type { SharedItem } from './services/shared';
export type Stack = {
  Tabs: undefined; Meal: { slot: Slot; date: string }; AddFood: { slot: Slot; date: string }; MyFood: { slot: Slot; date: string; mode: 'food' | 'recipe' }; Ai: { kind: 'meal' | 'workout'; slot?: Slot; date: string };
  Amount: { slot: Slot; date: string; food: Food; at?: string }; Shared: { item: SharedItem; slot: Slot; date: string }; ShareMeal: { slot: Slot; date: string };
  Workout: { date: string }; Weight: { date: string }; Fasting: undefined; DiaryEdit: { date: string }; Report: { tab?: 'week' | 'month' } | undefined; Profile: undefined; Reminders: undefined; Supplements: undefined; Plus: undefined; Tune: undefined; Plan: undefined; Shopping: undefined;
  Scan: { slot: Slot; date: string }; Label: { slot: Slot; date: string; barcode?: string; name?: string }; Suggest: { slot: Slot; date: string };
  Account: undefined; Voice: undefined; Together: undefined; Room: { id: string }; JoinRoom: { code?: string }; Badges: undefined; Calendar: undefined; Post: { id: string }; WritePost: { date?: string; slot?: Slot } | undefined; MyRoom: undefined; Shop: undefined; Lift: { date: string; name?: string; routine?: string };
};
export const useNav = () => useNavigation<NativeStackNavigationProp<Stack>>();
