'use strict';

/* 家長頁固定資料測試：用假的 Firestore 資料跑 parent/parent.js（不連網），
   確認分學期之後每個孩子的分鐘數、核准分鐘、全家合計和以前一樣，
   每個小單元都還列得出來，沒登記的舊紀錄仍在「其他紀錄」。
   執行：node test/parent-fixture.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

function pack(chapter, unitId, scores, extras) {
  return Object.assign({ chapter, unitId, scores, rewards: {}, run: null, rev: 0, updatedAt: '2026-11-01T00:00:00.000Z' }, extras || {});
}

const FIXTURE = {
  users: [
    { id: 'u-ysc', data: { account: 'ysc', email: 'ysc@kids.local', role: 'child' } },
    { id: 'u-ytc', data: { account: 'ytc', email: 'ytc@kids.local', role: 'child' } },
    { id: 'u-test', data: { account: 'test', email: 'test@kids.local', role: 'child' } }
  ],
  scores: {
    'u-ysc': [
      pack('chinese-u3', 'ch7', [26], { rewards: { reward1: '2026-11-08' }, updatedAt: '2026-11-20T08:00:00.000Z' }),
      pack('math-u6', '6-1', [30], { rewards: { reward1: '2026-11-09', reward2: '2026-11-09' }, updatedAt: '2026-11-21T08:00:00.000Z' }),
      pack('social-ch3', 'sugar', [18, 28], { rewards: { reward1: '2026-11-02' }, updatedAt: '2026-11-18T08:00:00.000Z' }),
      pack('english-u34', 'exam', [26, 22], { rewards: { reward1: '2026-11-04' }, examBest: 86, updatedAt: '2026-11-16T08:00:00.000Z' }),
      pack('science-ch4', 'u2', [0, 0, 0], { updatedAt: '2026-11-10T08:00:00.000Z' }),
      pack('oldchap', 'x', [30], { rewards: { reward1: '2026-10-01', reward2: '2026-10-01' } })
    ],
    'u-ytc': [
      pack('social-g5', 'u1', [27], { rewards: { reward1: '2026-11-11' }, updatedAt: '2026-11-11T08:00:00.000Z' }),
      pack('science-exam', 'mock2', [30, 12], { rewards: { reward1: '2026-12-06', reward2: '2026-12-06' }, updatedAt: '2026-12-06T08:00:00.000Z' }),
      pack('math-u10', '10-5', [25], { updatedAt: '2026-12-01T08:00:00.000Z' })
    ],
    'u-test': [
      pack('math-u7', '7-1', [30], { rewards: { reward1: '2026-11-30', reward2: '2026-11-30' } })
    ]
  },
  approvals: {
    'u-ysc': {
      'math-u6__6-1__reward1': { tier: 'reward1', minutes: 30, chapter: 'math-u6', unitId: '6-1', unitName: '6-1 異分母分數的加法', approvedBy: 'p', approverName: 'smc', approvedAt: '2026-11-21T14:30:00.000Z' },
      'math-u6__6-1__reward2': { tier: 'reward2', minutes: 30, chapter: 'math-u6', unitId: '6-1', unitName: '6-1 異分母分數的加法', approvedBy: 'p', approverName: 'smc', approvedAt: '2026-11-21T15:00:00.000Z' }
    },
    'u-ytc': {
      'social-g5__u1__reward1': { tier: 'reward1', minutes: 30, chapter: 'social-g5', unitId: 'u1', unitName: '潟湖上的海上貿易', approvedBy: 'p', approverName: 'smc', approvedAt: '2026-11-12T10:00:00.000Z' }
    }
  }
};

/* 分學期之前（patch 3）用同一份資料量到的數字。改版後必須一樣。 */
const EXPECTED = {
  family: 300,
  ysc: { earned: 210, approved: 60, pending: 150 },
  ytc: { earned: 90, approved: 30, pending: 60 },
  test: { earned: 60, approved: 0, pending: 60 }
};

