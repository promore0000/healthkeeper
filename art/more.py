"""새 상징 물건(o_coin, o_barcode …)과 키피 자세(race, win, shop, hug, rest).
실행: nice -n 10 /home/claude/art/v/bin/python art/more.py [이름 …] [--draft] [--out 폴더]
"""
import math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import studio as S
import objects as O
import poses as P
from objects import V, G, slab, puff, ring, lathe, pose, star_pts, paint, ramp, rrect
from poses import grp, stand, drop, k_dir, strap, headband
from kipi import Kipi

ART = O.ART
OBJ, POSE = {}, {}


def obj(f):
    OBJ[f.__name__] = f
    return f


def act(f):
    POSE[f.__name__] = f
    return f


def gold(name='gold', c='#FFC933'):
    return S.mat(name, c, .22, coat=.6, coat_rough=.12, metal=.08, sss=.08)


def disk(r, t, m, b=.06, loc=(0, 0, 0)):
    """앞(-Y)을 보는 두툼한 원판. 뒷면이 y=0"""
    p = [(0, 0), (r - b, 0)] + [(r - b + b * math.sin(a), b - b * math.cos(a)) for a in np.linspace(.2, math.pi / 2, 6)]
    p += [(r - b + b * math.cos(a), t - b + b * math.sin(a)) for a in np.linspace(0, math.pi / 2, 6)] + [(0, t)]
    return S.lathe(p, m, loc, (90, 0, 0), 96)


def vring(r, t, m, loc=(0, 0, 0), n=96):
    return S.place(ring(r, t, m, n=n), loc, (90, 0, 0))


def kipi_mark(y, s=1.0, body=None, ink=None, x=0, z=0, iron=None):
    """평평한 면에 올린 도드라진 키피 얼굴"""
    b, i = body or gold('relief', '#FFD75A'), ink or V('#6B3A06', .35)
    q = lambda a, c: (x + a * s, y, z + c * s)
    S.ball((.6 * s, .13 * s, .53 * s), b, q(0, -.17))
    S.tube([q(*p) for p in ((-.3, .24), (-.36, .5), (-.25, .7), (0, .76), (.25, .7), (.36, .5), (.3, .24))], .1 * s, iron or b, n=50)
    for a in (-1, 1):
        S.ball((.066 * s, .05 * s, .095 * s), i, (x + a * .2 * s, y - .115 * s, z - .1 * s))
    S.tube([(x + a * s, y - .125 * s, z + c * s) for a, c in ((-.1, -.27), (-.05, -.325), (0, -.34), (.05, -.325), (.1, -.27))], .026 * s, i, n=20)


# ---------- 물건 ----------
@obj
def coin():
    g = gold()
    disk(1.12, .34, g, .1, (0, .17, 0))
    disk(.9, .05, gold('field', '#F6A812'), .02, (0, -.15, 0))
    vring(1.0, .095, g, (0, -.17, 0))
    kipi_mark(-.2, 1.06, iron=gold('dark', '#B5650A'))
    pose(2, -4, 2)


@obj
def barcode():
    y, w, k = V('#FFC93C', .4), V('#FFFFFF', .5), V('#23262E', .5)
    S.rbox((1.72, .92, 2.05), .13, y)
    S.rbox((1.75, .95, .3), .1, V('#F0473E', .4), (0, 0, .78))
    slab(1.36, 1.12, .06, .1, w, .025, (0, -.475, -.2))
    x = -.55
    for i, b in enumerate((.1, .05, .15, .05, .1, .16, .05, .11)):
        S.rbox((b, .04, .72 if i in (0, 7) else .62), .01, k, (x + b / 2, -.51, -.16 + (0 if i in (0, 7) else .05)), seg=2)
        x += b + .047
    S.tube([(-.86, -.6, -.1), (.86, -.6, -.1)], .045, S.mat('laser', '#FF3B30', .3, emit=.7))
    pose(6, -5, 4)


