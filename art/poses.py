"""하루 자세 모음.
실행: nice -n 10 /home/claude/art/v/bin/python poses.py <폴더> <크기> <샘플> <확장자> [이름…]
예:   … poses.py ../assets/art 640 80 webp hi team"""
import math
import os
import sys
import time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy  # noqa: E402
from mathutils import Euler, Vector  # noqa: E402
import studio as S  # noqa: E402
from kipi import Kipi  # noqa: E402

RAD = math.radians


# ---------- 소품 ----------
def grp(k, loc, rot, objs, scale=1):
    """소품 여러 개를 묶어 몸 기준 자리에 놓는다"""
    e = bpy.data.objects.new('grp', None)
    bpy.context.collection.objects.link(e)
    for o in objs:
        o.parent = e
    e.location, e.scale = loc, (scale,) * 3
    e.rotation_euler = Euler([RAD(a) for a in rot])
    if k:
        e.parent = k.root
    return e


def disc(r, t, m, b=.05, x=0.0):
    """X축을 보는 두툼한 원판"""
    return S.lathe([(0, -t / 2), (r - b, -t / 2), (r - b * .3, -t / 2 + b * .3), (r, -t / 2 + b), (r, t / 2 - b), (r - b * .3, t / 2 - b * .3),
                    (r - b, t / 2), (0, t / 2)], m, (x, 0, 0), (0, 90, 0))


def dumbbell(color, L=.62, r=.3):
    m, bar = S.mat('db' + color, color, .4, coat=.2), S.mat('steel', '#C9CED6', .3, metal=.6)
    o = [S.tube([(-L / 2 - .1, 0, 0), (L / 2 + .1, 0, 0)], .07, bar)]
    for s in (-1, 1):
        o += [disc(r, .2, m, .07, s * L * .62), disc(r * .74, .16, m, .06, s * (L * .62 + .17))]
    return o


def barbell(color, L=2.5):
    m, bar = S.mat('plate', color, .4, coat=.2), S.mat('steel', '#C9CED6', .3, metal=.6)
    m2 = S.mat('plate2', '#F4F4F2', .4)
    o = [S.tube([(-L / 2 - .32, 0, 0), (L / 2 + .32, 0, 0)], .06, bar)]
    for s in (-1, 1):
        o += [disc(.5, .2, m, .07, s * L / 2), disc(.36, .15, m2, .06, s * (L / 2 + .18)), disc(.14, .22, m, .04, s * L / 2)]
    return o


def smooth(pr, n=60):
    """회전체 외곽선을 매끈하게"""
    q = S.spline([(a, 0, b) for a, b in pr], n)
    return [(max(0, x) if 0 < i < n - 1 else 0, z) for i, (x, _, z) in enumerate(q)]


def bowl(color, r=.5, rice=False, band=None, inner=None):
    m = S.mat('bowl' + color, color, .32, coat=.3)
    pr = [(0, -.3), (r * .42, -.3), (r * .46, -.27), (r * .46, -.23), (r * .72, -.16), (r * .92, .0), (r, .2), (r * .985, .225), (r * .95, .22),
          (r * .87, .03), (r * .66, -.1), (r * .3, -.17), (0, -.18)]
    o = [S.lathe(smooth(pr), m)]
    if inner:  # 빈 그릇: 안쪽을 다른 색으로 깊게 보여 준다
        o = [S.lathe(smooth(pr[:8] + [(r * .95, .2), (r * .8, .0), (0, -.26)]), m), S.lathe(smooth([(r * .95, .222), (r * .9, .1), (r * .74, -.08), (r * .42, -.2), (0, -.22)]), S.mat('inner', inner, .45))]
    if band:
        o.append(S.lathe([(r * .945, .045), (r * .975, .05), (r * 1.0, .13), (r * .97, .135)], S.mat('band' + band, band, .35)))
    if rice:
        w = S.mat('rice', '#FFFDF6', .55, sss=.2, sss_tint=(1, .9, .8))
        rng = np.random.default_rng(4)
        o.append(S.ball((r * .9, r * .9, .3), w, (0, 0, .16)))
        for i in range(90):
            a, q = rng.uniform(0, 6.28), math.sqrt(rng.uniform(0, 1)) * .96
            z = .16 + .3 * math.sqrt(max(0, 1 - q * q))
            o.append(S.ball((.045, .045, .075), w, (r * .9 * q * math.cos(a), r * .9 * q * math.sin(a), z), tuple(rng.uniform(0, 180, 3))))
    return o


