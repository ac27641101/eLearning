/* 力與運動互動專區「力與運動實驗室」的題材與數值表。
   事實出處（ev）都要在 ../data.js 的題目、解說裡找得到；數值公式放在這裡，讓測試可以驗算。 */
(function (root) {
  'use strict';
  const D = {};

  /* ---------- 4-1 地球引力 ---------- */
  /* 接觸力與超距力：把力的來源和物體「隔出一段什麼都沒有的空隙」，接觸力就傳不過去，超距力不受影響 */
  D.CONTACT = [
    { t: '牛拉車（獸力）', a: '🐂', b: '🛒', kind: 'touch', ev: '牛拉車（獸力）' },
    { t: '搬運重物（人力）', a: '🧑', b: '📦', kind: 'touch', ev: '搬運重物（人力）' },
    { t: '風箏在風中飄動（風力）', a: '💨', b: '🪁', kind: 'touch', ev: '風箏在風中飄動（風力）' },
    { t: '水推動水車轉動（水力）', a: '💧', b: '⚙️', kind: 'touch', ev: '水推動水車轉動（水力）' },
    { t: '磁鐵吸引迴紋針（磁力）', a: '🧲', b: '📎', kind: 'far', ev: '磁鐵吸引迴紋針（磁力）' },
    { t: '樹葉向下掉落（地球引力）', a: '🌍', b: '🍃', kind: 'far', ev: '樹葉向下掉落（地球引力）' },
    { t: '磁鐵吸在白板上', a: '🧲', b: '⬜', kind: 'far', ev: '磁鐵吸在白板上' }
  ];

  D.RUNNERS = [
    { n: '小宇', e: '🏃' }, { n: '志凱', e: '🏃' }, { n: '皓皓', e: '🏃' },
    { n: '家菱', e: '🏃' }, { n: '妍妍', e: '🏃' }, { n: '小真', e: '🏃' }
  ];
  D.RACE = {
    distance: 100,                 /* 公尺：相同距離比時間 */
    seconds: 30,                   /* 秒：相同時間比距離 */
    times: [14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24],
    dists: [140, 150, 160, 170, 180, 190, 200, 210, 220],
    evDist: '距離相同時，花的時間愈少，速度愈快',
    evTime: '時間相同時，跑的距離愈長，速度愈快'
  };
  /* race.mode 'dist'：v 是花的秒數，愈小愈快；'time'：v 是跑的公尺數，愈大愈快 */
  D.makeRace = function (mode, rnd) {
    rnd = rnd || Math.random;
    const sh = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; };
    const names = sh(D.RUNNERS).slice(0, 3);
    const vals = sh(mode === 'dist' ? D.RACE.times : D.RACE.dists);
    const used = [];
    for (let i = 0; i < vals.length && used.length < 3; i++) {
      if (used.every(u => Math.abs(u - vals[i]) >= (mode === 'dist' ? 2 : 10))) used.push(vals[i]);
    }
    return { mode: mode, runners: names.map((r, i) => ({ n: r.n, e: r.e, v: used[i] })) };
  };
  D.rankOf = function (race) {
    const a = race.runners.slice();
    a.sort((x, y) => race.mode === 'dist' ? x.v - y.v : y.v - x.v);
    return a.map(r => r.n);
  };

  /* 滑梯：滑梯長度固定，只改高度。長尾夾被撞開的距離 ＝ 高度 × 係數（愈高愈遠） */
  D.SLIDE = {
    heights: [5, 10, 15, 20],
    scales: [1.6, 1.8, 2.0, 2.2],
    dist: function (h, s) { return Math.round(h * s); },
    ev1: '從愈高處滑下，到達桌面的速度愈快',
    ev2: '速度愈快，動能愈大，長尾夾被撞得愈遠',
    ev3: '要比較的是高度，所以滑梯長度要相同才能比較'
  };

  /* ---------- 4-2 力的測量 ---------- */
  D.SPRING = {
    unit: 20,                      /* 每個砝碼 20 公克重 */
    L0: [6, 7, 8],                 /* 彈簧原長（公分） */
    k: [0.5, 1, 1.5],              /* 每個砝碼讓彈簧伸長幾公分（彈性限度內） */
    limit: 6,                      /* 最多掛 6 個，再多就超過彈性限度 */
    len: function (L0, k, n) { return L0 + k * n; },
    /* 預測題的四個選項（公分）：第一個是正確的伸長量 k×m，其他三個是常見的算錯（互不相同） */
    options: function (L0, k, m) {
      const cands = [k * m, k * (m - 1), k * (m + 1), L0 + k * m, 2 * k * m, k * m + 0.5];
      const vals = [];
      cands.forEach(function (c) { if (vals.indexOf(c) < 0) vals.push(c); });
      const opts = vals.slice(0, 4);
      if (opts.indexOf(k * m) < 0) opts[3] = k * m;
      return opts;
    },
    ev: ['伸長長度＝總長度－原長', '視線要和彈簧末端同高', '20 公克砝碼表示 20 公克重的力向下拉', '超過彈性限度，彈簧就無法恢復原狀', '每多一個砝碼就多伸長 1 公分']
  };
  D.SCALE = {
    max: 250,
    step: 10,
    offsets: [10, 20],
    objects: [
      { t: '原子筆', a: '✏️', w: 10 },
      { t: '橡皮擦', a: '🧽', w: 30 },
      { t: '膠水', a: '🧴', w: 40 },
      { t: '剪刀', a: '✂️', w: 70 },
      { t: '一袋小番茄', a: '🍅', w: 40 }
    ],
    /* 題本：用彈簧比重量，伸長 原子筆 1.3、橡皮擦 3.1、膠水 3.9、剪刀 6.9 公分 → 重量順序 */
    order: ['原子筆', '橡皮擦', '膠水', '剪刀'],
    ev: ['使用彈簧秤時要先歸零', '超過彈簧秤的最大刻度', '小番茄是 40 公克重', '原子筆 1.3、橡皮擦 3.1、膠水 3.9、剪刀 6.9 公分']
  };
  D.TUG = {
    forces: [0, 50, 100, 150, 200, 250],
    result: function (l, r) { return l > r ? 'left' : l < r ? 'right' : 'stay'; },
    /* 預測題：給定結果和左邊的力，右邊可以用哪些力 */
    pool: function (res, l) {
      return D.TUG.forces.filter(function (f) { return res === 'stay' ? f === l : res === 'left' ? f < l : f > l; });
    },
    ev: ['往施力大的那一邊移動', '一樣大就不動']
  };

  /* ---------- 4-3 摩擦力 ---------- */
  D.COIN = {
    mats: [
      { id: 'card', t: '卡紙', base: 3.0 },     /* 光滑，摩擦力小，滑得遠 */
      { id: 'sand', t: '砂紙', base: 1.2 }      /* 粗糙，摩擦力大，滑得短 */
    ],
    heights: [10, 15, 20, 25],
    dist: function (h, mat, j) { return Math.round(h * mat.base) + (j || 0); },
    ev: ['卡紙比較光滑，摩擦力較小，硬幣滑得較遠', '摩擦力愈大，阻礙運動愈多，滑行距離愈短', '摩擦力是阻礙物體運動的力，方向和運動方向相反', '要比較的是接觸面材質，所以其他條件（如高度）都要相同']
  };
  D.ARROW = {
    ev: ['和運動方向相同的力讓物體變快，相反的力讓物體變慢', '摩擦力是阻礙物體運動的力，方向和運動方向相反']
  };
  /* 增加或減少摩擦力：need 'more'＝要增加；'less'＝要減少 */
  D.APPLY = [
    { t: '雨鞋鞋底', a: '🥾', need: 'more', story: '下雨天，鞋底踩在濕地板上一直打滑。', ev: '雨鞋鞋底' },
    { t: '腳踏車握把', a: '🚲', need: 'more', story: '騎車時，手一直從握把上滑掉。', ev: '腳踏車握把的材質' },
    { t: '衣架', a: '🧥', need: 'more', story: '掛在衣架上的衣服，一直滑下來掉到地上。', ev: '植絨衣架' },
    { t: '工作手套', a: '🧤', need: 'more', story: '搬東西時，手裡的東西一直滑掉。', ev: '工作手套' },
    { t: '滑草', a: '🛷', need: 'less', story: '想在草坡上滑得又快又順。', ev: '滑草時墊紙板' },
    { t: '門的鉸鏈', a: '🚪', need: 'less', story: '門一開一關就卡卡作響，推起來很費力。', ev: '門鉸鏈上潤滑油' },
    { t: '汽車車身', a: '🚗', need: 'less', story: '車子開得很快時，被空氣擋得很費力。', ev: '流線型車體' },
    { t: '滑水道', a: '🛝', need: 'less', story: '想讓小朋友從滑水道上順順地滑下來。', ev: '有水流的滑水道' }
  ];

  /* ---------- 4-4 自由落體 ---------- */
  D.DROP = {
    h: 2,                          /* 公尺 */
    t0: 0.64,                      /* 沒有空氣時，不論輕重都是這個時間：√(2×2÷9.8) ≈ 0.64 秒 */
    pairs: [
      { a: { t: '石頭', e: '🪨', f: 1.0 }, b: { t: '羽毛', e: '🪶', f: 4.0 }, ev: '羽毛受到的空氣阻力影響較大' },
      { a: { t: '攤平的紙', e: '📄', f: 3.2 }, b: { t: '揉成團的紙', e: '🧻', f: 1.2 }, ev: '紙團和空氣的接觸面積小，受到的阻力小，落得比較快' },
      { a: { t: '大葉子', e: '🍂', f: 3.4 }, b: { t: '小葉子', e: '🍃', f: 2.4 }, ev: '較小的葉子受到的空氣阻力較小' }
    ],
    time: function (o, air) { return air ? Math.round(D.DROP.t0 * o.f * 100) / 100 : D.DROP.t0; },
    ev: ['沒有空氣阻力時，物體落下的快慢和輕重無關']
  };
  /* 揉紙：揉得愈緊，和空氣接觸的面積愈小，阻力愈小 */
  D.CRUMPLE = {
    areas: [1, 0.7, 0.45, 0.25, 0.12],
    f: function (a) { return 1 + 2.2 * a; },
    time: function (lv) { return Math.round(D.DROP.t0 * D.CRUMPLE.f(D.CRUMPLE.areas[lv]) * 100) / 100; },
    ev: '紙團和空氣的接觸面積小，受到的阻力小'
  };
  /* 六種力：人力、獸力、風力、水力是接觸力；磁力、地球引力是超距力 */
  D.SIX = [
    { t: '搬運重物', a: '📦', f: 'man', ev: '搬運重物' },
    { t: '牛拉車', a: '🐂', f: 'animal', ev: '牛拉車' },
    { t: '風箏隨風飄動', a: '🪁', f: 'wind', ev: '風箏隨風飄動' },
    { t: '水推動水車轉動', a: '💧', f: 'water', ev: '水推動水車轉動' },
    { t: '磁鐵吸引迴紋針', a: '🧲', f: 'magnet', ev: '磁鐵吸引迴紋針' },
    { t: '沙漏的沙往下掉', a: '⏳', f: 'gravity', ev: '沙漏的沙往下掉' }
  ];
  D.FORCES = [
    { id: 'man', t: '人力', group: 'touch' }, { id: 'animal', t: '獸力', group: 'touch' },
    { id: 'wind', t: '風力', group: 'touch' }, { id: 'water', t: '水力', group: 'touch' },
    { id: 'magnet', t: '磁力', group: 'far' }, { id: 'gravity', t: '地球引力', group: 'far' }
  ];

  /* ---------- 魔王：設計公平的實驗 ---------- */
  D.DESIGN = {
    vars: [
      { id: 'height', t: '斜坡的高度', a: '10 公分', b: '20 公分' },
      { id: 'mat', t: '斜坡的材質', a: '卡紙', b: '砂紙' },
      { id: 'coin', t: '滑下的硬幣', a: '一元硬幣', b: '五元硬幣' }
    ],
    goals: [
      { v: 'height', q: '斜坡的高度會不會影響硬幣滑行的距離？' },
      { v: 'mat', q: '接觸面的材質會不會影響硬幣滑行的距離？' }
    ],
    h: { a: 10, b: 20 }, midH: 15
  };

  root.SCI4_LAB = D;
  if (typeof module !== 'undefined') module.exports = D;
})(typeof window !== 'undefined' ? window : this);
