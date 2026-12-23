"""마이룸 가구와 소품 25개(w_ 벽, f_ 바닥, m_ 깔개, s_ 소품). 정면에서 15도 위, 좌우로는 돌리지 않는다.
실행: nice -n 10 /home/claude/art/v/bin/python art/room.py <png 폴더> [이름 …] [--draft]    (자르고 webp로 바꾸기는 art/pack.py)
바닥에 놓는 것은 z=0이 바닥이다.
"""
import math, os, random, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import studio as S
import objects as O
from objects import V, G, slab, puff, ring, lathe, star_pts, rrect, leaf, paint, ramp, blur
from poses import grp, dumbbell, disc, smooth
from more import gold, vring, disk

R3, W1, W2 = '#F0604A', '#D79A5B', '#B9783F'
CREAM, NAVY, TEAL, BLUE, YEL, LILAC, PINK = '#FFF0D8', '#3F4C8F', '#3FAF93', '#4A8EF0', '#FFC93C', '#9A86EE', '#FF9DB4'
ROOM = {}


def item(elev=15):
    def d(f):
        ROOM[f.__name__] = (f, elev)
        return f
    return d


def wood(c=W1):
    return V(c, .5)


def leg(a, b, r=(.085, .06), m=None):
    return S.tube([a, b], list(r), m or wood(W2), smooth=False)


def boxy(half, r, k=None):
    """둥근 상자 거리"""
    def f(P, c=(0, 0, 0)):
        q = np.abs(P - np.array(c)) - (np.array(half) - r)
        return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    return f


def pillow(w, h, t, m, loc, rot):
    """불룩한 쿠션"""
    def f(P):
        a, b = np.abs(P[..., 0]) / (w / 2), np.abs(P[..., 2]) / (h / 2)
        th = t / 2 * (np.clip(1 - a ** 2.6, 0, 1) * np.clip(1 - b ** 2.6, 0, 1)) ** .5
        q = np.stack([np.abs(P[..., 0]) - w / 2 + .07, np.abs(P[..., 2]) - h / 2 + .07], -1)
        o = np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - .07
        return np.maximum(np.abs(P[..., 1]) - th - .02, o) * .7
    return S.place(S.sdf_mesh(f, (-w / 2 - .1, -t, -h / 2 - .1), (w / 2 + .1, t, h / 2 + .1), m, .022), loc, rot)


# ---------- 벽 ----------
@item(7)
def w_window():
    fr = V('#FFF0D8', .45)
    sky = S.mesh('sky', [(-1 + 2 * i / 20, .1, -1 + 2 * j / 20) for i in range(21) for j in range(21)],
                 [(i * 21 + j, (i + 1) * 21 + j, (i + 1) * 21 + j + 1, i * 21 + j + 1) for i in range(20) for j in range(20)], None)
    paint(sky, lambda c: ramp(np.clip(.5 + c[:, 2] / 2, 0, 1), (0, '#CDEFFF'), (.5, '#8FD2FB'), (1, '#58B4F4')), .5, 0)
    w = V('#FFFFFF', .6, emit=.25)
    for x, z, s in ((-.36, .3, 1), (.4, -.12, .85)):
        for dx, dz, r in ((-.2, 0, .15), (0, .08, .21), (.2, 0, .16)):
            S.ball((r * s, .06, r * s), w, (x + dx * s, .06, z + dz * s))
    S.ball((.21, .06, .21), V('#FFD24A', .4, emit=.3), (.38, .07, .52))
    S.prism([(-1, -1), (1, -1), (1, -.66), (.55, -.52), (0, -.7), (-.5, -.5), (-1, -.62)], .06, V('#7CCB6B', .5), .02, (0, .06, 0))
    for a, b in (((0, 0, 1.03), (2.24, .26, .17)), ((0, 0, -1.03), (2.24, .26, .17)), ((-1.03, 0, 0), (.17, .26, 2.2)), ((1.03, 0, 0), (.17, .26, 2.2)),
                 ((0, .0, 0), (.09, .16, 2.0)), ((0, .0, .1), (2.0, .16, .09))):
        S.rbox(b, .05, fr, a)
    S.rbox((2.5, .46, .16), .06, fr, (0, -.1, -1.17))
    # 커튼과 봉
    S.tube([(-1.5, -.3, 1.3), (1.5, -.3, 1.3)], .055, wood(W2), smooth=False)
    c = V('#FF8E7A', .7, sheen=.2)
    for s in (-1, 1):
        S.ball(.11, wood(W2), (s * 1.52, -.3, 1.3))
        n, m, v = 60, 24, []
        for i in range(m):
            t = i / (m - 1)
            tie = math.exp(-((t - .62) / .16) ** 2)
            inner = .74 + .2 * tie + .05 * t
            for j in range(n):
                u = j / (n - 1)
                x = 1.42 - (1.42 - inner) * u
                v.append((s * x, -.3 + .075 * math.sin(u * 3.5 * 2 * math.pi) * (1 - .45 * tie), 1.28 - 2.3 * t))
        o = S.mesh('curtain', v, [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)], c)
        q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness, q.offset = .05, 0
        S.tube([(s * 1.45, -.42, -.13), (s * 1.2, -.45, -.18), (s * .9, -.42, -.13)], .06, V(YEL, .45), flat=(1.3, .7))