def strap(k, z, h, m, off=.03, tilt=0.0, t=.03):
    """몸을 감싸는 납작한 띠(머리띠, 줄자)"""
    rows = [k.ring(z - h / 2, off * .2, 96, tilt), k.ring(z - h / 2 + .02, off + t * .5, 96, tilt), k.ring(z, off + t * .75, 96, tilt),
            k.ring(z + h / 2 - .02, off + t * .5, 96, tilt), k.ring(z + h / 2, off * .2, 96, tilt)]
    n = 96
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(len(rows) - 1) for j in range(n)]
    return k.add(S.mesh('strap', np.vstack(rows), f, m))


def drop(k, x, z, s=1.0, y=None, rot=0):
    """땀방울"""
    m = S.mat('drop', '#7CC8FF', .12, coat=.6)
    pr = [(0, .2)] + [(.1 * math.sin(t) * (1 - .35 * (math.cos(t) + 1) / 2), .1 * math.cos(t) * (1 + .5 * (math.cos(t) > 0))) for t in np.linspace(.35, math.pi, 14)]
    pr[-1] = (0, pr[-1][1])
    if y is None:
        p = k.hit(x, z, .05)[0]
    else:
        p = (x, y, z)
    return grp(k, tuple(p), (0, rot, 0), [S.lathe(pr, m)], s)


def dash(k, pts, r=.04, color='#FFFFFF'):
    return k.add(S.tube(pts, r, S.mat('dash' + color, color, .5, emit=.15)))


def stand(k, a=.42, out=.25, w=False, z=-1.1):
    for s, x in (('L', -1), ('R', 1)):
        k.leg(s, (x * a, -.03, z), toe=(x * out, -1, 0), w=w)


# ---------- 자세 ----------
def hi():
    k = Kipi(rot=(0, -5, 0))
    k.arm('R', (1.25, -.15, .35), (1.42, -.22, .92), hand=.3)
    k.arm('L', (-1.2, -.1, -.12), (-1.13, -.3, -.5))
    stand(k, w=True)
    k.face('open', 'open', size=1.12)
    k.build()


def cheer():
    k = Kipi()
    k.arm('L', (-1.2, -.15, .45), (-1.32, -.2, 1.12), hand=.28)
    k.arm('R', (1.2, -.15, .45), (1.32, -.2, 1.12), hand=.28)
    k.leg('L', (-.72, -.12, -.98), toe=(-.75, -1, -.55), up=(-.45, -.3, 1))
    k.leg('R', (.62, -.2, -1.02), toe=(.6, -1, -.4), up=(.35, -.2, 1))
    k.face('happy', 'open', size=1.18, mw=1.25, z=.17)
    k.build()


def think():
    k = Kipi(rot=(0, 9, 10))
    k.arm('R', (1.0, -.86, -.42), (.5, -1.15, -.25), hand=.27, root=(.84, -.36, -.02))
    k.arm('L', (-1.42, -.05, -.2), (-1.02, -.35, -.55), hand=.24)
    stand(k, w=True)
    k.face('open', 'smirk', cx=.08, z=.27, size=1.12, brow=[(-6, .03), (-16, .12)], look=(.01, .02), mz=-.2)
    k.build()


