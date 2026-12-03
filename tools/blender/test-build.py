# 沒有 Blender 也能測試 make_character.py：用同一份程式做出零件，存成 <角色>.objs.json
# 用法：python3 tools/blender/test-build.py lan out/lan.objs.json
#       node tools/blend-to-model.js out/lan.objs.json models/lan.json
import importlib.util, json, os, sys

here = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location('make_character', os.path.join(here, 'make_character.py'))
mc = importlib.util.module_from_spec(spec); spec.loader.exec_module(mc)

class JsonAPI:
    """跟 BlenderAPI 一樣的介面，只是把零件記下來（不是真的在 Blender 做物件）"""
    def __init__(self): self.objects = []
    def material(self, name, rgb, rough): return {'name': name, 'rgb': list(rgb), 'rough': rough}
    def add(self, name, verts, faces, loc, rot, scale, mat, subsurf=0):
        names = {o['name'] for o in self.objects}
        n, k = name, 1
        while n in names: n = f'{name}.{k:03d}'; k += 1            # 跟 Blender 一樣：重複的名字加 .001
        self.objects.append({'name': n, 'pos': [c for v in verts for c in v], 'faces': [list(f) for f in faces],
                             'loc': list(loc), 'rotmode': 1, 'rot': list(rot), 'quat': [1, 0, 0, 0], 'size': list(scale),
                             'subsurf': subsurf, 'color': mat['rgb'], 'rough': mat['rough']})

char, out = sys.argv[1], sys.argv[2]
api = mc.build(JsonAPI(), char)
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
json.dump({'char': char, 'objects': api.objects}, open(out, 'w'))
print(f'{mc.STYLES[char]["name"]}：{len(api.objects)} 個零件 → {out}')
