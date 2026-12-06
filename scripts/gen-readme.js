#!/usr/bin/env node
'use strict';

/* 依總目錄 assets/catalog.js 產生 README.md 裡的「單元清單」和「預覽網址」兩段。
   用法：node scripts/gen-readme.js          （寫回 README.md）
         node scripts/gen-readme.js --check  （只檢查，不一致就失敗；測試會跑） */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SITE = 'https://ac27641101.github.io/eLearning/';
const MARKS = {
  units: ['<!-- catalog:units:start -->', '<!-- catalog:units:end -->'],
  preview: ['<!-- catalog:preview:start -->', '<!-- catalog:preview:end -->']
};

function loadCatalog() {
  const file = path.join(root, 'assets/catalog.js');
  delete require.cache[require.resolve(file)];
  return require(file);
}

function oneLine(text) {
  return String(text).replace(/\s*\n\s*/g, '');
}

function unitsBlock(C) {
  const lines = [];
  C.semesters.forEach(sem => {
    const chapters = C.chaptersOf(sem.id);
    lines.push('- ' + sem.full + '（`' + sem.id + '`）' + (sem.id === C.currentSemester ? '：目前學期' : ''));
    if (!chapters.length) {
      lines.push('  - 即將推出');
      return;
    }
    C.subjects.forEach(sub => {
      const list = C.chaptersOf(sem.id, sub.id);
      if (!list.length) return;
      lines.push('  - ' + sub.name);
      list.forEach(c => {
        lines.push('    - [' + c.parentName + '](' + c.id + '/)（`' + c.id + '`：' +
          c.units.map(u => '`' + u.id + '`').join('、') + '）');
      });
    });
  });
  return lines.join('\n');
}

function previewBlock(C) {
  const lines = [];
  C.semesters.forEach(sem => {
    C.subjects.forEach(sub => {
      C.chaptersOf(sem.id, sub.id).forEach(c => {
        const label = sem.name + sub.name + '・' + oneLine(c.parentName);
        lines.push('- [' + label + '・30 分鐘](' + SITE + c.id + '/?preview=reward1)');
        lines.push('- [' + label + '・60 分鐘](' + SITE + c.id + '/?preview=reward2)');
      });
    });
  });
  return lines.join('\n');
}

function replaceBlock(text, marks, body) {
  const a = text.indexOf(marks[0]);
  const b = text.indexOf(marks[1]);
  if (a < 0 || b < a) throw new Error('README.md 少了標記 ' + marks[0] + ' / ' + marks[1]);
  return text.slice(0, a + marks[0].length) + '\n' + body + '\n' + text.slice(b);
}

function render(readme, C) {
  let out = replaceBlock(readme, MARKS.units, unitsBlock(C));
  out = replaceBlock(out, MARKS.preview, previewBlock(C));
  return out;
}

module.exports = { render, unitsBlock, previewBlock, MARKS };

if (require.main === module) {
  const file = path.join(root, 'README.md');
  const readme = fs.readFileSync(file, 'utf8');
  const out = render(readme, loadCatalog());
  if (process.argv.includes('--check')) {
    if (out !== readme) {
      console.error('README.md 和 assets/catalog.js 不一致，請跑 node scripts/gen-readme.js');
      process.exit(1);
    }
    console.log('README.md 和總目錄一致');
  } else {
    fs.writeFileSync(file, out);
    console.log(out === readme ? 'README.md 不用改' : 'README.md 已更新');
  }
}
