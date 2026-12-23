// 확장자를 index.android.tsx와 맞춰야 한다. ts로 두면 Metro가 tsx보다 먼저 찾아서 Android에서도 이 빈 파일을 쓴다
/** 홈 화면 위젯은 Android에만 있다. 웹과 iOS에서는 아무 일도 하지 않는다 */
export function registerWidget() {}
/** 기록이 바뀔 때마다 불러도 된다. 보이는 값이 같으면 다시 그리지 않는다 */
export function updateWidget() {}
