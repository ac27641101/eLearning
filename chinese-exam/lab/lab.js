/* 國語冒險島（互動專區）。五上國語第七～十二課的闖關冒險。
   題目只取自 data.js（課文、習作、百寶箱）。這一頁不讀也不寫星星分數，
   自己的進度只放在 localStorage 的 cn-lab: 開頭。沒有任何音效，只有按鈕才會朗讀。 */
(function (root) {
  'use strict';

  const doc = root.document;
  const D = root.CL_DATA;
  const $ = id => doc.getElementById(id);
  const KEY = 'cn-lab:';

  function h(tag, cls, html) {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  }
  function shuffle(a) {
    const b = a.slice();
    for (let i = b.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = b[i]; b[i] = b[j]; b[j] = t;
    }
    return b;
  }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  /* 打亂後一定要和原本順序不同（只有一種排法的情況除外） */
  function shuffleDiff(arr, keyOf) {
    const key = x => keyOf ? keyOf(x) : x;
    const orig = arr.map(key).join('|');
    if (new Set(arr.map(key)).size < 2) return arr.slice();
    for (let i = 0; i < 30; i++) {
      const s = shuffle(arr);
      if (s.map(key).join('|') !== orig) return s;
    }
    return arr.slice().reverse();
  }

  /* ---------- 儲存（只用 cn-lab:） ---------- */
  function store() {
    try { return root.localStorage; } catch (e) { return null; }
  }
  function who() {
    const a = root.ELAuth && root.ELAuth.account;
    return a ? String(a) : 'guest';
  }
  function loadProg() {
    const s = store();
    let p = null;
    try { p = JSON.parse(s && s.getItem(KEY + who() + ':progress') || 'null'); } catch (e) { p = null; }
    if (!p || typeof p !== 'object') p = {};
    p.cleared = p.cleared || {};
    p.returning = Array.isArray(p.returning) ? p.returning : [];
    return p;
  }
  function saveProg(p) {
    const s = store();
    try { if (s) s.setItem(KEY + who() + ':progress', JSON.stringify(p)); } catch (e) { /* 存不了就算了 */ }
  }

  /* ---------- 小工具 ---------- */
  let toastTimer = 0;
  function toast(msg, ms) {
    const t = $('toast');
    t.innerHTML = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2400);
  }

  /* 只有按「聽一聽」才會朗讀（語音合成），不會自己出聲 */
  function speak(text) {
    try {
      const s = root.speechSynthesis;
      if (!s || !root.SpeechSynthesisUtterance) { toast('這個瀏覽器不能朗讀。'); return; }
      s.cancel();
      const u = new root.SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW';
      u.rate = 0.85;
      s.speak(u);
    } catch (e) { /* 略 */ }
  }

  function modal(html, buttons) {
    return new Promise(resolve => {
      const m = $('modal');
      m.innerHTML = html;
      const row = h('div', 'lab-m-btns');
      buttons.forEach(b => {
        const btn = h('button', 'px-btn ' + (b.cls || ''), b.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          if (b.keep) { b.fn(); return; }
          $('overlay').hidden = true;
          resolve(b.value);
        });
        row.appendChild(btn);
      });
      m.appendChild(row);
      $('overlay').hidden = false;
      const first = row.querySelector('button');
      if (first) first.focus();
    });
  }

  function btn(label, cls) {
    const b = h('button', 'px-btn ' + (cls || ''), label);
    b.type = 'button';
    return b;
  }

  /* 拖拉板：東西可以拖到目標上，也可以先點東西、再點目標。觸控用 pointer events。 */
  function Board(onDrop, onTap) {
    const items = new Set();
    const targets = new Set();
    let sel = null;
    const drags = new Map();
    function ok(item, t) {
      if (!item || t === item || !t.isConnected || t.classList.contains('off')) return false;
      if (t.contains(item)) return false;
      return t._accept ? !!t._accept(item) : true;
    }
    function hit(x, y, item) {
      let best = null;
      let bestArea = Infinity;
      targets.forEach(t => {
        if (!ok(item, t)) return;
        const r = t.getBoundingClientRect();
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) {
          const area = r.width * r.height;
          if (area < bestArea) { best = t; bestArea = area; }
        }
      });
      return best;
    }
    function mark() {
      targets.forEach(t => t.classList.toggle('can', !!sel && ok(sel, t)));
    }
    function select(el) {
      if (sel) sel.classList.remove('sel');
      sel = el && el !== sel ? el : null;
      if (sel) sel.classList.add('sel');
      mark();
    }
    function tapTarget(t) {
      if (sel && ok(sel, t)) {
        const s = sel;
        select(null);
        onDrop(s, t);
        return true;
      }
      return false;
    }
    return {
      item(el) {
        items.add(el);
        el.classList.add('dd-item');
        el.addEventListener('pointerdown', e => {
          if (el.classList.contains('off') || (e.button != null && e.button > 0)) return;
          if (drags.has(e.pointerId)) return;
          e.preventDefault();
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* 略 */ }
          const pid = e.pointerId;
          const sx = e.clientX;
          const sy = e.clientY;
          const d = { pid: pid, moved: false, over: null, lx: sx, ly: sy, done: false };
          drags.set(pid, d);
          const mv = ev => {
            if (ev.pointerId !== pid || d.done) return;
            d.lx = ev.clientX;
            d.ly = ev.clientY;
            const dx = ev.clientX - sx;
            const dy = ev.clientY - sy;
            if (!d.moved && Math.hypot(dx, dy) > 8) { d.moved = true; el.classList.add('dragging'); if (sel === el) select(null); }
            if (!d.moved) return;
            el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
            const t = hit(ev.clientX, ev.clientY, el);
            if (t !== d.over) {
              if (d.over) d.over.classList.remove('over');
              d.over = t;
              if (d.over) d.over.classList.add('over');
            }
          };
          const finish = (ev, cancelled) => {
            if (ev.pointerId !== pid || d.done) return;
            d.done = true;
            drags.delete(pid);
            el.removeEventListener('pointermove', mv);
            el.removeEventListener('pointerup', onUp);
            el.removeEventListener('pointercancel', onCancel);
            el.classList.remove('dragging');
            el.style.transform = '';
            if (d.over) d.over.classList.remove('over');
            if (el.classList.contains('off')) return;
            let x = ev.clientX;
            let y = ev.clientY;
            if (cancelled && d.moved && !hit(x, y, el)) { x = d.lx; y = d.ly; }
            if (d.moved) {
              const t = hit(x, y, el);
              if (t) onDrop(el, t);
            } else if (!cancelled) {
              /* 已經選了別的詞塊，又點到框裡已放好的詞塊：當作點了那個框 */
              if (sel && sel !== el) {
                let host = null;
                targets.forEach(t => { if (!host && t.contains(el) && ok(sel, t)) host = t; });
                if (host && tapTarget(host)) return;
              }
              if (onTap && onTap(el)) return;
              select(el);
            }
          };
          const onUp = ev => finish(ev, false);
          const onCancel = ev => finish(ev, true);
          el.addEventListener('pointermove', mv);
          el.addEventListener('pointerup', onUp);
          el.addEventListener('pointercancel', onCancel);
        });
      },
      target(el, accept, plain) {
        targets.add(el);
        el._accept = accept || null;
        el.classList.add('dd-target');
        el.addEventListener('click', e => {
          if (items.has(el)) return;
          const inner = e.target.closest && e.target.closest('.dd-item');
          if (inner && inner !== el && el.contains(inner)) return;
          if (!tapTarget(el) && plain) plain(el);
        });
      },
      clear() { select(null); },
      refresh: mark
    };
  }

  /* 檢查列 */
  function checkBar(bench, label) {
    const bar = h('div', 'cl-bar');
    const b = btn(label || '✅ 檢查', 'orange cl-check');
    b.disabled = true;
    bar.appendChild(b);
    bench.appendChild(bar);
    return b;
  }

  /* ---------- 通用「把東西放進格子再檢查」小遊戲 ----------
     cfg.zones: [{ el, body, cap }]   放東西的地方
     cfg.tiles: [el]                  可以拖的詞塊（el.dataset 自己帶資料）
     cfg.bank:  放還沒放的詞塊的地方
     cfg.right(tile, zone) → 這個詞塊放在這個地方對不對
     cfg.solved() 全對時呼叫；cfg.failWhy 兩次都沒對時的說明 */
  function placeGame(bench, ctx, cfg) {
    const bank = cfg.bank;
    const zones = cfg.zones;
    const zoneOf = tile => zones.find(z => z.body.contains(tile)) || null;
    const checkBtn = checkBar(bench);
    /* 每個格子只放一個的題目：格子都放滿就能檢查（有的詞塊本來就用不到）；
       分類題：全部詞塊都放進分類框才能檢查 */
    function refreshBtn() {
      const slotsOnly = zones.every(z => z.cap === 1);
      checkBtn.disabled = slotsOnly ? zones.some(z => !z.body.querySelector('.dd-item')) : !!bank.querySelector('.dd-item');
    }
    const board = Board((tile, target) => {
      if (tile.classList.contains('off')) return;
      if (target === bank) {
        bank.appendChild(tile);
      } else {
        const z = zones.find(x => x.el === target);
        if (!z) return;
        const from = zoneOf(tile);
        if (z.cap === 1) {
          const occ = z.body.querySelector('.dd-item');
          if (occ && occ !== tile) {
            if (occ.classList.contains('off')) return;
            (from ? from.body : bank).appendChild(occ);
          }
        }
        z.body.appendChild(tile);
      }
      zones.forEach(z => z.el.classList.toggle('filled', !!z.body.querySelector('.dd-item')));
      refreshBtn();
      board.refresh();
    }, tile => {
      if (zoneOf(tile)) {
        bank.appendChild(tile);
        zones.forEach(z => z.el.classList.toggle('filled', !!z.body.querySelector('.dd-item')));
        refreshBtn();
        return true;
      }
      return false;
    });
    cfg.tiles.forEach(t => board.item(t));
    board.target(bank, tile => !!zoneOf(tile));
    zones.forEach(z => board.target(z.el, tile => {
      if (z.el.classList.contains('off')) return false;
      return !(z.cap === 1 && z.body.querySelector('.off'));
    }));
    checkBtn.addEventListener('click', () => {
      board.clear();
      let allRight = true;
      const wrongTiles = [];
      cfg.tiles.forEach(t => {
        const z = zoneOf(t);
        if (!z) return;
        if (cfg.right(t, z)) { t.classList.add('good', 'off'); z.el.classList.add('good'); if (z.cap === 1) z.el.classList.add('off'); } else { allRight = false; wrongTiles.push(t); }
      });
      if (allRight) {
        checkBtn.disabled = true;
        if (cfg.solved) cfg.solved();
        ctx.finish(true, cfg.okWhy);
        return;
      }
      wrongTiles.forEach(t => { t.classList.add('bad'); });
      checkBtn.disabled = true;
      if (ctx.wrongTry(cfg.failWhy)) return;
      toast('有 ' + wrongTiles.length + ' 個放錯了，已經退回，再想一想！');
      setTimeout(() => {
        wrongTiles.forEach(t => { t.classList.remove('bad'); bank.appendChild(t); });
        zones.forEach(z => z.el.classList.toggle('filled', !!z.body.querySelector('.dd-item')));
        refreshBtn();
        board.refresh();
      }, 650);
    });
    refreshBtn();
  }

  /* 排句子的詞塊不顯示結尾的標點，免得從標點猜出順序 */
  const bare = s => String(s).replace(/[，。、：；？！]+$/, '');
  function tileEl(text, cls) {
    const t = h('div', 'cl-tile ' + (cls || ''), esc(text));
    t.dataset.t = text;
    t.setAttribute('role', 'button');
    return t;
  }

  /* ---------- 題型：句型組裝／詩句排序 ---------- */
  function rSent(bench, ctx, it) {
    const poem = it.tag === 'poem';
    const yi = poem && it.pat.indexOf('語譯') > 0;
    ctx.title(poem ? (yi ? '語譯排序' : '詩句排序') : it.pat === '短語' ? '短語組裝' : '句型組裝');
    ctx.ask(yi ? '這是' + it.pat.replace('語譯', '') + '的語譯。把四句語譯排成和詩句一樣的順序。'
      : poem ? '把四句詩排成正確的順序。'
        : '把詞塊拖進格子，排成一個通順的句子。');
    const n = it.parts.length;
    const line = h('div', 'cl-line');
    const zones = [];
    for (let i = 0; i < n; i++) {
      const slot = h('div', 'cl-slot' + (poem ? ' wide' : ''));
      slot.dataset.i = String(i);
      slot.appendChild(h('span', 'cl-no', String(i + 1)));
      const body = h('div', 'cl-slot-body');
      slot.appendChild(body);
      line.appendChild(slot);
      zones.push({ el: slot, body: body, cap: 1, i: i });
    }
    const bank = h('div', 'cl-bank');
    const tiles = shuffleDiff(it.parts.map((t, i) => ({ t: bare(t), i: i })), x => x.t).map(x => tileEl(x.t, poem ? 'wide' : ''));
    tiles.forEach(t => bank.appendChild(t));
    bench.appendChild(line);
    bench.appendChild(h('p', 'lab-hint-line', '拖到格子裡，也可以先點詞塊、再點格子；點格子裡的詞塊可以拿回來。'));
    bench.appendChild(bank);
    const full = it.parts.join('');
    placeGame(bench, ctx, {
      zones: zones, tiles: tiles, bank: bank,
      right: (t, z) => t.dataset.t === bare(it.parts[z.i]),
      okWhy: (poem ? '' : '<b>' + esc(full) + '</b><br>') + esc(it.why),
      failWhy: '正確的順序是：<br><b>' + it.parts.map(esc).join('<br>') + '</b><br>' + esc(it.why),
      speakText: poem ? '' : full
    });
    ctx.speakText = poem ? '' : full;
  }

  /* ---------- 題型：修辭偵探 ---------- */
  const CATS = ['譬喻', '擬人', '映襯', '設問'];
  function rRhet(bench, ctx, it) {
    ctx.title('修辭偵探');
    ctx.ask('短文裡只有一句用了修辭。先點出那一句，再判斷它是哪一種修辭。');
    const box = h('div', 'cl-passage');
    const sp = btn('🔊 唸給我聽', 'wood cl-speak');
    sp.addEventListener('click', () => speak(it.sents.join('')));
    const list = h('div', 'cl-sents');
    const buttons = it.sents.map((s, i) => {
      const b = h('button', 'cl-sent', esc(s));
      b.type = 'button';
      list.appendChild(b);
      return b;
    });
    box.appendChild(list);
    bench.appendChild(box);
    bench.appendChild(sp);
    const panel = h('div', 'cl-panel');
    bench.appendChild(panel);
    const fail = '用了修辭的是這一句：<br><b>' + esc(it.sents[it.t]) + '</b><br>是<b>' + it.cat + '</b>。' + esc(it.why);
    let stage = 'find';
    buttons.forEach((b, i) => {
      b.addEventListener('click', () => {
        if (stage !== 'find') return;
        if (i !== it.t) {
          b.classList.add('no', 'wiggle');
          setTimeout(() => b.classList.remove('wiggle'), 600);
          if (ctx.wrongTry(fail)) return;
          toast('這一句沒有用修辭，再找找看。');
          return;
        }
        stage = 'class';
        b.classList.add('found');
        buttons.forEach(x => { if (x !== b) x.disabled = true; });
        panel.innerHTML = '';
        panel.appendChild(h('p', 'lab-q', '這一句用了哪一種修辭？'));
        const grid = h('div', 'lab-opts');
        shuffle(CATS).forEach(c => {
          const ob = h('button', 'px-btn stone lab-opt', c);
          ob.type = 'button';
          ob.addEventListener('click', () => {
            if (c === it.cat) {
              grid.querySelectorAll('button').forEach(x => { x.disabled = true; });
              ctx.finish(true, '<b>' + esc(it.sents[it.t]) + '</b><br>是<b>' + it.cat + '</b>。' + esc(it.why));
            } else {
              ob.disabled = true;
              if (ctx.wrongTry(fail)) { grid.querySelectorAll('button').forEach(x => { x.disabled = true; }); return; }
              toast('再想一想，這一句是哪一種修辭？');
            }
          });
          grid.appendChild(ob);
        });
        panel.appendChild(grid);
        panel.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      });
    });
  }

  /* ---------- 題型：錯字大搜查 ---------- */
  function parseWrong(text) {
    const toks = [];
    const re = /\{([^|{}]+)\|([^|{}]+)\|([^|{}]*)\}/g;
    let last = 0;
    let m;
    const push = s => { Array.from(s).forEach(c => toks.push({ c: c })); };
    while ((m = re.exec(text))) {
      push(text.slice(last, m.index));
      toks.push({ c: m[1], err: true, right: m[2], opts: shuffle(Array.from(new Set([m[2], m[1]].concat(Array.from(m[3]))))) });
      last = re.lastIndex;
    }
    push(text.slice(last));
    return toks;
  }
  function rWrong(bench, ctx, it) {
    const toks = parseWrong(it.text);
    const errs = toks.filter(t => t.err);
    ctx.title('錯字大搜查');
    ctx.ask('這段短文有 ' + errs.length + ' 個錯字。點出錯字，再選出正確的字。');
    const box = h('div', 'cl-passage cl-chars');
    const panel = h('div', 'cl-panel');
    let left = errs.length;
    let open = null;
    const fail = '錯字有：<br><b>' + errs.map(e => '「' + esc(e.c) + '」→「' + esc(e.right) + '」').join('　') + '</b><br>' + esc(it.why);
    toks.forEach(t => {
      if (/[，。、：；？！「」『』（）\s]/.test(t.c)) { box.appendChild(h('span', 'cl-punc', esc(t.c))); return; }
      const b = h('button', 'cl-ch', esc(t.c));
      b.type = 'button';
      t.el = b;
      b.addEventListener('click', () => {
        if (t.fixed) return;
        if (open) { open.el.classList.remove('pick'); open = null; panel.innerHTML = ''; }
        if (!t.err) {
          b.classList.add('wiggle');
          setTimeout(() => b.classList.remove('wiggle'), 600);
          if (ctx.wrongTry(fail)) return;
          toast('這個字沒有錯，再找找看。');
          return;
        }
        open = t;
        b.classList.add('pick');
        panel.innerHTML = '';
        panel.appendChild(h('p', 'lab-q', '「' + esc(t.c) + '」應該換成哪一個字？'));
        const grid = h('div', 'lab-opts cl-fix');
        t.opts.forEach(o => {
          const ob = h('button', 'px-btn stone lab-opt cl-fixopt', esc(o));
          ob.type = 'button';
          ob.addEventListener('click', () => {
            if (o === t.right) {
              t.fixed = true;
              b.textContent = t.right;
              b.classList.remove('pick');
              b.classList.add('fixed');
              panel.innerHTML = '';
              open = null;
              left--;
              if (!left) ctx.finish(true, '<b>' + errs.map(e => '「' + esc(e.c) + '」→「' + esc(e.right) + '」').join('　') + '</b><br>' + esc(it.why));
            } else {
              ob.disabled = true;
              if (ctx.wrongTry(fail)) { grid.querySelectorAll('button').forEach(x => { x.disabled = true; }); return; }
              toast('這個字放進去不通順，再想一想。');
            }
          });
          grid.appendChild(ob);
        });
        panel.appendChild(grid);
      });
      box.appendChild(b);
    });
    bench.appendChild(box);
    bench.appendChild(panel);
  }

  /* ---------- 題型：字形組裝 ---------- */
  function rBuild(bench, ctx, it) {
    ctx.title('字形組裝');
    ctx.ask('把偏旁拖到字的旁邊，組成句子需要的字。注意：有的偏旁用不到。');
    const rows = shuffle(it.rows).slice(0, Math.min(4, it.rows.length));
    const rads = shuffle(Array.from(new Set(rows.map(r => r.rad).concat(shuffle(it.decoys).slice(0, 2)))));
    const list = h('div', 'cl-brows');
    const zones = [];
    rows.forEach((r, i) => {
      const row = h('div', 'cl-brow');
      row.appendChild(h('span', 'cl-pre', esc(r.pre)));
      const wrap = h('span', 'cl-comp-wrap');
      wrap.appendChild(h('span', 'cl-zy', esc(r.zy)));
      const comp = h('span', 'cl-comp pos' + r.pos);
      const slot = h('span', 'cl-cslot');
      const body = h('span', 'cl-slot-body');
      slot.appendChild(body);
      const stem = h('span', 'cl-stem', esc(it.stem));
      if (r.pos === 'R') { comp.appendChild(stem); comp.appendChild(slot); } else { comp.appendChild(slot); comp.appendChild(stem); }
      wrap.appendChild(comp);
      row.appendChild(wrap);
      row.appendChild(h('span', 'cl-post', esc(r.post)));
      list.appendChild(row);
      zones.push({ el: slot, body: body, cap: 1, row: r, comp: comp });
    });
    const bank = h('div', 'cl-bank cl-rads');
    const tiles = rads.map(r => tileEl(r, 'rad'));
    tiles.forEach(t => bank.appendChild(t));
    bench.appendChild(list);
    bench.appendChild(h('p', 'lab-hint-line', '拖偏旁到空格，也可以先點偏旁、再點空格。'));
    bench.appendChild(bank);
    placeGame(bench, ctx, {
      zones: zones, tiles: tiles, bank: bank,
      right: (t, z) => t.dataset.t === z.row.rad,
      solved: () => zones.forEach(z => { z.comp.classList.add('made'); z.comp.innerHTML = '<span class="cl-made">' + esc(z.row.ch) + '</span>'; }),
      okWhy: rows.map(r => '<b>' + esc(r.ch) + '</b>：' + esc(r.why)).join('<br>'),
      failWhy: rows.map(r => '<b>' + esc(r.ch) + '</b>（' + esc(r.rad) + '＋' + esc(it.stem) + '）：' + esc(r.why)).join('<br>')
    });
  }

  /* ---------- 題型：分類 ---------- */
  function rSort(bench, ctx, it) {
    ctx.title(it.lesson === 'any' ? '部首分類' : '分類闖關');
    ctx.ask(it.ask);
    let bins = it.bins;
    if (it.pickBins) bins = shuffle(bins).slice(0, it.pickBins);
    const wrap = h('div', 'cl-bins cols' + bins.length);
    const zones = [];
    const tiles = [];
    bins.forEach(b => {
      const box = h('div', 'cl-bin');
      box.appendChild(h('div', 'cl-bin-head', esc(b.label)));
      const body = h('div', 'cl-slot-body cl-bin-body');
      box.appendChild(body);
      wrap.appendChild(box);
      zones.push({ el: box, body: body, cap: Infinity, id: b.id, b: b });
      shuffle(b.tiles).slice(0, it.per).forEach(t => {
        const el = tileEl(t, it.lesson === 'any' ? 'rad' : '');
        el.dataset.b = b.id;
        tiles.push(el);
      });
    });
    const bank = h('div', 'cl-bank');
    shuffle(tiles).forEach(t => bank.appendChild(t));
    bench.appendChild(wrap);
    bench.appendChild(h('p', 'lab-hint-line', '拖進分類框，也可以先點、再點分類框；點框裡的可以拿回來。'));
    bench.appendChild(bank);
    const lines = zones.map(z => '<b>' + esc(z.b.label) + '</b>：' + tiles.filter(t => t.dataset.b === z.id).map(t => esc(t.dataset.t)).join('、')).join('<br>');
    placeGame(bench, ctx, {
      zones: zones, tiles: tiles, bank: bank,
      right: (t, z) => t.dataset.b === z.id,
      okWhy: lines + '<br>' + esc(it.why),
      failWhy: '正確的分類：<br>' + lines + '<br>' + esc(it.why)
    });
  }

  /* ---------- 題型：標點拖拉 ---------- */
  const STAMPS = ['，', '。', '、', '：', '；', '？', '！', '「', '」'];
  function rPunct(bench, ctx, it) {
    ctx.title('標點放放看');
    ctx.ask('把標點符號拖到句子的空格裡。一個空格放一個標點。');
    const para = h('div', 'cl-passage cl-punct');
    const gaps = [];
    it.s.forEach(seg => {
      if (typeof seg === 'string') { para.appendChild(h('span', 'cl-seg', esc(seg))); return; }
      const g = h('span', 'cl-gap');
      g.dataset.ans = seg[0];
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', '標點空格');
      para.appendChild(g);
      gaps.push(g);
    });
    const tray = h('div', 'cl-bank cl-stamps');
    const chk = checkBar(bench);
    bench.insertBefore(para, chk.parentNode);
    const stamps = STAMPS.map(p => { const s = tileEl(p, 'stamp'); tray.appendChild(s); return s; });
    bench.insertBefore(h('p', 'lab-hint-line', '標點用不完也不會少；點空格裡的標點可以拿掉。'), chk.parentNode);
    bench.insertBefore(tray, chk.parentNode);
    function fill(g, p) {
      g.dataset.v = p || '';
      g.textContent = p || '';
      g.classList.toggle('filled', !!p);
      chk.disabled = gaps.some(x => !x.dataset.v);
    }
    const board = Board((stamp, g) => { fill(g, stamp.dataset.t); }, null);
    stamps.forEach(s => board.item(s));
    gaps.forEach(g => board.target(g, () => !g.classList.contains('off'), el => { if (el.dataset.v) fill(el, ''); }));
    const fail = '正確的標點：<br><b>' + it.s.map(seg => typeof seg === 'string' ? esc(seg) : seg[0]).join('') + '</b>';
    chk.addEventListener('click', () => {
      board.clear();
      const wrong = gaps.filter(g => g.dataset.v !== g.dataset.ans);
      gaps.forEach(g => { if (g.dataset.v === g.dataset.ans) g.classList.add('good', 'off'); });
      if (!wrong.length) { chk.disabled = true; ctx.finish(true, '<b>' + it.s.map(seg => typeof seg === 'string' ? esc(seg) : seg[0]).join('') + '</b><br>' + punctWhy(it)); return; }
      wrong.forEach(g => g.classList.add('bad'));
      if (ctx.wrongTry(fail + '<br>' + punctWhy(it))) { chk.disabled = true; return; }
      toast('有 ' + wrong.length + ' 個標點不對，已經拿掉，再想一想！');
      setTimeout(() => wrong.forEach(g => { g.classList.remove('bad'); fill(g, ''); }), 650);
    });
  }
  function punctWhy(it) {
    const hasQ = it.s.some(x => Array.isArray(x) && x[0] === '？');
    const hasDun = it.s.some(x => Array.isArray(x) && x[0] === '、');
    const hasSemi = it.s.some(x => Array.isArray(x) && x[0] === '；');
    const hasQuote = it.s.some(x => Array.isArray(x) && x[0] === '「');
    const bits = ['句子說完用句號，句中停頓用逗號。'];
    if (hasQ) bits.push('問句結尾用問號。');
    if (hasDun) bits.push('並列的詞語中間用頓號。');
    if (hasSemi) bits.push('分號分開兩個意思相近的短句。');
    if (hasQuote) bits.push('說的話放在引號「 」裡，說的前面用冒號。');
    return esc(bits.join(''));
  }

  /* ---------- 題型：配對（成語／語詞／語譯） ---------- */
  function rMatch(bench, ctx, it) {
    ctx.title('語詞配對');
    ctx.ask(it.ask);
    const list = h('div', 'cl-mrows');
    const zones = [];
    const tiles = [];
    it.cards.forEach((c, i) => {
      const row = h('div', 'cl-mrow');
      const slot = h('span', 'cl-mslot');
      const body = h('span', 'cl-slot-body');
      slot.appendChild(body);
      if (c.c.indexOf('{}') >= 0) {
        const parts = c.c.split('{}');
        row.appendChild(h('span', 'cl-mtext', esc(parts[0])));
        row.appendChild(slot);
        row.appendChild(h('span', 'cl-mtext', esc(parts.slice(1).join(''))));
        row.classList.add('inline');
      } else {
        row.appendChild(h('span', 'cl-mtext cl-mcard', esc(c.c)));
        row.appendChild(slot);
      }
      list.appendChild(row);
      zones.push({ el: slot, body: body, cap: 1, a: c.a });
    });
    const words = it.cards.map(c => c.a).concat(it.decoys || []);
    const bank = h('div', 'cl-bank');
    shuffleDiff(words).forEach(w => { const t = tileEl(w, w.length > 6 ? 'wide' : ''); tiles.push(t); bank.appendChild(t); });
    bench.appendChild(list);
    bench.appendChild(h('p', 'lab-hint-line', '拖到空格，也可以先點詞塊、再點空格。' + ((it.decoys || []).length ? '有的詞塊用不到。' : '')));
    bench.appendChild(bank);
    const lines = it.cards.map(c => c.c.indexOf('{}') >= 0 ? esc(c.c.replace('{}', '【' + c.a + '】')) : esc(c.c) + ' ＝ <b>' + esc(c.a) + '</b>').join('<br>');
    placeGame(bench, ctx, {
      zones: zones, tiles: tiles, bank: bank,
      right: (t, z) => t.dataset.t === z.a,
      okWhy: lines + '<br>' + esc(it.why),
      failWhy: '正確的配對：<br>' + lines + '<br>' + esc(it.why)
    });
  }

  const KINDS = { sent: rSent, rhet: rRhet, wrong: rWrong, build: rBuild, sort: rSort, punct: rPunct, match: rMatch };

  /* ---------- 從題庫挑一題 ---------- */
  function makeMatch(src) {
    if (!src.pool) {
      const g = {};
      const cards = [];
      shuffle(src.cards).forEach(c => {
        if (cards.length >= src.n) return;
        if (c.g && g[c.g]) return;
        if (c.g) g[c.g] = 1;
        cards.push(c);
      });
      return { id: src.id, ask: src.ask, cards: cards, decoys: shuffle(src.decoys || []).slice(0, 2), why: src.why };
    }
    const all = shuffle(src.pool);
    const cards = all.slice(0, src.n);
    const decoys = all.slice(src.n, src.n + 2).map(c => c.a);
    return { id: src.id, ask: src.ask, cards: cards, decoys: decoys, why: src.why };
  }
  function pickItem(spec, run) {
    let pool = D[spec.k].filter(x => spec.l === '*' ? x.lesson !== 'any' && x.lesson !== 'mock' || spec.k === 'match' : x.lesson === spec.l);
    if (spec.t) pool = pool.filter(x => x.tag === spec.t);
    if (!pool.length) pool = D[spec.k];
    const fresh = pool.filter(x => run.used.indexOf(spec.k + ':' + x.id) < 0);
    if (fresh.length) pool = fresh;
    if (spec.l === '*') {
      const newLesson = pool.filter(x => run.lessons.indexOf(x.lesson) < 0);
      if (newLesson.length) pool = newLesson;
    }
    const src = pick(pool);
    run.used.push(spec.k + ':' + src.id);
    run.lessons.push(src.lesson);
    return spec.k === 'match' ? makeMatch(src) : src;
  }

  /* ---------- 關卡 ---------- */
  const STATIONS = [
    { id: 'ch7', tag: '第七課', name: '山中詩社', icon: '🏔️', foe: { art: '🌫️', name: '迷霧山妖' },
      list: [{ k: 'sent', l: 'ch7', t: 'poem' }, { k: 'sort', l: 'ch7' }, { k: 'match', l: 'ch7' }, { k: 'wrong', l: 'ch7' }, { k: 'sent', l: 'ch7', t: 'pat' }] },
    { id: 'ch8', tag: '第八課', name: '葫蘆園', icon: '🌱', foe: { art: '🐛', name: '啃葉蟲怪' },
      list: [{ k: 'build', l: 'ch8' }, { k: 'sort', l: 'ch8' }, { k: 'rhet', l: 'ch8' }, { k: 'sent', l: 'ch8' }, { k: 'punct', l: 'ch8' }] },
    { id: 'ch9', tag: '第九課', name: '窗邊蛙鳴', icon: '🐸', foe: { art: '🦟', name: '吵鬧蚊怪' },
      list: [{ k: 'build', l: 'ch9' }, { k: 'sort', l: 'ch9' }, { k: 'punct', l: 'ch9' }, { k: 'wrong', l: 'ch9' }, { k: 'sent', l: 'ch9' }] },
    { id: 'ch10', tag: '第十課', name: '敏銳觀察站', icon: '🔍', foe: { art: '🕶️', name: '粗心怪' },
      list: [{ k: 'match', l: 'ch10' }, { k: 'rhet', l: 'ch10' }, { k: 'wrong', l: 'ch10' }, { k: 'sent', l: 'ch10' }, { k: 'punct', l: 'ch10' }] },
    { id: 'ch11', tag: '第十一課', name: '聽見世界', icon: '👂', foe: { art: '🙉', name: '耳塞怪' },
      list: [{ k: 'rhet', l: 'ch11' }, { k: 'sort', l: 'ch11' }, { k: 'punct', l: 'ch11' }, { k: 'wrong', l: 'ch11' }, { k: 'sent', l: 'ch11' }] },
    { id: 'ch12', tag: '第十二課', name: '克林街', icon: '👗', foe: { art: '🧹', name: '髒亂怪' },
      list: [{ k: 'rhet', l: 'ch12' }, { k: 'match', l: 'ch12' }, { k: 'sort', l: 'ch12' }, { k: 'punct', l: 'ch12' }, { k: 'sent', l: 'ch12' }] },
    { id: 'boss', tag: '魔王', name: '錯字魔王', icon: '📕', foe: { art: '📕', name: '錯字魔王' }, boss: true,
      list: [{ k: 'wrong', l: '*' }, { k: 'wrong', l: '*' }, { k: 'build', l: '*' }, { k: 'sort', l: 'any' }, { k: 'match', l: 'mock' }, { k: 'rhet', l: '*' }, { k: 'punct', l: '*' }, { k: 'sent', l: '*' }] }
  ];
  const byId = id => STATIONS.find(s => s.id === id);

  function unlocked(prog, i) {
    return i === 0 || !!prog.cleared[STATIONS[i - 1].id];
  }
  function renderMap() {
    const prog = loadProg();
    const map = $('map');
    map.innerHTML = '';
    const path = h('div', 'lab-path');
    STATIONS.forEach((s, i) => {
      const open = unlocked(prog, i);
      const done = !!prog.cleared[s.id];
      const here = open && !done;
      const node = h('button', 'lab-node px' + (s.boss ? ' boss' : '') + (open ? '' : ' locked') + (done ? ' done' : '') + (here ? ' here' : ''));
      node.type = 'button';
      node.dataset.station = s.id;
      node.innerHTML = '<span class="lab-node-icon">' + (open ? s.icon : '🔒') + '</span>' +
        '<span class="lab-node-tag">' + s.tag + '</span><span class="lab-node-name">' + s.name + '</span>' +
        '<span class="lab-node-state">' + (done ? '✅ 已通關' : open ? (s.boss ? '挑戰魔王！' : '出發！') : '先過前一站') + '</span>' +
        (here ? '<span class="lab-me-pin" aria-hidden="true">🧑‍🎓</span>' : '');
      node.addEventListener('click', () => {
        if (!open) { toast('先打倒前一站的怪物，這裡才會打開。'); return; }
        startStage(s);
      });
      path.appendChild(node);
      if (i < STATIONS.length - 1) path.appendChild(h('div', 'lab-road' + (prog.cleared[s.id] ? ' walked' : ''), '<i></i><i></i><i></i>'));
    });
    map.appendChild(path);
    const n = prog.returning.length;
    const rn = $('returningNote');
    rn.hidden = !n;
    rn.innerHTML = n ? '👾 有 ' + n + ' 隻回來的怪物躲在魔王關，等你再打一次！' : '';
  }

  let run = null;

  function showScreen(id) {
    ['mapScreen', 'stageScreen'].forEach(x => $(x).classList.toggle('active', x === id));
    $('backBtn').textContent = id === 'mapScreen' ? '⬅ 回互動專區' : '⬅ 回地圖';
    $('topTitle').textContent = id === 'mapScreen' ? '📖 國語冒險島' : '📖 ' + run.st.tag + ' ' + run.st.name;
    root.scrollTo(0, 0);
  }

  function startStage(st) {
    const prog = loadProg();
    run = { st: st, queue: [], hearts: 3, energy: 0, max: 0, used: [], lessons: [], busy: false };
    st.list.forEach(spec => run.queue.push({ spec: spec, item: pickItem(spec, run), w: 1, back: false }));
    if (st.boss) {
      prog.returning.slice(0, 3).forEach(r => {
        let spec = null;
        try { spec = JSON.parse(r); } catch (e) { spec = null; }
        if (spec && D[spec.k]) run.queue.splice(1 + Math.floor(Math.random() * run.queue.length), 0, { spec: spec, item: pickItem(spec, run), w: 1, back: true, key: r });
      });
    }
    run.max = hp();
    $('foeArt').textContent = st.foe.art;
    $('foeName').textContent = st.foe.name;
    $('foe').classList.toggle('boss', !!st.boss);
    showScreen('stageScreen');
    hud();
    next();
  }
  function hp() { return run.queue.reduce((a, q) => a + q.w, 0); }

  function hud(kind) {
    const cur = hp();
    run.max = Math.max(run.max, cur);
    $('hpFill').style.width = (run.max ? cur / run.max * 100 : 0) + '%';
    $('hpText').textContent = cur + ' / ' + run.max;
    $('hpBar').setAttribute('aria-valuenow', String(cur));
    $('hearts').innerHTML = [0, 1, 2].map(i => '<span class="' + (i < run.hearts ? 'on' : 'off') + '">' + (i < run.hearts ? '❤️' : '🤍') + '</span>').join('');
    $('energy').innerHTML = '<span class="lab-energy-label">⚡ 連擊</span>' + [0, 1, 2].map(i => '<i class="' + (i < run.energy ? 'on' : '') + '"></i>').join('');
    if (kind) {
      const foe = $('foe');
      foe.classList.remove('hit', 'heal', 'laugh');
      void foe.offsetWidth;
      foe.classList.add(kind);
      const pop = $('foePop');
      pop.textContent = kind === 'hit' ? '-' + run.lastDmg : kind === 'heal' ? (run.lastHeal ? '+' + run.lastHeal + ' 回血' : '哈哈！') : '哈哈！';
      pop.className = 'lab-pop show ' + kind;
      setTimeout(() => { pop.className = 'lab-pop'; }, 1100);
    }
  }

  function next() {
    if (!run) return;
    if (!run.queue.length) { win(); return; }
    const q = run.queue[0];
    $('taskBadge').hidden = !q.back;
    const bench = $('bench');
    bench.innerHTML = '';
    bench.className = 'lab-bench cl-bench k-' + q.spec.k;
    let finished = false;
    const ctx = {
      mistakes: 0,
      speakText: '',
      title(t) { $('taskTitle').textContent = t; },
      ask(t) { $('taskAsk').textContent = t; },
      /* 錯一次還有機會，第二次錯就算這隻怪物沒打倒 */
      wrongTry(failWhy) {
        if (finished) return true;
        ctx.mistakes++;
        if (ctx.mistakes >= 2) { finished = true; bench.classList.add('done'); settle(q, false, failWhy); return true; }
        return false;
      },
      finish(ok, why) {
        if (finished) return;
        finished = true;
        bench.classList.add('done');
        settle(q, ok, why, ctx);
      }
    };
    KINDS[q.spec.k](bench, ctx, q.item);
  }

  async function settle(q, ok, why, ctx) {
    const prog = loadProg();
    let burst = false;
    run.queue.shift();
    const clean = ok && ctx && ctx.mistakes === 0;
    if (ok) {
      run.lastDmg = q.w;
      if (clean) {
        run.energy++;
        if (run.energy >= 3) {
          run.energy = 0;
          burst = true;
          if (run.hearts < 3) run.hearts++;
        }
      } else {
        run.energy = 0;
      }
      hud('hit');
      if (q.back && run.st.boss && q.key) {
        prog.returning = prog.returning.filter(r => r !== q.key);
        saveProg(prog);
      }
      await wait(500);
      const btns = [{ label: '繼續 ▶', value: 1 }];
      if (ctx && ctx.speakText) btns.unshift({ label: '🔊 聽一聽', cls: 'wood', keep: true, fn: () => speak(ctx.speakText) });
      await modal('<h3>' + (clean ? '✅ 答對了！' : '👍 修正成功！') + '</h3><p>' + why + '</p>' +
        (burst ? '<p class="lab-burst">⚡ 連擊能量滿了！' + (run.hearts >= 3 ? '愛心是滿的，太厲害了！' : '補回一顆愛心 ❤️') + '</p>' : '') +
        '<p class="lab-m-small">' + run.st.foe.name + '受到 ' + q.w + ' 點傷害！</p>', btns);
      next();
      return;
    }
    run.hearts--;
    run.energy = 0;
    const before = q.w;
    q.w = Math.min(3, q.w + 1);
    run.lastHeal = q.w - before;
    q.back = true;
    q.item = pickItem(q.spec, run);
    q.key = JSON.stringify(q.spec);
    run.queue.push(q);
    if (!run.st.boss && prog.returning.indexOf(q.key) < 0) {
      prog.returning.push(q.key);
      saveProg(prog);
    }
    hud('heal');
    await wait(500);
    if (run.hearts <= 0) { rest(why); return; }
    await modal('<h3>差一點！看看答案</h3><p>' + why + '</p><p class="lab-m-small">' + run.st.foe.name + '回血了，等一下會再出一題類似的。</p>',
      [{ label: '繼續 ▶', value: 1 }]);
    next();
  }

  async function rest(why) {
    const v = await modal('<h3>💤 愛心用完了，休息一下</h3><p>' + why + '</p><p class="lab-m-small">沒關係，再看一遍課文，再來挑戰。</p>',
      [{ label: '🔁 重新挑戰這一站', value: 'again', cls: 'orange' }, { label: '⬅ 回地圖', value: 'map', cls: 'wood' }]);
    if (v === 'again') startStage(run.st);
    else toMap();
  }

  async function win() {
    const prog = loadProg();
    prog.cleared[run.st.id] = 1;
    if (run.st.boss) prog.returning = [];
    saveProg(prog);
    $('foe').classList.add('down');
    burstConfetti();
    await wait(600);
    const idx = STATIONS.indexOf(run.st);
    const nextSt = STATIONS[idx + 1];
    await modal(run.st.boss
      ? '<h3>🏆 打倒錯字魔王了！</h3><p>第七到第十二課的字、詞、句子和標點，你都闖過關了，期末考加油！</p>'
      : '<h3>🎉 打倒' + run.st.foe.name + '了！</h3><p>' + (nextSt ? '下一站「' + nextSt.name + '」打開了。' : '') + '</p>',
    [{ label: '回地圖', value: 1, cls: 'orange' }]);
    $('foe').classList.remove('down');
    toMap();
  }

  function burstConfetti() {
    const box = h('div', 'lab-confetti');
    for (let i = 0; i < 30; i++) {
      const c = h('i');
      c.style.left = Math.random() * 100 + '%';
      c.style.animationDelay = Math.random() * .4 + 's';
      c.style.background = pick(['#ffcf3f', '#ff6fa8', '#1fae9a', '#3b6fd8', '#8a4fc0']);
      box.appendChild(c);
    }
    doc.body.appendChild(box);
    setTimeout(() => box.remove(), 2200);
  }

  function toMap() {
    run = null;
    $('overlay').hidden = true;
    showScreenMap();
  }
  function showScreenMap() {
    ['mapScreen', 'stageScreen'].forEach(x => $(x).classList.toggle('active', x === 'mapScreen'));
    $('backBtn').textContent = '⬅ 回互動專區';
    $('topTitle').textContent = '📖 國語冒險島';
    renderMap();
    root.scrollTo(0, 0);
  }

  /* 返回鍵：地圖 → 互動專區；關卡 → 地圖（只往上一層） */
  $('backBtn').addEventListener('click', async () => {
    if (!run) { root.location.href = '../../interactive/'; return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>',
      [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續闖關', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  doc.addEventListener('el-auth', () => { if (!run) renderMap(); });
  renderMap();

  root.CnLab = { STATIONS: STATIONS, KINDS: KINDS, start: id => startStage(byId(id)), map: toMap, data: D };
})(window);
