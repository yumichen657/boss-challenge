// 最小的 .blend 讀取器（解壓後的檔案）：讀區塊表＋SDNA（結構定義），可以依結構名讀欄位
const fs = require('fs');
function load(file) {
  const d = fs.readFileSync(file);
  const hdr = d.slice(0, 17).toString('latin1');
  let off, big = hdr.startsWith('BLENDER17');
  off = big ? 17 : 12;
  const blocks = [];
  while (off < d.length) {
    let code = d.slice(off, off + 4).toString('latin1').replace(/\0+$/, ''), sdna, ptr, len, nr;
    if (big) { sdna = d.readInt32LE(off + 4); ptr = d.readBigUInt64LE(off + 8); len = Number(d.readBigInt64LE(off + 16)); nr = Number(d.readBigInt64LE(off + 24)); off += 32; }
    else { len = d.readInt32LE(off + 4); ptr = d.readBigUInt64LE(off + 8); sdna = d.readInt32LE(off + 16); nr = d.readInt32LE(off + 20); off += 24; }
    blocks.push({ code, sdna, ptr, len, nr, off });
    off += len;
    if (code === 'ENDB') break;
  }
  const dnaB = blocks.find(b => b.code === 'DNA1');
  let p = dnaB.off; const rd4 = () => { const v = d.readInt32LE(p); p += 4; return v; };
  const align = () => { p = (p + 3) & ~3; };
  const strs = n => { const a = []; for (let i = 0; i < n; i++) { const e = d.indexOf(0, p); a.push(d.slice(p, e).toString('latin1')); p = e + 1; } return a; };
  const tag = t => { p = d.indexOf(t, p) + 4; };
  tag('NAME'); const names = strs(rd4());
  tag('TYPE'); const types = strs(rd4());
  tag('TLEN'); const tlen = []; for (let i = 0; i < types.length; i++) { tlen.push(d.readInt16LE(p)); p += 2; }
  tag('STRC'); const nst = rd4(); const structs = [];
  for (let i = 0; i < nst; i++) { const t = d.readInt16LE(p), nf = d.readInt16LE(p + 2); p += 4; const f = []; for (let j = 0; j < nf; j++) { f.push([types[d.readInt16LE(p)], names[d.readInt16LE(p + 2)]]); p += 4; } structs.push({ type: types[t], fields: f }); }
  const byType = {}; structs.forEach((s, i) => byType[s.type] = i);
  function fieldSize(t, n) {
    let base = n.startsWith('*') || n.startsWith('(*') ? 8 : tlen[types.indexOf(t)];
    const m = n.match(/\[(\d+)\]/g); let c = 1; if (m) m.forEach(x => c *= +x.slice(1, -1));
    return base * c;
  }
  function layout(si) {
    const s = structs[si]; if (s.lay) return s.lay; let o = 0; const lay = {};
    for (const [t, n] of s.fields) { const sz = fieldSize(t, n); const key = n.replace(/^\**\(?\**/, '').replace(/\)?\(.*$/, '').replace(/\[.*$/, ''); lay[key] = { t, n, o, sz }; o += sz; }
    return s.lay = lay;
  }
  const ptrMap = new Map(); blocks.forEach(b => { if (!ptrMap.has(b.ptr)) ptrMap.set(b.ptr, b); });
  // 指標位址在不同 ID 之間會重複 → 每個 ID 區塊後面的 DATA 自成一區，先在自己那區找
  let scope = null; blocks.forEach(b => { if (b.code !== 'DATA') { scope = b.scope = new Map(); scope.set(b.ptr, b); } else if (scope) { if (!scope.has(b.ptr)) scope.set(b.ptr, b); b.scope = scope; } });
  return { d, blocks, structs, byType, layout, ptrMap, types, tlen };
}
module.exports = { load };
// 依結構讀成 JS 物件（指標用 BigInt；內嵌結構會展開）
function reader(B) {
  const { d } = B; const prim = { char: [1, 'readInt8'], uchar: [1, 'readUInt8'], int8_t: [1, 'readInt8'], short: [2, 'readInt16LE'], ushort: [2, 'readUInt16LE'], int: [4, 'readInt32LE'], uint: [4, 'readUInt32LE'], float: [4, 'readFloatLE'], double: [8, 'readDoubleLE'], int64_t: [8, 'readBigInt64LE'], uint64_t: [8, 'readBigUInt64LE'], long: [8, 'readBigInt64LE'], ulong: [8, 'readBigUInt64LE'] };
  function readStruct(type, off, depth = 0) {
    const si = B.byType[type]; if (si === undefined) return null;
    const L = B.layout(si), o = {};
    for (const k in L) { const f = L[k], at = off + f.o;
      if (f.n.startsWith('*') || f.n.startsWith('(*')) { const dims = (f.n.match(/\[(\d+)\]/g) || []).map(x => +x.slice(1, -1)); if (!dims.length) o[k] = d.readBigUInt64LE(at); else o[k] = Array.from({ length: dims[0] }, (_, i) => d.readBigUInt64LE(at + 8 * i)); continue; }
      const dims = (f.n.match(/\[(\d+)\]/g) || []).map(x => +x.slice(1, -1));
      if (f.t === 'char' && dims.length === 1) { const e = d.indexOf(0, at); o[k] = d.slice(at, Math.min(e < 0 ? at + f.sz : e, at + f.sz)).toString('utf8'); continue; }
      if (prim[f.t]) { const [s, fn] = prim[f.t]; const cnt = f.sz / s; if (cnt === 1) o[k] = d[fn](at); else { const a = []; for (let i = 0; i < cnt; i++) a.push(d[fn](at + i * s)); o[k] = a; } continue; }
      if (depth < 4 && !dims.length) o[k] = readStruct(f.t, at, depth + 1);
    }
    return o;
  }
  const block = ptr => B.ptrMap.get(ptr);
  return { readStruct, block };
}
module.exports.reader = reader;
