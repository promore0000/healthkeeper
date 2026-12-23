"""물건 3D 그림(o_*.webp). 조명·재질은 studio.py를 같이 쓴다.
실행: nice -n 10 /home/claude/art/v/bin/python art/objects.py [이름 …] [--draft] [--out 폴더]
"""
import math, os, random, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
import numpy as np
import studio as S

ART = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/art')
BIG = {'scale', 'water', 'trophy'}
OBJ = {}


def obj(f):
    OBJ[f.__name__.strip('_')] = f
    return f


# ---------- 재질 ----------
def V(c, rough=.42, **k):
    """무광 비닐. 차가운 색은 살빛 산란이 끼지 않게 산란색을 바꾼다"""
    r, g, b, _ = S.lin(c)
    k.setdefault('sss', .1)
    return S.mat(f'v{c}{rough}{sorted(k.items())}', c, rough, coat=k.pop('coat', .2), coat_rough=.25,
                 sss_tint=(.5, .7, 1) if b > r else (1, .7, .45), **k)


def G(c, rough=.2, **k):
    """유약 바른 그릇, 소스처럼 반짝이는 것"""
    return V(c, rough, coat=.6, **k)


def glass(name, c, alpha=.25, rough=.05):
    """배경이 비치도록 진짜 알파를 쓰는 유리. 옆으로 누운 면일수록 진하다"""
    m = S.mat(name, c, rough, coat=1, coat_rough=.03)
    n, l = m.node_tree.nodes, m.node_tree.links
    w = n.new('ShaderNodeLayerWeight'); w.inputs[0].default_value = .22
    r = n.new('ShaderNodeMapRange'); r.inputs[3].default_value, r.inputs[4].default_value = alpha, .95
    l.new(w.outputs['Facing'], r.inputs[0]); l.new(r.outputs[0], n['Principled BSDF'].inputs['Alpha'])
    return m


def paint(o, fn, rough=.4, coat=.25, sss=.1):
    """꼭짓점마다 색을 칠한다. fn(좌표 N×3) → 선형 RGB N×3"""
    me = o.data
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get('co', co)
    c = np.ones((len(me.vertices), 4)); c[:, :3] = fn(co.reshape(-1, 3))
    a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a.data.foreach_set('color', c.ravel())
    m = S.mat('paint' + o.name, '#FFFFFF', rough, coat=coat, sss=sss)
    t = m.node_tree.nodes.new('ShaderNodeAttribute'); t.attribute_name = 'Col'
    m.node_tree.links.new(t.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    me.materials.clear(); me.materials.append(m)
    return o


def ramp(t, *stops):
    """t(0~1)를 [(위치, 색)…]으로 바꾼다"""
    c = np.array([S.lin(s[1])[:3] for s in stops]); x = [s[0] for s in stops]
    return np.stack([np.interp(t, x, c[:, i]) for i in range(3)], -1)


# ---------- 도형 ----------
def dense(fn, lo, hi, m, step=.03):
    """격자 전체를 한 번에 재는 SDF 메시. 거리값을 흐리게 다듬으려면 격자가 통째로 필요하다"""
    P = np.stack(np.meshgrid(*[np.arange(a, b + step, step) for a, b in zip(lo, hi)], indexing='ij'), -1)
    g = S.openvdb.FloatGrid(step * 4)
    g.copyFromArray(np.clip(fn(P), -step * 4, step * 4).astype(np.float32))
    g.transform = S.openvdb.createLinearTransform(step)
    p, t, q = g.convertToPolygons(0.0, 0.0)
    return S.mesh('sdf', p + np.array(lo), [tuple(x[::-1]) for x in t] + [tuple(x[::-1]) for x in q], m)


def rrect(w, h, r, n=8):
    return [(sx * (w / 2 - r) + r * math.cos(a), sz * (h / 2 - r) + r * math.sin(a))
            for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270))
            for a in np.radians(np.linspace(a0, a0 + 90, n))]


def slab(w, h, d, r, m, edge=.05, loc=(0, 0, 0), rot=(0, 0, 0), flat=False):
    """앞(-Y)을 보는 둥근 판. flat이면 바닥에 눕힌다(앞면이 위)"""
    return S.prism(rrect(w, h, r), d, m, edge, loc, (-90, 0, rot[2]) if flat else rot)


def poly2(pts, X, Z):
    """다각형까지의 부호 있는 거리(안쪽이 음수)"""
    p = np.array(pts, float); d = np.full(X.shape, 9e9); s = np.zeros(X.shape, bool)
    for a, b in zip(p, np.roll(p, -1, 0)):
        e = b - a; wx, wz = X - a[0], Z - a[1]
        t = np.clip((wx * e[0] + wz * e[1]) / max(e @ e, 1e-12), 0, 1)
        d = np.minimum(d, np.hypot(wx - e[0] * t, wz - e[1] * t))
        c = (a[1] > Z) != (b[1] > Z)
        s ^= c & (X < (b[0] - a[0]) * (Z - a[1]) / (b[1] - a[1] + 1e-12) + a[0])
    return np.where(s, -d, d)


def blur(D, n):
    for _ in range(n):
        for ax in (0, -1):
            q = np.concatenate([D.take([0], ax), D, D.take([-1], ax)], ax)
            k = q.shape[ax]
            D = (q.take(range(0, k - 2), ax) + 2 * q.take(range(1, k - 1), ax) + q.take(range(2, k), ax)) / 4
    return D


def puff(pts, T, R, m, loc=(0, 0, 0), rot=(0, 0, 0), step=.022, soft=4, scale=None):
    """XZ 외곽선을 풍선처럼 부풀린다. T 반두께, R 가장자리 둥글기"""
    p = np.array(pts, float); g = .12

    def fn(P):
        X, Z = P[:, 0, :, 0], P[:, 0, :, 2]
        d = blur(poly2(p, X, Z), soft)[:, None, :]
        return np.sqrt(np.maximum(d + R, 0) ** 2 + (P[..., 1] * R / T) ** 2) - R
    o = dense(fn, (p[:, 0].min() - g, -T - g, p[:, 1].min() - g), (p[:, 0].max() + g, T + g, p[:, 1].max() + g), m, step)
    return S.place(o, loc, rot, scale)


