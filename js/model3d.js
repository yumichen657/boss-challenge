// =====================================================================
// 3D 角色（VRM 模型，例如用 VRoid Studio 做的角色）
//
// 做法：
// 1. 用 three.js＋three-vrm 載入 .vrm 模型（角色檔案的 model.url）
// 2. 動作沿用 2D 骨架：player.pose 的每個角度（0＝朝下、π/2＝朝前）
//    → 換成 3D 骨頭「繞身體左右軸（X 軸）」的旋轉；手臂先從 T 字放下來再前後擺
// 3. 3D 角色畫在一張看不到的小畫布上，再貼回遊戲畫布上原本畫角色的位置
//    → 特效、劍光的前後關係完全不變；模型還沒載入好（或手機不支援）就先用 2D 的人
// 4. 模型用真實大小（公尺）計算，頭髮、裙子的物理（VRM 的彈簧骨）才會正確；畫到遊戲時再縮放
//
// 座標：three.js 的 y 往上、遊戲的 y 往下；模型面向 +Z，左手在 +X
// =====================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';

const BOX = { left: 105, right: 105, up: 100, down: 48 };   // 以髖部為中心要畫多大的範圍（遊戲座標的像素）
const models = {};                                         // 角色 id → { vrm, s(像素/公尺), ... }
let renderer = null, scene, camera;

function initRenderer() {
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { console.warn('3D 角色：這台裝置不支援 WebGL，改用 2D 角色', e); return false; }
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .01, 50);
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI * .9); sun.position.set(-.6, 1.4, 2); scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, .9));
  return true;
}

// ---- 零件模型（tools/blend-to-model.js 從 .blend 轉出來的 json）----
// 做出跟 VRM 一樣的介面（humanoid 的骨頭、update、表情），下面擺姿勢的程式就不用分兩套
const PARENT = {
  hips: null, spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck',
  rightShoulder: 'chest', rightUpperArm: 'rightShoulder', rightLowerArm: 'rightUpperArm', rightHand: 'rightLowerArm',
  leftShoulder: 'chest', leftUpperArm: 'leftShoulder', leftLowerArm: 'leftUpperArm', leftHand: 'leftLowerArm',
  rightUpperLeg: 'hips', rightLowerLeg: 'rightUpperLeg', rightFoot: 'rightLowerLeg',
  leftUpperLeg: 'hips', leftLowerLeg: 'leftUpperLeg', leftFoot: 'leftLowerLeg'
};
const b64 = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
async function loadParts(cfg) {
  const data = await (await fetch(cfg.url)).json();
  const scene = new THREE.Group(), bones = {}, J = data.joints;
  for (const n in PARENT) {                                 // 骨頭：每根放在關節的位置（相對於上一根），一開始都不轉＝T 字
    if (!J[n]) continue;
    const b = new THREE.Object3D(); b.name = n; const pj = PARENT[n] ? J[PARENT[n]] : [0, 0, 0];
    b.position.set(J[n][0] - pj[0], J[n][1] - pj[1], J[n][2] - pj[2]);
    (PARENT[n] ? bones[PARENT[n]] : scene).add(b); bones[n] = b;
  }
  const eyes = [], matCache = {};
  for (const p of data.parts) {
    const pos = b64(p.pos, Float32Array), idx = b64(p.idx, p.n > 65535 ? Uint32Array : Uint16Array);
    const j = J[p.bone] || J.head;
    for (let i = 0; i < pos.length; i += 3) { pos[i] -= j[0]; pos[i + 1] -= j[1]; pos[i + 2] -= j[2]; }   // 頂點改成「相對於骨頭」
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
    const key = p.color.join() + p.rough;
    const mat = matCache[key] || (matCache[key] = new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(p.color[0], p.color[1], p.color[2], THREE.LinearSRGBColorSpace), roughness: p.rough, side: THREE.DoubleSide }));
    const mesh = new THREE.Mesh(geo, mat); mesh.name = p.name;
    (bones[p.bone] || bones.head).add(mesh);
    if (p.bone === 'head' && /eye|iris|pupil|sparkle|shine|眼/i.test(p.name)) eyes.push(mesh);
  }
  // 眨眼：眼睛的零件放進一個以眼睛中心為原點的群組，眨眼＝把群組壓扁
  let eyeG = null;
  if (eyes.length) {
    const box = new THREE.Box3(); eyes.forEach(m => box.expandByObject(m)); const c = box.getCenter(new THREE.Vector3());
    eyeG = new THREE.Group(); eyeG.position.copy(c); bones.head.add(eyeG);
    eyes.forEach(m => { m.position.sub(c); eyeG.add(m); });
  }
  const get = n => bones[n] || null;
  // 模型自己的武器（轉檔時放在 data.weapon：已經轉成遊戲的劍的方向，握的地方在原點）
  let weapon = null;
  if (data.weapon) {
    weapon = new THREE.Group();
    for (const p of data.weapon) {
      const pos = b64(p.pos, Float32Array), idx = b64(p.idx, p.n > 65535 ? Uint32Array : Uint16Array);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeVertexNormals();
      weapon.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(p.color[0], p.color[1], p.color[2], THREE.LinearSRGBColorSpace), roughness: p.rough, metalness: .35, side: THREE.DoubleSide })));
    }
  }
  return {
    scene, weapon,
    humanoid: { getNormalizedBoneNode: get, getRawBoneNode: get, resetNormalizedPose() { for (const n in bones) bones[n].quaternion.identity(); } },
    expressionManager: { setValue(k, v) { if (k === 'blink' && eyeG) eyeG.scale.y = Math.max(.1, 1 - v); } },
    update() {}
  };
}

