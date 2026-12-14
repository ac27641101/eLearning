/* 社會互動專區：福爾摩沙探險隊。第三單元（臺灣的物產資源）＋第四單元（看見福爾摩沙）的期末複習闖關。
   內容只取自 data.js（對照 ../social-ch3/data.js、../social-g5/data.js 已有的事實）。這一頁不讀也不寫星星分數，
   自己的進度只放在 localStorage 的 social-lab: 開頭。 */
(function (root) {
  'use strict';

  const D = root.SOCIAL_LAB;
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const KEY = 'social-lab:';
  const G = D.GEO;

  function h(tag, cls, html) {
    const el = doc.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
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

  /* ---------- 儲存（只用 social-lab:） ---------- */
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
    p.cards = p.cards || {};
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
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2600);
  }

  function modal(html, buttons) {
    return new Promise(resolve => {
      const m = $('modal');
      m.innerHTML = html;
      const row = h('div', 'sl-m-btns');
      buttons.forEach(b => {
        const btn = h('button', 'px-btn ' + (b.cls || ''), b.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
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

  /* 唸出來（瀏覽器內建的語音朗讀；沒有就不顯示按鈕） */
  function canSpeak() {
    return !!(root.speechSynthesis && root.SpeechSynthesisUtterance);
  }
  function speak(text) {
    if (!canSpeak()) return;
    try {
      root.speechSynthesis.cancel();
      const u = new root.SpeechSynthesisUtterance(text);
      u.lang = 'zh-TW';
      u.rate = 0.95;
      root.speechSynthesis.speak(u);
    } catch (e) { /* 略 */ }
  }
  function stopSpeak() {
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* 略 */ }
  }

  /* 拖拉板：每個物品可以拖到目標上；也可以先點物品、再點目標。觸控用 pointer events。 */
  function Board(onDrop) {
    const items = new Set();
    const targets = new Set();
    let sel = null;
    /* 每一根手指各自記一個拖曳，兩根手指同時拖兩個東西也不會互相干擾 */
    const drags = new Map();
    function ok(item, t) {
      if (!item || t === item || !t.isConnected || t.classList.contains('off')) return false;
      if (t.contains(item) && t._noSelf !== false) return false;
      return t._accept ? !!t._accept(item) : true;
    }
    function hit(x, y, item) {
      let best = null;
      let bestArea = Infinity;
      let bestDist = Infinity;
      targets.forEach(t => {
        if (!ok(item, t)) return;
        const r = t.getBoundingClientRect();
        if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) {
          const area = r.width * r.height;
          const dist = Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2);
          if (area < bestArea - 1 || (Math.abs(area - bestArea) <= 1 && dist < bestDist)) { best = t; bestArea = area; bestDist = dist; }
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
          const d = { pid: pid, el: el, moved: false, over: null, lx: sx, ly: sy, done: false };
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
            /* iPad 拖曳結束時偶爾送 pointercancel 而不是 pointerup：放開的位置如果就在可以放的地方，一樣算放下去。 */
            let x = ev.clientX;
            let y = ev.clientY;
            if (cancelled && d.moved && !hit(x, y, el)) { x = d.lx; y = d.ly; }
            if (d.moved) {
              const t = hit(x, y, el);
              if (t) onDrop(el, t);
            } else if (!cancelled) {
              if (targets.has(el) && tapTarget(el)) return;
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
      target(el, accept) {
        targets.add(el);
        el._accept = accept || null;
        el.classList.add('dd-target');
        el.addEventListener('click', e => {
          if (items.has(el)) return;
          const inner = e.target.closest && e.target.closest('.dd-item');
          if (inner && inner !== el && el.contains(inner) && !inner.classList.contains('off')) return;
          tapTarget(el);
        });
      },
      clear() { select(null); },
      refresh: mark
    };
  }

  function btn(label, cls) {
    const b = h('button', 'px-btn ' + (cls || ''), label);
    b.type = 'button';
    return b;
  }
  function chip(text, tag) {
    const c = h('div', 'sl-chip', '<b>' + esc(text) + '</b>' + (tag ? '<small>' + esc(tag) + '</small>' : ''));
    return c;
  }
  function pickN(list, n) { return shuffle(list).slice(0, n); }
  /* 抽 n 個，而且每個答案縣市都不重複 */
  function pickDistinct(list, n) {
    const seen = new Set();
    const out = [];
    shuffle(list).forEach(p => {
      if (out.length < n && !seen.has(p.at)) { seen.add(p.at); out.push(p); }
    });
    return out;
  }

  /* 錯幾次以內還算過關；錯太多就是「差一點」，這個挑戰之後會回來 */
  function Tracker(max) {
    return {
      n: 0,
      max: max,
      bad(msg) { this.n++; toast(msg, 2800); },
      get ok() { return this.n <= this.max; }
    };
  }
  function recapHtml(lines) {
    return '<ul class="sl-recap">' + lines.map(l => '<li>' + l + '</li>').join('') + '</ul>';
  }

  /* ---------- 地圖（SVG 外框 + 用經緯度換算的標記） ---------- */
  const KX = 200 * Math.cos(23.6 * Math.PI / 180);
  const MAP_W = (G.lon1 - G.lon0) * KX;
  const MAP_H = (G.lat1 - G.lat0) * 200;
  const sx = lon => (lon - G.lon0) * KX;
  const sy = lat => (G.lat1 - lat) * 200;
  const pct = (lon, lat) => ({ left: ((lon - G.lon0) / (G.lon1 - G.lon0) * 100).toFixed(2) + '%', top: ((G.lat1 - lat) / (G.lat1 - G.lat0) * 100).toFixed(2) + '%' });
  function ring(pts) { return pts.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('') + 'Z'; }
  function mapSvg() {
    const ridge = [[121.55, 24.55], [121.32, 24.10], [121.12, 23.70], [121.02, 23.30], [120.97, 22.95], [120.88, 22.60], [120.84, 22.30]];
    const rd = ridge.map((p, i) => (i ? 'L' : 'M') + sx(p[0]).toFixed(1) + ' ' + sy(p[1]).toFixed(1)).join('');
    return '<svg class="sl-svg" viewBox="0 0 ' + MAP_W.toFixed(1) + ' ' + MAP_H + '" preserveAspectRatio="none" aria-hidden="true" focusable="false">' +
      '<rect width="100%" height="100%" fill="#cfeeff"/>' +
      '<path d="' + ring(D.OUTLINE) + '" fill="#bfe39a" stroke="#4f7f2c" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="' + rd + '" fill="none" stroke="#8d7a4a" stroke-opacity=".35" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>' +
      D.PENGHU.map(r => '<path d="' + ring(r) + '" fill="#bfe39a" stroke="#4f7f2c" stroke-width="2.5" stroke-linejoin="round"/>').join('') +
      '<text x="' + sx(119.78).toFixed(0) + '" y="' + sy(24.35).toFixed(0) + '" class="sl-sea" text-anchor="middle">臺灣</text>' +
      '<text x="' + sx(119.78).toFixed(0) + '" y="' + (sy(24.35) + 20).toFixed(0) + '" class="sl-sea" text-anchor="middle">海峽</text>' +
      '<text x="' + sx(121.86).toFixed(0) + '" y="' + sy(23.55).toFixed(0) + '" class="sl-sea" text-anchor="middle">太平洋</text>' +
      '</svg>';
  }
  function mapBox() {
    const box = h('div', 'sl-mapbox', mapSvg());
    box.appendChild(h('div', 'sl-compass', '北<br>↑'));
    return box;
  }
  const byCounty = {};
  D.COUNTIES.forEach(c => { byCounty[c.id] = c; });
  function cdist(a, b) {
    return Math.hypot((a.lon - b.lon) * 0.916, a.lat - b.lat);
  }
  function choosePins(need, total) {
    const ids = Array.from(need);
    shuffle(D.COUNTIES.map(c => c.id)).forEach(id => {
      if (ids.length >= total || ids.indexOf(id) >= 0) return;
      if (ids.every(o => cdist(byCounty[id], byCounty[o]) >= 0.3)) ids.push(id);
    });
    return ids;
  }

  /* ======================================================
     五種挑戰：map、sort、order、cause、card。
     每個挑戰 render(bench, ctx)；ctx.finish(對不對, 解說)。
     ====================================================== */
  const CH = {};

  /* --- 地圖：把地點拖到所在的縣市 --- */
  function mapTask(cfg) {
    return {
      title: cfg.title || '地圖任務',
      ask: '把地點拖到它所在的縣市上（也可以先點地點、再點地圖上的縣市）。',
      render(bench, ctx) {
        const places = pickDistinct(D.PLACES[cfg.pool], cfg.n);
        const need = new Set(places.map(p => p.at));
        const pinIds = choosePins(need, Math.max(8, places.length + 3));
        const tr = Tracker(1);
        const wrong = new Map();
        const lab = h('div', 'sl-maplab');
        const bank = h('div', 'sl-bank');
        const box = mapBox();
        const left = h('div', 'sl-leftcol');
        left.appendChild(h('p', 'sl-hint-line', '地圖上只標縣市名稱，沒有標地點。'));
        left.appendChild(bank);
        lab.appendChild(left);
        lab.appendChild(box);
        bench.appendChild(lab);
        let left_n = places.length;
        const board = Board((item, pin) => {
          const p = item._place;
          if (pin._cid === p.at) {
            item.classList.add('off', 'placed');
            item.hidden = true;
            pin.classList.add('ok');
            pin.classList.remove('can');
            pin.appendChild(h('span', 'sl-placed', esc(p.t)));
            board.clear();
            left_n--;
            if (!left_n) {
              ctx.finish(tr.ok, '<p>' + (tr.ok ? '全部放對了！' : '最後都放對了，不過錯了幾次，等一下再挑戰一次。') + '</p>' + recapHtml(places.map(x => '<b>' + esc(x.t) + '</b>：' + esc(x.why))));
            }
            return;
          }
          const k = (wrong.get(p.t) || 0) + 1;
          wrong.set(p.t, k);
          item.classList.add('wiggle');
          setTimeout(() => item.classList.remove('wiggle'), 600);
          tr.bad(k >= 2 ? '還不對。提示：' + esc(p.why) : '這個縣市不對，再想想「' + esc(p.t) + '」在哪裡。');
        });
        places.forEach(p => {
          const c = chip(p.t, p.tag);
          c._place = p;
          board.item(c);
          bank.appendChild(c);
        });
        pinIds.forEach(id => {
          const c = byCounty[id];
          const pos = pct(c.lon, c.lat);
          const pin = h('button', 'sl-pin', '<span class="sl-dot"></span><span class="sl-pin-name">' + esc(c.name) + '</span>');
          pin.type = 'button';
          pin.dataset.county = id;
          pin.setAttribute('aria-label', c.name);
          pin.style.left = pos.left;
          pin.style.top = pos.top;
          pin._cid = id;
          board.target(pin);
          box.appendChild(pin);
        });
      }
    };
  }

  /* --- 分類：把卡片放進類別箱 --- */
  function sortTask(key) {
    return {
      title: '分類任務',
      ask: '把卡片拖進正確的類別（也可以先點卡片、再點類別）。',
      render(bench, ctx) {
        const v = pick(D.SORTS[key]);
        const per = Math.max(2, Math.floor(6 / v.bins.length));
        let cards = [];
        v.bins.forEach(b => { cards = cards.concat(pickN(v.items.filter(i => i.bin === b.id), per)); });
        const tr = Tracker(2);
        const head = h('p', 'sl-sort-title', '🗂️ ' + esc(v.title) + '：' + esc(v.ask));
        const bins = h('div', 'sl-bins n' + v.bins.length);
        const bank = h('div', 'sl-bank wide');
        bench.appendChild(head);
        bench.appendChild(bins);
        bench.appendChild(bank);
        let leftN = cards.length;
        const board = Board((item, bin) => {
          if (item._it.bin === bin._bid) {
            item.classList.add('off', 'placed');
            bin._drop.appendChild(item);
            board.clear();
            leftN--;
            if (!leftN) ctx.finish(tr.ok, '<p>' + (tr.ok ? '全部分對了！' : '最後都分對了，不過錯了幾次，等一下再挑戰一次。') + '</p><p>' + esc(v.rec) + '</p>');
            return;
          }
          item.classList.add('wiggle');
          setTimeout(() => item.classList.remove('wiggle'), 600);
          tr.bad('不是這一類喔，再看看卡片上寫了什麼。');
        });
        v.bins.forEach(b => {
          const el = h('div', 'sl-bin px', '<h3><span aria-hidden="true">' + b.icon + '</span> ' + esc(b.name) + '</h3>');
          const drop = h('div', 'sl-bin-drop');
          el.appendChild(drop);
          el._bid = b.id;
          el.dataset.bin = b.id;
          el._drop = drop;
          board.target(el);
          bins.appendChild(el);
        });
        shuffle(cards).forEach(it => {
          const c = chip(it.t);
          c._it = it;
          board.item(c);
          bank.appendChild(c);
        });
      }
    };
  }

  /* --- 時間軸：把事件拖進 1、2、3… 的格子 --- */
  function orderTask(key) {
    return {
      title: '時間軸任務',
      ask: '把事情從早排到晚：拖到格子裡（也可以先點事件、再點格子），排好按「確認順序」。',
      render(bench, ctx) {
        const v = pick(D.ORDERS[key]);
        const evs = v.events.slice().sort((a, b) => a.y - b.y);
        const tr = Tracker(1);
        bench.appendChild(h('p', 'sl-sort-title', '⏳ ' + esc(v.title) + '：' + esc(v.ask)));
        const wrap = h('div', 'sl-order');
        const line = h('ol', 'sl-slots');
        const bank = h('div', 'sl-bank wide');
        const go = btn('確認順序', 'orange sl-go');
        go.disabled = true;
        wrap.appendChild(line);
        wrap.appendChild(bank);
        wrap.appendChild(go);
        bench.appendChild(wrap);
        const slots = [];
        const occupant = s => s._body.querySelector('.sl-chip');
        const filled = () => slots.every(s => occupant(s));
        const sync = () => { go.disabled = !filled(); };
        const board = Board((item, t) => {
          if (t === bank) {
            bank.appendChild(item);
          } else {
            const old = occupant(t);
            if (old && old !== item) { bank.appendChild(old); old.classList.remove('bad'); }
            t._body.appendChild(item);
          }
          item.classList.remove('bad');
          board.clear();
          sync();
        });
        evs.forEach((e, i) => {
          const li = h('li', 'sl-slot', '<span class="sl-no">' + (i + 1) + '</span><div class="sl-slot-body"></div><span class="sl-when" hidden>' + esc(e.lab) + '</span>');
          li._body = li.querySelector('.sl-slot-body');
          li._when = li.querySelector('.sl-when');
          li._i = i;
          board.target(li);
          slots.push(li);
          line.appendChild(li);
        });
        board.target(bank);
        shuffle(evs).forEach(e => {
          const c = chip(e.t);
          c._ev = e;
          board.item(c);
          bank.appendChild(c);
        });
        go.addEventListener('click', () => {
          if (!filled()) return;
          let bad = 0;
          slots.forEach(s => {
            const c = occupant(s);
            if (c._ev === evs[s._i]) { c.classList.add('off', 'good'); c.classList.remove('bad'); s.classList.add('off', 'locked'); }
            else { bad++; c.classList.add('bad'); }
          });
          if (!bad) {
            go.disabled = true;
            slots.forEach(s => { s._when.hidden = false; });
            ctx.finish(tr.ok, '<p>' + (tr.ok ? '順序完全正確！' : '最後排對了，不過錯了一次，等一下再挑戰一次。') + '</p>' + recapHtml(evs.map(e => '<b>' + esc(e.lab) + '</b>：' + esc(e.t))));
            return;
          }
          tr.bad('有 ' + bad + ' 個放錯位置（紅色的），把它們換一換再確認。');
          go.disabled = true;
          setTimeout(() => {
            slots.forEach(s => {
              const c = occupant(s);
              if (c && c.classList.contains('bad')) { c.classList.remove('bad'); bank.appendChild(c); }
            });
            sync();
          }, 900);
        });
      }
    };
  }

  /* --- 因果：把結果配到原因 --- */
  function causeTask(key, n) {
    return {
      title: '因果配對',
      ask: '每個原因會造成什麼結果？把結果拖到原因上（也可以先點結果、再點原因）。',
      render(bench, ctx) {
        const pairs = pickN(D.CAUSES[key], n || 4);
        const tr = Tracker(1);
        const rows = h('div', 'sl-causes');
        const bank = h('div', 'sl-bank wide');
        bench.appendChild(rows);
        bench.appendChild(h('p', 'sl-hint-line', '結果在下面：'));
        bench.appendChild(bank);
        let leftN = pairs.length;
        const board = Board((item, row) => {
          if (item._pair === row._pair) {
            item.classList.add('off', 'placed');
            row._slot.textContent = '';
            row._slot.appendChild(item);
            row.classList.add('off', 'done');
            board.clear();
            leftN--;
            if (!leftN) ctx.finish(tr.ok, '<p>' + (tr.ok ? '全部配對正確！' : '最後都配對好了，不過錯了幾次，等一下再挑戰一次。') + '</p>' + recapHtml(pairs.map(p => esc(p.c) + ' ➜ ' + esc(p.e))));
            return;
          }
          item.classList.add('wiggle');
          setTimeout(() => item.classList.remove('wiggle'), 600);
          tr.bad('這個結果和那個原因對不上，再想想前因後果。');
        });
        pairs.forEach(p => {
          const row = h('div', 'sl-cause px', '<div class="sl-cause-c"><small>原因</small>' + esc(p.c) + '</div><div class="sl-arrow" aria-hidden="true">➜</div><div class="sl-cause-e"><small>結果</small></div>');
          row._pair = p;
          row._slot = row.querySelector('.sl-cause-e');
          row._slot.dataset.empty = '放這裡';
          board.target(row);
          rows.appendChild(row);
        });
        shuffle(pairs).forEach(p => {
          const c = chip(p.e);
          c._pair = p;
          board.item(c);
          bank.appendChild(c);
        });
      }
    };
  }

  /* --- 史事卡：用線索解鎖 --- */
  function cardTask(key, n) {
    return {
      title: '史事卡解鎖',
      ask: '每張史事卡都鎖住了。把線索拖到它說的那張卡上，湊齊 2 條線索就能解鎖（也可以先點線索、再點卡片）。',
      render(bench, ctx) {
        const cards = pickN(D.CARDS[key], n || 3);
        const tr = Tracker(2);
        const grid = h('div', 'sl-cards n' + cards.length);
        const bank = h('div', 'sl-bank wide');
        bench.appendChild(grid);
        bench.appendChild(h('p', 'sl-hint-line', '線索在下面：'));
        bench.appendChild(bank);
        let leftN = cards.length;
        const opened = [];
        const board = Board((item, card) => {
          if (item._card === card._card) {
            item.classList.add('off', 'placed');
            card._clues.appendChild(item);
            card._got++;
            card._cnt.textContent = card._got + ' / ' + card._card.clues.length + ' 條線索';
            board.clear();
            if (card._got >= card._card.clues.length) {
              card.classList.add('open', 'off');
              card._lock.textContent = card._card.icon;
              card._story.hidden = false;
              const prog = loadProg();
              prog.cards[card._card.id] = 1;
              saveProg(prog);
              opened.push(card._card);
              leftN--;
              toast('🔓 解鎖史事卡：' + esc(card._card.name), 2200);
              if (!leftN) ctx.finish(tr.ok, '<p>' + (tr.ok ? '全部解鎖，沒有放錯！' : '全部解鎖了，不過放錯了幾次，等一下再挑戰一次。') + '</p><p>🃏 已收進「史事卡冊」：</p>' + recapHtml(opened.map(c => '<b>' + esc(c.name) + '</b>：' + esc(c.story))));
            }
            return;
          }
          item.classList.add('wiggle');
          setTimeout(() => item.classList.remove('wiggle'), 600);
          tr.bad('這條線索不屬於「' + esc(card._card.name) + '」，再讀一讀線索。');
        });
        cards.forEach(c => {
          const el = h('div', 'sl-card px', '<div class="sl-card-top"><span class="sl-lock" aria-hidden="true">🔒</span><b class="sl-card-name">' + esc(c.name) + '</b></div><div class="sl-card-cnt">0 / ' + c.clues.length + ' 條線索</div><div class="sl-card-clues"></div><p class="sl-card-story" hidden>' + esc(c.story) + '</p>');
          el._card = c;
          el._got = 0;
          el._lock = el.querySelector('.sl-lock');
          el._cnt = el.querySelector('.sl-card-cnt');
          el._clues = el.querySelector('.sl-card-clues');
          el._story = el.querySelector('.sl-card-story');
          board.target(el);
          grid.appendChild(el);
        });
        let clues = [];
        cards.forEach(c => c.clues.forEach(t => clues.push({ t: t, card: c })));
        shuffle(clues).forEach(cl => {
          const el = chip(cl.t);
          el._card = cl.card;
          board.item(el);
          bank.appendChild(el);
        });
      }
    };
  }

  /* ---------- 挑戰一覽 ---------- */
  CH['s1-map'] = mapTask({ pool: 'land', n: 4, title: '地圖任務：豐饒的土地在哪裡' });
  CH['s1-order'] = orderTask('s1');
  CH['s1-sort'] = sortTask('s1');
  CH['s1-cause'] = causeTask('s1');
  CH['s2-map'] = mapTask({ pool: 'mountain', n: 5, title: '地圖任務：山中的故事在哪裡' });
  CH['s2-order'] = orderTask('s2');
  CH['s2-sort'] = sortTask('s2');
  CH['s2-cause'] = causeTask('s2');
  CH['s2-card'] = cardTask('s2', 3);
  CH['s3-order'] = orderTask('s3');
  CH['s3-sort'] = sortTask('s3');
  CH['s3-cause'] = causeTask('s3');
  CH['s3-card'] = cardTask('s3', 3);
  CH['s4-map'] = mapTask({ pool: 'voyage', n: 5, title: '地圖任務：大航海時期的據點' });
  CH['s4-order'] = orderTask('s4');
  CH['s4-sort'] = sortTask('s4');
  CH['s4-cause'] = causeTask('s4');
  CH['s4-card'] = cardTask('s4', 3);
  CH['s5-order'] = orderTask('s5');
  CH['s5-sort'] = sortTask('s5');
  CH['s5-cause'] = causeTask('s5');
  CH['s5-card'] = cardTask('s5', 3);
  CH['s6-map'] = mapTask({ pool: 'heritage', n: 4, title: '地圖任務：遺跡在哪裡' });
  CH['s6-sort'] = sortTask('s6');
  CH['s6-cause'] = causeTask('s6');
  CH['s6-card'] = cardTask('s6', 3);
  CH['s1-card'] = cardTask('s1', 3);
  CH['s6-order'] = orderTask('s6');
  CH['b-map'] = mapTask({ pool: 'all', n: 5, title: '魔王的地圖：每個地點都放回去' });
  CH['b-order'] = orderTask('boss');
  CH['b-cause'] = causeTask('boss', 5);
  CH['b-sort'] = sortTask('boss');
  CH['b-card'] = cardTask('boss', 4);
  /* ---------- 關卡 ---------- */
  const STATIONS = [
    { id: 's1', tag: '第三單元・第1課', name: '豐饒的土地', icon: '🌾', foe: { art: '🐀', name: '偷糖鼠' },
      list: ['s1-map', 's1-order', 's1-sort', 's1-cause'], extra: ['s1-card'], win: '糖、稻米、畜牧和漁業的故事都記住了！' },
    { id: 's2', tag: '第三單元・第2課', name: '山中的故事', icon: '⛰️', foe: { art: '🗿', name: '山石怪' },
      list: ['s2-map', 's2-order', 's2-cause', 's2-card'], extra: ['s2-sort'], win: '林場、礦產、鐵道和山城都難不倒你！' },
    { id: 's3', tag: '第四單元・第1課', name: '潟湖上的海上貿易', icon: '⚓', foe: { art: '🦀', name: '沙洲蟹' },
      list: ['s3-order', 's3-sort', 's3-cause', 's3-card'], extra: [], win: '台江內海的滄海桑田，你全看懂了！' },
    { id: 's4', tag: '第四單元・第2課', name: '大航海時期來臺的人們', icon: '🧭', foe: { art: '🏴‍☠️', name: '海盜船長' },
      list: ['s4-map', 's4-order', 's4-sort', 's4-card'], extra: ['s4-cause'], win: '荷、西、鄭，誰先誰後誰在哪裡，都分清楚了！' },
    { id: 's5', tag: '第四單元・第3課', name: '大航海時期對臺的影響', icon: '🏛️', foe: { art: '🐗', name: '野豬將軍' },
      list: ['s5-order', 's5-sort', 's5-cause', 's5-card'], extra: [], win: '糖、鹿皮、開墾和孔廟，影響都記好了！' },
    { id: 's6', tag: '第四單元・探究', name: '穿越時空遇見你', icon: '🏰', foe: { art: '👻', name: '古堡幽靈' },
      list: ['s6-map', 's6-sort', 's6-cause', 's6-card'], extra: ['s6-order'], win: '遺跡和年表都對上了！' },
    { id: 'boss', tag: '魔王', name: '時光亂流魔王', icon: '🌀', foe: { art: '🌀', name: '時光亂流魔王' }, boss: true,
      list: ['b-map', 'b-order', 'b-cause', 'b-sort', 'b-card'], extra: [], win: '福爾摩沙的記憶全部回來了！' }
  ];
  const byId = id => STATIONS.find(s => s.id === id);
  const NORMAL = STATIONS.filter(s => !s.boss);

  function unlocked(prog, st) {
    return !st.boss || NORMAL.every(s => prog.cleared[s.id]);
  }
  const ALL_CARDS = [].concat.apply([], ['s1', 's2', 's3', 's4', 's5', 's6'].map(k => D.CARDS[k].map(c => ({ c: c, st: k }))));

  /* ---------- 地圖 ---------- */
  function renderMap() {
    const prog = loadProg();
    const adv = $('advMap');
    adv.innerHTML = mapSvg();
    adv.appendChild(h('div', 'sl-compass', '北<br>↑'));
    const list = $('stList');
    list.innerHTML = '';
    const nextOne = STATIONS.find(s => unlocked(prog, s) && !prog.cleared[s.id]);
    STATIONS.forEach((s, i) => {
      const open = unlocked(prog, s);
      const done = !!prog.cleared[s.id];
      const here = nextOne === s;
      const state = done ? '✅ 已通關' : open ? (s.boss ? '挑戰魔王！' : '出發！') : '先通過前面 6 站';
      const go = () => {
        if (!open) { toast('六站都通關，魔王才會現身。'); return; }
        startStage(s);
      };
      const g = D.STATION_GEO[s.id];
      const pos = pct(g.lon, g.lat);
      const pin = h('button', 'sl-spin' + (s.boss ? ' boss' : '') + (open ? '' : ' locked') + (done ? ' done' : '') + (here ? ' here' : ''),
        '<span aria-hidden="true">' + (open ? (done ? '✅' : s.boss ? '🌀' : String(i + 1)) : '🔒') + '</span>');
      pin.type = 'button';
      pin.dataset.station = s.id;
      pin.setAttribute('aria-label', s.name);
      pin.style.left = pos.left;
      pin.style.top = pos.top;
      pin.addEventListener('click', go);
      adv.appendChild(pin);
      const node = h('button', 'sl-node px' + (s.boss ? ' boss' : '') + (open ? '' : ' locked') + (done ? ' done' : '') + (here ? ' here' : ''));
      node.type = 'button';
      node.dataset.stationNode = s.id;
      node.innerHTML = '<span class="sl-node-icon">' + (open ? s.icon : '🔒') + '</span>' +
        '<span class="sl-node-tag">' + (s.boss ? s.tag : (i + 1) + '・' + s.tag) + '</span><span class="sl-node-name">' + s.name + '</span>' +
        '<span class="sl-node-state">' + state + '</span>';
      node.addEventListener('click', go);
      list.appendChild(node);
    });
    const have = ALL_CARDS.filter(x => prog.cards[x.c.id]).length;
    $('albumBtn').textContent = '📚 史事卡冊 ' + have + ' / ' + ALL_CARDS.length;
    const n = prog.returning.length;
    const rn = $('returningNote');
    rn.hidden = !n;
    rn.innerHTML = n ? '👾 有 ' + n + ' 隻回來的怪物躲在魔王關，等你再打一次！' : '';
  }

  /* ---------- 史事卡冊 ---------- */
  function renderAlbum() {
    const prog = loadProg();
    const box = $('albumBody');
    box.innerHTML = '';
    NORMAL.forEach(s => {
      const cards = D.CARDS[s.id];
      const sec = h('section', 'sl-album-sec');
      sec.appendChild(h('h2', 'sl-album-h', s.icon + ' ' + esc(s.name)));
      const grid = h('div', 'sl-album-grid');
      cards.forEach(c => {
        const has = !!prog.cards[c.id];
        const el = h('div', 'sl-acard px' + (has ? ' open' : ' lock'));
        if (has) {
          el.innerHTML = '<div class="sl-acard-top"><span aria-hidden="true">' + c.icon + '</span><b>' + esc(c.name) + '</b></div><p>' + esc(c.story) + '</p>';
          if (canSpeak()) {
            const sp = btn('🔊 朗讀', 'stone sl-speak');
            sp.addEventListener('click', () => speak(c.name + '。' + c.story));
            el.appendChild(sp);
          }
        } else {
          el.innerHTML = '<div class="sl-acard-top"><span aria-hidden="true">🔒</span><b>？？？</b></div><p>到「' + esc(s.name) + '」解鎖。</p>';
        }
        grid.appendChild(el);
      });
      sec.appendChild(grid);
      box.appendChild(sec);
    });
  }

  /* ---------- 畫面切換 ---------- */
  let view = 'map';
  let run = null;
  function showScreen(id) {
    ['mapScreen', 'stageScreen', 'albumScreen'].forEach(x => $(x).classList.toggle('active', x === id));
    view = id === 'mapScreen' ? 'map' : id === 'stageScreen' ? 'stage' : 'album';
    $('backBtn').textContent = view === 'map' ? '⬅ 回互動專區' : view === 'stage' ? '⬅ 回地圖' : '⬅ 回地圖';
    $('topTitle').textContent = view === 'stage' ? '🧭 ' + run.st.tag + '・' + run.st.name : view === 'album' ? '📚 史事卡冊' : '🧭 福爾摩沙探險隊';
    root.scrollTo(0, 0);
  }

  function pickTasks(st) {
    const ids = st.list.slice();
    if (!st.boss && st.extra.length) {
      /* 這一站有 5 種題材：隨機少一個，每次玩到的組合不一樣（順序不變） */
      const all = ids.concat(st.extra);
      const drop = pick(all);
      return all.filter(x => x !== drop).sort((a, b) => all.indexOf(a) - all.indexOf(b));
    }
    return ids;
  }

  /* ---------- 關卡進行 ---------- */
  function startStage(st) {
    stopSpeak();
    const prog = loadProg();
    const queue = pickTasks(st).map(id => ({ id, w: 1, back: false }));
    if (st.boss) {
      prog.returning.filter(r => CH[r]).slice(0, 3).forEach(r => {
        queue.splice(1 + Math.floor(Math.random() * queue.length), 0, { id: r, w: 1, back: true });
      });
    }
    run = { st, queue, hearts: 3, energy: 0, max: 0, bag: {}, busy: false };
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
    $('energy').innerHTML = '<span class="sl-energy-label">⚡ 連擊</span>' + [0, 1, 2].map(i => '<i class="' + (i < run.energy ? 'on' : '') + '"></i>').join('');
    if (kind) {
      const foe = $('foe');
      foe.classList.remove('hit', 'heal', 'laugh');
      void foe.offsetWidth;
      foe.classList.add(kind);
      const pop = $('foePop');
      pop.textContent = kind === 'hit' ? '-' + run.lastDmg : kind === 'heal' ? (run.lastHeal ? '+' + run.lastHeal + ' 回血' : '哈哈！') : '哈哈！';
      pop.className = 'sl-pop show ' + kind;
      setTimeout(() => { pop.className = 'sl-pop'; }, 1100);
    }
  }

  function next() {
    if (!run) return;
    if (!run.queue.length) { win(); return; }
    const q = run.queue[0];
    const c = CH[q.id];
    $('taskTitle').textContent = c.title;
    $('taskBadge').hidden = !q.back;
    const bench = $('bench');
    bench.innerHTML = '';
    bench.className = 'sl-bench ch-' + q.id.split('-')[1];
    let finished = false;
    const ctx = {
      ask(t) { $('taskAsk').textContent = t; },
      finish(ok, why) {
        if (finished) return;
        finished = true;
        settle(q, ok, why);
      }
    };
    ctx.ask(c.ask);
    c.render(bench, ctx);
    root.scrollTo(0, 0);
  }

  async function settle(q, ok, why) {
    const prog = loadProg();
    let burst = false;
    run.queue.shift();
    if (ok) {
      run.lastDmg = q.w;
      run.energy++;
      if (run.energy >= 3) {
        run.energy = 0;
        burst = true;
        if (run.hearts < 3) run.hearts++;
      }
      hud('hit');
      if (q.back && run.st.boss) {
        prog.returning = prog.returning.filter(r => r !== q.id);
        saveProg(prog);
      }
      await wait(500);
      await modal('<h3>✅ 過關！</h3><div class="sl-m-body">' + why + '</div>' +
        (burst ? '<p class="sl-burst">⚡ 連擊能量滿了！' + (run.hearts >= 3 ? '愛心是滿的，太厲害了！' : '補回一顆愛心 ❤️') + '</p>' : '') +
        '<p class="sl-m-small">' + run.st.foe.name + '受到 ' + q.w + ' 點傷害！</p>', [{ label: '繼續 ▶', value: 1 }]);
      next();
      return;
    }
    run.hearts--;
    run.energy = 0;
    const before = q.w;
    q.w = Math.min(3, q.w + 1);
    run.lastHeal = q.w - before;
    q.back = true;
    run.queue.push(q);
    if (!run.st.boss && prog.returning.indexOf(q.id) < 0) {
      prog.returning.push(q.id);
      saveProg(prog);
    }
    hud('heal');
    await wait(500);
    if (run.hearts <= 0) { rest(why); return; }
    await modal('<h3>差一點！再看一遍</h3><div class="sl-m-body">' + why + '</div><p class="sl-m-small"><span>' + run.st.foe.name + '回血了。</span> <span class="sl-inline"><span class="sl-emoji" aria-hidden="true">👾</span><span>這個任務等一下會變成「回來的怪物」，換一批題目再挑戰！</span></span></p>',
      [{ label: '繼續 ▶', value: 1 }]);
    next();
  }

  async function rest(why) {
    const v = await modal('<h3>💤 愛心用完了，休息一下</h3><div class="sl-m-body">' + why + '</div><p class="sl-m-small">沒關係，歷史本來就要多看幾次。</p>',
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
    const left = NORMAL.filter(s => !prog.cleared[s.id]).length;
    await modal(run.st.boss
      ? '<h3>🏆 打倒時光亂流魔王了！</h3><p>' + run.st.win + '</p>'
      : '<h3>🎉 打倒' + run.st.foe.name + '了！</h3><p>' + run.st.win + '</p><p>' + (left ? '還有 ' + left + ' 站沒通關。' : '六站都通關了，魔王現身！') + '</p>',
    [{ label: '回地圖', value: 1, cls: 'orange' }]);
    $('foe').classList.remove('down');
    toMap();
  }

  function burstConfetti() {
    const box = h('div', 'sl-confetti');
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
    stopSpeak();
    showScreen('mapScreen');
    renderMap();
  }

  /* 返回鍵只往上一層：史事卡冊 → 地圖；關卡 → 地圖；地圖 → 互動專區 */
  $('backBtn').addEventListener('click', async () => {
    if (!$('overlay').hidden) return;
    if (view === 'map') { root.location.href = '../../interactive/'; return; }
    if (view === 'album') { toMap(); return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>',
      [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續闖關', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  $('albumBtn').addEventListener('click', () => {
    renderAlbum();
    showScreen('albumScreen');
  });
  doc.addEventListener('el-auth', () => { if (view === 'map') renderMap(); else if (view === 'album') renderAlbum(); });
  renderMap();

  root.SocialLab = { STATIONS: STATIONS, CH: CH, start: id => startStage(byId(id)), map: toMap };
})(window);
