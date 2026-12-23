# 하루끼니

식단, 운동, 체중, 물, 단식, 일기를 기록하고 AI 코치에게 묻는 iOS·Android 앱입니다.

- `App.tsx`, `src/`: 앱 (Expo, React Native, TypeScript)
- `server/`: AI 서버 (Node 22, Express). 사용 횟수 제한, 구독 확인, 약관 페이지 포함
- `docs/출시안내.md`: 계정 가입부터 심사 제출까지
- `docs/스토어등록.md`: 스토어에 붙여 넣을 소개글과 심사 답변

## 실행

```bash
npm install
npm test            # 앱 계산 테스트
npm run typecheck
npm run preview     # 웹 미리보기 (dist-preview/preview.html, AI는 보는 사람의 Claude 계정 사용)
cd server && npm install && npm test
```

건강 앱, 알림, 결제는 Expo Go나 웹에서 작동하지 않습니다. `eas build`로 만든 앱에서 확인하세요.

## 바꾸면 안 되는 안전 기준

`src/lib/nutrition.ts`, `src/lib/fasting.ts`, `server/src/prompts.js`에 있습니다.

- 목표 열량은 여성 1,200kcal, 남성 1,500kcal, 기초대사량 아래로 내려가지 않음
- 19세 미만, 저체중, 임신·수유·치료 중이면 감량 목표와 단식을 끔
- 단식은 최대 16시간
- 주간 점수는 적게 먹는다고 오르지 않음

## 데이터

기본 음식과 운동 값은 일반적인 참고값으로 직접 정리한 목록입니다. 공식 데이터가 아니므로 출시 전에 식약처 API를 연결하고 자주 쓰는 항목을 대조하세요.