// ---- 載入一個角色的模型 ----
async function load(id, cfg) {
  let vrm;
  if (/\.json$/i.test(cfg.url)) vrm = await loadParts(cfg);
  else {
    const loader = new GLTFLoader(); loader.register(parser => new VRMLoaderPlugin(parser));
    const gltf = await loader.loadAsync(cfg.url);
    vrm = gltf.userData.vrm;
    VRMUtils.removeUnnecessaryVertices(gltf.scene);
    VRMUtils.combineSkeletons(gltf.scene);
    VRMUtils.rotateVRM0(vrm);                              // 舊版（VRM 0.x）的模型轉成面向 +Z
  }
  vrm.scene.traverse(o => { o.frustumCulled = false; });
  // 量 T 字姿勢時各骨頭的位置：腿長、手臂長、肩膀高度
  vrm.humanoid.resetNormalizedPose(); vrm.update(0); vrm.scene.updateMatrixWorld(true);
  const P = n => { const b = vrm.humanoid.getRawBoneNode(n); return b ? b.getWorldPosition(new THREE.Vector3()) : null; };
  const hips = P('hips'), uL = P('rightUpperLeg'), lL = P('rightLowerLeg'), ft = P('rightFoot');
  const uA = P('rightUpperArm'), lA = P('rightLowerArm'), hd = P('rightHand'), nk = P('neck');
  const leg = uL.distanceTo(lL) + lL.distanceTo(ft);
  const s = (14 + 14) / leg;                               // 讓 3D 的腿長＝2D 骨架的腿長（大腿 14＋小腿 14）
  const M = {
    vrm, s, hasUC: !!vrm.humanoid.getNormalizedBoneNode('upperChest'),
    bone: { ua: uA.distanceTo(lA) * s, fa: lA.distanceTo(hd) * s, to: (nk.y - hips.y) * s, shd: (nk.y - uA.y) * s },
    outer: new THREE.Group(), inner: new THREE.Group(), blinkT: 2, blink: 0
  };
  // 外層：放在髖部的位置、面向左時整個鏡像；內層：轉 yaw 度（側身稍微朝鏡頭）
  vrm.scene.position.set(-hips.x, -hips.y + ft.y, -hips.z);         // 髖部對到原點；再往上抬「腳踝高度」，腳底才會踩在地上（2D 的腳是腳踝的位置）
  M.inner.rotation.y = THREE.MathUtils.degToRad(cfg.yaw ?? 75);
  M.inner.add(vrm.scene); M.outer.add(M.inner);
  if (cfg.sword !== false) { M.sword = vrm.weapon || makeSword(cfg, s); M.inner.add(M.sword); }   // 模型有自己的劍就用模型的
  M.outer.visible = false; scene.add(M.outer);
  models[id] = M;
  if (typeof charId !== 'undefined' && charId === id) applyBones(id);
  console.log(`3D 角色「${id}」載入完成：腿長 ${leg.toFixed(2)} m，1 公尺＝${s.toFixed(1)} 像素`);
}

