// 정적 사이트를 올릴 때 Render가 부른다. 서버가 자는 동안에도 약관과 개인정보, 고객 지원 페이지가 열리게 파일로 만든다
import { mkdirSync, writeFileSync } from 'node:fs';
import { page } from '../server/src/pages.js';
if (!process.env.SUPPORT_EMAIL || !process.env.OWNER_NAME) { console.error('SUPPORT_EMAIL과 OWNER_NAME을 넣어 주세요'); process.exit(1); }
// AdMob이 앱의 주인을 확인하는 파일. 번호는 공개해도 되는 값이다
if (/^pub-\d{16}$/.test(process.env.ADMOB_PUBLISHER ?? '')) writeFileSync('server/public/app-ads.txt', `google.com, ${process.env.ADMOB_PUBLISHER}, DIRECT, f08c47fec0942fa0\n`);
for (const p of ['privacy', 'terms', 'support']) { mkdirSync(`server/public/${p}`, { recursive: true }); writeFileSync(`server/public/${p}/index.html`, page(p, 'gemini', process.env.PLUS_AI === '1')); }
