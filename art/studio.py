"""하루·물건 그림이 함께 쓰는 스튜디오(조명, 재질, 기본 도형, 렌더).
실행: nice -n 10 /home/claude/art/v/bin/python <스크립트>
좌표: 위 +Z, 카메라는 -Y 쪽에서 +Y를 본다(물건의 앞면 = -Y). 크기는 지름 2 안팎.

    import studio as S
    S.reset(); S.lights()
    S.rbox((1.2,.3,1.6), .15, S.mat('red', S.RED))
    S.render('/path/o_x.webp', 512, 512)     # 자동으로 화면에 꽉 차게 맞춘다
"""
import math
import bpy
import numpy as np
from mathutils import Vector, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view

bpy.utils.expose_bundled_modules()
import openvdb  # noqa: E402

# 함께 쓰는 색
YELLOW, SKY, CORAL = '#FFC526', '#4DB4F5', '#FF7F86'
INK, IRON = '#17181B', '#34373E'
WHITE, CREAM = '#FBFAF7', '#FFF1D6'
ORANGE, GREEN, NAVY, PINK = '#FF7A3D', '#35A871', '#33408A', '#FF9DB0'
RED, BLUE, LEAF, WOOD = '#F0473E', '#3B82F6', '#6CC04A', '#D79A5B'


def lin(c, a=1.0):
    """#RRGGBB → 선형 RGBA"""
    if not isinstance(c, str):
        return (*c[:3], a)
    c = c.lstrip('#')
    v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return (*[x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v], a)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    c = sc.cycles
    c.device = 'CPU'
    c.use_denoising = True
    c.denoiser = 'OPENIMAGEDENOISE'
    c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
    c.use_adaptive_sampling = True
    c.adaptive_threshold = .015
    c.max_bounces, c.diffuse_bounces, c.glossy_bounces = 6, 4, 3
    c.transmission_bounces, c.transparent_max_bounces = 6, 8
    c.caustics_reflective = c.caustics_refractive = False
    c.sample_clamp_indirect = 4
    c.film_exposure = 1.0
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    sc.render.threads_mode = 'AUTO'
    return sc


def _area(name, loc, target, size, power, color, shape='RECTANGLE', size_y=None):
    l = bpy.data.lights.new(name, 'AREA')
    l.shape, l.size, l.size_y = shape, size, size_y or size
    l.energy, l.color = power, lin(color)[:3]
    o = bpy.data.objects.new(name, l)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    return o


def lights(k=1.0):
    """왼쪽 위 큰 소프트박스 + 오른쪽 채움 + 뒤쪽 양옆 테두리 빛 + 아래 따뜻한 반사"""
    _area('key', (-3.6, -5.2, 5.0), (0, 0, .1), 4.2, 520 * k, '#FFF8EE')
    _area('fill', (5.5, -4.5, 1.2), (0, 0, 0), 5.0, 170 * k, '#EAF1FF')
    _area('rimL', (-4.2, 3.6, 2.6), (0, 0, .3), 1.6, 210 * k, '#FFFFFF', size_y=4)
    _area('rimR', (4.2, 3.4, 3.0), (0, 0, .3), 1.6, 270 * k, '#F2F6FF', size_y=4)
    _area('up', (0, -3.0, -4.0), (0, 0, 0), 5.0, 95 * k, '#FFE2BE')
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    bg = w.node_tree.nodes['Background']
    bg.inputs[0].default_value = lin('#F4F5F8')
    bg.inputs[1].default_value = .38 * k
    bpy.context.scene.world = w


def mat(name, color, rough=.4, sss=0.0, metal=0.0, coat=0.0, coat_rough=.2,
        emit=0.0, spec=.5, trans=0.0, sheen=0.0, sss_tint=None):
    """부드러운 비닐: mat('y', YELLOW, .4, sss=.2) / 유리: trans=1, rough=.03"""
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    i = b.inputs
    i['Base Color'].default_value = lin(color)
    i['Roughness'].default_value = rough
    i['Metallic'].default_value = metal
    i['Specular IOR Level'].default_value = spec
    i['Coat Weight'].default_value = coat
    i['Coat Roughness'].default_value = coat_rough
    i['Transmission Weight'].default_value = trans
    i['Sheen Weight'].default_value = sheen
    if sss:
        i['Subsurface Weight'].default_value = sss
        i['Subsurface Scale'].default_value = .12
        i['Subsurface Radius'].default_value = sss_tint or (1.0, .6, .22)
    if emit:
        i['Emission Color'].default_value = lin(color)
        i['Emission Strength'].default_value = emit
    return m