// 3D 的劍（握把在原點、劍身朝 -Y），長度跟 2D 的劍一樣（BONE.sw 像素）
function makeSword(cfg, s) {
  const grp = new THREE.Group(), L = 48 / s, u = 1 / s;   // u＝1 像素有幾公尺
  const blade = new THREE.Mesh(new THREE.BoxGeometry(3.2 * u, L, 1 * u), new THREE.MeshBasicMaterial({ color: cfg.bladeColor || 0xf1e6ff }));
  blade.position.y = -L / 2 - 2 * u;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(1 * u, L * .92, 1.4 * u), new THREE.MeshBasicMaterial({ color: cfg.edgeColor || 0xb48cff }));
  edge.position.y = -L / 2 - 2 * u;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(9 * u, 2 * u, 3 * u), new THREE.MeshStandardMaterial({ color: 0xe8c46a, metalness: .6, roughness: .35 }));
  guard.position.y = -1.5 * u;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.2 * u, 1.2 * u, 7 * u, 8), new THREE.MeshStandardMaterial({ color: 0x2a2233, roughness: .8 }));
  grip.position.y = 3 * u;
  grp.add(blade, edge, guard, grip);
  return grp;
}

// 3D 模型的手臂、軀幹長度跟 2D 不一樣 → 把 2D 骨架的長度改成跟模型一樣，劍光、命中特效才會對準 3D 的手
const BONE0 = Object.assign({}, BONE);
function applyBones(id) {
  const M = models[id];
  Object.assign(BONE, BONE0);
  if (M) Object.assign(BONE, M.bone);
}

// ---- 把 2D 姿勢套到 3D 骨頭 ----
const X = new THREE.Vector3(1, 0, 0), Zax = new THREE.Vector3(0, 0, 1);
const qP = a => new THREE.Quaternion().setFromAxisAngle(X, a);       // 前後擺（繞左右軸）
const qZ = a => new THREE.Quaternion().setFromAxisAngle(Zax, a);     // 手臂從 T 字放下來
const wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
function setBone(M, name, abs, parentAbs) {                          // abs＝這根骨頭最後的方向；存成「相對於上一根骨頭」的旋轉
  const n = M.vrm.humanoid.getNormalizedBoneNode(name); if (!n) return;
  n.quaternion.copy(parentAbs.clone().invert().multiply(abs));
}
function applyPose(M, P) {
  const lean = wrap(Math.PI - P.t);                                  // 身體前傾的角度（2D 的 t＝π 是站直）
  const hips = qP(lean * .3), spine = qP(lean * .6), chest = qP(lean * .85), top = qP(lean);
  const neck = qP(lean * .6), head = qP(lean * .3);                  // 頭比身體正一點，看起來在看前面
  const I = new THREE.Quaternion();
  setBone(M, 'hips', hips, I); setBone(M, 'spine', spine, hips);
  if (M.hasUC) { setBone(M, 'chest', chest, spine); setBone(M, 'upperChest', top, chest); }
  else setBone(M, 'chest', top, spine);
  setBone(M, 'neck', neck, top); setBone(M, 'head', head, neck);
  setBone(M, 'rightShoulder', top, top); setBone(M, 'leftShoulder', top, top);
  // 前手（靠鏡頭那隻＝右手，拿武器）；手臂原本是 T 字（右手朝 -X），先轉 +90° 朝下，再前後擺
  const down = qZ(Math.PI / 2), downL = qZ(-Math.PI / 2);
  const rU = qP(-P.aU).multiply(down), rL = qP(-P.aL).multiply(down), rH = qP(-P.sw).multiply(down);
  setBone(M, 'rightUpperArm', rU, top); setBone(M, 'rightLowerArm', rL, rU); setBone(M, 'rightHand', rH, rL);
  // 後手
  const lU = qP(-P.bU).multiply(downL), lL2 = qP(-P.bL).multiply(downL);
  setBone(M, 'leftUpperArm', lU, top); setBone(M, 'leftLowerArm', lL2, lU); setBone(M, 'leftHand', lL2, lL2);
  // 腳：前腳＝右腳（2D 的 l），後腳＝左腳（2D 的 r）；腳掌大致保持平的
  const legs = (side, T, S) => {
    const up = qP(-T), lo = qP(-S), ft = qP(-S * .35);
    setBone(M, side + 'UpperLeg', up, hips); setBone(M, side + 'LowerLeg', lo, up); setBone(M, side + 'Foot', ft, lo);
  };
  legs('right', P.lT, P.lS); legs('left', P.rT, P.rS);
}

