import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { Food, Slot } from './lib/types';
import type { SharedItem } from './services/shared';
export type Stack = {
  Tabs: undefined; Meal: { slot: Slot; date: string }; AddFood: { slot: Slot; date: string }; MyFood: { slot: Slot; date: string; mode: 'food' | 'recipe' }; Ai: { kind: 'meal' | 'workout'; slot?: Slot; date: string };
  Amount: { slot: Slot; date: string; food: Food; at?: string }; Shared: { item: SharedItem; slot: Slot; date: string }; ShareMeal: { slot: Slot; date: string };
  Workout: { date: string }; Weight: { date: string }; Fasting: undefined; DiaryEdit: { date: string }; Report: undefined; Profile: undefined; Reminders: undefined; Supplements: undefined; Plus: undefined;
};
export const useNav = () => useNavigation<NativeStackNavigationProp<Stack>>();