def vinyl(name, color, tint=None):
    """캐릭터 몸과 같은 비닐"""
    return mat(name, color, .42, sss=.18, coat=.18, coat_rough=.28, sss_tint=tint)


# ---------- 도형 ----------
def mesh(name, verts, faces, m=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(map(float, v)) for v in verts], [], [tuple(map(int, f)) for f in faces])
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if m:
        me.materials.append(m)
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def place(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=None):
    """rot은 도(degree)"""
    o.location = loc
    o.rotation_euler = Euler([math.radians(a) for a in rot])
    if scale is not None:
        o.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return o


def ball(r, m, loc=(0, 0, 0), rot=(0, 0, 0), name='ball'):
    """r: 반지름 하나 또는 (x,y,z)"""
    import bmesh
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=28, radius=1)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return place(o, loc, rot, r if not isinstance(r, (int, float)) else (r,) * 3)


def bevel(o, r, seg=6):
    b = o.modifiers.new('b', 'BEVEL')
    b.width, b.segments, b.limit_method, b.angle_limit = r, seg, 'ANGLE', math.radians(40)
    n = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    n.keep_sharp = False
    return o


def rbox(size, r, m, loc=(0, 0, 0), rot=(0, 0, 0), name='rbox', seg=6):
    """모서리가 둥근 상자. size=(x,y,z) 전체 길이"""
    x, y, z = [s / 2 for s in size]
    v = [(a * x, b * y, c * z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    f = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    o = mesh(name, v, f, m)
    return place(bevel(o, min(r, x * .98, y * .98, z * .98), seg), loc, rot)


def prism(pts, depth, m, r=.04, loc=(0, 0, 0), rot=(0, 0, 0), name='prism'):
    """XZ 평면의 외곽선 pts(반시계)를 Y로 두께 depth만큼 민 판"""
    n = len(pts)
    v = [(x, -depth / 2, z) for x, z in pts] + [(x, depth / 2, z) for x, z in pts]
    f = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))]
    f += [(i + n, (i + 1) % n + n, (i + 1) % n, i) for i in range(n)]
    o = mesh(name, v, f, m)
    if r:
        bevel(o, r, 4)
    return place(o, loc, rot)


def lathe(profile, m, loc=(0, 0, 0), rot=(0, 0, 0), seg=72, name='lathe'):
    """[(반지름, 높이)…] 외곽선을 Z축으로 돌린다. 끝의 반지름이 0이면 막힌다"""
    v, f = [], []
    k = len(profile)
    for j in range(seg):
        a = 2 * math.pi * j / seg
        v += [(r * math.cos(a), r * math.sin(a), z) for r, z in profile]
    for j in range(seg):
        for i in range(k - 1):
            a, b = j * k + i, ((j + 1) % seg) * k + i
            f.append((a, b, b + 1, a + 1))
    o = mesh(name, v, f, m)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons))
    return place(o, loc, rot)


