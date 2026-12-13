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
  'math-exam': {
    'mock1': ['hand', 'idea', 'boss', 'adv'],
    'mock2': ['hand', 'idea', 'boss', 'adv'],
    'mock3': ['hand', 'idea', 'boss', 'adv'],
    'mock4': ['hand', 'idea', 'boss', 'adv']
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

function siteVersion() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  return /assets\/hub\.js\?v=([0-9a-z]+)/.exec(html)[1];
}

function htmlFiles(dir) {
  const out = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    if (['.git', 'node_modules', 'scripts'].includes(d.name)) return;
    const full = path.join(dir, d.name);
    if (d.isDirectory()) out.push.apply(out, htmlFiles(full));
    else if (d.name.endsWith('.html')) out.push(full);
  });
  return out;
}

/* 全站每個本地 script／stylesheet 的 ?v= 都要跟首頁一樣（scripts/bump-version.js 一次換）。 */
function testVersions() {
  const v = siteVersion();
  assert.ok(/^\d{8}[a-z]$/.test(v), 'version looks like 20261207a');
  htmlFiles(root).forEach(file => {
    const html = fs.readFileSync(file, 'utf8');
    const refs = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))(\?v=[^"]*)?"/g)]
      .filter(m => !/^https?:/.test(m[1]));
    refs.forEach(m => assert.strictEqual(m[2], '?v=' + v, path.relative(root, file) + ' ' + m[1]));
  });
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.ok(readme.includes('`?v=' + v + '`'), 'README names the current version');
  const B = require('../scripts/bump-version.js');
  assert.strictEqual(B.nextVersion('20261207a', '20261207'), '20261207b');
  assert.strictEqual(B.nextVersion('20261207c', '20261208'), '20261208a');
}

/* README 的單元清單和預覽網址由 scripts/gen-readme.js 產生，要跟總目錄一致。 */
function testReadme(C) {
  const G = require('../scripts/gen-readme.js');
  const readme = fs.readFileSync(path.join(root, 'README.md'), 'utf8');
  assert.strictEqual(G.render(readme, C), readme, 'README.md is out of date: run node scripts/gen-readme.js');
  C.chaptersOf('').forEach(c => {
    assert.ok(readme.includes('](' + c.id + '/)'), c.id + ' listed in README');
    assert.ok(readme.includes(c.id + '/?preview=reward2'), c.id + ' preview link');
  });
}

/* 上線的章節（不是 draft）每個小單元都要剛好 30 題；draft 不會出現在首頁和家長頁。 */
function testPublished(C) {
  require('../assets/unit-score.js');
  const S = global.UnitScore;
  C.chapters.filter(c => !c.draft).forEach(c => {
    loadUnits(c.id).forEach(u => {
      assert.strictEqual(S.unitItemCount(u), 30, c.id + '/' + u.id + ' has 30 questions');
    });
  });
  const drafts = C.chapters.filter(c => c.draft).map(c => c.id);
  C.semesters.forEach(sem => {
    C.chaptersOf(sem.id).forEach(c => assert.ok(!drafts.includes(c.id), c.id + ' draft hidden'));
  });
  assert.strictEqual(C.chaptersOf('', '', true).length, C.chapters.length);
}

/* scripts/new-chapter.js 在暫存的副本裡產生一個新章節，結果要通過命名、資料夾和小單元的檢查。 */
function testNewChapterTool() {
  const os = require('os');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'el-newch-'));
  const copy = (rel) => {
    const from = path.join(root, rel);
    const to = path.join(tmp, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    if (fs.statSync(from).isDirectory()) fs.cpSync(from, to, { recursive: true });
    else fs.copyFileSync(from, to);
  };
  ['index.html', 'assets/catalog.js', 'scripts'].forEach(copy);
  try {
    const tool = require(path.join(tmp, 'scripts/new-chapter.js'));
    const id = tool.create({ semester: 'g5b', subject: 'math', unit: 'u1', title: '第 1 單元・測試', units: '1-1:甲,1-2:乙' });
    assert.strictEqual(id, 'g5b-math-u1');
    const catFile = path.join(tmp, 'assets/catalog.js');
    delete require.cache[require.resolve(catFile)];
    const C = require(catFile);
    const entry = C.chapter(id);
    assert.ok(entry && entry.draft === true && entry.semester === 'g5b' && entry.subject === 'math', 'registered as draft');
    assert.ok(!entry.legacy);
    assert.ok(NEW_CHAPTER_ID.test(id));
    assert.deepStrictEqual(entry.units.map(u => u.id), ['1-1', '1-2']);
    assert.strictEqual(C.chaptersOf('g5b').length, 0, 'draft is hidden');
    const html = fs.readFileSync(path.join(tmp, id, 'index.html'), 'utf8');
    assert.ok(!html.includes('{{'), 'template filled');
    assert.ok(html.includes('?v=' + siteVersion()), 'new page uses the site version');
    assert.ok(html.includes('href="../' + tool.subjectHash('g5b', 'math') + '">⬅ 回科目</a>'), 'back goes to its subject');
    assert.ok(html.includes('id="unitBackBtn">⬅ 回單元</button>'));
    const game = fs.readFileSync(path.join(tmp, id, 'game.js'), 'utf8');
    assert.ok(game.includes('"chapter": "' + id + '"'));
    const window = {};
    vm.runInContext(fs.readFileSync(path.join(tmp, id, 'data.js'), 'utf8'), vm.createContext({ window }));
    const made = JSON.parse(JSON.stringify(window.UNITS));
    assert.deepStrictEqual(made.map(u => u.id), ['1-1', '1-2']);
    made.forEach(u => assert.deepStrictEqual(u.levels.map(l => l.id), ['hand', 'idea', 'boss', 'adv']));
    assert.throws(() => tool.create({ semester: 'g5b', subject: 'math', unit: 'u1' }), /已經存在/);
    assert.throws(() => tool.create({ semester: 'g7a', subject: 'math', unit: 'u2' }));
    assert.throws(() => tool.create({ semester: 'g5b', subject: 'math', unit: 'U_2' }));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function main() {
  const C = loadCatalog();
  testShape(C);
  testIds(C);
  testFrozenLegacy(C);
  testFolders(C);
  testPagesLoadCatalog();
  testVersions();
  testReadme(C);
  testPublished(C);
  testNewChapterTool();
  console.log('catalog check passed (' + C.chapters.length + ' 章節, ' + C.unitKeys().length + ' 小單元)');
}

module.exports = { main, loadCatalog, loadUnits, FROZEN_G5A };
if (require.main === module) main();