function snaps(list) {
  return Promise.resolve({ forEach(fn) { list.forEach(d => fn({ id: d.id, data: () => JSON.parse(JSON.stringify(d.data)) })); } });
}

function fakeFirebase() {
  return {
    db: {},
    collection: (db, ...segs) => segs.join('/'),
    query: (col) => col,
    where: () => null,
    doc: (db, ...segs) => segs.join('/'),
    getDocs(p) {
      const segs = p.split('/');
      if (segs.length === 1) return snaps(FIXTURE.users);
      const uid = segs[1];
      if (segs[2] === 'scores') return snaps((FIXTURE.scores[uid] || []).map(s => ({ id: s.chapter + '__' + s.unitId, data: s })));
      if (segs[2] === 'approvals') return snaps(Object.keys(FIXTURE.approvals[uid] || {}).map(id => ({ id, data: FIXTURE.approvals[uid][id] })));
      return snaps([]);
    },
    setDoc: () => Promise.resolve(),
    deleteDoc: () => Promise.resolve()
  };
}

function el(id) {
  return { id, hidden: false, innerHTML: '', textContent: '', addEventListener() {}, querySelectorAll() { return []; } };
}

function bootParent(catalogPatch) {
  const ids = { parentRoot: el('parentRoot'), parentStatus: el('parentStatus'), parentLogout: el('parentLogout') };
  const stub = () => ({ appendChild() {}, setAttribute() {}, addEventListener() {}, style: {}, classList: { add() {}, remove() {} } });
  const document = {
    getElementById: id => ids[id] || null,
    addEventListener() {},
    createElement: stub,
    head: stub(),
    body: stub(),
    querySelector: () => null,
    querySelectorAll: () => [],
    dispatchEvent() {}
  };
  const win = {
    document,
    location: { search: '' },
    URLSearchParams,
    console,
    Promise,
    ELFirebase: fakeFirebase(),
    ELAuth: { uid: 'p', role: 'parent', email: 'smc@kids.local', account: 'smc' },
    ELAccount: {
      TEST_ACCOUNTS: ['test@kids.local'],
      isTestAccount: v => v === 'test@kids.local' || v === 'test',
      isParentEmail: v => ['ac27641101@gmail.com', 'smc@kids.local'].includes(v)
    },
    alert() {}, confirm() { return false; }
  };
  const ctx = vm.createContext(win);
  ctx.window = ctx;
  ctx.globalThis = ctx;
  const load = (rel, patch) => {
    let src = fs.readFileSync(path.join(root, rel), 'utf8');
    if (patch) src = patch(src);
    vm.runInContext(src, ctx, { filename: rel });
  };
  load('assets/unit-score.js');
  load('assets/reward-approve.js');
  load('assets/catalog.js', catalogPatch);
  load('parent/parent.js');
  return new Promise(resolve => setTimeout(() => resolve({ html: ids.parentRoot.innerHTML, ctx }), 20));
}

function kidSection(html, account) {
  const start = html.indexOf('<h2>' + account + '</h2>');
  assert.ok(start > 0, account + ' section');
  const next = html.indexOf('<section class="kid px">', start);
  return html.slice(start, next > 0 ? next : html.length);
}

function num(text, re) {
  const m = re.exec(text);
  assert.ok(m, String(re));
  return Number(m[1]);
}

function minutesOf(section) {
  return {
    earned: num(section, /已獲得 <b>(\d+)<\/b> 分鐘/),
    approved: num(section, /已核准 <b>(\d+)<\/b> 分鐘/),
    pending: num(section, /待核准 <b>(\d+)<\/b> 分鐘/)
  };
}

