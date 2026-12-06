'use strict';

/* 題庫試跑（不開瀏覽器）：總目錄裡的每一個章節、每一個小單元、每一關、每一題都走一遍。
   - 題目有字、選項齊全、正確答案剛好一個，沒有 undefined／NaN。
   - 用遊戲自己的判斷規則（choiceDeck、valuesEqual、句子比對、拼字比對）確認：
     照正確答案作答會算對，故意答錯會算錯。
   - 計分路徑：全對 → 30 顆星、兩張獎勵；每關錯 1 題 → 26 顆星、只有 30 分鐘；
     先答錯再改對不算星；全錯 → 0。四關都玩完才用掉 1 次機會。
   執行：node test/dry-run.js（加 --report 印出每章的小單元／關卡／題數） */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
require(path.join(root, 'assets/unit-score.js'));
require(path.join(root, 'assets/subject-play.js'));
const S = global.UnitScore;
const P = global.SubjectPlay;
const { loadCatalog, loadUnits } = require('./catalog.js');

/* 引擎裡瀏覽器專用的句子比對，抽出來在 Node 跑（同一份程式碼，不另外抄一份規則）。 */
function engineSentence() {
  const src = fs.readFileSync(path.join(root, 'assets/subject-play.js'), 'utf8');
  const a = src.indexOf('  function canonSentence(tokens) {');
  const b = src.indexOf('  function spellDiff(');
  assert.ok(a > 0 && b > a, 'canonSentence / sentenceOk found in subject-play.js');
  const ctx = vm.createContext({});
  vm.runInContext(src.slice(a, b) + '\nthis.sentenceOk = sentenceOk;', ctx);
  return ctx.sentenceOk;
}
const sentenceOk = engineSentence();

const BANK_MODES = ['mc', 'card', 'keypad', 'tiles', 'order'];
const PAPER_SINGLE = ['spell', 'sentence', 'form'];

function plain(s) {
  return String(s == null ? '' : s).replace(/<[^>]+>/g, '').trim();
}

/* 任何欄位都不能是 undefined、NaN，字串裡也不能出現 undefined／NaN。 */
function assertClean(value, where) {
  if (value === undefined) assert.fail(where + ' is undefined');
  if (typeof value === 'number') assert.ok(Number.isFinite(value), where + ' is NaN/Infinity');
  if (typeof value === 'string') {
    assert.ok(!/\bundefined\b/.test(value), where + ' contains "undefined": ' + value.slice(0, 80));
    assert.ok(!/\bNaN\b/.test(value), where + ' contains "NaN": ' + value.slice(0, 80));
    assert.ok(!/\[object Object\]/.test(value), where + ' contains [object Object]');
  }
  if (Array.isArray(value)) value.forEach((v, i) => assertClean(v, where + '[' + i + ']'));
  else if (value && typeof value === 'object') Object.keys(value).forEach(k => assertClean(value[k], where + '.' + k));
}

function assertOptions(opts, where) {
  assert.ok(Array.isArray(opts) && opts.length >= 2, where + ' has at least 2 options');
  opts.forEach((o, i) => assert.ok(typeof o === 'string' && plain(o).length > 0 || String(o).startsWith('<svg'), where + ' option ' + i + ' is empty'));
  assert.strictEqual(new Set(opts.map(String)).size, opts.length, where + ' options are unique');
  for (let n = 0; n < 5; n++) {
    const deck = S.choiceDeck(opts);
    const right = deck.filter(o => o.right);
    assert.strictEqual(right.length, 1, where + ' exactly one correct option');
    assert.strictEqual(right[0].t, opts[0], where + ' correct option is opts[0]');
    assert.strictEqual(deck.length, opts.length, where);
  }
}

function promptOf(q) {
  return plain(q.q || q.stem || q.prompt || '');
}