@item(7)
def w_clock():
    disk(1.1, .3, V(R3, .38), .11)
    disk(.88, .06, V(CREAM, .5), .02, (0, -.27, 0))
    vring(.93, .06, V('#FF8A74', .35), (0, -.3, 0))
    k = V(NAVY, .4)
    for i in range(12):
        a, b = i * math.pi / 6, i % 3 == 0
        S.ball((.075 if b else .042, .03, .075 if b else .042), k, (.7 * math.sin(a), -.33, .7 * math.cos(a)))
    h = lambda d, L, r, c, y: S.tube([(0, y, 0), (L * math.sin(math.radians(d)), y, L * math.cos(math.radians(d)))], [r, r * .8], c, smooth=False)
    h(-58, .4, .06, k, -.37); h(58, .56, .048, k, -.41)
    S.ball((.1, .07, .1), V(YEL, .35), (0, -.42, 0))


@item(7)
def w_frame():
    slab(1.72, 2.12, .2, .12, wood('#C98A4B'), .06)
    slab(1.4, 1.8, .08, .05, V('#FFF3DF', .6), .02, (0, -.1, 0))
    slab(1.1, 1.48, .05, .05, V('#BFE6DA', .6), .015, (0, -.14, 0))
    a = S.spline([(0, .3), (.2, .4), (.42, .28), (.46, -.04), (.3, -.38), (.1, -.46), (0, -.42), (-.1, -.46), (-.3, -.38), (-.46, -.04), (-.42, .28), (-.2, .4)][::-1], 80, True)
    puff(a, .1, .16, G('#EF4A3F', .25), (0, -.18, -.08), soft=3)
    S.tube([(0, -.22, .24), (.02, -.24, .4), (.09, -.24, .52)], .036, wood('#7A4A2A'))
    puff([(.06, .02), (.2, -.03), (.36, .06), (.42, .2), (.26, .22), (.12, .14)], .04, .05, V('#4FB05A', .4), (.04, -.24, .3), soft=2, step=.015)


@item(15)
def w_shelf():
    S.rbox((3.0, .72, .17), .06, wood(W1), (0, -.1, 0))
    for x in (-1.0, 1.0):
        S.rbox((.13, .1, .5), .04, wood(W2), (x, .2, -.3))
        S.tube([(x, .15, -.46), (x, -.08, -.36), (x, -.3, -.12)], .055, wood(W2), flat=(1, 1))


@item(6)
def w_garland():
    y = lambda x: .62 * (x / 1.7) ** 2
    pts = [(x, 0, y(x)) for x in np.linspace(-1.75, 1.75, 40)]
    S.tube(pts, .032, V(CREAM, .5), smooth=False)
    cs = [R3, YEL, TEAL, BLUE, PINK, LILAC, '#FF9A4D']
    for i, c in enumerate(cs):
        x = (i - 3) * .49
        a = math.degrees(math.atan(2 * .62 * x / 1.7 ** 2))
        S.prism([(-.225, .0), (0, -.66), (.225, .0)], .07, V(c, .5), .03, (x, -.02 - .01 * (i % 2), y(x) - .0), (0, -a, 0))
        S.rbox((.44, .1, .09), .035, V(CREAM, .5), (x, -.03, y(x)), (0, -a, 0))
    for s in (-1, 1):
        S.ball(.09, V(YEL, .4), (s * 1.75, 0, y(1.75)))
        for d in (-.05, .06):
            S.tube([(s * 1.75, 0, y(1.75)), (s * (1.77 + d), 0, y(1.75) - .3)], .024, V(CREAM, .5), smooth=False)


@item(6)
def w_neon():
    b = [(.18, 1.02), (-.62, -.12), (-.1, -.12), (-.24, -1.02), (.62, .2), (.08, .2)]
    c = np.array(b)
    # 번개보다 조금 큰 남색 판
    slab(2.0, 2.4, .16, .5, V('#3B4585', .4), .06, (0, .12, 0))
    slab(1.8, 2.2, .06, .42, V('#2D3468', .5), .02, (0, .03, 0))
    pts = []
    for i in range(len(b)):                       # 모서리만 둥글게
        p, q, r = c[i - 1], c[i], c[(i + 1) % len(b)]
        u, w = (p - q) / np.linalg.norm(p - q), (r - q) / np.linalg.norm(r - q)
        for t in np.linspace(0, 1, 7):
            pts.append((1 - t) ** 2 * (q + u * .11) + 2 * t * (1 - t) * q + t * t * (q + w * .11))
    P = [(x * .86, -.1, z * .86) for x, z in pts]
    S.tube(P, .085, S.mat('neon', '#FFD23A', .3, emit=1.0), closed=True, smooth=False, seg=16)
    S.tube([(x, y - .055, z) for x, y, z in P], .035, S.mat('neon2', '#FFF6C8', .3, emit=1.0), closed=True, smooth=False, seg=10)
    for x, z in ((-.7, .92), (.7, .92), (-.7, -.92), (.7, -.92)):
        S.ball((.05, .04, .05), V('#AEB8D8', .3), (x, -.02, z))


