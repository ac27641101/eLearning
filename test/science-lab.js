'use strict';

/* 自然互動專區「力與運動實驗室」（science-ch4/lab）：
   1. 不碰星星：不讀寫 el-score／el-review、不載入 unit-score.js 和 subject-play.js，localStorage 只用 sci4-lab: 開頭。
   2. 沒有任何聲音：不用 AudioContext、Audio、<audio>（只允許 speechSynthesis 朗讀）。
   3. 題材的出處關鍵句（ev）和事實（接觸力、六種力、增減摩擦力、重量順序）都要和 science-ch4/data.js 的題目一致。
   4. 所有數值（彈簧、彈簧秤、拔河、斜坡、落體、揉紙、賽跑）都重新驗算。
   執行：node test/science-lab.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'science-ch4', 'lab');

function loadUnits() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'science-ch4', 'data.js'), 'utf8'), ctx);
  return ctx.window.UNITS;
}
function loadLab() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(dir, 'data.js'), 'utf8'), ctx);
  return ctx.window.SCI4_LAB;
}

function testNoScores(js, html) {
  ['el-score', 'el-review', 'UnitScore', 'commitLevel', 'firestore', 'ELFirebase', 'sessionStorage'].forEach(w => {
    assert.ok(!js.includes(w), 'lab.js must not touch ' + w);
  });
  assert.ok(!html.includes('unit-score.js'), 'page does not load unit-score.js');
  assert.ok(!html.includes('subject-play.js'), 'page does not run the level engine');
  assert.ok(js.includes("const KEY = 'sci4-lab:';"), 'storage prefix is sci4-lab:');
  const keyUses = [...js.matchAll(/\.(?:getItem|setItem|removeItem)\(([^,)]+)/g)].map(m => m[1].trim());
  assert.ok(keyUses.length > 0);
  keyUses.forEach(k => assert.ok(/^KEY \+/.test(k), 'storage key must start with KEY: ' + k));
  assert.ok(!/localStorage\.clear|storage\.clear|store\(\)\.clear/.test(js), 'never clears storage');
}

function testNoSound(js, html, css) {
  [js, html].forEach(s => {
    assert.ok(!/AudioContext|webkitAudioContext|new Audio\(|<audio|createOscillator|\.play\(\)/.test(s), 'no sound APIs');
  });
  assert.ok(!/mute/i.test(html), 'no mute button because there is no sound');
  assert.ok(!/@font-face/.test(css));
}

function testGate(html, js) {
  const head = html.slice(0, html.indexOf('</head>'));
  const gate = head.indexOf('../../assets/gate.js?v=');
  assert.ok(gate > 0, 'gate.js is in <head>');
  assert.ok(gate < head.indexOf('<link'), 'gate.js runs before styles, like the other pages');
  assert.ok(html.includes('id="backBtn"'), 'has a back button');
  assert.ok(js.includes("root.location.href = '../../interactive/'"), 'back from the map goes up one layer to the interactive hub');
  assert.ok(html.indexOf('data.js') < html.indexOf('lab.js'), 'data.js loads before lab.js');
}

function testHub() {
  const hub = fs.readFileSync(path.join(root, 'interactive', 'index.html'), 'utf8');
  assert.ok(hub.includes('href="../science-ch4/lab/"'), 'hub has a card for the force-and-motion lab');
  assert.ok(hub.includes('href="../science-ch3/lab/"'), 'the existing 水溶液 card is still there');
}

function testFacts(L, units) {
  const corpus = JSON.stringify(units).replace(/\\n/g, '');
  const lv = id => { let f = null; units.forEach(u => u.levels.forEach(l => { if (l.id === id) f = l; })); return f; };
  const need = (ev, where) => assert.ok(corpus.includes(ev), where + ' ← "' + ev + '" not found in science-ch4/data.js');

  /* 4-1 接觸力／超距力：lab 的分類要和 u1l1 一致 */
  const bins = {};
  lv('u1l1').items.forEach(i => { bins[i.t] = i.bin; });
  L.CONTACT.forEach(c => {
    assert.strictEqual(bins[c.t], c.kind, 'contact kind matches u1l1: ' + c.t);
    need(c.ev, 'contact');
  });
  assert.ok(L.CONTACT.filter(c => c.kind === 'touch').length >= 3 && L.CONTACT.filter(c => c.kind === 'far').length === 3, '≥3 touch + exactly 3 far cards for a 6-card round');
  assert.ok(!L.CONTACT.some(c => c.t.includes('雨從天上落下')), 'the 推定 rain item is left out');

  /* 賽跑：產生的資料一定可以比出名次 */
  need(L.RACE.evDist, 'race dist');
  need(L.RACE.evTime, 'race time');
  for (let i = 0; i < 3000; i++) {
    ['dist', 'time'].forEach(mode => {
      const r = L.makeRace(mode);
      assert.strictEqual(r.runners.length, 3);
      assert.strictEqual(new Set(r.runners.map(x => x.n)).size, 3, 'runner names differ');
      assert.strictEqual(new Set(r.runners.map(x => x.v)).size, 3, 'values differ');
      const rank = L.rankOf(r);
      for (let k = 0; k + 1 < 3; k++) {
        const a = r.runners.find(x => x.n === rank[k]);
        const b = r.runners.find(x => x.n === rank[k + 1]);
        if (mode === 'dist') assert.ok(a.v < b.v, 'less time is faster');
        else assert.ok(a.v > b.v, 'more distance is faster');
      }
    });
  }
  /* 課本例題也照同一個規則：16/21/20 秒、110/80/105 公尺 */
  assert.deepStrictEqual(Array.from(L.rankOf({ mode: 'dist', runners: [{ n: '小宇', v: 16 }, { n: '志凱', v: 21 }, { n: '皓皓', v: 20 }] })), ['小宇', '皓皓', '志凱']);
  assert.deepStrictEqual(Array.from(L.rankOf({ mode: 'time', runners: [{ n: '甲', v: 110 }, { n: '乙', v: 80 }, { n: '丙', v: 105 }] })), ['甲', '丙', '乙']);

  /* 滑梯：愈高愈遠、每一種係數都單調 */
  [L.SLIDE.ev1, L.SLIDE.ev2, L.SLIDE.ev3].forEach(e => need(e, 'slide'));
  L.SLIDE.scales.forEach(s => {
    let prev = -1;
    L.SLIDE.heights.forEach(h => { const d = L.SLIDE.dist(h, s); assert.ok(d > prev, 'distance grows with height'); assert.strictEqual(d, Math.round(h * s)); prev = d; });
    assert.ok(L.SLIDE.dist(20, s) <= 44, 'clip stays inside the stage');
  });
  assert.ok(L.SLIDE.heights.includes(10) && L.SLIDE.heights.includes(15), 'heights 10 and 15 are the textbook values');

  /* 彈簧：總長度＝原長＋k×n；伸長＝總長度－原長；每一個組合都能出 4 個互不相同、含正解的選項 */
  L.SPRING.ev.forEach(e => need(e, 'spring'));
  assert.strictEqual(L.SPRING.unit, 20);
  assert.ok(L.SPRING.L0.includes(7), '7 cm is the textbook original length');
  assert.ok(L.SPRING.k.includes(1), 'k=1 matches the textbook exercise "每多一個砝碼就多伸長 1 公分"');
  L.SPRING.L0.forEach(L0 => L.SPRING.k.forEach(k => {
    for (let n = 0; n <= L.SPRING.limit; n++) {
      assert.strictEqual(L.SPRING.len(L0, k, n), L0 + k * n);
      assert.strictEqual(L.SPRING.len(L0, k, n) - L0, k * n, 'stretch = total - original');
      assert.ok((L0 + k * n) * 2 % 1 === 0, 'readings are multiples of 0.5 cm');
      assert.ok(L.SPRING.len(L0, k, n) <= 18, 'fits the 18 cm ruler: ' + [L0, k, n]);
    }
    [4, 5].forEach(m => {
      const o = L.SPRING.options(L0, k, m);
      assert.strictEqual(o.length, 4);
      assert.strictEqual(new Set(o).size, 4, 'options differ: ' + [L0, k, m]);
      assert.ok(o.includes(k * m), 'correct stretch is an option');
      assert.ok(m <= L.SPRING.limit);
    });
    assert.ok(L.SPRING.len(L0, k, 3) <= 18);
  }));
  /* 魔王：神祕袋 2–5 個砝碼，不超過彈性限度 */
  [2, 3, 4, 5].forEach(u => assert.ok(u <= L.SPRING.limit));

  /* 彈簧秤 */
  L.SCALE.ev.forEach(e => need(e, 'scale'));
  assert.ok(L.SCALE.objects.every(o => o.w % L.SCALE.step === 0 && o.w > 0 && o.w <= L.SCALE.max), 'weights are on the 10 gf grid and under the max');
  assert.ok(L.SCALE.offsets.every(o => o % L.SCALE.step === 0 && o > 0), 'zero offsets are visible ticks');
  assert.strictEqual(L.SCALE.objects.find(o => o.t === '一袋小番茄').w, 40, 'tomatoes are 40 gf (課堂練習 4-2)');
  const w = n => L.SCALE.objects.find(o => o.t === n).w;
  for (let i = 0; i + 1 < L.SCALE.order.length; i++) assert.ok(w(L.SCALE.order[i]) < w(L.SCALE.order[i + 1]), 'weight order matches 題本 第17回 五: ' + L.SCALE.order[i]);
  assert.ok(new Set(L.SCALE.objects.map(o => o.w)).size >= 4, 'enough different weights to always pick two that differ');

  /* 拔河 */
  L.TUG.ev.forEach(e => need(e, 'tug'));
  assert.strictEqual(L.TUG.result(100, 200), 'right');
  assert.strictEqual(L.TUG.result(200, 200), 'stay');
  assert.strictEqual(L.TUG.result(200, 100), 'left');
  [50, 100, 150, 200].forEach(l => ['left', 'stay', 'right'].forEach(res => {
    const p = L.TUG.pool(res, l);
    assert.ok(p.length > 0, 'boss tug has a right-side force for ' + res + '/' + l);
    p.forEach(r => assert.strictEqual(L.TUG.result(l, r), res));
  }));
  [100, 150, 200].forEach(l => {
    assert.ok(L.TUG.forces.includes(l - 50) && L.TUG.forces.includes(l + 50) && l + 50 <= 250 && l - 50 >= 0, 'u2-tug can always reach left / stay / right with ±50');
  });

  /* 摩擦力：卡紙比砂紙光滑，同一高度滑得遠；高度愈高愈遠；誤差 ±1 不會翻盤 */
  L.COIN.ev.forEach(e => need(e, 'coin'));
  const card = L.COIN.mats.find(m => m.id === 'card');
  const sand = L.COIN.mats.find(m => m.id === 'sand');
  L.COIN.heights.forEach(h => [-1, 0, 1].forEach(j => [-1, 0, 1].forEach(j2 => {
    assert.ok(L.COIN.dist(h, card, j) > L.COIN.dist(h, sand, j2), 'card slides farther than sandpaper at height ' + h);
    assert.ok(L.COIN.dist(h, card, j) <= 80 && L.COIN.dist(h, sand, j2) >= 1, 'inside the 80 cm track');
  })));
  for (let i = 0; i + 1 < L.COIN.heights.length; i++) assert.ok(L.COIN.dist(L.COIN.heights[i + 1], card, -1) > L.COIN.dist(L.COIN.heights[i], card, 1), 'higher slides farther');
  /* 魔王設計題：兩個測試題的距離順序 */
  const G = L.DESIGN;
  assert.ok(L.COIN.dist(G.h.b, card, 0) > L.COIN.dist(G.h.a, card, 0), 'higher → farther');
  assert.ok(L.COIN.dist(G.midH, card, 0) > L.COIN.dist(G.midH, sand, 0), 'sandpaper → shorter');
  assert.deepStrictEqual(Array.from(G.goals.map(g => g.v).sort()), ['height', 'mat']);
  assert.ok(G.goals.every(g => G.vars.some(v => v.id === g.v)));
  L.ARROW.ev.forEach(e => need(e, 'arrow'));

  /* 增加／減少摩擦力：要和 u3l1 的分類一致 */
  const fr = {};
  lv('u3l1').items.forEach(i => { fr[i.t] = i.bin; });
  L.APPLY.forEach(a => {
    need(a.ev, 'apply');
    const key = Object.keys(fr).find(k => k.includes(a.ev) || a.ev.includes(k));
    assert.ok(key, 'apply item exists in u3l1: ' + a.ev);
    assert.strictEqual(fr[key], a.need, 'apply need matches u3l1: ' + a.t);
    assert.ok(!/增加|減少|粗糙|光滑|潤滑/.test(a.story), 'story does not name the answer: ' + a.t);
  });
  assert.ok(L.APPLY.filter(a => a.need === 'more').length >= 2 && L.APPLY.filter(a => a.need === 'less').length >= 2);

  /* 落體 */
  L.DROP.ev.forEach(e => need(e, 'drop'));
  assert.ok(Math.abs(L.DROP.t0 - Math.sqrt(2 * L.DROP.h / 9.8)) < 0.01, 'no-air time is √(2h/g)');
  L.DROP.pairs.forEach(p => {
    need(p.ev, 'drop pair ' + p.a.t);
    assert.ok(L.DROP.time(p.a, true) !== L.DROP.time(p.b, true), 'in air the two land at different times: ' + p.a.t);
    assert.strictEqual(L.DROP.time(p.a, false), L.DROP.time(p.b, false), 'no air → same time');
    assert.ok(L.DROP.time(p.a, true) >= L.DROP.t0 && L.DROP.time(p.b, true) >= L.DROP.t0, 'air never makes it faster');
    assert.ok(L.DROP.time(p.a, true) <= 3 && L.DROP.time(p.b, true) <= 3, 'animation stays short');
  });
  const tm = n => { let f = null; L.DROP.pairs.forEach(p => [p.a, p.b].forEach(o => { if (o.t === n) f = L.DROP.time(o, true); })); return f; };
  assert.ok(tm('石頭') < tm('羽毛'), '石頭先落地');
  assert.ok(tm('揉成團的紙') < tm('攤平的紙'), '揉成團的紙比攤平的紙快');
  assert.ok(tm('小葉子') < tm('大葉子'), '較小的葉子先落地');

  /* 揉紙：愈緊愈快；兩個目標門檻剛好各只有一部分等級過關 */
  need(L.CRUMPLE.ev, 'crumple');
  for (let i = 0; i + 1 < L.CRUMPLE.areas.length; i++) assert.ok(L.CRUMPLE.time(i) > L.CRUMPLE.time(i + 1), 'tighter is faster');
  assert.strictEqual(L.CRUMPLE.time(0), L.DROP.time(L.DROP.pairs[1].a, true), 'a flat sheet matches the 攤平的紙 in the drop lab');
  const gain = lv => Math.round((L.CRUMPLE.time(0) - L.CRUMPLE.time(lv)) * 100) / 100;
  assert.ok(gain(1) < 0.5 && gain(2) >= 0.5, 'goal 0.5 s needs level 2');
  assert.ok(gain(2) < 1 && gain(3) >= 1, 'goal 1 s needs level 3');
  assert.ok(L.CRUMPLE.time(0) <= 3);

  /* 六種力 */
  const six = {};
  lv('u4l3').items.forEach(i => { six[i.t] = i.bin; });
  L.SIX.forEach(c => {
    need(c.ev, 'six');
    assert.strictEqual(six[c.t], c.f, 'force matches u4l3: ' + c.t);
    const f = L.FORCES.find(x => x.id === c.f);
    assert.ok(f, 'force slot exists');
  });
  assert.deepStrictEqual(Array.from(L.FORCES.filter(f => f.group === 'touch').map(f => f.id).sort()), ['animal', 'man', 'water', 'wind']);
  assert.deepStrictEqual(Array.from(L.FORCES.filter(f => f.group === 'far').map(f => f.id).sort()), ['gravity', 'magnet']);
}

