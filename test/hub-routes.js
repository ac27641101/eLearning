'use strict';

/* 首頁學期切換與網址：
   - 沒有 hash／#/subjects：目前學期的五科，上面有四顆學期按鈕。
   - 舊網址 #/math（五上章節頁的「回科目」）：五上數學的單元。
   - 「回全部科目」只往上一層：回到同一學期的五科。
   - 沒有單元的學期：顯示「即將推出」，沒有任何連結。
   執行：node test/hub-routes.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { makeEnv } = require('./fake-dom.js');

const root = path.join(__dirname, '..');
const HUB = fs.readFileSync(path.join(root, 'assets/hub.js'), 'utf8');
const CAT_SRC = fs.readFileSync(path.join(root, 'assets/catalog.js'), 'utf8');

function boot(hash, patch) {
  const env = makeEnv('https://example.test/eLearning/' + (hash || ''));
  const ctx = vm.createContext(Object.assign({}, env.win, { window: env.win, console }));
  ctx.window = ctx;
  ctx.document = env.doc;
  ctx.location = env.location;
  ctx.history = env.history;
  vm.runInContext(patch ? patch(CAT_SRC) : CAT_SRC, ctx, { filename: 'catalog.js' });
  vm.runInContext(HUB, ctx, { filename: 'hub.js' });
  const $ = id => env.doc.getElementById(id);
  return {
    env, $, C: ctx.ELCatalog,
    tabs: () => $('semesterTabs').byClass('semester-tab'),
    activeTab: () => $('semesterTabs').byClass('active')[0].dataset.semester,
    subjectCards: () => $('subject-list').byClass('subject-card'),
    unitHrefs: () => $('unit-list').byClass('unit-card').map(a => a.href),
    view: () => ($('unit-list').hidden ? ($('subject-list').hidden ? 'empty' : 'subjects') : 'units')
  };
}

function hrefsOf(C, sem, sub) {
  return Array.from(C.chaptersOf(sem, sub), c => c.id + '/');
}

function testLanding() {
  ['', '#/', '#/subjects', '#/nope', '#/g9z/math'].forEach(hash => {
    const h = boot(hash);
    assert.strictEqual(h.view(), 'subjects', hash);
    assert.strictEqual(h.activeTab(), h.C.currentSemester, hash + ' lands on the current semester');
    assert.deepStrictEqual(h.tabs().map(t => t.textContent.slice(0, 2)), ['五上', '五下', '六上', '六下']);
    assert.strictEqual(h.$('subjectBack').hidden, true, 'top layer has no back button');
    assert.strictEqual(h.$('semesterTabs').hidden, false);
    assert.strictEqual(h.subjectCards().length, 5);
  });
}

function testLegacyAliases() {
  const C = boot('').C;
  C.subjects.forEach(sub => {
    const h = boot('#/' + sub.id);
    const want = hrefsOf(C, 'g5a', sub.id);
    if (!want.length) return;
    assert.strictEqual(h.view(), 'units', sub.id);
    assert.deepStrictEqual(h.unitHrefs(), want, '#/' + sub.id + ' = 五上' + sub.name);
    assert.strictEqual(h.$('semesterTabs').hidden, true, 'tabs only on the subject layer');
    /* 返回一層：五上的五科 */
    h.$('subjectBack').click();
    assert.strictEqual(h.view(), 'subjects');
    assert.strictEqual(h.activeTab(), 'g5a');
    assert.strictEqual(h.env.location.hash, C.currentSemester === 'g5a' ? '#/subjects' : '#/g5a');
  });
}

function testNewRoutesAndOneLayerBack() {
  const h = boot('#/subjects');
  const C = h.C;
  const math = h.subjectCards().filter(c => c.dataset.subject === 'math')[0];
  const before = h.env.history.length;
  math.click();
  assert.strictEqual(h.view(), 'units');
  assert.strictEqual(h.env.location.hash, '#/' + C.currentSemester + '/math');
  assert.deepStrictEqual(h.unitHrefs(), hrefsOf(C, C.currentSemester, 'math'));
  assert.strictEqual(h.env.history.length, before + 1, 'opening a subject adds one history step');
  h.env.history.back();
  assert.strictEqual(h.view(), 'subjects', 'browser back = one layer up');
  const g = boot('#/g5a/social');
  assert.deepStrictEqual(g.unitHrefs(), hrefsOf(C, 'g5a', 'social'));
  g.$('subjectBack').click();
  assert.strictEqual(g.view(), 'subjects');
  assert.strictEqual(g.activeTab(), 'g5a');
}

