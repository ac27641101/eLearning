'use strict';

/* 社會互動專區「福爾摩沙探險隊」：
   1. 不碰星星：不讀寫 el-score／el-review、不載入 unit-score.js 和 subject-play.js，localStorage 只用 social-lab: 開頭。
   2. 沒有任何聲音：不用 AudioContext、Audio、<audio>（只允許 speechSynthesis 朗讀）。
   3. 題材的出處關鍵句（ev）都要在 social-ch3 或 social-g5 的課文資料裡找得到。
   4. 地圖標記落在島內；每個地圖題的答案縣市都在縣市表裡；時間軸的先後不重複。
   執行：node test/social-lab.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const dir = path.join(root, 'social-g5', 'lab');

function load(file) {
  const ctx = { window: {} };
  vm.runInNewContext(fs.readFileSync(path.join(root, file), 'utf8'), ctx);
  return ctx.window;
}
function inside(pt, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < (b[0] - a[0]) * (pt[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

function testNoScores(js, html) {
  ['el-score', 'el-review', 'UnitScore', 'commitLevel', 'firestore', 'ELFirebase', 'sessionStorage'].forEach(w => {
    assert.ok(!js.includes(w), 'lab.js must not touch ' + w);
  });
  assert.ok(!html.includes('unit-score.js'), 'page does not load unit-score.js');
  assert.ok(!html.includes('subject-play.js'), 'page does not run the level engine');
  assert.ok(js.includes("const KEY = 'social-lab:';"), 'storage prefix is social-lab:');
  const keyUses = [...js.matchAll(/\.(?:getItem|setItem|removeItem)\(([^,)]+)/g)].map(m => m[1].trim());
  assert.ok(keyUses.length > 0);
  keyUses.forEach(k => assert.ok(/^KEY \+/.test(k), 'storage key must start with KEY: ' + k));
  assert.ok(!/localStorage\.clear|storage\.clear|store\(\)\.clear/.test(js), 'never clears storage');
}

function testNoSound(js, html, css) {
  [js, html].forEach(s => {
    assert.ok(!/AudioContext|webkitAudioContext|new Audio\(|<audio|createOscillator|\.play\(\)/.test(s), 'no sound APIs');
  });
  assert.ok(/speechSynthesis/.test(js), 'read-aloud uses speechSynthesis only');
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
}

function testFacts(D, corpus) {
  const ids = new Set(D.COUNTIES.map(c => c.id));
  assert.strictEqual(ids.size, D.COUNTIES.length, 'county ids are unique');
  D.COUNTIES.forEach(c => {
    const ok = c.id === 'ph' ? D.PENGHU.some(r => inside([c.lon, c.lat], r)) : inside([c.lon, c.lat], D.OUTLINE);
    assert.ok(ok, 'county pin is on land: ' + c.name);
  });
  Object.keys(D.STATION_GEO).forEach(k => {
    if (k === 'boss') assert.ok(!inside([D.STATION_GEO[k].lon, D.STATION_GEO[k].lat], D.OUTLINE), 'boss swirl is at sea');
    else assert.ok(inside([D.STATION_GEO[k].lon, D.STATION_GEO[k].lat], D.OUTLINE), 'station pin is on land: ' + k);
  });
  const evs = [];
  function need(ev, where) {
    if (ev == null) return;
    evs.push([ev, where]);
  }
  Object.keys(D.PLACES).forEach(k => D.PLACES[k].forEach(p => {
    assert.ok(ids.has(p.at), 'place answer county exists: ' + p.t);
    assert.ok(p.why && p.t && p.tag, 'place has why/tag: ' + p.t);
    need(p.ev, 'place ' + p.t);
  }));
  Object.keys(D.SORTS).forEach(k => D.SORTS[k].forEach(v => {
    const bins = new Set(v.bins.map(b => b.id));
    v.items.forEach(i => { assert.ok(bins.has(i.bin), 'sort bin exists: ' + i.t); need(i.ev, 'sort ' + i.t); });
    v.bins.forEach(b => assert.ok(v.items.filter(i => i.bin === b.id).length >= Math.max(2, Math.floor(6 / v.bins.length)), 'enough items per bin: ' + v.id + '/' + b.id));
  }));
  Object.keys(D.ORDERS).forEach(k => D.ORDERS[k].forEach(v => {
    const ys = v.events.map(e => e.y);
    assert.strictEqual(new Set(ys).size, ys.length, 'timeline years are unique: ' + v.id);
    assert.ok(v.events.length >= 4 && v.events.length <= 5, 'timeline has 4–5 events: ' + v.id);
    v.events.forEach(e => { assert.ok(e.lab, 'timeline label'); need(e.ev, 'order ' + e.t); });
  }));
  Object.keys(D.CAUSES).forEach(k => {
    const cs = D.CAUSES[k].map(p => p.c);
    const es = D.CAUSES[k].map(p => p.e);
    assert.strictEqual(new Set(cs).size, cs.length, 'causes unique in ' + k);
    assert.strictEqual(new Set(es).size, es.length, 'effects unique in ' + k);
    D.CAUSES[k].forEach(p => need(p.ev, 'cause ' + p.c));
  });
  const cardIds = new Set();
  Object.keys(D.CARDS).forEach(k => D.CARDS[k].forEach(c => {
    assert.strictEqual(c.clues.length, 2, 'two clues per card: ' + c.name);
    assert.ok(!c.clues.join('').includes(c.name), 'clues do not contain the card name: ' + c.name);
    if (k !== 'boss') { assert.ok(!cardIds.has(c.id), 'card id unique: ' + c.id); cardIds.add(c.id); }
    need(c.ev, 'card ' + c.name);
  }));
  D.CARDS.boss.forEach(c => assert.ok(cardIds.has(c.id), 'boss card comes from a station pool: ' + c.id));
  const missing = evs.filter(e => !corpus.includes(e[0]));
  assert.deepStrictEqual(missing.map(m => m[1] + ' ← ' + m[0]), [], 'every ev phrase is found in the lesson data');
}

function testNoLeaks(D) {
  /* 分類題：卡片上不直接出現類別名稱（不然光看字就能分）。 */
  Object.keys(D.SORTS).forEach(k => D.SORTS[k].forEach(v => v.items.forEach(i => {
    const b = v.bins.find(x => x.id === i.bin);
    const core = b.name.replace(/人$/, '').replace(/政權$/, '');
    if (b.name === '荷蘭人' || b.name === '西班牙人') assert.ok(!i.t.includes(b.name.replace('人', '')), 'sort item does not name its own bin: ' + i.t);
    assert.ok(!i.t.includes(b.name) || b.name.length < 2, 'sort item does not repeat its bin name: ' + i.t + ' / ' + core);
  })));
  /* 因果題：結果文字不能把原因的主詞整段重複。 */
  Object.keys(D.CAUSES).forEach(k => D.CAUSES[k].forEach(p => {
    assert.ok(!p.e.includes(p.c), 'effect does not repeat the cause: ' + p.c);
  }));
}