function testStations(js) {
  /* 每個挑戰都要在關卡裡用到；關卡編號和星星分數無關 */
  const ids = [...js.matchAll(/CH\['([\w-]+)'\] = \{/g)].map(m => m[1]);
  assert.strictEqual(new Set(ids).size, ids.length, 'challenge ids are unique');
  const st = /const STATIONS = \[([\s\S]*?)\n  \];/.exec(js)[1];
  const used = [];
  [...st.matchAll(/list: \[([^\]]*)\]/g)].forEach(m => [...m[1].matchAll(/'([\w-]+)'/g)].forEach(x => used.push(x[1])));
  ids.forEach(id => assert.ok(used.includes(id), 'challenge is on the map: ' + id));
  used.forEach(id => assert.ok(ids.includes(id), 'station lists a real challenge: ' + id));
  ['u1', 'u2', 'u3', 'u4', 'boss'].forEach(s => assert.ok(st.includes("id: '" + s + "'")));
  assert.ok(/boss: true/.test(st));
}

function testCatalogUntouched() {
  /* 這個互動專區不新增章節，也不改既有章節／小單元 id */
  const cat = fs.readFileSync(path.join(root, 'assets', 'catalog.js'), 'utf8');
  assert.ok(!/science-ch4\/lab|sci4-lab/.test(cat), 'catalog does not list the lab as a chapter');
  assert.ok(fs.existsSync(path.join(root, 'science-ch4', 'data.js')) && fs.existsSync(path.join(root, 'science-ch3', 'lab', 'lab.js')));
}

const js = fs.readFileSync(path.join(dir, 'lab.js'), 'utf8');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'lab.css'), 'utf8');
testNoScores(js, html);
testNoSound(js, html, css);
testGate(html, js);
testHub();
testFacts(loadLab(), loadUnits());
testStations(js);
testCatalogUntouched();
console.log('science-lab: all checks passed');
