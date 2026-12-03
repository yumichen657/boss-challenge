# =====================================================================
# Boss 挑戰：角色模型產生器（在 Blender 裡執行）
#
# 怎麼用：
#   1. 打開 Blender → 檔案 → 新增 → 一般（General）
#   2. 上方切到「Scripting」分頁 → 中間的文字編輯器按「新增（New）」→ 把這個檔案全部貼上
#   3. 改下面的 CHAR（要做哪個角色）→ 按 ▶（Run Script，或 Alt+P）
#   4. 切回「Layout」分頁就看得到角色 → 檔案 → 另存新檔（例如 lan.blend）
#   5. 把 .blend 傳給 Claude，或自己跑：node tools/blend-to-model.js lan.blend models/lan.json
#
# 想改造型：改下面 STYLES 裡的顏色、髮型、衣服長度，再按一次 ▶（會先刪掉上次產生的零件再重做）
# 也可以做好之後直接在 Blender 裡拉零件、改形狀；只要「零件名字」照下面的規則，遊戲就認得
#
# 零件名字的規則（tools/blend-to-model.js 照名字決定零件跟著哪根骨頭動）：
#   sleeve → 上臂、forearm → 前臂、hand → 手、leg → 大腿、shin / sock → 小腿、shoe → 腳
#   skirt / belt → 腰、bodice / collar / chest → 胸口、Neck → 脖子、Face → 臉（一定要叫 Face）
#   其他（頭髮、眼睛…）→ 頭；中心比脖子低的其他零件 → 胸口
#   名字有 eye / iris / pupil / sparkle / shine 的零件會眨眼
#   左右看零件在哪一邊（角色面向 -Y，從前面看左邊的 x 是負的），不看名字
#   不要用骨架（Armature）、不要設父物件；修改器只認「細分曲面（Subdivision Surface）」
#
# 這個檔案只用 Blender 內建的 bpy，不用另外安裝東西。Blender 4.x、5.x 都可以用
# =====================================================================
import math

CHAR = 'lan'      # 要做哪個角色：'lan' 青嵐、'iron' 岩鐵、'fei' 緋羽、'zhi' 白芷

# ---- 每個角色的造型（顏色跟遊戲裡 characters/*.js 的 look 一樣）----
STYLES = {
    'lan': dict(name='青嵐', hair='#1d3b31', hair_style='short', eye='#0f766e',
                coat='#14532d', coat2='#34d399', trim='#d1fae5', pants='#3b3226', boots='#2a2018', belt='#8a5a2b',
                skin='#f6d3bf', glove='#6b4423',
                outfit='tunic', hem=1.45, hem_r=.30, width=1.0, lashes=False,
                extras=['hood', 'quiver']),
    'iron': dict(name='岩鐵', hair='#2b211b', hair_style='spiky', eye='#9a3412',
                 coat='#7c2d12', coat2='#fb923c', trim='#fde68a', pants='#292524', boots='#1c1917', belt='#57534e',
                 skin='#e8b996', glove='#3f3a36',
                 outfit='armor', hem=1.58, hem_r=.29, width=1.15, lashes=False,
                 extras=['pads', 'headband']),
    'fei': dict(name='緋羽', hair='#3b1418', hair_style='pony', tie='#f87171', eye='#b91c1c',
                coat='#7f1d1d', coat2='#ef4444', trim='#fecaca', pants='#1c1917', boots='#18181b', belt='#450a0a',
                skin='#f6d3bf', glove=None,
                outfit='longcoat', hem=1.22, hem_r=.37, width=1.0, lashes=True,
                extras=['scarf']),
    'zhi': dict(name='白芷', hair='#e8d5a8', hair_style='pony', tie='#facc15', eye='#a16207',
                coat='#f3efe2', coat2='#eab308', trim='#fde68a', pants='#4a3f2e', boots='#2e271c', belt='#a16207',
                skin='#f9dccb', glove=None,
                outfit='robe', hem=1.12, hem_r=.46, width=1.0, lashes=True,
                extras=['cape', 'ornament']),
}

# ---------------------------------------------------------------------
# 形狀產生器：自己算頂點和面（不用 bpy.ops），在哪個版本的 Blender 結果都一樣
# 座標：z 朝上、角色面向 -y、單位跟紫鳶的模型一樣（身高約 3.6）
# ---------------------------------------------------------------------
def hex_lin(h):
    """'#rrggbb'（一般看到的顏色）→ Blender 用的線性顏色"""
    h = h.lstrip('#')
    def lin(c):
        c = int(c, 16) / 255
        return c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return (lin(h[0:2]), lin(h[2:4]), lin(h[4:6]))

