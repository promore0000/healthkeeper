"""앱 아이콘과 스토어 이미지에 쓰는 그림을 만든다: python3 scripts/brand.py"""
import asyncio, re
from playwright.async_api import async_playwright
src = open('src/ui/Keepy.tsx', encoding='utf8').read(); H = re.search(r"HANDLE = '([^']+)'", src)[1]; B = re.search(r"BODY = '([^']+)'", src)[1]
def bell(iron, fill, level=.5): return f'<defs><clipPath id="c"><path d="{B}"/></clipPath></defs><path d="{H}" fill="{iron}" fill-rule="evenodd"/><path d="{B}" fill="{iron}"/>' + (f'<rect x="0" y="{120-80*level}" width="120" height="130" fill="{fill}" clip-path="url(#c)"/>' if fill else '')
def svg(w, h, scale, bg, inner, dy=0): s = min(w, h) * scale / 124; return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}"><rect width="100%" height="100%" fill="{bg}"/><g transform="translate({w/2-60*s},{h/2-62*s+dy}) scale({s})">{inner}</g></svg>'
I, F, W = '#1B1C1F', '#FF5A1F', '#FFFFFF'
OUT = {'icon': (1024, 1024, svg(1024, 1024, .72, F, bell(I, W, .46))), 'android-icon-foreground': (1024, 1024, svg(1024, 1024, .46, 'none', bell(I, W, .46))), 'android-icon-monochrome': (1024, 1024, svg(1024, 1024, .46, 'none', bell('#000', None))),
  'notification': (96, 96, svg(96, 96, .86, 'none', bell('#fff', None))), 'splash-icon': (512, 512, svg(512, 512, .94, 'none', bell(I, W, .46))), 'favicon': (48, 48, svg(48, 48, .82, F, bell(I, W, .46)))}
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); u = await b.new_page()
        for n, (w, h, s) in OUT.items():
            await u.set_viewport_size({'width': w, 'height': h}); await u.set_content(f'<body style="margin:0">{s}</body>'); await u.screenshot(path=f'assets/{n}.png', omit_background=True)
asyncio.run(main())