def spline(points, n=48, closed=False):
    """점들을 지나는 부드러운 곡선(Catmull-Rom)"""
    p = np.array(points, float)
    if len(p) < 3 and not closed:
        t = np.linspace(0, 1, n)[:, None]
        return p[0] * (1 - t) + p[-1] * t
    q = np.vstack([p[-1], p, p[0], p[1]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    s = len(q) - 3
    out = []
    for t in np.linspace(0, s, n, endpoint=not closed):
        i = min(int(t), s - 1)
        u = t - i
        a, b, c, d = q[i:i + 4]
        out.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    return np.array(out)


def tube(points, radius, m=None, closed=False, smooth=True, n=64, seg=24, name='tube', flat=None):
    """점들을 잇는 둥근 관(끝은 반구). radius는 수 하나 또는 점마다 하나.
    flat=(가로배율, 세로배율)이면 납작한 끈이 된다."""
    p = np.array(points, float)
    r = np.full(len(p), radius, float) if np.isscalar(radius) else np.array(radius, float)
    if smooth and len(p) > 2:
        t0 = np.linspace(0, 1, len(p) + (1 if closed else 0))
        r = np.interp(np.linspace(0, 1, n, endpoint=not closed), t0, np.append(r, r[0]) if closed else r)
        p = spline(p, n, closed)
    elif len(p) == 2:
        t = np.linspace(0, 1, 8)[:, None]
        r = np.interp(t[:, 0], [0, 1], r)
        p = p[0] * (1 - t) + p[1] * t
    k = len(p)
    tan = np.roll(p, -1, 0) - np.roll(p, 1, 0) if closed else np.gradient(p, axis=0)
    tan /= np.linalg.norm(tan, axis=1)[:, None] + 1e-9
    up = np.array([0, 1, 0.]) if abs(tan[0][1]) < .9 else np.array([1, 0, 0.])
    rings = []
    nrm = up - tan[0] * up.dot(tan[0])
    fr = []
    for i in range(k):
        nrm = nrm - tan[i] * nrm.dot(tan[i])
        nrm /= np.linalg.norm(nrm) + 1e-9
        fr.append((nrm.copy(), np.cross(tan[i], nrm)))
    sx, sy = flat or (1, 1)
    ang = np.linspace(0, 2 * np.pi, seg, endpoint=False)

    def ring(c, f, rad):
        return c + rad * (sx * np.cos(ang)[:, None] * f[0] + sy * np.sin(ang)[:, None] * f[1])
    cap = [] if closed else [math.radians(a) for a in (88, 70, 52, 35, 17)]
    for a in cap:
        rings.append(ring(p[0] - tan[0] * r[0] * math.sin(a) * min(sx, sy), fr[0], r[0] * math.cos(a)))
    for i in range(k):
        rings.append(ring(p[i], fr[i], r[i]))
    for a in reversed(cap):
        rings.append(ring(p[-1] + tan[-1] * r[-1] * math.sin(a) * min(sx, sy), fr[-1], r[-1] * math.cos(a)))
    v = np.vstack(rings)
    R = len(rings)
    f = [(i * seg + j, i * seg + (j + 1) % seg, ((i + 1) % R) * seg + (j + 1) % seg, ((i + 1) % R) * seg + j)
         for i in range(R if closed else R - 1) for j in range(seg)]
    if not closed:
        f += [tuple(range(seg - 1, -1, -1)), tuple((R - 1) * seg + j for j in range(seg))]
    return mesh(name, v, f, m)


# ---------- 거리장(SDF): 말랑하게 이어 붙이는 덩어리 ----------
def smin(a, b, k):
    h = np.clip(.5 + .5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def sd_ball(P, c, r):
    """타원체 근사"""
    r = np.array([r] * 3 if np.isscalar(r) else r, float)
    q = P - np.array(c)
    k0 = np.linalg.norm(q / r, axis=-1)
    k1 = np.linalg.norm(q / (r * r), axis=-1)
    return np.where(k1 > 1e-6, k0 * (k0 - 1) / np.maximum(k1, 1e-6), -r.min())


def sd_limb(P, pts, rad, n=14):
    """점마다 굵기가 다른 팔다리"""
    pts = np.array(pts, float)
    rad = np.full(len(pts), rad, float) if np.isscalar(rad) else np.array(rad, float)
    if len(pts) > 2:
        rad = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(pts)), rad)
        pts = spline(pts, n)
    d = np.full(P.shape[:-1], 1e9)
    for a, b, ra, rb in zip(pts[:-1], pts[1:], rad[:-1], rad[1:]):
        ba = b - a
        t = np.clip(((P - a) @ ba) / max(ba @ ba, 1e-9), 0, 1)
        d = np.minimum(d, np.linalg.norm(P - a - t[..., None] * ba, axis=-1) - (ra + (rb - ra) * t))
    return d


def sdf_mesh(fn, lo, hi, m, step=.03, name='sdf'):
    """fn(P[...,3]) → 거리. lo~hi 상자 안을 재서 매끈한 메시로 만든다"""
    ax = [np.arange(a, b + step, step) for a, b in zip(lo, hi)]
    # 성긴 격자로 먼저 재고, 겉면 가까운 칸만 촘촘히 잰다(훨씬 빠르다)
    q = 4
    cx = [np.arange(a, b + step * q * 2, step * q) for a, b in zip(lo, hi)]
    C = fn(np.stack(np.meshgrid(*cx, indexing='ij'), -1))
    ix = [np.minimum(np.rint(np.arange(len(a)) / q).astype(int), c.shape[0] - 1) for a, c in zip(ax, cx)]
    D = C[np.ix_(*ix)]
    near = np.abs(D) < step * q * 1.6
    I = np.nonzero(near)
    D[I] = fn(np.stack([ax[k][I[k]] for k in range(3)], -1))
    D = np.clip(D, -step * 4, step * 4).astype(np.float32)
    g = openvdb.FloatGrid(step * 4)
    g.copyFromArray(D)
    g.transform = openvdb.createLinearTransform(step)
    pts, tri, quad = g.convertToPolygons(0.0, 0.0)
    pts = pts + np.array(lo)
    f = [tuple(t[::-1]) for t in tri] + [tuple(q[::-1]) for q in quad]
    return mesh(name, pts, f, m)


# ---------- 카메라·렌더 ----------
def camera(elev=7, azim=0, lens=95, dist=11, target=(0, 0, 0)):
    c = bpy.data.cameras.new('cam')
    c.lens = lens
    o = bpy.data.objects.new('cam', c)
    e, a = math.radians(elev), math.radians(azim)
    o.location = Vector(target) + dist * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))
    o.rotation_euler = (Vector(target) - o.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def bounds2d(only=None):
    """화면에 찍히는 범위 (x0,x1,y0,y1), 0~1"""
    sc = bpy.context.scene
    dg = bpy.context.evaluated_depsgraph_get()
    dg.update()
    M = None
    lo, hi = np.array([9e9, 9e9]), -np.array([9e9, 9e9])
    cam = sc.camera
    for o in sc.objects:
        if o.type not in ('MESH', 'CURVE', 'FONT') or o.hide_render or o.get('nofit') or (only and o.name not in only):
            continue
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        n = len(me.vertices)
        if n:
            co = np.empty(n * 3)
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            for v in co[::max(1, n // 2500)]:
                p = world_to_camera_view(sc, cam, ev.matrix_world @ Vector(v))
                lo = np.minimum(lo, p[:2])
                hi = np.maximum(hi, p[:2])
        ev.to_mesh_clear()
    return lo[0], hi[0], lo[1], hi[1]


def fit(w, h, fill=.92, bottom=None, maxscale=None, cut=None):
    """그림이 화면의 fill만큼 차게 확대·이동. bottom=0이면 아래를 화면 끝에 붙인다"""
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = w, h, 100
    cam = sc.camera
    d = cam.data
    d.shift_x = d.shift_y = 0
    bpy.context.view_layer.update()
    x0, x1, y0, y1 = bounds2d()
    big = max(w, h)
    if cut:  # 이 점의 높이에서 그림을 자른다(아래에서 빼꼼 내미는 그림)
        y0, bottom = world_to_camera_view(sc, cam, Vector(cut))[1], 0
    k = min(fill * w / ((x1 - x0) * w), fill * h / ((y1 - y0) * h))
    if maxscale:
        k = min(k, maxscale / d.lens)
    d.lens *= k
    cx, cy = (x0 + x1) / 2 - .5, (y0 + y1) / 2 - .5
    d.shift_x = cx * k * w / big
    d.shift_y = cy * k * h / big
    if bottom is not None:
        d.shift_y = ((y0 - .5) * k + (.5 - bottom)) * h / big
    return d.lens


def render(path, w=512, h=512, samples=80, fill=.92, autofit=True, **kw):
    """path가 .webp면 품질 90 webp, .png면 png. 배경은 투명"""
    sc = bpy.context.scene
    if not sc.camera:
        camera()
    if autofit:
        fit(w, h, fill, **kw)
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.cycles.samples = samples
    im = sc.render.image_settings
    im.file_format = 'WEBP' if path.endswith('.webp') else 'PNG'
    im.color_mode = 'RGBA'
    if im.file_format == 'WEBP':
        im.quality = 90
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
