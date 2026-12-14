/* 數學冒險島（試玩版）。五上數學第 6～10 單元的互動冒險：
   每一站都要動手操作（拖、塗、摺、剪、疊），不是換皮的選擇題。
   這一頁不讀也不寫星星分數，自己的進度只放在 localStorage 的 math-lab: 開頭。
   全站沒有背景音樂和音效，這一頁也沒有。 */
(function (root) {
  'use strict';
  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const KEY = 'math-lab:';
  const SVGNS = 'http://www.w3.org/2000/svg';

  function h(tag, cls, html) { const el = doc.createElement(tag); if (cls) el.className = cls; if (html != null) el.innerHTML = html; return el; }
  function s(tag, attrs, text) {
    const el = doc.createElementNS(SVGNS, tag);
    for (const k in (attrs || {})) el.setAttribute(k, attrs[k]);
    if (text != null) el.textContent = text;
    return el;
  }
  function shuffle(a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); const t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }
  function lcm(a, b) { return a * b / gcd(a, b); }
  /* 分數顯示：n/d，可化成帶分數 */
  function frac(n, d, mixed) {
    if (d === 1) return String(n);
    if (n === 0) return '0';
    if (mixed && n > d) { const w = Math.floor(n / d); const r = n % d; return r ? w + '<span class="fr"><b>' + r + '</b><i></i><b>' + d + '</b></span>' : String(w); }
    return '<span class="fr"><b>' + n + '</b><i></i><b>' + d + '</b></span>';
  }
  const ftxt = (n, d) => (n % d === 0 ? String(n / d) : n + '/' + d);

  /* ---------- 儲存（只用 math-lab:） ---------- */
  function store() { try { return root.localStorage; } catch (e) { return null; } }
  function who() { const a = root.ELAuth && root.ELAuth.account; return a ? String(a) : 'guest'; }
  function loadProg() {
    const st = store(); let p = null;
    try { p = JSON.parse(st && st.getItem(KEY + who() + ':progress') || 'null'); } catch (e) { p = null; }
    if (!p || typeof p !== 'object') p = {};
    p.cleared = p.cleared || {};
    p.returning = Array.isArray(p.returning) ? p.returning : [];
    return p;
  }
  function saveProg(p) { const st = store(); try { if (st) st.setItem(KEY + who() + ':progress', JSON.stringify(p)); } catch (e) { /* 存不了就算了 */ } }

  let toastTimer = 0;
  function toast(msg, ms) { const t = $('toast'); t.innerHTML = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), ms || 2600); }

  function modal(html, buttons) {
    return new Promise(resolve => {
      const m = $('modal'); m.innerHTML = html;
      const row = h('div', 'lab-m-btns');
      buttons.forEach(b => { const btn = h('button', 'px-btn ' + (b.cls || ''), b.label); btn.type = 'button'; btn.addEventListener('click', () => { $('overlay').hidden = true; resolve(b.value); }); row.appendChild(btn); });
      m.appendChild(row); $('overlay').hidden = false;
      const first = row.querySelector('button'); if (first) first.focus();
    });
  }
  function choose(el, question, opts, cb) {
    const box = h('div', 'lab-choose');
    box.appendChild(h('p', 'lab-q', question));
    const grid = h('div', 'lab-opts');
    shuffle(opts).forEach(o => { const b = h('button', 'px-btn stone lab-opt', o.t); b.type = 'button'; b.addEventListener('click', () => { grid.querySelectorAll('button').forEach(x => { x.disabled = true; }); cb(o); }); grid.appendChild(b); });
    box.appendChild(grid); el.appendChild(box);
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return box;
  }
  function btn(label, cls) { const b = h('button', 'px-btn ' + (cls || ''), label); b.type = 'button'; return b; }

  /* 拖拉板：拖到目標，或先點物品再點目標（和水溶液實驗室同一套）。 */
  function Board(onDrop) {
    const items = new Set(), targets = new Set(), drags = new Map();
    let sel = null;
    function ok(item, t) {
      if (!item || t === item || !t.isConnected || t.classList.contains('off')) return false;
      if (t.contains(item)) return false;
      return t._accept ? !!t._accept(item) : true;
    }
    function hit(x, y, item) {
      let best = null, bestArea = Infinity;
      targets.forEach(t => {
        if (!ok(item, t)) return;
        const r = t.getBoundingClientRect();
        if (x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 10) { const area = r.width * r.height; if (area < bestArea) { best = t; bestArea = area; } }
      });
      return best;
    }
    function mark() { targets.forEach(t => t.classList.toggle('can', !!sel && ok(sel, t))); }
    function select(el) { if (sel) sel.classList.remove('sel'); sel = el && el !== sel ? el : null; if (sel) sel.classList.add('sel'); mark(); }
    function tapTarget(t) { if (sel && ok(sel, t)) { const x = sel; select(null); onDrop(x, t); return true; } return false; }
    return {
      item(el) {
        items.add(el); el.classList.add('dd-item');
        el.addEventListener('pointerdown', e => {
          if (el.classList.contains('off') || (e.button != null && e.button > 0) || drags.has(e.pointerId)) return;
          e.preventDefault();
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* 略 */ }
          const pid = e.pointerId, sx = e.clientX, sy = e.clientY;
          const d = { moved: false, over: null, lx: sx, ly: sy, done: false };
          drags.set(pid, d);
          const mv = ev => {
            if (ev.pointerId !== pid || d.done) return;
            d.lx = ev.clientX; d.ly = ev.clientY;
            const dx = ev.clientX - sx, dy = ev.clientY - sy;
            if (!d.moved && Math.hypot(dx, dy) > 8) { d.moved = true; el.classList.add('dragging'); if (sel === el) select(null); }
            if (!d.moved) return;
            el.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
            const t = hit(ev.clientX, ev.clientY, el);
            if (t !== d.over) { if (d.over) d.over.classList.remove('over'); d.over = t; if (d.over) d.over.classList.add('over'); }
          };
          const finish = (ev, cancelled) => {
            if (ev.pointerId !== pid || d.done) return;
            d.done = true; drags.delete(pid);
            el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onCancel);
            el.classList.remove('dragging'); el.style.transform = '';
            if (d.over) d.over.classList.remove('over');
            if (el.classList.contains('off')) return;
            let x = ev.clientX, y = ev.clientY;
            if (cancelled && d.moved && !hit(x, y, el)) { x = d.lx; y = d.ly; }
            if (d.moved) { const t = hit(x, y, el); if (t) onDrop(el, t); }
            else if (!cancelled) { if (targets.has(el) && tapTarget(el)) return; select(el); }
          };
          const onUp = ev => finish(ev, false), onCancel = ev => finish(ev, true);
          el.addEventListener('pointermove', mv); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onCancel);
        });
      },
      target(el, accept) {
        targets.add(el); el._accept = accept || null; el.classList.add('dd-target');
        el.addEventListener('click', e => {
          if (items.has(el)) return;
          const inner = e.target.closest && e.target.closest('.dd-item');
          if (inner && inner !== el && el.contains(inner)) return;
          tapTarget(el);
        });
      },
      clear() { select(null); }
    };
  }

  /* 鍵盤輸入（分數、帶分數、整數） */
  const KEYS = [['7'], ['8'], ['9'], ['⌫'], ['4'], ['5'], ['6'], ['/'], ['1'], ['2'], ['3'], ['又'], ['0', 2], ['.'], ['清空']];
  function keypadPush(buf, key) {
    if (key === '⌫') return buf.slice(0, -1);
    if (key === '清空') return '';
    if (buf.length >= 12) return buf;
    if (key === '又') return /^\d+$/.test(buf) ? buf + '又' : buf;
    if (key === '/') return /^\d+(又\d+)?$/.test(buf) ? buf + '/' : buf;
    if (key === '.') { const seg = buf.split(/又|\//).pop(); if (seg.indexOf('.') >= 0 || !/\d$/.test(buf)) return buf; return buf + '.'; }
    return buf + key;
  }
  function parseVal(t) {
    t = String(t || '').trim();
    let m;
    if ((m = /^(\d+(?:\.\d+)?)又(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t))) return +m[1] + (+m[2]) / (+m[3]);
    if ((m = /^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/.exec(t))) return (+m[1]) / (+m[2]);
    if (/^\d+(?:\.\d+)?$/.test(t)) return +t;
    return null;
  }
  function showVal(buf) {
    if (!buf) return '<span class="key-ph">?</span>';
    const m = /^(\d*)(又(\d*))?(?:\/(\d*))?$/.exec(buf);
    if (!m) return buf;
    const w = m[1] || '';
    if (buf.indexOf('/') < 0) return w + (m[2] != null ? '又' + (m[3] || '') : '');
    return w + (m[2] != null ? '又' : '') + '<span class="fr"><b>' + (m[2] != null ? (m[3] || '□') : w || '□') + '</b><i></i><b>' + (m[4] || '□') + '</b></span>'.replace(/^/, '');
  }
  /* 在 el 後面放一個答案輸入。unit 是單位；onCheck(value, raw) */
  function answerPad(el, unit, onCheck) {
    const wrap = h('div', 'ml-answer');
    const scr = h('div', 'ml-screen', '<span class="key-ph">?</span>' + (unit ? '<span class="ml-unit">' + unit + '</span>' : ''));
    const kp = h('div', 'ml-keypad');
    let buf = '';
    KEYS.forEach(([k, span]) => { const b = btn(k, 'stone ml-key'); b.dataset.k = k; if (span) b.style.gridColumn = 'span ' + span; b.addEventListener('click', () => { if (wrap._locked) return; buf = keypadPush(buf, k); paint(); }); kp.appendChild(b); });
    const go = btn('✔ 檢查', 'orange ml-check');
    go.addEventListener('click', () => { if (wrap._locked) return; const v = parseVal(buf); if (v == null) { toast('先輸入答案。分數用／，帶分數用又。'); return; } wrap._locked = true; onCheck(v, buf); });
    function paint() { if (!buf) { scr.innerHTML = '<span class="key-ph">?</span>'; } else {
      const m = /^(\d*)(又(\d*))?(?:\/(\d*))?$/.exec(buf);
      let html = buf;
      if (m) {
        if (buf.indexOf('/') < 0) html = (m[1] || '') + (m[2] != null ? '又' + (m[3] || '') : '');
        else if (m[2] != null) html = (m[1] || '') + '又<span class="fr"><b>' + (m[3] || '□') + '</b><i></i><b>' + (m[4] || '□') + '</b></span>';
        else html = '<span class="fr"><b>' + (m[1] || '□') + '</b><i></i><b>' + (m[4] || '□') + '</b></span>';
      }
      scr.innerHTML = html;
    } scr.insertAdjacentHTML('beforeend', unit ? '<span class="ml-unit">' + unit + '</span>' : ''); }
    wrap.appendChild(scr); wrap.appendChild(kp); wrap.appendChild(go);
    el.appendChild(wrap);
    return wrap;
  }

  /* ======================================================
     挑戰
     ====================================================== */
  const CH = {};
  const COLORS = ['#ff8a65', '#4fc3f7', '#aed581', '#ffd54f', '#ba68c8', '#f06292'];

  /* 圓盤：n 等分，前 filled 片塗色。可點選切片（點了會切換）。 */
  function pizza(n, filled, opt) {
    opt = opt || {};
    const size = opt.size || 200, R = size / 2 - 6, cx = size / 2, cy = size / 2;
    const svg = s('svg', { viewBox: '0 0 ' + size + ' ' + size, class: 'ml-pizza' + (opt.cls ? ' ' + opt.cls : '') });
    svg.appendChild(s('circle', { cx, cy, r: R + 3, fill: '#d7a35a', stroke: '#5a3000', 'stroke-width': 3 }));
    const slices = [];
    filled = Math.min(filled, n);
    for (let i = 0; i < n; i++) {
      const a0 = -Math.PI / 2 + i * 2 * Math.PI / n, a1 = -Math.PI / 2 + (i + 1) * 2 * Math.PI / n;
      let d;
      if (n === 1) d = 'M' + cx + ',' + (cy - R) + ' A' + R + ',' + R + ' 0 1 1 ' + (cx - 0.01) + ',' + (cy - R) + ' Z';
      else d = 'M' + cx + ',' + cy + ' L' + (cx + R * Math.cos(a0)) + ',' + (cy + R * Math.sin(a0)) + ' A' + R + ',' + R + ' 0 ' + (a1 - a0 > Math.PI ? 1 : 0) + ' 1 ' + (cx + R * Math.cos(a1)) + ',' + (cy + R * Math.sin(a1)) + ' Z';
      const p = s('path', { d, fill: i < filled ? (opt.color || '#ff7043') : '#fff3d6', stroke: '#5a3000', 'stroke-width': 2 });
      p.dataset.i = String(i);
      svg.appendChild(p); slices.push(p);
    }
    svg._slices = slices;
    return svg;
  }

  /* --- 6 分數披薩：切一切再加減 --- */
  function fracPair(sub) {
    /* 回傳 [a/b, c/d]，分母不同，結果為正且不超過 2 */
    for (let k = 0; k < 200; k++) {
      const b = pick([2, 3, 4, 5, 6, 8]), d = pick([2, 3, 4, 5, 6, 8]);
      if (b === d || lcm(b, d) > 16) continue;
      const a = ri(1, b - 1), c = ri(1, d - 1);
      const L = lcm(b, d), A = a * L / b, C = c * L / d;
      if (sub && A <= C) continue;
      if (!sub && A + C > 2 * L) continue;
      if (gcd(a, b) !== 1 || gcd(c, d) !== 1) continue;
      return { a, b, c, d, L };
    }
    return sub ? { a: 3, b: 4, c: 1, d: 6, L: 12 } : { a: 1, b: 2, c: 1, d: 3, L: 6 };
  }
  function pizzaStation(sub) {
    return {
      title: sub ? '披薩減法：先切成一樣大' : '披薩加法：先切成一樣大',
      ask: sub ? '左邊的披薩要拿走右邊那麼多。先把兩盤切成一樣大的片，再拿走，看看剩下多少。' : '把兩盤披薩合在一起。先把兩盤切成一樣大的片，再全部放到盤子上。',
      render(bench, ctx) {
        const P = fracPair(sub);
        const { a, b, c, d, L } = P;
        const A = a * L / b, C = c * L / d;
        const row = h('div', 'ml-pizza-row');
        const left = h('div', 'ml-pizza-box'), right = h('div', 'ml-pizza-box');
        left.appendChild(h('div', 'ml-cap', frac(a, b)));
        right.appendChild(h('div', 'ml-cap', frac(c, d)));
        let lp = pizza(b, a, { color: '#ff7043' }), rp = pizza(d, c, { color: '#42a5f5' });
        left.appendChild(lp); right.appendChild(rp);
        const cutL = btn('🔪 切成 ' + L + ' 片', 'stone ml-cut'), cutR = btn('🔪 切成 ' + L + ' 片', 'stone ml-cut');
        left.appendChild(cutL); right.appendChild(cutR);
        row.appendChild(left);
        row.appendChild(h('div', 'ml-op', sub ? '−' : '＋'));
        row.appendChild(right);
        bench.appendChild(row);
        const plate = h('div', 'ml-plate');
        plate.appendChild(h('div', 'ml-cap', sub ? '盤子（點披薩上的片，把它拿走）' : '盤子（點披薩上塗色的片，放到這裡）'));
        const plateIn = h('div', 'ml-plate-in');
        plate.appendChild(plateIn);
        plate.hidden = true;
        bench.appendChild(plate);
        const go = btn('✔ 算好了', 'orange lab-go'); go.hidden = true;
        bench.appendChild(go);
        let cut1 = false, cut2 = false, moved = 0, removed = 0;
        const plateCount = h('div', 'ml-count');
        plate.appendChild(plateCount);
        function upd() { plateCount.innerHTML = sub ? '拿走了 <b>' + removed + '</b> 片' : '盤子上有 <b>' + moved + '</b> 片'; }
        function ready() {
          if (!(cut1 && cut2)) return;
          plate.hidden = false; go.hidden = false;
          ctx.ask(sub ? '兩盤都切好了！在左邊披薩上點塗色的片，把它拿走（要拿走和右邊一樣多）。' : '兩盤都切好了！點披薩上塗色的片，把它放到盤子上。');
          if (sub) { /* 左邊的 A 片先在盤子概念裡 */ }
          upd();
        }
        function bindCut(side) {
          const pieces = L / (side === 'L' ? b : d);
          const cut = side === 'L' ? cutL : cutR;
          cut.addEventListener('click', () => {
            cut.disabled = true;
            const box = side === 'L' ? left : right;
            const old = side === 'L' ? lp : rp;
            const np = pizza(L, (side === 'L' ? a : c) * pieces, { color: side === 'L' ? '#ff7043' : '#42a5f5' });
            old.replaceWith(np);
            if (side === 'L') { lp = np; cut1 = true; } else { rp = np; cut2 = true; }
            np._slices.forEach((sl, i) => {
              sl.classList.add('ml-slice');
              sl.addEventListener('click', () => onSlice(side, np, sl, i));
            });
            toast('每一片都變成 1/' + L + ' 了。');
            ready();
          });
        }
        bindCut('L'); bindCut('R');
        function onSlice(side, pz, sl, i) {
          if (!(cut1 && cut2) || sl._gone) return;
          const colored = sl.getAttribute('fill') !== '#fff3d6';
          if (sub) {
            if (side !== 'L') { toast('要從左邊的披薩拿走。'); return; }
            if (!colored) return;
            sl._gone = true; sl.setAttribute('fill', '#fff3d6'); sl.classList.add('ml-eaten'); removed++;
          } else {
            if (!colored) { toast('這一片沒有塗色，不是要合起來的部分。'); return; }
            sl._gone = true; sl.setAttribute('fill', '#fff3d6'); sl.classList.add('ml-moved');
            const chip = h('span', 'ml-chip'); chip.style.background = side === 'L' ? '#ff7043' : '#42a5f5';
            chip.title = '點一下放回去';
            chip.addEventListener('click', () => { chip.remove(); sl._gone = false; sl.setAttribute('fill', side === 'L' ? '#ff7043' : '#42a5f5'); moved--; upd(); });
            plateIn.appendChild(chip); moved++;
          }
          upd();
        }
        go.addEventListener('click', () => {
          go.disabled = true;
          const want = sub ? C : A + C;
          const got = sub ? removed : moved;
          const ansN = sub ? A - C : A + C;
          const g = gcd(ansN, L);
          const why = (sub
            ? frac(a, b) + ' − ' + frac(c, d) + ' ＝ ' + frac(A, L) + ' − ' + frac(C, L) + ' ＝ ' + frac(ansN, L)
            : frac(a, b) + ' ＋ ' + frac(c, d) + ' ＝ ' + frac(A, L) + ' ＋ ' + frac(C, L) + ' ＝ ' + frac(ansN, L)) +
            (g > 1 || ansN > L ? ' ＝ ' + frac(ansN / g, L / g, true) : '') + '。<br>分母不同時，先通分（切成一樣大的片），再' + (sub ? '相減' : '相加') + '。';
          if (got !== want) { ctx.finish(false, (sub ? '拿走的片數不對（拿走了 ' + got + ' 片，應該拿走 ' + want + ' 片）。' : '放到盤子上的片數不對（放了 ' + got + ' 片）。') + '<br>' + why); return; }
          ctx.ask('最後，用數字寫出答案。');
          plate.querySelectorAll('.ml-chip').forEach(x => x.classList.add('off'));
          const pad = answerPad(bench, '', v => ctx.finish(Math.abs(v - ansN / L) < 1e-9, why));
          pad.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        });
      }
    };
  }
  CH['u6-add'] = pizzaStation(false);
  CH['u6-sub'] = pizzaStation(true);

  /* --- 7 對稱畫板：塗出另一半 --- */
  function symShape(rows, cols, ax) {
    /* 隨機在左半邊畫一個連通圖形 */
    const left = ax; /* 軸左邊的欄數 */
    const cells = new Set();
    let r = ri(1, rows - 2), c = ax - 1;
    cells.add(r + ',' + c);
    const n = ri(Math.min(6, rows * left - 2), Math.min(11, rows * left - 1));
    for (let k = 0; k < 60 && cells.size < n; k++) {
      const [cr, cc] = pick([...cells]).split(',').map(Number);
      const [dr, dc] = pick([[0, 1], [0, -1], [1, 0], [-1, 0]]);
      const nr = cr + dr, nc = cc + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < left) cells.add(nr + ',' + nc);
    }
    return cells;
  }
  CH['u7-mirror'] = {
    title: '對稱畫板：畫出另一半',
    ask: '虛線是對稱軸。點右邊的格子塗色，畫出線對稱圖形的另一半，再按「對摺檢查」。',
    render(bench, ctx) {
      const rows = 6, cols = 10, ax = 5;
      const left = symShape(rows, cols, ax);
      const target = new Set([...left].map(k => { const [r, c] = k.split(',').map(Number); return r + ',' + (2 * ax - 1 - c); }));
      const painted = new Set();
      const wrap = h('div', 'ml-grid-wrap');
      const grid = h('div', 'ml-grid');
      grid.style.gridTemplateColumns = 'repeat(' + cols + ', var(--ml-cell))';
      const cellEls = {};
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const k = r + ',' + c;
        const cell = h('button', 'ml-cell' + (left.has(k) ? ' on' : '') + (c === ax ? ' axis-l' : ''));
        cell.type = 'button'; cell.dataset.k = k;
        cell.setAttribute('aria-label', '第' + (r + 1) + '列第' + (c + 1) + '格');
        if (c >= ax) cell.addEventListener('click', () => {
          if (cell._lock) return;
          if (painted.has(k)) { painted.delete(k); cell.classList.remove('mine'); } else { painted.add(k); cell.classList.add('mine'); }
        });
        else cell.disabled = true;
        grid.appendChild(cell); cellEls[k] = cell;
      }
      wrap.appendChild(grid);
      bench.appendChild(wrap);
      const row = h('div', 'ml-actions');
      const fold = btn('🦋 對摺檢查', 'orange');
      const clear = btn('清除右邊', 'stone');
      row.appendChild(clear); row.appendChild(fold);
      bench.appendChild(row);
      clear.addEventListener('click', () => { painted.forEach(k => cellEls[k].classList.remove('mine')); painted.clear(); });
      fold.addEventListener('click', () => {
        fold.disabled = true; clear.disabled = true;
        grid.classList.add('folding');
        setTimeout(() => grid.classList.remove('folding'), 900);
        const missing = [...target].filter(k => !painted.has(k));
        const extra = [...painted].filter(k => !target.has(k));
        Object.values(cellEls).forEach(c => { c._lock = true; });
        missing.forEach(k => cellEls[k].classList.add('miss'));
        extra.forEach(k => cellEls[k].classList.add('extra'));
        const ok = !missing.length && !extra.length;
        setTimeout(() => ctx.finish(ok, ok
          ? '對摺後兩邊完全疊合！對稱點到對稱軸的距離一樣，而且在同一條橫線上。'
          : '對摺後沒有完全疊合：' + (missing.length ? '少塗了 ' + missing.length + ' 格' : '') + (missing.length && extra.length ? '，' : '') + (extra.length ? '多塗了 ' + extra.length + ' 格' : '') + '。<br>每個塗色格的對稱格，要在對稱軸另一邊<b>同樣的距離、同一列</b>。'), 950);
      });
    }
  };

  /* --- 7 摺紙剪洞：打開後是什麼樣子 --- */
  CH['u7-punch'] = {
    title: '摺紙剪洞：打開看看',
    ask: '紙先對摺，再剪掉一個洞。想一想打開後的樣子，點下面的圖選出來，再按「打開紙」。',
    render(bench, ctx) {
      const vertical = Math.random() < 0.5; /* 摺線方向 */
      const holes = [];
      const n = ri(1, 2);
      while (holes.length < n) { const p = [ri(0, 2), ri(0, 2)]; if (!holes.some(q => q[0] === p[0] && q[1] === p[1])) holes.push(p); }
      const shape = pick(['●', '▲', '■']);
      /* 對摺：紙 6x6？用 3 欄 x 3 列的半張紙。垂直摺線：左右鏡射；水平摺線：上下鏡射 */
      function mirror(list) {
        const out = list.map(p => p.slice());
        list.forEach(([r, c]) => out.push(vertical ? [r, 5 - c] : [5 - r, c]));
        return out;
      }
      const half = holes.map(([r, c]) => vertical ? [r, c] : [r, c]);
      const full = mirror(half);
      const key = list => list.map(p => p.join('')).sort().join('-');
      const wrongs = [];
      const cand = [];
      /* 錯誤候選：沒有鏡射、鏡射方向錯、位置偏移 */
      cand.push(half.slice());
      cand.push(half.concat(half.map(([r, c]) => vertical ? [5 - r, c] : [r, 5 - c])));
      cand.push(full.map(([r, c]) => vertical ? [r, Math.min(5, c + (c < 3 ? 1 : -1))] : [Math.min(5, r + (r < 3 ? 1 : -1)), c]));
      cand.push(full.concat(full.map(([r, c]) => vertical ? [r, c < 3 ? 2 : 3] : [r < 3 ? 2 : 3, c])).filter((p, i, arr) => arr.findIndex(q => q[0] === p[0] && q[1] === p[1]) === i));
      const seen = new Set([key(full)]);
      shuffle(cand).forEach(x => { const k = key(x); if (!seen.has(k) && wrongs.length < 3) { seen.add(k); wrongs.push(x); } });
      while (wrongs.length < 3) { const x = full.map(([r, c]) => [(r + wrongs.length + 1) % 6, c]); if (!seen.has(key(x))) { seen.add(key(x)); wrongs.push(x); } else break; }

      function draw(list, folded) {
        const N = folded ? 3 : 6, cell = 30;
        const W = (vertical || !folded ? 6 : 3) * cell, H = (!vertical || !folded ? 6 : 3) * cell;
        const svg = s('svg', { viewBox: '0 0 ' + (6 * cell) + ' ' + (6 * cell), class: 'ml-paper' });
        svg.appendChild(s('rect', { x: 1, y: 1, width: W - 2, height: H - 2, fill: '#fffbe8', stroke: '#5a3000', 'stroke-width': 3 }));
        if (folded) {
          if (vertical) svg.appendChild(s('line', { x1: W, y1: 0, x2: W, y2: H, stroke: '#e53935', 'stroke-width': 4, 'stroke-dasharray': '6 4' }));
          else svg.appendChild(s('line', { x1: 0, y1: H, x2: W, y2: H, stroke: '#e53935', 'stroke-width': 4, 'stroke-dasharray': '6 4' }));
        } else {
          if (vertical) svg.appendChild(s('line', { x1: 3 * cell, y1: 0, x2: 3 * cell, y2: 6 * cell, stroke: '#e53935', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
          else svg.appendChild(s('line', { x1: 0, y1: 3 * cell, x2: 6 * cell, y2: 3 * cell, stroke: '#e53935', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
        }
        list.forEach(([r, c]) => {
          const x = c * cell + cell / 2, y = r * cell + cell / 2;
          if (shape === '●') svg.appendChild(s('circle', { cx: x, cy: y, r: 9, fill: '#3949ab' }));
          else if (shape === '■') svg.appendChild(s('rect', { x: x - 8, y: y - 8, width: 16, height: 16, fill: '#3949ab' }));
          else svg.appendChild(s('polygon', { points: x + ',' + (y - 10) + ' ' + (x - 9) + ',' + (y + 7) + ' ' + (x + 9) + ',' + (y + 7), fill: '#3949ab' }));
        });
        return svg;
      }
      const top = h('div', 'ml-fold-top');
      top.appendChild(h('div', 'ml-cap', '對摺後剪洞（紅色虛線是摺線）'));
      top.appendChild(draw(half, true));
      bench.appendChild(top);
      const opts = h('div', 'ml-figopts');
      let chosen = null;
      shuffle([{ list: full, ok: true }].concat(wrongs.map(w => ({ list: w, ok: false })))).forEach((o, i) => {
        const b = h('button', 'ml-figopt'); b.type = 'button';
        b.appendChild(h('span', 'ml-figtag', 'ABCD'[i]));
        b.appendChild(draw(o.list, false));
        b._ok = o.ok;
        b.addEventListener('click', () => { if (opts._lock) return; opts.querySelectorAll('.ml-figopt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); chosen = b; open.disabled = false; });
        opts.appendChild(b);
      });
      bench.appendChild(opts);
      const open = btn('📄 打開紙', 'orange lab-go'); open.disabled = true;
      bench.appendChild(open);
      open.addEventListener('click', () => {
        opts._lock = true; open.disabled = true;
        top.innerHTML = ''; top.appendChild(h('div', 'ml-cap', '打開後'));
        const opened = draw(full, false); opened.classList.add('ml-unfold');
        top.appendChild(opened);
        setTimeout(() => ctx.finish(!!chosen._ok, chosen._ok
          ? '打開後，洞會在摺線的另一邊出現<b>對稱的洞</b>，對稱的兩個洞到摺線的距離一樣。'
          : '選的圖不對。打開後，每個洞都會在摺線另一邊同樣距離的地方多一個對稱的洞。'), 700);
      });
    }
  };

  /* --- 8 運算軌道：照順序一步一步算 --- */
  function makeExpr() {
    for (let k = 0; k < 300; k++) {
      const kind = ri(0, 3);
      const n = () => ri(2, 12);
      let toks;
      if (kind === 0) toks = [n(), '+', n(), '×', n()];
      else if (kind === 1) { const b = ri(2, 9); toks = [n(), '−', ri(1, 6) * 0 + b * ri(1, 4), '÷', b]; }
      else if (kind === 2) toks = ['(', n(), '+', n(), ')', '×', n()];
      else toks = [n(), '×', '(', n() + n(), '−', n(), ')'];
      if (kind === 1 && toks[2] >= toks[0] + 40) continue;
      const steps = solve(toks);
      if (steps && steps.every(x => x.v >= 0 && Number.isInteger(x.v))) return { toks, steps };
    }
    return { toks: [3, '+', 4, '×', 2], steps: solve([3, '+', 4, '×', 2]) };
  }
  /* 回傳每一步：{i: 運算子位置, v: 結果}；同時記錄當時可選的運算子 */
  function solve(toks0) {
    let t = toks0.slice(); const steps = [];
    const val = (x, op, y) => op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y;
    while (t.length > 1) {
      const open = t.indexOf('(');
      let lo = 0, hi = t.length;
      if (open >= 0) { lo = open + 1; hi = t.indexOf(')'); }
      let idx = -1;
      for (let i = lo + 1; i < hi; i += 2) if (t[i] === '×' || t[i] === '÷') { idx = i; break; }
      if (idx < 0) for (let i = lo + 1; i < hi; i += 2) if (t[i] === '+' || t[i] === '−') { idx = i; break; }
      if (idx < 0) return null;
      const v = val(t[idx - 1], t[idx], t[idx + 1]);
      steps.push({ v });
      t.splice(idx - 1, 3, v);
      if (open >= 0) { const c = t.indexOf(')'); if (c === t.indexOf('(') + 2) t.splice(c, 1), t.splice(t.indexOf('('), 1); }
    }
    steps.result = t[0];
    return steps;
  }
  CH['u8-order'] = {
    title: '運算軌道：先算哪一個？',
    ask: '點一個運算符號，把那一步算出來。要照運算規則的順序：括號先算，先乘除後加減。',
    render(bench, ctx) {
      const E = makeExpr();
      let t = E.toks.slice();
      const line = h('div', 'ml-expr');
      const hist = h('div', 'ml-hist');
      bench.appendChild(line); bench.appendChild(hist);
      let step = 0, mistakes = 0;
      const isOp = x => x === '+' || x === '−' || x === '×' || x === '÷';
      function allowed() {
        const open = t.indexOf('(');
        let lo = 0, hi = t.length;
        if (open >= 0) { lo = open + 1; hi = t.indexOf(')'); }
        const inside = [];
        for (let i = lo + 1; i < hi; i += 2) if (isOp(t[i])) inside.push(i);
        const md = inside.filter(i => t[i] === '×' || t[i] === '÷');
        return md.length ? md : inside;
      }
      function paint() {
        line.innerHTML = '';
        t.forEach((x, i) => {
          if (isOp(x)) { const b = btn(x, 'ml-opbtn'); b.dataset.i = String(i); b.addEventListener('click', () => tap(i, b)); line.appendChild(b); }
          else line.appendChild(h('span', 'ml-tok' + (x === '(' || x === ')' ? ' paren' : ''), String(x)));
        });
      }
      function tap(i, b) {
        if (line._lock) return;
        const ok = allowed().indexOf(i) >= 0;
        const x = t[i - 1], y = t[i + 1], op = t[i];
        if (!ok) {
          mistakes++;
          b.classList.add('bad'); setTimeout(() => b.classList.remove('bad'), 600);
          const inParen = t.indexOf('(') >= 0;
          ctx.penalty(inParen && !(i > t.indexOf('(') && i < t.indexOf(')')) ? '有括號的時候，要先算括號裡面。' : '要先算乘和除，再算加和減。');
          return;
        }
        const v = op === '+' ? x + y : op === '−' ? x - y : op === '×' ? x * y : x / y;
        hist.appendChild(h('div', 'ml-hist-line', x + ' ' + op + ' ' + y + ' ＝ ' + v));
        t.splice(i - 1, 3, v);
        const c = t.indexOf(')');
        if (c >= 0 && t[c - 2] === '(') { t.splice(c, 1); t.splice(c - 2, 1); }
        step++;
        paint();
        if (t.length === 1) {
          line._lock = true;
          setTimeout(() => ctx.finish(mistakes === 0, '答案是 <b>' + t[0] + '</b>。' + (mistakes ? '不過中間有 ' + mistakes + ' 次順序不對。' : '') + '<br>運算順序：<b>括號先算 → 先乘除後加減 → 由左往右</b>。'), 300);
        }
      }
      paint();
    }
  };

  /* --- 8 平均天平：搬積木讓每根一樣高 --- */
  CH['u8-balance'] = {
    title: '平均天平：搬一搬',
    ask: '點一根積木塔的最上面一塊拿起來，再點另一根放上去，讓每根一樣高。全部一樣高時，按「檢查」。',
    render(bench, ctx) {
      const k = pick([3, 4, 5]);
      const avg = ri(3, 7);
      let hs;
      do { hs = Array.from({ length: k }, () => avg + ri(-2, 2)); } while (hs.every(x => x === avg) || hs.some(x => x < 1 || x > 10) || hs.reduce((a, b) => a + b, 0) % k !== 0);
      const total = hs.reduce((a, b) => a + b, 0);
      const realAvg = total / k;
      const cur = hs.slice();
      const held = { from: -1 };
      const row = h('div', 'ml-bars');
      const cols = [];
      const hand = h('div', 'ml-hand', '手上：<span>空的</span>');
      function paint() {
        cols.forEach((col, i) => {
          col.innerHTML = '<div class="ml-bar-stack">' + Array.from({ length: cur[i] }, () => '<i></i>').join('') + '</div><b>' + cur[i] + '</b>';
          col.classList.toggle('sel', held.from === i);
        });
        hand.querySelector('span').textContent = held.from >= 0 ? '1 塊' : '空的';
      }
      cur.forEach((_, i) => {
        const col = h('button', 'ml-bar'); col.type = 'button';
        col.addEventListener('click', () => {
          if (row._lock) return;
          if (held.from < 0) { if (cur[i] <= 0) { toast('這根沒有積木了。'); return; } cur[i]--; held.from = i; }
          else { cur[i]++; held.from = -1; }
          paint();
        });
        cols.push(col); row.appendChild(col);
      });
      bench.appendChild(hand); bench.appendChild(row);
      const go = btn('✔ 檢查', 'orange lab-go'); bench.appendChild(go);
      paint();
      go.addEventListener('click', () => {
        if (held.from >= 0) { toast('手上還有一塊積木，先放下去。'); return; }
        go.disabled = true; row._lock = true;
        const same = cur.every(x => x === cur[0]);
        const ok = same && Math.abs(cur[0] - realAvg) < 1e-9;
        const why = '總和 ' + hs.join('＋') + ' ＝ ' + total + '，平分成 ' + k + ' 份：' + total + ' ÷ ' + k + ' ＝ ' + (Number.isInteger(realAvg) ? realAvg : realAvg.toFixed(2)) + '。<br>平均就是把全部合起來再平分。';
        ctx.finish(ok, (ok ? '每根都一樣高了！' : same ? '每根一樣高，但積木總數變了？' : '還有高低不同的。') + '<br>' + why);
      });
    }
  };

  /* --- 9 剪拼面積：把平行四邊形剪拼成長方形 --- */
  function areaStation(kind) {
    return {
      title: kind === 'para' ? '剪拼工坊：平行四邊形' : '剪拼工坊：三角形',
      ask: kind === 'para' ? '沿著高，把平行四邊形多出來的直角三角形剪下來（在托盤裡），拖到另一邊的空位拼成長方形，再算出面積。' : '兩個一樣的三角形可以拼成平行四邊形。把另一個三角形拖過來拼好，再算出面積。',
      render(bench, ctx) {
        const base = ri(4, 9), hgt = ri(3, 6), off = ri(2, 3);
        const u = 34;
        const W = (base + off + 1) * u, H = (hgt + 2) * u;
        const svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'ml-geo' });
        const ox = u, oy = u;
        const X = c => ox + c * u, Y = r => oy + (hgt - r) * u;
        /* 方格底 */
        for (let c = 0; c <= base + off + 1; c++) svg.appendChild(s('line', { x1: X(c - 1) + u, y1: Y(hgt + 1) - u, x2: X(c - 1) + u, y2: Y(-1) + u, stroke: '#d7e3f4', 'stroke-width': 1 }));
        const placed = { ok: false };
        let piece, target, body;
        if (kind === 'para') {
          body = s('polygon', { points: [X(off) + ',' + Y(hgt), X(base + off) + ',' + Y(hgt), X(base) + ',' + Y(0), X(0) + ',' + Y(0)].join(' '), fill: '#90caf9', stroke: '#0d47a1', 'stroke-width': 3 });
          svg.appendChild(body);
          svg.appendChild(s('line', { x1: X(off), y1: Y(hgt), x2: X(off), y2: Y(0), stroke: '#0d47a1', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
          svg.appendChild(s('text', { x: X(off) + 4, y: (Y(hgt) + Y(0)) / 2, class: 'ml-lbl' }, '高 ' + hgt));
          svg.appendChild(s('text', { x: X(base / 2), y: Y(0) + 22, 'text-anchor': 'middle', class: 'ml-lbl' }, '底 ' + base));
          piece = s('polygon', { points: [X(off) + ',' + Y(hgt), X(off) + ',' + Y(0), X(0) + ',' + Y(0)].join(' '), fill: '#ffcc80', stroke: '#e65100', 'stroke-width': 3, class: 'ml-piece' });
          target = s('polygon', { points: [X(base + off) + ',' + Y(hgt), X(base + off) + ',' + Y(0), X(base) + ',' + Y(0)].join(' '), fill: 'rgba(255,255,255,.35)', stroke: '#e65100', 'stroke-width': 2, 'stroke-dasharray': '6 4', class: 'ml-slot' });
        } else {
          body = s('polygon', { points: [X(0) + ',' + Y(0), X(base) + ',' + Y(0), X(off) + ',' + Y(hgt)].join(' '), fill: '#90caf9', stroke: '#0d47a1', 'stroke-width': 3 });
          svg.appendChild(body);
          svg.appendChild(s('line', { x1: X(off), y1: Y(hgt), x2: X(off), y2: Y(0), stroke: '#0d47a1', 'stroke-width': 2, 'stroke-dasharray': '6 4' }));
          svg.appendChild(s('text', { x: X(off) + 4, y: (Y(hgt) + Y(0)) / 2 + 6, class: 'ml-lbl' }, '高 ' + hgt));
          svg.appendChild(s('text', { x: X(base / 2), y: Y(0) + 22, 'text-anchor': 'middle', class: 'ml-lbl' }, '底 ' + base));
          /* 另一個一樣的三角形：旋轉 180 度，放在旁邊當零件 */
          piece = s('polygon', { points: [X(off) + ',' + Y(hgt), X(base + off) + ',' + Y(hgt), X(base) + ',' + Y(0)].join(' '), fill: '#ffcc80', stroke: '#e65100', 'stroke-width': 3, class: 'ml-piece' });
          target = s('polygon', { points: [X(base) + ',' + Y(0), X(off) + ',' + Y(hgt), X(base + off) + ',' + Y(hgt)].join(' '), fill: 'rgba(255,255,255,.35)', stroke: '#e65100', 'stroke-width': 2, 'stroke-dasharray': '6 4', class: 'ml-slot' });
        }
        svg.appendChild(target);
        const wrap = h('div', 'ml-geo-wrap');
        wrap.appendChild(svg);
        const tray = h('div', 'ml-tray');
        const traySvg = s('svg', { viewBox: kind === 'para' ? X(0) - 6 + ' ' + (Y(hgt) - 6) + ' ' + (off * u + 12) + ' ' + (hgt * u + 12) : X(off) - 6 + ' ' + (Y(hgt) - 6) + ' ' + (base * u + 12) + ' ' + (hgt * u + 12), class: 'ml-tray-svg' });
        traySvg.appendChild(piece);
        tray.appendChild(h('div', 'ml-cap', kind === 'para' ? '剪下來的三角形' : '另一個一樣的三角形（轉過來）'));
        tray.appendChild(traySvg);
        wrap.appendChild(tray);
        bench.appendChild(wrap);
        const board = Board((item, t) => {
          if (t !== target) return;
          placed.ok = true;
          piece.classList.add('off');
          tray.hidden = true;
          target.remove();
          svg.appendChild(piece);
          piece.classList.remove('dd-item');
          piece.setAttribute('fill', '#ffcc80');
          ctx.ask('拼好了！看看拼成的圖形，算出原來圖形的面積。');
          answerPad(bench, '平方公分', v => {
            const area = kind === 'para' ? base * hgt : base * hgt / 2;
            const why = kind === 'para'
              ? '拼成的長方形，長是底 ' + base + '、寬是高 ' + hgt + '，面積 ' + base + '×' + hgt + ' ＝ <b>' + area + '</b> 平方公分。<br>平行四邊形面積 ＝ 底×高。'
              : '兩個一樣的三角形拼成平行四邊形，底 ' + base + '、高 ' + hgt + '，面積 ' + base + '×' + hgt + ' ＝ ' + base * hgt + '；一個三角形是一半：<b>' + area + '</b> 平方公分。<br>三角形面積 ＝ 底×高÷2。';
            ctx.finish(Math.abs(v - area) < 1e-9, why);
          });
        });
        board.item(piece);
        board.target(target, it => it === piece);
      }
    };
  }
  CH['u9-para'] = areaStation('para');
  CH['u9-tri'] = areaStation('tri');

  /* --- 10 展開圖：摺成柱體或錐體 --- */
  const SOLIDS = {
    cube: { name: '正方體', faces: [['正方形', 6]], verts: 8, edges: 12 },
    triprism: { name: '三角柱', faces: [['三角形', 2], ['長方形', 3]], verts: 6, edges: 9 },
    pentprism: { name: '五角柱', faces: [['五邊形', 2], ['長方形', 5]], verts: 10, edges: 15 },
    sqpyr: { name: '四角錐', faces: [['正方形', 1], ['三角形', 4]], verts: 5, edges: 8 },
    hexpyr: { name: '六角錐', faces: [['六邊形', 1], ['三角形', 6]], verts: 7, edges: 12 }
  };
  function shapeSvg(kind, size, fill) {
    const svg = s('svg', { viewBox: '0 0 60 60', class: 'ml-shape', width: size || 60, height: size || 60 });
    const f = fill || '#ffd180', st = '#5a3000';
    if (kind === '正方形' || kind === '長方形') svg.appendChild(s('rect', { x: kind === '正方形' ? 8 : 3, y: kind === '正方形' ? 8 : 15, width: kind === '正方形' ? 44 : 54, height: kind === '正方形' ? 44 : 30, fill: f, stroke: st, 'stroke-width': 3 }));
    else if (kind === '三角形') svg.appendChild(s('polygon', { points: '30,5 56,53 4,53', fill: f, stroke: st, 'stroke-width': 3 }));
    else if (kind === '五邊形') svg.appendChild(s('polygon', { points: '30,4 57,24 47,55 13,55 3,24', fill: f, stroke: st, 'stroke-width': 3 }));
    else if (kind === '六邊形') svg.appendChild(s('polygon', { points: '17,5 43,5 57,30 43,55 17,55 3,30', fill: f, stroke: st, 'stroke-width': 3 }));
    else if (kind === '圓形') svg.appendChild(s('circle', { cx: 30, cy: 30, r: 25, fill: f, stroke: st, 'stroke-width': 3 }));
    return svg;
  }
  /* 展開圖配置（格點座標，每格一種面） */
  const NETS = {
    cube: [['正方形', 1, 0], ['正方形', 0, 1], ['正方形', 1, 1], ['正方形', 2, 1], ['正方形', 3, 1], ['正方形', 1, 2]],
    triprism: [['長方形', 0, 1], ['長方形', 1, 1], ['長方形', 2, 1], ['三角形', 1, 0], ['三角形', 1, 2]],
    pentprism: [['長方形', 0, 1], ['長方形', 1, 1], ['長方形', 2, 1], ['長方形', 3, 1], ['長方形', 4, 1], ['五邊形', 2, 0], ['五邊形', 2, 2]],
    sqpyr: [['正方形', 1, 1], ['三角形', 1, 0], ['三角形', 0, 1], ['三角形', 2, 1], ['三角形', 1, 2]],
    hexpyr: [['六邊形', 1, 1], ['三角形', 1, 0], ['三角形', 0, 1], ['三角形', 2, 1], ['三角形', 0, 2], ['三角形', 2, 2], ['三角形', 1, 3]]
  };
  CH['u10-net'] = {
    title: '展開圖工坊：把面放上去',
    ask: '把右邊的面拖到展開圖的空格上（或先點面、再點空格），拼出指定的立體，再摺起來。',
    render(bench, ctx) {
      const id = pick(Object.keys(SOLIDS));
      const S = SOLIDS[id], net = NETS[id];
      const wrap = h('div', 'ml-net-wrap');
      const maxc = Math.max(...net.map(x => x[1])) + 1, maxr = Math.max(...net.map(x => x[2])) + 1;
      const board = h('div', 'ml-net');
      board.style.gridTemplateColumns = 'repeat(' + maxc + ', var(--ml-face))';
      board.style.gridTemplateRows = 'repeat(' + maxr + ', var(--ml-face))';
      const slots = [];
      net.forEach(([kind, c, r], i) => {
        const cell = h('div', 'ml-net-slot');
        cell.style.gridColumn = String(c + 1); cell.style.gridRow = String(r + 1);
        cell._kind = kind;
        if (i === 0) { cell.appendChild(shapeSvg(kind)); cell._fixed = true; cell.classList.add('fixed'); }
        slots.push(cell); board.appendChild(cell);
      });
      const bank = h('div', 'ml-bank');
      const need = net.slice(1).map(x => x[0]);
      const extras = shuffle(['圓形', '三角形', '正方形', '長方形', '五邊形', '六邊形'].filter(x => !need.includes(x) || true)).slice(0, 2);
      const pieces = shuffle(need.concat(extras).map((k, i) => ({ k, i })));
      pieces.forEach(p => { const el = h('div', 'ml-face-piece'); el.appendChild(shapeSvg(p.k)); el._kind = p.k; bank.appendChild(el); });
      const left = h('div', 'ml-net-left');
      left.appendChild(h('div', 'ml-goal', '要摺成：<b>' + S.name + '</b>'));
      left.appendChild(board);
      wrap.appendChild(left); wrap.appendChild(bank);
      bench.appendChild(wrap);
      const go = btn('📦 摺起來', 'orange lab-go'); go.disabled = true;
      bench.appendChild(go);
      function upd() { go.disabled = slots.some(x => !x._fixed && !x._piece); }
      const dd = Board((item, t) => {
        if (t === bank) { if (item._slot) { item._slot._piece = null; item._slot = null; } bank.appendChild(item); upd(); return; }
        if (t._fixed) return;
        if (t._piece && t._piece !== item) { const old = t._piece; old._slot = null; bank.appendChild(old); }
        if (item._slot) item._slot._piece = null;
        t.appendChild(item); t._piece = item; item._slot = t;
        upd();
      });
      bank.querySelectorAll('.ml-face-piece').forEach(p => dd.item(p));
      slots.forEach(sl => { if (!sl._fixed) dd.target(sl, it => it.classList.contains('ml-face-piece')); });
      dd.target(bank, it => it.classList.contains('ml-face-piece'));
      go.addEventListener('click', () => {
        go.disabled = true;
        board.classList.add('folding');
        const bad = slots.filter(x => !x._fixed && x._piece._kind !== x._kind);
        slots.forEach(x => { if (!x._fixed) x.classList.add(x._piece._kind === x._kind ? 'good' : 'bad'); if (x._piece) x._piece.classList.add('off'); });
        const desc = S.faces.map(([k, n]) => k + ' ' + n + ' 個').join('、');
        setTimeout(() => ctx.finish(!bad.length, (!bad.length ? '摺起來剛好是<b>' + S.name + '</b>！' : '有 ' + bad.length + ' 格放錯了面，摺不起來。') + '<br>' + S.name + '的面是：' + desc + '。'), 800);
      });
    }
  };

  /* --- 10 立體堆疊：數一數 --- */
  CH['u10-stack'] = {
    title: '積木倉庫：數頂點和邊',
    ask: '看看這個立體，點選答案：它有幾個頂點？',
    render(bench, ctx) {
      const n = ri(3, 8), prism = Math.random() < 0.5;
      const NAMES = { 3: '三', 4: '四', 5: '五', 6: '六', 7: '七', 8: '八' };
      const name = NAMES[n] + (prism ? '角柱' : '角錐');
      const svg = s('svg', { viewBox: '0 0 300 240', class: 'ml-solid' });
      const cx = 150, cy = prism ? 185 : 205, rx = 85, ry = 26;
      const pts = i => { const a = -Math.PI / 2 + i * 2 * Math.PI / n + 0.3; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; };
      const top = [];
      if (prism) {
        const dy = -110;
        for (let i = 0; i < n; i++) { const [x, y] = pts(i); top.push([x, y + dy]); }
        svg.appendChild(s('polygon', { points: top.map(p => p.join(',')).join(' '), fill: '#b3e5fc', stroke: '#01579b', 'stroke-width': 3 }));
      } else {
        top.push([cx, 25]);
      }
      const bot = []; for (let i = 0; i < n; i++) bot.push(pts(i));
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        if (prism) svg.appendChild(s('polygon', { points: [top[i], top[j], bot[j], bot[i]].map(p => p.join(',')).join(' '), fill: i % 2 ? '#81d4fa' : '#4fc3f7', stroke: '#01579b', 'stroke-width': 2, opacity: bot[i][1] > cy - 5 || bot[j][1] > cy - 5 ? 1 : .85 }));
        else svg.appendChild(s('polygon', { points: [top[0], bot[i], bot[j]].map(p => p.join(',')).join(' '), fill: i % 2 ? '#ffcc80' : '#ffb74d', stroke: '#e65100', 'stroke-width': 2 }));
      }
      svg.appendChild(s('polygon', { points: bot.map(p => p.join(',')).join(' '), fill: 'none', stroke: prism ? '#01579b' : '#e65100', 'stroke-width': 3 }));
      bench.appendChild(h('div', 'ml-goal', '這個立體是<b>' + name + '</b>'));
      bench.appendChild(svg);
      const V = prism ? 2 * n : n + 1, E = prism ? 3 * n : 2 * n, Fc = prism ? n + 2 : n + 1;
      const qs = [['頂點', V, '個'], ['邊', E, '條'], ['面', Fc, '個']];
      let qi = 0, wrong = 0;
      function askOne() {
        const [what, ans, unit] = qs[qi];
        ctx.ask('這個' + name + '有幾' + unit + what + '？');
        const opts = new Set([ans]);
        [ans + 1, ans - 1, ans + 2, ans + n, ans - 2].forEach(x => { if (opts.size < 4 && x > 0) opts.add(x); });
        const box = choose(bench, name + '有幾' + unit + what + '？', [...opts].map(x => ({ t: x + ' ' + unit, ok: x === ans })), o => {
          box.remove();
          if (!o.ok) wrong++;
          qi++;
          if (qi < qs.length) askOne();
          else ctx.finish(wrong === 0, (wrong ? '有 ' + wrong + ' 個數錯了。' : '全部數對了！') + '<br>' + name + '：頂點 ' + V + ' 個、邊 ' + E + ' 條、面 ' + Fc + ' 個。' +
            (prism ? '角柱：頂點＝底面邊數×2，邊＝底面邊數×3，面＝底面邊數＋2。' : '角錐：頂點＝底面邊數＋1，邊＝底面邊數×2，面＝底面邊數＋1。'));
        });
      }
      askOne();
    }
  };

  /* --- 魔王：從各站抽 --- */
  CH['boss-mix'] = null;

  /* ---------- 關卡 ---------- */
  const STATIONS = [
    { id: 'u6', tag: '第 6 單元', name: '分數披薩店', icon: '🍕', foe: { art: '👾', name: '分分怪' }, list: ['u6-add', 'u6-sub', 'u6-add'] },
    { id: 'u7', tag: '第 7 單元', name: '對稱魔法鏡', icon: '🦋', foe: { art: '🪞', name: '鏡鏡怪' }, list: ['u7-mirror', 'u7-punch', 'u7-mirror'] },
    { id: 'u8', tag: '第 8 單元', name: '運算軌道', icon: '🎢', foe: { art: '🤖', name: '亂算機器人' }, list: ['u8-order', 'u8-balance', 'u8-order'] },
    { id: 'u9', tag: '第 9 單元', name: '剪拼工坊', icon: '📐', foe: { art: '🦀', name: '剪刀蟹' }, list: ['u9-para', 'u9-tri', 'u9-para'] },
    { id: 'u10', tag: '第 10 單元', name: '立體摺紙城', icon: '📦', foe: { art: '🗿', name: '摺紙巨人' }, list: ['u10-net', 'u10-stack', 'u10-net'] },
    { id: 'boss', tag: '魔王', name: '期末魔王', icon: '🐲', foe: { art: '🐲', name: '期末魔王' }, boss: true, list: ['u6-sub', 'u7-punch', 'u8-order', 'u9-tri', 'u10-net'] }
  ];
  const byId = id => STATIONS.find(x => x.id === id);

  function unlocked(prog, i) { return i === 0 || !!prog.cleared[STATIONS[i - 1].id]; }
  function renderMap() {
    const prog = loadProg();
    const map = $('map'); map.innerHTML = '';
    const path = h('div', 'lab-path');
    STATIONS.forEach((st, i) => {
      const open = unlocked(prog, i), done = !!prog.cleared[st.id], here = open && !done;
      const node = h('button', 'lab-node px' + (st.boss ? ' boss' : '') + (open ? '' : ' locked') + (done ? ' done' : '') + (here ? ' here' : ''));
      node.type = 'button'; node.dataset.station = st.id;
      node.innerHTML = '<span class="lab-node-icon">' + (open ? st.icon : '🔒') + '</span><span class="lab-node-tag">' + st.tag + '</span><span class="lab-node-name">' + st.name + '</span>' +
        '<span class="lab-node-state">' + (done ? '✅ 已通關' : open ? (st.boss ? '挑戰魔王！' : '出發！') : '先過前一站') + '</span>' + (here ? '<span class="lab-me-pin" aria-hidden="true">🧑‍🎓</span>' : '');
      node.addEventListener('click', () => { if (!open) { toast('先打倒前一站的怪物，這裡才會打開。'); return; } startStage(st); });
      path.appendChild(node);
      if (i < STATIONS.length - 1) path.appendChild(h('div', 'lab-road' + (prog.cleared[st.id] ? ' walked' : ''), '<i></i><i></i><i></i>'));
    });
    map.appendChild(path);
    const n = prog.returning.length;
    const rn = $('returningNote'); rn.hidden = !n;
    rn.innerHTML = n ? '👾 有 ' + n + ' 個回來的挑戰躲在魔王關，等你再打一次！' : '';
  }

  let run = null;
  function showScreen(id) {
    ['mapScreen', 'stageScreen'].forEach(x => $(x).classList.toggle('active', x === id));
    $('backBtn').textContent = id === 'mapScreen' ? '⬅ 回互動專區' : '⬅ 回地圖';
    $('topTitle').textContent = id === 'mapScreen' ? '🔢 數學冒險島（試玩版）' : '🔢 ' + run.st.tag + ' ' + run.st.name;
    root.scrollTo(0, 0);
  }
  function startStage(st) {
    const prog = loadProg();
    const queue = st.list.map(id => ({ id, w: 1, back: false }));
    if (st.boss) prog.returning.slice(0, 3).forEach(r => { if (CH[r]) queue.splice(1 + Math.floor(Math.random() * queue.length), 0, { id: r, w: 1, back: true }); });
    run = { st, queue, hearts: 3, energy: 0, max: 0, bag: {}, log: [] };
    run.max = hp();
    $('foeArt').textContent = st.foe.art; $('foeName').textContent = st.foe.name;
    $('foe').classList.toggle('boss', !!st.boss);
    showScreen('stageScreen'); hud(); next();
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
      const foe = $('foe'); foe.classList.remove('hit', 'heal', 'laugh'); void foe.offsetWidth; foe.classList.add(kind);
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
    const c = CH[q.id];
    $('taskTitle').textContent = c.title;
    $('taskBadge').hidden = !q.back;
    const bench = $('bench'); bench.innerHTML = ''; bench.className = 'lab-bench ch-' + q.id;
    let finished = false;
    const ctx = {
      bag: run.bag,
      ask(t) { $('taskAsk').textContent = t; },
      penalty(msg) {
        if (finished) return;
        run.hearts--; run.energy = 0; hud('laugh');
        if (run.hearts <= 0) { finished = true; rest(msg); return; }
        modal('<h3>小心！</h3><p>' + msg + '</p><p class="lab-m-small">少了一顆愛心。</p>', [{ label: '知道了', value: 1 }]);
      },
      finish(ok, why) { if (finished) return; finished = true; run.log.push({ id: q.id, ok }); settle(q, ok, why); }
    };
    ctx.ask(c.ask);
    c.render(bench, ctx);
    bench.dataset.ch = q.id;
  }
  async function settle(q, ok, why) {
    const prog = loadProg();
    let burst = false;
    run.queue.shift();
    if (ok) {
      run.lastDmg = q.w; run.energy++;
      if (run.energy >= 3) { run.energy = 0; burst = true; if (run.hearts < 3) run.hearts++; }
      hud('hit');
      if (q.back && run.st.boss) { prog.returning = prog.returning.filter(r => r !== q.id); saveProg(prog); }
      await wait(400);
      await modal('<h3>✅ 成功！</h3><p>' + why + '</p>' + (burst ? '<p class="lab-burst">⚡ 連擊能量滿了！' + (run.hearts >= 3 ? '愛心是滿的，太厲害了！' : '補回一顆愛心 ❤️') + '</p>' : '') +
        '<p class="lab-m-small">' + run.st.foe.name + '受到 ' + q.w + ' 點傷害！</p>', [{ label: '繼續 ▶', value: 1 }]);
      next(); return;
    }
    run.hearts--; run.energy = 0;
    const before = q.w; q.w = Math.min(3, q.w + 1); run.lastHeal = q.w - before;
    q.back = true; run.queue.push(q);
    if (!run.st.boss && prog.returning.indexOf(q.id) < 0) { prog.returning.push(q.id); saveProg(prog); }
    hud('heal');
    await wait(400);
    if (run.hearts <= 0) { rest(why); return; }
    await modal('<h3>差一點！看看為什麼</h3><p>' + why + '</p><p class="lab-m-small">這個挑戰等一下會再出現一次！</p>', [{ label: '繼續 ▶', value: 1 }]);
    next();
  }
  async function rest(why) {
    const v = await modal('<h3>💤 愛心用完了，休息一下</h3><p>' + why + '</p><p class="lab-m-small">沒關係，多試幾次就會了。</p>', [{ label: '🔁 重新挑戰這一站', value: 'again', cls: 'orange' }, { label: '⬅ 回地圖', value: 'map', cls: 'wood' }]);
    if (v === 'again') startStage(run.st); else toMap();
  }
  async function win() {
    const prog = loadProg();
    prog.cleared[run.st.id] = 1;
    if (run.st.boss) prog.returning = [];
    saveProg(prog);
    $('foe').classList.add('down'); burstConfetti();
    await wait(600);
    const idx = STATIONS.indexOf(run.st), nextSt = STATIONS[idx + 1];
    await modal(run.st.boss ? '<h3>🏆 打倒期末魔王了！</h3><p>你用披薩、對稱鏡、運算軌道、剪拼和展開圖，把第 6～10 單元都闖過了！</p>'
      : '<h3>🎉 打倒' + run.st.foe.name + '了！</h3><p>' + (nextSt ? '下一站「' + nextSt.name + '」打開了。' : '') + '</p>', [{ label: '回地圖', value: 1, cls: 'orange' }]);
    $('foe').classList.remove('down');
    toMap();
  }
  function burstConfetti() {
    const box = h('div', 'lab-confetti');
    for (let i = 0; i < 30; i++) { const c = h('i'); c.style.left = Math.random() * 100 + '%'; c.style.animationDelay = Math.random() * .4 + 's'; c.style.background = pick(['#ffcf3f', '#ff6fa8', '#1fae9a', '#3b6fd8', '#8a4fc0']); box.appendChild(c); }
    doc.body.appendChild(box); setTimeout(() => box.remove(), 2200);
  }
  function toMap() { run = null; $('overlay').hidden = true; showScreen('mapScreen'); renderMap(); }
  /* 返回鍵：地圖 → 互動專區；關卡 → 地圖（只往上一層） */
  $('backBtn').addEventListener('click', async () => {
    if (!run) { root.location.href = '../interactive/'; return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>', [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續玩', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  doc.addEventListener('el-auth', () => { if (!run) renderMap(); });
  renderMap();
  root.MathLab = { STATIONS, CH, start: id => startStage(byId(id)), map: toMap, run: () => run, lcm, gcd };
})(window);