// ---- 每一幀：擺姿勢 → 算物理 → 畫到小畫布 → 貼回遊戲畫布 ----
let lastT = performance.now(), last = null;
function draw(J, blitNow = true) {
  const p = player, M = models[charId];
  if (!M || !renderer) return false;
  const now = performance.now(), dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
  applyPose(M, p.pose);
  // 表情：眨眼、受傷時皺眉
  const em = M.vrm.expressionManager;
  if (em) {
    M.blinkT -= dt; if (M.blinkT <= 0) { M.blink = .14; M.blinkT = 2 + Math.random() * 3; }
    M.blink = Math.max(0, M.blink - dt);
    em.setValue('blink', M.blink > 0 ? Math.sin(M.blink / .14 * Math.PI) : 0);
    em.setValue('sad', p.hurtT > 0 ? 1 : 0);
  }
  for (const k in models) models[k].outer.visible = k === charId;
  const s = M.s, [hx, hy] = J.hip;
  M.outer.position.set(hx / s, -hy / s, 0);
  M.outer.scale.set(p.face, 1, 1);                                   // 面向左＝鏡像
  M.vrm.update(dt);                                                   // 彈簧骨（頭髮、裙子）的物理、表情
  if (M.sword) {                                                      // 劍：放在右手的位置，方向照 2D 的劍角度
    const hand = M.vrm.humanoid.getRawBoneNode('rightHand');
    M.outer.updateMatrixWorld(true);
    const v = hand.getWorldPosition(new THREE.Vector3()); M.inner.worldToLocal(v);
    M.sword.position.copy(v); M.sword.quaternion.copy(qP(-p.pose.sw));
  }
  // 鏡頭只照角色周圍一塊；小畫布的解析度跟著螢幕（手機高解析度螢幕會比較清楚）
  const T = g.getTransform(), ps = Math.min(2.5, Math.hypot(T.a, T.b));
  const W = BOX.left + BOX.right, H = BOX.up + BOX.down, cw = Math.round(W * ps), ch = Math.round(H * ps);
  const cv3 = renderer.domElement;
  if (cv3.width !== cw || cv3.height !== ch) renderer.setSize(cw, ch, false);
  camera.left = (hx - BOX.left) / s; camera.right = (hx + BOX.right) / s;
  camera.top = (-hy + BOX.up) / s; camera.bottom = (-hy - BOX.down) / s;
  camera.position.set(0, 0, 10); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  last = { x: hx - BOX.left, y: hy - BOX.up, w: W, h: H };
  if (blitNow) blit(1);
  return true;
}
function blit(alpha) {                                               // 把畫好的 3D 角色貼到遊戲畫布
  if (!last) return;
  const a = g.globalAlpha; g.globalAlpha = a * alpha; g.drawImage(renderer.domElement, last.x, last.y, last.w, last.h); g.globalAlpha = a;
}

// 用最後一次畫好的 3D 角色做單色剪影（衝擊幀的紅藍錯位、閃避的淡藍）
const tintCv = document.createElement('canvas'), tintG = tintCv.getContext('2d');
function tint(rgb, alpha, dx = 0) {
  if (!last || !renderer) return;
  const src = renderer.domElement;
  if (tintCv.width !== src.width || tintCv.height !== src.height) { tintCv.width = src.width; tintCv.height = src.height; }
  tintG.globalCompositeOperation = 'copy'; tintG.drawImage(src, 0, 0);
  tintG.globalCompositeOperation = 'source-atop'; tintG.fillStyle = `rgb(${rgb})`; tintG.fillRect(0, 0, tintCv.width, tintCv.height);
  const a = g.globalAlpha; g.globalAlpha = alpha; g.drawImage(tintCv, last.x + dx, last.y, last.w, last.h); g.globalAlpha = a;
}