def sphere_mesh(seg=32, rings=16):
    """半徑 1 的 UV 球（用物件的縮放變成橢圓）"""
    v = [(0, 0, 1)]
    for i in range(1, rings):
        a = math.pi * i / rings
        for j in range(seg):
            b = 2 * math.pi * j / seg
            v.append((math.sin(a) * math.cos(b), math.sin(a) * math.sin(b), math.cos(a)))
    v.append((0, 0, -1))
    f, last = [], len(v) - 1
    for j in range(seg):
        f.append((0, 1 + j, 1 + (j + 1) % seg))
    for i in range(rings - 2):
        r0, r1 = 1 + i * seg, 1 + (i + 1) * seg
        for j in range(seg):
            k = (j + 1) % seg
            f.append((r0 + j, r1 + j, r1 + k, r0 + k))
    r0 = 1 + (rings - 2) * seg
    for j in range(seg):
        f.append((r0 + j, last, r0 + (j + 1) % seg))
    return v, f

def lathe_mesh(profile, seg=24, sy=1.0, cap_top=True, cap_bottom=True):
    """旋轉體：profile 是 (半徑, 高度) 由上到下；半徑 0 的點變成尖端。sy＝前後的厚度比例"""
    v, rings = [], []
    for r, z in profile:
        if r <= 1e-6:
            rings.append([len(v)]); v.append((0, 0, z))
        else:
            ring = []
            for j in range(seg):
                b = 2 * math.pi * j / seg
                ring.append(len(v)); v.append((r * math.cos(b), r * math.sin(b) * sy, z))
            rings.append(ring)
    f = []
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            f += [(a[0], b[j], b[(j + 1) % seg]) for j in range(seg)]
        elif len(b) == 1:
            f += [(a[j], b[0], a[(j + 1) % seg]) for j in range(seg)]
        else:
            f += [(a[j], b[j], b[(j + 1) % seg], a[(j + 1) % seg]) for j in range(seg)]
    if cap_top and len(rings[0]) > 1:
        f.append(tuple(reversed(rings[0])))
    if cap_bottom and len(rings[-1]) > 1:
        f.append(tuple(rings[-1]))
    return v, f

def tube_between(p0, p1, r0, r1, seg=24):
    """從 p0 到 p1 的圓柱（兩端粗細可以不同，r1=0 就是圓錐）→ (頂點, 面, 位置, 旋轉)"""
    d = [p1[i] - p0[i] for i in range(3)]
    L = math.sqrt(sum(c * c for c in d)) or 1e-6
    dx, dy, dz = (c / L for c in d)
    rot = (-math.asin(max(-1, min(1, dy))), math.atan2(dx, dz), 0.0)   # 讓物件的 +Z 指向 p0→p1
    mid = tuple((p0[i] + p1[i]) / 2 for i in range(3))
    v, f = lathe_mesh([(r0, -L / 2), (r1, L / 2)], seg)
    return v, f, mid, rot

