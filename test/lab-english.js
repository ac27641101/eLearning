'use strict';

/* 英文小鎮冒險（english-u34/lab/，互動專區的第二個遊戲）：
   1. 不碰星星：不讀寫 el-score／el-review、不載入 unit-score.js／subject-play.js，localStorage 只用 lab-en: 開頭。
   2. 沒有任何音樂或音效：不用 AudioContext、Audio、<audio>，只有 speechSynthesis 朗讀。
   3. 英文卡片沒有中文翻譯：lab-data.js 的字串裡不能有中文。
   4. 單字和句型要在 english-u34/data.js 找得到；互動專區有一張卡片連到這裡。
   執行：node test/lab-english.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'english-u34', 'lab');

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

function testNoScoresNoSound(js, html, css, data) {
  ['el-score', 'el-review', 'UnitScore', 'commitLevel', 'firestore', 'ELFirebase', 'sessionStorage'].forEach(w => {
    assert.ok(!js.includes(w), 'lab.js must not touch ' + w);
  });
  assert.ok(!html.includes('unit-score.js') && !html.includes('subject-play.js'), 'lab page loads neither the score nor the level engine');
  assert.ok(js.includes("const KEY = 'lab-en:';"), 'storage prefix is lab-en:');
  const keyUses = [...js.matchAll(/\.(?:getItem|setItem|removeItem)\(([^,)]+)/g)].map(m => m[1].trim());
  assert.ok(keyUses.length > 0);
  keyUses.forEach(k => assert.ok(/^KEY \+/.test(k), 'storage key must start with KEY: ' + k));
  assert.ok(!/localStorage\.clear|\.clear\(\)/.test(js), 'never clears storage');
  [js, html, css, data].forEach(s => {
    ['AudioContext', 'webkitAudioContext', 'new Audio', '<audio', 'createOscillator', 'createBuffer', 'HTMLAudioElement', '.mp3', '.wav', '.ogg', '.m4a', 'muteBtn'].forEach(w => {
      assert.ok(!s.includes(w), 'no sound: ' + w);
    });
  });
  assert.ok(js.includes('speechSynthesis'), 'spoken English uses speechSynthesis');
}

function testGateAndBack(html, js) {
  const head = html.slice(0, html.indexOf('</head>'));
  const gate = head.indexOf('../../assets/gate.js?v=');
  assert.ok(gate > 0, 'gate.js is in <head>');
  assert.ok(gate < head.indexOf('<link'), 'gate.js runs before styles, like the other pages');
  assert.ok(html.includes('id="backBtn"'), 'has a back button');
  assert.ok(js.includes("root.location.href = '../../interactive/'"), 'back from the map goes up one layer to the interactive hub');
  assert.ok(js.includes('要回地圖嗎'), 'back from a station asks, then goes to the map only');
  assert.ok(html.indexOf('lab-data.js') < html.indexOf('lab.js?'), 'data loads before the game');
}

function testData(src) {
  const ctx = { window: {} };
  vm.runInNewContext(src, ctx);
  assert.ok(ctx.window.ENLAB_DATA, 'ENLAB_DATA exists');
  const D = JSON.parse(JSON.stringify(ctx.window.ENLAB_DATA));
  /* 英文卡片不放中文翻譯 */
  assert.ok(!/[\u3400-\u9fff]/.test(stripComments(src)), 'lab-data.js has no Chinese gloss');

  const dataJs = fs.readFileSync(path.join(root, 'english-u34', 'data.js'), 'utf8').toLowerCase();
  ['go jogging', 'listen to music', 'play baseball', 'play basketball', 'ride a bike', 'study english', 'surf the internet', 'watch tv', 'play the piano', 'walk the dog'].forEach(p => {
    assert.ok(dataJs.includes(p), 'data.js has the activity: ' + p);
  });
  assert.strictEqual(D.ACTS.length, 10);
  D.ACTS.forEach(a => {
    assert.ok(dataJs.includes(a.base.toLowerCase()), a.base);
    assert.notStrictEqual(a.base, a.third, a.base + ' third-person form differs');
  });
  ['get up', 'go to school', 'have lunch', 'go home', 'take a shower', 'go to bed', 'have dinner'].forEach(p => assert.ok(dataJs.includes(p), 'data.js has: ' + p));
  /* 第三人稱變化：listen/ride/surf/play +s、go/watch +es、study → studies（課 p.47） */
  const rule = { s: v => v + 's', es: v => v + 'es', ies: v => v.slice(0, -1) + 'ies' };
  D.VERBS.forEach(v => {
    const act = D.ACTS.find(a => a.base.split(' ')[0] === v.v);
    if (act) assert.strictEqual(act.third.split(' ')[0], rule[v.bin](v.v), v.v + ' → ' + act.third);
  });
  assert.deepStrictEqual(D.VERBS.map(v => v.v + ':' + v.bin).sort(), ['go:es', 'listen:s', 'play:s', 'ride:s', 'study:ies', 'surf:s', 'watch:es']);
  /* 人名的性別：課本與習作的人物 */
  assert.ok(D.PEOPLE.she.indexOf('Tina') >= 0 && D.PEOPLE.he.indexOf('Jim') >= 0);
  assert.strictEqual(D.PEOPLE.she.filter(n => D.PEOPLE.he.indexOf(n) >= 0).length, 0, 'no name is on both lists');
  /* 作息表（課 p.64–66、習 p.30–32） */
  assert.deepStrictEqual(D.SCHED.Mina.ev.school, [7, 30]);
  assert.deepStrictEqual(D.SCHED.Leo.ev.school, [8, 30]);
  assert.deepStrictEqual(D.SCHED.Eva.ev.getup, [7, 20]);
  assert.deepStrictEqual(D.SCHED.Jim.ev.getup, [6, 30]);
  assert.deepStrictEqual(D.SCHED.Joy.ev.dinner, [6, 30]);
  /* Phonics：oi／oy 與 ou／ow 的字（課 p.48–49、62–63） */
  D.SOUND.forEach(w => assert.strictEqual(w.pre + w.sp + w.post, w.w, w.w + ' spelling parts'));
  const sp = w => D.SOUND.find(x => x.w === w).sp;
  ['coin', 'oil', 'point', 'soil'].forEach(w => assert.strictEqual(sp(w), 'oi'));
  ['boy', 'joy', 'toy'].forEach(w => assert.strictEqual(sp(w), 'oy'));
  ['bounce', 'cloud', 'house', 'shout'].forEach(w => assert.strictEqual(sp(w), 'ou'));
  ['clown', 'crowd', 'owl', 'shower'].forEach(w => assert.strictEqual(sp(w), 'ow'));
  D.HEAR.forEach(x => assert.strictEqual(new Set([x.w].concat(x.alt)).size, 3));
  /* 拼字題都有圖 */
  D.SPELL3.concat(D.SPELL4).forEach(w => assert.ok(w.em && /^[a-z]+$/.test(w.w), w.w));
  /* 地點、路線 */
  D.ROUTES.forEach(r => {
    assert.strictEqual(r.length, 3);
    r.forEach(s => assert.ok(D.PLACES[s[0]] && D.PLACE_SAY[s[0]], 'place ' + s[0]));
    assert.ok(r[0][0] !== r[1][0] && r[1][0] !== r[2][0], 'no two stops in a row at the same place');
  });
  D.STORIES.forEach(s => assert.strictEqual(s.ev.length, 5));
}