def drape(fn, x0, x1, z0, z1, m, off, r=.08, th=.03):
    """겉면 y=fn(x,z)를 따라가는 둥근 네모 딱지"""
    n = 26
    xs, zs = np.linspace(x0, x1, n), np.linspace(z0, z1, n)
    v = []
    cx, cz, hw, hh = (x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2, (z1 - z0) / 2
    r = min(r, hw, hh)
    for z in zs:
        for x in xs:
            a, b = x - cx, z - cz                 # 모서리를 둥글게 당긴다
            qx, qz = abs(a) - (hw - r), abs(b) - (hh - r)
            if qx > 0 and qz > 0:
                k = r * max(qx, qz) / r / math.hypot(qx, qz)
                a, b = math.copysign(hw - r + qx * k, a), math.copysign(hh - r + qz * k, b)
            v.append((cx + a, fn(cx + a, cz + b) - off, cz + b))
    f = [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(n - 1) for j in range(n - 1)]
    o = S.mesh('drape', v, f, m)
    k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness, k.offset = th, 0
    return o


@obj
def label():
    W, H, r0, T, R = 1.62, 2.0, .2, .36, .5
    c = V('#35B06A', .3, coat=.4)

    def y(x, z):
        qx, qz = abs(x) - (W / 2 - r0), abs(z) - (H / 2 - r0)
        d = math.hypot(max(qx, 0), max(qz, 0)) + min(max(qx, qz), 0) - r0
        return -T / R * math.sqrt(max(0, R * R - max(d + R, 0) ** 2))
    puff(rrect(W, H, r0), T, R, c, soft=2)
    for s in (-1, 1):                            # 위아래 눌러 붙인 자리
        S.rbox((W * .97, .13, .24), .05, c, (0, 0, s * (H / 2 + .02)))
        for i in range(9):
            S.rbox((.05, .16, .2), .02, V('#259457', .35), (-.62 + i * .155, 0, s * (H / 2 + .02)), seg=2)
    drape(y, -.6, .6, -.74, .74, V('#FFFFFF', .5), .03, .1)
    k, g = V('#23262E', .5), V('#AEB8C8', .5)
    drape(y, -.48, .48, .42, .62, k, .055, .05)
    for i, (a, b) in enumerate(((.5, .26), (.36, .3), (.54, .22))):
        z = .16 - i * .32
        drape(y, -.48, -.48 + a, z - .07, z + .07, g, .055, .05)
        drape(y, .48 - b, .48, z - .07, z + .07, V('#F0473E', .5) if i == 0 else k, .055, .05)
    pose(5, -7, 2)


def bow(m, z, s=1.0, y=0.0, k=None):
    """리본 매듭"""
    for a in (-1, 1):
        S.tube([(a * .04, y, z), (a * .34 * s, y - .06, z + .34 * s), (a * .74 * s, y - .04, z + .36 * s), (a * .72 * s, y, z + .06 * s), (a * .3 * s, y, z - .0)],
               [.09 * s, .15 * s, .17 * s, .15 * s, .09 * s], m, flat=(1.5, .62), n=50)
    S.ball((.17 * s, .16 * s, .16 * s), m, (0, y - .04, z + .08 * s))


@obj
def gift():
    b, y = V('#3E8DF0', .4), V('#FFC93C', .32, coat=.4)
    S.rbox((1.7, 1.7, 1.25), .12, b, (0, 0, -.35))
    S.rbox((1.9, 1.9, .42), .13, V('#5BA4FF', .4), (0, 0, .42))
    for sz, z in (((.36, 1.74, 1.22), -.34), ((1.74, .36, 1.22), -.34), ((.36, 1.94, .44), .43), ((1.94, .36, .44), .43)):
        S.rbox(sz, .05, y, (0, 0, z))
    g = O.pose(0, 0, 10)
    bow(y, .66, 1.12, -.02)
    for o in list(bpy.context.scene.objects):
        if o.parent is None and o.type == 'MESH':
            S.place(o, (0, 0, 0), (0, 0, 24))
    pose(face=4)


@obj
def medal():
    r, w = V('#F0473E', .45), V('#FFFFFF', .5)
    for a in (-1, 1):
        y = .1 if a < 0 else -.02
        S.prism([(a * .1 - .27, -.12), (a * .1 + .27, -.12), (a * .62 + .27, 1.25), (a * .62 - .27, 1.25)], .1, V('#3E8DF0' if a > 0 else '#2F74D0', .45), .03, (0, y, .12))
        S.prism([(a * .1 - .09, -.12), (a * .1 + .09, -.12), (a * .62 + .09, 1.25), (a * .62 - .09, 1.25)], .13, w, .02, (0, y, .12))
    g = gold()
    disk(.86, .28, g, .09, (0, .02, -.6))
    disk(.68, .05, gold('field', '#F6A812'), .02, (0, -.24, -.6))
    vring(.765, .075, g, (0, -.26, -.6))
    puff(star_pts(.55, .3), .12, .16, gold('relief', '#FFDF72'), (0, -.3, -.6), soft=4)
    vring(.16, .05, g, (0, -.06, .3), 40)
    pose(4, -6, 2)


def crown_shape(R=1.0, H=1.0, n=5, col='#FFC933', gems=('#F0473E', '#3E8DF0', '#35B06A'), loc=(0, 0, 0), rot=(0, 0, 0)):
    g = gold('crown' + col, col)
    N = 40 * n
    a = np.linspace(0, 2 * np.pi, N, endpoint=False)
    t = np.abs(((a / (2 * np.pi) * n + .5) % 1) * 2 - 1)     # 1=골, 0=꼭대기. 앞(-Y)에 꼭대기 하나
    a = a - np.pi / 2
    top = H * (1 - .56 * np.clip(t, .04, .94) ** .85)
    rad = lambda z: R * (1 + .16 * z / H)
    v = []
    K = 10
    for i in range(K):
        z = top * i / (K - 1)
        v += list(np.stack([rad(z) * np.cos(a), rad(z) * np.sin(a), z], -1))
    f = [(i * N + j, i * N + (j + 1) % N, (i + 1) * N + (j + 1) % N, (i + 1) * N + j) for i in range(K - 1) for j in range(N)]
    o = [S.mesh('crown', v, f, g)]
    k = o[0].modifiers.new('s', 'SOLIDIFY'); k.thickness, k.offset = .1 * R, 0
    o.append(S.tube(np.stack([rad(top) * np.cos(a), rad(top) * np.sin(a), top], -1)[::3], .058 * R, g, closed=True, smooth=False, seg=12))
    o += [ring(R * 1.0, .1 * R, g, (0, 0, 0)), ring(R * 1.045, .06 * R, g, (0, 0, .3 * H))]
    for i in range(n):
        b = 2 * math.pi * i / n - math.pi / 2
        o.append(S.ball(.13 * R, g, (rad(H) * math.cos(b), rad(H) * math.sin(b), H + .06)))
    for i in range(2 * n):
        b = math.pi * i / n - math.pi / 2
        o.append(S.place(S.ball((.1 * R, .06 * R, .1 * R), G(gems[i % len(gems)], .1)), (R * 1.07 * math.cos(b), R * 1.07 * math.sin(b), .15 * H), (0, 0, math.degrees(b) + 90)))
    e = grp(None, loc, rot, o)
    return e


@obj
def crown():
    crown_shape(1.0, 1.15)
    S.ball((.93, .93, .5), V('#D9343A', .7, sheen=.3), (0, 0, .28))
    bpy.context.view_layer.update()
    return dict(elev=20)


@obj
def flag():
    S.tube([(0, 0, -1.35), (0, 0, 1.2)], .085, V('#FFF7E8', .35), smooth=False)
    S.ball(.17, gold(), (0, 0, 1.32))
    n, k = 48, 25
    W = lambda u: .15 * math.sin(u * 5.6) * min(1, u * 3)
    v = []
    for u in np.linspace(0, 1, n):
        for t in np.linspace(-1, 1, k):          # 끝이 제비꼬리처럼 갈라진 깃발
            x = 1.95 * u * (1 - .2 * (1 - abs(t)) * u ** 2)
            v.append((x + .06, W(u), .56 - .6 * t + .09 * math.sin(u * 5.6 + .4) * u))
    o = S.mesh('cloth', v, [(i * k + j, (i + 1) * k + j, (i + 1) * k + j + 1, i * k + j + 1) for i in range(n - 1) for j in range(k - 1)], V('#3E8DF0', .5))
    q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness, q.offset = .09, 0
    S.bevel(o, .035, 3)
    c = [x for x in bpy.context.scene.objects]
    kipi_mark(0, .62, V('#FFC93C', .4), V('#23262E', .4), iron=V('#2B2E35', .45))
    grp(None, (.84, W(.43) - .06, .5), (0, 0, -20), [x for x in bpy.context.scene.objects if x not in c])
    lathe([(0, -1.62), (.7, -1.62), (.8, -1.54), (.7, -1.36), (.4, -1.24), (0, -1.2)], V('#4DBB62', .5))
    pose(3, 0, 6)


# ---------- 자세 ----------
@act
def race():
    k = Kipi(rot=(-15, 15, 40))
    headband(k, '#3D8BF2', .55)
    k.leg('R', (.78, -.62, -1.02), knee=(.72, -.62, -.7), toe=(1, -.55, .02), up=(0, 0, 1), w=True)
    k.leg('L', (-1.42, .1, -1.0), knee=(-.86, .0, -.9), toe=(.85, -.5, -.72), up=(.6, 0, 1), w=True)
    k.arm('R', (1.62, -.55, -.35), (1.5, -.85, -.98), hand=.24, w=True)
    k.arm('L', (-1.2, -.2, .25), (-1.55, .1, .72), hand=.25, w=True)
    k.face('open', 'open', size=1.14, cx=-.08, z=.17, brow=[(7, .03), (7, .03)], mw=1.0)
    k.build()


def cup(s=1.0):
    g = gold()
    o = [O.lathe([(0, -.28), (.16, -.26), (.42, -.12), (.66, .2), (.76, .65), (.79, 1.02), (.84, 1.08), (.8, 1.14), (.72, 1.08), (.66, .7), (.4, .1), (0, 0)], g, 90),
         O.lathe([(0, -.2), (.14, -.24), (.12, -.45), (.17, -.62), (.4, -.72), (.42, -.8), (0, -.8)], g, 50),
         S.bevel(S.lathe([(0, -1.2), (.62, -1.2), (.56, -.8), (0, -.8)], V('#4B57B8', .35)), .06, 5),
         O.puff(star_pts(.36, .19), .1, .1, V('#FFF6DC', .3), (0, -.71, .56), (-8, 0, 0), soft=3)]
    for a in (-1, 1):
        o.append(S.tube([(a * .8, 0, .9), (a * 1.02, 0, .95), (a * 1.2, 0, .68), (a * 1.02, 0, .3), (a * .56, 0, .1)], [.085, .095, .1, .095, .08], g))
    return o


@act
def win():
    k = Kipi(rot=(0, -5, 0))
    grp(k, (1.52, -.3, 1.62), (4, 8, 0), cup(), .68)
    k.arm('R', (1.42, -.2, .42), (1.52, -.34, 1.02), hand=.27, r=.19)
    k.arm('L', (-1.28, -.15, .4), (-1.42, -.22, .98), hand=.29)
    k.leg('L', (-.52, -.03, -1.08), toe=(-.5, -1, 0), w=True)
    k.leg('R', (.52, -.03, -1.08), toe=(.5, -1, 0), w=True)
    # 목에 건 메달
    c = [(-.92, .12), (-.76, -.16), (-.4, -.42), (0, -.52), (.4, -.42), (.76, -.16), (.92, .12)]
    q = k.hits(S.spline([(a, 0, b) for a, b in c], 40)[:, [0, 2]], .02)[0]
    k.add(S.tube(q, .05, S.mat('cord', '#3D8BF2', .5), smooth=False, flat=(1.5, .5)))
    p = k.hit(0, -.62, .02)[0]
    g = gold()
    grp(k, tuple(p), (18, 0, 0), [disk(.27, .13, g, .05), vring(.21, .035, g, (0, -.13, 0)), puff(star_pts(.15, .08), .04, .05, V('#FFF6DC', .3), (0, -.14, 0), soft=2, step=.015)])
    k.face('happy', 'open', size=1.18, mw=1.2, z=.2)
    k.build()


@act
def shop():
    k = Kipi(rot=(0, 4, -4))
    red, dk = S.mat('bk', '#F0473E', .42, coat=.2), S.mat('bk2', '#C93029', .45)
    o = []
    # 위가 넓은 바구니: 테두리와 세로 살
    def sq(w, d, z, r=.16, n=10):
        return [(x, y, z) for x, y in rrect(w, d, r, n)]
    a, b = sq(1.3, .84, .3), sq(1.02, .6, -.36)
    n = len(a)
    o.append(S.mesh('wall', a + b, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], red))
    m = o[0].modifiers.new('s', 'SOLIDIFY'); m.thickness, m.offset = .07, 0
    o.append(S.tube(a, .07, red, closed=True, smooth=False, seg=14))
    o.append(S.tube(sq(1.02, .6, -.36), .06, dk, closed=True, smooth=False, seg=14))
    for i in range(6):
        x = (i - 2.5) * .19
        o.append(S.tube([(x * 1.02, -.42, .14), (x * .88, -.36, -.2)], .036, S.mat('slot', '#8F1F1B', .6)))
    # 장본 것
    o += [S.ball((.24, .24, .23), S.mat('apple', '#8FD14A', .3, coat=.4), (-.38, -.12, .42)), S.tube([(-.38, -.12, .62), (-.35, -.12, .74)], .025, S.mat('stem', '#7A4A2A', .5)),
          S.rbox((.34, .32, .62), .06, S.mat('milk', '#FFFFFF', .4), (.02, .08, .5)), S.rbox((.35, .33, .2), .04, S.mat('milk2', '#3D8BF2', .4), (.02, .08, .52)),
          S.tube([(.26, .12, .1), (.42, .0, .62), (.52, -.05, .92)], [.12, .13, .09], S.mat('baguette', '#DB9444', .55), n=30),
          S.ball((.2, .2, .2), S.mat('tomato', '#FF8A2A', .3, coat=.4), (.3, -.2, .38))]
    o.append(S.tube([(-.62, 0, .3), (-.6, 0, .74), (-.36, 0, 1.0), (0, 0, 1.06), (.36, 0, 1.0), (.6, 0, .74), (.62, 0, .3)], .055, dk))
    grp(k, (1.12, -1.18, -.78), (6, -3, -6), o, .92)
    k.arm('R', (1.34, -.62, -.0), (1.14, -1.2, .16), hand=.25)
    k.arm('L', (-1.24, -.12, .4), (-1.4, -.2, .92), hand=.29)
    stand(k, w=True)
    k.face('open', 'open', size=1.14, z=.24, cx=-.16, mw=1.1)
    k.build()