def coach():
    k = Kipi(rot=(0, -3, 0))
    red = S.mat('visor', '#F0473E', .45, coat=.15)
    strap(k, .6, .24, S.mat('vband', '#FFFFFF', .5), .03)
    # 챙: 이마 앞에 붙은 반달판(손잡이는 그대로 보인다)
    f = k.ring(.52, .03, 41, a0=-62, a1=62)
    n = len(f)
    t = np.sin(np.linspace(0, np.pi, n))[:, None]
    out = f + np.array([0, -.66, -.13]) * t ** .75 + np.array([1, 0, 0]) * (f[:, :1] * .18)
    out[:, 2] -= .1 * (1 - t[:, 0])
    rows = [f + [0, 0, .03], (f + out) / 2 + [0, 0, .065], out + [0, 0, .02], out + [0, 0, -.03], (f + out) / 2 + [0, 0, .0], f + [0, 0, -.03]]
    fc = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(5) for j in range(n - 1)]
    k.add(S.mesh('brim', np.vstack(rows), fc, red))
    # 호루라기
    cord = S.mat('cord', '#2B4BD8', .5)
    c = [(-.95, .15), (-.8, -.14), (-.42, -.37), (0, -.45), (.42, -.37), (.8, -.14), (.95, .15)]
    q = k.hits(S.spline([(a, 0, b) for a, b in c], 40)[:, [0, 2]], .03)[0]
    k.add(S.tube(q, .035, cord, smooth=False))
    p = k.hit(0, -.5, .1)[0]
    sil = S.mat('whistle', '#E9EDF3', .25, metal=.25, coat=.5)
    grp(k, tuple(p + np.array([0, -.03, -.05])), (0, 0, 0), [
        S.lathe([(0, -.1), (.13, -.1), (.155, -.075), (.155, .075), (.13, .1), (0, .1)], sil, (0, 0, 0), (90, 0, 0)),
        S.rbox((.26, .17, .11), .03, sil, (.2, 0, .09)), S.ball(.06, S.mat('hole', '#2A2C31', .5), (0, -.085, 0))], 1.15)
    k.arm('R', (1.25, -.3, .3), (1.5, -.45, .72), hand=.29)
    k.arm('L', (-1.42, -.05, -.2), (-1.02, -.35, -.5), hand=.23)
    stand(k, .46, .4, w=True)
    k.face('open', 'open', z=.1, size=1.08, brow=[(6, .02), (6, .02)], mz=-.15, mw=.9)
    k.build()


def headband(k, color, z=.55):
    strap(k, z, .2, S.mat('hb' + color, color, .6), .03)
    strap(k, z, .06, S.mat('hbw', '#FFFFFF', .6), .055, t=.02)


def run():
    k = Kipi(rot=(-6, 12, 38))
    headband(k, '#F0473E')
    # 몸 기준: 앞(-Y)이 화면 오른쪽 앞
    k.leg('R', (.98, -.5, -.92), knee=(.72, -.35, -.72), toe=(1, -.45, .35), up=(-.35, 0, 1), w=True)
    k.leg('L', (-1.02, -.1, -.8), knee=(-.5, -.1, -1.0), toe=(.25, -.25, -1), up=(-1, -.1, -.2), w=True)
    k.arm('R', (1.3, -.35, -.2), (1.18, -.92, .16), hand=.25)
    k.arm('L', (-1.32, .3, -.15), (-1.42, -.12, -.42), hand=.25)
    k.face('open', 'open', size=1.12, cx=-.1, brow=[(10, 0), (10, 0)])
    k.build()


def lift():
    k = Kipi()
    grp(k, (0, -.12, 2.02), (0, 0, 0), barbell('#F0473E', 2.5))
    k.arm('L', (-1.2, -.15, .75), (-.98, -.14, 1.98), hand=.25)
    k.arm('R', (1.2, -.15, .75), (.98, -.14, 1.98), hand=.25)
    k.leg('L', (-.66, -.06, -1.02), toe=(-.6, -1, 0))
    k.leg('R', (.66, -.06, -1.02), toe=(.6, -1, 0))
    k.face('squeeze', 'teeth', size=1.15, z=.15, brow=[(20, -.0), (20, -.0)])
    drop(k, -.72, .5, 1.1)
    k.build()


def walk():
    k = Kipi(rot=(0, 4, 32))
    k.leg('R', (.62, -.45, -1.08), toe=(1, -.6, .4), up=(-.4, 0, 1), w=True)
    k.leg('L', (-.6, -.1, -1.02), toe=(1, -.6, -.65), up=(.55, 0, 1), w=True)
    k.arm('R', (1.25, -.35, -.15), (1.22, -.85, -.12), hand=.25)
    k.arm('L', (-1.25, .1, -.2), (-1.4, .18, -.6), hand=.25)
    k.face('open', 'smile', size=1.12, cx=-.08, mw=1.2)
    k.build()