@item(7)
def w_medal():
    S.rbox((2.5, .22, .34), .1, wood(W1), (0, 0, .82))
    g = {'g': gold(), 's': S.mat('silver', '#DCE4EE', .24, coat=.6, metal=.1), 'b': S.mat('bronze', '#E08A4E', .26, coat=.6, metal=.08)}
    f = {'g': '#F6A812', 's': '#B4C0D0', 'b': '#C06A34'}
    for x, c, m, L in ((-.8, BLUE, 's', 0), (0, R3, 'g', -.2), (.8, TEAL, 'b', .04)):
        S.lathe([(0, 0), (.09, 0), (.09, .14), (.13, .16), (.13, .22), (0, .24)], wood(W2), (x, -.1, .84), (90, 0, 0), 40)
        z = -.45 + L
        for s in (-1, 1):
            S.prism([(x + s * .02 - .11, z + .3), (x + s * .02 + .11, z + .3), (x + s * .2 + .11, .8), (x + s * .2 - .11, .8)], .06, V(c, .5), .02, (0, -.16 - .02 * s, 0))
        disk(.4, .15, g[m], .05, (x, -.13, z)); disk(.3, .03, gold('fl' + m, f[m]), .01, (x, -.27, z))
        puff(star_pts(.22, .12), .05, .06, g[m], (x, -.3, z), soft=3, step=.015)
        vring(.07, .025, g[m], (x, -.2, z + .41), 30)


# ---------- 바닥 ----------
@item()
def f_sofa():
    c, d = V(TEAL, .65, sheen=.25), V('#339A81', .65, sheen=.25)
    S.rbox((2.7, 1.1, .42), .14, d, (0, .1, .38))
    S.rbox((2.7, .42, 1.12), .2, c, (0, .55, .86), (-7, 0, 0))
    for s in (-1, 1):
        S.rbox((.42, 1.25, .84), .2, c, (s * 1.32, .02, .56))
        S.rbox((1.13, 1.0, .3), .13, c, (s * .57, -.08, .68))
        S.rbox((1.06, .26, .6), .13, V('#4CBBA0', .65, sheen=.25), (s * .56, .33, 1.08), (-10, 0, 0))
        for y in (-.4, .5):
            leg((s * 1.25, y, .2), (s * 1.3, y, 0), (.08, .06))
    pillow(.62, .62, .3, V(YEL, .7, sheen=.2), (-.78, -.02, 1.07), (-18, -12, 0))
    pillow(.56, .56, .28, V('#FF8E7A', .7, sheen=.2), (.86, -.02, 1.04), (-18, 14, 0))


@item(19)
def f_bed():
    w = wood(W1)
    S.rbox((2.5, .2, 1.75), .18, w, (0, 1.35, .95))
    S.rbox((2.1, .1, .8), .14, wood('#E6B47C'), (0, 1.25, 1.3))
    S.rbox((2.4, 2.9, .3), .12, w, (0, 0, .38))
    for s in (-1, 1):
        S.tube([(s * 1.08, -1.32, .3), (s * 1.08, -1.32, 0)], .1, wood(W2), smooth=False)
    S.rbox((2.24, 2.75, .36), .16, V(CREAM, .7), (0, 0, .66))
    for s in (-1, 1):
        pillow(.98, .66, .4, V('#FFF6E8', .75, sheen=.3), (s * .54, .98, 1.08), (-38, 0, 0))
    # 이불: 앞으로 흘러내린 두툼한 담요
    q = V('#6C8BEF', .7, sheen=.3)
    f1, f2 = boxy((1.27, 1.02, .2), .19), boxy((1.27, .14, .42), .13)
    def f(P):
        d = S.smin(f1(P, (0, -.45, .86)), f2(P, (0, -1.42, .68)), .1)
        return d + .012 * np.sin(P[..., 0] * 7) * np.sin(P[..., 1] * 6)
    S.sdf_mesh(f, (-1.4, -1.7, .1), (1.4, .75, 1.2), q, .03)
    S.rbox((2.58, .42, .44), .19, V('#A9BDFF', .7, sheen=.3), (0, .5, .88))
    y = V(YEL, .55)
    for x, yy in ((-.8, -.95), (0, -.95), (.8, -.95), (-.4, -.35), (.4, -.35)):
        S.ball((.12, .12, .035), V('#C9D6FF', .6), (x, yy, 1.06))
    for x in (-.8, 0, .8):
        S.ball((.12, .035, .12), V('#C9D6FF', .6), (x, -1.565, .72))


@item(17)
def f_table():
    w = wood(W1)
    S.bevel(S.lathe([(0, .82), (1.3, .82), (1.3, .99), (0, .99)], w, seg=96), .07, 6)
    S.bevel(S.lathe([(0, .98), (1.06, .98), (1.06, 1.0), (0, 1.0)], wood('#E2AB6E'), seg=96), .008, 2)
    for a in (-50, 50, 130, 230):
        x, y = math.sin(math.radians(a)), -math.cos(math.radians(a))
        leg((x * .82, y * .82, .86), (x * 1.02, y * 1.02, 0), (.12, .08))


