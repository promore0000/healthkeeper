"""앱 아이콘, 시작 화면, 알림 그림을 키피 3D 원본으로 만든다: python3 scripts/brand.py
원본(art/brand/*.png)이 없으면 먼저 art/brand_src.py를 Blender 파이썬으로 실행한다."""
import json, math, os
from PIL import Image, ImageChops, ImageDraw
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FIRE = '#FF7A3D'
face = Image.open(f'{R}/art/brand/face.png').convert('RGBA'); hi = Image.open(f'{R}/art/brand/hi.png').convert('RGBA')
eyes = [(x * face.width, y * face.height) for x, y in json.load(open(f'{R}/art/brand/face.json'))]


def solid(im, color):
    return Image.merge('RGBA', [Image.new('L', im.size, c) for c in color] + [im.getchannel('A')])


def circle(im):
    """투명하지 않은 부분을 모두 품는 원의 중심과 반지름"""
    a = im.getchannel('A').resize((160, 160 * im.height // im.width)); k = im.width / 160
    p = [(x, y) for y in range(a.height) for x in range(a.width) if a.getpixel((x, y)) > 20]
    r, cx, cy = min((max((x - cx) ** 2 + (y - cy) ** 2 for x, y in p), cx, cy) for cx in range(60, 101) for cy in range(60, 101))
    return cx * k, cy * k, (r ** .5 + 1) * k


def put(im, size, scale, cx, cy, tx, ty, bg=None):
    """im의 (cx, cy)가 결과의 (tx, ty)에 오도록 scale배로 놓는다"""
    s = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    o = Image.new('RGBA', (size, size), bg or (0, 0, 0, 0)); t = Image.new('RGBA', (size, size)); t.paste(s, (round(tx - cx * scale), round(ty - cy * scale)))
    return Image.alpha_composite(o, t)


def bell(color, eye):
    """한 가지 색 케틀벨. 두 눈은 뚫고, 해골처럼 보이지 않게 작은 미소를 더한다"""
    b = solid(face, color); m = Image.new('L', b.size, 255); d = ImageDraw.Draw(m); w = face.width * .05 * eye
    for x, y in eyes:
        d.ellipse((x - w, y - w * 1.15, x + w, y + w * 1.15), fill=0)
    (ax, ay), (bx, by) = sorted(eyes); mx, my, q, t = (ax + bx) / 2, (ay + by) / 2 + w * .7, (bx - ax) * .17, w * .27
    for i in range(121):    # 둥근 붓으로 그은 미소
        a = math.radians(20 + i * 140 / 120 - 6); x, y = mx + q * math.cos(a), my + q * math.sin(a)
        d.ellipse((x - t, y - t, x + t, y + t), fill=0)
    b.putalpha(ImageChops.multiply(b.getchannel('A'), m)); return b


def save(im, name, opaque=False):
    (im.convert('RGB') if opaque else im).save(f'{R}/assets/{name}.png', optimize=True)


x0, y0, x1, y1 = face.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox(); w, h, mid = x1 - x0, y1 - y0, (x0 + x1) / 2
cx, cy, r = circle(face)
# 손잡이는 다 보이고 턱은 아래로 살짝 잘리게 크게 채운다
icon = lambda n: put(face, n, .9 * n / w, mid, y0, n / 2, n * .06, FIRE)
save(icon(1024), 'icon', True)
save(icon(384).resize((48, 48), Image.LANCZOS), 'favicon', True)
# 안드로이드는 기기마다 모양이 달라 가운데 62% 원 안에만 그린다
safe = 1024 * .62 / 2
save(put(face, 1024, safe / r, cx, cy, 512, 512), 'android-icon-foreground')
save(put(bell((0, 0, 0), 1.15), 1024, safe / r, cx, cy, 512, 512), 'android-icon-monochrome')
save(put(bell((255, 255, 255), 1.4), 384, 384 * .92 / h, mid, (y0 + y1) / 2, 192, 192).resize((96, 96), Image.LANCZOS), 'notification')
save(hi.resize((512, 512), Image.LANCZOS), 'splash-icon')
