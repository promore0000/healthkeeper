import type { CoachReply } from '../../src/lib/types';
import type { AiFood, AiWorkout } from '../../src/services/api';
export function clip(v: unknown, n: number): string;
export function shapeMeal(r: unknown): { foods: AiFood[]; note: string };
export function shapeWorkout(r: unknown): { items: AiWorkout[] };
export function shapeReport(r: unknown): { summary: string; good: string[]; improve: string[] };
export function mealText(text: string, before: string): string;
export function shapeCoach(r: unknown, asked?: string): CoachReply;