// 殘影：把這一幀的 3D 角色染成單色、存成一張小圖（之後角色走掉了，殘影還留在原地慢慢淡掉）
const pool = [];
function snapshot(rgb) {
  if (!last || !renderer) return null;
  const src = renderer.domElement, c = pool.pop() || document.createElement('canvas'), cg = c.getContext('2d');
  c.width = src.width; c.height = src.height;
  cg.globalCompositeOperation = 'copy'; cg.drawImage(src, 0, 0);
  cg.globalCompositeOperation = 'source-atop'; cg.fillStyle = `rgb(${rgb})`; cg.fillRect(0, 0, c.width, c.height);
  return { cv: c, x: last.x, y: last.y, w: last.w, h: last.h };
}
function release(snap) { if (snap && pool.length < 24) pool.push(snap.cv); }   // 用完的小畫布留著重複用

// ---- 預先算圖（tools/bake-sprites.js 用）：把某個姿勢畫成一張圖，角色面向右、髖部在 (BOX.left, BOX.up) ----
function bake(id, P, ps) {
  const M = models[id]; if (!M || !renderer) return null;
  for (const k in models) models[k].outer.visible = k === id;
  M.outer.position.set(0, 0, 0); M.outer.scale.set(1, 1, 1);
  const em = M.vrm.expressionManager; if (em) { em.setValue('blink', 0); em.setValue('sad', 0); }
  for (let i = 0; i < 40; i++) { applyPose(M, P); M.vrm.update(1 / 60); }   // 讓頭髮、裙子的物理先穩定下來
  if (M.sword) {
    const hand = M.vrm.humanoid.getRawBoneNode('rightHand'); M.outer.updateMatrixWorld(true);
    const v = hand.getWorldPosition(new THREE.Vector3()); M.inner.worldToLocal(v);
    M.sword.position.copy(v); M.sword.quaternion.copy(qP(-P.sw));
  }
  const s = M.s, W = BOX.left + BOX.right, H = BOX.up + BOX.down, cw = Math.round(W * ps), ch = Math.round(H * ps);
  renderer.setSize(cw, ch, false);
  camera.left = -BOX.left / s; camera.right = BOX.right / s; camera.top = BOX.up / s; camera.bottom = -BOX.down / s;
  camera.position.set(0, 0, 10); camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = cw; c.height = ch; c.getContext('2d').drawImage(renderer.domElement, 0, 0);
  return c;
}

