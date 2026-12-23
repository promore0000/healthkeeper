"""하루 몸 만들기: 노란 비닐 케틀벨 + 검은 무쇠 손잡이 + 짧은 팔다리.
모든 좌표는 '몸 기준'이다(몸 중심이 0, 앞은 -Y, x가 음수면 화면 왼쪽).
몸을 기울여도 발을 땅에 붙이려면 w()로 바깥 좌표를 몸 기준으로 바꿔 쓴다."""
import math
import numpy as np
import bpy
from mathutils import Matrix, Vector, Euler
import studio as S

V = np.array


def _limb(P, pts, rad, n=16):
    """거리와 함께 뿌리에서 얼마나 멀어졌는지(0~1)도 준다"""
    pts = S.spline(pts, n)
    rad = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(rad)), rad)
    d = np.full(P.shape[:-1], 1e9)
    T = np.zeros(P.shape[:-1])
    for i in range(n - 1):
        a, b = pts[i], pts[i + 1]
        ba = b - a
        t = np.clip(((P - a) @ ba) / max(ba @ ba, 1e-9), 0, 1)
        q = np.linalg.norm(P - a - t[..., None] * ba, axis=-1) - (rad[i] + (rad[i + 1] - rad[i]) * t)
        m = q < d
        d = np.where(m, q, d)
        T = np.where(m, (i + t) / (n - 1), T)
    return d, T


