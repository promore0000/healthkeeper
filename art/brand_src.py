"""앱 아이콘에 쓸 키피 원본을 크게 만든다. 결과: art/brand/face.png, hi.png, face.json(눈 위치)
실행: nice -n 10 /home/claude/art/v/bin/python art/brand_src.py [크기] [샘플]"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bpy
from bpy_extras.object_utils import world_to_camera_view
import studio as S, poses
from kipi import Kipi

OUT = os.path.join(HERE, 'brand'); os.makedirs(OUT, exist_ok=True)
px, spp = [int(a) for a in (sys.argv[1:] + ['1040', '48'][len(sys.argv) - 1:])]

# 얼굴: 작은 크기에서도 읽히게 팔다리를 빼고 눈과 입을 키운다
S.reset(); S.lights(); S.camera()
k = Kipi(rot=(0, -6, 0))
k.face('open', 'open', size=1.75, z=.2, gap=.4, mz=-.2, mw=1.55)
k.build()
S.render(f'{OUT}/face.png', px, px, spp, .96)
sc = bpy.context.scene; bpy.context.view_layer.update()
eyes = [world_to_camera_view(sc, sc.camera, o.matrix_world.translation) for o in sc.objects if o.name.startswith('eye')]
json.dump([[e.x, 1 - e.y] for e in eyes], open(f'{OUT}/face.json', 'w'))

# 시작 화면: 손 흔드는 전신
S.reset(); S.lights(); S.camera()
kw = poses.hi() or {}
bpy.context.view_layer.update()
S.render(f'{OUT}/hi.png', 1024, 1024, spp, **kw)
