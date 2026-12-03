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
const [src, out] = process.argv.slice(2);
if (!src || !out) { console.log('用法：node tools/blend-to-model.js <角色.blend> <輸出.json>'); process.exit(1); }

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
for (const b of B.blocks.filter(b => b.code === 'MA')) { SC = b.scope; const m = R.readStruct('Material', b.off); mats.set(b.ptr, { name: m.id.name.slice(2), rgb: [m.r, m.g, m.b], rough: m.roughness, metal: m.metallic }); }


const objs = [];
for (const b of B.blocks.filter(b => b.code === 'OB')) {
  SC = b.scope; const o = R.readStruct('Object', b.off);
  if (o.type !== 1) continue;                                 // 只要網格（燈、相機不要）
  if (o.parent) console.warn('注意：', o.id.name, '有父物件，目前沒處理');
  const me = meshes.get(o.data); if (!me) continue;
  const name = o.id.name.slice(2);
  let subsurf = 0, p = o.modifiers.first;
  while (p) { const mb = blk(p), md = R.readStruct('ModifierData', mb.off);
    if (md.type === 1) { const ss = R.readStruct('SubsurfModifierData', mb.off); subsurf += ss.renderLevels || ss.levels || 1; }
    else console.warn('注意：', name, '的修改器', md.name, '（種類', md.type, '）沒處理');
    p = md.next; }
  const mp = (me.mats[0] && mats.get(me.mats[0])) || { rgb: [.8, .8, .8], rough: .6 };
  objs.push({ name, pos: me.pos, faces: me.faces, loc: o.loc, rotmode: o.rotmode, rot: o.rot, quat: o.quat, size: o.size, subsurf, color: mp.rgb, rough: mp.rough ?? .6 });
}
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
const qm = ([w, x, y, z]) => [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]];
function em([a, b, c]) {                                       // Blender 的 XYZ 尤拉角
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return [[cb * cc, sa * sb * cc - ca * sc, ca * sb * cc + sa * sc], [cb * sc, sa * sb * sc + ca * cc, ca * sb * sc - sa * cc], [-sb, sa * cb, ca * cb]];
}
const toThree = ([x, y, z]) => [x, z, -y];                    // Blender：z 朝上、面向 -y → three.js：y 朝上、面向 +z
// 物件清單（不管是從 .blend 讀的，還是測試工具做的）→ 細分、套位置旋轉縮放、換座標
const objs = /\.objs\.json$/i.test(src) ? JSON.parse(fs.readFileSync(src, 'utf8')).objects : readBlend(src);
const parts = [];
for (const o of objs) {
  if (/floor|ground|地板/i.test(o.name)) continue;
  let g = { pos: o.pos, faces: o.faces };
  for (let k = 0; k < Math.min(3, o.subsurf || 0); k++) g = subdivide(g.pos, g.faces);
  const Rm = o.rotmode === 0 ? qm(o.quat) : em(o.rot);
  const w = [];
  for (let i = 0; i < g.pos.length; i += 3) {
    const v = [g.pos[i] * o.size[0], g.pos[i + 1] * o.size[1], g.pos[i + 2] * o.size[2]];
    w.push(...toThree([0, 1, 2].map(k => Rm[k][0] * v[0] + Rm[k][1] * v[1] + Rm[k][2] * v[2] + o.loc[k])));
  }
  parts.push({ name: o.name, pos: w, faces: g.faces, color: o.color, rough: o.rough ?? .6 });
}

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
for (const pt of parts) {
  const r = RULES.find(([re]) => re.test(pt.name));
  if (!r) { pt.bone = 'head'; continue; }
  pt.bone = /^[A-Z]/.test(r[1]) ? sideOf(pt) + r[1] : r[1];
}
// 頭以下的零件，如果中心在胸口高度就算胸口（例如胸前的蝴蝶結）
const legParts = parts.filter(p => p.bone.endsWith('UpperLeg')), shin = parts.filter(p => p.bone.endsWith('LowerLeg')), feet = parts.filter(p => p.bone.endsWith('Foot'));
const hipY = Math.max(...legParts.map(p => yr(p)[1])) - .07, kneeY = Math.min(...legParts.map(p => yr(p)[0])) + .01;
const ankleY = feet.length ? Math.max(...feet.map(p => yr(p)[1])) - .02 : Math.min(...shin.map(p => yr(p)[0]));
const neckP = find(/neck|脖/i)[0], neckY = neckP ? yr(neckP)[0] + .04 : hipY + 1;
const headP = find(/^face$|臉/i)[0], headY = headP ? yr(headP)[0] + .08 : neckY + .15;
for (const pt of parts) if (pt.bone === 'head' && center(pt)[1] < neckY) pt.bone = 'chest';
const J = { hips: [0, hipY, 0], spine: [0, hipY + (neckY - hipY) * .3, 0], chest: [0, hipY + (neckY - hipY) * .6, 0], neck: [0, neckY, 0], head: [0, headY, 0] };
for (const side of ['right', 'left']) {
  const sg = side === 'right' ? -1 : 1;
  const leg = legParts.find(p => sideOf(p) === side), lx = center(leg)[0];
  J[side + 'UpperLeg'] = [lx, hipY, 0]; J[side + 'LowerLeg'] = [lx, kneeY, 0]; J[side + 'Foot'] = [lx, ankleY, 0];
  // 手臂：從袖子／前臂／手掌的範圍找肩膀、手肘、手腕
  const ua = parts.find(p => p.bone === side + 'UpperArm'), fa = parts.find(p => p.bone === side + 'LowerArm'), hd = parts.find(p => p.bone === side + 'Hand');
  const sh = ext(ua, v => v[1] - Math.abs(v[0]) * .5); const shoulder = [sh[0] * .6, sh[1] - .04, 0];
  const faTop = ext(fa, v => v[1]), faBot = ext(fa, v => -v[1]);
  const elbow = [faTop[0], faTop[1] - .03, 0], wrist = hd ? [center(hd)[0], yr(hd)[1] - .03, 0] : [faBot[0], faBot[1], 0];
  J[side + 'Shoulder'] = [sg * .08, shoulder[1], 0]; J[side + 'UpperArm'] = shoulder; J[side + 'LowerArm'] = elbow; J[side + 'Hand'] = wrist;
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
const result = { format: 'parts-1', source: require('path').basename(src), joints: Object.fromEntries(Object.entries(J).map(([k, v]) => [k, r4(v)])), parts: outParts };
fs.writeFileSync(out, JSON.stringify(result));
console.log(`完成：${outParts.length} 個零件，${(fs.statSync(out).size / 1024).toFixed(0)} KB`);
console.log('關節：', JSON.stringify(result.joints));
const by = {}; outParts.forEach(p => (by[p.bone] = by[p.bone] || []).push(p.name)); for (const k in by) console.log(' ', k.padEnd(14), by[k].join('、'));