def sofa():
    k = Kipi(loc=(0, 0, 0), rot=(24, 6, 0))
    k.leg('L', k.w(-.62, -1.05, -.72), toe=k_dir(k, (-.35, -.5, 1)), up=k_dir(k, (0, 1, .5)))
    k.leg('R', k.w(.5, -1.15, -.78), toe=k_dir(k, (.35, -.5, 1)), up=k_dir(k, (0, 1, .5)))
    k.arm('L', (-1.3, .0, .3), (-1.42, .1, .82), (-.98, .16, 1.06), hand=.24)
    k.arm('R', (1.3, -.4, -.12), (1.5, -.62, -.42), hand=.24)
    k.face('closed', 'smile', size=1.15, z=.14, mw=1.1)
    k.build()
    bag = S.mat('bag', '#5AA9F0', .6, sss=.1, sheen=.3)

    def f(P):
        d = S.sd_ball(P, (0, .55, -.62), (1.75, 1.35, .72))
        d = S.smin(d, S.sd_ball(P, (0, 1.05, .1), (1.3, .75, .95)), .5)
        d = -S.smin(-d, P[..., 2] + 1.12, .15)
        # 몸이 눌러 만든 자리
        b = S.sd_ball(P, (0, -.05, .02), (1.1, 1.0, 1.0))
        return -S.smin(-d, b, .18)
    S.sdf_mesh(f, (-2, -1.2, -1.4), (2, 2.1, 1.3), bag, .045)


def k_dir(k, v):
    """바깥 방향 → 몸 기준 방향"""
    return tuple(k.Bi.to_3x3() @ Vector(v))


