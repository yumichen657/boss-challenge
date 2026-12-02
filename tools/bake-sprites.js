// =====================================================================
// 把 3D 角色（.vrm）預先算成一張張圖片（精靈圖）
//   用法：先在專案資料夾開網頁伺服器（python3 -m http.server 8765），再執行
//         node tools/bake-sprites.js <角色 id> <姿勢清單.json> [每格縮放]
//   姿勢清單：{ poses: [[t, aU, aL, bU, bL, lT, lS, rT, rS, sw], ...] }（從實際遊玩收集、分群挑出來的代表姿勢）
//   輸出：sprites/<id>.webp（所有格子排成一張大圖）＋ sprites/<id>.json（每格的姿勢、格子大小）
// 換成自己的模型：改角色檔案裡 model.url，重新跑這支程式就好
// =====================================================================
const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const [id = 'yuan', framesFile, psArg] = process.argv.slice(2);
const KEYS = ['t', 'aU', 'aL', 'bU', 'bL', 'lT', 'lS', 'rT', 'rS', 'sw'];
(async () => {
  const F = JSON.parse(fs.readFileSync(framesFile)), ps = +(psArg || 1.5);
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] }); const p = await b.newPage();
  p.on('console', m => console.log('[page]', m.text()));
  await p.goto(`http://localhost:8765/game.html?id=1&live3d`);
  await p.waitForFunction(id => window.M3D && M3D.bones && M3D.bones(id), id, { timeout: 60000 });
  const out = await p.evaluate(({ id, poses, KEYS, ps }) => {
    const B = M3D.box, cw = Math.round((B.left + B.right) * ps), ch = Math.round((B.up + B.down) * ps);
    const cols = Math.floor(4000 / cw), rows = Math.ceil(poses.length / cols);
    const atlas = document.createElement('canvas'); atlas.width = cols * cw; atlas.height = rows * ch; const ag = atlas.getContext('2d');
    poses.forEach((a, i) => { const P = {}; KEYS.forEach((k, j) => P[k] = a[j]); const c = M3D.bake(id, P, ps); ag.drawImage(c, (i % cols) * cw, Math.floor(i / cols) * ch); });
    return { url: atlas.toDataURL('image/webp', .9), meta: { cw, ch, cols, ps, box: B, bone: M3D.bones(id), keys: KEYS, poses } };
  }, { id, poses: F.poses, KEYS, ps });
  const dir = path.join(__dirname, '..', 'sprites');
  fs.writeFileSync(path.join(dir, id + '.webp'), Buffer.from(out.url.split(',')[1], 'base64'));
  fs.writeFileSync(path.join(dir, id + '.json'), JSON.stringify(out.meta));
  console.log('完成', out.meta.poses.length, '格，每格', out.meta.cw, '×', out.meta.ch);
  await b.close();
})();