@item()
def f_shelf():
    w, d = wood(W1), wood('#9C6233')
    S.rbox((2.3, .08, 2.0), .03, d, (0, .4, 1.12))
    for z in (.18, 1.1, 2.1):
        S.rbox((2.4, .92, .15), .05, w, (0, 0, z))
    for x in (-1.13, 1.13):
        S.rbox((.15, .9, 1.95), .05, w, (x, 0, 1.14))
    S.rbox((.12, .84, .9), .04, w, (.1, 0, .64))
    for x in (-1.0, 1.0):
        leg((x, -.3, .15), (x, -.3, 0), (.09, .08)); leg((x, .3, .15), (x, .3, 0), (.09, .08))
    def books(x, z, ls):
        for c, t, h, a in ls:
            m = V(c, .5)
            S.rbox((t, .56, h), .035, m, (x + t / 2 + (h * .5 * math.sin(math.radians(a))), -.08, z + h / 2 - (.01 if a else 0)), (0, a, 0))
            if t > .13:
                S.rbox((t + .01, .3, .07), .01, V(CREAM, .5), (x + t / 2 + (h * .5 * math.sin(math.radians(a))) * 1.45, -.215, z + h * .74), (0, a, 0), seg=2)
            x += t + .015
        return x
    books(-1.02, 1.175, [(R3, .17, .66, 0), (YEL, .13, .56, 0), (BLUE, .19, .7, 0), (TEAL, .13, .6, 0), (PINK, .15, .52, 0)])
    books(.5, 1.175, [(LILAC, .17, .62, 0), (CREAM, .13, .54, 0), ('#FF9A4D', .17, .68, 0)])
    S.ball(.21, V('#7FD0B8', .5), (.12, -.1, 1.385))
    books(-1.02, .255, [(NAVY, .17, .66, 0), ('#FF9A4D', .15, .6, 0), (TEAL, .19, .68, 0), (R3, .13, .56, 0), (CREAM, .15, .62, 0)])
    S.rbox((.8, .6, .5), .09, V('#F2C48A', .7), (.62, -.08, .5)); S.rbox((.26, .06, .1), .04, V('#A06A3A', .6), (.62, -.39, .58))


@item(12)
def f_fridge():
    c, d = V('#5CC4B4', .32, coat=.45), V(CREAM, .3, coat=.4)
    S.rbox((1.3, 1.1, 2.5), .24, c, (0, .06, 1.38))
    S.rbox((1.24, .2, 1.52), .16, V('#6BD0C0', .32, coat=.45), (0, -.5, .98)); S.rbox((1.24, .2, .74), .16, V('#6BD0C0', .32, coat=.45), (0, -.5, 2.16))
    for a, b in ((1.3, 1.58), (1.95, 2.3)):
        S.tube([(-.43, -.6, a), (-.43, -.72, a + .04), (-.43, -.72, b - .04), (-.43, -.6, b)], .05, d, n=30)
    for x in (-.42, .42):
        for y in (-.3, .4):
            S.lathe([(0, 0), (.1, 0), (.12, .2), (0, .2)], wood(W2), (x, y, 0), seg=30)
    t = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    h = [(math.sin(a) ** 3, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16.5) for a in t][::-1]
    puff(h, .3, .4, V(R3, .4), (.3, -.62, 2.24), (0, 10, 0), .05, 3, .11)
    S.rbox((.34, .03, .4), .02, V('#FFE48A', .6), (.2, -.615, 1.22), (0, 5, 0)); S.ball((.05, .04, .05), V(BLUE, .4), (.19, -.64, 1.38))
    for z, w in ((1.24, .2), (1.15, .13)):
        S.tube([(.1, -.64, z), (.1 + w, -.64, z)], .016, V('#C79A3A', .5), smooth=False)


@item()
def f_plant():
    p = lathe([(0, 0), (.42, 0), (.47, .04), (.6, .62), (.62, .7), (.68, .72), (.69, .86), (.62, .88), (.56, .8), (0, .78)], V('#F08A5D', .5), 80)
    ring(.565, .03, V('#FFD9BE', .5), (0, 0, .42))
    S.ball((.55, .55, .08), V('#6B4530', .8), (0, 0, .78))
    st = V('#4FA54C', .45)
    L = [(-62, 1.02, .82, 0), (58, 1.06, .84, 1), (-28, 1.5, .86, 2), (30, 1.56, .84, 0), (2, 1.86, .9, 1), (-88, .66, .66, 2), (88, .68, .66, 0)]
    cs = [V('#3FA858', .38), V('#59BE5E', .38), V('#2F9250', .38)]
    for i, (a, h, s, c) in enumerate(L):
        a = math.radians(a)
        x, z = math.sin(a) * h * .62, .8 + math.cos(a * .8) * h * .72
        y = -.12 + .1 * (i % 3) - (.2 if i > 4 else 0)
        S.tube([(0, 0, .8), (x * .35, y * .5, .8 + (z - .8) * .6), (x, y, z)], .035, st, n=24)
        # 앞을 보는 넓은 잎: 가운데 골이 있는 하트 모양
        n, m = 26, 15
        v = []
        for ii in range(n):
            u = ii / (n - 1)
            w = .4 * s * math.sin(math.pi * min(1, u * .9 + .08)) ** .62 * (1.12 - .35 * u)
            for jj in range(m):
                t = jj / (m - 1) * 2 - 1
                v.append((t * w, -.1 * math.sin(u * 2.2) - .05 * (1 - abs(t)) + .005 * math.sin(u * 22) * abs(t), u * .92 * s - .12 * s * (1 - u) * abs(t)))
        o = S.mesh('lf', v, [(ii * m + jj, ii * m + jj + 1, (ii + 1) * m + jj + 1, (ii + 1) * m + jj) for ii in range(n - 1) for jj in range(m - 1)], cs[c])
        q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness, q.offset = .045, 0
        rib = S.tube([(0, -.02 - .1 * math.sin(u * 2.2) - .05, u * .92 * s) for u in np.linspace(.04, .9, 12)], .016, V('#A6DE8C', .45), smooth=False, seg=8)
        grp(None, (x, y, z - .05), (24, math.degrees(a) * .92, 0), [o, rib])