class Kipi:
    def __init__(s, color=S.YELLOW, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, belly=0.0, tag='', cheek='#FF8A2A'):
        """rot(도): x=앞뒤(+면 뒤로 젖힘), y=화면에서 시계방향 기울기, z=좌우로 돌아보기. belly: 배 부른 정도"""
        s.color, s.cheek, s.tag, s.belly = color, cheek, tag, belly
        # +y가 화면 오른쪽(시계방향) 기울기, +z가 화면 오른쪽 보기
        R = Euler((math.radians(-rot[0]), math.radians(rot[1]), math.radians(rot[2])), 'XYZ').to_matrix().to_4x4()
        s.B = Matrix.Translation(loc) @ R @ Matrix.Scale(scale, 4)
        s.Bi = s.B.inverted()
        s.root = bpy.data.objects.new('kipi' + tag, None)
        bpy.context.collection.objects.link(s.root)
        s.root.matrix_world = s.B
        s.arms, s.legs, s.nubs = [], [], []
        s.cheeks = True
        s.skin = S.vinyl('skin' + tag, color)
        s.iron = S.mat('iron', '#282B31', .5, spec=.6, coat=.12, coat_rough=.4)
        s.black = S.mat('eye', '#131116', .16, spec=.35)
        s.line = S.mat('line', '#3A1A12', .45)

    # ----- 좌표 -----
    def w(s, x, y, z):
        """바깥 좌표 → 몸 기준"""
        return tuple(s.Bi @ Vector((x, y, z)))

    def add(s, *objs):
        """소품을 몸에 붙인다(몸 기준 좌표로 만든 것)"""
        for o in objs:
            o.parent = s.root
        return objs[0]

    # ----- 몸 -----
    def body(s, P):
        b = s.belly
        d = S.sd_ball(P, (0, 0, .0), (1.08, .95, .95))
        if b:
            d = S.smin(d, S.sd_ball(P, (0, -.22 * b, -.22), (1.03 + .16 * b, .92 + .2 * b, .72 + .06 * b)), .25)
        # 바닥을 살짝 평평하게
        fl = -(P[..., 2] + .8)
        d = -S.smin(-d, -fl, .22)
        for x in (-1, 1):
            h, _ = _limb(P, V([(x * .4, .02, .62), (x * .47, .02, .8), (x * .515, .02, .9)]), [.25, .215, .205], 6)
            d = S.smin(d, h, .1)
        return d

    def hits(s, xz, off=0.0):
        """앞에서 (x,z)들을 바라볼 때 몸 겉면의 점들과 바깥 방향들"""
        xz = np.asarray(xz, float)
        p = np.stack([xz[:, 0], np.full(len(xz), -2.6), xz[:, 1]], -1)
        for _ in range(45):
            p[:, 1] += np.maximum(-.2, s.body(p)) * .85
        n = s.normals(p)
        return p + n * np.reshape(off, (-1, 1)), n

    def hit(s, x, z, off=0.0):
        p, n = s.hits([(x, z)], off)
        return p[0], n[0]

    def normals(s, p):
        e = 1e-3
        n = np.stack([s.body(p + V(d) * e) - s.body(p - V(d) * e) for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], -1)
        return n / np.linalg.norm(n, axis=1)[:, None]

    def ring(s, z, off=0.0, n=72, tilt=0.0, a0=0, a1=360):
        """높이 z에서 몸을 한 바퀴 도는 선(머리띠, 줄자). tilt: 앞쪽이 내려가는 정도"""
        a = np.radians(np.linspace(a0, a1, n, endpoint=(a1 - a0) < 360))
        u = np.stack([np.sin(a), -np.cos(a), 0 * a], -1)
        o = np.stack([0 * a, 0 * a, z - tilt * np.cos(a)], -1)
        r = np.full(n, 2.0)
        for _ in range(45):
            r -= s.body(u * r[:, None] + o) * .85
        p = u * r[:, None] + o
        return p + s.normals(p) * off

    # ----- 팔다리 -----
    def arm(s, side, *pts, hand=.255, r=.18, thumb=None, root=None, w=False):
        """side: 'L'(화면 왼쪽)/'R'. pts: 어깨 다음 점들, 마지막이 손"""
        x = -1 if side == 'L' else 1
        if w:
            pts = [s.w(*p) for p in pts]
        a = V(root or (x * .8, -.08, .1))
        P = V([a, *pts], float)
        s.arms.append((P, [r * 1.2, r, r * 1.02, hand] if len(P) > 2 else [r * 1.2, r * 1.02, hand]))
        if thumb is not None:
            h = P[-1]
            s.nubs.append((h, h + V(thumb, float)))
        return P[-1]

    def leg(s, side, ankle=None, knee=None, toe=(0, -1, 0), up=(0, 0, 1), r=.215, w=False, shoe=True, spread=None):
        """발목 위치와 발끝 방향. w=True면 바깥 좌표"""
        x = -1 if side == 'L' else 1
        ankle = ankle or (x * .4, -.03, -1.12)
        if w:
            ankle = s.w(*ankle)
            knee = s.w(*knee) if knee else None
            R = s.Bi.to_3x3()
            toe, up = R @ Vector(toe), R @ Vector(up)
        hip = V([x * .4, 0, -.62])
        P = V([hip, knee, ankle] if knee else [hip, ankle], float)
        s.legs.append((P, [r * 1.15, r, r * .97]))
        if shoe:
            s.shoe(ankle, toe, up)

    def shoe(s, ankle, toe, up):
        t = Vector(toe).normalized()
        u = Vector(up)
        u = (u - t * u.dot(t)).normalized()
        side = (-t).cross(u)          # 발끝이 -Y일 때 옆이 +X
        M = Matrix((side, -t, u)).transposed().to_4x4()
        M.translation = Vector(ankle)

        def up_f(P):
            d = S.sd_ball(P, (0, -.15, -.05), (.3, .43, .26))
            c, _ = _limb(P, V([(0, .03, -.05), (0, .03, .1)]), [.26, .245], 4)
            d = S.smin(d, c, .1)
            return -S.smin(-d, (P[..., 2] + .16), .03)

        def sole_f(P):
            e = np.linalg.norm((P[..., :2] - V([0, -.13])) / V([.3, .43]), axis=-1)
            d2, h = (e - 1) * .33 + .03, np.abs(P[..., 2] + .185) - .035
            return np.hypot(np.maximum(d2, 0), np.maximum(h, 0)) + np.minimum(np.maximum(d2, h), 0) - .03
        a = S.sdf_mesh(up_f, (-.36, -.62, -.36), (.36, .4, .46), s.iron, .022, 'shoe')
        b = S.sdf_mesh(sole_f, (-.42, -.68, -.36), (.42, .46, .02), S.mat('sole', '#F1EFEA', .5), .022, 'sole')
        for o in (a, b):
            o.parent = s.root
            o.matrix_local = M

    # ----- 얼굴 -----
    def _arc(s, pts, r, m, off=.012):
        q = s.hits(S.spline([(a, 0, b) for a, b in pts], 20)[:, [0, 2]], off)[0]
        return s.add(S.tube(q, r, m, smooth=False, seg=14))

    def _patch(s, poly, m, off=.014):
        """외곽선 안쪽을 몸 겉면을 따라 살짝 도톰하게 채운다"""
        p = S.spline([(a, 0, b) for a, b in poly], 56, True)[:, [0, 2]]
        c = p.mean(0)
        v, f = [], []
        rs = [1, .97, .9, .75, .5, .25, .02]
        for q in rs:
            v += list(s.hits(c + (p - c) * q, off * (1 if q < .97 else (.6 if q < 1 else -.6)))[0])
        n = len(p)
        for i in range(len(rs) - 1):
            for j in range(n):
                f.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        f.append(tuple((len(rs) - 1) * n + j for j in range(n)))
        o = S.mesh('patch', v, f, m)
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        # 바깥(-Y)을 보게 뒤집기
        if sum(q.normal.y * q.calc_area() for q in bm.faces) > 0:
            bmesh.ops.reverse_faces(bm, faces=bm.faces)
        bm.to_mesh(o.data)
        bm.free()
        return s.add(o)

    def eye(s, x, z, kind='open', size=1.0, look=(0, 0)):
        if kind == 'open':
            p, n = s.hit(x, z, .0)
            o = S.ball((.098 * size, .05 * size, .135 * size), s.black, name='eye')
            q = Vector(-n).to_track_quat('Y', 'Z')
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = q
            o.location = p
            s.add(o)
            R = q.to_matrix()
            wm = S.mat('glint', '#FFFFFF', .3, emit=.9)
            for dx, dz, r in ((-.034 + look[0], .05 + look[1], .034), (.032 + look[0] * .6, -.052 + look[1] * .6, .016)):
                dy = -math.sqrt(max(0, 1 - (dx / .098) ** 2 - (dz / .135) ** 2)) * .05
                g = S.ball((r * size, .012 * size, r * size), wm, name='glint')
                g.rotation_mode = 'QUATERNION'
                g.rotation_quaternion = q
                g.location = Vector(p) + R @ Vector((dx * size, dy * size - .001, dz * size))
                s.add(g)
        else:
            a = .115 * size
            sh = {'happy': [(-a, -.045), (-a * .55, .035), (0, .062), (a * .55, .035), (a, -.045)],
                  'closed': [(-a, .03), (-a * .55, -.03), (0, -.05), (a * .55, -.03), (a, .03)],
                  'squeezeL': [(-a * .8, .085), (a * .75, 0), (-a * .8, -.085)],
                  'squeezeR': [(a * .8, .085), (-a * .75, 0), (a * .8, -.085)]}[kind]
            if kind.startswith('sq'):
                for i in (0, 1):
                    s._arc([(x + b, z + c) for b, c in (sh[i], sh[i + 1])], .031 * size, s.black)
            else:
                s._arc([(x + b, z + c) for b, c in sh], .031 * size, s.black)

    def face(s, eyes='open', mouth='smile', cx=0.0, z=.13, gap=.33, size=1.0, brow=None, look=(0, 0), mz=-.17, mw=1.0):
        """eyes: 한 가지 또는 (왼,오). brow: [(왼 기울기, 높이),(오…)] 도(+면 안쪽이 내려감)"""
        e = (eyes, eyes) if isinstance(eyes, str) else eyes
        s.cheek_at = [(cx - gap - .22, z - .2), (cx + gap + .22, z - .2)]
        for x, k in ((-1, e[0]), (1, e[1])):
            if k == 'squeeze':
                k = 'squeezeL' if x < 0 else 'squeezeR'
            s.eye(cx + x * gap, z, k, size, look)
        if brow:
            for x, (ang, h) in zip((-1, 1), brow):
                a = math.radians(ang) * x
                c, d = math.cos(a) * .09, math.sin(a) * .09
                bx, bz = cx + x * gap, z + .23 + h
                s._arc([(bx - c, bz - d), (bx, bz + .018), (bx + c, bz + d)], .027, s.line)
        m, W = z + mz, .15 * mw
        dark, tongue = S.mat('mouth', '#6E1512', .5), S.mat('tongue', '#FF6F61', .45)
        if mouth == 'smile':
            s._arc([(cx - W, m + .035), (cx - W * .5, m - .035), (cx, m - .06), (cx + W * .5, m - .035), (cx + W, m + .035)], .027, s.line)
        elif mouth == 'smirk':
            s._arc([(cx - W * .7, m - .02), (cx, m - .035), (cx + W * .8, m + .03)], .027, s.line)
        elif mouth == 'flat':
            s._arc([(cx - W * .6, m - .01), (cx + W * .6, m - .01)], .027, s.line)
        elif mouth == 'frown':
            s._arc([(cx - W * .7, m - .045), (cx, m + .005), (cx + W * .7, m - .045)], .027, s.line)
        elif mouth == 'wavy':
            s._arc([(cx - W, m - .02), (cx - W * .5, m + .02), (cx, m - .02), (cx + W * .5, m + .02), (cx + W, m - .02)], .026, s.line)
        elif mouth == 'cat':
            for q in (-1, 1):
                s._arc([(cx, m + .01), (cx + q * W * .35, m - .04), (cx + q * W * .8, m - .02), (cx + q * W, m + .03)], .026, s.line)
        elif mouth == 'o':
            s._patch([(cx + .06 * mw * math.sin(t), m - .02 + .07 * mw * math.cos(t)) for t in np.linspace(0, 2 * np.pi, 10, endpoint=False)], dark, .02)
        elif mouth == 'open':
            w = W * 1.12
            top = [(cx - w, m + .06), (cx - w * .5, m + .045), (cx, m + .04), (cx + w * .5, m + .045), (cx + w, m + .06)]
            bot = [(cx + w * .88, m - .055), (cx + w * .45, m - .15), (cx, m - .178), (cx - w * .45, m - .15), (cx - w * .88, m - .055)]
            s._patch(top + bot, dark, .016)
            s._patch([(cx - w * .55, m - .115), (cx, m - .075), (cx + w * .55, m - .115), (cx + w * .33, m - .152), (cx, m - .166), (cx - w * .33, m - .152)], tongue, .026)
        elif mouth == 'teeth':
            w = W * 1.05
            s._patch([(cx - w, m + .045), (cx, m + .05), (cx + w, m + .045), (cx + w * 1.05, m - .02), (cx + w * .85, m - .085),
                      (cx, m - .095), (cx - w * .85, m - .085), (cx - w * 1.05, m - .02)], s.line, .012)
            s._patch([(cx - w * .82, m + .02), (cx, m + .026), (cx + w * .82, m + .02), (cx + w * .84, m - .02), (cx + w * .7, m - .058),
                      (cx, m - .066), (cx - w * .7, m - .058), (cx - w * .84, m - .02)], S.mat('teeth', '#FFFFFF', .35), .022)

    # ----- 마무리 -----
    def handle(s):
        p = [(-.44, .02, .76), (-.525, .02, .96), (-.6, .02, 1.2), (-.55, .02, 1.44), (-.32, .02, 1.57), (0, .02, 1.595),
             (.32, .02, 1.57), (.55, .02, 1.44), (.6, .02, 1.2), (.525, .02, .96), (.44, .02, .76)]
        p = [(x, y, z - .05) for x, y, z in p]
        r = [.18, .18, .178, .18, .185, .188, .185, .18, .178, .18, .18]
        s.add(S.tube(p, r, s.iron, n=80, seg=36, name='handle'))

    def build(s, step=.028):
        def fn(P):
            d = s.body(P)
            for (p, r), k0 in [(a, .13) for a in s.arms] + [(l, .16) for l in s.legs]:
                q, t = _limb(P, p, r)
                # 뿌리에서만 녹아들고, 손끝은 몸에 닿아도 또렷하게 남는다
                k = np.clip(k0 * (1 - t * 1.7), .03, k0)
                d = S.smin(d, q, k)
            for a, b in s.nubs:
                q, _ = _limb(P, V([a, b]), [.13, .1], 4)
                d = S.smin(d, q, .06)
            return d
        pts = np.vstack([V([[-1.3, -1.25, -.95], [1.3, 1.05, 1.3]])] + [p for p, _ in s.arms + s.legs])
        o = S.sdf_mesh(fn, pts.min(0) - .32, pts.max(0) + .32, s.skin, step, 'skin')
        s.add(o)
        sm = o.modifiers.new('sm', 'SMOOTH')   # 격자 자국과 팔의 울퉁불퉁함을 없앤다
        sm.factor, sm.iterations = .5, 10
        # 은은한 볼터치: 꼭짓점 값으로 색을 섞는다
        if s.cheeks and hasattr(s, 'cheek_at'):
            me = o.data
            co = np.empty(len(me.vertices) * 3)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            val = np.zeros(len(co))
            for x, z in s.cheek_at:
                c, _ = s.hit(x, z)
                d = np.linalg.norm((co - c) / V([1.25, 1.25, .85]), axis=1)
                val = np.maximum(val, np.clip(1 - (d / .17) ** 2, 0, 1) ** .8)
            at = me.attributes.new('cheek', 'FLOAT', 'POINT')
            at.data.foreach_set('value', val.astype(np.float32))
            nt = s.skin.node_tree
            if not nt.nodes.get('ck'):
                a = nt.nodes.new('ShaderNodeAttribute')
                a.attribute_name, a.name = 'cheek', 'ck'
                mx = nt.nodes.new('ShaderNodeMix')
                mx.data_type = 'RGBA'
                ml = nt.nodes.new('ShaderNodeMath')
                ml.operation = 'MULTIPLY'
                ml.inputs[1].default_value = .62
                nt.links.new(a.outputs['Fac'], ml.inputs[0])
                nt.links.new(ml.outputs[0], mx.inputs['Factor'])
                mx.inputs['A'].default_value = S.lin(s.color)
                mx.inputs['B'].default_value = S.lin(s.cheek)
                nt.links.new(mx.outputs['Result'], nt.nodes['Principled BSDF'].inputs['Base Color'])
        s.handle()
        return s
