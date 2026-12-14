'use strict';

/* 自然第 3 單元「水溶液實驗室（試玩版）」：
   1. 不碰星星：不讀寫 el-score／el-review、不載入 unit-score.js，localStorage 只用 lab-proto: 開頭。
   2. 跟其他頁一樣先載入 gate.js（登入）。
   3. 實驗裡的酸鹼、導電結果都要在 science-ch3/data.js 找得到。
   執行：node test/lab-proto.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'science-ch3', 'lab');

function loadUnits() {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'science-ch3', 'data.js'), 'utf8'), ctx);
  return ctx.window.UNITS;
}

function factTable(src, name) {
  const m = new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\});').exec(src);
  assert.ok(m, 'lab.js defines ' + name);
  return JSON.parse(JSON.stringify(vm.runInNewContext('(' + m[1] + ')')));
}

function testNoScores(js, html) {
  ['el-score', 'el-review', 'UnitScore', 'commitLevel', 'scores', 'firestore', 'ELFirebase', 'sessionStorage'].forEach(w => {
    assert.ok(!js.includes(w), 'lab.js must not touch ' + w);
  });
  assert.ok(!html.includes('unit-score.js'), 'lab page does not load unit-score.js');
  assert.ok(!html.includes('subject-play.js'), 'lab page does not run the level engine');
  assert.ok(js.includes("const KEY = 'lab-proto:';"), 'storage prefix is lab-proto:');
  const keyUses = [...js.matchAll(/\.(?:getItem|setItem|removeItem)\(([^,)]+)/g)].map(m => m[1].trim());
  assert.ok(keyUses.length > 0);
  keyUses.forEach(k => assert.ok(/^KEY \+/.test(k), 'storage key must start with KEY: ' + k));
  assert.ok(!/localStorage\.clear|\.clear\(\)/.test(js), 'never clears storage');
}

function testGate(html) {
  const head = html.slice(0, html.indexOf('</head>'));
  const gate = head.indexOf('../../assets/gate.js?v=');
  assert.ok(gate > 0, 'gate.js is in <head>');
  assert.ok(gate < head.indexOf('<link'), 'gate.js runs before styles, like the other pages');
  assert.ok(html.includes('id="backBtn"'), 'has a back button');
  assert.ok(fs.readFileSync(path.join(dir, 'lab.js'), 'utf8').includes("root.location.href = '../../interactive/'"), 'back from the map goes up one layer to the interactive hub');
}

function testFacts(js) {
  const units = loadUnits();
  const items = {};
  units.forEach(u => u.levels.forEach(lv => (lv.items || []).forEach(it => { items[lv.id + ':' + it.t] = it.bin; })));
  const all = JSON.stringify(units);

  const ACID = factTable(js, 'ACID');
  const fromSort = { '白醋': 'acid', '糖水': 'neutral', '食鹽水': 'neutral', '小蘇打水': 'base' };
  Object.keys(fromSort).forEach(n => {
    assert.strictEqual(items['u2l1:' + n], fromSort[n], 'data.js u2l1 sorts ' + n);
    assert.strictEqual(ACID[n], fromSort[n], 'lab ACID ' + n);
  });
  assert.strictEqual(ACID['檸檬汁'], 'acid');
  assert.strictEqual(items['u4l3:開水加檸檬汁增加風味'], 'acid', 'data.js: 檸檬汁 is acid');
  assert.strictEqual(ACID['肥皂水'], 'base');
  assert.ok(all.includes('鹼性的肥皂水'), 'data.js: 肥皂水 is base');
  assert.deepStrictEqual(Object.keys(ACID).sort(), ['小蘇打水', '檸檬汁', '白醋', '糖水', '肥皂水', '食鹽水'].sort(), 'no unsupported solutions in ACID');

  const CONDUCT = factTable(js, 'CONDUCT');
  assert.strictEqual(items['u3l3:白醋'], 'easy');
  assert.strictEqual(items['u3l3:食鹽水'], 'easy');
  assert.strictEqual(items['u3l3:糖水'], 'hard');
  assert.strictEqual(items['u3l3:砂糖（乾的）'], 'hard');
  assert.ok(/白醋、食鹽水、小蘇打水容易導電，糖水不容易導電/.test(all));
  assert.ok(all.includes('汽水也容易導電') && all.includes('肥皂水也容易導電'));
  assert.deepStrictEqual(CONDUCT, {
    '白醋': true, '食鹽水': true, '小蘇打水': true, '肥皂水': true, '汽水': true,
    '糖水': false, '砂糖（乾的）': false
  });

  /* 指示劑顏色：酸性讓藍色試紙變紅、鹼性讓紅色試紙變藍；高麗菜汁 酸紅／中紫／鹼藍綠 */
  assert.ok(all.includes('酸性會讓藍色試紙變紅') && all.includes('鹼性會讓紅色試紙變藍'));
  const CABBAGE = factTable(js, 'CABBAGE');
  assert.deepStrictEqual(CABBAGE, { acid: '紅色系', neutral: '紫色系', base: '藍綠色系' });
  assert.ok(all.includes('酸性變紅色系、中性維持紫色系、鹼性變藍綠色系'));
  const lit = vm.runInNewContext('(' + /function litmus\(nature, paper\) \{[\s\S]*?\n  \}/.exec(js)[0] + ')');
  assert.strictEqual(lit('acid', 'blue'), 'red');
  assert.strictEqual(lit('acid', 'red'), 'red');
  assert.strictEqual(lit('base', 'red'), 'blue');
  assert.strictEqual(lit('base', 'blue'), 'blue');
  assert.strictEqual(lit('neutral', 'red'), 'red');
  assert.strictEqual(lit('neutral', 'blue'), 'blue');

  /* 蒸發後的殘留（課本 p.78）與秤重數字（課本 p.74–75） */
  assert.ok(all.includes('白色的顆粒') && all.includes('黃褐色焦糖') && all.includes('白色粉末'));
  assert.ok(js.includes("'食鹽水': { cls: 'grain', look: '白色的顆粒' }"));
  assert.ok(js.includes("'砂糖水': { cls: 'caramel', look: '黃褐色的焦糖' }"));
  assert.ok(js.includes("'小蘇打水': { cls: 'powder', look: '白色的粉末' }"));
  assert.ok(all.includes('208＋16＝224'));
  assert.ok(js.includes("beaker.dataset.w = '208'") && js.includes("salt.dataset.w = '16'"));
  assert.ok(all.includes('較大的淺盤'));
}

