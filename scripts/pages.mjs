// 정적 사이트를 올릴 때 Render가 부른다. 서버가 자는 동안에도 약관과 개인정보, 고객 지원 페이지가 열리게 파일로 만든다
import { mkdirSync, writeFileSync } from 'node:fs';
import { page } from '../server/src/pages.js';
if (!process.env.SUPPORT_EMAIL || !process.env.OWNER_NAME) { console.error('SUPPORT_EMAIL과 OWNER_NAME을 넣어 주세요'); process.exit(1); }
for (const p of ['privacy', 'terms', 'support']) { mkdirSync(`server/public/${p}`, { recursive: true }); writeFileSync(`server/public/${p}/index.html`, page(p, 'gemini', process.env.PLUS_AI === '1')); }
