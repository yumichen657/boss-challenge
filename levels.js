// =====================================================================
// 關卡表：每一關用 id 表示，網址 game.html?id=1 就是第 1 關
// boss：要打哪一隻（bosses/ 資料夾裡登記的名字）
// plats：樓層（x 左邊、y 高度、w 寬度；場地是 1440×810，地面在 y=740）
// =====================================================================
const LEVELS = [
  {
    id: 1, name: '真冰涼', boss: 'frost-golem',
    plats: [
      { x: 110, y: 600, w: 300 }, { x: 1030, y: 600, w: 300 },     // 一樓
      { x: 560, y: 465, w: 320 },                                  // 二樓（正中間）
      { x: 170, y: 335, w: 230 }, { x: 1040, y: 335, w: 230 }      // 三樓
    ]
  },
  {
    id: 2, name: '過動兒', boss: 'blade-demon', tier: 'extreme',   // tier: 'extreme'＝極難：主頁上這一格會有血紅色的火在燒（index.html）
    plats: [
      { x: 150, y: 600, w: 280 }, { x: 1010, y: 600, w: 280 },     // 一樓：躲居合用
      { x: 580, y: 465, w: 280 }                                   // 二樓（正中間）
    ]
  },
  {
    id: 3, name: '大鳥', boss: 'thunder-hawk',
    plats: [],                                                     // 沒有平台：改用「空戰」在空中打（js/player.js 的 air）
    air: {
      bounce: true,                                                // 空中砍中雷鷹（或羽毛以外的目標）→ 往上彈、補回二段跳
      hang: true,                                                  // 空中揮劍的一瞬間停在空中
      updrafts: { xs: [200, 450, 720, 990, 1240], n: 2, first: 2.5, every: 6.5, warn: .9, life: 5, w: 110, top: 250 }   // 上升氣流：每 6.5 秒換兩個位置，吹到 y≈250
    }
  },
  {
    id: 4, name: '時之魔女・刻', boss: 'time-witch',
    plats: [                                                       // 平台少一點：要靠走位躲
      { x: 180, y: 600, w: 240 }, { x: 1020, y: 600, w: 240 },
      { x: 600, y: 480, w: 240 }
    ]
  },
  {
    id: 5, name: '炎獄蠍', boss: 'magma-scorpion',
    plats: [                                                       // 平台高度 600：站上去岩柱打不到
      { x: 150, y: 600, w: 260 }, { x: 1030, y: 600, w: 260 },
      { x: 590, y: 470, w: 260 }
    ]
  },
  {
    id: 6, name: '齒輪機兵', boss: 'steam-golem',
    plats: [                                                       // 中間的走道比機兵的頭還高：衝刺時可以躲上去
      { x: 120, y: 610, w: 220 }, { x: 1100, y: 610, w: 220 },
      { x: 520, y: 480, w: 400 }
    ]
  },
  {
    id: 7, name: '懸絲傀儡師', boss: 'puppeteer',
    plats: [                                                       // 傀儡師飄在高處：從中間的平台跳上去打
      { x: 150, y: 600, w: 240 }, { x: 1050, y: 600, w: 240 },
      { x: 560, y: 480, w: 320 }
    ]
  },
  {
    id: 8, name: '森之古樹', boss: 'elder-tree',
    plats: [                                                       // 古樹長在中間偏右（x 820～1010）；平台可以拿來躲低的枝掃、鑽葉子牆的缺口
      { x: 120, y: 600, w: 240 }, { x: 1160, y: 600, w: 220 },
      { x: 470, y: 480, w: 250 }
    ]
  },
  {
    id: 9, name: '日月雙子', boss: 'twin-stars',
    plats: [
      { x: 150, y: 600, w: 240 }, { x: 1050, y: 600, w: 240 },
      { x: 560, y: 470, w: 320 }
    ]
  },
  {
    id: 10, name: '鏡之迴廊', boss: 'mirror-duke',
    plats: []                                                      // 沒有平台：重點是鏡子（鏡像、追光彈）
  },
  {
    id: 11, name: '水墨畫卷', boss: 'ink-sage',
    plats: []                                                      // 沒有平台：重點是墨量和硯台
  },
  {
    id: 12, name: '狐之夜', boss: 'nine-tails',
    plats: []                                                      // 沒有平台：重點是尾數（尾巴用光＝力竭）
  },
  {
    id: 13, name: '燃燒的城下町', boss: 'oni-samurai',
    plats: []                                                      // 沒有平台：重點是破甲（鎧甲打光＝跪下、12 秒沒有甲）
  },
  {
    id: 14, name: '雷鳴的山頂', boss: 'thunder-drum', tier: 'extreme',
    plats: []                                                      // 沒有平台：重點是節奏（每一招都落在鼓點上）
  },
  {
    id: 15, name: '流沙之海', boss: 'sand-queen',
    plats: []                                                      // 沒有平台：重點是流沙（沙地一直往女王那邊流、鑽沙留下流沙坑）
  },
  {
    id: 16, name: '冥河渡口', boss: 'styx-ferryman',
    plats: []                                                      // 沒有平台：重點是潮汐（滿潮坐船、退潮擱淺）
  },
  {
    id: 17, name: '無燈的庭院', boss: 'shadow-ninja',
    plats: []                                                      // 沒有平台：重點是光與影（燈籠的光裡傷害 ×1.4）
  },
  {
    id: 18, name: '燭照之北', boss: 'candle-dragon',
    plats: []                                                      // 沒有平台：重點是晝夜（睜眼目光追人、閉眼龍頭垂下）
  },
  {
    id: 19, name: '白虎嶺', boss: 'white-bone', tier: 'extreme',
    plats: []                                                      // 沒有平台：重點是骨堆重組（碎骨後打碎爬回去的骨堆）
  },
  {
    id: 20, name: '極光冰原', boss: 'ice-phoenix',
    plats: []                                                      // 沒有平台：重點是寒氣（站著不動會凍僵）
  },
  {
    id: 21, name: '千絲神社', boss: 'spider-bride',
    plats: []                                                      // 沒有平台：重點是蛛網（踩到變慢、絲引把人拉過去）
  },
  {
    id: 22, name: '觀星台', boss: 'star-seer',
    plats: []                                                      // 沒有平台：重點是星圖（星星依序連線、連完化成流星）
  },
  {
    id: 23, name: '蜃氣樓', boss: 'mirage-clam',
    plats: []                                                      // 沒有平台：重點是幻影（半透明、沒有影子的是假的）
  },
  {
    id: 24, name: '阿修羅道', boss: 'six-arm-asura', tier: 'extreme',
    plats: []                                                      // 沒有平台：重點是斷臂（彈刀打斷那隻手、那招不會再出）
  },
  {
    id: 25, name: '鞍馬山頂', boss: 'tengu-king',
    plats: []                                                      // 沒有平台：重點是羽盾（天狗羽越多牠越硬、羽刃出去時是破綻）
  },
  {
    id: 26, name: '雷獄・清涼殿', boss: 'nue', tier: 'extreme', theme: 'thunder',   // theme: 'thunder'＝主畫面卡片是紫色雷雲（最終關）
    plats: []                                                      // 沒有平台：開場黑雲試煉（撐過五招才亮血條）、過動、雷獄暴走、鵺鳴・終焉
  }
];
