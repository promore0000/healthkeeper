"""마이룸의 키피(k_*)와 입는 것(h_ e_ b_ d_). 모두 카메라 하나를 쓰므로 그대로 겹치면 맞는다.
입는 것은 키피 몸을 holdout으로 두어 보이는 부분만 남긴다.
실행: nice -n 10 /home/claude/art/v/bin/python art/wear.py <png 폴더> [이름 …] [--draft]    (webp로 바꾸기는 art/pack.py)
"""
import math, os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
from mathutils import Vector
import studio as S
import objects as O
from objects import V, G, puff, ring, rrect
from poses import grp, strap, dumbbell, smooth, disc
from more import gold, vring, disk
from kipi import Kipi

SKIN = {'yellow': (S.YELLOW, '#FF8A2A'), 'sky': (S.SKY, '#F58FC0'), 'pink': ('#FF9FBB', '#F0567E'),
        'mint': ('#5CCFA6', '#F59A8A'), 'lilac': ('#AC94F4', '#F07FC0'), 'orange': ('#FF8B42', '#E8402A')}
WEAR = {}
Z, GAP, SIZE = .15, .34, 1.18
FIST = (1.24, -.95, -.2)


def wear(f):
    WEAR[f.__name__] = f
    return f


def body(color='yellow', joy=False):
    c, ck = SKIN[color]
    k = Kipi(c, cheek=ck)
    k.arm('L', (-1.24, -.08, -.14), (-1.24, -.24, -.56), hand=.25)
    k.arm('R', (1.3, -.36, -.34), FIST, hand=.265)
    for s, x in (('L', -1), ('R', 1)):
        k.leg(s, (x * .42, -.03, -1.1), toe=(x * .25, -1, 0))
    if joy:
        k.face('happy', 'open', size=1.2, z=Z, gap=GAP, mw=1.15, mz=-.21)
    else:
        k.face('open', 'smile', size=SIZE, z=Z, gap=GAP, mw=1.1, mz=-.23)
    k.build()
    return k


def cam():
    """몸 높이 470px: 손잡이 꼭대기 y=130, 발바닥 y=600, 가운데 x=320"""
    c = S.camera()
    sc = bpy.context.scene
    sc.render.resolution_x = sc.render.resolution_y = 640
    from bpy_extras.object_utils import world_to_camera_view as w
    bpy.context.view_layer.update()
    top, bot = w(sc, c, Vector((0, .02, 1.733)))[1], w(sc, c, Vector((.45, -.3, -1.36)))[1]
    k = (470 / 640) / (top - bot)
    c.data.lens *= k
    c.data.shift_y = (top - .5) * k - (510 / 640 - .5)
    return c


# ---------- 머리 ----------
def dome(k, c, r, z0, m, off=.05):
    """이마 위를 덮는 둥근 모자. 머리와 닿는 아래는 몸을 따라간다"""
    def f(P):
        d = S.sd_ball(P, c, r)
        d = np.maximum(d, -(k.body(P) - off * .2))
        return -S.smin(-d, P[..., 2] - z0 + 0 * d, .05)
    return k.add(S.sdf_mesh(f, (-1.3, -1.35, z0 - .1), (1.3, 1.1, c[2] + r[2] + .15), m, .026, 'dome'))


@wear
def h_cap(k):
    r, w, d = V('#F0473E', .5), V('#FFF6E6', .5), V('#C9322C', .5)
    dome(k, (0, -.1, .6), (.93, .9, .74), .56, r)
    # 앞판, 솔기, 꼭지
    def pt(a, e, q=1.0):
        a, e = math.radians(a), math.radians(e)
        return (.93 * q * math.sin(a) * math.cos(e), -.1 - .9 * q * math.cos(a) * math.cos(e), .6 + .74 * q * math.sin(e))
    for a in (-62, -28, 28, 62):
        k.add(S.tube([pt(a * (1 - t * .5), 4 + 82 * t, 1.0) for t in np.linspace(0, 1, 12)], .016, d, n=30))
    k.add(S.ball((.1, .1, .07), w, (0, -.1, 1.35)))
    # 앞으로 뻗은 챙
    f = k.ring(.6, .04, 41, a0=-47, a1=47)
    n = len(f)
    t = np.sin(np.linspace(0, np.pi, n))[:, None]
    out = f + np.array([0, -.66, -.17]) * t ** .55 + np.array([1, 0, 0]) * (f[:, :1] * .1)
    md = (f + out) / 2 + np.array([0, 0, .035]) * t
    dr = np.array([0, 0, -.1]) * (1 - t) ** 1.5                 # 양 끝은 살짝 처진다
    rows = [f + [0, 0, .04] + dr, md + [0, 0, .045] + dr, out + [0, 0, .035] + dr, out + [0, 0, -.035] + dr, md + [0, 0, -.045] + dr, f + [0, 0, -.04] + dr]
    k.add(S.mesh('brim', np.vstack(rows), [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(5) for j in range(n - 1)], w))
    k.add(S.tube(np.array(out + dr), .04, w, smooth=False, seg=10))
    # 앞쪽 번개 표시
    b = [(-.02, -.2), (.16, .05), (.05, .05), (.1, .22), (-.13, -.04), (-.02, -.04)]
    k.add(puff(b, .05, .05, V('#FFC93C', .35), (0, -.955, .93), (-24, 0, 0), soft=1, step=.014, scale=1.05))