@item(12)
def f_lamp():
    m = V('#5A5F8F', .4)
    S.bevel(S.lathe([(0, 0), (.48, 0), (.48, .11), (0, .11)], m), .045)
    S.tube([(0, 0, .08), (0, 0, 2.7)], .05, m, smooth=False)
    s = S.mat('shade', '#FFDF9A', .7, emit=.28, sss=.1)
    o = S.lathe([(.68, 2.15), (.46, 3.05)], s, seg=80)
    q = o.modifiers.new('s', 'SOLIDIFY'); q.thickness, q.offset = .05, 0
    ring(.68, .045, V(R3, .45), (0, 0, 2.16)); ring(.46, .04, V(R3, .45), (0, 0, 3.05))
    S.ball(.2, S.mat('bulb', '#FFF7D6', .4, emit=1.2), (0, 0, 2.42))
    S.lathe([(0, 3.0), (.44, 3.0), (.44, 3.03), (0, 3.03)], S.mat('shade2', '#FFF0C4', .6, emit=.6))
    S.tube([(.3, -.3, 2.2), (.3, -.3, 1.78)], .014, V(CREAM, .5), smooth=False); S.ball(.05, V(R3, .4), (.3, -.3, 1.75))


@item(18)
def f_rack():
    m = V('#5A5F8F', .42)
    for s in (-1, 1):
        S.tube([(s * 1.42, -.55, .06), (s * 1.42, .55, .06)], .09, m, smooth=False)
        S.tube([(s * 1.42, -.25, .08), (s * 1.42, .32, 1.72)], .09, m, smooth=False)
    for y, z in ((-.28, .5), (.1, 1.26)):
        S.rbox((2.86, .56, .1), .04, V('#7A80B4', .42), (0, y, z), (14, 0, 0))
        S.rbox((2.86, .07, .16), .03, m, (0, y - .28, z - .02), (14, 0, 0))
    for y, z, cs, r in ((-.32, .5, (R3, BLUE), .33), (.06, 1.26, (TEAL, YEL), .29)):
        for i, c in enumerate(cs):
            grp(None, ((i - .5) * 1.32, y, z + r + .04), (0, 0, 0), dumbbell(c, .6, r), 1)


@item(14)
def f_run():
    m, d = V('#5A5F8F', .42), V('#30344F', .6)
    S.rbox((2.6, 1.05, .26), .1, V('#EDE3D2', .4), (.1, 0, .2))
    S.rbox((2.3, .74, .05), .02, d, (.06, 0, .345))
    for s in (-1, 1):
        S.rbox((2.5, .13, .07), .03, V(R3, .4), (.08, s * .45, .35))
        S.tube([(-1.0, s * .5, .22), (-1.12, s * .5, 1.0), (-1.3, s * .5, 1.95)], .085, m, n=30)
        S.tube([(-1.22, s * .5, 1.55), (-.7, s * .5, 1.5), (-.45, s * .5, 1.42)], .07, m, n=30)
        S.tube([(-.75, s * .5, 1.505), (-.45, s * .5, 1.42)], .085, V(R3, .5), smooth=False)
    S.rbox((.55, 1.0, .34), .14, V('#EDE3D2', .4), (-1.05, 0, .36))
    S.rbox((.2, 1.24, .66), .09, m, (-1.3, 0, 2.0), (0, -18, 0))
    S.rbox((.05, .9, .42), .06, G('#7FE0F2', .2, emit=.35), (-1.19, 0, 2.02), (0, -18, 0))
    p = S.Euler((0, math.radians(-18), 0)).to_matrix() @ S.Vector((.04, 0, 0))
    S.tube([(-1.15, -.34, 1.93), (-1.15, -.12, 1.93), (-1.13, -.03, 2.1), (-1.16, .06, 1.86), (-1.15, .14, 1.93), (-1.15, .34, 1.93)], .022, V('#FFFFFF', .4, emit=.5), smooth=False)
    e = O.pose(0, 0, 0)
    e.rotation_euler = (0, 0, math.radians(-36))