// ---- 角色欣賞：在另一張畫布上用「透視鏡頭」看 3D 模型，可以拖曳旋轉 ----
// getPose()：每一幀問外面要畫哪個姿勢（2D 骨架的角度），所以外面可以播動作
const loadingP = {};
function ensureModel(id) {                                         // 用到才載入（平常用圖片版的角色，模型不會先載入）
  if (models[id]) return Promise.resolve(models[id]);
  const cfg = CHARACTERS[id] && CHARACTERS[id].model;
  if (!cfg || !renderer) return Promise.reject(new Error('沒有 3D 模型'));
  if (!loadingP[id]) { M3D.loading[id] = true; loadingP[id] = load(id, cfg).finally(() => { M3D.loading[id] = false; }); }
  return loadingP[id].then(() => models[id]);
}
async function viewer(id, canvas, getPose) {
  const M = await ensureModel(id);
  const vr = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  vr.setClearColor(0x000000, 0); vr.outputColorSpace = renderer.outputColorSpace;
  const cam = new THREE.PerspectiveCamera(28, 1, .05, 100);
  // 先擺站姿量模型的大小（只量身體，不算劍），鏡頭距離照模型高度算（模型多大都看得到全身）
  applyPose(M, IDLE); M.vrm.update(0); M.outer.position.set(0, 0, 0); M.outer.scale.set(1, 1, 1); M.outer.rotation.set(0, 0, 0);
  M.outer.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(M.vrm.scene), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const hgt = size.y, floorY = box.min.y;
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(hgt * .28, 40), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: .28 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = floorY + .002; scene.add(shadow);
  let yaw = -.9, pitch = .08, drag = null, auto = true, alive = true, dist = 1;
  const down = e => { drag = { x: e.clientX, y: e.clientY, yaw, pitch }; auto = false; canvas.setPointerCapture(e.pointerId); };
  const move = e => { if (!drag) return; yaw = drag.yaw + (e.clientX - drag.x) * .012; pitch = clamp(drag.pitch + (e.clientY - drag.y) * .006, -.35, .6); };
  const up = () => { drag = null; };
  const wheel = e => { e.preventDefault(); dist = clamp(dist * (e.deltaY > 0 ? 1.1 : .9), .45, 1.6); };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('wheel', wheel, { passive: false });
  let lt = performance.now();
  const loop = now => {
    if (!alive) return;
    const dt = Math.min(.05, (now - lt) / 1000); lt = now;
    if (auto) yaw += dt * .45;
    const w = canvas.clientWidth, h = canvas.clientHeight, pr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * pr) || canvas.height !== Math.round(h * pr)) { vr.setPixelRatio(pr); vr.setSize(w, h, false); }
    cam.aspect = w / Math.max(1, h); cam.updateProjectionMatrix();
    const P = getPose(dt) || IDLE;
    for (const k in models) models[k].outer.visible = k === id;
    applyPose(M, P);
    const em = M.vrm.expressionManager;                              // 偶爾眨眼
    if (em) { M.blinkT -= dt; if (M.blinkT <= 0) { M.blink = .14; M.blinkT = 2 + Math.random() * 3; } M.blink = Math.max(0, M.blink - dt); em.setValue('blink', M.blink > 0 ? Math.sin(M.blink / .14 * Math.PI) : 0); em.setValue('sad', 0); }
    M.outer.position.set(0, ((P.hy ?? IDLE.hy) - IDLE.hy) * -1 / M.s, 0); M.outer.scale.set(1, 1, 1); M.outer.rotation.set(0, yaw, 0);
    M.vrm.update(dt);
    if (M.sword) { const hand = M.vrm.humanoid.getRawBoneNode('rightHand'); M.outer.updateMatrixWorld(true); const v = hand.getWorldPosition(new THREE.Vector3()); M.inner.worldToLocal(v); M.sword.position.copy(v); M.sword.quaternion.copy(qP(-P.sw)); }
    // 鏡頭：繞著角色轉（拖曳改 yaw、上下拖改 pitch、滾輪拉近拉遠）
    const fit = hgt * .62 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * dist * Math.max(1, .75 / (w / Math.max(1, h)));
    shadow.visible = true;
    cam.position.set(0, mid.y + Math.sin(pitch) * fit, Math.cos(pitch) * fit); cam.lookAt(0, mid.y, 0);
    vr.render(scene, cam);
    shadow.visible = false;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  return {
    close() {
      alive = false; scene.remove(shadow); shadow.geometry.dispose(); shadow.material.dispose();
      M.outer.rotation.set(0, 0, 0); M.outer.visible = false;
      canvas.removeEventListener('pointerdown', down); canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up); canvas.removeEventListener('pointercancel', up); canvas.removeEventListener('wheel', wheel);
      vr.dispose();
    },
    spin(v) { auto = v; }
  };
}

// ---- 對外的介面（給一般的 <script> 用）----
window.M3D = {
  ready: () => !!(renderer && models[charId]),
  draw, blit, tint, snapshot, release,
  onCharChange: id => applyBones(id),
  bake, box: BOX, bones: id => models[id] && models[id].bone,
  viewer, has: id => !!(renderer && CHARACTERS[id] && CHARACTERS[id].model),
  loading: {}
};
const LIVE = /[?&]live3d\b/.test(location.search);           // 網址加 ?live3d：即時 3D（算圖工具用）；不加：有算好的圖片就用圖片（js/sprites.js）
if (initRenderer()) {
  for (const id in CHARACTERS) {
    const cfg = CHARACTERS[id].model;
    if (!cfg || (CHARACTERS[id].sprite && !LIVE)) continue;
    M3D.loading[id] = true;
    load(id, cfg).catch(e => console.warn(`3D 角色「${id}」載入失敗，改用 2D`, e)).finally(() => { M3D.loading[id] = false; });
  }
}