@wear
def h_beanie(k):
    a, b = V('#4C5BD4', .7, sheen=.4), V('#FFF1D6', .75, sheen=.4)
    def f(P):
        d = S.sd_ball(P, (0, -.08, .58), (.9, .87, .9))
        th = np.arctan2(P[..., 0], -(P[..., 1] + .08))
        d = d - .016 * np.cos(th * 26) * np.clip((1.42 - P[..., 2]) * 3, 0, 1)
        return np.maximum(np.maximum(d, -k.body(P)), .55 - P[..., 2])
    k.add(S.sdf_mesh(f, (-1.1, -1.15, .45), (1.1, 1.0, 1.65), a, .022))
    rows, n = [], 192
    for z, off in ((.42, .02), (.44, .09), (.52, .14), (.62, .15), (.72, .12), (.76, .05), (.74, .0)):
        p = k.ring(z if z < .7 else .7, off, n)
        p[:, 2] = z
        s = (np.arange(n) // 3 % 2) * .022
        p[:, :2] *= (1 + s)[:, None]
        rows.append(p)
    k.add(S.mesh('cuff', np.vstack(rows), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(6) for j in range(n)], b))
    q = np.random.default_rng(3)
    def g(P):
        d = S.sd_ball(P, (0, -.12, 1.6), .27)
        return d + .02 * np.sin(P[..., 0] * 34) * np.sin(P[..., 1] * 31 + 1) * np.sin(P[..., 2] * 33 + 2)
    k.add(S.sdf_mesh(g, (-.4, -.55, 1.2), (.4, .3, 2.0), b, .02))


@wear
def h_band(k):
    strap(k, .56, .25, V('#F0473E', .65, sheen=.2), .035, t=.05)
    strap(k, .56, .075, V('#FFF8EC', .65), .075, t=.025)


@wear
def h_chef(k):
    w, b = V('#FFF8EC', .6, sheen=.2), V('#FFE3B8', .6)
    rows, n = [], 120
    for z, s, off in ((.46, 1, .0), (.48, 1, .07), (.6, 1, .08), (.95, 1, .08), (.95, .8, 0)):
        p = k.ring(min(z, .56), off, n)
        p[:, 2] = z
        p[:, :2] *= s
        rows.append(p)
    k.add(S.mesh('cband', np.vstack(rows), [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(4) for j in range(n)], w))
    strap(k, .52, .1, b, .085, t=.02)
    def f(P):
        d = S.sd_ball(P, (0, -.1, 1.28), (.82, .78, .42))
        for a in range(7):
            t = a / 7 * 2 * np.pi - np.pi / 2
            d = S.smin(d, S.sd_ball(P, (.66 * np.cos(t), -.1 + .62 * np.sin(t), 1.36), (.44, .44, .44)), .07)
        d = S.smin(d, S.sd_ball(P, (0, -.1, 1.68), (.6, .58, .4)), .1)
        return S.smin(d, S.sd_ball(P, (0, -.1, .95), (.88, .85, .2)), .1)
    k.add(S.sdf_mesh(f, (-1.35, -1.45, .6), (1.35, 1.25, 2.2), w, .03))