@item(12)
def f_bike():
    m, c = V('#5A5F8F', .42), V(R3, .4)
    S.rbox((.22, 1.15, .14), .06, m, (-1.0, 0, .08)); S.rbox((.22, 1.15, .14), .06, m, (1.05, 0, .08))
    S.tube([(-1.0, 0, .12), (1.05, 0, .12)], .08, m, smooth=False)
    # 바퀴
    f = lambda r, t, mm, y=0: S.place(S.bevel(S.lathe([(0, -t / 2), (r, -t / 2), (r, t / 2), (0, t / 2)], mm, seg=80), .05), (-.62, y, .78), (90, 0, 0))
    f(.62, .2, m); f(.5, .26, c); f(.2, .32, V(CREAM, .4)); f(.08, .38, m)
    for i in range(5):
        a = i * 72
        S.ball((.07, .03, .07), V('#FF9C8A', .4), (-.62 + .35 * math.sin(math.radians(a)), -.135, .78 + .35 * math.cos(math.radians(a))))
    S.tube([(-.62, .16, .78), (-.72, .1, 1.25), (-.78, 0, 1.75)], .085, c)
    S.tube([(-.66, 0, 1.2), (-.1, 0, .78), (.3, 0, .62)], .12, c)
    S.tube([(.3, 0, .62), (.8, 0, .14)], .09, c, smooth=False)
    S.tube([(.24, 0, .6), (.48, 0, 1.45)], .08, m, smooth=False)
    puff(S.spline([(-.42, .0), (-.1, .1), (.3, .24), (.42, .0), (.3, -.24), (-.1, -.1)][::-1], 60, True), .1, .1, V('#30344F', .5), (.5, 0, 1.54), (-90, 0, 0), soft=2)
    # 손잡이와 화면
    S.tube([(-.78, 0, 1.75), (-.74, -.3, 1.8), (-.5, -.36, 1.92), (-.4, -.3, 2.02)], .06, V('#30344F', .5))
    S.tube([(-.78, 0, 1.75), (-.74, .3, 1.8), (-.5, .36, 1.92), (-.4, .3, 2.02)], .06, V('#30344F', .5))
    S.rbox((.1, .42, .3), .05, m, (-.88, 0, 1.96), (0, -20, 0)); S.rbox((.03, .32, .2), .03, G('#7FE0F2', .2, emit=.35), (-.825, 0, 1.97), (0, -20, 0))
    # 페달
    S.place(S.bevel(S.lathe([(0, -.2), (.2, -.2), (.2, .2), (0, .2)], V(CREAM, .4)), .04), (.12, 0, .62), (90, 0, 0))
    for s in (-1, 1):
        S.tube([(.12, s * .24, .62), (.12 - s * .2, s * .26, .62 + s * .26)], .045, V('#AEB8C8', .3), smooth=False)
        S.rbox((.3, .2, .08), .03, m, (.12 - s * .2, s * .4, .62 + s * .26))
    e = O.pose(0, 0, 0)
    e.rotation_euler = (0, 0, math.radians(-24))


@item(16)
def f_bean():
    c = V(LILAC, .65, sheen=.3)
    def f(P):
        d = S.sd_ball(P, (0, -.1, .48), (1.2, 1.12, .62))
        d = S.smin(d, S.sd_ball(P, (0, .42, .88), (.95, .62, .72)), .5)
        d = -S.smin(-d, P[..., 2] - .02, .15)
        b = S.sd_ball(P, (0, -.6, 1.12), (.8, .7, .58))
        d = -S.smin(-d, b, .3)
        th = np.arctan2(P[..., 0], .35 - P[..., 1])
        return d + .02 * np.exp(-((np.abs(np.sin(th * 2.5))) / .1) ** 2) * (P[..., 2] > .1)
    S.sdf_mesh(f, (-1.5, -1.5, -.1), (1.5, 1.3, 2.15), c, .032)
    S.tube([(-.12, .5, 1.6), (-.1, .46, 1.7), (0, .44, 1.73), (.1, .46, 1.7), (.12, .5, 1.6)], .04, V('#7C68D8', .6))
    pillow(.72, .6, .34, V('#FFD66B', .7, sheen=.2), (.05, -.3, .98), (-38, 10, 0))


@item(12)
def f_ball():
    c = V('#FF8E9E', .3, coat=.45)
    S.ball(1.1, c, (0, 0, 1.08))
    m = V('#FFAEBA', .32, coat=.4)
    for z in (-.55, -.28, 0, .28, .55):
        o = ring(math.sqrt(1.1 ** 2 - (z * 1.1) ** 2) - .012, .04, m)
        o.location = (0, 0, z * 1.1)
    e = O.pose(0, 0, 0)
    for o in e.children:
        if o.name.startswith('tube'):
            o.rotation_euler = S.Euler((math.radians(18), math.radians(-18), 0)); v = o.rotation_euler.to_matrix() @ S.Vector(o.location); o.location = v + S.Vector((0, 0, 1.08))
    S.ball((.07, .07, .03), V('#E8627A', .5), (.25, -.85, 1.72), (45, 10, 0))


@item(18)
def m_rug():
    z = 0
    for r, c in ((1.5, '#FF8E7A'), (1.3, CREAM), (1.08, '#FFC45A'), (.84, CREAM), (.62, '#5FC0AC'), (.34, CREAM)):
        z += .022
        S.bevel(S.lathe([(0, 0), (r, 0), (r, z + .05), (0, z + .05)], V(c, .8, sheen=.3), seg=128), .03, 3)
    m = V('#FFB3A5', .8, sheen=.3)
    for i in range(72):
        a = i / 72 * 2 * math.pi
        S.tube([(1.48 * math.cos(a), 1.48 * math.sin(a), .03), (1.6 * math.cos(a), 1.6 * math.sin(a), .025)], .026, m, smooth=False, seg=8)


@item(20)
def m_yoga():
    c, d = V('#7FA8F8', .6), V('#5C86E0', .6)
    S.rbox((2.9, 1.9, .07), .03, c, (-.1, 0, .04), seg=4)
    for y in (-.8, .8):
        S.rbox((2.62, .05, .02), .008, V('#D5E2FF', .6), (-.2, y, .078), seg=2)
    S.tube([(-.95, -.4, .08), (-.95, .4, .08)], .02, V('#D5E2FF', .6), flat=(.5, 1), smooth=False)
    # 오른쪽 끝은 말려 있다
    p = [(1.28, 0, .045)] + [(1.34 + r * math.sin(a), 0, .25 - r * math.cos(a)) for a in np.linspace(0, 4.4 * math.pi, 70) for r in [.21 - .0105 * a]]
    n, v = len(p), []
    q = np.array(p)
    for y in (-.95, .95):
        v += [(x, y, z) for x, _, z in q]
    o = S.mesh('roll', v, [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], c)
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset = .06, 0
    S.bevel(o, .015, 2)


