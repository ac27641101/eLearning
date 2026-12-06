#!/usr/bin/env node
'use strict';

/* 換全站快取版本 ?v=。
   用法：node scripts/bump-version.js 20261207b
         node scripts/bump-version.js          （自動用今天日期 + 下一個字母）
   會換掉所有 .html 和 README.md 裡目前的版本號。測試的版本號是讀 index.html，不用另外改。 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const SKIP = new Set(['.git', 'node_modules', 'scripts']);

function currentVersion() {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const m = /assets\/hub\.js\?v=([0-9a-z]+)/.exec(html);
  if (!m) throw new Error('index.html 找不到 hub.js?v=');
  return m[1];
}

function nextVersion(cur, today) {
  const day = today || new Date().toISOString().slice(0, 10).replace(/-/g, '');
  if (cur.slice(0, 8) === day) {
    const letter = cur.slice(8) || '`';
    return day + String.fromCharCode(letter.charCodeAt(0) + 1);
  }
  return day + 'a';
}

function files(dir) {
  const out = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    if (SKIP.has(d.name)) return;
    const full = path.join(dir, d.name);
    if (d.isDirectory()) out.push.apply(out, files(full));
    else if (/\.html$/.test(d.name) || (dir === root && d.name === 'README.md')) out.push(full);
  });
  return out;
}

function bump(next) {
  const cur = currentVersion();
  const to = next || nextVersion(cur);
  if (!/^\d{8}[a-z]$/.test(to)) throw new Error('版本格式要像 20261207a：' + to);
  if (to === cur) throw new Error('新版本和目前相同：' + to);
  let changed = 0;
  let count = 0;
  files(root).forEach(file => {
    const src = fs.readFileSync(file, 'utf8');
    const parts = src.split('?v=' + cur);
    if (parts.length === 1 && !src.includes('`?v=' + cur + '`')) return;
    let out = parts.join('?v=' + to);
    out = out.split('`?v=' + cur + '`').join('`?v=' + to + '`');
    if (out !== src) {
      changed += 1;
      count += parts.length - 1;
      fs.writeFileSync(file, out);
    }
  });
  return { from: cur, to, files: changed, count };
}

module.exports = { currentVersion, nextVersion, bump };

if (require.main === module) {
  const r = bump(process.argv[2]);
  console.log('?v=' + r.from + ' → ?v=' + r.to + '：' + r.files + ' 個檔案、' + r.count + ' 處');
}