# ---------- 얼굴 ----------
def specs(k, fr, lens=None, r=.25, sq=False, t=.042):
    c = []
    for s in (-1, 1):
        p, n = k.hit(s * GAP, Z, 0)
        c.append(p + np.array([0, -.17, .03 if sq else 0]))
    objs = []
    for s, p in zip((-1, 1), c):
        pts = rrect(.6, .46, .17, 9) if sq else [(r * math.cos(a), r * math.sin(a)) for a in np.linspace(0, 2 * np.pi, 48, endpoint=False)]
        e = grp(k, tuple(p), (0, 0, s * 12), [S.tube([(x, 0, z) for x, z in pts], t, fr, closed=True, smooth=False, seg=14)])
        if lens:
            puff(pts, .045, .05, lens, soft=1, step=.018).parent = e
            for a, b in ((-.16, .1), (-.06, .02)):
                S.tube([(a + .02, -.055, .13), (a - .06, -.055, -.02 - b * .4)], .022, S.mat('shine', '#FFFFFF', .3, emit=.5), smooth=False).parent = e
        # 다리: 옆머리를 따라 뒤로
        w = .3 if sq else r
        q = k.hits([(p[0] + s * v, Z + .03) for v in np.linspace(w + .1, .62, 5) if abs(p[0] + s * v) < 1.02], .04)[0]
        k.add(S.tube(np.vstack([p + [s * w * .97, .02, .03], q]), .034, fr, n=30))
    w = .29 if sq else r
    a, b = c[0] + [w, 0, .04], c[1] + [-w, 0, .04]
    k.add(S.tube([a, (a + b) / 2 + [0, -.03, .045], b], .036, fr, n=20))


@wear
def e_round(k):
    specs(k, V('#8A4B2A', .3, coat=.5), r=.265)


@wear
def e_sun(k):
    specs(k, V('#F0473E', .3, coat=.5), G('#262A3A', .1), sq=True)