async function testMinutesUnchanged() {
  const { html, ctx } = await bootParent();
  assert.strictEqual(num(html, /全家 Switch 一共 <b>(\d+)<\/b> 分鐘/), EXPECTED.family, 'family total');
  ['ysc', 'ytc', 'test'].forEach(acc => {
    const sec = kidSection(html, acc);
    assert.deepStrictEqual(minutesOf(sec), EXPECTED[acc], acc + ' minutes');
    assert.strictEqual(num(sec, /Switch 一共 <b>(\d+)<\/b> 分鐘/), EXPECTED[acc].earned, acc + ' total');
  });
  /* 每個孩子都列出總目錄裡的每一個小單元（test 帳號在最下面的「測試帳號」裡） */
  const C = ctx.ELCatalog;
  const units = C.chaptersOf('').reduce((n, c) => n + c.units.length, 0);
  const rows = (html.match(/<div class="score-row">/g) || []).length;
  assert.strictEqual(rows, units * 3 + 1, 'every unit for each child, plus the one unregistered record');
  assert.ok(kidSection(html, 'ysc').includes('<h4>其他紀錄</h4>'), 'unregistered record still shown');
  assert.ok(html.includes('已核准 60 分鐘'), 'per-unit approved minutes');
  return { html, C };
}

async function testSemesterGrouping() {
  const { html, C } = await testMinutesUnchanged();
  const ysc = kidSection(html, 'ysc');
  const folds = [...ysc.matchAll(/<details class="semester-fold" data-semester="([a-z0-9]+)"( open)?>/g)];
  const withContent = Array.from(C.semesters.filter(s => C.chaptersOf(s.id).length), s => s.id);
  assert.deepStrictEqual(folds.map(m => m[1]), withContent, 'one fold per semester that has units');
  folds.forEach(m => assert.strictEqual(!!m[2], m[1] === C.currentSemester, m[1] + ' only the current semester is open'));
  assert.ok(/<summary><span class="sem-name">五年級上學期<\/span><span class="sem-min">Switch 150 分鐘<\/span><\/summary>/.test(ysc),
    'ysc 五上 subtotal excludes the unregistered record');
  /* 舊學期收起來：換成五下是目前學期時，五上收起、五下打開，分鐘總數不變 */
  const patch = src => src
    .replace("currentSemester: 'g5a'", "currentSemester: 'g5b'")
    .replace("    /* scripts/new-chapter.js", "    ,{ id: 'g5b-math-u1', semester: 'g5b', subject: 'math', icon: 'x', title: 'T', desc: 'D', parentName: '分數的乘法', units: [{ id: '1-1', name: '甲' }] }\n    /* scripts/new-chapter.js");
  FIXTURE.scores['u-ysc'].push(pack('g5b-math-u1', '1-1', [30], { rewards: { reward1: '2027-02-20', reward2: '2027-02-20' }, updatedAt: '2027-02-20T08:00:00.000Z' }));
  try {
    const moved = (await bootParent(patch)).html;
    const sec = kidSection(moved, 'ysc');
    const f = [...sec.matchAll(/<details class="semester-fold" data-semester="([a-z0-9]+)"( open)?>/g)].map(m => m[1] + (m[2] ? '+' : ''));
    assert.deepStrictEqual(f, ['g5a', 'g5b+'], 'past semester collapsed, current open');
    assert.deepStrictEqual(minutesOf(sec), { earned: 270, approved: 60, pending: 210 });
    assert.ok(sec.includes('<span class="sem-min">Switch 60 分鐘</span>'), '五下 subtotal');
    assert.ok(sec.includes('<li>分數的乘法・甲</li>'), 'recent list');
    assert.ok(sec.includes('<li>五上・'), 'older semesters are labelled in the recent list');
  } finally {
    FIXTURE.scores['u-ysc'].pop();
  }
}

async function main() {
  await testSemesterGrouping();
  console.log('parent-fixture check passed');
}

module.exports = { main, bootParent, FIXTURE };
if (require.main === module) main().catch(err => { console.error(err); process.exit(1); });
