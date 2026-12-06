'use strict';

/* 總目錄檢查：assets/catalog.js 是首頁、家長頁、README 和題庫測試共用的唯一清單。
   1. 五上舊章節的章節 id、小單元 id、關卡 id 凍結，跟孩子雲端成績的鍵
      （users/{uid}/scores/{章節}__{小單元}）一字不差。改到任何一個就紅燈。
   2. 每個章節資料夾都有登記，每筆登記都有資料夾，id 不重複。
   3. id 符合 firestore.rules 的限制（英數 _ -，章節 < 40 字、小單元 < 60 字），而且不含 __。
   4. 新章節 id 用「學期-科目-單元」。
   執行：node test/catalog.js */

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

/* 五上（g5a）凍結清單：章節 → 小單元 → 關卡。只能新增章節，不能改這裡。 */
const FROZEN_G5A = {
  'chinese-u3': {
    'ch7': ['hand', 'idea', 'boss', 'adv'],
    'ch8': ['hand', 'idea', 'boss', 'adv'],
    'ch9': ['hand', 'idea', 'boss', 'adv']
  },
  'chinese-u4': {
    'ch10': ['hand', 'idea', 'boss', 'adv'],
    'ch11': ['hand', 'idea', 'boss', 'adv'],
    'ch12': ['hand', 'idea', 'boss', 'adv']
  },
  'chinese-exam': {
    'mock1': ['hand', 'idea', 'boss', 'adv'],
    'mock2': ['hand', 'idea', 'boss', 'adv']
  },
  'math-u6': {
    '6-1': ['hand', 'idea', 'boss', 'adv'],
    '6-2': ['hand', 'idea', 'boss', 'adv'],
    '6-3': ['hand', 'idea', 'boss', 'adv']
  },
  'math-u7': {
    '7-1': ['hand', 'idea', 'boss', 'adv'],
    '7-2': ['hand', 'idea', 'boss', 'adv'],
    '7-3': ['hand', 'idea', 'boss', 'adv']
  },
  'math-u8': {
    '8-1': ['hand', 'idea', 'boss', 'adv'],
    '8-2': ['hand', 'idea', 'boss', 'adv'],
    '8-3': ['hand', 'idea', 'boss', 'adv'],
    '8-4': ['hand', 'idea', 'boss', 'adv']
  },
  'math-u9': {
    '9-1': ['hand', 'idea', 'boss', 'adv'],
    '9-2': ['hand', 'idea', 'boss', 'adv'],
    '9-3': ['hand', 'idea', 'boss', 'adv'],
    '9-4': ['hand', 'idea', 'boss', 'adv']
  },
  'math-u10': {
    '10-1': ['hand', 'idea', 'boss', 'adv'],
    '10-2': ['hand', 'idea', 'boss', 'adv'],
    '10-3': ['hand', 'idea', 'boss', 'adv'],
    '10-5': ['hand', 'idea', 'boss', 'adv']
  },
  'social-ch3': {
    'sugar': ['sugar-hand', 'sugar-idea', 'sugar-boss', 'sugar-adv'],
    'variety': ['variety-hand', 'variety-idea', 'variety-boss', 'variety-adv'],
    'agri-future': ['agri-future-hand', 'agri-future-idea', 'agri-future-boss', 'agri-future-adv'],
    'livestock': ['livestock-hand', 'livestock-idea', 'livestock-boss', 'livestock-adv'],
    'fishery': ['fishery-hand', 'fishery-idea', 'fishery-boss', 'fishery-adv'],
    'forest': ['forest-hand', 'forest-idea', 'forest-boss', 'forest-adv'],
    'forestry': ['forestry-hand', 'forestry-idea', 'forestry-boss', 'forestry-adv'],
    'mineral': ['mineral-hand', 'mineral-idea', 'mineral-boss', 'mineral-adv'],
    'railway': ['railway-hand', 'railway-idea', 'railway-boss', 'railway-adv'],
    'mountain-town': ['mountain-town-hand', 'mountain-town-idea', 'mountain-town-boss', 'mountain-town-adv'],
    'inquiry': ['inquiry-hand', 'inquiry-idea', 'inquiry-boss', 'inquiry-adv'],
    'review': ['review-hand', 'review-idea', 'review-boss', 'review-adv']
  },
  'social-g5': {
    'u1': ['u1l1', 'u1l2', 'u1l3', 'u1l4'],
    'u2': ['u2l1', 'u2l2', 'u2l3', 'u2l4'],
    'u3': ['u3l1', 'u3l2', 'u3l3', 'u3l4'],
    'u4': ['u4l1', 'u4l2', 'u4l3', 'u4l4']
  },
  'social-exam': {
    'mock1': ['hand', 'idea', 'boss', 'adv'],
    'mock2': ['hand', 'idea', 'boss', 'adv']
  },
  'science-ch3': {
    'u1': ['u1l1', 'u1l2', 'u1l3', 'u1l4'],
    'u2': ['u2l1', 'u2l2', 'u2l3', 'u2l4'],
    'u3': ['u3l1', 'u3l2', 'u3l3', 'u3l4'],
    'u4': ['u4l1', 'u4l2', 'u4l3', 'u4l4']
  },
  'science-ch4': {
    'u1': ['u1l1', 'u1l2', 'u1l3', 'u1l4'],
    'u2': ['u2l1', 'u2l2', 'u2l3', 'u2l4'],
    'u3': ['u3l1', 'u3l2', 'u3l3', 'u3l4'],
    'u4': ['u4l1', 'u4l2', 'u4l3', 'u4l4']
  },
  'science-exam': {
    'mock1': ['hand', 'idea', 'boss', 'adv'],
    'mock2': ['hand', 'idea', 'boss', 'adv']
  },
  'english-u34': {
    'u3': ['u3l1', 'u3l2', 'u3l3', 'u3l4'],
    'u4': ['u4l1', 'u4l2', 'u4l3', 'u4l4'],
    'weak': ['wk1', 'wk2', 'wk3', 'wk4'],
    'exam': ['ex1', 'ex2', 'ex3', 'ex4'],
    'exam2': ['x2l1', 'x2l2', 'x2l3', 'x2l4']
  }
};