function testEmptySemesters() {
  const C = boot('').C;
  C.semesters.forEach(sem => {
    if (C.chaptersOf(sem.id).length) return;
    const h = boot('#/' + sem.id);
    assert.strictEqual(h.view(), 'empty', sem.id + ' shows the empty state');
    assert.strictEqual(h.activeTab(), sem.id);
    const box = h.$('semesterEmpty');
    assert.strictEqual(box.hidden, false);
    assert.ok(box.textContent.includes('即將推出'), sem.id);
    assert.strictEqual(box.all(e => e.tagName === 'A').length, 0, sem.id + ' empty state has no links');
    assert.strictEqual(h.$('subjectBack').hidden, true);
    const tab = h.tabs().filter(t => t.dataset.semester === sem.id)[0];
    assert.ok(tab.textContent.includes('即將推出'), sem.id + ' tab says 即將推出');
    /* 空學期的科目網址也不會壞：回到該學期（即將推出） */
    const sub = boot('#/' + sem.id + '/math');
    assert.strictEqual(sub.view(), 'empty');
    /* 「去玩五上」按鈕切回目前學期，不多一層 */
    const go = box.all(e => e.tagName === 'BUTTON')[0];
    if (go) {
      const len = h.env.history.length;
      go.click();
      assert.strictEqual(h.view(), 'subjects');
      assert.strictEqual(h.activeTab(), C.currentSemester);
      assert.strictEqual(h.env.history.length, len, 'switching semester does not add a layer');
    }
  });
}

function testTabSwitchIsSameLayer() {
  const h = boot('#/subjects');
  const len = h.env.history.length;
  h.tabs().forEach(tab => {
    tab.click();
    assert.strictEqual(h.activeTab(), tab.dataset.semester);
    assert.strictEqual(h.env.history.length, len, 'tabs replace, not push');
  });
}

/* 換學期：目前學期改成五下（而且五下有一章）時，#/subjects 是五下，#/math 仍是五上。 */
function testWhenCurrentMoves() {
  const patch = src => src
    .replace("currentSemester: 'g5a'", "currentSemester: 'g5b'")
    .replace("    /* scripts/new-chapter.js", "    ,{ id: 'g5b-math-u1', semester: 'g5b', subject: 'math', icon: '🔢', title: 'T', desc: 'D', parentName: 'P', units: [{ id: '1-1', name: 'x' }] }\n    /* scripts/new-chapter.js");
  const h = boot('#/subjects', patch);
  assert.strictEqual(h.activeTab(), 'g5b');
  assert.strictEqual(h.subjectCards().filter(c => !c.classList.contains('locked')).length, 1);
  const legacy = boot('#/math', patch);
  assert.deepStrictEqual(legacy.unitHrefs(), hrefsOf(legacy.C, 'g5a', 'math'));
  legacy.$('subjectBack').click();
  assert.strictEqual(legacy.activeTab(), 'g5a');
  assert.strictEqual(legacy.env.location.hash, '#/g5a');
  const fresh = boot('#/g5b/math', patch);
  assert.deepStrictEqual(fresh.unitHrefs(), ['g5b-math-u1/']);
  fresh.$('subjectBack').click();
  assert.strictEqual(fresh.env.location.hash, '#/subjects');
}

function main() {
  testLanding();
  testLegacyAliases();
  testNewRoutesAndOneLayerBack();
  testEmptySemesters();
  testTabSwitchIsSameLayer();
  testWhenCurrentMoves();
  console.log('hub-routes check passed');
}

module.exports = { main, boot };
if (require.main === module) main();
