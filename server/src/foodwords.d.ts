export function norm(s: unknown): string;
export const SAME: string[][]; export const SHORT: Record<string, string[][]>; export const BRANDS: string[][]; export const HOT: string[]; export const VOCAB: string[];
export function isHot(k: string): boolean; export function chosung(s: string): string; export function isCho(s: string): boolean; export function choRegex(s: string): string; export function choMatch(cho: string, name: string): boolean; export function settle(w: string): string;
export function expand(words: string[], max?: number): string[][]; export function distance(a: string, b: string): number; export function nearest(w: string, vocab?: string[]): string; export function typos(w: string): Map<string, number>;