def lathe(prof, m, n=70, **k):
    return S.lathe([(max(a, 0), b) for a, b in S.spline(prof, n)], m, **k)


def ring(r, t, m, loc=(0, 0, 0), rot=(0, 0, 0), n=72):
    o = S.tube([(r * math.cos(a), r * math.sin(a), 0) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)], t, m,
               closed=True, smooth=False, seg=16)
    return S.place(o, loc, rot)


def scatter(m, items, seg=(14, 9)):
    """작은 알갱이 여러 개를 한 덩어리로. items: [((rx,ry,rz), 위치, 축 방향)]"""
    a, b = seg
    base = np.array([(math.sin(t) * math.cos(f), math.sin(t) * math.sin(f), math.cos(t))
                     for t in np.linspace(0, math.pi, b) for f in np.linspace(0, 2 * math.pi, a, endpoint=False)])
    fc = np.array([(i * a + j, (i + 1) * a + j, (i + 1) * a + (j + 1) % a, i * a + (j + 1) % a)
                   for i in range(b - 1) for j in range(a)])
    vs, fs = [], []
    for k, (r, loc, ax) in enumerate(items):
        x = np.array(ax, float); x /= np.linalg.norm(x)
        u = np.cross(x, (0, 0, 1) if abs(x[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u)
        vs.append((base * r) @ np.array([x, u, np.cross(x, u)]) + np.array(loc)); fs.append(fc + k * len(base))
    return S.mesh('scatter', np.vstack(vs), np.vstack(fs), m)


AZ = 24    # 카메라가 오른쪽으로 돈 각도


def pose(x=0, y=0, z=0, face=0):
    """지금까지 만든 것을 통째로 돌린다. x가 양수면 윗면이 카메라 쪽으로 기운다. face는 카메라를 똑바로 향해 숙이는 각도"""
    e = bpy.data.objects.new('root', None); bpy.context.collection.objects.link(e)
    for o in list(bpy.context.scene.objects):
        if o is not e and o.parent is None and o.type == 'MESH':
            o.parent = e
    q = lambda a, ax: S.Matrix.Rotation(math.radians(a), 3, ax)
    e.rotation_euler = (q(AZ, 'Z') @ q(face, 'X') @ q(-AZ, 'Z') @ S.Euler([math.radians(a) for a in (x, y, z)]).to_matrix()).to_euler()
    return e


def star_pts(R, r, n=5):
    return [((R if i % 2 == 0 else r) * math.sin(i * math.pi / n), (R if i % 2 == 0 else r) * math.cos(i * math.pi / n))
            for i in range(2 * n)][::-1]


def leaf(L, W, m, loc, rot, ruffle=.0, curl=.35, waves=7, seed=0):
    """잎 한 장. +X로 뻗고 끝이 처진다"""
    nu, nv = 40, 17; v = []
    for i in range(nu):
        u = i / (nu - 1); w = W * math.sin(math.pi * min(1, u * .93 + .07)) ** .6
        for j in range(nv):
            s = j / (nv - 1) * 2 - 1
            v.append((u * L, s * w, curl * L * (u - u * u * 1.3) + .1 * W * s * s + ruffle * abs(s) ** 2.5 * math.sin(waves * 2 * u * math.pi + seed + (2 if s > 0 else 0))))
    f = [(i * nv + j, (i + 1) * nv + j, (i + 1) * nv + j + 1, i * nv + j + 1) for i in range(nu - 1) for j in range(nv - 1)]
    o = S.mesh('leaf', v, f, m)
    k = o.modifiers.new('s', 'SOLIDIFY'); k.thickness = .045
    return S.place(o, loc, rot)


def plate(rim=S.SKY, r=1.25):
    k = r / 1.25
    lathe([(0, 0), (.4 * k, 0), (.8 * k, .02), (1.02 * k, .09), (1.2 * k, .2), (r, .255), (1.2 * k, .27), (1.0 * k, .165), (.8 * k, .1), (.4 * k, .09), (0, .09)], G('#FDFCF9', emit=.1))
    ring(1.215 * k, .042, G(rim), (0, 0, .262))


def yolk(r, loc, m=None):
    return S.ball((r, r, r * .72), m or G('#FFB61A', .16), loc)


def wobble(r, seed, amp=.1, n=60):
    q = random.Random(seed); ph = [q.uniform(0, 6.3) for _ in range(4)]
    return [((r * (1 + amp * sum(math.sin((k + 2) * a + ph[k]) / (k + 1.5) for k in range(4)))) * math.cos(a),
             (r * (1 + amp * sum(math.sin((k + 2) * a + ph[k]) / (k + 1.5) for k in range(4)))) * math.sin(a))
            for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]


# ---------- 끼니 ----------
@obj
def breakfast():
    plate(r=1.12)
    b = [(-.62, -.62), (.62, -.62), (.68, -.5), (.66, .1), (.82, .3), (.8, .58), (.55, .76), (0, .82), (-.55, .76), (-.8, .58), (-.82, .3), (-.66, .1), (-.68, -.5)]
    rot = (-90, 0, -14)
    puff(b, .17, .13, V('#C9752B', .55), (.02, .08, .27), rot)
    puff([(x * .88, z * .88) for x, z in b], .19, .1, V('#FFD995', .7), (.02, .08, .275), rot)
    puff(wobble(.52, 5, .13), .075, .075, G('#FFFFFF', .25), (-.02, .06, .475), rot)
    yolk(.25, (.0, .1, .52))
    for x, y in ((.78, -.5), (.5, -.74)):
        S.ball((.2, .2, .19), G('#EF3B32', .16), (x, y, .32))
        scatter(V('#3E9B3A'), [((.09, .03, .02), (x + .05 * math.cos(a), y + .05 * math.sin(a), .505), (math.cos(a), math.sin(a), .1)) for a in np.arange(5) * 1.257])
    for a, s in ((205, 1), (238, .9)):
        leaf(.5 * s, .22 * s, V('#55B548'), (-.4 * math.cos(math.radians(a - 180)) - .02, -.36 + .02 * s, .18), (0, 0, a), .03, .3, 4)
    pose(face=26)


@obj
def lunch():
    q = random.Random(4)
    lathe([(0, -.72), (.45, -.72), (.5, -.7), (.5, -.6), (.8, -.42), (1.08, -.05), (1.2, .32), (1.22, .37), (1.15, .36), (1.02, .05), (.6, -.2), (0, -.3)], G('#FDFCF9', emit=.1))
    ring(1.195, .045, G(S.SKY), (0, 0, .355))
    ring(1.075, .04, G(S.SKY), (0, 0, -.02))
    S.ball((1.06, 1.06, .42), V('#FFF9EC'), (0, 0, .2))
    kinds = [('#FF8A1E', .045, .5), ('#3C9A38', .055, .42), ('#FFE999', .042, .46), ('#8D4A2B', .07, .3), ('#A5DB5B', .055, .4), ('#E8342B', .07, .34)]
    H = lambda r: .2 + .5 * math.sqrt(max(0, 1 - (r / 1.13) ** 2))
    for k, (c, t, L) in enumerate(kinds):
        m = V(c, .35)
        for i in range(46):
            a = math.radians(k * 60 + 6 + q.uniform(0, 50)); r = .42 + .56 * q.random()
            d = math.radians(k * 60 + 30 + q.uniform(-28, 28))      # 재료마다 결을 맞춘다
            p = []
            for s in (-.5, 0, .5):
                x = r * math.cos(a) + s * L * math.cos(d); y = r * math.sin(a) + s * L * math.sin(d)
                h = math.hypot(x, y)
                if h > 1.04:
                    x, y, h = x / h * 1.04, y / h * 1.04, 1.04
                p.append((x, y, H(h) + q.uniform(-.03, .06) + (.03 if s == 0 else 0)))
            S.tube(p, t * q.uniform(.85, 1.1), m, n=8, seg=10)
    puff(wobble(.46, 9, .11), .07, .07, G('#FFFFFF', .25), (0, -.02, .74), (-90, 0, 0))
    yolk(.24, (0, -.02, .8))
    scatter(V('#FFF3CF'), [((.04, .024, .02), (r * math.cos(a), r * math.sin(a), H(r) + .1), (math.cos(a * 3), math.sin(a * 3), 0)) for r, a in [(q.uniform(.5, .95), q.uniform(0, 6.28)) for _ in range(22)]])
    pose(face=24)


@obj
def dinner():
    # 나무 받침, 뚝배기, 붉은 찌개, 두부·파·달걀, 김
    lathe([(0, -.86), (1.0, -.86), (1.12, -.82), (1.14, -.74), (1.08, -.7), (.8, -.69), (0, -.69)], V('#F3C98A', .5))
    lathe([(0, -.68), (.62, -.68), (.74, -.62), (.98, -.3), (1.08, .1), (1.1, .3), (1.16, .36), (1.17, .47), (1.1, .52), (1.02, .47), (.98, .3), (.9, .2), (0, .2)], V('#54382E', .32, coat=.5))
    for s in (-1, 1):
        S.tube([(s * 1.06, -.2, .2), (s * 1.27, -.12, .23), (s * 1.27, .12, .23), (s * 1.06, .2, .2)], .085, V('#54382E', .32, coat=.5))
    S.lathe([(0, .33), (.6, .33), (1.02, .32)], G('#EE4720', .12))
    q = random.Random(3)
    for x, y, a, s in ((-.42, .28, 20, 1), (.1, .5, 50, .95), (-.5, -.28, -15, .92), (.52, .22, 5, .9)):
        S.rbox((.38 * s, .38 * s, .3), .07, V('#FFFBEF', .4), (x, y, .43), (q.uniform(-10, 10), q.uniform(-10, 10), a))
    yolk(.27, (.08, -.2, .36))
    for x, y in ((.45, -.42), (-.1, .1), (.72, -.1), (-.22, -.6), (-.78, .02), (.35, .0), (.2, -.66), (-.15, .72), (.55, .6)):
        ring(.085, .042, G('#4FB63C', .25), (x, y, .4), (q.uniform(-25, 25), q.uniform(-25, 25), 0), 24)
    for x, y in ((.62, -.62), (-.68, -.55), (-.12, -.42)):
        ring(.07, .04, G('#C81E1E', .2), (x, y, .38), (20, -10, 0), 24)
    m = V('#EDF2FA', .7, emit=.1)
    for x, y, h, p in ((-.42, .2, 1.0, 0), (.05, .3, 1.28, 1), (.5, .2, .95, 0)):
        w = .13 * (1 if p else -1)
        S.tube([(x, y, .78), (x + w, y, .78 + h * .28), (x - w, y, .78 + h * .62), (x + w * .5, y, .78 + h)], [.05, .1, .095, .03], m)
    pose(face=18)


@obj
def snack():
    o = lathe([(0, .5), (.1, .6), (.3, .77), (.58, .77), (.84, .5), (.92, .1), (.82, -.35), (.58, -.72), (.36, -.84), (.16, -.8), (0, -.72)], None, 90, loc=(-.28, .25, 0))
    paint(o, lambda c: ramp(np.clip(.5 + .28 * c[:, 2] + .35 * c[:, 0] - .2 * c[:, 1], 0, 1), (0, '#6FC23A'), (.55, '#9BDD4A'), (1, '#CFF06A')), .22, .6)
    S.tube([(-.28, .25, .5), (-.25, .25, .8), (-.13, .25, 1.05)], [.045, .045, .065], V('#7A4A2A'))
    leaf(.62, .2, V('#2F9A48', .35), (-.23, .24, .84), (18, -14, 8), 0, .3)
    q = random.Random(8)
    a = (62, 0, 16)
    o = puff(wobble(.62, 3, .035), .17, .17, V('#E8A95A', .65), (.6, -.62, -.24), (a[0] - 90, 0, a[2]))
    R = S.Euler([math.radians(v) for v in (a[0] - 90, 0, a[2])]).to_matrix()
    for x, z, r in ((-.28, .2, .11), (.12, .33, .1), (.32, .02, .115), (-.02, -.02, .12), (-.34, -.16, .09), (.12, -.34, .11), (-.13, -.38, .07), (.36, .28, .06), (-.08, .44, .06)):
        p = R @ S.Vector((x, -.155, z)) + S.Vector((.6, -.62, -.24))
        S.ball((r, r * .55, r), G('#5A2E1C', .3), p, (a[0] - 90, 0, a[2]))


@obj
def rice():
    q = random.Random(2); c = '#5B8DEF'
    lathe([(0, -.85), (.42, -.85), (.5, -.82), (.48, -.66), (.78, -.5), (1.02, -.15), (1.1, .2), (1.13, .26), (1.08, .27), (.98, .1), (0, -.1)], G(c))
    ring(1.105, .042, G('#FFFFFF'), (0, 0, .25))
    S.ball((1.0, 1.0, .8), V('#FFFFFF', .6), (0, 0, .2))
    it = []
    for i in range(620):
        z = q.uniform(.0, 1); a = i * 2.39996; r = math.sqrt(1 - z * z)
        n = np.array((r * math.cos(a), r * math.sin(a), z)); t = np.cross(n, (q.uniform(-1, 1), q.uniform(-1, 1), q.uniform(-1, 1)))
        k = 1.0 + q.uniform(-.01, .035)
        it.append(((.112, .054, .054), n * (1.0 * k, 1.0 * k, .8 * k) + (0, 0, .2), t + n * q.uniform(-.45, .45)))
    scatter(V('#FFFDF6', .35, coat=.35, sss=.25), it)
    pose(face=6)


@obj
def chicken():
    mt = lambda P: S.smin(S.sd_ball(P, (0, 0, -.42), (.78, .7, .74)), S.sd_limb(P, [(0, 0, -.2), (.02, 0, .35), (.02, 0, .8)], [.55, .36, .2]), .3)
    def fn(P):
        X, Y, Z = P[..., 0], P[..., 1], P[..., 2]
        return mt(P) + .012 * np.sin(7 * X + 2) * np.sin(6 * Y + 1) * np.sin(7 * Z)
    o = dense(fn, (-1, -.9, -1.35), (1, .9, 1.15), None, .03)
    paint(o, lambda c: ramp(np.clip(.52 - .42 * c[:, 2] + .12 * np.sin(5 * c[:, 0] + 1) * np.sin(4 * c[:, 2]) + .1 * c[:, 0], 0, 1), (0, '#A4460F'), (.35, '#E07A1C'), (.75, '#FBA937'), (1, '#FFC25A')), .24, .7, .12)
    bn = lambda P: S.smin(S.smin(S.sd_limb(P, [(.02, 0, .6), (.02, 0, 1.42)], .125), S.sd_ball(P, (-.15, 0, 1.52), .2), .08), S.sd_ball(P, (.2, 0, 1.52), .2), .08)
    dense(bn, (-.5, -.4, .5), (.6, .4, 1.85), V('#FFF6E4', .35), .025)
    pose(0, 42, 10)


@obj
def avocado():
    base = lambda P: S.smin(S.sd_ball(P, (0, 0, -.32), .84), S.sd_ball(P, (0, 0, .62), .42), .75)
    sm = lambda a, b, k: -S.smin(-a, -b, k)
    dense(lambda P: sm(base(P), -P[..., 1], .07), (-1.1, -.15, -1.4), (1.1, 1.1, 1.3), V('#2F6B2F', .45), .03)
    o = dense(lambda P: sm(base(P) + .085, -P[..., 1] - .045, .05), (-1.1, -.2, -1.4), (1.1, .4, 1.3), None, .025)
    paint(o, lambda c: ramp(np.clip(-base(c * (1, 0, 1)) / .5, 0, 1), (0, '#6FAE35'), (.24, '#9CCB47'), (.5, '#DDE67A'), (1, '#FBF3A6')), .4, .3)
    S.ball((.43, .4, .43), G('#9A5528', .25), (0, -.1, -.34))
    pose(-6, 14, 6)


@obj
def salad():
    q = random.Random(11)
    lathe([(0, -.78), (.42, -.78), (.5, -.75), (.82, -.5), (1.04, -.12), (1.12, .22), (1.13, .28), (1.05, .28), (.95, .05), (0, -.1)], V('#E9B06C', .4))
    ring(1.09, .05, V('#F8D6A0', .4), (0, 0, .26))
    S.ball((.95, .95, .3), V('#3F9A3B'), (0, 0, .15))
    gs = [V('#5DBB45', .4), V('#8FD653', .4), V('#3E9F3F', .4)]
    for i in range(12):
        a = i * 30 + q.uniform(-6, 6)
        leaf(.95, .42, gs[i % 3], (.35 * math.cos(math.radians(a)), .35 * math.sin(math.radians(a)), .22), (0, -22 - q.uniform(0, 12), a), .085, .45, 5, i)
    for i in range(7):
        a = i * 51 + 20
        leaf(.72, .36, gs[(i + 1) % 3], (.05 * math.cos(math.radians(a)), .05 * math.sin(math.radians(a)), .4), (0, -38, a), .08, .4, 5, i * 2)
    for x, y, z in ((-.5, -.5, .62), (.15, -.72, .58), (.6, .25, .72)):
        S.ball(.23, G('#EF3B32', .15), (x, y, z))
    # 반으로 자른 삶은 달걀과 오이
    S.ball((.3, .24, .17), G('#FFFFFF', .3), (.52, -.3, .72), (26, 14, 20)); S.ball((.15, .15, .1), V('#FFB61A'), (.55, -.35, .84), (26, 14, 20))
    for x, y, z, a in ((-.28, .1, .86, -14), (-.62, .12, .74, -28)):
        S.place(lathe([(0, -.04), (.2, -.04), (.25, 0), (.2, .04), (0, .04)], V('#4FA63E'), 30), (x, y, z), (30, a, 0))
        S.place(lathe([(0, -.05), (.17, -.05), (.2, 0), (.17, .05), (0, .05)], V('#DDF3A6'), 30), (x, y, z), (30, a, 0))
    pose(face=12)


# ---------- 몸·물 ----------
@obj
def scale():
    slab(2.0, 2.0, .2, .5, V('#F0A98A', .5), .07, (0, 0, -.17), flat=True)
    slab(2.1, 2.1, .3, .54, V('#FFF7E8', .35), .13, flat=True)
    # 계기판: 윗부분이 둥근 창
    arc = [(.66 * math.cos(a), .6 * math.sin(a)) for a in np.linspace(.12, math.pi - .12, 40)]
    win = S.spline([(.6, 0), *arc[::6], (-.6, 0)], 60)
    pts = [(x, z - .3) for x, z in win]
    puff([(x * 1.13, (z + .02) * 1.13 - .0) for x, z in pts], .06, .06, V('#F1D9B4', .4), (0, .52, .15), (-90, 0, 0), soft=2)
    puff(pts, .06, .04, G('#2B3050', .2), (0, .52, .17), (-90, 0, 0), soft=2)
    w = V('#FFFFFF', .4, emit=.2)
    for i, d in enumerate(np.linspace(22, 158, 9)):
        a = math.radians(d); r0 = .37 if i % 2 == 0 else .42
        S.tube([(r0 * math.cos(a) * 1.08, .24 + r0 * math.sin(a), .235), (.5 * math.cos(a) * 1.08, .24 + .5 * math.sin(a), .235)], .022 if i % 2 == 0 else .015, w)
    a = math.radians(68)
    S.tube([(0, .28, .25), (.41 * math.cos(a), .28 + .41 * math.sin(a), .25)], [.06, .025], V(S.ORANGE, .35, emit=.15))
    S.ball((.1, .1, .05), V(S.ORANGE, .35, emit=.15), (0, .28, .24))
    # 발 놓는 자리
    pm = V('#F0C99E', .6)
    for s in (-1, 1):
        f = S.spline([(-.02, .2), (.16, .14), (.2, -.04), (.13, -.24), (.13, -.44), (.02, -.56), (-.1, -.46), (-.1, -.24), (-.19, -.02), (-.17, .13)], 60, True)
        k = S.Euler((0, 0, math.radians(-s * 7))).to_matrix()
        puff([(-s * x, z) for x, z in f][::-s], .035, .035, pm, (s * .4, -.38, .15), (-90, 0, -s * 7), soft=2)
        for x, z, t in ((.19, .3, .085), (.055, .37, .06), (-.055, .355, .054), (-.15, .31, .048), (-.225, .235, .042)):
            v = k @ S.Vector((-s * x, z, 0))
            S.ball((t, t * 1.12, .035), pm, (s * .4 + v.x, -.38 + v.y, .15))
    pose(38, 0, 6)


@obj
def water():
    # 물이 잔 벽까지 꽉 차고, 물 위쪽 벽만 비친다(뿌옇게 겹치지 않게)
    R = lambda z: .66 + .16 * (z + .9) / 1.9
    pr = [(0, -.84), (.45, -.84), (.6, -.83), (.655, -.76)] + [(R(z), z) for z in np.linspace(-.6, .3, 10)]
    o = lathe(pr + [(R(.36) - .02, .365), (R(.36) - .1, .345), (0, .34)], None, 110)
    paint(o, lambda c: np.where((c[:, 2] > .335)[:, None], ramp(np.hypot(c[:, 0], c[:, 1]) / .8, (0, '#A6E4FF'), (.8, '#94DCFF'), (1, '#D6F4FF')),
                                ramp(np.clip((c[:, 2] + .8) / 1.15, 0, 1), (0, '#1C80F2'), (.55, '#36A6FF'), (1, '#6CCBFF'))), .14, .4, .05)
    lathe([(R(z), z) for z in np.linspace(.33, .92, 10)], glass('glass', '#D6EFFF', .22), 60)
    ring(R(.93) - .02, .05, G('#EAF8FF', .1), (0, 0, .94))
    lathe([(0, -.99), (.5, -.99), (.63, -.94), (.655, -.86), (.6, -.82), (0, -.82)], G('#BFE6FF', .1), 40)
    # 유리에 비친 창문 빛
    w = V('#FFFFFF', .3, emit=.5)
    for a, z0, z1, t in ((-128, -.55, .62, .045), (-112, .1, .62, .03)):
        a = math.radians(a)
        S.tube([((R(z) + .01) * math.cos(a), (R(z) + .01) * math.sin(a), z) for z in np.linspace(z0, z1, 6)], t, w, flat=(.35, 1), n=20)
    # 얼음과 물방울
    S.rbox((.42, .42, .42), .09, G('#E4F7FF', .1), (.2, -.16, .42), (24, 18, 20)); S.rbox((.36, .36, .36), .08, G('#D6F1FF', .1), (-.28, .1, .4), (-14, 26, 50))
    pose(8, 0, 0)


@obj
def pill():
    def cap(a, b, loc, rot, L=.62, r=.4):
        half = [(0, -L - r)] + [(r * math.sin(t), -L - r * math.cos(t)) for t in np.linspace(.15, math.pi / 2, 12)] + [(r, 0), (0, 0)]
        S.lathe(half, G(a, .18), loc, rot)
        S.lathe([(x * 1.035, -z * .98) for x, z in half], G(b, .18), loc, rot)
    cap('#FFFDF6', '#FF5A4F', (-.3, .3, .42), (0, 58, 0))
    cap('#FFFDF6', '#34B27A', (.34, -.4, -.45), (0, 116, 22))


# ---------- 운동 ----------
@obj
def dumbbell():
    S.tube([(-1, 0, 0), (1, 0, 0)], .17, S.mat('steel', '#E4E8EE', .25, metal=.35, coat=.5), smooth=False)
    for i in range(5):
        S.place(ring(.172, .02, V('#B8C0CC'), n=40), ((i - 2) * .13, 0, 0), (0, 90, 0))
    disc = lambda r, w, c, x: S.place(S.bevel(S.lathe([(0, -w / 2), (r, -w / 2), (r, w / 2), (0, w / 2)], V(c, .38)), .085, 6), (x, 0, 0), (0, 90, 0))
    for s in (-1, 1):
        disc(.78, .34, '#3E7BF2', s * .74); disc(.56, .3, '#76ABFF', s * 1.05)
        disc(.2, .2, '#FFC93C', s * 1.2)
    pose(0, -30, -8)


@obj
def shoe():
    # 앞코와 뒤꿈치는 타원으로 닫는다
    cl = lambda x: np.sqrt(np.clip(1 - (np.maximum(-.72 - x, 0) / .56) ** 2.3 - (np.maximum(x - .74, 0) / .4) ** 3, 0, 1))
    W = lambda x: np.interp(x, [-1.3, -.72, -.35, 0, .35, 1.2], [.49, .49, .47, .41, .37, .37]) * cl(x)
    H = lambda x: np.interp(x, [-1.3, -.8, -.45, -.1, .25, .7, 1.2], [.5, .52, .66, .88, 1.03, 1.05, 1.16]) * np.clip(cl(x), .02, 1) ** .7
    def up(P):
        X, Y, Z = P[..., 0], P[..., 1], P[..., 2]
        w, h = np.maximum(W(X), .04), H(X)
        lean = 1 - .28 * np.clip(Z / 1.1, 0, 1)      # 위로 갈수록 좁아진다
        d = ((np.abs(Y) / (w * lean)) ** 2.4 + (np.clip(Z, 0, 9) / h) ** 2.6) ** (1 / 2.5)
        return np.maximum(np.maximum((d - 1) * .33, -Z - .02), np.maximum(-1.27 - X, X - 1.13))
    hole = lambda P: S.sd_ball(P, (.6, 0, 1.12), (.42, .215, .5))
    sm = lambda a, b, k: -S.smin(-a, -b, k)
    red = V('#FF5B4D', .5)
    dense(lambda P: sm(blur(up(P), 3), -hole(P), .07), (-1.4, -.62, -.1), (1.28, .62, 1.35), red, .025)
    S.ball((.4, .2, .3), V('#8E1F25', .7), (.6, 0, .82))
    # 밑창
    out = [(x, W(x) + .05) for x in -.07 + 1.2 * np.sin(np.linspace(-1.55, 1.55, 60))]; out = out + [(x, -y) for x, y in out[::-1]]
    puff(out, .17, .09, V('#FFFDF7', .4), (0, 0, -.07), (90, 0, 0), soft=6)
    puff([(x * .985 - .005, y * .98) for x, y in out], .07, .05, V('#FFC93C', .5), (0, 0, -.25), (90, 0, 0), soft=6)
    # 혀와 끈
    S.tube([(-.12, 0, .84), (.06, 0, 1.04), (.17, 0, 1.2)], [.2, .25, .24], V('#FF8A7E', .5), flat=(1, .3))
    w = V('#FFFFFF', .45)
    for i, x in enumerate((-.5, -.33, -.16, .01)):
        h = H(x); y = W(x) * .62
        S.tube([(x + .05, -y, h * .84), (x - .01, -y * .5, h * 1.0), (x - .03, 0, h * 1.05), (x - .01, y * .5, h * 1.0), (x + .05, y, h * .84)], .05, w, n=30)
    # 옆면 장식과 뒤꿈치
    for s in (-1, 1):
        S.tube([(-.42, s * .435, .2), (-.1, s * .41, .32), (.3, s * .365, .52), (.55, s * .34, .74)], [.05, .075, .07, .03], w, flat=(1, .35))
    S.ball((.13, .22, .24), V('#FFC93C', .5), (1.0, 0, .62))
    pose(4, 0, 32)


@obj
def trophy():
    g = S.mat('gold', '#FFC933', .22, coat=.6, coat_rough=.12, metal=.08, sss=.08)
    lathe([(0, -.28), (.16, -.26), (.42, -.12), (.66, .2), (.76, .65), (.79, 1.02), (.84, 1.08), (.8, 1.14), (.72, 1.08), (.66, .7), (.4, .1), (0, 0)], g, 90)
    lathe([(0, -.2), (.14, -.24), (.12, -.45), (.17, -.62), (.4, -.72), (.42, -.8), (0, -.8)], g, 50)
    ring(.17, .055, g, (0, 0, -.3))
    for s in (-1, 1):
        S.tube([(s * .7, 0, .88), (s * 1.0, 0, .95), (s * 1.2, 0, .68), (s * 1.02, 0, .3), (s * .56, 0, .1)], [.085, .095, .1, .095, .08], g)
    S.bevel(S.lathe([(0, -1.2), (.62, -1.2), (.56, -.8), (0, -.8)], V('#4B57B8', .35)), .06, 5)
    slab(.5, .2, .06, .07, g, .02, (0, -.6, -1.0), (-8, 0, 0))
    puff(star_pts(.36, .19), .1, .1, V('#FFF6DC', .3), (0, -.71, .56), (-8, 0, 0), soft=3)
    pose(4, 0, 8)


# ---------- 도구 ----------
@obj
def cam():
    S.rbox((2.2, .8, 1.42), .28, V('#FFF8EC', .4), (0, 0, 0))
    slab(2.24, .74, .84, .1, V('#3F4C8F', .55), .05, (0, 0, -.12))
    S.rbox((.86, .6, .4), .15, V('#FFF8EC', .4), (0, 0, .76))
    S.lathe([(0, -.1), (.2, -.1), (.2, .1), (0, .1)], V('#FF5B4D', .35), (.76, 0, .78)); S.rbox((.34, .34, .14), .06, V('#FFC93C', .35), (-.76, 0, .76))
    L = (90, 0, 0)
    S.bevel(S.lathe([(0, 0), (.62, 0), (.62, .3), (0, .3)], V('#FFF8EC', .35), (0, -.38, -.08), L), .08)
    S.bevel(S.lathe([(0, 0), (.52, 0), (.52, .26), (0, .26)], V('#23262E', .3), (0, -.6, -.08), L), .06)
    ring(.44, .035, V('#8D95A5', .3), (0, -.86, -.08), L)
    S.ball((.38, .16, .38), G('#2F8DE8', .08), (0, -.84, -.08)); S.ball((.2, .1, .2), G('#0F2F6B', .08), (0, -.94, -.08))
    S.ball((.085, .03, .085), V('#FFFFFF', .3, emit=.7), (-.14, -1.0, .06))
    slab(.36, .2, .08, .06, G('#FFE9A8', .15), .03, (.76, -.4, .44))
    pose(4, -5, 2)


@obj
def note():
    slab(1.62, 2.1, .2, .24, V('#3E8DF0', .4), .07)
    slab(1.34, 1.74, .1, .12, V('#FFFFFF', .6), .03, (0, -.1, -.08))
    S.tube([(-.36, -.2, .18), (-.1, -.2, -.1), (.4, -.2, .48)], .095, V('#23B26B', .35), smooth=False)
    for z, w in ((-.38, .84), (-.64, .56)):
        S.tube([(-.42, -.155, z), (-.42 + w, -.155, z)], .05, V('#B9C6D9', .5), flat=(1, .5))
    S.rbox((.78, .26, .26), .1, V('#FFC93C', .35), (0, -.1, .94)); S.rbox((.4, .24, .3), .11, V('#FFC93C', .35), (0, -.08, 1.1))
    S.ball((.07, .04, .07), V('#3F4C8F', .4), (0, -.21, 1.1))
    pose(6, -8, 0)


@obj
def bell():
    g = S.mat('bell', '#FFC224', .26, coat=.6, coat_rough=.12, metal=.12, sss=.08)
    S.ball(.3, V('#F0473E', .35), (0, 0, -1.12))
    lathe([(0, .92), (.3, .86), (.56, .62), (.65, .25), (.7, -.15), (.84, -.46), (1.0, -.62), (1.03, -.76), (.94, -.83), (.7, -.8), (0, -.78)], g, 90)
    ring(.985, .08, S.mat('bell2', '#F5A30A', .3, coat=.5, metal=.1), (0, 0, -.72))
    S.place(ring(.17, .075, g, n=40), (0, 0, 1.05), (90, 0, 0))
    pose(-10, 15, 0)


@obj
def calendar():
    S.rbox((2.0, .5, 1.86), .22, V('#FFFFFF', .45), (0, 0, -.06))
    slab(2.04, .62, .55, .22, V('#FF5B4D', .4), .07, (0, 0, .66)); S.rbox((2.035, .54, .3), .03, V('#FF5B4D', .4), (0, 0, .49))
    for x in (-.5, .5):
        S.tube([(x, -.2, .78), (x, -.2, 1.16)], .085, V('#3F4C8F', .35), smooth=False)
    for r in range(3):
        for c in range(4):
            if (r, c) != (1, 2):
                slab(.27, .24, .07, .07, V('#C9D3E2', .5), .025, (-.63 + c * .42, -.25, .08 - r * .37))
    slab(.42, .38, .12, .12, V(S.ORANGE, .35), .04, (.21, -.27, -.29))
    S.tube([(.11, -.35, -.29), (.18, -.35, -.36), (.32, -.35, -.21)], .034, V('#FFFFFF', .4), smooth=False)
    pose(6, -5, 0)


@obj
def moon():
    n = 60; R = 1.05; pts = []
    a0 = math.radians(52)
    # 바깥 원과 안쪽 원 사이의 초승달
    c = np.array((.5, .28)); r = .82
    A = [np.array((R * math.cos(t), R * math.sin(t))) for t in np.linspace(0, 2 * math.pi, 240)]
    out = [p for p in A if np.linalg.norm(p - c) > r]
    ang = sorted(((math.atan2(p[1], p[0]) - .51) % (2 * math.pi)) for p in out)
    o = [(R * math.cos(t + .51), R * math.sin(t + .51)) for t in ang]
    i0 = math.atan2(o[-1][1] - c[1], o[-1][0] - c[0]); i1 = math.atan2(o[0][1] - c[1], o[0][0] - c[0])
    i0 %= 2 * math.pi; i1 %= 2 * math.pi
    if i1 > i0: i1 -= 2 * math.pi
    pts = o + [(c[0] + r * math.cos(t), c[1] + r * math.sin(t)) for t in np.linspace(i0, i1, 50)[1:-1]]
    puff(pts, .34, .36, S.vinyl('moon', '#FFD24A'), soft=5)
    puff(star_pts(.36, .19), .15, .16, V('#FFF3C4', .35), (.6, -.05, .42), (0, 12, 0), soft=4)
    pose(0, 0, 10)


@obj
def fire():
    f = S.spline([(0, -1.12), (.52, -1.0), (.84, -.55), (.8, -.02), (.58, .3), (.5, .02), (.3, .1), (.34, .55), (.12, 1.0), (-.12, 1.28), (-.14, .85), (-.4, .42), (-.78, .02), (-.88, -.5), (-.55, -1.0)], 140, True)
    o = puff(f, .42, .45, None, soft=5)
    paint(o, lambda c: ramp(np.clip((c[:, 2] + 1.1) / 2.2, 0, 1), (0, '#FF5A1F'), (.5, '#FA3E22'), (1, '#E8261F')), .35, .4, .15)
    i = S.spline([(0, -.98), (.36, -.86), (.5, -.52), (.36, -.2), (.2, -.32), (.02, .2), (-.12, .3), (-.2, -.02), (-.46, -.32), (-.48, -.7), (-.3, -.92)], 100, True)
    o = puff(i, .2, .24, None, (.02, -.36, -.03), soft=4)
    paint(o, lambda c: ramp(np.clip((c[:, 2] + 1) / 1.2, 0, 1), (0, '#FFF0A0'), (.5, '#FFD93B'), (1, '#FFB21F')), .35, .4, .15)
    pose(0, 0, 14)


@obj
def chat():
    b = rrect(2.1, 1.5, .62, 14)
    # 왼쪽 아래 꼬리를 외곽선에 끼운다
    b = [p for p in b if not (-.72 < p[0] < -.2 and p[1] < -.7)]
    k = min(range(len(b)), key=lambda j: abs(b[j][0] + .45) + (9 if b[j][1] > -.5 else 0))
    b = b[:k + 1] + [(-.62, -.74), (-.72, -1.12), (-.2, -.75)] + b[k + 1:] if b[k][0] < b[k + 1][0] else b
    puff(b, .4, .34, V('#3F9BF5', .36, coat=.35), soft=4)
    for x in (-.5, 0, .5):
        S.ball((.165, .12, .165), V('#FFFFFF', .35), (x, -.38, 0))
    pose(4, -6, 6)


@obj
def chart():
    slab(2.2, 1.0, .2, .24, V('#EDF1F7', .45), .07, (0, 0, -.98), flat=True)
    for x, h, c in ((-.66, .78, '#FFC93C'), (0, 1.3, '#2FBF7F'), (.66, 1.9, '#FF5B4D')):
        S.rbox((.5, .5, h), .13, V(c, .36), (x, 0, -.9 + h / 2))
    pose(6, 0, 4)


@obj
def pencil():
    sh = lambda o: S.bevel(o, .04, 4)
    hx = lambda z0, z1, r0, r1, c: sh(S.lathe([(0, z0), (r0, z0), (r1, z1), (0, z1)], V(c, .36), seg=6))
    y = '#FFC224'
    hx(-.75, .85, .3, .3, y)
    S.lathe([(0, -1.27), (.13, -1.2), (.3, -.74), (0, -.74)], V('#FFE0B2', .6))
    S.lathe([(0, -1.45), (.035, -1.43), (.145, -1.16), (0, -1.16)], V('#30343D', .35))
    S.bevel(S.lathe([(0, .84), (.31, .84), (.31, 1.14), (0, 1.14)], S.mat('fer', '#DDE3EB', .25, metal=.4, coat=.4)), .03)
    for z in (.93, 1.05):
        ring(.31, .025, V('#AEB8C6', .3), (0, 0, z))
    S.bevel(S.lathe([(0, 1.12), (.29, 1.12), (.29, 1.48), (0, 1.48)], V('#FF7F8E', .45)), .11, 6)
    pose(0, 42, 0)


@obj
def search():
    S.place(ring(.78, .15, V('#FF5B4D', .35)), (0, 0, .35), (90, 0, 0))
    S.ball((.72, .13, .72), G('#A9DDFF', .1), (0, 0, .35))
    S.tube([(-.42, -.1, .55), (-.28, -.1, .78), (-.05, -.1, .88)], .06, V('#FFFFFF', .3, emit=.4), flat=(1, .4))
    S.tube([(0, 0, -.55), (0, 0, -.8)], .12, V('#DDE3EB', .3), smooth=False)
    S.tube([(0, 0, -.86), (0, 0, -1.55)], [.22, .27], V('#FFC224', .36), smooth=False)
    pose(0, -42, 6)


@obj
def heart():
    t = np.linspace(0, 2 * math.pi, 120, endpoint=False)
    p = [(16 * math.sin(a) ** 3 / 16, (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16.5) for a in t][::-1]
    puff(p, .46, .5, G('#F5414A', .26, sss=.15), soft=6)
    pose(0, -8, 8)


@obj
def people():
    def man(x, y, s, c, h):
        body = lambda P: np.maximum(S.sd_ball(P, (0, 0, -.62), (.74, .56, .92)), -P[..., 2] - .82)
        S.place(dense(lambda P: blur(body(P), 3), (-.9, -.7, -1), (.9, .7, .5), V(c, .4), .03), (x, y, 0), (0, 0, 0), s)
        S.ball(.44 * s, V(h, .4, sss=.2), (x, y, .62 * s))
    man(.52, .42, .92, '#3FB980', '#FFE0BE')
    man(-.42, -.2, 1.0, '#3E8DF0', '#FFD0A1')


@obj
def star():
    puff(star_pts(1.15, .62), .42, .48, S.vinyl('star', '#FFC629'), soft=7)
    pose(0, -8, 8)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    out = ART
    if '--out' in sys.argv:
        out = sys.argv[sys.argv.index('--out') + 1]; a.remove(out)
    draft = '--draft' in sys.argv
    for n in a or OBJ:
        t = time.time(); S.reset(); S.lights()
        try:
            OBJ[n]()
        except Exception:
            import traceback; traceback.print_exc(); continue
        S.camera(24, AZ)
        px = (300 if draft else 640 if n in BIG else 320)
        if n == 'water':     # 비치는 벽의 알파는 노이즈 제거가 안 되니 표본을 늘린다
            bpy.context.scene.cycles.use_adaptive_sampling = False
        S.render(f'{out}/o_{n}.webp', px, px, 24 if draft else 160 if n == 'water' else 64, .9)
        print('@@', n, round(time.time() - t, 1), flush=True)


if __name__ == '__main__':
    main()
