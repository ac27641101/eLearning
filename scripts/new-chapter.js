#!/usr/bin/env node
'use strict';

/* 產生一個新章節的骨架，並登記到總目錄 assets/catalog.js（先標 draft: true，首頁和家長頁看不到）。
   用法：
     node scripts/new-chapter.js --semester g5b --subject math --unit u1 \
       --title "第 1 單元・分數的乘法" --icon "✖️" --units "1-1:整數乘以分數,1-2:分數乘以分數"
   產生 <學期>-<科目>-<單元>/ 資料夾：index.html、game.js、favicon.svg、data.js（每個小單元 4 關、題目空白）。
   題目寫好、每個小單元 30 題、測試全過之後，把總目錄那一筆的 draft: true 拿掉才會上線。 */
const fs = require('fs');
const path = require('path');
const { currentVersion } = require('./bump-version.js');

const root = path.join(__dirname, '..');
const TEMPLATE = path.join(__dirname, 'templates/chapter');
const MARKER = '    /* scripts/new-chapter.js 會把新章節加在這一行上面 */';
const SUBJECT_ICON = { chinese: '📖', math: '🔢', social: '🧭', science: '🌿', english: '🔤' };
const LEVELS = [
  { id: 'hand', kind: 'hand', type: 'quiz', icon: '🖐️', name: '動手做' },
  { id: 'idea', kind: 'idea', type: 'quiz', icon: '💡', name: '想一想' },
  { id: 'boss', kind: 'boss', type: 'quiz', icon: '🔥', name: '挑戰關', time: 150 },
  { id: 'adv', kind: 'adv', type: 'quiz', icon: '🎯', name: '進階題' }
];

function args(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) out[argv[i].slice(2)] = argv[i + 1], i++;
  }
  return out;
}

/* 「回科目」回到這一學期的這一科（首頁 #/<學期>/<科目>）。 */
function subjectHash(semester, subject) {
  return '#/' + semester + '/' + subject;
}

function q(text) {
  return "'" + String(text).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n') + "'";
}

function fill(text, vars) {
  return text.replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
    if (!(k in vars)) throw new Error('template var ' + k);
    return vars[k];
  });
}

function escHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function create(opts) {
  const C = require(path.join(root, 'assets/catalog.js'));
  const sem = C.semester(opts.semester);
  const sub = C.subject(opts.subject);
  if (!sem) throw new Error('--semester 要是 ' + C.semesters.map(s => s.id).join('/'));
  if (!sub) throw new Error('--subject 要是 ' + C.subjects.map(s => s.id).join('/'));
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(opts.unit || '')) throw new Error('--unit 只用小寫英數和 -，例如 u1、exam');
  const id = sem.id + '-' + sub.id + '-' + opts.unit;
  if (C.chapter(id) || fs.existsSync(path.join(root, id))) throw new Error(id + ' 已經存在');
  const title = opts.title || ('第 ' + opts.unit + ' 單元');
  const icon = opts.icon || SUBJECT_ICON[sub.id];
  const units = String(opts.units || 'u1:小單元一').split(',').map(pair => {
    const i = pair.indexOf(':');
    const uid = (i < 0 ? pair : pair.slice(0, i)).trim();
    const name = (i < 0 ? uid : pair.slice(i + 1)).trim();
    if (!/^[A-Za-z0-9-]+$/.test(uid) || uid.includes('__')) throw new Error('小單元 id 只用英數和 -：' + uid);
    return { id: uid, name };
  });
  const flat = title.replace(/\s*\n\s*/g, '');
  const dir = path.join(root, id);
  fs.mkdirSync(dir);
  const vars = {
    VERSION: currentVersion(),
    PAGE_TITLE: escHtml(sem.name + sub.name + '・' + flat),
    TOP_TITLE: escHtml(icon + ' ' + flat),
    LOBBY_TITLE: escHtml(flat),
    LOBBY_SUB: escHtml(sem.full + sub.name + '。'),
    SUBJECT_HASH: subjectHash(sem.id, sub.id),
    ICON: icon
  };
  fs.writeFileSync(path.join(dir, 'index.html'), fill(fs.readFileSync(path.join(TEMPLATE, 'index.html.tmpl'), 'utf8'), vars));
  fs.writeFileSync(path.join(dir, 'favicon.svg'), fill(fs.readFileSync(path.join(TEMPLATE, 'favicon.svg.tmpl'), 'utf8'), vars));
  fs.writeFileSync(path.join(dir, 'game.js'), "'use strict';\nSubjectPlay.boot(" + JSON.stringify({
    chapter: id,
    rewardUnit: sem.name + sub.name + '・' + flat,
    honor: { reward1: sub.name + '小達人', reward2: sub.name + '大師' },
    topTitle: icon + ' ' + flat,
    lobbyTitle: flat,
    lobbySub: sem.full + sub.name + '。'
  }, null, 2) + ');\n');
  const dataUnits = units.map(u => ({
    id: u.id, icon: icon, tag: u.id, name: u.name, lessons: [], desc: '',
    levels: LEVELS.map(lv => Object.assign({}, lv, { questions: [] }))
  }));
  fs.writeFileSync(path.join(dir, 'data.js'),
    '/* ' + sem.full + sub.name + ' ' + flat + '。題目依內容包，opts 第一個是正解，遊戲會自己洗牌。\n' +
    '   每個小單元 4 關共 30 題（8/8/7/7）。每題要有 factKey 和 qtype。 */\n' +
    'window.UNITS = ' + JSON.stringify(dataUnits) + ';\n');
  const entry = [
    '    {',
    '      id: ' + q(id) + ',',
    '      semester: ' + q(sem.id) + ',',
    '      subject: ' + q(sub.id) + ',',
    '      draft: true,',
    '      icon: ' + q(icon) + ',',
    '      title: ' + q(title) + ',',
    '      desc: ' + q(opts.desc || '') + ',',
    '      parentName: ' + q(flat) + ',',
    '      units: [',
    units.map(u => '        { id: ' + q(u.id) + ', name: ' + q(u.name) + ' }').join(',\n'),
    '      ]',
    '    }'
  ].join('\n');
  const catFile = path.join(root, 'assets/catalog.js');
  const cat = fs.readFileSync(catFile, 'utf8');
  if (!cat.includes('\n' + MARKER)) throw new Error('assets/catalog.js 找不到新章節標記');
  fs.writeFileSync(catFile, cat.replace('\n' + MARKER, ',\n' + entry + '\n' + MARKER));
  return id;
}

module.exports = { create, subjectHash };

if (require.main === module) {
  const id = create(args(process.argv.slice(2)));
  console.log('已建立 ' + id + '/ 並登記在 assets/catalog.js（draft: true）。');
}