function testNoInternalNotes(js, html, css, data) {
  [js, html, css, data].forEach(s => {
    assert.ok(!/TODO|FIXME|data\.js 沒有|內部|推定/.test(s), 'no internal notes in public files');
  });
}

function testInteractiveHub() {
  const hub = fs.readFileSync(path.join(root, 'interactive', 'index.html'), 'utf8');
  assert.ok(hub.includes('href="../english-u34/lab/"'), 'interactive hub links to the English lab');
  assert.ok(hub.includes('英文小鎮冒險'));
  /* 英文第 3–4 單元的大廳不放連結，只從互動專區進入 */
  const lobby = fs.readFileSync(path.join(root, 'english-u34', 'index.html'), 'utf8');
  const game = fs.readFileSync(path.join(root, 'english-u34', 'game.js'), 'utf8');
  assert.ok(!lobby.includes('lab/') && !game.includes('lab/'), 'english-u34 lobby does not link to the lab');
}

function main() {
  const js = fs.readFileSync(path.join(dir, 'lab.js'), 'utf8');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(dir, 'lab.css'), 'utf8');
  const data = fs.readFileSync(path.join(dir, 'lab-data.js'), 'utf8');
  new vm.Script(js);
  testNoScoresNoSound(js, html, css, data);
  testGateAndBack(html, js);
  testData(data);
  testNoInternalNotes(js, html, css, data);
  testInteractiveHub();
  console.log('lab-english tests passed');
}

module.exports = { main };
if (require.main === module) main();