function testNoInternalNotes(js, html, css) {
  [js, html, css].forEach(s => {
    assert.ok(!/TODO|FIXME|data\.js 沒有|內部/.test(s), 'no internal notes in public files');
  });
}

function testInteractiveHub() {
  /* 實驗室只從互動專區進入；自然第 3 單元的大廳不放連結。 */
  const lobby = fs.readFileSync(path.join(root, 'science-ch3', 'index.html'), 'utf8');
  const game = fs.readFileSync(path.join(root, 'science-ch3', 'game.js'), 'utf8');
  assert.ok(!lobby.includes('lab/') && !game.includes('lab/'), 'science-ch3 lobby does not link to the lab');

  const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const zone = /<section class="play-zone"[\s\S]*?<\/section>/.exec(home);
  assert.ok(zone, 'home page has a 互動專區 section');
  assert.ok(zone[0].includes('href="interactive/"'), '互動專區 links to the interactive hub');
  assert.ok(zone[0].includes('五科都能玩：動手操作、闖關打怪'));
  assert.ok(home.indexOf('id="subject-list"') < home.indexOf('class="play-zone"'), '互動專區 is below the five subject cards');

  const hub = fs.readFileSync(path.join(root, 'interactive', 'index.html'), 'utf8');
  const hubHead = hub.slice(0, hub.indexOf('</head>'));
  assert.ok(hubHead.includes('../assets/gate.js?v='), 'interactive hub uses gate.js');
  assert.ok(/<a class="px-btn home-btn" href="\.\.\/">⬅ 回首頁<\/a>/.test(hub), 'interactive hub back goes to the home page');
  assert.ok(hub.includes('href="../science-ch3/lab/"'), 'interactive hub links to the lab');
  assert.ok(hub.includes('水溶液實驗室') && hub.includes('試玩版'));
}

function main() {
  const js = fs.readFileSync(path.join(dir, 'lab.js'), 'utf8');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(dir, 'lab.css'), 'utf8');
  new vm.Script(js);
  testNoScores(js, html);
  testGate(html);
  testFacts(js);
  testNoInternalNotes(js, html, css);
  testInteractiveHub();
  console.log('lab-proto tests passed');
}

if (require.main === module) main();
module.exports = { main };
