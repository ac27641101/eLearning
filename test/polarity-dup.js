/* Within one 小單元, the same fact must not be asked once as 「何者為是」 and again as 「何者為非」,
   and a true/false statement must not be repeated with the opposite answer.
   Pairs are flagged when their polarity differs (negative wording such as 不是／錯誤／不會／NOT,
   or a true/false item whose answer is 錯) and they share the same options or the same key terms. */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const FILES = [
  'chinese-u3/data.js',
  'chinese-u4/data.js',
  'chinese-exam/data.js',
  'math-u6/data.js',
  'math-u7/data.js',
  'math-u8/data.js',
  'math-u9/data.js',
  'math-u10/data.js',
  'social-ch3/data.js',
  'social-g5/data.js',
  'science-ch3/data.js',
  'science-ch4/data.js',
  'social-exam/data.js',
  'science-exam/data.js',
  'english-u34/data.js'
];

const NEG = /不是|不屬於|錯誤|不正確|為非|不符合|不會|不能|不可以|不適合|不包括|不包含|不需要|較不可能|\bNOT\b/;
const BOILER = /讀一讀。?|這句話對不對？?|這句對不對？?|空格要填哪一個，?句子才符合課文？?|引號裡的注音是哪個(字|語詞)？?|括號裡填哪個語詞最恰當？?|選出正確的(字|答案|句子)。?|下列|哪一(個|項|種|句)|何者|課文|課本|說法|敘述|正確|錯誤|不正確|不是|不會/g;
const MIN_SIM = 0.2;
const TF = /^(對|錯|T|F|True|False|○|✕)$/;

function loadUnits(file, root) {
  const window = {};
  vm.runInContext(
    fs.readFileSync(path.join(root, file), 'utf8'),
    vm.createContext({ window, console }),
    { filename: file }
  );
  const out = [];
  (window.UNITS || []).forEach(u => out.push(u));
  (window.LESSONS || []).forEach(ls => (ls.units || []).forEach(u => out.push(u)));
  (window.STANDALONE || []).forEach(u => out.push(u));
  return out;
}

function plain(s) {
  return String(s == null ? '' : s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

// Quoted sentences (「……」 of five or more characters) and （…） asides are not the question's own wording.
function ownWords(s) {
  return s.replace(/「[^」]{5,}」/g, '「」').replace(/（[^）]*）|\([^)]*\)/g, '');
}

function norm(s) {
  return plain(s).replace(BOILER, '').replace(/[\s，。、？！「」『』（）()：:；;,.?!"'＿_…—\-]+/g, '').toLowerCase();
}

function bigrams(s) {
  const out = new Set();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let n = 0;
  a.forEach(x => { if (b.has(x)) n++; });
  return n / (a.size + b.size - n);
}

function item(q, level, index) {
  const opts = (q.opts || q.choices || []).map(o => (typeof o === 'string' ? plain(o) : JSON.stringify(o)));
  const ask = plain(q.q);
  const stem = plain(q.stem || q.prompt || '');
  const tf = q.qtype === 'tf' || (opts.length === 2 && TF.test(opts[0]) && TF.test(opts[1]));
  let neg = NEG.test(ownWords(ask + ' ' + stem));
  if (tf && /^(錯|F|False|✕)$/.test(opts[0])) neg = !neg;
  const body = tf ? stem || ask : ask + ' ' + stem;
  return {
    where: level.id + '#' + (index + 1) + (q.id ? ' ' + q.id : ''),
    text: (ask + ' ' + stem).trim(),
    opts: tf ? [] : opts.filter(o => !TF.test(o)),
    answer: tf ? '' : (opts[0] || ''),
    tf,
    neg,
    key: bigrams(norm(body))
  };
}

function sharedOpts(a, b) {
  return a.opts.filter(o => b.opts.includes(o)).length;
}

// Option words: 「鐵鍋、陶瓷器」 gives 鐵鍋 and 陶瓷器, so options written as lists still match.
function words(opts) {
  const out = new Set();
  opts.forEach(o => o.split(/[、，,／\/；;和與及]+/).map(w => w.trim()).filter(w => w.length >= 2).forEach(w => out.add(w)));
  return out;
}

function sharedWords(a, b) {
  const wb = words(b.opts);
  let n = 0;
  words(a.opts).forEach(w => { if (wb.has(w)) n++; });
  return n;
}

// A one-word English answer (plays, her) is a grammar form, not a fact, so it does not count.
function mentions(text, answer) {
  if (answer.length < 2 || /^[\d\s.\/又]+$/.test(answer)) return false;
  if (/^[A-Za-z'’]+$/.test(answer)) return false;
  return text.includes(answer);
}

function polarityPair(a, b) {
  if (a.neg === b.neg) return null;
  const sim = jaccard(a.key, b.key);
  if (a.tf && b.tf) return sim >= 0.6 ? 'same statement, opposite answer (' + sim.toFixed(2) + ')' : null;
  if (!a.tf && !b.tf) {
    const so = sharedOpts(a, b);
    const sw = sharedWords(a, b);
    if (so >= 3) return 'same options asked both ways (' + so + ' shared)';
    if (sw >= 2 && sim >= MIN_SIM) return 'same option words asked both ways (' + sw + ' words, ' + sim.toFixed(2) + ')';
    return null;
  }
  const t = a.tf ? a : b;
  const c = a.tf ? b : a;
  if (mentions(t.text, c.answer) && sim >= MIN_SIM) return 'true/false restates the choice answer with flipped polarity (' + sim.toFixed(2) + ')';
  return null;
}

function audit(root) {
  const rows = [];
  FILES.forEach(file => {
    loadUnits(file, root).forEach(unit => {
      const items = [];
      (unit.levels || []).forEach(level => {
        (level.questions || []).forEach((q, i) => items.push(item(q, level, i)));
      });
      const pairs = [];
      for (let i = 0; i < items.length; i++) {
        for (let j = i + 1; j < items.length; j++) {
          const why = polarityPair(items[i], items[j]);
          if (why) pairs.push({ a: items[i], b: items[j], why });
        }
      }
      rows.push({ file: file.split('/')[0], id: unit.id, name: unit.name, questions: items.length, pairs });
    });
  });
  return rows;
}

function report(rows) {
  rows.forEach(row => {
    if (!row.pairs.length) return;
    console.log('POL  ' + row.file + '  ' + row.id + '  ' + row.name);
    row.pairs.forEach(p => {
      console.log('    ' + p.a.where + ' × ' + p.b.where + '  ' + p.why);
      console.log('      ' + p.a.text.slice(0, 80));
      console.log('      ' + p.b.text.slice(0, 80));
    });
  });
}

function assertNone(rows) {
  const bad = rows.filter(row => row.pairs.length);
  assert.strictEqual(
    bad.length,
    0,
    'reversed-polarity duplicates in: ' + bad.map(r => r.file + '/' + r.id).join(', ')
  );
}

function main() {
  const root = path.join(__dirname, '..');
  const rows = audit(root);
  report(rows);
  assertNone(rows);
  console.log('polarity-dup check passed (' + rows.length + ' 小單元)');
}

if (require.main === module) main();

module.exports = { audit, report, assertNone, main };
