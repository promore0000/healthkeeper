export type Sex = 'female' | 'male';
export type Activity = 'low' | 'light' | 'mid' | 'high';
export type Diet = 'balanced' | 'active' | 'keto' | 'vegan';
export type Goal = 'lose' | 'keep' | 'gain';
/** night 야식, log 기록이 귀찮음, menu 메뉴 고르기, forget 잊어버림 */
export type Hard = 'night' | 'log' | 'menu' | 'forget';
export interface Profile {
  name: string; sex: Sex; age: number; height: number; startWeight: number; goalWeight: number;
  goal: Goal; activity: Activity; diet: Diet;
  /** 임신이나 수유 중이거나 식이 관련 치료를 받는 경우: 감량 목표와 단식을 끈다 */
  care: boolean;
  /** 처음에 고른 가장 어려운 점. 화면마다 도움말을 고를 때 쓴다 */
  hard?: Hard;
}
export interface Nutri { kcal: number; carb: number; protein: number; fat: number; sugar: number; sodium: number }
export interface Food extends Nutri { id: string; name: string; brand?: string; /** 포장의 바코드 번호 */ barcode?: string; /** 자료 출처 표시 */ credit?: string; /** 바코드로 공개 등록함 */ posted?: boolean; serving: string; source: 'basic' | 'public' | 'mine' | 'recipe' | 'ai' | 'shared' }
export interface Eaten extends Food { key: string; qty: number }
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export interface Meal { foods: Eaten[]; memo?: string; photo?: string; time?: string }
/** 근력 운동 한 세트 */
export interface SetLog { kg?: number; reps: number; done: boolean }
export interface Workout { id: string; date: string; name: string; minutes: number; kcal: number; memo?: string; sets?: SetLog[] }
/** 자주 하는 운동을 묶어 둔 것 */
export interface Routine { id: string; name: string; items: { name: string; minutes: number; sets?: { kg?: number; reps: number }[] }[] }
/** 코인이 들어오고 나간 기록. key가 같으면 두 번 주지 않는다 */
export interface Coin { key: string; label: string; n: number; at: number }
/** 마이룸에 놓은 물건. x, y는 방 크기에 대한 비율(0~1) */
export interface Placed { id: string; x: number; y: number; flip?: boolean }
export interface MyRoomState { wall: string; floor: string; items: Placed[]; wear: Partial<Record<'head' | 'face' | 'body' | 'hand', string>>; color: string }
/** 함께하기 방. 방의 내용은 서버에 있고 기기에는 들어간 방의 번호와 내 별명만 둔다 */
export interface RoomRef { id: string; name: string; nick: string }
export interface Diary { mood?: string; sleep?: string; bowel?: string; body?: string; period?: string; text?: string }
export interface FastSession { start: number; hours: number }
export interface FastRecord extends FastSession { id: string; end: number; level?: number }
export interface FastSchedule { on: boolean; days: boolean[]; hour: number; hours: number }
export interface Reminder { id: string; label: string; hour: number; minute: number; on: boolean }
export interface CoachFood extends Nutri { name: string; serving: string; vegan: boolean }
export type Topic = 'food' | 'protein' | 'craving' | 'workout' | 'water' | 'weight' | 'general' | 'none';
export interface CoachReply { text: string; answer: string; sections: { title: string; steps: boolean; items: string[] }[]; tip: string; topic: Topic; foods: CoachFood[]; workouts: { name: string; minutes: number; met: number }[]; next: string[] }
export interface ChatMsg { id: string; role: 'user' | 'assistant'; text: string; at: number; demo?: boolean; /** 신고해서 가린 답 */ hidden?: boolean; reply?: CoachReply; fit?: { lines: string[]; best: number; qty: number } | null }
export interface Supplement { id: string; name: string }
export interface SavedMeal { id: string; name: string; foods: Eaten[] }
export interface AiReport { week: string; summary: string; good: string[]; improve: string[]; demo?: boolean }
export const SLOTS: { id: Slot; name: string }[] = [
  { id: 'breakfast', name: '아침' }, { id: 'lunch', name: '점심' }, { id: 'dinner', name: '저녁' }, { id: 'snack', name: '간식' },
];