# ---------- 몸 ----------
@wear
def b_scarf(k):
    g, w = V('#2E9E6B', .75, sheen=.35), V('#FFF1D6', .75, sheen=.35)
    n = 144
    rows = []
    for a in np.linspace(-150, 150, 13):
        t = math.radians(a)
        p = k.ring(-.2 + .16 * math.sin(t), .02 + .1 * (math.cos(t) + .85), n, tilt=.3)
        rows.append(p)
    f = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(12) for j in range(n)]
    o = k.add(S.mesh('scarf', np.vstack(rows), f, g))
    o.data.materials.append(w)
    for q in o.data.polygons:
        q.material_index = int((q.vertices[0] % n) // 6 % 4 == 0)
    # 매듭과 늘어진 끝
    x = -.42
    c = k.hit(x, -.47, .13)[0]
    k.add(S.ball((.2, .15, .21), g, tuple(c), (0, 12, 0)))
    for dx, L, r in ((-.09, .46, 8), (.13, .36, -9)):
        o = []
        for i in range(7):
            z = -i * L / 6
            o.append(S.rbox((.27, .11, L / 6 + .03), .045, w if i in (4, 5) else g, (0, 0, z), seg=4))
        for i in range(4):
            o.append(S.tube([(-.095 + i * .063, 0, -L - .02), (-.095 + i * .063, 0, -L - .13)], .026, g, smooth=False))
        grp(k, tuple(c + [dx, -.05, -.17]), (-6, r, 0), o)


@wear
def b_apron(k):
    b, w = V('#5468D8', .6), V('#FFF1D6', .6)
    def patch(xs, zs, wid, m, off, th=.05):
        v = []
        N, M = len(zs), 33
        for z, h in zip(zs, wid):
            q = np.linspace(-h, h, M)
            p = k.hits(np.stack([q, np.full(M, max(z, -.5))], -1), off)[0]  # 아래쪽은 말려들지 않고 곧게 떨어진다
            if z < -.5:
                p[:, 2] = z
                p[:, 1] += (-.5 - z) ** 1.4 * .55
            v.append(p)
        o = k.add(S.mesh('ap', np.vstack(v), [(i * M + j, i * M + j + 1, (i + 1) * M + j + 1, (i + 1) * M + j) for i in range(N - 1) for j in range(M - 1)], m))
        s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset = th, 0
        return o
    zs = np.linspace(-.24, -1.0, 34)
    hw = lambda z: np.interp(z, [-1.0, -.985, -.96, -.92, -.86, -.6, -.47, -.4, -.34, -.24], [.36, .47, .54, .59, .625, .66, .64, .56, .49, .45])
    patch(None, zs, [hw(z) for z in zs], b, .07)
    patch(None, np.linspace(-.24, -.31, 4), [hw(z) + .01 for z in np.linspace(-.24, -.31, 4)], w, .095)
    pz = np.linspace(-.58, -.84, 14)
    patch(None, pz, [.27 * (1 if z > -.74 else math.sqrt(1 - ((-.74 - z) / .101) ** 2 * .6)) for z in pz], w, .115)
    # 목 끈과 허리끈
    for s in (-1, 1):
        q = k.hits(np.stack([np.linspace(.42, .88, 12) * s, np.linspace(-.27, .16, 12)], -1), .05)[0]
        k.add(S.tube(q, .05, w, smooth=False, flat=(1.3, .5)))
    r = k.ring(-.47, .035, 60, a0=40, a1=320)
    k.add(S.tube(r, .05, w, smooth=False, flat=(1.4, .5)))


@wear
def b_cape(k):
    r, y = V('#E8453C', .55, sheen=.25), V('#FFC93C', .4)
    n, m = 90, 26
    v = []
    for i in range(m):
        t = i / (m - 1)
        z = .42 - 1.62 * t
        for j in range(n):
            a = math.radians(-108 + 216 * j / (n - 1))
            R = 1.02 + .62 * t ** .8 + .06 * t * math.sin(a * 9)
            v.append((R * math.sin(a) * 1.02, .12 + (R * .86) * math.cos(a), z + .05 * t * math.cos(a * 9)))
    o = k.add(S.mesh('cape', v, [(i * n + j, i * n + j + 1, (i + 1) * n + j + 1, (i + 1) * n + j) for i in range(m - 1) for j in range(n - 1)], r))
    s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset = .07, 0
    # 앞에서 여민 끈과 단추
    c = [(-1.0, .3), (-.88, .0), (-.55, -.3), (0, -.44), (.55, -.3), (.88, .0), (1.0, .3)]
    q = k.hits(S.spline([(a, 0, b) for a, b in c], 50)[:, [0, 2]], .05)[0]
    k.add(S.tube(q, .085, r, smooth=False, flat=(1.2, .7)))
    p = k.hit(0, -.45, .1)[0]
    g = gold()
    grp(k, tuple(p), (14, 0, 0), [disk(.19, .1, g, .04), puff(O.star_pts(.12, .062), .035, .04, V('#FFF6DC', .3), (0, -.1, 0), soft=1, step=.012)])


# ---------- 손 ----------
@wear
def d_dumbbell(k):
    grp(k, (FIST[0], FIST[1] - .04, FIST[2]), (0, -10, -14), dumbbell('#3D8BF2', .58, .33))


@wear
def d_bottle(k):
    b, w, o = G('#5A63E0', .18), V('#FFF6E6', .4), V('#FFC93C', .4)
    p = [(0, -.5), (.17, -.5), (.215, -.46), (.22, -.3), (.2, -.05), (.2, .1), (.22, .3), (.2, .42), (.12, .5), (0, .5)]
    grp(k, (FIST[0], FIST[1] - .02, FIST[2] + .16), (0, 6, 0), [
        S.lathe(smooth(p, 70), b), S.lathe([(0, .46), (.15, .46), (.165, .48), (.165, .6), (.14, .63), (0, .63)], w), S.lathe([(0, .62), (.065, .62), (.07, .72), (.05, .75), (0, .75)], o),
        S.lathe([(.2, .33), (.226, .33), (.226, .38), (.2, .38)], w)], 1.12)


@wear
def d_flag(k):
    st, c = V('#FFF1D6', .4), V('#F0473E', .5)
    n, m = 34, 21
    v = []
    for u in np.linspace(0, 1, n):
        for t in np.linspace(-1, 1, m):
            v.append((.05 + .58 * u, .06 * math.sin(u * 6) * u, .98 - .31 * t * (1 - u * .96) + .05 * math.sin(u * 6 + .6) * u))
    f = S.mesh('pen', v, [(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1) for i in range(n - 1) for j in range(m - 1)], c)
    s = f.modifiers.new('s', 'SOLIDIFY'); s.thickness, s.offset = .055, 0
    S.bevel(f, .02, 3)
    grp(k, (FIST[0] - .02, FIST[1] - .02, FIST[2]), (0, 3, 0), [S.tube([(0, 0, -.45), (0, 0, 1.3)], .045, st, smooth=False), S.ball(.085, gold(), (0, 0, 1.36)), f,
                                              S.ball((.09, .06, .09), V('#FFF1D6', .35), (.22, -.04, .98))])


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    draft = '--draft' in sys.argv
    out, *names = a
    names = names or [f'k_{c}{j}' for j in ('', '_joy') for c in SKIN] + list(WEAR)
    for n in names:
        t = time.time(); S.reset(); S.lights(); cam()
        if n.startswith('k_'):
            _, c, *j = n.split('_')
            body(c, bool(j))
        else:
            k = body()
            for o in bpy.context.scene.objects:
                o.is_holdout = o.type == 'MESH'
            WEAR[n](k)
        bpy.context.view_layer.update()
        px = 320 if draft else 640
        S.render(f'{out}/{n}.png', px, px, 20 if draft else 96, autofit=False)
        print('@@', n, round(time.time() - t, 1), flush=True)


if __name__ == '__main__':
    main()
