// 서버가 제공하는 웹 버전을 server/public에 만든다: npm run web:build
import { execSync } from 'node:child_process'; import { copyFileSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
const free = process.env.EXPO_PUBLIC_FREE_LIMIT ?? '10';
execSync('npx expo export -p web --output-dir dist-web --clear', { stdio: 'inherit', env: { ...process.env, EXPO_PUBLIC_WEB: '1', EXPO_PUBLIC_AI: process.env.EXPO_PUBLIC_AI ?? 'gemini', EXPO_PUBLIC_DEMO: '', EXPO_PUBLIC_API_URL: '', EXPO_PUBLIC_FREE_LIMIT: free } });
const out = 'server/public'; rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });
const dir = 'dist-web/_expo/static/js/web/'; const js = readdirSync(dir).filter(f => f.endsWith('.js')); js.forEach(f => copyFileSync(dir + f, `${out}/${f}`));
copyFileSync('assets/icon.png', `${out}/icon.png`);
writeFileSync(`${out}/manifest.webmanifest`, JSON.stringify({ name: '헬스키퍼', short_name: '헬스키퍼', start_url: '/', display: 'standalone', background_color: '#17453A', theme_color: '#17453A', lang: 'ko', icons: [{ src: '/icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any maskable' }] }));
writeFileSync(`${out}/index.html`, `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>헬스키퍼</title><meta name="description" content="먹은 만큼 차오르는 식단·운동 기록과 AI 코치"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#17453A"><link rel="manifest" href="/manifest.webmanifest"><link rel="icon" href="/icon.png"><link rel="apple-touch-icon" href="/icon.png"><style>html,body{height:100%;margin:0;background:#F3F6F1}body{overflow:hidden;font-family:system-ui,sans-serif}#root{display:flex;height:100vh;height:100dvh;max-width:620px;margin:0 auto}</style></head><body><div id="root"></div>${js.map(f => `<script src="/${f}" defer></script>`).join('')}</body></html>`);
console.log(out, readdirSync(out));
