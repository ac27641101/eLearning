'use strict';

/* 全站連結檢查：每個 .html 裡的本地 src／href 都要指到存在的檔案或資料夾；
   回首頁的 hash（../#/math、../#/g5b/math、../#/subjects）要是首頁看得懂的網址。
   執行：node test/site-links.js */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { loadCatalog } = require('./catalog.js');

const root = path.join(__dirname, '..');

function htmlFiles(dir) {
  const out = [];
  fs.readdirSync(dir, { withFileTypes: true }).forEach(d => {
    if (['.git', 'node_modules', 'scripts', 'test'].includes(d.name)) return;
    const full = path.join(dir, d.name);
    if (d.isDirectory()) out.push.apply(out, htmlFiles(full));
    else if (d.name.endsWith('.html')) out.push(full);
  });
  return out;
}

function hubHashOk(C, hash) {
  const bits = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const subjects = C.subjects.map(s => s.id);
  const sems = C.semesters.map(s => s.id);
  if (!bits.length) return true;
  if (bits.length === 1) return bits[0] === 'subjects' || subjects.includes(bits[0]) || sems.includes(bits[0]);
  return bits.length === 2 && sems.includes(bits[0]) && subjects.includes(bits[1]);
}

function main() {
  const C = loadCatalog();
  let checked = 0;
  htmlFiles(root).forEach(file => {
    const rel = path.relative(root, file);
    const html = fs.readFileSync(file, 'utf8');
    [...html.matchAll(/\s(?:src|href)="([^"]*)"/g)].forEach(m => {
      const url = m[1];
      if (!url || /^(https?:|mailto:|data:|javascript:)/.test(url) || url.startsWith('#')) return;
      const [pathPart, hash] = url.split('#');
      const clean = pathPart.split('?')[0];
      const target = path.resolve(path.dirname(file), clean || '.');
      assert.ok(target.startsWith(root), rel + ' link leaves the site: ' + url);
      assert.ok(fs.existsSync(target), rel + ' broken link: ' + url);
      if (fs.statSync(target).isDirectory()) assert.ok(fs.existsSync(path.join(target, 'index.html')), rel + ' folder without index.html: ' + url);
      if (hash !== undefined && path.resolve(target) === root) assert.ok(hubHashOk(C, '#' + hash), rel + ' unknown hub route: ' + url);
      checked += 1;
    });
  });
  /* 首頁卡片連到的每一個章節資料夾都在 */
  C.chaptersOf('').forEach(c => assert.ok(fs.existsSync(path.join(root, c.id, 'index.html')), c.id));
  console.log('site-links check passed (' + checked + ' 個連結)');
}

module.exports = { main };
if (require.main === module) main();