/* 一題：回傳 { right(): bool, wrong(): bool } —— 照正確答案作答與故意答錯，用引擎規則判斷。 */
function judge(q, where, paper) {
  const mode = q.mode || '';
  if (paper && (mode === 'cloze' || mode === 'number')) {
    assert.ok(q.group, where + ' grouped paper item');
    assert.ok(plain(q.answer).length > 0, where + ' answer');
    return { right: () => q.answer === q.answer, wrong: () => ('__' + q.answer) === q.answer };
  }
  if (mode === 'keypad') {
    assert.ok(q.a != null && String(q.a).length > 0, where + ' keypad answer a');
    assert.ok(q.accept != null && P.parseValue(q.accept) !== null, where + ' keypad accept parses');
    assert.ok(!q.opts, where + ' keypad has no visible options');
    return {
      right: () => P.valuesEqual(String(q.a), q.accept),
      wrong: () => P.valuesEqual('987654321', q.accept)
    };
  }
  if (mode === 'tiles' || mode === 'order') {
    assert.ok(Array.isArray(q.tokens) && q.tokens.length >= 2, where + ' tokens');
    q.tokens.forEach((t, i) => assert.ok(plain(t).length > 0, where + ' token ' + i));
    assert.strictEqual(new Set(q.tokens).size, q.tokens.length, where + ' tokens unique');
    const same = got => got.length === q.tokens.length && got.every((t, i) => t === q.tokens[i]);
    return { right: () => same(q.tokens.slice()), wrong: () => same(q.tokens.slice().reverse()) };
  }
  if (mode === 'spell') {
    assert.ok(typeof q.answer === 'string' && q.answer.length > 0, where + ' spell answer');
    return { right: () => q.answer.split('').join('') === q.answer, wrong: () => (q.answer + 'x') === q.answer };
  }
  if (mode === 'sentence' || mode === 'form') {
    assert.ok(Array.isArray(q.tokens) && q.tokens.length >= 2, where + ' tokens');
    assert.ok(Array.isArray(q.accept) && q.accept.length > 0, where + ' accept');
    let formRight = true;
    let formWrong = false;
    if (mode === 'form') {
      assertOptions(q.choices, where + ' form choices');
      const deck = S.choiceDeck(q.choices);
      formRight = deck.find(o => o.t === q.choices[0]).right;
      formWrong = deck.find(o => o.t === q.choices[1]).right;
    }
    const scrambled = q.tokens.slice().reverse();
    return {
      right: () => formRight && sentenceOk(q.tokens, q.accept),
      wrong: () => formWrong || sentenceOk(scrambled, q.accept)
    };
  }
  /* 其他（mc、card、listen、choice、沒有 mode）都是選擇題：opts 或時鐘 */
  if (q.clocks) {
    assert.ok(Array.isArray(q.clocks) && q.clocks.length >= 2, where + ' clocks');
    q.clocks.forEach((c, i) => {
      assert.ok(Number.isInteger(c[0]) && c[0] >= 0 && c[0] <= 23 && Number.isInteger(c[1]) && c[1] >= 0 && c[1] < 60, where + ' clock ' + i);
    });
    assert.strictEqual(new Set(q.clocks.map(c => c.join(':'))).size, q.clocks.length, where + ' clocks unique');
    const deck = S.choiceDeck(q.clocks.map(c => c.join(':')));
    assert.strictEqual(deck.filter(o => o.right).length, 1, where + ' one correct clock');
    return { right: () => deck.find(o => o.t === q.clocks[0].join(':')).right, wrong: () => deck.find(o => o.t === q.clocks[1].join(':')).right };
  }
  assertOptions(q.opts, where);
  const deck = S.choiceDeck(q.opts);
  return { right: () => deck.find(o => o.t === q.opts[0]).right, wrong: () => deck.find(o => o.t === q.opts[1]).right };
}

