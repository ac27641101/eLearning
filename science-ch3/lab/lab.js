/* 水溶液實驗室（試玩版）。第 3 單元的互動實驗冒險。
   內容只取自 ../data.js 已有的事實。這一頁不讀也不寫星星分數，
   自己的進度只放在 localStorage 的 lab-proto: 開頭。 */
(function (root) {
  'use strict';

  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const KEY = 'lab-proto:';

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

  /* ---------- 儲存（只用 lab-proto:） ---------- */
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

  /* ---------- 音效（小小的 WebAudio，和其他頁的音色一樣） ---------- */
  const Sound = (() => {
    let ctx = null;
    let muted = false;
    try { muted = (store() && store().getItem(KEY + 'muted')) === '1'; } catch (e) { muted = false; }
    function ensure() {
      if (!ctx) {
        const AC = root.AudioContext || root.webkitAudioContext;
        if (!AC) return null;
        try { ctx = new AC(); } catch (e) { return null; }
      }
      if (ctx.state === 'suspended') ctx.resume();
      return ctx;
    }
    function tone(freq, start, dur, type, vol) {
      if (muted) return;
      const c = ensure();
      if (!c) return;
      const t = c.currentTime + start;
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'square';
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(.0001, t);
      g.gain.exponentialRampToValueAtTime(vol || .1, t + .01);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      o.connect(g).connect(c.destination);
      o.start(t);
      o.stop(t + dur + .02);
    }
    return {
      get muted() { return muted; },
      toggle() {
        muted = !muted;
        try { store() && store().setItem(KEY + 'muted', muted ? '1' : '0'); } catch (e) { /* 略 */ }
        return muted;
      },
      click() { tone(880, 0, .05, 'square', .06); },
      drip() { tone(1200, 0, .06, 'sine', .12); tone(900, .05, .08, 'sine', .08); },
      ding() { tone(1046, 0, .2, 'triangle', .18); tone(784, .15, .35, 'triangle', .18); },
      hit() { tone(330, 0, .08, 'square', .12); tone(220, .06, .15, 'sawtooth', .1); },
      bad() { tone(200, 0, .25, 'sawtooth', .08); tone(150, .12, .3, 'sawtooth', .08); },
      zap() { [660, 880, 1320].forEach((f, i) => tone(f, i * .05, .12, 'square', .07)); },
      win() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * .11, .2, 'square', .08)); }
    };
  })();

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
      const row = h('div', 'lab-m-btns');
      buttons.forEach(b => {
        const btn = h('button', 'px-btn ' + (b.cls || ''), b.label);
        btn.type = 'button';
        btn.addEventListener('click', () => {
          Sound.click();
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
      targets.forEach(t => {
        if (!ok(item, t)) return;
        const r = t.getBoundingClientRect();
        if (x >= r.left - 10 && x <= r.right + 10 && y >= r.top - 10 && y <= r.bottom + 10) {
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
          /* 同一根手指已經在拖這個東西：不重複開始 */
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
            /* iPad 拖曳結束時偶爾送 pointercancel 而不是 pointerup：
               放開的位置如果就在可以放的地方，一樣算放下去。 */
            let x = ev.clientX;
            let y = ev.clientY;
            if (cancelled && d.moved && !hit(x, y, el)) { x = d.lx; y = d.ly; }
            if (d.moved) {
              const t = hit(x, y, el);
              if (t) onDrop(el, t);
            } else if (!cancelled) {
              if (targets.has(el) && tapTarget(el)) return;
              Sound.click();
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
          if (inner && inner !== el && el.contains(inner)) return;
          tapTarget(el);
        });
      },
      clear() { select(null); },
      refresh: mark
    };
  }

  /* 從幾個選項選一個結論。選項順序打亂、外觀一樣。 */
  function choose(el, question, opts, cb) {
    const box = h('div', 'lab-choose');
    box.appendChild(h('p', 'lab-q', question));
    const grid = h('div', 'lab-opts');
    shuffle(opts).forEach(o => {
      const b = h('button', 'px-btn stone lab-opt', o.t);
      b.type = 'button';
      b.addEventListener('click', () => {
        Sound.click();
        grid.querySelectorAll('button').forEach(x => { x.disabled = true; });
        cb(o);
      });
      grid.appendChild(b);
    });
    box.appendChild(grid);
    el.appendChild(box);
    box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    return box;
  }

  function btn(label, cls) {
    const b = h('button', 'px-btn ' + (cls || ''), label);
    b.type = 'button';
    return b;
  }

  /* ---------- 科學事實（都來自 ../data.js 的題目解說與分類） ---------- */
  /* 酸鹼：u2l1 分類、u2l3、u4l3（檸檬汁）、u3l4（鹼性的肥皂水） */
  const ACID = {
    '白醋': 'acid', '檸檬汁': 'acid',
    '糖水': 'neutral', '食鹽水': 'neutral',
    '小蘇打水': 'base', '肥皂水': 'base'
  };
  /* 導電：u3l2、u3l3、u3l4（汽水、肥皂水）、u4l4（砂糖） */
  const CONDUCT = {
    '白醋': true, '食鹽水': true, '小蘇打水': true, '肥皂水': true, '汽水': true,
    '糖水': false, '砂糖（乾的）': false
  };
  const NATURE = { acid: '酸性', neutral: '中性', base: '鹼性' };
  /* 石蕊試紙：酸性讓藍色試紙變紅；鹼性讓紅色試紙變藍；中性都不變（課本 p.83） */
  function litmus(nature, paper) {
    if (paper === 'blue' && nature === 'acid') return 'red';
    if (paper === 'red' && nature === 'base') return 'blue';
    return paper;
  }
  /* 紫色高麗菜汁：酸性紅色系、中性紫色系、鹼性藍綠色系（課本 p.89） */
  const CABBAGE = { acid: '紅色系', neutral: '紫色系', base: '藍綠色系' };
  const PAPER = { red: '紅色', blue: '藍色' };
  const CODES = ['甲', '乙', '丙', '丁'];

  /* ======================================================
     挑戰：每個挑戰 render(bench, ctx)；ctx.finish(對不對, 解說)。
     ====================================================== */
  const CH = {};

  /* --- 3-1 秤一秤：溶解前後的總重量（課本 p.74–76） --- */
  CH['u1-scale'] = {
    title: '秤一秤：溶解前後',
    ask: '先讓電子秤準備好，把燒杯和食鹽一起放上去秤。',
    render(bench, ctx) {
      let zeroed = false;
      let phase = 'before';
      let before = null;
      const OFFSET = 5;
      const wrap = h('div', 'lab-scale-lab');
      const table = h('div', 'lab-table');
      table.appendChild(h('div', 'lab-table-label', '實驗桌'));
      const scale = h('div', 'lab-scale');
      const plate = h('div', 'lab-plate');
      const screen = h('div', 'lab-scale-screen', String(OFFSET));
      const unit = h('span', 'lab-scale-unit', '公克重');
      const zero = btn('歸零', 'stone lab-zero');
      const disp = h('div', 'lab-scale-disp');
      disp.appendChild(screen);
      disp.appendChild(unit);
      scale.appendChild(plate);
      scale.appendChild(disp);
      scale.appendChild(zero);
      const note = h('div', 'lab-notebook', '<b>📒 實驗紀錄</b><div>溶解前：<span data-k="b">？</span></div><div>溶解後：<span data-k="a">？</span></div>');

      const beaker = h('div', 'lab-thing lab-beaker-thing', '<div class="lab-beaker"><div class="liq water"></div><div class="grains"></div></div><span>燒杯＋水</span>');
      const salt = h('div', 'lab-thing lab-salt-thing', '<div class="lab-paper"><i></i><i></i><i></i><i></i><i></i></div><span>食鹽＋紙</span>');
      beaker.dataset.w = '208';
      salt.dataset.w = '16';
      table.appendChild(beaker);
      table.appendChild(salt);
      const stirBar = h('div', 'lab-mini-bar', '<span></span><b>溶解進度</b>');
      stirBar.hidden = true;

      wrap.appendChild(scale);
      wrap.appendChild(table);
      wrap.appendChild(note);
      bench.appendChild(wrap);
      bench.appendChild(stirBar);

      function reading() {
        let w = zeroed ? 0 : OFFSET;
        const on = plate.querySelectorAll('.lab-thing');
        on.forEach(t => { w += Number(t.dataset.w); });
        /* 溶解後食鹽在燒杯裡，只放一樣上去的數字沒有意義，要兩樣一起秤 */
        screen.textContent = phase === 'after' && on.length === 1 ? '- -' : String(w);
        return w;
      }
      zero.addEventListener('click', () => {
        Sound.click();
        if (plate.querySelector('.lab-thing')) { toast('先把東西拿下來，再歸零。'); return; }
        zeroed = true;
        reading();
        zero.disabled = true;
        screen.classList.add('flash');
        setTimeout(() => screen.classList.remove('flash'), 400);
      });

      const board = Board((item, target) => {
        if (target === plate) {
          if (!zeroed) {
            Sound.bad();
            toast('咦？秤上什麼都沒放，卻顯示 ' + OFFSET + '。先按「歸零」，量出來才正確。〔課本 p.74〕', 3400);
            zero.classList.add('wiggle');
            setTimeout(() => zero.classList.remove('wiggle'), 700);
            return;
          }
          Sound.click();
          plate.appendChild(item);
          const w = reading();
          if (plate.querySelectorAll('.lab-thing').length === 2) weighed(w);
          return;
        }
        if (target === beaker && item === salt && phase === 'pour') {
          Sound.drip();
          salt.querySelector('.lab-paper').classList.add('empty');
          salt.dataset.w = '16';
          beaker.dataset.w = '208';
          beaker.querySelector('.grains').classList.add('show');
          salt.querySelector('span').textContent = '紙';
          beaker.querySelector('span').textContent = '燒杯＋食鹽水';
          beaker.querySelector('.lab-beaker').appendChild(h('div', 'lab-spoon', '🥄'));
          phase = 'stir';
          ctx.ask('用手指在燒杯上畫圈圈攪拌，直到食鹽完全溶解。');
          beaker.classList.add('off', 'stirring');
          salt.classList.add('off');
          stirBar.hidden = false;
          return;
        }
        if (target === table) {
          table.appendChild(item);
          reading();
        }
      });
      board.item(beaker);
      board.item(salt);
      board.target(plate, () => phase === 'before' || phase === 'after');
      board.target(beaker, it => it === salt && phase === 'pour');
      board.target(table, it => it.parentNode !== table && phase !== 'stir');

      function weighed(w) {
        if (phase === 'before') {
          before = w;
          note.querySelector('[data-k=b]').textContent = w + ' 公克重';
          Sound.ding();
          phase = 'busy';
          setTimeout(() => {
            table.appendChild(beaker);
            table.appendChild(salt);
            reading();
            phase = 'pour';
            ctx.ask('記好了！把食鹽拖進燒杯的水裡。');
          }, 900);
        } else if (phase === 'after') {
          note.querySelector('[data-k=a]').textContent = w + ' 公克重';
          Sound.ding();
          phase = 'done';
          beaker.classList.add('off');
          salt.classList.add('off');
          ctx.ask('看看紀錄本，做出結論。');
          choose(bench, '溶解前和溶解後，總重量怎麼變？', [
            { t: '一樣重', ok: true },
            { t: '變輕了', ok: false },
            { t: '變重了', ok: false }
          ], o => ctx.finish(o.ok,
            '溶解前 208＋16＝' + before + '，溶解後還是 ' + w + '。食鹽溶在水裡看不見了，但還在水裡，所以<b>溶解前後總重量不變</b>。〔課本 p.74–76〕'));
        }
      }

      /* 攪拌：手指在燒杯上畫圈（也可以一直點） */
      let stir = 0;
      let last = null;
      function addStir(n) {
        if (phase !== 'stir') return;
        stir = Math.min(100, stir + n);
        stirBar.firstChild.style.width = stir + '%';
        beaker.querySelector('.grains').style.opacity = String(1 - stir / 100);
        if (stir >= 100) {
          phase = 'after';
          Sound.ding();
          beaker.classList.remove('off', 'stirring');
          salt.classList.remove('off');
          beaker.querySelector('.grains').classList.remove('show');
          const sp = beaker.querySelector('.lab-spoon');
          if (sp) sp.remove();
          stirBar.hidden = true;
          ctx.ask('溶解了！把燒杯和紙一起放回電子秤。');
        }
      }
      beaker.addEventListener('pointerdown', e => { if (phase === 'stir') { last = [e.clientX, e.clientY]; addStir(4); } });
      beaker.addEventListener('pointermove', e => {
        if (phase !== 'stir' || !last) return;
        const d = Math.hypot(e.clientX - last[0], e.clientY - last[1]);
        last = [e.clientX, e.clientY];
        addStir(d / 6);
        const sp = beaker.querySelector('.lab-spoon');
        if (sp) {
          const r = beaker.querySelector('.lab-beaker').getBoundingClientRect();
          sp.style.left = Math.max(0, Math.min(r.width - 24, e.clientX - r.left - 12)) + 'px';
          sp.style.top = Math.max(0, Math.min(r.height - 30, e.clientY - r.top - 20)) + 'px';
        }
      });
      beaker.addEventListener('pointerup', () => { last = null; });
    }
  };

  /* --- 3-1 貼標籤：溶質與溶劑（課本 p.79） --- */
  CH['u1-label'] = {
    title: '貼標籤：溶質和溶劑',
    ask: '把「溶質」「溶劑」標籤拖到正確的位置。',
    render(bench, ctx) {
      const pairs = [
        { sol: '食鹽水', parts: [{ t: '食鹽', em: '🧂', ans: '溶質' }, { t: '水', em: '💧', ans: '溶劑' }] },
        { sol: '氣泡水', parts: [{ t: '二氧化碳（氣體）', em: '🫧', ans: '溶質' }, { t: '水', em: '💧', ans: '溶劑' }] }
      ];
      const area = h('div', 'lab-label-area');
      const slots = [];
      shuffle(pairs).forEach(p => {
        const card = h('div', 'lab-sol-card px');
        card.appendChild(h('div', 'lab-sol-name', p.sol));
        const row = h('div', 'lab-sol-parts');
        shuffle(p.parts).forEach(part => {
          const slot = h('div', 'lab-part', '<div class="lab-part-em">' + part.em + '</div><div class="lab-part-t">' + part.t + '</div><div class="lab-part-tag">拖標籤到這裡</div>');
          slot._ans = part.ans;
          slot._t = part.t;
          slot._sol = p.sol;
          slots.push(slot);
          row.appendChild(slot);
        });
        card.appendChild(row);
        area.appendChild(card);
      });
      const bank = h('div', 'lab-tag-bank');
      ['溶質', '溶質', '溶劑', '溶劑'].forEach(t => {
        const tag = h('div', 'lab-tag', t);
        tag._t = t;
        bank.appendChild(tag);
      });
      bench.appendChild(area);
      bench.appendChild(bank);
      const go = btn('✔ 貼好了', 'orange lab-go');
      go.disabled = true;
      bench.appendChild(go);

      const board = Board((tag, slot) => {
        Sound.click();
        const old = slot._tag;
        if (old) bank.appendChild(old);
        if (tag._slot) tag._slot._tag = null;
        slot._tag = tag;
        tag._slot = slot;
        slot.querySelector('.lab-part-tag').textContent = '';
        slot.querySelector('.lab-part-tag').appendChild(tag);
        slots.forEach(s => { if (!s._tag) s.querySelector('.lab-part-tag').textContent = '拖標籤到這裡'; });
        go.disabled = slots.some(s => !s._tag);
      });
      bank.querySelectorAll('.lab-tag').forEach(t => board.item(t));
      slots.forEach(s => board.target(s, it => it.classList.contains('lab-tag')));
      go.addEventListener('click', () => {
        go.disabled = true;
        bank.querySelectorAll('.lab-tag').forEach(t => t.classList.add('off'));
        slots.forEach(s => s._tag.classList.add('off'));
        const wrong = slots.filter(s => s._tag._t !== s._ans);
        ctx.finish(!wrong.length,
          (wrong.length ? wrong.map(s => s._sol + '裡的「' + s._t + '」是' + s._ans).join('；') + '。<br>' : '') +
          '<b>被溶解的物質是溶質，用來溶解的水是溶劑。</b>溶質可以是固體（食鹽）、液體或氣體（二氧化碳）。〔課本 p.79〕');
      });
    }
  };

  /* --- 3-1 蒸發比賽：淺盤 vs 深杯子（課本 p.77） --- */
  CH['u1-evap'] = {
    title: '蒸發比賽：取回食鹽',
    ask: '把食鹽水倒進兩個容器，再放到太陽下晒，看哪一個先晒乾。',
    render(bench, ctx) {
      const area = h('div', 'lab-evap');
      const sun = h('div', 'lab-sun', '☀️');
      area.appendChild(sun);
      const row = h('div', 'lab-evap-row');
      const kinds = shuffle([
        { id: 'dish', name: '較大的淺盤', speed: 1 },
        { id: 'cup', name: '深杯子', speed: .42 }
      ]);
      const boxes = kinds.map(k => {
        const box = h('div', 'lab-cont lab-cont-' + k.id, '<div class="lab-cont-body"><div class="liq salt"></div><div class="crystals"></div></div><span>' + k.name + '</span><div class="lab-meter" aria-hidden="true"><i></i></div><small class="lab-meter-t">還沒倒</small>');
        box._k = k;
        box._lv = 0;
        row.appendChild(box);
        return box;
      });
      const jug = h('div', 'lab-thing lab-jug', '<div class="lab-jug-art">🫗</div><span>食鹽水</span>');
      area.appendChild(row);
      area.appendChild(jug);
      bench.appendChild(area);
      const go = btn('☀️ 放到太陽下晒', 'orange lab-go');
      go.disabled = true;
      bench.appendChild(go);
      const board = Board((item, box) => {
        Sound.drip();
        box._lv = 100;
        box.querySelector('.liq').style.height = '';
        box.classList.add('filled');
        box.querySelector('.lab-meter i').style.width = '100%';
        box.querySelector('.lab-meter-t').textContent = '水量 100%';
        go.disabled = boxes.some(b => !b._lv);
        if (!go.disabled) ctx.ask('兩個都倒好了，一樣多。放到太陽下晒吧！');
      });
      board.item(jug);
      boxes.forEach(b => board.target(b, () => !b._lv));
      go.addEventListener('click', async () => {
        go.disabled = true;
        jug.classList.add('off');
        sun.classList.add('shine');
        ctx.ask('晒呀晒……仔細看水位。');
        const steps = 40;
        let doneName = null;
        for (let i = 1; i <= steps; i++) {
          await wait(70);
          boxes.forEach(b => {
            const lv = Math.max(0, 100 - (i / steps) * 100 / .9 * b._k.speed);
            b.querySelector('.liq').style.height = lv + '%';
            b.querySelector('.lab-meter i').style.width = lv + '%';
            b.querySelector('.lab-meter-t').textContent = lv > 0 ? '水量 ' + Math.round(lv) + '%' : '晒乾了，留下食鹽';
            if (lv <= 0 && !b.classList.contains('dry')) {
              b.classList.add('dry');
              if (!doneName) doneName = b._k.name;
            }
          });
        }
        sun.classList.remove('shine');
        Sound.ding();
        ctx.ask('晒完一段時間了，比一比。');
        choose(bench, '哪一個容器的食鹽水先晒乾、留下食鹽？', [
          { t: '較大的淺盤', ok: true },
          { t: '深杯子', ok: false },
          { t: '兩個一樣快', ok: false }
        ], o => ctx.finish(o.ok,
          '較大的淺盤讓食鹽水和空氣接觸的面積變大，<b>蒸發比較快</b>。臺南的鹽田也是日晒讓海水的水分蒸發來製鹽。〔課本 p.77〕'));
      });
    }
  };

  /* --- 3-1 蒸發後留下什麼（課本 p.78 結果表） --- */
  const RESIDUE = {
    '食鹽水': { cls: 'grain', look: '白色的顆粒' },
    '砂糖水': { cls: 'caramel', look: '黃褐色的焦糖' },
    '小蘇打水': { cls: 'powder', look: '白色的粉末' }
  };
  CH['u1-residue'] = {
    title: '神祕瓶子：蒸發後留下什麼？',
    ask: '把每個瓶子拖到一片玻璃片上，滴一滴，再讓水分蒸發。',
    render(bench, ctx) {
      const names = Object.keys(RESIDUE);
      const bottles = shuffle(names).map((n, i) => ({ code: CODES[i], name: n }));
      const top = h('div', 'lab-bottle-row');
      const bEls = bottles.map(b => {
        const el = h('div', 'lab-thing lab-bottle', '<div class="lab-bottle-art"><b>' + b.code + '</b></div><span>' + b.code + ' 瓶</span>');
        el._b = b;
        top.appendChild(el);
        return el;
      });
      const slides = h('div', 'lab-slide-row');
      const sEls = [0, 1, 2].map(i => {
        const s = h('div', 'lab-slide', '<div class="lab-glass"><div class="drop"></div><div class="res"></div></div><div class="lab-slide-cap">玻璃片 ' + (i + 1) + '</div><div class="lab-slide-tag">名字放這裡</div>');
        slides.appendChild(s);
        return s;
      });
      bench.appendChild(top);
      bench.appendChild(slides);
      const go = btn('💨 讓水分蒸發', 'orange lab-go');
      go.disabled = true;
      bench.appendChild(go);
      const bank = h('div', 'lab-tag-bank');
      let phase = 'drop';
      const board = Board((item, s) => {
        if (phase === 'drop') {
          if (!item._b || item.classList.contains('used')) return;
          /* 這片玻璃片已經滴過了：改滴到下一片空的，這瓶不會白白被跳過 */
          if (s._b) {
            const empty = sEls.find(x => !x._b);
            if (!empty) return;
            s = empty;
          }
          Sound.drip();
          s._b = item._b;
          s.querySelector('.drop').classList.add('show');
          s.querySelector('.lab-slide-cap').textContent = '滴了' + item._b.code + '瓶';
          item.classList.add('off', 'used');
          go.disabled = sEls.some(x => !x._b);
          if (!go.disabled) ctx.ask('三片都滴好了！讓水分蒸發吧。');
        } else {
          Sound.click();
          if (s._tag) bank.appendChild(s._tag);
          if (item._slide) item._slide._tag = null;
          s._tag = item;
          item._slide = s;
          const holder = s.querySelector('.lab-slide-tag');
          holder.textContent = '';
          holder.appendChild(item);
          sEls.forEach(x => { if (!x._tag) x.querySelector('.lab-slide-tag').textContent = '名字放這裡'; });
          check.disabled = sEls.some(x => !x._tag);
        }
      });
      bEls.forEach(b => board.item(b));
      sEls.forEach(s => board.target(s, it => (phase === 'drop'
        ? it.classList.contains('lab-bottle') && !it.classList.contains('used') && (!s._b || sEls.some(x => !x._b))
        : it.classList.contains('lab-tag'))));
      const check = btn('✔ 確認', 'orange lab-go');
      go.addEventListener('click', async () => {
        go.disabled = true;
        ctx.ask('水分慢慢蒸發……');
        sEls.forEach(s => s.querySelector('.drop').classList.add('dry'));
        await wait(1400);
        sEls.forEach(s => {
          const r = RESIDUE[s._b.name];
          s.querySelector('.res').className = 'res ' + r.cls;
          s.querySelector('.lab-slide-cap').innerHTML = s._b.code + '瓶：' + r.look;
        });
        Sound.ding();
        phase = 'name';
        go.remove();
        ctx.ask('觀察留下的東西，把名字卡拖到對的玻璃片下面。');
        shuffle(names).forEach(n => {
          const t = h('div', 'lab-tag', n);
          t._t = n;
          bank.appendChild(t);
          board.item(t);
        });
        bench.appendChild(bank);
        check.disabled = true;
        bench.appendChild(check);
      });
      check.addEventListener('click', () => {
        check.disabled = true;
        bench.querySelectorAll('.lab-tag').forEach(t => t.classList.add('off'));
        const wrong = sEls.filter(s => s._tag._t !== s._b.name);
        const lines = sEls.map(s => s._b.code + '瓶留下' + RESIDUE[s._b.name].look + '，是<b>' + s._b.name + '</b>').join('<br>');
        ctx.finish(!wrong.length, lines + '<br>食鹽水留下白色顆粒、砂糖水留下黃褐色焦糖、小蘇打水留下白色粉末。〔課本 p.78〕');
      });
    }
  };

  /* --- 3-2 石蕊試紙偵探 --- */
  function threeMystery() {
    return shuffle([
      pick(['白醋', '檸檬汁']),
      pick(['糖水', '食鹽水']),
      pick(['小蘇打水', '肥皂水'])
    ]).map((n, i) => ({ code: CODES[i], name: n, nature: ACID[n], obs: {} }));
  }
  function sortTrays(bench, board, onChange) {
    const row = h('div', 'lab-trays');
    const trays = ['acid', 'neutral', 'base'].map(k => {
      const t = h('div', 'lab-tray', '<div class="lab-tray-name">' + NATURE[k] + '</div><div class="lab-tray-in"></div>');
      t._k = k;
      row.appendChild(t);
      return t;
    });
    bench.appendChild(row);
    return trays;
  }
  function mysteryLab(bench, ctx, mode) {
    const subs = threeMystery();
    const shelf = h('div', 'lab-bottle-row');
    const bEls = subs.map(s => {
      const art = mode === 'litmus'
        ? '<div class="lab-bottle-art"><b>' + s.code + '</b></div>'
        : '<div class="lab-tube"><div class="liq clear"></div></div>';
      const el = h('div', 'lab-thing lab-bottle lab-sub', art + '<span>' + s.code + (mode === 'litmus' ? '瓶' : '試管') + '</span><div class="lab-obs"></div>');
      el._s = s;
      shelf.appendChild(el);
      return el;
    });
    const tools = h('div', 'lab-tools');
    let toolEls;
    if (mode === 'litmus') {
      toolEls = [
        h('div', 'lab-thing lab-tool', '<div class="lab-strip red"></div><span>紅色石蕊試紙</span>'),
        h('div', 'lab-thing lab-tool', '<div class="lab-strip blue"></div><span>藍色石蕊試紙</span>')
      ];
      toolEls[0]._paper = 'red';
      toolEls[1]._paper = 'blue';
    } else {
      toolEls = [h('div', 'lab-thing lab-tool', '<div class="lab-dropper cabbage"></div><span>紫色高麗菜汁</span>')];
      toolEls[0]._paper = 'cabbage';
    }
    toolEls.forEach(t => tools.appendChild(t));
    bench.appendChild(tools);
    bench.appendChild(shelf);
    let trays = null;
    const check = btn('✔ 分類好了', 'orange lab-go');
    check.disabled = true;

    const board = Board((item, target) => {
      if (item._paper) {
        const s = target._s;
        if (item._paper === 'cabbage') {
          if (s.obs.cabbage) { toast('已經滴過了，看看試管的顏色。'); return; }
          Sound.drip();
          s.obs.cabbage = CABBAGE[s.nature];
          const liq = target.querySelector('.liq');
          liq.className = 'liq cab-' + s.nature;
          target.querySelector('.lab-obs').innerHTML = '<i class="sw cab-' + s.nature + '"></i>' + (s.nature === 'neutral' ? '維持' : '變成') + s.obs.cabbage;
        } else {
          Sound.drip();
          const after = litmus(s.nature, item._paper);
          s.obs[item._paper] = after;
          const obs = target.querySelector('.lab-obs');
          obs.innerHTML = ['red', 'blue'].filter(p => s.obs[p]).map(p => {
            const a = s.obs[p];
            return '<div class="lab-obs-line"><i class="sw lit-' + a + '"></i>' + PAPER[p] + '試紙' + (a === p ? '不變色' : '變' + PAPER[a]) + '</div>';
          }).join('');
          const dip = h('div', 'lab-strip dip ' + item._paper);
          target.querySelector('.lab-bottle-art').appendChild(dip);
          setTimeout(() => { dip.className = 'lab-strip dip ' + after; }, 350);
          setTimeout(() => dip.remove(), 1500);
        }
        if (!trays) {
          trays = sortTrays(bench, board);
          trays.forEach(t => board.target(t, it => !!it._s));
          bench.appendChild(check);
          ctx.ask('繼續檢驗，再把' + (mode === 'litmus' ? '瓶子' : '試管') + '拖到酸性、中性、鹼性的盤子。');
        }
        return;
      }
      if (item._s && target._k) {
        Sound.click();
        target.querySelector('.lab-tray-in').appendChild(item);
        item._tray = target._k;
        check.disabled = bEls.some(b => !b._tray);
      }
    });
    toolEls.forEach(t => board.item(t));
    bEls.forEach(b => { board.item(b); board.target(b, it => !!it._paper); });
    check.addEventListener('click', () => {
      check.disabled = true;
      bench.querySelectorAll('.lab-thing').forEach(t => t.classList.add('off'));
      const wrong = bEls.filter(b => b._tray !== b._s.nature);
      const lines = bEls.map(b => {
        const s = b._s;
        let seen;
        if (mode === 'litmus') {
          seen = ['red', 'blue'].map(p => PAPER[p] + '試紙' + (litmus(s.nature, p) === p ? '不變' : '變' + PAPER[litmus(s.nature, p)])).join('、');
        } else {
          seen = '紫色高麗菜汁' + (s.nature === 'neutral' ? '維持' : '變成') + CABBAGE[s.nature];
        }
        return s.code + '：' + seen + ' → <b>' + NATURE[s.nature] + '</b>（原來是' + s.name + '）';
      }).join('<br>');
      let extra;
      if (mode === 'litmus') {
        const half = bEls.some(b => !(b._s.obs.red && b._s.obs.blue));
        extra = '酸性讓藍色試紙變紅，鹼性讓紅色試紙變藍，中性兩種都不變。' +
          (half && wrong.length ? '<br>💡 只用一種試紙分不出中性，<b>紅、藍兩種要同時用</b>。' : '') + '〔課本 p.83、p.85〕';
      } else {
        extra = '紫色高麗菜汁遇酸性變紅色系，中性維持紫色系，鹼性變藍綠色系。〔課本 p.89〕';
      }
      ctx.finish(!wrong.length, lines + '<br>' + extra);
    });
  }
  CH['u2-litmus'] = {
    title: '石蕊試紙偵探',
    ask: '用鑷子夾試紙，拖到神祕瓶子裡檢驗。',
    render(bench, ctx) { mysteryLab(bench, ctx, 'litmus'); }
  };
  CH['u2-cabbage'] = {
    title: '紫色高麗菜汁變色秀',
    ask: '把紫色高麗菜汁拖到每一支試管，滴進去看顏色。',
    render(bench, ctx) { mysteryLab(bench, ctx, 'cabbage'); }
  };

  /* --- 3-2 酸鹼混合：把丙試管調成中性（題本 第11回 三2；課本 p.91 解答；重點整理） --- */
  CH['u2-mix'] = {
    title: '酸鹼混合：調成中性',
    ask: '試管裡是白醋＋紫色高麗菜汁。一滴一滴加，把它調成中性，再按「完成」。',
    render(bench, ctx) {
      let v = 3 + Math.floor(Math.random() * 3);
      const wrap = h('div', 'lab-mix');
      const tube = h('div', 'lab-big-tube', '<div class="liq"></div>');
      const count = h('div', 'lab-mix-count', '已加入：0 滴');
      let drops = 0;
      const tools = h('div', 'lab-tools');
      const ds = shuffle([
        { name: '小蘇打水', d: -1 },
        { name: '白醋', d: 1 },
        { name: '糖水', d: 0 }
      ]).map(x => {
        const el = h('div', 'lab-thing lab-tool', '<div class="lab-dropper plain"></div><span>' + x.name + '</span>');
        el._d = x.d;
        el._n = x.name;
        tools.appendChild(el);
        return el;
      });
      wrap.appendChild(tools);
      wrap.appendChild(tube);
      wrap.appendChild(count);
      bench.appendChild(wrap);
      function paint() {
        const n = v > 0 ? 'acid' : v < 0 ? 'base' : 'neutral';
        tube.querySelector('.liq').className = 'liq cab-' + n;
        return n;
      }
      paint();
      const board = Board(item => {
        Sound.drip();
        v = Math.max(-4, Math.min(6, v + item._d));
        drops++;
        count.textContent = '已加入：' + drops + ' 滴（最後一滴：' + item._n + '）';
        tube.classList.remove('plop');
        void tube.offsetWidth;
        tube.classList.add('plop');
        paint();
      });
      ds.forEach(d => board.item(d));
      board.target(tube, it => it._d != null);
      const done = btn('✔ 完成', 'orange lab-go');
      bench.appendChild(done);
      done.addEventListener('click', () => {
        done.disabled = true;
        ds.forEach(d => d.classList.add('off'));
        const n = paint();
        let why;
        if (n === 'neutral') why = '試管是<b>紫色系</b>，表示中性。白醋（酸性）加入小蘇打水（鹼性），<b>酸鹼混合後性質改變了</b>。';
        else if (n === 'acid') why = '試管還是<b>紅色系</b>，表示還是酸性。要加鹼性的小蘇打水才會改變；糖水是中性，加再多也不能把酸中和。';
        else why = '試管變成<b>藍綠色系</b>，表示加太多小蘇打水，變成鹼性了。這時候再加白醋，又會變回去。';
        ctx.finish(n === 'neutral', why + '〔題本 第11回；課本 p.91；重點整理〕');
      });
    }
  };

  /* --- 3-3 組電路（課本 p.94–96） --- */
  CH['u3-build'] = {
    title: '組一個電流通路',
    ask: '把電池、LED、電線拖到電路板上對的位置。',
    render(bench, ctx) {
      const st = { battery: false, led: false, wire: false, power: false, flip: Math.random() < .5 };
      const board = h('div', 'lab-cboard px');
      board.innerHTML = '<div class="lab-cslot s-battery" data-k="battery"><em>電池放這裡</em></div>' +
        '<div class="lab-cslot s-led" data-k="led"><em>LED 放這裡</em></div>' +
        '<div class="lab-cslot s-wire" data-k="wire"><em>電線放這裡</em></div>' +
        '<div class="lab-ends"><span class="end a"></span><span class="end b"></span></div>';
      const parts = h('div', 'lab-tools');
      const defs = shuffle([
        { k: 'battery', html: '<div class="lab-batt"><b>＋</b><i></i><b>－</b></div><span>電池</span>' },
        { k: 'led', html: '<div class="lab-led"><div class="bulb"></div><div class="legs"><i class="long"></i><i class="short"></i></div></div><span>LED</span>' },
        { k: 'wire', html: '<div class="lab-wire-coil"></div><span>電線</span>' }
      ]);
      const pEls = defs.map(d => {
        const el = h('div', 'lab-thing lab-part-' + d.k, d.html);
        el._k = d.k;
        parts.appendChild(el);
        return el;
      });
      const ctrl = h('div', 'lab-ctrl');
      const flip = btn('🔄 LED 轉方向', 'stone');
      const power = btn('🔌 打開電源', 'orange');
      const touch = btn('✨ 兩端碰一下', '');
      flip.disabled = true;
      touch.disabled = true;
      ctrl.appendChild(flip);
      ctrl.appendChild(power);
      ctrl.appendChild(touch);
      bench.appendChild(parts);
      bench.appendChild(board);
      bench.appendChild(ctrl);
      const legend = h('p', 'lab-hint-line', 'LED 的腳：一長一短。電池有＋、－兩極。');
      bench.appendChild(legend);
      function drawLed() {
        const slot = board.querySelector('.s-led .lab-led');
        if (slot) slot.classList.toggle('flipped', st.flip);
        board.querySelector('.s-led').dataset.dir = st.flip ? '長腳接－極' : '長腳接＋極';
      }
      const bd = Board((item, slot) => {
        if (slot.dataset.k !== item._k) {
          Sound.bad();
          toast('這個位置放的不是它喔，再看看。');
          return;
        }
        Sound.click();
        slot.innerHTML = '';
        slot.appendChild(item);
        item.classList.add('off');
        st[item._k] = true;
        if (item._k === 'led') { flip.disabled = false; drawLed(); }
        if (st.battery && st.led && st.wire) ctx.ask('電路設置好了！打開電源，再讓兩條電線的尾端碰一下試試看。');
      });
      pEls.forEach(p => bd.item(p));
      board.querySelectorAll('.lab-cslot').forEach(s => bd.target(s, it => !!it._k && !st[s.dataset.k]));
      flip.addEventListener('click', () => {
        Sound.click();
        st.flip = !st.flip;
        drawLed();
        board.classList.remove('lit');
      });
      power.addEventListener('click', () => {
        if (!(st.battery && st.led && st.wire)) {
          ctx.penalty('⚠️ 電路還沒設置完畢就打開電源很危險！<b>電路設置完畢以後，才能打開電源。</b>〔課本 p.95〕');
          return;
        }
        Sound.click();
        st.power = !st.power;
        power.textContent = st.power ? '🔌 關掉電源' : '🔌 打開電源';
        board.classList.toggle('on', st.power);
        touch.disabled = !st.power;
        if (!st.power) board.classList.remove('lit');
      });
      touch.addEventListener('click', async () => {
        board.classList.add('touching');
        await wait(450);
        board.classList.remove('touching');
        if (!st.flip) {
          board.classList.add('lit', 'touching');
          Sound.zap();
          touch.disabled = true;
          flip.disabled = true;
          power.disabled = true;
          await wait(700);
          ctx.finish(true, 'LED 亮了，表示<b>有電流通過</b>！電池、電線和 LED 連成一圈，就是電流通路。LED 的<b>長腳接正極、短腳接負極</b>，接反就不會亮。〔課本 p.94〕');
        } else {
          Sound.bad();
          toast('LED 沒有亮……看看 LED 的長腳接到哪一極？', 3200);
        }
      });
    }
  };

  /* --- 3-3 誰會導電？（課本 p.96–97；重點整理） --- */
  function electrodeLab(bench, ctx, list, opts) {
    const rig = h('div', 'lab-rig px', '<div class="lab-rig-led"><div class="bulb"></div></div><div class="lab-rig-txt">電流通路已接好</div>');
    const probe = h('div', 'lab-thing lab-probe', '<div class="lab-probe-art"><i></i><i></i></div><span>電線兩端</span>');
    const tissue = btn('🧻 擦乾電線', 'stone');
    const left = h('div', 'lab-rig-col');
    left.appendChild(rig);
    left.appendChild(probe);
    left.appendChild(tissue);
    const shelf = h('div', 'lab-bottle-row');
    const bEls = list.map(n => {
      const dry = /乾/.test(n);
      const el = h('div', 'lab-thing lab-bottle lab-cup', (dry ? '<div class="lab-pile"></div>' : '<div class="lab-beaker sm"><div class="liq water"></div></div>') + '<span>' + n + '</span><div class="lab-obs"></div>');
      el._n = n;
      shelf.appendChild(el);
      return el;
    });
    const top = h('div', 'lab-conduct');
    top.appendChild(left);
    top.appendChild(shelf);
    bench.appendChild(top);
    let wet = false;
    tissue.addEventListener('click', () => {
      Sound.click();
      if (!wet) { toast('電線已經是乾的了。'); return; }
      wet = false;
      probe.classList.remove('wet');
      toast('擦乾了，可以測下一種。');
    });
    const board = Board((item, target) => {
      if (item === probe) {
        if (wet) {
          Sound.bad();
          toast('先用衛生紙把電線擦乾，免得殘留的水溶液影響下一次。〔課本 p.97〕', 3400);
          tissue.classList.add('wiggle');
          setTimeout(() => tissue.classList.remove('wiggle'), 700);
          return;
        }
        const yes = CONDUCT[target._n];
        target.classList.add('dipped');
        setTimeout(() => target.classList.remove('dipped'), 900);
        rig.classList.toggle('lit', yes);
        if (yes) Sound.zap(); else Sound.click();
        target._seen = yes;
        target.querySelector('.lab-obs').innerHTML = yes ? '💡 LED 亮了' : '⚫ LED 不亮';
        wet = true;
        probe.classList.add('wet');
        setTimeout(() => rig.classList.remove('lit'), 1400);
        if (opts.onTest) opts.onTest(target, board);
        return;
      }
      if (opts.onSort) opts.onSort(item, target);
    });
    board.item(probe);
    bEls.forEach(b => board.target(b, it => it === probe));
    return { board, bEls, probe };
  }
  CH['u3-conduct'] = {
    title: '誰會導電？',
    ask: '把電線兩端拖進杯子裡，看 LED 亮不亮。每測完一種要先擦乾電線。',
    render(bench, ctx) {
      const easy = shuffle(['白醋', '食鹽水', '小蘇打水', '肥皂水', '汽水']).slice(0, 3);
      const hard = Math.random() < .5 ? ['糖水', '砂糖（乾的）'] : ['糖水'];
      const list = shuffle(easy.concat(hard)).slice(0, 4);
      if (list.indexOf('糖水') < 0) list[0] = '糖水';
      let trays = null;
      const check = btn('✔ 分類好了', 'orange lab-go');
      check.disabled = true;
      const lab = electrodeLab(bench, ctx, list, {
        onTest(target, board) {
          if (trays) return;
          const row = h('div', 'lab-trays two');
          trays = [['yes', '容易導電'], ['no', '不容易導電']].map(k => {
            const t = h('div', 'lab-tray', '<div class="lab-tray-name">' + k[1] + '</div><div class="lab-tray-in"></div>');
            t._k = k[0];
            row.appendChild(t);
            board.target(t, it => !!it._n);
            return t;
          });
          lab.bEls.forEach(b => board.item(b));
          bench.appendChild(row);
          bench.appendChild(check);
          ctx.ask('繼續測，再把杯子拖到「容易導電」或「不容易導電」。');
        },
        onSort(item, tray) {
          if (!tray._k) return;
          Sound.click();
          tray.querySelector('.lab-tray-in').appendChild(item);
          item._tray = tray._k;
          check.disabled = lab.bEls.some(b => !b._tray);
        }
      });
      check.addEventListener('click', () => {
        check.disabled = true;
        bench.querySelectorAll('.lab-thing').forEach(t => t.classList.add('off'));
        const wrong = lab.bEls.filter(b => (b._tray === 'yes') !== CONDUCT[b._n]);
        const lines = lab.bEls.map(b => b._n + '：LED ' + (CONDUCT[b._n] ? '會亮 → <b>容易導電</b>' : '不亮 → <b>不容易導電</b>')).join('<br>');
        ctx.finish(!wrong.length, lines + '<br>大部分生活中常見的水溶液容易導電，但糖水不容易導電。〔課本 p.97；重點整理〕');
      });
    }
  };

  /* --- 3-3 導電性和酸鹼性有關係嗎？（課本 p.97） --- */
  CH['u3-relate'] = {
    title: '導電和酸鹼有關係嗎？',
    ask: '食鹽水和糖水都要做兩種檢驗：石蕊試紙（紅、藍）和電路。紀錄表填滿再下結論。',
    render(bench, ctx) {
      const subs = shuffle(['食鹽水', '糖水']);
      const tbl = h('table', 'lab-table-rec');
      tbl.innerHTML = '<thead><tr><th></th><th>紅色試紙</th><th>藍色試紙</th><th>LED</th></tr></thead><tbody>' +
        subs.map(n => '<tr data-n="' + n + '"><th>' + n + '</th><td data-c="red">？</td><td data-c="blue">？</td><td data-c="led">？</td></tr>').join('') + '</tbody>';
      const tools = h('div', 'lab-tools');
      const red = h('div', 'lab-thing lab-tool', '<div class="lab-strip red"></div><span>紅色石蕊試紙</span>');
      const blue = h('div', 'lab-thing lab-tool', '<div class="lab-strip blue"></div><span>藍色石蕊試紙</span>');
      red._paper = 'red';
      blue._paper = 'blue';
      tools.appendChild(red);
      tools.appendChild(blue);
      bench.appendChild(tools);
      const filled = () => !tbl.querySelectorAll('td').length || [...tbl.querySelectorAll('td')].every(td => td.textContent !== '？');
      let asked = false;
      function maybeAsk() {
        if (asked || !filled()) return;
        asked = true;
        ctx.ask('紀錄表填滿了！比一比兩杯的結果。');
        bench.querySelectorAll('.lab-thing').forEach(t => t.classList.add('off'));
        choose(bench, '從紀錄表看，水溶液會不會導電，跟它的酸鹼性有關係嗎？', [
          { t: '沒有關係', ok: true },
          { t: '中性的都不導電', ok: false },
          { t: '中性的都會導電', ok: false }
        ], o => ctx.finish(o.ok, '食鹽水和糖水<b>都是中性</b>（兩種試紙都不變），可是食鹽水會讓 LED 亮、糖水不會。所以<b>導電性和酸鹼性沒有關係</b>。〔課本 p.97〕'));
      }
      const lab = electrodeLab(bench, ctx, subs, {
        onTest(target) {
          const td = tbl.querySelector('tr[data-n="' + target._n + '"] td[data-c=led]');
          td.innerHTML = CONDUCT[target._n] ? '💡 亮' : '⚫ 不亮';
          maybeAsk();
        },
        onSort(item, target) {
          if (!item._paper) return;
          Sound.drip();
          const n = target._n;
          const after = litmus(ACID[n], item._paper);
          const td = tbl.querySelector('tr[data-n="' + n + '"] td[data-c=' + item._paper + ']');
          td.innerHTML = '<i class="sw lit-' + after + '"></i>' + (after === item._paper ? '不變' : '變' + PAPER[after]);
          maybeAsk();
        }
      });
      [red, blue].forEach(p => lab.board.item(p));
      lab.bEls.forEach(b => lab.board.target(b, it => !!it._paper || it === lab.probe));
      bench.appendChild(tbl);
    }
  };

  /* --- 魔王：酸雨（課本 p.100–101；p.88–89） --- */
  CH['boss-rain'] = {
    title: '魔王的雨水',
    ask: '魔王降下一杯雨水。把紫色高麗菜汁拖進去檢驗。',
    render(bench, ctx) {
      const cup = h('div', 'lab-thing lab-bottle lab-cup', '<div class="lab-tube"><div class="liq clear"></div></div><span>雨水</span><div class="lab-obs"></div>');
      const drop = h('div', 'lab-thing lab-tool', '<div class="lab-dropper cabbage"></div><span>紫色高麗菜汁</span>');
      const row = h('div', 'lab-tools');
      row.appendChild(drop);
      row.appendChild(cup);
      bench.appendChild(row);
      let done = false;
      const board = Board(() => {
        if (done) return;
        done = true;
        Sound.drip();
        cup.querySelector('.liq').className = 'liq cab-rain';
        cup.querySelector('.lab-obs').innerHTML = '<i class="sw cab-rain"></i>變成粉紅色';
        drop.classList.add('off');
        ctx.ask('菜汁由紫色變成粉紅色了！');
        choose(bench, '這杯雨水是什麼性質？', [
          { t: '酸性', ok: true }, { t: '中性', ok: false }, { t: '鹼性', ok: false }
        ], o => ctx.finish(o.ok, '紫色高麗菜汁遇酸性變<b>紅色系（粉紅）</b>，所以這杯雨水是<b>酸性</b>。酸性物質隨雨、雪、霧、冰雹落下，正式名稱叫「酸性沉降」。〔課本 p.100–101〕'));
      });
      board.item(drop);
      board.target(cup, it => it === drop);
    }
  };

  /* --- 魔王：神祕藥水（用試紙和電路推理） --- */
  const MYSTERY = ['白醋', '食鹽水', '糖水', '小蘇打水'];
  CH['boss-mystery'] = {
    title: '神祕藥水是誰？',
    ask: '用石蕊試紙和電路檢驗神祕藥水，推理出它是哪一種。',
    render(bench, ctx) {
      const bag = ctx.bag;
      if (!bag.mystery || !bag.mystery.length) bag.mystery = shuffle(MYSTERY);
      const name = bag.mystery.pop();
      const nature = ACID[name];
      const cup = h('div', 'lab-thing lab-bottle lab-cup lab-x', '<div class="lab-bottle-art"><b>？</b></div><span>神祕藥水</span><div class="lab-obs"></div>');
      cup._n = name;
      const tbl = h('table', 'lab-table-rec');
      tbl.innerHTML = '<thead><tr><th>紅色試紙</th><th>藍色試紙</th><th>LED</th></tr></thead><tbody><tr><td data-c="red">？</td><td data-c="blue">？</td><td data-c="led">？</td></tr></tbody>';
      const tools = h('div', 'lab-tools');
      const red = h('div', 'lab-thing lab-tool', '<div class="lab-strip red"></div><span>紅色石蕊試紙</span>');
      const blue = h('div', 'lab-thing lab-tool', '<div class="lab-strip blue"></div><span>藍色石蕊試紙</span>');
      red._paper = 'red';
      blue._paper = 'blue';
      tools.appendChild(red);
      tools.appendChild(blue);
      bench.appendChild(tools);
      let tests = 0;
      let asked = false;
      const answer = btn('🔎 我知道是誰了', 'orange lab-go');
      answer.disabled = true;
      function tested() {
        tests++;
        answer.disabled = false;
      }
      const lab = electrodeLab(bench, ctx, [], {
        onTest() {
          tbl.querySelector('td[data-c=led]').innerHTML = CONDUCT[name] ? '💡 亮' : '⚫ 不亮';
          tested();
        },
        onSort(item) {
          if (!item._paper) return;
          Sound.drip();
          const after = litmus(nature, item._paper);
          tbl.querySelector('td[data-c=' + item._paper + ']').innerHTML = '<i class="sw lit-' + after + '"></i>' + (after === item._paper ? '不變' : '變' + PAPER[after]);
          tested();
        }
      });
      bench.querySelector('.lab-conduct .lab-bottle-row').appendChild(cup);
      [red, blue].forEach(p => lab.board.item(p));
      lab.board.target(cup, it => !!it._paper || it === lab.probe);
      bench.appendChild(tbl);
      bench.appendChild(answer);
      answer.addEventListener('click', () => {
        if (asked) return;
        asked = true;
        answer.remove();
        bench.querySelectorAll('.lab-thing').forEach(t => t.classList.add('off'));
        const seen = ['red', 'blue'].map(p => PAPER[p] + '試紙' + (litmus(nature, p) === p ? '不變' : '變' + PAPER[litmus(nature, p)])).join('、') +
          '，LED ' + (CONDUCT[name] ? '會亮' : '不亮');
        choose(bench, '神祕藥水是哪一種？', MYSTERY.map(n => ({ t: n, ok: n === name })), o =>
          ctx.finish(o.ok, '神祕藥水是<b>' + name + '</b>：' + seen + '。<br>白醋是酸性、小蘇打水是鹼性；食鹽水和糖水都是中性，但只有食鹽水容易導電。〔課本 p.83、p.85、p.97〕' +
            (tests < 3 ? '<br>💡 三種檢驗都做，才不會猜錯。' : '')));
      });
    }
  };

  /* ---------- 關卡 ---------- */
  const STATIONS = [
    { id: 'u1', tag: '3-1', name: '溶解工坊', icon: '🧂', foe: { art: '🫠', name: '溶溶怪' },
      list: ['u1-scale', 'u1-label', 'u1-evap', 'u1-residue'] },
    { id: 'u2', tag: '3-2', name: '酸鹼偵探社', icon: '🎨', foe: { art: '🐙', name: '變色章魚' },
      list: ['u2-litmus', 'u2-cabbage', 'u2-mix'] },
    { id: 'u3', tag: '3-3', name: '電路實驗室', icon: '💡', foe: { art: '👻', name: '斷電鬼' },
      list: ['u3-build', 'u3-conduct', 'u3-relate'] },
    { id: 'boss', tag: '魔王', name: '酸雨魔王', icon: '⛈️', foe: { art: '⛈️', name: '酸雨魔王' }, boss: true,
      list: ['boss-rain', 'boss-mystery', 'boss-mystery', 'boss-mystery'] }
  ];
  const byId = id => STATIONS.find(s => s.id === id);

  /* ---------- 地圖 ---------- */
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
        (here ? '<span class="lab-me-pin" aria-hidden="true">🧑‍🔬</span>' : '');
      node.addEventListener('click', () => {
        Sound.click();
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

  /* ---------- 關卡進行 ---------- */
  let run = null;

  function showScreen(id) {
    ['mapScreen', 'stageScreen'].forEach(x => $(x).classList.toggle('active', x === id));
    $('backBtn').textContent = id === 'mapScreen' ? '⬅ 回互動專區' : '⬅ 回地圖';
    $('topTitle').textContent = id === 'mapScreen' ? '🧪 水溶液實驗室（試玩版）' : '🧪 ' + run.st.tag + ' ' + run.st.name;
    root.scrollTo(0, 0);
  }

  function startStage(st) {
    const prog = loadProg();
    const queue = st.list.map(id => ({ id, w: 1, back: false }));
    if (st.boss) {
      prog.returning.slice(0, 3).forEach(r => { if (CH[r]) queue.splice(1 + Math.floor(Math.random() * queue.length), 0, { id: r, w: 1, back: true }); });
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
    const c = CH[q.id];
    $('taskTitle').textContent = c.title;
    $('taskBadge').hidden = !q.back;
    const bench = $('bench');
    bench.innerHTML = '';
    bench.className = 'lab-bench ch-' + q.id;
    let finished = false;
    const ctx = {
      bag: run.bag,
      ask(t) { $('taskAsk').textContent = t; },
      penalty(msg) {
        if (finished) return;
        Sound.bad();
        run.hearts--;
        run.energy = 0;
        hud('laugh');
        if (run.hearts <= 0) { finished = true; rest(msg); return; }
        modal('<h3>小心！</h3><p>' + msg + '</p><p class="lab-m-small">少了一顆愛心。</p>', [{ label: '知道了', value: 1 }]);
      },
      finish(ok, why) {
        if (finished) return;
        finished = true;
        settle(q, ok, why);
      }
    };
    ctx.ask(c.ask);
    c.render(bench, ctx);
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
      Sound.hit();
      hud('hit');
      if (q.back && run.st.boss) {
        prog.returning = prog.returning.filter(r => r !== q.id);
        saveProg(prog);
      }
      await wait(500);
      await modal('<h3>✅ 實驗成功！</h3><p>' + why + '</p>' +
        (burst ? '<p class="lab-burst">⚡ 連擊能量滿了！' + (run.hearts >= 3 ? '愛心是滿的，太厲害了！' : '補回一顆愛心 ❤️') + '</p>' : '') +
        '<p class="lab-m-small">' + run.st.foe.name + '受到 ' + q.w + ' 點傷害！</p>', [{ label: '繼續 ▶', value: 1 }]);
      next();
      return;
    }
    Sound.bad();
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
    await modal('<h3>差一點！看看發生了什麼</h3><p>' + why + '</p><p class="lab-m-small"><span>' + run.st.foe.name + '回血了。</span><span class="lab-inline"><span class="lab-emoji" aria-hidden="true">👾</span><span>這個實驗等一下會變成「回來的怪物」，再挑戰一次！</span></span></p>',
      [{ label: '繼續 ▶', value: 1 }]);
    next();
  }

  async function rest(why) {
    const v = await modal('<h3>💤 愛心用完了，休息一下</h3><p>' + why + '</p><p class="lab-m-small">沒關係，實驗本來就要多試幾次。</p>',
      [{ label: '🔁 重新挑戰這一站', value: 'again', cls: 'orange' }, { label: '⬅ 回地圖', value: 'map', cls: 'wood' }]);
    if (v === 'again') startStage(run.st);
    else toMap();
  }

  async function win() {
    const prog = loadProg();
    prog.cleared[run.st.id] = 1;
    if (run.st.boss) prog.returning = [];
    saveProg(prog);
    Sound.win();
    $('foe').classList.add('down');
    burstConfetti();
    await wait(600);
    const idx = STATIONS.indexOf(run.st);
    const nextSt = STATIONS[idx + 1];
    await modal(run.st.boss
      ? '<h3>🏆 打倒酸雨魔王了！</h3><p>你用試紙、紫色高麗菜汁和電路找出了每一種藥水，實驗室恢復和平！</p>'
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
    $('topTitle').textContent = '🧪 水溶液實驗室（試玩版）';
    renderMap();
    root.scrollTo(0, 0);
  }

  /* 返回鍵：地圖 → 水溶液大廳；關卡 → 地圖（只往上一層） */
  $('backBtn').addEventListener('click', async () => {
    Sound.click();
    if (!run) { root.location.href = '../../interactive/'; return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>',
      [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續實驗', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  $('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';
  $('muteBtn').addEventListener('click', () => { $('muteBtn').textContent = Sound.toggle() ? '🔇' : '🔊'; });
  doc.addEventListener('el-auth', () => { if (!run) renderMap(); });
  renderMap();

  root.LabProto = { STATIONS: STATIONS, CH: CH, start: id => startStage(byId(id)), map: toMap };
})(window);