function testNoInternalNotes(js, html, css, data) {
  [js, html, css, data].forEach(s => {
    assert.ok(!/TODO|FIXME|data\.js 沒有|內部/.test(s), 'no internal notes in public files');
  });
}

function testHub() {
  const hub = fs.readFileSync(path.join(root, 'interactive', 'index.html'), 'utf8');
  assert.ok(hub.includes('href="../social-g5/lab/"'), 'interactive hub links to the social lab');
  assert.strictEqual((hub.match(/class="play-card px"/g) || []).length >= 2, true, 'hub keeps the existing cards');
  const social = fs.readFileSync(path.join(root, 'social-g5', 'index.html'), 'utf8') + fs.readFileSync(path.join(root, 'social-ch3', 'index.html'), 'utf8');
  assert.ok(!social.includes('lab/'), 'social lobbies do not link to the lab');
}

function main() {
  const js = fs.readFileSync(path.join(dir, 'lab.js'), 'utf8');
  const data = fs.readFileSync(path.join(dir, 'data.js'), 'utf8');
  const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
  const css = fs.readFileSync(path.join(dir, 'lab.css'), 'utf8');
  new vm.Script(js);
  const D = load('social-g5/lab/data.js').SOCIAL_LAB;
  const corpus = JSON.stringify(load('social-ch3/data.js')) + JSON.stringify(load('social-g5/data.js'));
  testNoScores(js, html);
  testNoSound(js, html, css);
  testGate(html, js);
  testFacts(D, corpus);
  testNoLeaks(D);
  testNoInternalNotes(js, html, css, data);
  testHub();
  console.log('social-lab tests passed');
}

main();
