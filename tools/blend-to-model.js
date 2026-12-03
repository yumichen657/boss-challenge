// =====================================================================
// 把 Blender 的 .blend 檔轉成遊戲用的 3D 角色（不用裝 Blender）
//   用法：node tools/blend-to-model.js <角色.blend> <輸出.json>
//   例如：node tools/blend-to-model.js models/yuan.blend models/yuan.json
//   （也可以給 <名字>.objs.json：tools/blender/test-build.py 做出來的零件清單，用來在沒有 Blender 的地方測試）
//
// 適用的模型：像這次的角色一樣「用很多個零件拼起來」、沒有骨架（Armature）的模型
// 做法：
// 1. 讀 .blend（Blender 3.0 以後存檔會壓縮成 zstd → 先解壓），照檔案裡的結構定義（SDNA）讀出
//    每個物件的位置／旋轉／縮放、網格的頂點和面、材質顏色
// 2. 有「細分曲面」修改器的零件（裙子、上衣）照 Blender 的方法（Catmull-Clark）細分，才會圓滑
// 3. 依零件的名字分到骨頭上：頭髮、眼睛→頭；袖子→上臂；前臂→前臂；腿→大腿；襪子→小腿；鞋→腳……
// 4. 手臂轉成「T 字」（往兩邊平舉）：遊戲的 3D 系統假設模型一開始是 T 字姿勢
// 5. 座標換成 three.js 的（y 朝上、角色面向 +Z），存成 json
// =====================================================================
const fs = require('fs'), zlib = require('zlib');
const { load, reader } = require('./lib/blend-sdna.js');
const [src, out, adjFile] = process.argv.slice(2);
if (!src || !out) { console.log('用法：node tools/blend-to-model.js <角色.blend> <輸出.json> [修正檔.adjust.json]'); process.exit(1); }
// 修正檔（選用）：模型有些地方要調整才能在遊戲裡動（例如手臂只有一段、零件轉錯方向），寫在 json 裡，不用改 .blend
const ADJ = adjFile ? JSON.parse(fs.readFileSync(adjFile, 'utf8')) : {};
const glob = pat => new RegExp('^' + pat.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
const matchAny = (name, pats) => [].concat(pats || []).some(pt => glob(pt).test(name));

const qm = ([w, x, y, z]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
function em([a, b, c]) {                                       // Blender 的 XYZ 尤拉角
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [[cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc], [cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc], [-sb, sa * cb, ca * cb]];
}
// ---- 4×4 矩陣（[列][行]）：位置 × 旋轉 × 縮放 ----
const mul4 = (A, B) => A.map((row, r) => [0, 1, 2, 3].map(c => row[0] * B[0][c] + row[1] * B[1][c] + row[2] * B[2][c] + row[3] * B[3][c]));
function localMatrix(o) {
  const Rm = o.rotmode === 0 ? qm(o.quat) : em(o.rot), S = o.size;
  return [[Rm[0][0] * S[0], Rm[0][1] * S[1], Rm[0][2] * S[2], o.loc[0]], [Rm[1][0] * S[0], Rm[1][1] * S[1], Rm[1][2] * S[2], o.loc[1]], [Rm[2][0] * S[0], Rm[2][1] * S[1], Rm[2][2] * S[2], o.loc[2]], [0, 0, 0, 1]];
}

// ---- 1. 讀 .blend：解壓縮 → 照結構定義讀出每個網格物件 ----
function readBlend(src) {
let buf = fs.readFileSync(src);
if (buf.readUInt32LE(0) === 0xFD2FB528) {
  const MAG = Buffer.from([0x28, 0xb5, 0x2f, 0xfd]), at = []; let i = 0;
  while ((i = buf.indexOf(MAG, i)) >= 0) at.push(i++);
  const parts = [];
  for (let k = 0; k < at.length; k++) { try { parts.push(zlib.zstdDecompressSync(buf.slice(at[k], at[k + 1] ?? buf.length))); } catch (e) { /* 「剛好長得像開頭」的資料，略過 */ } }
  buf = Buffer.concat(parts);
}
const tmp = out + '.raw'; fs.writeFileSync(tmp, buf);
const B = load(tmp); fs.unlinkSync(tmp);
const R = reader(B), d = B.d;
let SC = null; const blk = p => (SC && SC.get(p)) || B.ptrMap.get(p);

// ---- 讀網格 ----
function attrs(m) {
  const o = {}, st = m.attribute_storage; if (!st || !st.dna_attributes) return o;
  const b = blk(st.dna_attributes), L = B.layout(B.byType.Attribute), step = Object.values(L).reduce((a, f) => Math.max(a, f.o + f.sz), 0);
  for (let i = 0; i < st.dna_attributes_num; i++) {
    const a = R.readStruct('Attribute', b.off + i * step), nb = blk(a.name);
    const name = d.slice(nb.off, d.indexOf(0, nb.off)).toString();
    const ab = blk(a.data); if (!ab) continue;
    const AA = R.readStruct(a.storage_type === 1 ? 'AttributeSingle' : 'AttributeArray', ab.off), db = blk(AA.data);
    if (db) o[name] = { off: db.off, n: AA.size !== undefined ? Number(AA.size) : 1 };
  }
  return o;
}
const meshes = new Map();
for (const b of B.blocks.filter(b => b.code === 'ME')) {
  SC = b.scope; const m = R.readStruct('Mesh', b.off), A = attrs(m);
  if (!A.position || !A['.corner_vert']) continue;
  const pos = [], cv = [], pofs = [];
  for (let i = 0; i < A.position.n * 3; i++) pos.push(d.readFloatLE(A.position.off + 4 * i));
  for (let i = 0; i < A['.corner_vert'].n; i++) cv.push(d.readInt32LE(A['.corner_vert'].off + 4 * i));
  const pb = blk(m.poly_offset_indices); for (let i = 0; i <= m.totpoly; i++) pofs.push(d.readInt32LE(pb.off + 4 * i));
  const faces = []; for (let f = 0; f < m.totpoly; f++) faces.push(cv.slice(pofs[f], pofs[f + 1]));
  const mats = []; if (m.mat) { const mb = blk(m.mat); for (let i = 0; i < m.totcol; i++) mats.push(d.readBigUInt64LE(mb.off + 8 * i)); }
  meshes.set(b.ptr, { name: m.id.name.slice(2), pos, faces, mats });
}
const mats = new Map();
// 材質顏色：用節點（Principled BSDF 的 Base Color）——算圖用的真正顏色；沒有節點才用「視窗顏色」
const readList = (lb, type) => { const out = []; let p = lb && lb.first; let n = 0; while (p && n++ < 500) { const bb = blk(p); if (!bb) break; const v = R.readStruct(type, bb.off); v._ptr = p; out.push(v); p = v.next; } return out; };
const sockVal = (so, n) => { const dv = so.default_value && blk(so.default_value); if (!dv) return null;   // 顏色：value[4]；數字：{ subtype, value, min, max } → value 在第 4 個位元組
  if (n === 1) return d.readFloatLE(dv.off + 4); const a = []; for (let i = 0; i < n; i++) a.push(d.readFloatLE(dv.off + 4 * i)); return a; };
function nodeColor(m) {
  if (!m.nodetree) return null;
  const nb = blk(m.nodetree); if (!nb) return null;
  const nt = R.readStruct('bNodeTree', nb.off), nodes = readList(nt.nodes, 'bNode'), links = readList(nt.links, 'bNodeLink');
  const bsdf = nodes.find(n => /BsdfPrincipled/.test(n.idname)) || nodes.find(n => /Bsdf|Emission/.test(n.idname));
  if (!bsdf) return null;
  const ins = readList(bsdf.inputs, 'bNodeSocket');
  const get = id => ins.find(x => x.identifier === id || x.name === id);
  let rgb = null; const bc = get('Base Color') || get('Color');
  if (bc) {
    const ln = links.find(l => l.tosock === bc._ptr);
    if (ln) {                                                  // 顏色接了別的節點：是「RGB」節點就拿它的顏色
      const from = nodes.find(n => n._ptr === ln.fromnode);
      if (from && /ShaderNodeRGB$/.test(from.idname)) { const o = readList(from.outputs, 'bNodeSocket')[0]; const v = o && sockVal(o, 4); if (v) rgb = v.slice(0, 3); }
    } else { const v = sockVal(bc, 4); if (v) rgb = v.slice(0, 3); }
  }
  const r = get('Roughness'), mt = get('Metallic');
  return { rgb, rough: r ? sockVal(r, 1) : null, metal: mt ? sockVal(mt, 1) : null };
}
for (const b of B.blocks.filter(b => b.code === 'MA')) {
  SC = b.scope; const m = R.readStruct('Material', b.off); let nc = null;
  try { nc = nodeColor(m); } catch (e) { nc = null; }
  SC = b.scope;
  mats.set(b.ptr, { name: m.id.name.slice(2), rgb: (nc && nc.rgb) || [m.r, m.g, m.b], rough: nc && nc.rough != null ? nc.rough : m.roughness, metal: nc && nc.metal != null ? nc.metal : m.metallic });
}


// 先讀所有物件（包含「空物件」Empty：常常拿來當整組零件的父物件），再照父子關係算出每個零件在世界的位置
const all = new Map();
for (const b of B.blocks.filter(b => b.code === 'OB')) {
  SC = b.scope; const o = R.readStruct('Object', b.off);
  const name = o.id.name.slice(2);
  let subsurf = 0, p = o.modifiers.first; const skipped = [];
  while (p) { const mb = blk(p), md = R.readStruct('ModifierData', mb.off);
    if (md.type === 1) { const ss = R.readStruct('SubsurfModifierData', mb.off); subsurf += ss.renderLevels || ss.levels || 1; }
    else skipped.push(md.name);
    p = md.next; }
  const me = o.type === 1 ? meshes.get(o.data) : null;
  const mp = me && ((me.mats[0] && mats.get(me.mats[0])) || null);
  // parentinv：Blender 存成「行優先」（m[行][列] 連續放）→ 轉成 [列][行] 好算
  const pi = o.parentinv; const PI = [0, 1, 2, 3].map(r => [0, 1, 2, 3].map(c => pi[c * 4 + r]));
  all.set(b.ptr, { name, type: o.type, parent: o.parent || null, PI, local: localMatrix(o), me, mp, subsurf, skipped });
}
const worldOf = (ob, depth = 0) => {
  if (ob.world) return ob.world;
  const par = ob.parent && all.get(ob.parent);
  ob.world = par && depth < 32 ? mul4(mul4(worldOf(par, depth + 1), ob.PI), ob.local) : ob.local;
  return ob.world;
};
const objs = [], skippedMods = new Set();
for (const ob of all.values()) {
  if (ob.type !== 1 || !ob.me) continue;                     // 只要網格（燈、相機、空物件不要）
  ob.skipped.forEach(m => skippedMods.add(m.replace(/\.\d+$/, '')));
  const par = ob.parent && all.get(ob.parent);
  objs.push({ name: ob.name, parentName: par ? par.name : null, parentMat: par ? worldOf(par) : null, pos: ob.me.pos, faces: ob.me.faces, mat: worldOf(ob), subsurf: ob.subsurf,
    color: ob.mp ? ob.mp.rgb : [.8, .8, .8], rough: ob.mp ? ob.mp.rough ?? .6 : .6 });
}
if (skippedMods.size) console.warn('略過的修改器（只影響細節）：', [...skippedMods].join('、'));
return objs;
}

// ---- 2. Catmull-Clark 細分（跟 Blender 的「細分曲面」一樣的規則）----
function subdivide(pos, faces) {
  const V = pos.length / 3, P = i => [pos[3 * i], pos[3 * i + 1], pos[3 * i + 2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const fp = faces.map(f => mul(f.reduce((s, i) => add(s, P(i)), [0, 0, 0]), 1 / f.length));
  const edges = new Map(), key = (a, b) => a < b ? a + ',' + b : b + ',' + a;
  faces.forEach((f, fi) => f.forEach((a, k) => { const b = f[(k + 1) % f.length], kk = key(a, b); if (!edges.has(kk)) edges.set(kk, { a, b, f: [] }); edges.get(kk).f.push(fi); }));
  const vF = Array.from({ length: V }, () => []), vE = Array.from({ length: V }, () => []);
  faces.forEach((f, fi) => f.forEach(i => vF[i].push(fi)));
  for (const e of edges.values()) { vE[e.a].push(e); vE[e.b].push(e); }
  const np = []; for (let i = 0; i < V; i++) np.push(P(i));
  const eIdx = new Map();
  for (const [kk, e] of edges) {
    const mid = mul(add(P(e.a), P(e.b)), .5);
    e.mid = mid; e.bd = e.f.length !== 2;
    const pt = e.bd ? mid : mul(add(add(P(e.a), P(e.b)), add(fp[e.f[0]], fp[e.f[1]])), .25);
    eIdx.set(kk, np.length); np.push(pt);
  }
  for (let i = 0; i < V; i++) {
    const bdE = vE[i].filter(e => e.bd);
    if (bdE.length) {                                         // 邊界上的點：只看邊界的兩個鄰居
      if (bdE.length !== 2) continue;
      const o = bdE.map(e => P(e.a === i ? e.b : e.a));
      np[i] = add(mul(P(i), .75), mul(add(o[0], o[1]), .125));
    } else if (vF[i].length >= 3) {
      const n = vF[i].length, F = mul(vF[i].reduce((s, f) => add(s, fp[f]), [0, 0, 0]), 1 / n);
      const Rm = mul(vE[i].reduce((s, e) => add(s, e.mid), [0, 0, 0]), 1 / vE[i].length);
      np[i] = mul(add(add(F, mul(Rm, 2)), mul(P(i), n - 3)), 1 / n);
    }
  }
  const nf = [];
  faces.forEach((f, fi) => {
    const c = np.length; np.push(fp[fi]);
    f.forEach((v, k) => { const nx = f[(k + 1) % f.length], pv = f[(k + f.length - 1) % f.length]; nf.push([v, eIdx.get(key(v, nx)), c, eIdx.get(key(pv, v))]); });
  });
  return { pos: np.flat(), faces: nf };
}

// ---- 3. 物件 → 世界座標 ----
const toThree = ([x, y, z]) => [x, z, -y];                    // Blender：z 朝上、面向 -y → three.js：y 朝上、面向 +z
// 物件清單（不管是從 .blend 讀的，還是測試工具做的）→ 細分、套位置旋轉縮放、換座標
const objs = /\.objs\.json$/i.test(src) ? JSON.parse(fs.readFileSync(src, 'utf8')).objects : readBlend(src);
const parts = [], weaponParts = [];
const inv4 = M => {                                           // 只有旋轉縮放＋位移的 4×4 反矩陣
  const a = M, det = a[0][0] * (a[1][1] * a[2][2] - a[1][2] * a[2][1]) - a[0][1] * (a[1][0] * a[2][2] - a[1][2] * a[2][0]) + a[0][2] * (a[1][0] * a[2][1] - a[1][1] * a[2][0]);
  const R = [[(a[1][1] * a[2][2] - a[1][2] * a[2][1]) / det, (a[0][2] * a[2][1] - a[0][1] * a[2][2]) / det, (a[0][1] * a[1][2] - a[0][2] * a[1][1]) / det],
    [(a[1][2] * a[2][0] - a[1][0] * a[2][2]) / det, (a[0][0] * a[2][2] - a[0][2] * a[2][0]) / det, (a[0][2] * a[1][0] - a[0][0] * a[1][2]) / det],
    [(a[1][0] * a[2][1] - a[1][1] * a[2][0]) / det, (a[0][1] * a[2][0] - a[0][0] * a[2][1]) / det, (a[0][0] * a[1][1] - a[0][1] * a[1][0]) / det]];
  const t = [0, 1, 2].map(r => -(R[r][0] * a[0][3] + R[r][1] * a[1][3] + R[r][2] * a[2][3]));
  return [[...R[0], t[0]], [...R[1], t[1]], [...R[2], t[2]], [0, 0, 0, 1]];
};
for (const o of objs) {
  if (/floor|ground|地板/i.test(o.name)) continue;
  let g = { pos: o.pos, faces: o.faces };
  // 細分：照 Blender 設的次數，但零件已經很細的話就不再細分（每細分一次面數 ×4，檔案會變很大；遊戲裡角色只有 70 像素高）
  for (let k = 0; k < Math.min(3, o.subsurf || 0) && g.faces.length * 4 <= (ADJ.maxFaces || 2600); k++) g = subdivide(g.pos, g.faces);
  if (matchAny(o.name, ADJ.remove)) continue;
  const Mx = o.mat || localMatrix(o);                         // 世界矩陣（.blend 已經照父物件算好；測試工具給的是位置旋轉縮放）
  if (ADJ.weapon && o.parentName && glob(ADJ.weapon).test(o.parentName) && o.parentMat) {
    // 武器的零件：換成「武器自己的座標」（劍刃沿 +Z、護手沿 X），之後在遊戲裡掛在手上
    const L = mul4(inv4(o.parentMat), Mx), w = [];
    for (let i = 0; i < g.pos.length; i += 3) { const v = [g.pos[i], g.pos[i + 1], g.pos[i + 2]]; w.push(...[0, 1, 2].map(k => L[k][0] * v[0] + L[k][1] * v[1] + L[k][2] * v[2] + L[k][3])); }
    weaponParts.push({ name: o.name, pos: w, faces: g.faces, color: o.color, rough: o.rough ?? .6 });
    continue;
  }
  const w = [];
  for (let i = 0; i < g.pos.length; i += 3) {
    const v = [g.pos[i], g.pos[i + 1], g.pos[i + 2]];
    w.push(...toThree([0, 1, 2].map(k => Mx[k][0] * v[0] + Mx[k][1] * v[1] + Mx[k][2] * v[2] + Mx[k][3])));
  }
  parts.push({ name: o.name, parentName: o.parentName, pos: w, faces: g.faces, color: o.color, rough: o.rough ?? .6 });
}

// ---- 修正檔：對零件（世界座標，y 朝上、角色面向 +z、角色的左手在 +x）做調整 ----
const cOf = pt => { const s = [0, 0, 0], n = pt.pos.length / 3; for (let i = 0; i < pt.pos.length; i += 3) for (let k = 0; k < 3; k++) s[k] += pt.pos[i + k] / n; return s; };
function tubePart(name, a, b, r0, r1, color, rough, seg = 20) {   // 從 a 到 b 的圓柱（兩端粗細不同；兩端封起來）
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d), z = d.map(v => v / L);
  let x = Math.abs(z[1]) < .9 ? [z[2], 0, -z[0]] : [1, 0, 0]; const xl = Math.hypot(...x); x = x.map(v => v / xl);
  const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  const pos = [], faces = [];
  for (const [t, r] of [[0, r0], [1, r1]]) for (let j = 0; j < seg; j++) { const an = 2 * Math.PI * j / seg, c = Math.cos(an) * r, s2 = Math.sin(an) * r; for (let k = 0; k < 3; k++) pos.push(a[k] + d[k] * t + x[k] * c + y[k] * s2); }
  for (let j = 0; j < seg; j++) faces.push([j, (j + 1) % seg, seg + (j + 1) % seg, seg + j]);
  faces.push([...Array(seg).keys()].reverse()); faces.push([...Array(seg).keys()].map(j => seg + j));
  // 兩端加一點圓頂（關節彎的時候比較不會看到斷面）
  for (const [p0, r, sg] of [[a, r0, -1], [b, r1, 1]]) {
    const base = pos.length / 3, ring = 6;
    for (let i = 1; i <= ring; i++) { const ph = i / ring * Math.PI / 2, rr = Math.cos(ph) * r, h = Math.sin(ph) * r * sg;
      for (let j = 0; j < seg; j++) { const an = 2 * Math.PI * j / seg; for (let k = 0; k < 3; k++) pos.push(p0[k] + z[k] * h + x[k] * Math.cos(an) * rr + y[k] * Math.sin(an) * rr); } }
    for (let i = 0; i < ring - 1; i++) for (let j = 0; j < seg; j++) { const A = base + i * seg + j, B = base + i * seg + (j + 1) % seg; faces.push([A, B, B + seg, A + seg]); }
  }
  return { name, pos, faces, color, rough: rough ?? .6, added: true };
}
function rotAbout(pt, c, axis, deg) {
  const an = deg * Math.PI / 180, [ux, uy, uz] = axis.map(v => v / Math.hypot(...axis)), C = Math.cos(an), S = Math.sin(an), t = 1 - C;
  const R = [[C + ux * ux * t, ux * uy * t - uz * S, ux * uz * t + uy * S], [uy * ux * t + uz * S, C + uy * uy * t, uy * uz * t - ux * S], [uz * ux * t - uy * S, uz * uy * t + ux * S, C + uz * uz * t]];
  for (let i = 0; i < pt.pos.length; i += 3) { const v = [pt.pos[i] - c[0], pt.pos[i + 1] - c[1], pt.pos[i + 2] - c[2]]; for (let k = 0; k < 3; k++) pt.pos[i + k] = c[k] + R[k][0] * v[0] + R[k][1] * v[1] + R[k][2] * v[2]; }
}
for (const op of ADJ.ops || []) {
  const hit = parts.filter(p => matchAny(p.name, op.match));
  if (!hit.length) console.warn('修正檔：找不到零件', op.match);
  for (const pt of hit) {
    const c = cOf(pt);
    if (op.rotate) rotAbout(pt, c, op.rotate.axis, op.rotate.deg);
    if (op.scale) for (let i = 0; i < pt.pos.length; i += 3) for (let k = 0; k < 3; k++) pt.pos[i + k] = c[k] + (pt.pos[i + k] - c[k]) * op.scale[k];
    if (op.fitY) { const [a, b] = (() => { let lo = 1e9, hi = -1e9; for (let i = 1; i < pt.pos.length; i += 3) { lo = Math.min(lo, pt.pos[i]); hi = Math.max(hi, pt.pos[i]); } return [lo, hi]; })();
      for (let i = 1; i < pt.pos.length; i += 3) pt.pos[i] = op.fitY[0] + (pt.pos[i] - a) / (b - a) * (op.fitY[1] - op.fitY[0]); }
    if (op.moveTo) { const c2 = cOf(pt), m = op.mirrorX && c2[0] < 0 ? [-op.moveTo[0], op.moveTo[1], op.moveTo[2]] : op.moveTo; for (let i = 0; i < pt.pos.length; i += 3) for (let k = 0; k < 3; k++) pt.pos[i + k] += m[k] - c2[k]; }
  }
}
const colorOf = n => { const p = parts.find(q => glob(n).test(q.name)); return p ? [p.color, p.rough] : [[.8, .8, .8], .6]; };
for (const a of ADJ.add || []) {
  const [col, rough] = a.colorOf ? colorOf(a.colorOf) : [a.color, a.rough];
  for (const sx of a.mirrorX ? [1, -1] : [1]) {
    const f = v => [v[0] * sx, v[1], v[2]];
    const nm = a.mirrorX ? (sx > 0 ? 'Left ' : 'Right ') + a.name : a.name;
    if (a.tube) parts.push(tubePart(nm, f(a.tube[0]), f(a.tube[1]), a.tube[2], a.tube[3], col, rough));
  }
}
// 已經不需要的零件（例如被新零件取代）在最後才拿掉，新零件才拿得到它們的顏色
if (ADJ.removeAfter) for (let i = parts.length - 1; i >= 0; i--) if (matchAny(parts[i].name, ADJ.removeAfter)) parts.splice(i, 1);

// 除錯用：DUMP=檔名 → 先把「還沒分骨頭」的零件存起來（看模型原本的樣子）
if (process.env.DUMP) { fs.writeFileSync(process.env.DUMP, JSON.stringify(parts.map(p => ({ name: p.name, parentName: p.parentName, color: p.color, pos: p.pos.map(v => Math.round(v * 1e4) / 1e4), idx: p.faces.flatMap(f => f.slice(1, -1).flatMap((_, k) => [f[0], f[k + 1], f[k + 2]])) })))); console.log('已輸出', process.env.DUMP); process.exit(0); }

// ---- 4. 分骨頭、量關節 ----
const ext = (pt, f) => { let best = null; for (let i = 0; i < pt.pos.length; i += 3) { const v = [pt.pos[i], pt.pos[i + 1], pt.pos[i + 2]]; if (!best || f(v) > f(best)) best = v; } return best; };
const center = pt => { const s = [0, 0, 0]; const n = pt.pos.length / 3; for (let i = 0; i < pt.pos.length; i += 3) for (let k = 0; k < 3; k++) s[k] += pt.pos[i + k] / n; return s; };
const yr = pt => { let a = 1e9, b = -1e9; for (let i = 1; i < pt.pos.length; i += 3) { a = Math.min(a, pt.pos[i]); b = Math.max(b, pt.pos[i]); } return [a, b]; };
const find = re => parts.filter(p => re.test(p.name));
const sideOf = pt => center(pt)[0] < 0 ? 'right' : 'left';  // 角色面向 +Z 時，右手在 -X
const RULES = [
  [/sleeve|upper ?arm|上臂|袖/i, 'UpperArm'], [/fore ?arm|前臂/i, 'LowerArm'], [/hand|手掌/i, 'Hand'],
  [/sock|\bshin\b|lower ?leg|小腿|襪/i, 'LowerLeg'], [/shoe|foot|boot|鞋|腳掌/i, 'Foot'], [/leg|thigh|大腿|腿/i, 'UpperLeg'],
  [/skirt|belt|waist|裙|腰/i, 'hips'], [/bodice|chest|collar|body|torso|上衣|領/i, 'chest'], [/neck|脖/i, 'neck']
];
const H = (() => { let lo = 1e9, hi = -1e9; for (const p of parts) { const [a, b] = yr(p); lo = Math.min(lo, a); hi = Math.max(hi, b); } return hi - lo; })();
const K = H / 3.6;                                           // 下面的距離（例如 .07）是照身高 3.6 的模型調的 → 照比例縮放
for (const pt of parts) {
  const fixed = Object.entries(ADJ.bones || {}).find(([pat]) => glob(pat).test(pt.name));
  if (fixed) { pt.bone = /^[A-Z]/.test(fixed[1]) ? sideOf(pt) + fixed[1] : fixed[1]; pt.fixed = true; continue; }
  const r = RULES.find(([re]) => re.test(pt.name));
  if (!r) { pt.bone = 'head'; continue; }
  pt.bone = /^[A-Z]/.test(r[1]) ? sideOf(pt) + r[1] : r[1];
}
// 頭以下的零件，如果中心在胸口高度就算胸口（例如胸前的蝴蝶結）
const legParts = parts.filter(p => p.bone.endsWith('UpperLeg')), shin = parts.filter(p => p.bone.endsWith('LowerLeg')), feet = parts.filter(p => p.bone.endsWith('Foot'));
const hipY = ADJ.hipY ?? Math.max(...legParts.map(p => yr(p)[1])) - .07 * K, kneeY = ADJ.kneeY ?? Math.min(...legParts.map(p => yr(p)[0])) + .01 * K;
const ankleY = ADJ.ankleY ?? (feet.length ? Math.max(...feet.map(p => yr(p)[1])) - .02 * K : Math.min(...shin.map(p => yr(p)[0])));
const neckP = parts.find(p => p.bone === 'neck') || find(/neck|脖/i)[0], neckY = ADJ.neckY ?? (neckP ? yr(neckP)[0] + .04 * K : hipY + 1);
const headP = (ADJ.headPart && find(glob(ADJ.headPart))[0]) || find(/^face$|臉/i)[0], headY = ADJ.headY ?? (headP ? yr(headP)[0] + .08 * K : neckY + .15 * K);
for (const pt of parts) if (pt.bone === 'head' && !pt.fixed && center(pt)[1] < neckY) pt.bone = 'chest';
const J = { hips: [0, hipY, 0], spine: [0, hipY + (neckY - hipY) * .3, 0], chest: [0, hipY + (neckY - hipY) * .6, 0], neck: [0, neckY, 0], head: [0, headY, 0] };
for (const side of ['right', 'left']) {
  const sg = side === 'right' ? -1 : 1;
  const leg = legParts.find(p => sideOf(p) === side), lx = center(leg)[0];
  J[side + 'UpperLeg'] = [lx, hipY, 0]; J[side + 'LowerLeg'] = [lx, kneeY, 0]; J[side + 'Foot'] = [lx, ankleY, 0];
  // 手臂：從袖子／前臂／手掌的範圍找肩膀、手肘、手腕
  let shoulder, elbow, wrist;
  const given = ADJ.arm && (ADJ.arm[side] || (ADJ.arm.left && side === 'right' && { shoulder: [-ADJ.arm.left.shoulder[0], ...ADJ.arm.left.shoulder.slice(1)], elbow: [-ADJ.arm.left.elbow[0], ...ADJ.arm.left.elbow.slice(1)], wrist: [-ADJ.arm.left.wrist[0], ...ADJ.arm.left.wrist.slice(1)] }));
  if (given) { shoulder = given.shoulder.slice(); elbow = given.elbow.slice(); wrist = given.wrist.slice(); }   // 修正檔直接給肩膀、手肘、手腕
  else {
    const ua = parts.find(p => p.bone === side + 'UpperArm' && /sleeve|upper ?arm|上臂|袖/i.test(p.name)) || parts.find(p => p.bone === side + 'UpperArm'),
      fa = parts.find(p => p.bone === side + 'LowerArm'), hd = parts.find(p => p.bone === side + 'Hand');
    const sh = ext(ua, v => v[1] - Math.abs(v[0]) * .5); shoulder = [sh[0] * .6, sh[1] - .04 * K, 0];
    const faTop = ext(fa, v => v[1]), faBot = ext(fa, v => -v[1]);
    elbow = [faTop[0], faTop[1] - .03 * K, 0]; wrist = hd ? [center(hd)[0], yr(hd)[1] - .03 * K, 0] : [faBot[0], faBot[1], 0];
  }
  J[side + 'Shoulder'] = [sg * .08 * K, shoulder[1], 0]; J[side + 'UpperArm'] = shoulder; J[side + 'LowerArm'] = elbow; J[side + 'Hand'] = wrist;
  // 轉成 T 字：上臂繞肩膀轉、前臂和手再繞手肘轉，都轉到「往外平舉」
  const rot2 = (pts, piv, ang) => { const c = Math.cos(ang), s = Math.sin(ang); for (let i = 0; i < pts.length; i += 3) { const x = pts[i] - piv[0], y = pts[i + 1] - piv[1]; pts[i] = piv[0] + x * c - y * s; pts[i + 1] = piv[1] + x * s + y * c; } };
  const rotP = (piv, p, ang) => { const c = Math.cos(ang), s = Math.sin(ang), x = p[0] - piv[0], y = p[1] - piv[1]; return [piv[0] + x * c - y * s, piv[1] + x * s + y * c, p[2]]; };
  const armParts = parts.filter(p => p.bone === side + 'UpperArm' || p.bone === side + 'LowerArm' || p.bone === side + 'Hand');
  const a1 = Math.atan2(elbow[1] - shoulder[1], elbow[0] - shoulder[0]), t1 = side === 'right' ? Math.PI : 0;
  const d1 = t1 - a1; armParts.forEach(p => rot2(p.pos, shoulder, d1));
  const el2 = rotP(shoulder, elbow, d1), wr2 = rotP(shoulder, wrist, d1);
  const a2 = Math.atan2(wr2[1] - el2[1], wr2[0] - el2[0]), d2 = t1 - a2;
  armParts.filter(p => p.bone !== side + 'UpperArm').forEach(p => rot2(p.pos, el2, d2));
  J[side + 'LowerArm'] = el2; J[side + 'Hand'] = rotP(el2, wr2, d2);
}
// 腳掌往下多一點，鞋底才會踩地
const r4 = a => a.map(v => Math.round(v * 1e4) / 1e4);
const enc = (arr, T) => Buffer.from(new T(arr).buffer).toString('base64');
const outParts = parts.map(p => {
  const tri = []; p.faces.forEach(f => { for (let k = 1; k + 1 < f.length; k++) tri.push(f[0], f[k], f[k + 1]); });
  return { name: p.name, bone: p.bone, color: r4(p.color), rough: Math.round(p.rough * 100) / 100, n: p.pos.length / 3, pos: enc(p.pos, Float32Array), idx: enc(tri, p.pos.length / 3 > 65535 ? Uint32Array : Uint16Array) };
});
// 武器：換成遊戲的劍的方向（劍刃朝 -y、護手沿 x、握的地方在原點）
let weapon = null;
if (weaponParts.length) {
  const grip = weaponParts.find(p => /grip|handle|握/i.test(p.name));
  const hold = ADJ.weaponHold ?? (grip ? (() => { const c = cOf(grip); let top = -1e9; for (let i = 2; i < grip.pos.length; i += 3) top = Math.max(top, grip.pos[i]); return [c[0], c[1], top - (top - c[2]) * .6]; })() : [0, 0, 0]);
  weapon = weaponParts.map(p => {
    const pos = []; for (let i = 0; i < p.pos.length; i += 3) { const x = p.pos[i] - hold[0], y = p.pos[i + 1] - hold[1], z = p.pos[i + 2] - hold[2]; pos.push(x, -z, y); }
    const tri = []; p.faces.forEach(f => { for (let k = 1; k + 1 < f.length; k++) tri.push(f[0], f[k], f[k + 1]); });
    return { name: p.name, color: r4(p.color), rough: Math.round(p.rough * 100) / 100, n: pos.length / 3, pos: enc(pos, Float32Array), idx: enc(tri, pos.length / 3 > 65535 ? Uint32Array : Uint16Array) };
  });
}
const result = { format: 'parts-1', source: require('path').basename(src), joints: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, r4(v)])), parts: outParts, ...(weapon ? { weapon } : {}) };
fs.writeFileSync(out, JSON.stringify(result));
console.log(`完成：${outParts.length} 個零件${weapon ? `＋武器 ${weapon.length} 個零件` : ''}，${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
console.log('關節：', JSON.stringify(result.joints));
const by = {}; outParts.forEach(p => (by[p.bone] = by[p.bone] || []).push(p.name)); for (const k in by) console.log(' ', k.padEnd(14), by[k].join('、'));
