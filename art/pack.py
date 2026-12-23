"""렌더한 png를 앱에 넣는 webp로 바꾼다(PIL이 있는 python3로 실행).
python3 art/pack.py <png 폴더> [이름 …]   k_ h_ e_ b_ d_는 640 그대로, 가구는 빈 테두리를 자르고 긴 쪽을 480(large 560)으로 맞춘다. 60KB 이하"""
import glob, io, os, sys
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/room')
LARGE = {'f_sofa', 'f_bed', 'f_shelf', 'f_fridge', 'f_lamp', 'f_rack', 'f_run', 'f_bike'}


def pack(p):
    n = os.path.basename(p)[:-4]
    a = Image.open(p).convert('RGBA')
    if n[:2] in ('w_', 'f_', 'm_', 's_'):
        a = a.crop(a.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())
        k = (560 if n in LARGE else 480) / max(a.size)
        a = a.resize((round(a.width * k), round(a.height * k)), Image.LANCZOS)
    for q in range(90, 50, -4):
        b = io.BytesIO(); a.save(b, 'WEBP', quality=q, method=6)
        if b.tell() <= 58 * 1024:
            break
    open(f'{OUT}/{n}.webp', 'wb').write(b.getvalue())
    print(n, a.size, f'{b.tell() // 1024}KB q{q}')


if __name__ == '__main__':
    d, *names = sys.argv[1:]
    for p in ([f'{d}/{n}.png' for n in names] or sorted(glob.glob(d + '/*.png'))):
        pack(p)