# ---------------------------------------------------------------------
# 角色本體
# ---------------------------------------------------------------------
def build(api, char):
    S = STYLES[char]
    W = S['width']
    M = {}
    def mat(key, color, rough=.6):
        if key not in M:
            M[key] = api.material(f'{S["name"]}_{key}', hex_lin(color), rough)
        return M[key]

    def ball(name, loc, scale, m, seg=32, rings=16, rot=(0, 0, 0)):
        v, f = sphere_mesh(seg, rings)
        api.add(name, v, f, loc, rot, scale, m)

    def tube(name, p0, p1, r0, r1, m, seg=24):
        v, f, mid, rot = tube_between(p0, p1, r0, r1, seg)
        api.add(name, v, f, mid, rot, (1, 1, 1), m)

    def lathe(name, profile, m, loc=(0, 0, 0), sy=.8, sx=1.0, subsurf=2, caps=(True, True), seg=24):
        v, f = lathe_mesh(profile, seg, sy, *caps)
        api.add(name, v, f, loc, (0, 0, 0), (sx, 1, 1), m, subsurf=subsurf)

    skin = mat('皮膚', S['skin'], .55)
    hair = mat('頭髮', S['hair'], .45)
    coat, coat2, trim = mat('衣服', S['coat']), mat('衣服亮色', S['coat2']), mat('滾邊', S['trim'])
    pants, boots, belt = mat('褲子', S['pants'], .8), mat('靴子', S['boots'], .5), mat('腰帶', S['belt'], .5)
    eye_w, iris = mat('眼白', '#faf6ee', .3), mat('眼睛', S['eye'], .25)
    pupil, shine = mat('瞳孔', '#120c1c', .2), mat('眼睛反光', '#ffffff', .1)
    mouth, blush = mat('嘴巴', '#a3434f', .5), mat('腮紅', '#f28b95', .6)
    glove = mat('手套', S['glove'], .6) if S.get('glove') else skin

    # ---- 腿：大腿（leg）、小腿（shin）、鞋子（shoe）----
    shoe_s = (.18, .32, .14) if char == 'iron' else (.16, .30, .13)
    for side, x in (('Left', -.17 * W), ('Right', .17 * W)):
        tube(f'{side} leg', (x, 0, 1.92), (x, 0, .80), .125 * W, .095, pants)
        tube(f'{side} shin', (x, 0, .84), (x, 0, .24), .098, .085, boots)
        ball(f'{side} shin cuff', (x, 0, .80), (.115, .115, .05), boots if char != 'zhi' else trim)
        ball(f'{side} shoe', (x, -.07, .16), shoe_s, boots)

    # ---- 身體：上衣（bodice）＋下襬（skirt）＋腰帶（belt）----
    body = [(0, 2.54), (.12 * W, 2.53), (.20 * W, 2.48), (.235 * W, 2.36), (.22 * W, 2.20), (.19 * W, 2.04), (.185 * W, 1.92), (.20 * W, 1.80), (0, 1.80)]
    lathe('Bodice', body, coat, sy=.78)
    hem, hr = S['hem'], S['hem_r'] * W
    skirt_col = coat if S['outfit'] != 'armor' else coat2
    lathe(f'{S["outfit"].capitalize()} skirt', [(.21 * W, 1.93), (.25 * W, 1.80), (hr * .85, (1.80 + hem) / 2), (hr, hem)], skirt_col,
          sy=.82, caps=(False, False))
    lathe(f'{S["outfit"].capitalize()} skirt trim', [(hr * 1.005, hem + .05), (hr * 1.02, hem + .01), (hr * 1.02, hem - .01), (hr * 1.005, hem - .02)], trim,
          sy=.82, subsurf=0, caps=(False, False))
    ball('Waist belt', (0, 0, 1.90), (.245 * W, .205 * W, .07), belt)
    ball('Belt buckle', (0, -.2 * W, 1.90), (.05, .02, .045), coat2)
    ball('Collar', (0, -.015, 2.50), (.20 * W, .16 * W, .05), trim)
    if S['outfit'] in ('longcoat', 'robe'):                     # 前襟的滾邊
        tube('Chest trim', (0, -.175 * W, 2.47), (0, -.165 * W, 1.95), .018, .018, trim, seg=12)

    # ---- 手臂：袖子（sleeve）、前臂（forearm）、手（hand）----
    for side, s in (('Left', -1), ('Right', 1)):
        sx = s * (.27 * W)
        ex, wx = s * (.25 * W + .22), s * (.25 * W + .30)
        ua_r = (.10, .085) if char == 'iron' else (.085, .072)
        tube(f'{side} upper sleeve', (sx, 0, 2.47), (ex, -.02, 2.05), ua_r[0], ua_r[1], coat)
        if char == 'zhi':                                       # 寬袖（喇叭袖）
            tube(f'{side} forearm', (ex, -.02, 2.08), (wx, -.05, 1.70), .07, .115, coat)
            tube(f'{side} forearm cuff', (s * (.25 * W + .295), -.05, 1.73), (wx + s * .005, -.05, 1.69), .117, .119, trim)
        elif char == 'iron':                                    # 護手
            tube(f'{side} forearm', (ex, -.02, 2.08), (wx, -.05, 1.70), .085, .075, coat2)
        else:
            tube(f'{side} forearm', (ex, -.02, 2.08), (wx, -.05, 1.70), .066, .056, coat)
            tube(f'{side} forearm cuff', (s * (.25 * W + .29), -.048, 1.74), (wx, -.05, 1.70), .062, .062, trim)
        ball(f'{side} hand', (wx + s * .005, -.05, 1.62), (.075, .062, .12), glove)

    # ---- 脖子、臉、耳朵 ----
    ball('Neck', (0, 0, 2.60), (.09, .09, .16), skin)
    ball('Face', (0, -.005, 3.02), (.34, .285, .46), skin, seg=48, rings=32)
    for side, s in (('Left', -1), ('Right', 1)):
        ball(f'{side} ear', (s * .325, 0, 2.99), (.065, .07, .12), skin)

    # ---- 眼睛（名字有 eye / iris / pupil / sparkle 的會眨眼）----
    eh = .115 if S['lashes'] else .10                           # 有睫毛的角色眼睛大一點
    for side, s in (('Left', -1), ('Right', 1)):
        x = s * .145
        ball(f'{side} eye white', (x, -.278, 3.04), (.088, .035, eh), eye_w)
        ball(f'{side} iris', (x, -.309, 3.035), (.057, .022, eh * .74), iris)
        ball(f'{side} pupil', (x, -.337, 3.04), (.027, .010, eh * .45), pupil)
        ball(f'{side} sparkle', (x - s * .02, -.348, 3.085), (.018, .009, .022), shine)
        if S['lashes']:
            ball(f'{side} upper lash', (x, -.294, 3.145), (.095, .018, .018), hair, seg=24, rings=12, rot=(0, -s * .08, 0))
        else:                                                   # 沒有睫毛的角色畫眉毛
            ball(f'{side} brow', (x, -.29, 3.19), (.08, .016, .016), hair, seg=24, rings=12, rot=(0, s * .12, 0))
        ball(f'{side} blush', (s * .22, -.275, 2.86), (.052, .009, .018), blush)
    ball('Small mouth', (0, -.289, 2.80), (.024, .008, .012), mouth)

    # ---- 頭髮 ----
    ball('Hair cap', (0, .055, 3.31), (.37, .31, .30), hair, seg=48, rings=32)
    for i, (x, z, ry) in enumerate([(-.25, 3.25, .14), (-.13, 3.23, .07), (0, 3.215, 0), (.13, 3.23, -.07), (.25, 3.25, -.14)]):
        ball(f'Bang {i + 1}', (x, -.235, z), (.085, .09, .19), hair, seg=24, rings=16, rot=(0, ry, 0))
    st = S['hair_style']
    if st == 'short':
        ball('Back hair', (0, .16, 3.06), (.36, .25, .36), hair)
        for side, s in (('Left', -1), ('Right', 1)):
            ball(f'{side} side hair', (s * .315, .0, 2.98), (.09, .13, .30), hair)
    elif st == 'spiky':
        ball('Back hair', (0, .15, 3.10), (.36, .25, .32), hair)
        spikes = [(-.22, .0, 3.50, -.5, -.2), (0, -.02, 3.58, 0, -.25), (.22, .0, 3.50, .5, -.2),
                  (-.30, .12, 3.36, -.9, .2), (.30, .12, 3.36, .9, .2), (-.14, .25, 3.45, -.35, .7), (.14, .25, 3.45, .35, .7)]
        for i, (x, y, z, ox, oy) in enumerate(spikes):
            tube(f'Hair spike {i + 1}', (x, y, z - .1), (x + ox * .22, y + oy * .22, z + .2), .11, 0, hair, seg=12)
        for side, s in (('Left', -1), ('Right', 1)):
            ball(f'{side} side hair', (s * .32, .02, 3.02), (.08, .12, .22), hair)
    else:   # 'pony'：馬尾
        for side, s in (('Left', -1), ('Right', 1)):
            ball(f'{side} side hair', (s * .32, .005, 2.86), (.095, .14, .50), hair)
        ball('Back hair', (0, .18, 3.05), (.34, .22, .38), hair)
        ball('Hair tie', (0, .30, 3.44), (.075, .075, .075), mat('髮帶', S['tie'], .4))
        ball('Ponytail top', (0, .37, 3.36), (.12, .12, .16), hair)
        tube('Ponytail', (0, .38, 3.32), (0, .52, 2.55), .12, .03, hair)

    # ---- 每個角色的配件 ----
    ex = S['extras']
    if 'hood' in ex:          # 青嵐：背後的兜帽（名字有 collar → 跟著胸口）
        ball('Hood collar', (0, .17, 2.56), (.27, .15, .13), coat)
        ball('Hood collar trim', (0, .08, 2.53), (.25, .13, .05), trim)
    if 'quiver' in ex:        # 青嵐：背上的箭筒＋斜背帶（名字有 Body → 整組跟著胸口，不會跟著頭轉）
        tube('Body quiver', (.13, .25, 2.62), (-.08, .23, 1.98), .075, .07, belt)
        tube('Body quiver rim', (.135, .25, 2.64), (.12, .25, 2.58), .082, .082, coat2, seg=16)
        for i, dx in enumerate((-.03, .0, .03)):
            tube(f'Body quiver feather {i + 1}', (.14 + dx, .25, 2.63), (.16 + dx * 1.6, .26, 2.80), .025, 0, trim, seg=8)
        tube('Chest strap', (.20, -.17, 2.42), (-.19, -.18, 1.98), .022, .022, belt, seg=10)
    if 'pads' in ex:          # 岩鐵：護肩（中心比脖子低 → 跟著胸口）
        for side, s in (('Left', -1), ('Right', 1)):
            ball(f'{side} shoulder pad', (s * .31 * W, 0, 2.44), (.17, .17, .11), coat2, rot=(0, s * .35, 0))
            ball(f'{side} pad rivet', (s * .37 * W, -.13, 2.46), (.025, .02, .025), trim)
    if 'headband' in ex:      # 岩鐵：頭帶
        ball('Headband', (0, -.005, 3.19), (.335, .285, .045), coat2)
        tube('Headband tail', (0, .27, 3.19), (.05, .45, 2.95), .03, .015, coat2, seg=8)
    if 'scarf' in ex:         # 緋羽：圍巾（Neck scarf → 跟著脖子）＋飄在背後的尾巴
        ball('Neck scarf', (0, 0, 2.53), (.16, .15, .07), coat2)
        tube('Scarf tail', (.06, .14, 2.52), (.16, .40, 2.10), .05, .025, coat2, seg=12)
    if 'cape' in ex:          # 白芷：小披肩
        lathe('Shoulder cape', [(0, 2.57), (.14, 2.55), (.27, 2.47), (.31, 2.30)], coat, sy=.8, caps=(False, False))
        lathe('Shoulder cape trim', [(.305, 2.32), (.315, 2.30), (.312, 2.28)], trim, sy=.8, subsurf=0, caps=(False, False))
    if 'ornament' in ex:      # 白芷：金色髮飾
        ball('Hair ornament', (-.27, -.12, 3.40), (.06, .03, .06), coat2)
        ball('Hair ornament gem', (-.275, -.145, 3.40), (.03, .015, .03), mat('寶石', '#fff7d1', .1))
    return api