@act
def hug():
    a = Kipi(S.SKY, (-.98, .22, 0), (0, 9, 30), .96, tag='b', cheek='#F58FC0')
    k = Kipi(loc=(.98, .0, 0), rot=(0, -9, -30))
    # 바깥 팔은 번쩍, 안쪽 팔은 서로의 배와 등을 감싼다(얼굴보다 낮게)
    a.arm('L', (-1.25, -.1, .42), (-1.42, .0, 1.0), hand=.29)
    k.arm('R', (1.25, -.1, .42), (1.42, .0, 1.0), hand=.29)
    k.arm('L', (-.2, -1.02, -.56), (-.86, -1.16, -.38), hand=.25, root=(-.5, -.72, -.36), w=True)
    for q, cx, y in ((a, -.95, .2), (k, .95, -.03)):
        for sd, x in (('L', -1), ('R', 1)):
            q.leg(sd, (cx + x * .42, y, -1.1), toe=(x * .3, -1, 0), w=True)
    a.face('open', 'open', size=1.18, mw=1.05, z=.28, cx=-.12)
    k.face('happy', 'open', size=1.2, mw=1.1, z=.28, cx=.1)
    a.build()
    k.build()
    t = np.linspace(0, 2 * math.pi, 90, endpoint=False)
    q = [(16 * math.sin(c) ** 3 / 16, (13 * math.cos(c) - 5 * math.cos(2 * c) - 2 * math.cos(3 * c) - math.cos(4 * c)) / 16.5) for c in t][::-1]
    puff(q, .4, .45, G('#F5414A', .26, sss=.15), (0, -.2, 1.62), (0, 0, 0), step=.035, scale=.42)


