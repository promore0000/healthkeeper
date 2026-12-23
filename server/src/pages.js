const MAIL = process.env.SUPPORT_EMAIL || '[문의 이메일을 입력하세요]'; const OWNER = process.env.OWNER_NAME || '[운영자 이름을 입력하세요]';
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const DOC = {
  privacy: ['개인정보 처리방침', [
    ['기기에만 저장하는 정보', '식단, 운동, 체중, 물, 단식, 일기, 식사 사진은 휴대폰 안에만 저장돼요. 공유하기를 누른 식단을 빼면 저희 서버에는 저장하지 않아요. 앱을 지우거나 내 정보의 모든 기록 삭제를 누르면 함께 지워져요.'],
    ['AI 기능을 쓸 때 보내는 정보', '동의하신 경우에만, AI 기능을 쓸 때 입력한 글이나 사진과 답변에 필요한 요약(나이대, 성별, 키, 체중, 목표, 최근 기록)을 저희 서버를 거쳐 AI 제공사 Anthropic(미국)에 보내요. 이름은 보내지 않아요. 저희 서버는 내용을 저장하지 않아요.'],
    ['식단 공유', '공유하기를 누른 식단만 이름, 음식과 영양 정보, 선택한 사진을 서버에 저장하고 다른 사용자에게 보여줘요. 이름, 체중, 먹은 날짜는 보내지 않고, 공유한 사람을 구분하기 위해 임의 번호를 변환한 값만 저장해요. 사진은 공개 전에 AI 제공사 Anthropic이 음식 사진인지 확인해요. 앱에서 언제든 공유를 지울 수 있고, 지우면 서버에서도 삭제돼요.'],
    ['AI 답변 신고', '답변 신고를 누르면 그 답변의 글과 고른 이유를 서버에 저장해 운영자가 확인해요. 누가 보냈는지는 저장하지 않고, 90일이 지나면 지워요.'],
    ['건강 앱 데이터', '허용하시면 걸음 수, 체중, 운동 기록을 읽어 앱에 표시해요. 광고에 쓰거나 판매하지 않아요. AI 기능에 동의하셨다면 체중과 운동 시간이 위 요약에 포함될 수 있어요.'],
    ['구독 정보', '구독 상태 확인을 위해 임의로 만든 사용자 번호와 구매 내역을 RevenueCat(미국)이 처리해요. 카드 정보는 Apple과 Google만 처리해요.'],
    ['이용 횟수 확인', '남용을 막기 위해 임의 사용자 번호와 암호화한 접속 주소를 하루 동안 서버 메모리에 보관해요.'],
    ['동의 철회와 문의', `AI 동의는 내 정보에서 언제든 끌 수 있어요. 운영자: ${OWNER}, 문의: ${MAIL}`]]],
  terms: ['이용약관', [
    ['서비스', '헬스키퍼는 식단과 운동을 기록하고 일반적인 건강 정보를 제공하는 앱이에요. 의료기기가 아니며 진단이나 치료를 대신하지 않아요.'],
    ['영양 정보와 AI 답변', '칼로리와 영양소, AI 답변은 추정값이라 실제와 다를 수 있어요. 질환이 있거나 임신 중이라면 먼저 의료진과 상의하세요.'],
    ['식단 공유 규칙', '직접 먹거나 만든 음식의 기록만 공유해 주세요. 욕설, 광고, 개인정보, 음식과 관련 없는 사진, 굶기나 구토를 부추기는 내용은 허용하지 않아요. 부적절한 기록은 앱에서 신고하고 공유한 사람을 차단할 수 있어요. 신고가 쌓이면 자동으로 숨기고, 운영자가 24시간 안에 확인해 삭제하거나 이용을 제한해요. 공유한 영양 정보는 다른 사용자가 자신의 기록에 가져갈 수 있어요.'],
    ['구독', '헬스키퍼 Plus는 자동 갱신 구독이에요. 결제는 Apple 또는 Google 계정으로 청구되고, 현재 기간이 끝나기 24시간 전까지 해지하지 않으면 갱신돼요. 스토어 계정 설정에서 언제든 해지할 수 있고, 해지해도 결제한 기간이 끝날 때까지 쓸 수 있어요. 환불은 결제한 스토어의 정책과 관련 법에 따라 처리돼요. 하루 이용 횟수 등 Plus의 내용은 구독 화면에 적혀 있어요.'],
    ['미성년자', '미성년자는 법정대리인의 동의를 받고 구독해야 해요. 동의 없이 결제했다면 취소할 수 있어요.'],
    ['문의', `운영자: ${OWNER}, 문의: ${MAIL}`]]],
  support: ['고객 지원', [['문의하기', `사용 중 불편한 점은 ${MAIL}(으)로 보내주세요.`], ['구독 해지', 'iPhone은 설정 > 내 이름 > 구독, Android는 Play 스토어 > 프로필 > 결제 및 정기 결제에서 해지할 수 있어요.'], ['기록 옮기기', '내 정보의 기록 내보내기로 전체 기록을 파일로 받을 수 있어요.']]],
};
const FREE_AI = ['AI 기능을 쓸 때 보내는 정보', '동의하신 경우에만, 직접 적은 글과 고른 음식 사진을 저희 서버를 거쳐 Google(미국)의 Gemini 무료 API에 보내요. 체중, 키, 목표, 식사 기록, 일기, 이름은 보내지 않아요. 무료 API에 보낸 내용은 Google이 제품과 AI를 개선하는 데 쓸 수 있고, 계정 정보와 분리한 뒤 사람이 검토할 수도 있어요. 그러니 이름, 연락처, 얼굴, 병력 같은 개인정보는 적거나 올리지 마세요. 저희 서버는 내용을 저장하지 않아요.'];
const forFree = d => ({ ...d,
  privacy: [d.privacy[0], d.privacy[1].map(([h, p]) => h.startsWith('AI 기능') ? FREE_AI : [h, p.replace('AI 제공사 Anthropic이', 'Google Gemini가').replace(' AI 기능에 동의하셨다면 체중과 운동 시간이 위 요약에 포함될 수 있어요.', ' AI에는 보내지 않아요.')])],
  terms: [d.terms[0], [['이용 연령', '만 18세 이상만 이용할 수 있어요.'], ...d.terms[1].filter(([h]) => h !== '미성년자')]],
});
const PLUS_AI = ['Plus의 AI 기능', 'Plus 이용자가 따로 동의하신 경우에만, 나이대, 성별, 키, 체중, 목표, 건강 상태 확인 여부, 최근 7일의 식사·운동·물 기록 요약을 질문과 함께 Google(미국)의 Gemini 유료 API에 보내 내 기록에 맞춘 답을 만들어요. 유료 API에 보낸 내용은 Google이 제품 개선에 쓰지 않으며, 부정 사용을 막기 위해 일정 기간 보관할 수 있어요. 이름과 일기는 보내지 않아요. 동의하지 않아도 Plus의 다른 기능은 쓸 수 있어요.'];
const withPlus = d => ({ ...d, privacy: [d.privacy[0], d.privacy[1].flatMap(([h, p]) => h.startsWith('AI 기능') ? [[h, p.replace('이름은 보내지 않아요. 무료', '이름은 보내지 않아요(아래 Plus 동의는 예외). 무료')], PLUS_AI] : [[h, p.replace(' AI에는 보내지 않아요.', ' 동의한 Plus 이용자의 체중과 운동 시간만 아래 요약에 포함될 수 있어요.').replace('아래 요약', 'Plus의 AI 요약')]])] });
export const page = (k, provider, plus = false) => { const base = provider === 'gemini' ? forFree(DOC) : DOC; const [t, s] = (plus && provider === 'gemini' ? withPlus(base) : base)[k]; return `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${t} | 헬스키퍼</title><link rel="stylesheet" href="/font/font.css?v=f0b4b50a"><style>body{word-break:keep-all;font:400 17px/1.7 Pretendard,system-ui,sans-serif;margin:0;padding:0 0 88px;background:#fff;color:#3A3D42}h1,h2,p{margin:0;padding-inline:max(24px,calc(50% - 296px))}h1{padding-block:72px 30px;background:#FF7A3D;color:#17181A;font-size:34px;font-weight:800;line-height:1.25;letter-spacing:-.8px;border-radius:0 0 32px 32px}h2{padding-block:36px 6px;color:#17181A;font-size:20px;font-weight:800;line-height:1.4;letter-spacing:-.3px}p{overflow-wrap:anywhere}</style><h1>헬스키퍼 ${t}</h1>${s.map(([h, p]) => `<h2>${h}</h2><p>${esc(p)}</p>`).join('')}</html>`; };