const SUBJECT_IDS = ['chinese', 'math', 'social', 'science', 'english'];
const SEMESTER_IDS = ['g5a', 'g5b', 'g6a', 'g6b'];
const SAFE_ID = /^[A-Za-z0-9_-]+$/;
const NEW_CHAPTER_ID = /^(g[56][ab])-(chinese|math|social|science|english)-[a-z0-9]+(-[a-z0-9]+)*$/;

function loadCatalog() {
  const file = path.join(root, 'assets/catalog.js');
  delete require.cache[require.resolve(file)];
  return require(file);
}

function loadUnits(dir) {
  const window = {};
  vm.runInContext(
    fs.readFileSync(path.join(root, dir, 'data.js'), 'utf8'),
    vm.createContext({ window, console }),
    { filename: dir + '/data.js' }
  );
  const out = [];
  (window.UNITS || []).forEach(u => out.push(u));
  (window.LESSONS || []).forEach(ls => (ls.units || []).forEach(u => out.push(u)));
  (window.STANDALONE || []).forEach(u => out.push(u));
  /* data.js 跑在另一個 vm 環境，轉成本環境的物件再比較 */
  return JSON.parse(JSON.stringify(out));
}

function chapterFolders() {
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(d => d.isDirectory() && !d.name.startsWith('.'))
    .map(d => d.name)
    .filter(name => fs.existsSync(path.join(root, name, 'game.js')) || fs.existsSync(path.join(root, name, 'data.js')));
}

function testShape(C) {
  assert.deepStrictEqual(C.semesters.map(s => s.id), SEMESTER_IDS, 'semesters');
  assert.deepStrictEqual(C.semesters.map(s => s.name), ['五上', '五下', '六上', '六下']);
  assert.ok(SEMESTER_IDS.includes(C.currentSemester), 'currentSemester');
  assert.deepStrictEqual(C.subjects.map(s => s.id), SUBJECT_IDS, 'subjects');
  C.chapters.forEach(c => {
    assert.ok(SEMESTER_IDS.includes(c.semester), c.id + ' semester');
    assert.ok(SUBJECT_IDS.includes(c.subject), c.id + ' subject');
    ['icon', 'title', 'desc', 'parentName'].forEach(k => {
      assert.ok(typeof c[k] === 'string' && c[k].length > 0, c.id + ' ' + k);
    });
    assert.ok(Array.isArray(c.units) && c.units.length > 0, c.id + ' units');
    c.units.forEach(u => assert.ok(u.id && u.name, c.id + ' unit'));
  });
}