def lose():
    k = Kipi(rot=(0, -3, 0))
    tape = S.mat('tape', '#FFFFFF', .45)
    tick = S.mat('tick', '#2F6FE4', .5)
    z, h = -.42, .27
    strap(k, z, h, tape, .035, t=.03)
    r = k.ring(z, .066, 180)
    for i in range(0, 180, 5):
        a = r[i]
        if a[1] > .3:
            continue
        b = r[(i + 1) % 180]
        ang = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
        L = .17 if (i // 5) % 3 == 0 else .1
        k.add(S.rbox((.042, .02, L), .008, tick, tuple(a + np.array([0, 0, h / 2 - .015 - L / 2])), (0, 0, ang), seg=2))
    # 오른손으로 당긴 줄자 끝
    st = k.ring(z, .07, 9, a0=40, a1=60)[0]
    end = np.array([1.62, -.75, -.2])
    ln = S.spline([st, (st + end) / 2 + [.0, -.14, -.06], end, end + [.2, -.1, -.1], end + [.33, -.22, -.34]], 40)
    v = np.vstack([ln + [0, 0, h / 2 * .92], ln - [0, 0, h / 2 * .92]])
    o = S.mesh('tail', v, [(j, j + 1, 40 + j + 1, 40 + j) for j in range(39)], tape)
    so = o.modifiers.new('s', 'SOLIDIFY')
    so.thickness, so.offset = .035, 0
    k.add(o)
    for j in range(3, 38, 4):
        d = ln[j + 1] - ln[j]
        nn = np.array([d[1], -d[0], 0]) / (np.hypot(d[0], d[1]) + 1e-9)
        nn = nn if nn[1] < 0 else -nn
        L = .17 if (j // 4) % 3 == 0 else .1
        k.add(S.rbox((.042, .02, L), .008, tick, tuple(ln[j] + nn * .022 + [0, 0, h / 2 * .92 - .01 - L / 2]), (0, 0, math.degrees(math.atan2(d[1], d[0]))), seg=2))
    k.arm('R', (1.35, -.35, .1), (1.6, -.72, -.1), hand=.25)
    k.arm('L', (-1.25, -.12, .42), (-1.42, -.2, .92), hand=.29)
    stand(k, w=True)
    k.face('happy', 'open', size=1.15, z=.2, mw=1.1)
    k.build()


def gain():
    k = Kipi(rot=(0, -6, 0))
    grp(k, (1.6, -.2, 1.5), (0, 10, 0), dumbbell('#3D8BF2', .74, .4))
    k.arm('R', (1.45, -.15, .5), (1.6, -.2, 1.46), hand=.27, r=.2)
    k.arm('L', (-1.5, -.1, .02), (-1.42, -.25, .62), hand=.27, r=.2)
    k.leg('L', (-.55, -.03, -1.08), toe=(-.5, -1, 0), w=True)
    k.leg('R', (.55, -.03, -1.08), toe=(.5, -1, 0), w=True)
    k.face('open', 'teeth', size=1.12, brow=[(8, .01), (8, .01)])
    k.build()


def keep():
    k = Kipi(rot=(0, -9, 0))
    k.arm('L', (-1.3, -.12, .2), (-1.6, -.16, .34), hand=.26)
    k.arm('R', (1.3, -.12, .2), (1.6, -.16, .34), hand=.26)
    k.leg('L', (-.12, -.06, -1.3), knee=(-.16, -.02, -1.0), toe=(-.1, -1, 0), w=True)
    k.leg('R', (1.05, -.2, -.92), knee=(.75, -.1, -.78), toe=(.75, -1, -.25), up=(-.35, 0, 1))
    k.face('closed', 'smile', size=1.18, mw=1.0)
    k.build()


def hungry():
    k = Kipi(rot=(9, 0, 0))
    grp(k, (0, -1.6, -.52), (36, 0, 0), bowl('#FFFFFF', .52, band='#3D8BF2', inner='#7DB4F5'))
    k.arm('L', (-1.0, -.88, -.4), (-.66, -1.5, -.6), hand=.24, root=(-.84, -.36, -.02))
    k.arm('R', (1.0, -.88, -.4), (.66, -1.5, -.6), hand=.24, root=(.84, -.36, -.02))
    stand(k, w=True)
    k.face('open', 'smile', size=1.32, z=.3, gap=.34, brow=[(-12, .06), (-12, .06)], look=(0, .012), mz=-.21, mw=.95)
    k.build()


def eat():
    k = Kipi(rot=(0, -4, -6))
    grp(k, (-.42, -1.22, -.56), (12, 0, 0), bowl('#F0473E', .5, rice=True))
    k.arm('L', (-1.04, -.82, -.45), (-.86, -1.24, -.68), hand=.25, root=(-.84, -.36, -.02))
    ch = S.mat('chop', '#7A4328', .45)
    tip = np.array([.12, -1.13, .06])
    for d in (0, .1):
        k.add(S.tube([tip + [0, -.02, d * .35], (1.12, -1.42, .0 + d)], [.028, .042], ch, smooth=False))
    k.add(S.ball((.13, .1, .1), S.mat('rice', '#FFFDF6', .55), tuple(tip + [-.03, 0, .01])))
    k.arm('R', (1.06, -.88, -.42), (.86, -1.32, .02), hand=.25, root=(.84, -.36, -.02))
    stand(k, w=True)
    k.face('happy', 'open', size=1.18, z=.32, mw=1.05)
    k.build()


def full():
    k = Kipi(rot=(12, 0, 0), belly=.55)
    k.leg('L', k.w(-.72, -1.1, -.78), toe=k_dir(k, (-.4, -.45, 1)), up=k_dir(k, (0, 1, .45)))
    k.leg('R', k.w(.72, -1.1, -.78), toe=k_dir(k, (.4, -.45, 1)), up=k_dir(k, (0, 1, .45)))
    k.arm('L', (-.98, -.95, -.36), (-.5, -1.24, -.32), hand=.26, root=(-.84, -.36, -.02))
    k.arm('R', (.98, -.95, -.36), (.5, -1.24, -.32), hand=.26, root=(.84, -.36, -.02))
    k.face('happy', 'cat', size=1.18, z=.27, mw=1.15)
    k.build()


def over():
    k = Kipi(rot=(7, -5, 0), belly=1.25)
    k.arm('L', (-1.12, -1.02, -.5), (-.5, -1.42, -.42), hand=.29, root=(-.84, -.36, -.02))
    k.arm('R', (1.4, -.05, .5), (1.28, -.1, 1.06), (.92, -.22, .98), hand=.25)
    k.leg('L', (-.5, -.06, -1.12), toe=(-.45, -1, 0), w=True)
    k.leg('R', (.5, -.06, -1.12), toe=(.45, -1, 0), w=True)
    k.face('open', 'cat', size=1.15, z=.2, brow=[(-9, .05), (-9, .05)], mw=1.1)
    drop(k, .74, .56, 1.15)
    k.build()


def sleep():
    k = Kipi(rot=(4, -80, 0))
    k.leg('L', (-.6, -.25, -1.05), toe=(0, -1, -.2))
    k.leg('R', (.0, -.32, -1.1), toe=(.1, -1, -.2))
    k.arm('R', (.62, -1.0, -.3), (.12, -1.24, -.45), hand=.25, root=(.72, -.5, -.05))
    k.arm('L', (-.98, -.85, -.1), (-.62, -1.18, -.28), hand=.25, root=(-.84, -.36, -.02))
    k.face('closed', 'o', size=1.18, z=.1, mw=.75)
    # 수면 모자: 이마 앞쪽에 얹어 손잡이를 가리지 않는다
    cap, wh = S.mat('cap', '#4C5BD4', .65, sheen=.3), S.mat('capw', '#FFFFFF', .7)
    c = np.array([.12, -.42, .74])
    a = [c + [0, 0, -.12], c + [.02, -.08, .12], c + [.16, -.2, .34], c + [.42, -.32, .4], c + [.66, -.4, .24]]
    k.add(S.tube(a, [.47, .42, .3, .19, .1], cap, n=40, seg=36))
    k.add(S.ball(.15, wh, tuple(np.array(a[-1]) + [.08, -.02, -.1])))
    rr = [c + np.array([.47 * math.cos(t), .4 * math.sin(t), -.1 - .16 * math.sin(-t) * 1.0]) for t in np.linspace(0, 2 * np.pi, 24, endpoint=False)]
    k.add(S.tube(rr, .085, wh, closed=True, n=60))
    k.build()
    pil = S.mat('pillow', '#F4F1FF', .7, sheen=.2)

    def f(P):
        q = P - np.array([-1.0, -.15, -.88])
        d = np.linalg.norm(np.maximum(np.abs(q) - [.72, .5, .02], 0), axis=-1) - .02
        th = .34 * np.clip(1 - (np.abs(q[..., 0]) / .85) ** 2.5, 0, 1) * np.clip(1 - (np.abs(q[..., 1]) / .8) ** 4, 0, 1) + .06
        d = np.linalg.norm(np.maximum(np.abs(q) - np.stack([.62 + 0 * th, .6 + 0 * th, th * .7], -1), 0), axis=-1) - .13
        return d
    S.sdf_mesh(f, (-2.2, -1.1, -1.6), (.35, 1, -.4), pil, .035)
    # 푹신한 매트: 누운 몸을 받쳐 준다
    def g(P):
        q = np.abs(P - np.array([.22, 0, -1.3])) - [1.42, .85, .06]
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - .2
    S.sdf_mesh(g, (-1.6, -1.2, -1.7), (2.0, 1.2, -.9), S.mat('matt', '#7F8DF5', .7, sheen=.2), .04)
    z3 = S.mat('zz', '#8FA0FF', .5, emit=.12)
    for x, z, s in ((.72, 1.12, .26), (1.16, 1.45, .38)):
        S.tube([(x, -.5, z + s), (x + s, -.5, z + s)], s * .15, z3)
        S.tube([(x + s, -.5, z + s), (x, -.5, z)], s * .15, z3)
        S.tube([(x, -.5, z), (x + s, -.5, z)], s * .15, z3)


def alarm():
    k = Kipi(rot=(0, -6, 0))
    b = S.mat('bell', '#3D8BF2', .3, coat=.4)
    gold = S.mat('gold', '#FFFFFF', .35)
    pr = [(0, .32), (.1, .32), (.2, .27), (.26, .14), (.3, -.08), (.38, -.24), (.46, -.32), (.46, -.37), (.42, -.38), (.36, -.3), (.24, -.1), (.18, .1), (0, .2)]
    grp(k, (1.78, -.36, .3), (0, -16, 0), [S.lathe(smooth(pr), b), S.ball(.13, gold, (.03, 0, -.4)), S.tube([(0, 0, .3), (0, 0, .58)], [.075, .085], S.mat('iron', '#282B31', .5)),
                                          S.lathe([(.375, -.215), (.4, -.225), (.43, -.265), (.405, -.27)], gold)], 1.25)
    k.arm('R', (1.42, -.12, .55), (1.66, -.28, 1.0), hand=.26)
    k.arm('L', (-1.4, -.05, -.2), (-1.02, -.35, -.5), hand=.24)
    for r, a0, a1 in ((.74, -100, -62), (.92, -98, -64)):
        dash(k, [(1.86 + r * math.cos(RAD(a)), -.32, .3 + r * math.sin(RAD(a))) for a in np.linspace(a0, a1, 7)], .045, '#3D8BF2')
    stand(k, w=True)
    k.face('open', 'open', size=1.18, mw=1.2, z=.16)
    k.build()


def plan():
    k = Kipi(rot=(0, 3, 0))
    wood, pap = S.mat('board', '#3D8BF2', .45, coat=.2), S.mat('paper', '#FFFFFF', .6)
    ln, ok = S.mat('ln', '#C9CFDA', .6), S.mat('ok', '#22A565', .5)
    o = [S.rbox((1.0, .08, 1.25), .09, wood), S.rbox((.84, .04, 1.02), .04, pap, (0, -.055, -.05)),
         S.rbox((.42, .12, .17), .05, S.mat('clip', '#33363C', .4), (0, -.07, .56))]
    for i in range(3):
        z = .27 - i * .3
        o += [S.rbox((.36, .03, .085), .03, ln, (.16, -.085, z), seg=3)]
        o += [S.tube([(-.31, -.09, z + .0), (-.25, -.09, z - .065), (-.13, -.09, z + .08)], .032, ok, smooth=False)]
    grp(k, (-.92, -1.2, -.42), (-8, -8, -8), o, .92)
    k.arm('L', (-1.42, -.45, -.3), (-1.4, -1.18, -.5), hand=.25)
    pc = S.mat('pc', '#F0473E', .4)
    pen = [S.tube([(0, 0, -.02), (0, 0, .72)], .085, pc, smooth=False), S.ball((.09, .09, .08), S.mat('er', '#FFB3C0', .6), (0, 0, .78)),
           S.lathe([(0, -.3), (.03, -.24), (.085, -.02), (.085, .02), (0, .02)], S.mat('wd', '#F3D3A2', .6)), S.lathe([(0, -.31), (.034, -.235), (0, -.23)], k.line)]
    grp(k, (.98, -1.02, .12), (0, 38, 0), pen, 1.15)
    k.arm('R', (1.38, -.45, -.15), (1.12, -1.0, .2), hand=.25)
    stand(k, w=True)
    k.face('open', 'smile', size=1.12, z=.24, cx=.16, mw=1.1)
    k.build()


def camera():
    k = Kipi(rot=(0, 5, 0))
    bd, dk = S.mat('cbody', '#FFFFFF', .4, coat=.2), S.mat('cdark', '#2A2D33', .4)
    gl = S.mat('glass', '#1B2C66', .06, coat=1, coat_rough=.02)
    cyl = lambda r, a, b, m, e=.03: S.lathe([(0, a), (r - e, a), (r, a + e), (r, b - e), (r - e, b), (0, b)], m, (0, 0, -.02), (90, 0, 0))
    o = [S.rbox((1.15, .42, .74), .13, bd), S.rbox((1.17, .4, .24), .05, S.mat('cbelt', '#F0473E', .5), (0, 0, -.06)),
         S.rbox((.4, .3, .2), .07, bd, (0, 0, .42)), cyl(.31, .1, .42, dk), cyl(.26, .3, .46, S.mat('cring', '#DDE1E8', .3)), cyl(.2, .3, .475, gl),
         S.ball((.05, .02, .05), S.mat('glint', '#FFFFFF', .3, emit=.9), (-.075, -.49, .06)),
         S.lathe([(0, 0), (.09, 0), (.09, .07), (.07, .09), (0, .09)], S.mat('btn', '#F0473E', .4), (-.36, 0, .36)),
         S.rbox((.17, .04, .1), .02, S.mat('flash', '#FFF3C4', .3, emit=.4), (.4, -.21, .24))]
    grp(k, (.44, -1.3, .06), (0, -4, 4), o, .98)
    k.arm('L', (-.92, -.92, -.42), (-.16, -1.42, -.24), hand=.24, root=(-.84, -.36, -.02))
    k.arm('R', (1.08, -.9, -.32), (1.04, -1.4, .0), hand=.25, root=(.84, -.36, -.02))
    stand(k, w=True)
    k.face(('happy', 'open'), 'none', size=1.18, z=.36, gap=.36)
    k._arc([(-.42, .1), (-.34, .045), (-.24, .03), (-.15, .06)], .027, k.line)
    k.build()


def peek():
    k = Kipi(rot=(0, 0, 0))
    k.arm('L', (-.96, -.9, .0), (-.7, -1.2, -.2), hand=.27, root=(-.84, -.36, -.02))
    k.arm('R', (.96, -.9, .0), (.7, -1.2, -.2), hand=.27, root=(.84, -.36, -.02))
    k.face('open', 'smile', size=1.25, z=.26, mz=-.2, mw=1.0)
    k.build()
    return dict(cut=(0, -1.1, -.36), fill=.94)


def empty():
    k = Kipi(rot=(0, 13, 0))
    k.arm('L', (-1.32, -.2, -.26), (-1.66, -.42, .16), hand=.29)
    k.arm('R', (1.32, -.2, -.26), (1.66, -.42, .16), hand=.29)
    stand(k, w=True)
    k.face('open', 'o', size=1.15, z=.18, brow=[(-14, .02), (4, .13)], mw=1.05)
    k.build()


def team():
    a = Kipi(S.SKY, (-1.6, .5, -.2), (0, -7, 8), .88, tag='b', cheek='#F58FC0')
    a.arm('L', (-1.25, -.15, .42), (-1.4, -.2, 1.05), hand=.28)
    a.arm('R', (1.2, -.4, -.1), (1.3, -.7, -.35), hand=.25)
    b = Kipi(S.CORAL, (1.6, .5, -.3), (0, 7, -8), .8, tag='c', cheek='#E03A4E')
    b.arm('R', (1.25, -.15, .42), (1.4, -.2, 1.05), hand=.28)
    b.arm('L', (-1.2, -.4, -.1), (-1.3, -.7, -.35), hand=.25)
    k = Kipi(loc=(0, 0, 0))
    k.arm('L', (-1.2, -.15, .5), (-1.3, -.2, 1.15), hand=.28)
    k.arm('R', (1.2, -.15, .5), (1.3, -.2, 1.15), hand=.28)
    g = -1.38
    for q, (cx, s) in ((a, (-1.6, .88)), (b, (1.6, .8)), (k, (0, 1))):
        for sd, x in (('L', -1), ('R', 1)):
            q.leg(sd, (cx + x * .42 * s, q.B.translation.y - .03, g + .27 * s), toe=(x * .3, -1, 0), w=True)
    a.face('open', 'open', size=1.15)
    b.face('happy', 'open', size=1.18)
    k.face('open', 'open', size=1.15, mw=1.15)
    for q in (a, b, k):
        q.build()


ALL = ['hi', 'team', 'cheer', 'think', 'coach', 'run', 'lift', 'walk', 'sofa', 'lose', 'gain', 'keep', 'hungry', 'eat', 'full', 'over',
       'sleep', 'alarm', 'plan', 'camera', 'peek', 'empty']

if __name__ == '__main__':
    out, size, spp, ext, *names = sys.argv[1:]
    size = int(size)
    for n in names or ALL:
        t = time.time()
        S.reset()
        S.lights()
        S.camera()
        kw = globals()[n]() or {}
        bpy.context.view_layer.update()
        S.render(f'{out}/{n}.{ext}', size * 3 // 2 if n == 'team' else size, size, int(spp), **kw)
        print('DONE', n, round(time.time() - t, 1), flush=True)