@act
def rest():
    k = Kipi(rot=(6, 3, 0))
    k.leg('L', k.w(-.6, -1.12, -.98), toe=k_dir(k, (-.3, -.75, .62)), up=k_dir(k, (0, .62, .8)))
    k.leg('R', k.w(.6, -1.12, -.98), toe=k_dir(k, (.3, -.75, .62)), up=k_dir(k, (0, .62, .8)))
    k.arm('L', (-1.2, -.5, -.42), (-.95, -.98, -.66), hand=.25)
    k.arm('R', (1.42, -.35, .3), (1.24, -.72, .86), (.8, -.86, .64), hand=.24)
    # 이마를 닦는 수건
    tw = S.mat('towel', '#FFFFFF', .8, sheen=.4)
    def f(Q):
        d = S.smin(S.sd_ball(Q, (.72, -.92, .56), (.34, .16, .26)), S.sd_ball(Q, (.95, -.98, .26), (.2, .13, .36)), .14)
        return d + .012 * np.sin(Q[..., 0] * 26) * np.sin(Q[..., 2] * 9)
    k.add(S.sdf_mesh(f, (.2, -1.3, -.3), (1.4, -.6, 1.0), tw, .025))
    k.face('closed', 'o', size=1.16, z=.12, mw=1.0, cx=-.12, brow=[(-8, .02), (-8, .02)])
    drop(k, -.7, .56, 1.15)
    k.build()
    # 등받이 있는 의자
    c, w = S.mat('chair', '#35A871', .45, coat=.15), S.mat('chairleg', '#E0A364', .5)
    S.rbox((2.5, 1.5, .28), .13, c, (0, .1, -1.0))
    S.rbox((2.75, .28, 1.3), .14, c, (0, .98, .2), (8, 0, 0))
    for x in (-.95, .95):
        S.tube([(x * .98, .7, -1.05), (x, 1.0, .1)], .1, w, smooth=False)
        for y in (-.45, .7):
            S.tube([(x * .95, y, -1.1), (x * 1.08, y, -1.92)], [.11, .085], w, smooth=False)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    out = ART
    if '--out' in sys.argv:
        out = sys.argv[sys.argv.index('--out') + 1]; a.remove(out)
    draft = '--draft' in sys.argv
    for n in a or [*OBJ, *POSE]:
        t = time.time(); S.reset(); S.lights()
        try:
            r = (OBJ.get(n) or POSE[n])() or {}
        except Exception:
            import traceback; traceback.print_exc(); continue
        bpy.context.view_layer.update()
        if n in OBJ:
            S.camera(r.get('elev', 24), O.AZ)
            px, spp, name = 300 if draft else 640 if n == 'coin' else 320, 24 if draft else 64, 'o_' + n
            S.render(f'{out}/{name}.webp', px, px, spp, .9)
        else:
            S.camera()
            px, spp, name = 300 if draft else 640, 20 if draft else 80, n
            S.render(f'{out}/{name}.webp', px, px, spp)
        print('@@', n, round(time.time() - t, 1), flush=True)


if __name__ == '__main__':
    main()