# ---------- 소품 ----------
@item(20)
def s_fruit():
    # 엮은 바구니
    w = V('#D9964F', .6)
    n, m, v = 120, 40, []
    for i in range(m):
        t = i / (m - 1)
        r = .72 + .34 * t ** .7
        for j in range(n):
            a = 2 * math.pi * j / n
            k = .03 * math.sin(a * 15 + (math.pi if int(t * 5) % 2 else 0)) * abs(math.sin(t * 5 * math.pi))
            v.append(((r + k) * math.cos(a), (r + k) * math.sin(a) * .86, .02 + .66 * t))
    S.mesh('bas', v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)], w)
    S.lathe([(0, .03), (.72, .03), (.72, .06), (0, .06)], w)
    a = np.linspace(0, 2 * np.pi, 80, endpoint=False)
    for z, r in ((.7, 1.07), (.04, .73)):
        S.tube([(r * math.cos(t), r * .86 * math.sin(t), z) for t in a], .075, V('#C07C3A', .55), closed=True, smooth=False, seg=14)
    S.ball((1.0, .85, .2), wood('#8A5A30'), (0, 0, .55))
    S.ball((.36, .36, .34), G('#EF4A3F', .22), (-.42, -.38, .9)); S.tube([(-.42, -.4, 1.2), (-.38, -.4, 1.36)], .03, wood('#7A4A2A'), smooth=False)
    S.ball((.35, .35, .34), G('#FF9A2E', .35), (.24, -.46, .87)); S.ball((.05, .05, .02), V('#5DA045', .5), (.24, -.5, 1.2))
    S.ball((.34, .34, .33), G('#9BD24A', .25), (-.05, .12, 1.15)); S.tube([(-.05, .1, 1.45), (-.02, .1, 1.58)], .028, wood('#7A4A2A'), smooth=False)
    for i, dy in enumerate((0, .14, .28)):
        S.tube([(-.95 + .06 * i, .05 + dy, .72), (-.86 + .05 * i, .08 + dy, 1.12), (-.58 + .03 * i, .1 + dy, 1.45), (-.34, .12 + dy, 1.6)], [.06, .125, .125, .05], G('#FFD23F', .4), n=30)
    q = random.Random(5)
    g = G('#8F5BD0', .25)
    for i in range(22):
        t = q.uniform(0, 1)
        S.ball(.125, g, (.72 + q.uniform(-.24, .2) * (1.2 - t), .0 + q.uniform(-.26, .2) * (1.2 - t), .72 + t * .62))
    leaf(.36, .2, V('#4FB05A', .4), (.7, 0, 1.38), (0, -10, 200), .02, .3)


@item(13)
def s_plant():
    lathe([(0, 0), (.44, 0), (.5, .05), (.62, .56), (.7, .6), (.71, .76), (.63, .78), (.57, .7), (0, .68)], V('#5B8DEF', .4), 70)
    S.ball((.57, .57, .07), V('#8A5A3C', .8), (0, 0, .69))
    c = V('#4DB36A', .45)
    def f(P):
        d = S.sd_limb(P, [(0, 0, .6), (0, 0, 1.6)], .37)
        a = np.arctan2(P[..., 0], -P[..., 1])
        d = d - .035 * np.cos(a * 9)
        e = S.smin(S.sd_limb(P, [(.3, 0, 1.0), (.62, 0, 1.03), (.7, 0, 1.45)], .165), S.sd_limb(P, [(-.3, 0, 1.2), (-.56, 0, 1.22), (-.62, 0, 1.52)], .14), .02)
        return S.smin(d, e, .06)
    S.sdf_mesh(f, (-.95, -.5, .5), (1.0, .5, 2.1), c, .022)
    w = V('#E6FFD8', .5)
    for z in (.95, 1.2, 1.45, 1.7):
        for a in (-60, -20, 20, 60):
            t = math.radians(a + (0 if int(z * 4) % 2 else 20))
            S.ball(.022, w, (.405 * math.sin(t), -.405 * math.cos(t), z))
    for i in range(6):
        a = i * math.pi / 3
        S.ball((.12, .12, .07), V('#FF8FB0', .5), (.12 * math.cos(a), .12 * math.sin(a) - .05, 2.02), (30, 0, 0))
    S.ball(.08, V(YEL, .5), (0, -.1, 2.07))