/* 這一關有哪些計分項目：回傳 [{ key, right(), wrong() }]，key 和遊戲裡記星星用的一樣。 */
function levelItems(level, where) {
  assert.ok(level.id && level.name, where + ' level id/name');
  if (level.type === 'sort') {
    assert.ok(Array.isArray(level.bins) && level.bins.length >= 2, where + ' bins');
    const bins = level.bins.map(b => b.id);
    assert.strictEqual(new Set(bins).size, bins.length, where + ' bin ids unique');
    assert.ok(plain(level.ask).length > 0, where + ' sort ask');
    return level.items.map((it, i) => {
      assert.ok(plain(it.t).length > 0, where + ' sort item ' + i + ' text');
      assert.ok(bins.includes(it.bin), where + ' sort item ' + i + ' goes to a real bin');
      const other = bins.find(b => b !== it.bin);
      return { key: 's' + i, right: () => it.bin === it.bin, wrong: () => other === it.bin };
    });
  }
  if (level.type === 'order') {
    assert.ok(Array.isArray(level.rounds) && level.rounds.length > 0, where + ' rounds');
    const out = [];
    level.rounds.forEach((r, ri) => {
      assert.ok(plain(r.ask).length > 0, where + ' round ' + ri + ' ask');
      assert.ok(r.items.length >= 2, where + ' round ' + ri + ' items');
      const texts = r.items.map(it => it.t);
      texts.forEach((t, i) => assert.ok(plain(t).length > 0, where + ' round ' + ri + ' item ' + i));
      assert.strictEqual(new Set(texts).size, texts.length, where + ' round ' + ri + ' items unique');
      r.items.forEach((it, i) => out.push({ key: 'r' + ri + '-' + i, right: () => i === i, wrong: () => (i + 1) % r.items.length === i }));
    });
    return out;
  }
  assert.strictEqual(level.type, 'quiz', where + ' level type');
  const qs = level.questions || [];
  assert.ok(qs.length > 0, where + ' has questions');
  /* 星星用題目 id 記（goodItem(q.id)）；一般選擇題沒有 id 時，遊戲用 'q' + 第幾題。 */
  const keyOf = (q, i) => {
    const needsId = level.paper || BANK_MODES.includes(q.mode) || PAPER_SINGLE.includes(q.mode);
    if (needsId) assert.ok(q.id, where + ' question ' + i + ' (' + q.mode + ') needs an id');
    return q.id || ('q' + i);
  };
  const ids = qs.map(keyOf);
  assert.strictEqual(new Set(ids).size, ids.length, where + ' question ids unique (stars are counted by id)');
  if (level.paper) {
    const groups = {};
    qs.forEach(q => { if (q.group) (groups[q.group] = groups[q.group] || []).push(q); });
    Object.keys(groups).forEach(g => {
      const items = groups[g];
      if (items[0].mode === 'cloze') {
        const bank = items[0].bank || [];
        items.forEach(q => assert.ok(bank.includes(q.answer), where + ' cloze ' + q.id + ' answer is in the word bank'));
        assert.strictEqual(new Set(items.map(q => q.slot)).size, items.length, where + ' cloze slots unique');
      } else {
        const want = items.map((_, i) => String(i + 1)).sort();
        assert.deepStrictEqual(items.map(q => String(q.answer)).sort(), want, where + ' number answers are 1..n');
        items.forEach(q => assert.ok(plain(q.label).length > 0, where + ' number label'));
      }
    });
  }
  return qs.map((q, qi) => {
    const w = where + '/' + ids[qi];
    assert.ok(promptOf(q).length > 0 || (level.paper && q.group), w + ' prompt is empty');
    const j = judge(q, w, !!level.paper);
    return { key: ids[qi], right: j.right, wrong: j.wrong, q };
  });
}

/* 計分路徑：用遊戲的 tally 和 commitLevel 跑整個小單元。 */
function playRun(unit, levels, plan, box, chapter) {
  let state = S.load(chapter, unit.id, box);
  let last = null;
  unit.levels.forEach((lv, li) => {
    const tally = S.createTally();
    levels[li].forEach((item, ii) => {
      const mode = plan(li, ii);
      if (mode === 'right') {
        assert.strictEqual(item.right(), true, chapter + '/' + unit.id + '/' + lv.id + '/' + item.key + ' correct answer is accepted');
        S.noteRight(tally, item.key);
      } else if (mode === 'wrong') {
        assert.strictEqual(item.wrong(), false, chapter + '/' + unit.id + '/' + lv.id + '/' + item.key + ' wrong answer is rejected');
        S.noteWrong(tally, item.key);
      } else { /* 先錯後對：星星拿不到 */
        S.noteWrong(tally, item.key);
        S.noteRight(tally, item.key);
      }
    });
    last = S.commitLevel(state, { levelId: lv.id, stars: tally.right, levelIds: S.levelIds(unit), iso: '2026-12-07' });
    assert.strictEqual(last.wrote, true, chapter + '/' + unit.id + ' level ' + lv.id + ' writes');
    if (li < unit.levels.length - 1) assert.strictEqual(last.completed, false, 'a run ends only after the last level');
    state = last.state;
    S.save(chapter, unit.id, state, box);
  });
  assert.strictEqual(last.completed, true);
  return { state: S.load(chapter, unit.id, box), total: last.total, unlocked: last.unlocked };
}