function testIds(C) {
  const chapterIds = C.chapters.map(c => c.id);
  assert.strictEqual(new Set(chapterIds).size, chapterIds.length, 'chapter ids are unique');
  const keys = C.unitKeys();
  assert.strictEqual(new Set(keys).size, keys.length, 'chapter__unitId keys are unique');
  C.chapters.forEach(c => {
    assert.ok(SAFE_ID.test(c.id) && c.id.length < 40, c.id + ' fits firestore.rules');
    assert.ok(!c.id.includes('__'), c.id + ' must not contain __');
    const unitIds = c.units.map(u => u.id);
    assert.strictEqual(new Set(unitIds).size, unitIds.length, c.id + ' unit ids are unique');
    c.units.forEach(u => {
      assert.ok(SAFE_ID.test(u.id) && u.id.length < 60, c.id + '/' + u.id + ' fits firestore.rules');
      assert.ok(!u.id.includes('__'), c.id + '/' + u.id + ' must not contain __');
    });
    if (c.legacy) {
      assert.strictEqual(c.semester, 'g5a', c.id + ' legacy chapters are 五上');
    } else {
      const m = NEW_CHAPTER_ID.exec(c.id);
      assert.ok(m, c.id + ' new chapters are named <學期>-<科目>-<單元>, e.g. g5b-math-u1');
      assert.strictEqual(m[1], c.semester, c.id + ' id prefix matches semester');
      assert.strictEqual(m[2], c.subject, c.id + ' id subject matches subject');
    }
  });
}

function testFrozenLegacy(C) {
  const legacy = C.chapters.filter(c => c.legacy).map(c => c.id);
  assert.deepStrictEqual(legacy, Object.keys(FROZEN_G5A), 'legacy chapters are exactly the frozen 五上 list, same order');
  Object.keys(FROZEN_G5A).forEach(id => {
    const c = C.chapter(id);
    assert.ok(c, id + ' still registered');
    assert.strictEqual(c.semester, 'g5a', id);
    assert.strictEqual(c.legacy, true, id);
    assert.deepStrictEqual(c.units.map(u => u.id), Object.keys(FROZEN_G5A[id]), id + ' unit ids are frozen');
    const units = loadUnits(id);
    assert.deepStrictEqual(units.map(u => u.id), Object.keys(FROZEN_G5A[id]), id + ' data.js unit ids are frozen');
    units.forEach(u => {
      assert.deepStrictEqual((u.levels || []).map(lv => lv.id), FROZEN_G5A[id][u.id], id + '/' + u.id + ' level ids are frozen');
    });
  });
}

function testFolders(C) {
  const folders = chapterFolders().sort();
  const registered = C.chapters.map(c => c.id).sort();
  assert.deepStrictEqual(folders, registered, 'every chapter folder is in assets/catalog.js and every entry has a folder');
  C.chapters.forEach(c => {
    ['index.html', 'game.js', 'data.js'].forEach(f => {
      assert.ok(fs.existsSync(path.join(root, c.id, f)), c.id + '/' + f);
    });
    const game = fs.readFileSync(path.join(root, c.id, 'game.js'), 'utf8');
    assert.ok(game.includes('"chapter": "' + c.id + '"') || game.includes("chapter: '" + c.id + "'"), c.id + ' game.js chapter = folder name');
    const units = loadUnits(c.id);
    assert.deepStrictEqual(units.map(u => u.id), c.units.map(u => u.id), c.id + ' catalog units match data.js');
  });
}

function testPagesLoadCatalog() {
  const hubPage = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const a = hubPage.indexOf('assets/catalog.js?v=');
  const b = hubPage.indexOf('assets/hub.js?v=');
  assert.ok(a > 0 && b > a, 'index.html loads catalog.js before hub.js');
  const parentPage = fs.readFileSync(path.join(root, 'parent/index.html'), 'utf8');
  const c = parentPage.indexOf('../assets/catalog.js?v=');
  const d = parentPage.indexOf('parent.js?v=');
  assert.ok(c > 0 && d > c, 'parent page loads catalog.js before parent.js');
  const hub = fs.readFileSync(path.join(root, 'assets/hub.js'), 'utf8');
  const parentJs = fs.readFileSync(path.join(root, 'parent/parent.js'), 'utf8');
  assert.ok(!/href: '[a-z0-9-]+\/'/.test(hub), 'hub.js has no hard-coded chapter list');
  assert.ok(!/chapter: '[a-z0-9-]+'/.test(parentJs.replace(/function demoChildren[\s\S]*?\n  }\n/, '')), 'parent.js has no hard-coded chapter list');
}

function main() {
  const C = loadCatalog();
  testShape(C);
  testIds(C);
  testFrozenLegacy(C);
  testFolders(C);
  testPagesLoadCatalog();
  console.log('catalog check passed (' + C.chapters.length + ' 章節, ' + C.unitKeys().length + ' 小單元)');
}

module.exports = { main, loadCatalog, loadUnits, FROZEN_G5A };
if (require.main === module) main();