@item(13)
def s_radio():
    c, d = V(R3, .38, coat=.35), V(CREAM, .45)
    S.rbox((2.2, .8, 1.35), .26, c, (0, 0, .78))
    slab(1.94, 1.1, .08, .18, d, .03, (0, -.4, .78))
    disk(.4, .06, V('#C9A778', .6), .02, (-.5, -.42, .76)); vring(.42, .05, V('#B98C58', .5), (-.5, -.46, .76))
    for r in range(1, 4):
        for i in range(6 * r):
            a = i * 2 * math.pi / (6 * r)
            S.ball((.028, .02, .028), V('#7A5836', .6), (-.5 + r * .1 * math.cos(a), -.485, .76 + r * .1 * math.sin(a)))
    slab(.78, .26, .05, .07, V(NAVY, .3), .02, (.44, -.44, 1.05))
    S.tube([(.14, -.48, 1.05), (.74, -.48, 1.05)], .014, V(CREAM, .4, emit=.3), smooth=False); S.rbox((.03, .03, .18), .01, V('#FFB02E', .4, emit=.5), (.56, -.49, 1.05), seg=2)
    for x in (.24, .64):
        disk(.15, .13, V(YEL, .35), .04, (x, -.42, .58)); S.rbox((.03, .02, .1), .01, V('#8A5A1E', .5), (x + .02, -.56, .62), (0, 20, 0), seg=2)
    for s in (-1, 1):
        S.rbox((.2, .5, .14), .05, V(NAVY, .4), (s * .75, 0, .08))
    S.tube([(-.75, .1, 1.4), (-.7, .1, 1.7), (-.4, .1, 1.8), (.4, .1, 1.8), (.7, .1, 1.7), (.75, .1, 1.4)], .065, d)
    S.tube([(.86, .2, 1.4), (1.12, .2, 2.05)], .028, V('#AEB8C8', .3), smooth=False); S.ball(.06, V(YEL, .4), (1.13, .2, 2.08))


@item(16)
def s_books():
    z = 0
    for c, w, h, a, x in ((BLUE, 2.0, .3, 0, 0), (YEL, 1.76, .24, 6, .05), (R3, 1.6, .28, -8, -.06)):
        m = V(c, .45)
        o = [S.rbox((w, 1.3, .06), .028, m, (0, 0, h - .03), seg=3), S.rbox((w, 1.3, .06), .028, m, (0, 0, .03), seg=3), S.rbox((.09, 1.3, h), .04, m, (-w / 2 + .04, 0, h / 2), seg=3),
             S.rbox((w - .12, 1.2, h - .1), .02, V('#FFF3DF', .7), (.02, 0, h / 2), seg=2)]
        grp(None, (x, 0, z), (0, 0, a), o); z += h
    g = G('#4FC0A8', .25)
    lathe([(0, 0), (.36, 0), (.42, .04), (.45, .3), (.45, .78), (.44, .84), (.39, .84), (.385, .7), (0, .68)], g, 60, loc=(-.04, -.08, z))
    S.lathe([(0, .74), (.4, .74), (.4, .76), (0, .76)], V('#8A5230', .3), (-.04, -.08, z))
    S.tube([(.38, -.08, z + .66), (.68, -.08, z + .66), (.74, -.08, z + .42), (.62, -.08, z + .2), (.38, -.08, z + .2)], .065, g)
    t = np.linspace(0, 2 * math.pi, 60, endpoint=False)
    puff([(math.sin(a) ** 3, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16.5) for a in t][::-1], .3, .4, V(CREAM, .4), (-.06, -.52, z + .42), (0, 0, 0), .05, 3, .15)
    s = V('#DCE6F2', .7, emit=.2)
    S.tube([(-.12, 0, z + 1.0), (-.02, 0, z + 1.14), (-.14, 0, z + 1.28), (-.04, 0, z + 1.42)], [.025, .05, .045, .015], s); S.tube([(.12, 0, z + .98), (.2, 0, z + 1.08), (.1, 0, z + 1.18), (.18, 0, z + 1.28)], [.02, .04, .035, .012], s)


LARGE = {'f_sofa', 'f_bed', 'f_shelf', 'f_fridge', 'f_lamp', 'f_rack', 'f_run', 'f_bike'}


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    draft = '--draft' in sys.argv
    out, *names = a
    for n in names or ROOM:
        t = time.time(); S.reset(); S.lights()
        f, elev = ROOM[n]
        try:
            f()
        except Exception:
            import traceback; traceback.print_exc(); continue
        # 크기를 지름 2.4 안팎으로 맞추고 가운데로 옮겨 빛이 고르게 닿게 한다
        bpy.context.view_layer.update()
        dg = bpy.context.evaluated_depsgraph_get()
        C = np.array([o.evaluated_get(dg).matrix_world @ S.Vector(c) for o in bpy.context.scene.objects if o.type == 'MESH' for c in o.evaluated_get(dg).bound_box])
        lo, hi = C.min(0), C.max(0)
        e = bpy.data.objects.new('all', None); bpy.context.collection.objects.link(e)
        for o in list(bpy.context.scene.objects):
            if o is not e and o.parent is None and o.type in ('MESH', 'EMPTY'):
                o.parent = e
        k = 2.5 / max(hi - lo)
        e.scale = (k,) * 3
        e.location = -(lo + hi) / 2 * k
        bpy.context.view_layer.update()
        S.camera(elev, 0, 200, 26)
        sc = bpy.context.scene
        sc.render.resolution_x = sc.render.resolution_y = 600
        x0, x1, y0, y1 = S.bounds2d()
        r = (x1 - x0) / (y1 - y0)
        L = (280 if draft else 560 if n in LARGE else 480) + 16
        w, h = (L, max(40, round(L / r) + 12)) if r > 1 else (max(40, round(L * r) + 12), L)
        S.render(f'{out}/{n}.png', w, h, 20 if draft else 80, .965)
        print('@@', n, w, h, round(time.time() - t, 1), flush=True)


if __name__ == '__main__':
    main()