# ---------------------------------------------------------------------
# 在 Blender 裡真的做出物件
# ---------------------------------------------------------------------
class BlenderAPI:
    def __init__(self, char):
        import bpy
        self.bpy, self.char = bpy, char
        # 先刪掉上次這個程式做的零件（有 boss_char 標記），和新檔案預設的方塊
        for o in list(bpy.data.objects):
            if o.get('boss_char') or o.name == 'Cube':
                bpy.data.objects.remove(o, do_unlink=True)
        name = f'角色_{STYLES[char]["name"]}'
        self.col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
        if self.col.name not in bpy.context.scene.collection.children:
            bpy.context.scene.collection.children.link(self.col)

    def material(self, name, rgb, rough):
        bpy = self.bpy
        m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
        m.diffuse_color = (*rgb, 1)                    # 視窗裡看到的顏色（遊戲的轉檔工具讀這個）
        m.roughness = rough
        try:                                          # 算圖（Render）用的顏色也設成一樣
            if hasattr(m, 'use_nodes') and not m.use_nodes:
                m.use_nodes = True
            bsdf = m.node_tree.nodes.get('Principled BSDF')
            if bsdf:
                bsdf.inputs['Base Color'].default_value = (*rgb, 1)
                bsdf.inputs['Roughness'].default_value = rough
        except Exception:
            pass
        return m

    def add(self, name, verts, faces, loc, rot, scale, mat, subsurf=0):
        bpy = self.bpy
        me = bpy.data.meshes.new(name)
        me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
        me.update()
        for p in me.polygons:
            p.use_smooth = True
        me.materials.append(mat)
        ob = bpy.data.objects.new(name, me)
        ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
        ob['boss_char'] = self.char
        self.col.objects.link(ob)
        if subsurf:
            md = ob.modifiers.new('細分', 'SUBSURF')
            md.levels = subsurf
            md.render_levels = subsurf


if __name__ == '__main__':
    try:
        import bpy  # noqa: F401
        build(BlenderAPI(CHAR), CHAR)
        print(f'完成：{STYLES[CHAR]["name"]}')
    except ImportError:
        print('這個檔案要在 Blender 裡執行（Scripting 分頁 → 貼上 → ▶）。沒有 Blender 想測試的話用 tools/blender/test-build.py')