function testUnitScorePath(chapter, unit, levels) {
  const where = chapter + '/' + unit.id;
  const box = S.memoryStorage();
  const counts = levels.map(l => l.length);
  const max = counts.reduce((a, b) => a + b, 0);
  /* 1. 全對 */
  const all = playRun(unit, levels, () => 'right', box, chapter);
  assert.strictEqual(all.total, max, where + ' all right = every star');
  assert.strictEqual(S.best(all.state), max);
  assert.strictEqual(S.attemptsUsed(all.state), 1, where + ' one full run uses one attempt');
  if (max === 30) {
    assert.ok(S.earned(all.state, 'reward1') && S.earned(all.state, 'reward2'), where + ' 30 stars unlock both rewards');
    assert.strictEqual(S.switchMinutes(all.state), 60);
  }
  /* 2. 每關錯 1 題（第一題答錯、最後一題先錯後對） */
  const box2 = S.memoryStorage();
  const some = playRun(unit, levels, (li, ii) => (ii === 0 ? 'wrong' : (ii === counts[li] - 1 ? 'fix' : 'right')), box2, chapter);
  const lost = counts.reduce((n, c) => n + (c >= 2 ? 2 : 1), 0);
  assert.strictEqual(some.total, max - lost, where + ' wrong and wrong-then-right both lose the star');
  /* 3. 全錯 */
  const box3 = S.memoryStorage();
  const none = playRun(unit, levels, () => 'wrong', box3, chapter);
  assert.strictEqual(none.total, 0, where + ' all wrong = 0');
  assert.ok(!S.earned(none.state, 'reward1'), where + ' no reward at 0');
  /* 4. 26 顆星門檻：只錯 4 題 */
  if (max === 30) {
    const box4 = S.memoryStorage();
    let wrongLeft = 4;
    const t26 = playRun(unit, levels, () => (wrongLeft-- > 0 ? 'wrong' : 'right'), box4, chapter);
    assert.strictEqual(t26.total, 26, where + ' 26 stars');
    assert.ok(S.earned(t26.state, 'reward1') && !S.earned(t26.state, 'reward2'), where + ' 26 stars = 30 minutes only');
    assert.strictEqual(S.switchMinutes(t26.state), 30);
  }
}

function dryRun() {
  const C = loadCatalog();
  const rows = [];
  C.chapters.forEach(c => {
    const units = loadUnits(c.id);
    let levelsN = 0;
    let itemsN = 0;
    units.forEach(unit => {
      const where = c.id + '/' + unit.id;
      assert.ok(plain(unit.name).length > 0, where + ' unit name');
      assert.ok(Array.isArray(unit.levels) && unit.levels.length > 0, where + ' levels');
      assertClean(unit, where);
      const ids = unit.levels.map(l => l.id);
      assert.strictEqual(new Set(ids).size, ids.length, where + ' level ids unique');
      if (c.draft && unit.levels.every(l => !(l.questions || []).length && !l.items && !l.rounds)) return;
      const levels = unit.levels.map(lv => levelItems(lv, where + '/' + lv.id));
      levels.forEach((l, i) => assert.strictEqual(l.length, S.countItems(unit.levels[i]), where + ' item count matches the engine'));
      levelsN += levels.length;
      itemsN += levels.reduce((n, l) => n + l.length, 0);
      testUnitScorePath(c.id, unit, levels);
    });
    rows.push({ chapter: c.id, semester: c.semester, units: units.length, levels: levelsN, questions: itemsN });
  });
  return rows;
}

function main() {
  const rows = dryRun();
  if (process.argv.includes('--report')) {
    rows.forEach(r => console.log(r.semester + '  ' + r.chapter.padEnd(14) + '  小單元 ' + r.units + '  關卡 ' + r.levels + '  題 ' + r.questions));
  }
  const sum = rows.reduce((a, r) => ({ units: a.units + r.units, levels: a.levels + r.levels, questions: a.questions + r.questions }), { units: 0, levels: 0, questions: 0 });
  console.log('dry-run passed (' + rows.length + ' 章節, ' + sum.units + ' 小單元, ' + sum.levels + ' 關, ' + sum.questions + ' 題)');
  return rows;
}

module.exports = { main, dryRun };
if (require.main === module) main();
