/* 力與運動實驗室。第 4 單元「力與運動」的互動實驗冒險（地球引力、力的測量、摩擦力、自由落體）。
   題材與數值表在 data.js（SCI4_LAB）。這一頁不讀也不寫星星分數，
   自己的進度只放在 localStorage 的 sci4-lab: 開頭。沒有任何聲音。 */
(function (root) {
  'use strict';

  const doc = root.document;
  const $ = id => doc.getElementById(id);
  const KEY = 'sci4-lab:';
  const D = root.SCI4_LAB;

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
  const fmt = n => String(Math.round(n * 100) / 100);

  /* ---------- 儲存（只用 sci4-lab:） ---------- */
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

  /* 加減鈕：[大減][小減] 數字 [小加][大加]。step 是小步，big 是大步 */
  function stepper(label, val, min, max, step, big, unit, onChange) {
    const el = h('div', 'sx-step');
    const lab = h('span', 'sx-step-l', label);
    const mk = (t, d) => {
      const b = btn(t, 'stone sx-sb');
      b.addEventListener('click', () => set(v + d));
      return b;
    };
    const out = h('b', 'sx-step-v');
    let v = val;
    function set(x) {
      x = Math.max(min, Math.min(max, Math.round(x * 100) / 100));
      v = x;
      out.textContent = fmt(v) + (unit ? ' ' + unit : '');
      if (onChange) onChange(v);
    }
    const parts = [lab, mk('－' + big, -big), mk('－' + step, -step), out, mk('＋' + step, step), mk('＋' + big, big)];
    if (!big) { parts.splice(1, 1); parts.splice(4, 1); }
    parts.forEach(p => el.appendChild(p));
    el.querySelectorAll('button').forEach(b => { b.dataset.d = b.textContent; });
    set(val);
    return { el: el, get: () => v, set: set, lock(on) { el.querySelectorAll('button').forEach(b => { b.disabled = !!on; }); } };
  }

  /* 給測試用：目前這一關的內部狀態（答案只在這裡，畫面上看不到） */
  const T = { cur: null };
  function expose(o) { T.cur = o; }

  /* ======================================================
     挑戰：每個挑戰 render(bench, ctx)；ctx.finish(對不對, 解說)。
     ====================================================== */
  const CH = {};

  /* =========================================================
     4-1 地球引力
     ========================================================= */

  /* --- 隔開來試試看：接觸力與超距力（課本 p.108–109） --- */
  CH['u1-contact'] = {
    title: '隔開來試試看',
    ask: '先在力的來源和物體中間隔出一段「什麼都沒有」的空隙，看看力還在不在，再把卡片放進正確的箱子。',
    render(bench, ctx) {
      const near = shuffle(D.CONTACT.filter(i => i.kind === 'touch')).slice(0, 3);
      const deck = shuffle(near.concat(D.CONTACT.filter(i => i.kind === 'far')));
      let idx = 0;
      let tested = false;
      let wrong = 0;
      let gap = false;
      const stage = h('div', 'sx-gap-stage');
      const row = h('div', 'sx-gap-row');
      const A = h('span', 'sx-gap-a');
      const G = h('span', 'sx-gap-g');
      const B = h('span', 'sx-gap-b');
      row.appendChild(A);
      row.appendChild(G);
      row.appendChild(B);
      const msg = h('div', 'sx-gap-msg', '還沒試。按下面的按鈕，隔出一段空隙。');
      stage.appendChild(row);
      stage.appendChild(msg);
      const toggle = btn('🕳️ 隔出空隙', 'orange sx-gap-btn');
      const count = h('div', 'sx-count');
      const card = h('div', 'lab-thing sx-card', '');
      const bins = h('div', 'sx-bins');
      const binT = h('div', 'sx-bin', '<b>🤝 接觸力</b><small>要碰到物體才有作用</small>');
      const binF = h('div', 'sx-bin far', '<b>🌐 超距力</b><small>不用碰到也有作用</small>');
      binT.dataset.bin = 'touch';
      binF.dataset.bin = 'far';
      bins.appendChild(binT);
      bins.appendChild(binF);
      bench.appendChild(count);
      bench.appendChild(stage);
      bench.appendChild(toggle);
      const cardRow = h('div', 'lab-tools');
      cardRow.appendChild(card);
      bench.appendChild(cardRow);
      bench.appendChild(bins);

      function show() {
        const c = deck[idx];
        gap = false;
        tested = false;
        A.textContent = c.a;
        B.textContent = c.b;
        card.textContent = c.t;
        card.classList.remove('off');
        row.classList.remove('gapped', 'works', 'broken');
        msg.textContent = '還沒試。按下面的按鈕，隔出一段空隙。';
        toggle.textContent = '🕳️ 隔出空隙';
        count.textContent = '第 ' + (idx + 1) + ' 張 ／ 共 ' + deck.length + ' 張';
      }
      toggle.addEventListener('click', () => {
        const c = deck[idx];
        gap = !gap;
        row.classList.toggle('gapped', gap);
        row.classList.remove('works', 'broken');
        if (gap) {
          tested = true;
          row.classList.add(c.kind === 'far' ? 'works' : 'broken');
          msg.innerHTML = c.kind === 'far' ? '✅ 中間隔開了，力<b>還在</b>！物體照樣被拉動。' : '⛔ 中間隔開了，力<b>傳不過去</b>，物體不動了。';
          toggle.textContent = '↩️ 靠回去';
        } else {
          msg.textContent = '靠在一起了。再隔開一次看看？';
          toggle.textContent = '🕳️ 隔出空隙';
        }
      });
      const board = Board((item, target) => {
        if (!tested) { toast('先按「隔出空隙」，看看力還在不在。'); return; }
        const c = deck[idx];
        if (target.dataset.bin === c.kind) {
          idx++;
          if (idx >= deck.length) {
            card.classList.add('off');
            ctx.finish(wrong <= 1, '把來源和物體隔開，<b>人力、獸力、風力、水力</b>的力就傳不過去，是<b>接觸力</b>；<b>磁力、地球引力</b>隔著空隙還在，是<b>超距力</b>。〔課本 p.108–109〕');
            return;
          }
          show();
        } else {
          wrong++;
          card.classList.add('wiggle');
          setTimeout(() => card.classList.remove('wiggle'), 600);
          if (wrong >= 3) { card.classList.add('off'); ctx.finish(false, '「' + c.t + '」隔開後<b>' + (c.kind === 'far' ? '力還在，是超距力' : '力就傳不過去，是接觸力') + '</b>。分類前，先看隔開空隙的結果。〔課本 p.108–109〕'); return; }
          toast('再看一次空隙實驗的結果，想一想它屬於哪一種。');
        }
      });
      board.item(card);
      board.target(binT);
      board.target(binF);
      show();
      expose({ kind: 'contact', get card() { return deck[idx]; }, get tested() { return tested; } });
    }
  };

  /* --- 賽跑誰最快？相同距離比時間、相同時間比距離（課本 p.110–111） --- */
  CH['u1-race'] = {
    title: '賽跑誰最快？',
    ask: '',
    render(bench, ctx) {
      const mode = pick(['dist', 'time']);
      const race = D.makeRace(mode);
      const answer = D.rankOf(race);
      ctx.ask(mode === 'dist'
        ? '三個人都跑 ' + D.RACE.distance + ' 公尺。按「開跑」，看他們各花了幾秒，再依快慢排名次。'
        : '三個人都跑 ' + D.RACE.seconds + ' 秒。按「開跑」，看他們各跑了幾公尺，再依快慢排名次。');
      const lanes = h('div', 'sx-lanes');
      const runEls = [];
      const resEls = [];
      race.runners.forEach((r, i) => {
        const lane = h('div', 'sx-lane');
        lane.appendChild(h('span', 'sx-lane-n', r.n));
        const track = h('div', 'sx-track' + (mode === 'dist' ? ' fin' : ''));
        const run = h('span', 'sx-run', r.e);
        track.appendChild(run);
        const res = h('span', 'sx-res', '？');
        lane.appendChild(track);
        lane.appendChild(res);
        lanes.appendChild(lane);
        runEls.push(run);
        resEls.push(res);
      });
      const go = btn('🏁 開跑', 'orange lab-go');
      bench.appendChild(lanes);
      bench.appendChild(go);
      let ran = false;
      const maxV = Math.max.apply(null, race.runners.map(r => r.v));
      go.addEventListener('click', async () => {
        if (ran) return;
        ran = true;
        go.disabled = true;
        runEls.forEach((el, i) => {
          const r = race.runners[i];
          const p = mode === 'dist' ? 1 : r.v / (D.RACE.dists[D.RACE.dists.length - 1] + 20);
          const sec = mode === 'dist' ? r.v * 0.1 : 3;
          el.style.transition = 'left ' + sec + 's linear';
          el.style.left = 'calc((100% - 30px) * ' + p + ')';
          setTimeout(() => {
            resEls[i].textContent = mode === 'dist' ? '⏱️ ' + r.v + ' 秒' : '📏 ' + r.v + ' 公尺';
            resEls[i].classList.add('on');
          }, sec * 1000 + 50);
        });
        await wait((mode === 'dist' ? maxV * 0.1 : 3) * 1000 + 300);
        rankUI();
      });

      function rankUI() {
        const box = h('div', 'sx-rank');
        box.appendChild(h('p', 'lab-q', '把名字放到名次台上（第 1 名 ＝ 最快）'));
        const slots = h('div', 'sx-slots');
        const sl = [0, 1, 2].map(i => {
          const s = h('div', 'sx-slot', '<small>第 ' + (i + 1) + ' 名</small>');
          s.dataset.rank = String(i + 1);
          slots.appendChild(s);
          return s;
        });
        const bank = h('div', 'sx-bank');
        box.appendChild(slots);
        box.appendChild(bank);
        const ok = btn('✅ 這就是我的名次', 'orange lab-go');
        ok.disabled = true;
        box.appendChild(ok);
        bench.appendChild(box);
        const chips = shuffle(race.runners).map(r => {
          const c = h('div', 'lab-thing sx-chip', '<b>' + r.n + '</b>');
          c.dataset.name = r.n;
          bank.appendChild(c);
          return c;
        });
        function refresh() { ok.disabled = !sl.every(s => s.querySelector('.sx-chip')); }
        const board = Board((item, target) => {
          if (target === bank) { bank.appendChild(item); refresh(); return; }
          const old = target.querySelector('.sx-chip');
          if (old && old !== item) bank.appendChild(old);
          target.appendChild(item);
          refresh();
        });
        chips.forEach(c => board.item(c));
        sl.forEach(s => board.target(s));
        board.target(bank);
        box.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        ok.addEventListener('click', () => {
          const mine = sl.map(s => s.querySelector('.sx-chip').dataset.name);
          ok.disabled = true;
          chips.forEach(c => c.classList.add('off'));
          const line = race.runners.slice().sort((a, b) => mode === 'dist' ? a.v - b.v : b.v - a.v).map(r => r.n + ' ' + r.v + (mode === 'dist' ? ' 秒' : ' 公尺')).join(' → ');
          const good = mine.join() === answer.join();
          ctx.finish(good, (mode === 'dist'
            ? '距離都是 ' + D.RACE.distance + ' 公尺，<b>花的時間愈少，速度愈快</b>：' + line + '。'
            : '時間都是 ' + D.RACE.seconds + ' 秒，<b>跑的距離愈長，速度愈快</b>：' + line + '。') + '〔課本 p.110–111〕');
        });
        expose({ kind: 'race', mode: mode, race: race, answer: answer });
      }
      expose({ kind: 'race', mode: mode, race: race, answer: answer, go: go });
    }
  };

  /* --- 滑梯實驗：高度、速度、動能（課本 p.113–114） --- */
  CH['u1-slide'] = {
    title: '滑梯實驗',
    ask: '選一個高度，放開小車，看長尾夾被撞開多遠。至少試三種不同的高度，再下結論。',
    render(bench, ctx) {
      const S = D.SLIDE;
      const scale = pick(S.scales);
      const tried = {};
      let busy = false;
      let hgt = null;
      const stage = h('div', 'sx-slide-stage');
      stage.innerHTML = '<div class="sx-ramp"><span class="sx-car">🚗</span></div><div class="sx-floor"></div>' +
        '<span class="sx-clip">📎</span><div class="sx-cm"></div>';
      const ramp = stage.querySelector('.sx-ramp');
      const car = stage.querySelector('.sx-car');
      const clip = stage.querySelector('.sx-clip');
      const cm = stage.querySelector('.sx-cm');
      for (let c = 0; c <= 40; c += 10) cm.appendChild(h('i', '', '<b>' + c + '</b>'));
      const ebar = h('div', 'sx-ebar', '<span>位能</span><em><i class="pe"></i></em><span>動能</span><em><i class="ke"></i></em>');
      const hb = h('div', 'sx-hbtns');
      const hbtn = S.heights.map(v => {
        const b = btn(v + ' 公分', 'stone sx-hb');
        b.dataset.h = String(v);
        b.addEventListener('click', () => {
          if (busy) return;
          hgt = v;
          hb.querySelectorAll('.sx-hb').forEach(x => x.classList.toggle('on', x === b));
          tilt();
          rel.disabled = false;
        });
        hb.appendChild(b);
        return b;
      });
      const rel = btn('🚗 放開小車', 'orange lab-go');
      rel.disabled = true;
      const table = h('table', 'lab-table-rec sx-rec');
      table.innerHTML = '<thead><tr><th>高度</th>' + S.heights.map(v => '<th>' + v + ' 公分</th>').join('') + '</tr></thead><tbody><tr><td>撞開距離</td>' +
        S.heights.map(v => '<td data-h="' + v + '">？</td>').join('') + '</tr></tbody>';
      const concl = btn('📝 我發現了', 'orange lab-go');
      concl.disabled = true;
      bench.appendChild(stage);
      bench.appendChild(ebar);
      bench.appendChild(hb);
      bench.appendChild(rel);
      bench.appendChild(table);
      bench.appendChild(concl);
      function tilt() {
        const px = hgt * 3.2;
        ramp.style.transform = 'rotate(' + (Math.asin(px / 130) * 180 / Math.PI) + 'deg)';
        ebar.querySelector('.pe').style.width = (hgt / 20 * 100) + '%';
        ebar.querySelector('.ke').style.width = '0%';
      }
      rel.addEventListener('click', async () => {
        if (busy || hgt == null) return;
        busy = true;
        rel.disabled = true;
        hbtn.forEach(b => { b.disabled = true; });
        const t = 1.4 * Math.sqrt(5 / hgt);
        car.style.transition = 'transform ' + t + 's ease-in';
        car.style.transform = 'translateX(104px)';
        ebar.querySelector('.pe').style.transition = 'width ' + t + 's linear';
        ebar.querySelector('.pe').style.width = '0%';
        ebar.querySelector('.ke').style.transition = 'width ' + t + 's linear';
        ebar.querySelector('.ke').style.width = (hgt / 20 * 100) + '%';
        await wait(t * 1000 + 50);
        const d = S.dist(hgt, scale);
        clip.style.transition = 'transform .9s ease-out';
        clip.style.transform = 'translateX(calc(var(--cm) * ' + d + '))';
        await wait(1000);
        tried[hgt] = d;
        table.querySelector('td[data-h="' + hgt + '"]').textContent = d + ' 公分';
        await wait(500);
        car.style.transition = 'none';
        car.style.transform = '';
        clip.style.transition = 'none';
        clip.style.transform = '';
        ebar.querySelector('.pe').style.transition = 'none';
        ebar.querySelector('.ke').style.transition = 'none';
        tilt();
        busy = false;
        hbtn.forEach(b => { b.disabled = false; });
        rel.disabled = false;
        concl.disabled = Object.keys(tried).length < 3;
      });
      concl.addEventListener('click', () => {
        concl.remove();
        rel.disabled = true;
        hbtn.forEach(b => { b.disabled = true; });
        choose(bench, '看看紀錄表，從不同的高度放開小車，結果是什麼？', [
          { t: '愈高的地方滑下，速度愈快、動能愈大，長尾夾被撞得愈遠', ok: true },
          { t: '愈高的地方滑下，速度愈慢，長尾夾被撞得愈近', ok: false },
          { t: '高度不同，長尾夾被撞開的距離還是一樣', ok: false },
          { t: '愈低的地方滑下，動能愈大', ok: false }
        ], o => {
          if (!o.ok) { ctx.finish(false, '紀錄表上，高度愈高，長尾夾被撞開愈遠。從愈高處滑下，速度愈快，<b>動能愈大</b>，所以撞得愈遠。〔課本 p.113–114〕'); return; }
          choose(bench, '要比較「高度」的影響，這個實驗中哪個條件一定要保持相同？', [
            { t: '滑梯的長度（還有同一台小車）', ok: true },
            { t: '每次都換不同長度的滑梯', ok: false },
            { t: '每次都換不同重量的小車', ok: false },
            { t: '每次都把長尾夾放在不同的地方', ok: false }
          ], o2 => ctx.finish(o2.ok, '要比較的是高度，其他條件（<b>滑梯長度</b>、小車）都要相同，結果才公平。高度愈高，位能愈大，滑下時<b>位能轉換成動能</b>，長尾夾被撞得愈遠。〔課本 p.113–114〕'));
        });
      });
      expose({ kind: 'slide', get tried() { return tried; }, scale: scale });
    }
  };

  /* =========================================================
     4-2 力的測量
     ========================================================= */
  const PX = 12;                      /* 彈簧實驗：1 公分 ＝ 12 像素 */

  /* 彈簧架：彈簧、掛鉤、砝碼堆，旁邊有尺。tip 是「視線」那條橫線。 */
  function springRig(L0, k, o) {
    o = o || {};
    const rig = h('div', 'sx-rig' + (o.ruler === false ? ' noruler' : ''));
    rig.innerHTML = '<div class="sx-hang"><div class="sx-bar"></div><div class="sx-coil"></div><div class="sx-hook"><b>⌒</b><div class="sx-stack"></div></div></div>' +
      (o.ruler === false ? '' : '<div class="sx-ruler"></div>') + '<div class="sx-tipline"></div>';
    const api = {
      el: rig, L0: L0, k: k, shift: 0,
      hang: rig.querySelector('.sx-hang'),
      coil: rig.querySelector('.sx-coil'),
      hook: rig.querySelector('.sx-hook'),
      stack: rig.querySelector('.sx-stack'),
      tip: rig.querySelector('.sx-tipline'),
      bent: false,
      fixed: null,
      n() { return api.fixed != null ? api.fixed : api.stack.children.length; },
      len() { return D.SPRING.len(L0, k, api.n()); },
      update() {
        const L = api.len();
        api.coil.style.height = (L * PX) + 'px';
        api.hook.style.top = (L * PX) + 'px';
        api.tip.style.top = ((L + api.shift) * PX) + 'px';
        api.coil.classList.toggle('bent', api.bent);
      }
    };
    const ru = rig.querySelector('.sx-ruler');
    if (ru) for (let c = 0; c <= 18; c += 0.5) ru.appendChild(h('i', c % 1 ? 'half' : '', c % 1 ? '' : '<b>' + c + '</b>')).style.top = (c * PX) + 'px';
    api.update();
    return api;
  }
  function weightChip() {
    const w = h('div', 'sx-wt', '<b>' + D.SPRING.unit + '</b>');
    w.setAttribute('aria-label', D.SPRING.unit + ' 公克重的砝碼');
    return w;
  }

  /* --- 彈簧實驗：掛砝碼、平視、量長度（課本 p.116–119） --- */
  CH['u2-spring'] = {
    title: '彈簧實驗',
    ask: '',
    render(bench, ctx) {
      const S = D.SPRING;
      const L0 = pick(S.L0);
      const k = pick(S.k);
      const steps = [0, 1, 2];
      let si = 0;
      let mistakes = 0;
      let eye = pick(['up', 'down']);
      const rig = springRig(L0, k);
      const SHIFT = { up: 1, level: 0, down: -1 };
      rig.shift = SHIFT[eye];
      rig.update();
      const eyes = h('div', 'sx-eyes');
      [['up', '👁️ 從上面看'], ['level', '👁️ 平視'], ['down', '👁️ 從下面看']].forEach(e => {
        const b = btn(e[1], 'stone sx-eye');
        b.dataset.eye = e[0];
        b.addEventListener('click', () => {
          eye = e[0];
          rig.shift = SHIFT[eye];
          rig.update();
          eyes.querySelectorAll('.sx-eye').forEach(x => x.classList.toggle('on', x === b));
        });
        eyes.appendChild(b);
      });
      eyes.querySelector('[data-eye=' + eye + ']').classList.add('on');
      const bank = h('div', 'sx-wbank');
      bank.appendChild(h('small', '', '砝碼（每個 ' + S.unit + ' 公克重）'));
      const wts = [];
      for (let i = 0; i < S.limit + 1; i++) { const w = weightChip(); wts.push(w); bank.appendChild(w); }
      const read = stepper('總長度', 5, 0, 20, 0.5, 2, '公分');
      const rec = btn('✍️ 記錄', 'orange');
      const clear = btn('↩️ 取下全部砝碼', 'wood');
      const readRow = h('div', 'sx-read');
      readRow.appendChild(read.el);
      readRow.appendChild(rec);
      const table = h('table', 'lab-table-rec sx-rec');
      table.innerHTML = '<thead><tr><th>砝碼</th><th>總長度</th><th>伸長</th></tr></thead><tbody>' +
        steps.map(n => '<tr data-n="' + n + '"><td>' + n + ' 個（' + n * S.unit + ' 公克重）</td><td>？</td><td>？</td></tr>').join('') + '</tbody>';
      const left = h('div', 'sx-col');
      left.appendChild(rig.el);
      const right = h('div', 'sx-col');
      right.appendChild(eyes);
      right.appendChild(bank);
      right.appendChild(clear);
      right.appendChild(readRow);
      const wrap = h('div', 'sx-springlab');
      wrap.appendChild(left);
      wrap.appendChild(right);
      bench.appendChild(wrap);
      bench.appendChild(table);

      function say() {
        ctx.ask(steps[si] === 0
          ? '先量出彈簧原來的長度：不掛砝碼，視線要和彈簧末端同高（平視），再記錄。'
          : '掛上 ' + steps[si] + ' 個砝碼（把砝碼拖到掛鉤上），平視，量出總長度再記錄。');
      }
      const board = Board((item, target) => {
        if (target === bank) { bank.appendChild(item); rig.update(); return; }
        if (rig.n() >= S.limit && item.parentNode !== rig.stack) {
          rig.bent = true;
          rig.update();
          ctx.penalty('掛了第 ' + (S.limit + 1) + ' 個砝碼，<b>超過彈性限度</b>！彈簧拉壞了，沒辦法恢復原來的長度。實驗時不可以掛太重的東西。〔課本 p.116–117〕');
          setTimeout(() => { rig.bent = false; rig.update(); }, 900);
          return;
        }
        rig.stack.appendChild(item);
        rig.update();
      });
      wts.forEach(w => board.item(w));
      board.target(bank);
      board.target(rig.hang);
      board.target(rig.hook);
      clear.addEventListener('click', () => { Array.from(rig.stack.children).forEach(w => bank.appendChild(w)); rig.update(); });
      rec.addEventListener('click', () => {
        const want = steps[si];
        if (rig.n() !== want) { toast('這一格要記「' + want + ' 個砝碼」，現在掛了 ' + rig.n() + ' 個。'); return; }
        let bad = '';
        if (eye !== 'level') bad = '視線要和彈簧末端同高（平視），讀數才準確。〔課本 p.116–117〕';
        else if (Math.abs(read.get() - rig.len()) > 0.001) bad = '再對著尺看一次，彈簧末端那條線對到幾公分？';
        if (bad) {
          mistakes++;
          if (mistakes >= 3) { ctx.finish(false, '彈簧實驗要<b>平視</b>彈簧末端、讀對刻度。這次的彈簧原長 ' + L0 + ' 公分，每掛 1 個砝碼伸長 ' + fmt(k) + ' 公分，伸長長度＝總長度－原長。〔課本 p.116–118〕'); return; }
          toast(bad, 3200);
          return;
        }
        const tr = table.querySelector('tr[data-n="' + want + '"]');
        tr.children[1].textContent = fmt(rig.len()) + ' 公分';
        tr.children[2].textContent = fmt(rig.len() - L0) + ' 公分';
        si++;
        if (si >= steps.length) { predict(); return; }
        say();
      });
      function predict() {
        rec.disabled = true;
        read.lock(true);
        ctx.ask('看紀錄表：每多掛一個砝碼，彈簧都多伸長一樣的長度。想一想，再回答。');
        const m = pick([4, 5]);
        const opts = S.options(L0, k, m);
        choose(bench, '如果掛上 ' + m + ' 個砝碼（沒有超過彈性限度），彈簧會伸長多少？', opts.map(v => ({ t: fmt(v) + ' 公分', ok: v === k * m })), o =>
          ctx.finish(o.ok, '每個砝碼伸長 ' + fmt(k) + ' 公分，' + m + ' 個就是 ' + m + '×' + fmt(k) + '＝<b>' + fmt(k * m) + ' 公分</b>。在<b>彈性限度內</b>，受力愈大，彈簧伸得愈長，放手後又能恢復原狀，所以彈簧可以用來測量力。〔課本 p.116–119〕'));
      }
      say();
      expose({ kind: 'spring', L0: L0, k: k, rig: rig, steps: steps, get si() { return si; }, read: read, rec: rec, eyes: eyes });
    }
  };

  /* --- 彈簧秤：先歸零、再讀刻度（課本 p.120–121；彈簧秤的使用） --- */
  CH['u2-scale'] = {
    title: '彈簧秤秤一秤',
    ask: '彈簧秤要先歸零。把兩樣東西各掛上去，讀出刻度記下來，再比比誰比較重。',
    render(bench, ctx) {
      const S = D.SCALE;
      const off = pick(S.offsets);
      const pair = (() => {
        const a = shuffle(S.objects);
        const first = a[0];
        const second = a.find(o => o.w !== first.w);
        return [first, second];
      })();
      let zeroed = false;
      let hung = null;
      let mistakes = 0;
      const got = {};
      const face = h('div', 'sx-sface');
      face.innerHTML = '<div class="sx-sticks"></div><span class="sx-ptr">▶</span><div class="sx-shook"></div>';
      const ticks = face.querySelector('.sx-sticks');
      for (let g = 0; g <= S.max; g += S.step) {
        const t = h('i', g % 50 === 0 ? 'big' : '', g % 50 === 0 ? '<b>' + g + '</b>' : '');
        t.style.top = (g * 0.8) + 'px';
        ticks.appendChild(t);
      }
      const ptr = face.querySelector('.sx-ptr');
      const shook = face.querySelector('.sx-shook');
      const unitLab = h('div', 'sx-sunit', '公克重（最大 ' + S.max + '）');
      const zero = btn('⭕ 歸零', 'stone');
      const tray = h('div', 'lab-tools');
      const things = pair.map(o => {
        const t = h('div', 'lab-thing', '<span class="sx-em">' + o.a + '</span><span>' + o.t + '</span>');
        t._o = o;
        tray.appendChild(t);
        return t;
      });
      const read = stepper('刻度', 0, 0, S.max, 10, 50, '公克重');
      const rec = btn('✍️ 記錄', 'orange');
      const off1 = btn('↩️ 取下', 'wood');
      const readRow = h('div', 'sx-read');
      readRow.appendChild(read.el);
      readRow.appendChild(rec);
      readRow.appendChild(off1);
      const table = h('table', 'lab-table-rec sx-rec');
      table.innerHTML = '<thead><tr>' + pair.map(o => '<th>' + o.t + '</th>').join('') + '</tr></thead><tbody><tr>' + pair.map(o => '<td data-t="' + o.t + '">？</td>').join('') + '</tr></tbody>';
      const mid = h('div', 'sx-sbox');
      const sc = h('div', 'sx-scalewrap');
      sc.appendChild(face);
      sc.appendChild(unitLab);
      mid.appendChild(sc);
      const ctl = h('div', 'sx-col');
      ctl.appendChild(zero);
      ctl.appendChild(tray);
      ctl.appendChild(readRow);
      mid.appendChild(ctl);
      bench.appendChild(mid);
      bench.appendChild(table);
      function pos() {
        return (zeroed ? 0 : off) + (hung ? hung._o.w : 0);
      }
      function draw() {
        ptr.style.top = (pos() * 0.8) + 'px';
        shook.innerHTML = hung ? '<span class="sx-em">' + hung._o.a + '</span>' : '';
      }
      zero.addEventListener('click', () => {
        if (hung) { toast('先把東西取下來，再歸零。'); return; }
        zeroed = true;
        zero.disabled = true;
        draw();
      });
      const board = Board((item, target) => {
        if (hung) { toast('先取下掛著的東西。'); return; }
        if (!zeroed) {
          toast('咦？什麼都沒掛，指針卻不在 0。先按「歸零」，量出來才正確。〔課本 p.120–121〕', 3400);
          zero.classList.add('wiggle');
          setTimeout(() => zero.classList.remove('wiggle'), 700);
          return;
        }
        hung = item;
        item.classList.add('off');
        draw();
      });
      things.forEach(t => board.item(t));
      board.target(shook);
      board.target(face);
      off1.addEventListener('click', () => { if (hung) { hung.classList.remove('off'); hung = null; draw(); } });
      rec.addEventListener('click', () => {
        if (!hung) { toast('先把東西掛到彈簧秤的掛鉤上。'); return; }
        if (got[hung._o.t] != null) { toast('這樣東西記過了，換另一樣。'); return; }
        if (read.get() !== hung._o.w) {
          mistakes++;
          if (mistakes >= 3) { ctx.finish(false, '指針指著的刻度，就是物體的重量（單位：公克重）。' + hung._o.t + ' 是 ' + hung._o.w + ' 公克重。〔課本 p.120–121〕'); return; }
          toast('再看一次指針對到哪一格？', 2600);
          return;
        }
        got[hung._o.t] = hung._o.w;
        table.querySelector('td[data-t="' + hung._o.t + '"]').textContent = hung._o.w + ' 公克重';
        hung.classList.remove('off');
        hung.classList.add('used');
        hung = null;
        draw();
        if (Object.keys(got).length === 2) {
          rec.disabled = true;
          read.lock(true);
          const opts = pair.map(o => ({ t: o.t + ' 比較重', ok: o.w === Math.max(pair[0].w, pair[1].w) })).concat([{ t: '兩樣一樣重', ok: false }]);
          choose(bench, '看紀錄表，哪一樣比較重？', opts, o => ctx.finish(o.ok,
            pair[0].t + ' ' + pair[0].w + ' 公克重，' + pair[1].t + ' ' + pair[1].w + ' 公克重。用彈簧秤測量時，要<b>先歸零</b>、物體不能超過<b>最大刻度</b>，指針指的刻度就是重量。〔課本 p.120–121〕'));
        }
      });
      draw();
      expose({ kind: 'scale', off: off, pair: pair, get zeroed() { return zeroed; }, zero: zero, read: read, rec: rec, things: things, shook: shook, face: face });
    }
  };

  /* 拔河架：兩個彈簧秤、迴紋針、中線。set(l,r)；release() 回傳 'left' | 'stay' | 'right' */
  function tugRig(l, r) {
    const el = h('div', 'sx-tug');
    el.innerHTML = '<div class="sx-tug-box l"><small>左邊彈簧秤</small><b data-s="l">0</b><small>公克重</small></div>' +
      '<div class="sx-rope"><i class="sx-mid"></i><span class="sx-clip2">📎</span></div>' +
      '<div class="sx-tug-box r"><small>右邊彈簧秤</small><b data-s="r">0</b><small>公克重</small></div>';
    const clip = el.querySelector('.sx-clip2');
    const api = {
      el: el, l: l, r: r,
      set(a, b) {
        api.l = a; api.r = b;
        el.querySelector('[data-s=l]').textContent = String(a);
        el.querySelector('[data-s=r]').textContent = String(b);
        clip.style.transition = 'none';
        clip.style.transform = '';
      },
      release() {
        const res = D.TUG.result(api.l, api.r);
        void clip.offsetWidth;
        clip.style.transition = 'transform .8s ease-out';
        clip.style.transform = res === 'left' ? 'translateX(-70px)' : res === 'right' ? 'translateX(70px)' : 'translateX(0)';
        return res;
      }
    };
    api.set(l, r);
    return api;
  }
  const DIRN = { left: '往左邊移動', right: '往右邊移動', stay: '停在中線不動' };

  /* --- 模擬拔河：調右邊的力，讓迴紋針照你的目標走（課本 p.120–122） --- */
  CH['u2-tug'] = {
    title: '模擬拔河',
    ask: '',
    render(bench, ctx) {
      const goals = shuffle(['left', 'stay', 'right']);
      let gi = 0;
      let mistakes = 0;
      let lf = pick([100, 150, 200]);
      const rig = tugRig(lf, 0);
      const goalLab = h('p', 'sx-goal');
      const right = stepper('右邊施力', 0, 0, 250, 50, 0, '公克重', v => rig.set(lf, v));
      const rel = btn('✋ 放開手指', 'orange lab-go');
      bench.appendChild(rig.el);
      bench.appendChild(goalLab);
      bench.appendChild(right.el);
      bench.appendChild(rel);
      function round() {
        lf = pick([100, 150, 200]);
        right.set(0);
        rig.set(lf, 0);
        goalLab.innerHTML = '🎯 第 ' + (gi + 1) + ' 回合目標：讓迴紋針<b>' + DIRN[goals[gi]] + '</b>。左邊固定用 <b>' + lf + '</b> 公克重的力拉，調整右邊的力。';
        ctx.ask('調整右邊彈簧秤的施力，再放開手指，看迴紋針往哪邊走。');
        rel.disabled = false;
      }
      rel.addEventListener('click', async () => {
        rel.disabled = true;
        const res = rig.release();
        await wait(950);
        if (res === goals[gi]) {
          toast('✅ 迴紋針' + DIRN[res] + '！左 ' + rig.l + '、右 ' + rig.r + ' 公克重。', 2400);
          gi++;
          if (gi >= goals.length) {
            right.lock(true);
            choose(bench, '兩邊的力不一樣大時，迴紋針會怎麼動？', [
              { t: '往施力大的那一邊移動', ok: true },
              { t: '往施力小的那一邊移動', ok: false },
              { t: '一定停在中線不動', ok: false },
              { t: '和兩邊的力大小無關', ok: false }
            ], o => ctx.finish(o.ok, '兩個方向相反、在同一直線上的力：<b>一樣大就不動，不一樣大就往施力大的那一邊移動</b>。〔課本 p.120–122〕'));
            return;
          }
          await wait(500);
          round();
        } else {
          mistakes++;
          if (mistakes >= 3) { ctx.finish(false, '左邊 ' + rig.l + '、右邊 ' + rig.r + ' 公克重時，迴紋針' + DIRN[res] + '。兩邊力一樣大就不動，不一樣大就往力大的一邊。〔課本 p.120–122〕'); return; }
          toast('迴紋針' + DIRN[res] + '，不是目標。再調一調右邊的力！', 3000);
          rig.set(lf, right.get());
          rel.disabled = false;
        }
      });
      round();
      expose({ kind: 'tug', get goal() { return goals[gi]; }, get lf() { return lf; }, right: right, rel: rel });
    }
  };

  /* =========================================================
     4-3 摩擦力
     ========================================================= */

  /* --- 硬幣斜坡：控制變因，比較接觸面（課本 p.124–125） --- */
  CH['u3-coin'] = {
    title: '硬幣斜坡實驗',
    ask: '把兩種接觸面各放到一條斜坡上，讓硬幣從同樣的高度滑下來，做 3 次，比較誰滑得遠。',
    render(bench, ctx) {
      const C = D.COIN;
      const hs = shuffle(C.heights);
      const heights = [hs[0], hs[1]];
      const mat = [null, null];
      const runs = [];
      let busy = false;
      const cards = shuffle(C.mats).map(m => {
        const c = h('div', 'lab-thing sx-matcard', '<i class="sx-mat ' + m.id + '"></i><span>' + m.t + '</span>');
        c._m = m;
        return c;
      });
      const bank = h('div', 'lab-tools sx-mbank');
      cards.forEach(c => bank.appendChild(c));
      const lanes = h('div', 'sx-clanes');
      const slots = [];
      const coins = [];
      const tracks = [];
      const steppers = [];
      [0, 1].forEach(i => {
        const row = h('div', 'sx-clane');
        const top = h('div', 'sx-clane-top');
        const slot = h('div', 'sx-cslot', '<small>斜坡 ' + (i + 1) + '：放接觸面</small>');
        slot.dataset.lane = String(i);
        const st = stepper('高度', heights[i], 10, 25, 5, 0, '公分', v => { heights[i] = v; });
        top.appendChild(slot);
        top.appendChild(st.el);
        const tr = h('div', 'sx-ctrack');
        const coin = h('span', 'sx-coin', '🪙');
        tr.appendChild(coin);
        row.appendChild(top);
        row.appendChild(tr);
        lanes.appendChild(row);
        slots.push(slot); coins.push(coin); tracks.push(tr); steppers.push(st);
      });
      const rel = btn('🪙 放手', 'orange lab-go');
      const table = h('table', 'lab-table-rec sx-rec');
      table.innerHTML = '<thead><tr><th>次數</th><th>卡紙</th><th>砂紙</th></tr></thead><tbody></tbody>';
      bench.appendChild(bank);
      bench.appendChild(lanes);
      bench.appendChild(rel);
      bench.appendChild(table);
      const board = Board((item, target) => {
        if (busy) return;
        if (target === bank) {
          const i = slots.findIndex(s => s.contains(item));
          if (i >= 0) mat[i] = null;
          bank.appendChild(item);
          return;
        }
        const i = slots.indexOf(target);
        const old = target.querySelector('.sx-matcard');
        if (old && old !== item) { bank.appendChild(old); }
        const j = slots.findIndex(s => s.contains(item));
        if (j >= 0) mat[j] = null;
        target.appendChild(item);
        mat[i] = item._m;
      });
      cards.forEach(c => board.item(c));
      slots.forEach(s => board.target(s));
      board.target(bank);
      rel.addEventListener('click', async () => {
        if (busy) return;
        if (!mat[0] || !mat[1]) { toast('兩條斜坡都要放上接觸面。'); return; }
        if (heights[0] !== heights[1]) {
          toast('兩條斜坡的高度不一樣，這樣比<b>不公平</b>！除了接觸面，其他條件都要相同。〔課本 p.124〕', 3600);
          return;
        }
        busy = true;
        rel.disabled = true;
        const ds = [0, 1].map(i => C.dist(heights[i], mat[i], pick([-1, 0, 1])));
        coins.forEach((c, i) => {
          const w = tracks[i].clientWidth - 30;
          c.style.transition = 'left 1.1s ease-out';
          c.style.left = Math.max(0, ds[i] / 80 * w) + 'px';
        });
        await wait(1300);
        const row = { card: 0, sand: 0 };
        [0, 1].forEach(i => { row[mat[i].id] = ds[i]; });
        runs.push(row);
        const tr = h('tr', '', '<td>第 ' + runs.length + ' 次</td><td>' + row.card + ' 公分</td><td>' + row.sand + ' 公分</td>');
        table.querySelector('tbody').appendChild(tr);
        await wait(400);
        coins.forEach(c => { c.style.transition = 'none'; c.style.left = '0px'; });
        busy = false;
        if (runs.length >= 3) { conclude(); return; }
        rel.disabled = false;
      });
      function conclude() {
        rel.disabled = true;
        cards.forEach(c => c.classList.add('off'));
        steppers.forEach(s => s.lock(true));
        choose(bench, '三次都是這個結果。哪一種接觸面的摩擦力比較大？', [
          { t: '卡紙', ok: false }, { t: '砂紙', ok: true }, { t: '兩種一樣大', ok: false }
        ], o => {
          if (!o.ok) { ctx.finish(false, '摩擦力愈大，阻礙運動愈多，硬幣<b>滑得愈短</b>。砂紙上滑得短，所以砂紙的摩擦力比較大；卡紙比較光滑，摩擦力較小。〔課本 p.124–125〕'); return; }
          choose(bench, '硬幣在斜坡上滑行時，摩擦力的方向和硬幣前進的方向有什麼關係？', [
            { t: '相反，阻礙硬幣前進', ok: true }, { t: '相同，幫硬幣前進', ok: false }, { t: '沒有一定的方向', ok: false }
          ], o2 => ctx.finish(o2.ok, '砂紙比較粗糙，摩擦力較大，硬幣滑得短；卡紙較光滑，滑得遠。摩擦力是<b>阻礙物體運動的力，方向和運動方向相反</b>。實驗時除了接觸面，高度等條件都要相同。〔課本 p.124–125〕'));
        });
      }
      expose({ kind: 'coin', mat: mat, heights: heights, steppers: steppers, slots: slots, cards: cards, rel: rel, get runs() { return runs.length; } });
    }
  };

  /* --- 小車與力的方向：同方向變快、反方向變慢；摩擦力的方向（課本 p.122–125） --- */
  CH['u3-arrow'] = {
    title: '小車與力的箭頭',
    ask: '',
    render(bench, ctx) {
      const rounds = shuffle(['faster', 'slower']).concat(['fric']);
      let ri = 0;
      let mistakes = 0;
      let dir = pick(['right', 'left']);
      let speed = 3;
      let busy = false;
      const lane = h('div', 'sx-arlane');
      const cart = h('div', 'sx-cart', '<span class="sx-cart-art">🛒</span>');
      const note = h('div', 'sx-arnote');
      lane.appendChild(h('div', 'sx-floor2'));
      lane.appendChild(cart);
      const meter = h('div', 'sx-meter');
      const goal = h('p', 'sx-goal');
      const cardsRow = h('div', 'lab-tools');
      const fR = h('div', 'lab-thing sx-force', '');
      const fL = h('div', 'lab-thing sx-force', '');
      fR._d = 'right';
      fL._d = 'left';
      cardsRow.appendChild(fL);
      cardsRow.appendChild(fR);
      bench.appendChild(lane);
      bench.appendChild(meter);
      bench.appendChild(note);
      bench.appendChild(goal);
      bench.appendChild(cardsRow);
      function drawMeter() {
        meter.innerHTML = '<span>速度</span>' + [1, 2, 3, 4, 5].map(i => '<i class="' + (i <= speed ? 'on' : '') + '"></i>').join('') + (speed === 0 ? '<em>停下來了</em>' : '');
      }
      function setup() {
        dir = pick(['right', 'left']);
        speed = 3;
        busy = false;
        cart.classList.toggle('left', dir === 'left');
        cart.classList.remove('stopped');
        const r = rounds[ri];
        const fric = r === 'fric';
        fR.innerHTML = fric ? '<b>摩擦力</b><span class="sx-ar">➡️</span>' : '<span class="sx-ar">➡️</span><span>向右的力</span>';
        fL.innerHTML = fric ? '<b>摩擦力</b><span class="sx-ar">⬅️</span>' : '<span class="sx-ar">⬅️</span><span>向左的力</span>';
        note.textContent = '🛒 小車正在往' + (dir === 'right' ? '右' : '左') + '邊跑。';
        goal.innerHTML = fric
          ? '🎯 第 ' + (ri + 1) + ' 回合：沒有人在推，小車在粗糙的地面上愈滑愈慢。把<b>摩擦力</b>的箭頭放到小車上。'
          : '🎯 第 ' + (ri + 1) + ' 回合：讓小車<b>' + (r === 'faster' ? '變快' : '變慢') + '</b>。把一個力的箭頭放到小車上。';
        ctx.ask('把力的箭頭拖到小車上（或先點箭頭、再點小車）。');
        drawMeter();
      }
      const board = Board(async (item, target) => {
        if (busy) return;
        busy = true;
        const r = rounds[ri];
        const same = item._d === dir;
        let good;
        if (r === 'faster') { good = same; speed = same ? 5 : 1; }
        else if (r === 'slower') { good = !same; speed = same ? 5 : 1; }
        else { good = !same; speed = same ? 5 : 0; }
        if (r === 'fric' && good) cart.classList.add('stopped');
        drawMeter();
        await wait(1100);
        if (good) {
          ri++;
          if (ri >= rounds.length) {
            ctx.finish(mistakes <= 1, '施力的方向和運動方向<b>相同</b>，物體變快；<b>相反</b>，物體變慢。摩擦力是阻礙運動的力，方向和運動方向<b>相反</b>，所以小車愈滑愈慢，最後停下來。〔課本 p.122–125〕');
            return;
          }
          setup();
        } else {
          mistakes++;
          if (mistakes >= 3) { ctx.finish(false, '施力和運動方向相同會變快、相反會變慢；摩擦力的方向和運動方向相反，只會讓物體變慢，不會變快。〔課本 p.122–125〕'); return; }
          toast(r === 'fric' ? '摩擦力不會讓小車愈滑愈快喔！它阻礙運動。再試一次。' : '小車的速度和你想要的相反。想想看箭頭和運動方向的關係，再試一次。', 3200);
          speed = 3;
          drawMeter();
          busy = false;
        }
      });
      board.item(fR);
      board.item(fL);
      board.target(cart);
      board.target(lane);
      setup();
      expose({ kind: 'arrow', get round() { return rounds[ri]; }, get dir() { return dir; }, fR: fR, fL: fL, cart: cart });
    }
  };

  /* --- 增加或減少摩擦力：生活中的應用（課本 p.126–127） --- */
  CH['u3-apply'] = {
    title: '幫忙改良',
    ask: '看看遇到什麼問題，把「讓接觸面變粗糙」或「讓接觸面變光滑」拖到物品上，解決問題。',
    render(bench, ctx) {
      const more = shuffle(D.APPLY.filter(a => a.need === 'more')).slice(0, 2);
      const less = shuffle(D.APPLY.filter(a => a.need === 'less')).slice(0, 2);
      const list = shuffle(more.concat(less));
      let idx = 0;
      let mistakes = 0;
      let busy = false;
      const count = h('div', 'sx-count');
      const obj = h('div', 'sx-apobj');
      const meter = h('div', 'sx-meter fr');
      const out = h('p', 'sx-goal');
      const tools = h('div', 'lab-tools');
      const tMore = h('div', 'lab-thing sx-tool', '<span class="sx-em">🧱</span><b>變粗糙</b><small>加紋路、換成橡膠</small>');
      const tLess = h('div', 'lab-thing sx-tool', '<span class="sx-em">🛢️</span><b>變光滑</b><small>上潤滑油、換光滑材料</small>');
      tMore._k = 'more';
      tLess._k = 'less';
      tools.appendChild(tMore);
      tools.appendChild(tLess);
      bench.appendChild(count);
      bench.appendChild(obj);
      bench.appendChild(meter);
      bench.appendChild(out);
      bench.appendChild(tools);
      let level = 3;
      function drawMeter() {
        meter.innerHTML = '<span>摩擦力</span><small>小</small>' + [1, 2, 3, 4, 5].map(i => '<i class="' + (i <= level ? 'on' : '') + '"></i>').join('') + '<small>大</small>';
      }
      function show() {
        const a = list[idx];
        level = 3;
        busy = false;
        obj.innerHTML = '<span class="sx-apem">' + a.a + '</span><b>' + a.t + '</b><p>' + a.story + '</p>';
        count.textContent = '第 ' + (idx + 1) + ' 題 ／ 共 ' + list.length + ' 題';
        out.textContent = '';
        drawMeter();
      }
      const board = Board(async (item, target) => {
        if (busy) return;
        busy = true;
        const a = list[idx];
        level = item._k === 'more' ? 5 : 1;
        drawMeter();
        if (item._k === a.need) {
          out.innerHTML = '✅ ' + (a.need === 'more' ? '摩擦力變大了，不會再打滑！' : '摩擦力變小了，滑動順暢多了！');
          await wait(1100);
          idx++;
          if (idx >= list.length) {
            ctx.finish(mistakes <= 1, '<b>防滑、抓得牢</b>的設計（雨鞋鞋底、握把、植絨衣架、工作手套）要<b>增加摩擦力</b>；<b>滑得順、減少阻擋</b>的設計（滑草墊紙板、鉸鏈上油、流線型車體、滑水道）要<b>減少摩擦力</b>。〔課本 p.126–127〕');
            return;
          }
          show();
        } else {
          mistakes++;
          out.innerHTML = '❌ ' + (item._k === 'more' ? '摩擦力變大了，問題更嚴重！' : '摩擦力變小了，問題更嚴重！');
          await wait(1300);
          if (mistakes >= 3) { ctx.finish(false, '「' + a.t + '」的問題要' + (a.need === 'more' ? '<b>增加</b>' : '<b>減少</b>') + '摩擦力才能解決。〔課本 p.126–127〕'); return; }
          level = 3;
          drawMeter();
          out.textContent = '';
          busy = false;
        }
      });
      board.item(tMore);
      board.item(tLess);
      board.target(obj);
      show();
      expose({ kind: 'apply', get cur() { return list[idx]; }, tMore: tMore, tLess: tLess, obj: obj });
    }
  };

  /* =========================================================
     4-4 自由落體・總複習
     ========================================================= */
  /* 落體房間：兩個東西從同一高度落下。回傳 { run(air) → Promise } */
  function dropRoom(a, b) {
    const room = h('div', 'sx-room');
    const cols = [a, b].map(o => {
      const col = h('div', 'sx-dcol');
      const ob = h('span', 'sx-dobj', o.e);
      const nm = h('b', 'sx-dname', o.t);
      const tm = h('i', 'sx-dtime', '');
      col.appendChild(ob);
      col.appendChild(nm);
      col.appendChild(tm);
      room.appendChild(col);
      return { ob: ob, tm: tm, o: o };
    });
    const api = {
      el: room, busy: false,
      setAir(air) { room.classList.toggle('vac', !air); },
      async run(air) {
        api.busy = true;
        api.setAir(air);
        const fall = room.clientHeight - 74;
        const ts = cols.map(c => D.DROP.time(c.o, air));
        cols.forEach((c, i) => {
          c.ob.style.transition = 'transform ' + ts[i] + 's cubic-bezier(.45,0,1,1)';
          c.ob.style.transform = 'translateY(' + fall + 'px)';
          c.tm.textContent = '';
          setTimeout(() => { c.tm.textContent = '⏱️ ' + fmt(ts[i]) + ' 秒'; }, ts[i] * 1000);
        });
        await wait(Math.max.apply(null, ts) * 1000 + 700);
        api.busy = false;
        return ts;
      },
      reset() { cols.forEach(c => { c.ob.style.transition = 'none'; c.ob.style.transform = ''; c.tm.textContent = ''; }); }
    };
    return api;
  }
  function airSwitch(onSet) {
    const box = h('div', 'sx-air');
    const on = btn('🌬️ 有空氣的房間', 'stone sx-eye on');
    const off = btn('🚫 沒有空氣的房間（想像實驗）', 'stone sx-eye');
    let air = true;
    function set(v) {
      air = v;
      on.classList.toggle('on', v);
      off.classList.toggle('on', !v);
      onSet(v);
    }
    on.addEventListener('click', () => set(true));
    off.addEventListener('click', () => set(false));
    box.appendChild(on);
    box.appendChild(off);
    return { el: box, get: () => air, set: set, on: on, off: off };
  }

  /* --- 落體實驗：有空氣、沒有空氣（課本 p.128–129） --- */
  CH['u4-drop'] = {
    title: '落體實驗',
    ask: '兩樣東西從同樣的高度同時放手。先在有空氣的房間試試，再到沒有空氣的房間試一次，記下落地的時間。',
    render(bench, ctx) {
      const pair = pick(D.DROP.pairs);
      const pr = shuffle([pair.a, pair.b]);
      const room = dropRoom(pr[0], pr[1]);
      const seen = { air: false, vac: false };
      const sw = airSwitch(v => { if (!room.busy) { room.setAir(v); room.reset(); } });
      const go = btn('⬇️ 放手', 'orange lab-go');
      bench.appendChild(sw.el);
      bench.appendChild(room.el);
      bench.appendChild(go);
      go.addEventListener('click', async () => {
        if (room.busy) return;
        go.disabled = true;
        sw.on.disabled = sw.off.disabled = true;
        room.reset();
        await wait(60);
        const air = sw.get();
        await room.run(air);
        seen[air ? 'air' : 'vac'] = true;
        sw.on.disabled = sw.off.disabled = false;
        go.disabled = false;
        if (seen.air && seen.vac) {
          go.disabled = true;
          sw.on.disabled = sw.off.disabled = true;
          choose(bench, '在有空氣的房間，兩樣東西落地的快慢不一樣。主要的原因是什麼？', [
            { t: '空氣阻力對它們的影響不一樣大', ok: true },
            { t: '地球引力只會拉比較重的那一個', ok: false },
            { t: '空氣把東西往上吹到天花板了', ok: false },
            { t: '兩樣東西落地的快慢，和空氣完全沒有關係', ok: false }
          ], o => {
            if (!o.ok) { ctx.finish(false, pair.ev + '。在有空氣的地方，落下時會受到空氣阻力；沒有空氣阻力，落地的時間就一樣了。〔課本 p.128–129〕'); return; }
            choose(bench, '如果房間裡沒有空氣，從同一高度落下的東西會怎樣？', [
              { t: '不論輕重，同時落地', ok: true }, { t: '重的先落地', ok: false }, { t: '輕的先落地', ok: false }, { t: '都不會落下來', ok: false }
            ], o2 => ctx.finish(o2.ok, pair.ev + '。<b>沒有空氣阻力時，物體落下的快慢和輕重無關</b>，同時落地。〔課本 p.128–129〕'));
          });
        }
      });
      expose({ kind: 'drop', pair: pair, room: room, sw: sw, go: go, seen: seen });
    }
  };

  /* --- 揉紙實驗：空氣阻力和接觸面積（課本 p.128） --- */
  CH['u4-crumple'] = {
    title: '揉紙實驗',
    ask: '',
    render(bench, ctx) {
      const C = D.CRUMPLE;
      const thr = pick([0.5, 1]);
      ctx.ask('調整你的紙揉得多緊，和攤平的紙從同一高度同時放手。要讓你的紙比攤平的紙快落地至少 ' + thr + ' 秒。');
      const names = ['攤平', '稍微揉', '揉一揉', '揉緊', '揉成小團'];
      let lv = 0;
      let busy = false;
      const room = h('div', 'sx-room two');
      room.innerHTML = '<div class="sx-dcol"><div class="sx-sheetbox"><span class="sx-sheet mine"></span></div><b class="sx-dname">你的紙</b><i class="sx-dtime"></i></div>' +
        '<div class="sx-dcol"><div class="sx-sheetbox"><span class="sx-sheet ref"></span></div><b class="sx-dname">攤平的紙</b><i class="sx-dtime"></i></div>';
      const mine = room.querySelector('.mine');
      const ref = room.querySelector('.ref');
      const tms = room.querySelectorAll('.sx-dtime');
      const row = h('div', 'sx-hbtns');
      const bs = names.map((n, i) => {
        const b = btn(n, 'stone sx-hb' + (i === 0 ? ' on' : ''));
        b.dataset.lv = String(i);
        b.addEventListener('click', () => {
          if (busy) return;
          lv = i;
          bs.forEach(x => x.classList.toggle('on', x === b));
          draw();
        });
        row.appendChild(b);
        return b;
      });
      const go = btn('⬇️ 放手', 'orange lab-go');
      bench.appendChild(row);
      bench.appendChild(room);
      bench.appendChild(go);
      function draw() {
        const a = Math.sqrt(C.areas[lv]);
        mine.style.width = (70 * a) + 'px';
        mine.style.height = (70 * a) + 'px';
        mine.style.borderRadius = (lv * 12) + '%';
        mine.classList.toggle('ball', lv >= 3);
        [mine, ref].forEach(s => { s.style.transition = 'none'; s.style.transform = ''; });
        tms.forEach(t => { t.textContent = ''; });
      }
      draw();
      go.addEventListener('click', async () => {
        if (busy) return;
        busy = true;
        go.disabled = true;
        draw();
        await wait(60);
        const fall = room.clientHeight - 110;
        const tm = C.time(lv);
        const tr = C.time(0);
        [[mine, tm, 0], [ref, tr, 1]].forEach(x => {
          x[0].style.transition = 'transform ' + x[1] + 's cubic-bezier(.45,0,1,1)';
          x[0].style.transform = 'translateY(' + fall + 'px)';
          setTimeout(() => { tms[x[2]].textContent = '⏱️ ' + fmt(x[1]) + ' 秒'; }, x[1] * 1000);
        });
        await wait(Math.max(tm, tr) * 1000 + 600);
        busy = false;
        go.disabled = false;
        const diff = Math.round((tr - tm) * 100) / 100;
        if (diff + 1e-9 >= thr) {
          go.disabled = true;
          bs.forEach(b => { b.disabled = true; });
          toast('✅ 你的紙快了 ' + fmt(diff) + ' 秒！', 2200);
          choose(bench, '紙揉成團以後，為什麼落得比較快？', [
            { t: '和空氣接觸的面積變小，空氣阻力變小', ok: true },
            { t: '紙變重了，地球引力變大', ok: false },
            { t: '紙團裡的空氣把它往下推', ok: false },
            { t: '揉過的紙不會受到地球引力', ok: false }
          ], o => ctx.finish(o.ok, '紙揉成團，和空氣接觸的面積變小，受到的空氣阻力變小，所以<b>落得比較快</b>。紙還是同一張，重量沒變，地球引力也沒變。〔課本 p.128〕'));
        } else {
          toast('只快了 ' + fmt(Math.max(0, diff)) + ' 秒，還不夠。再調整一下，揉得更緊？', 2800);
        }
      });
      expose({ kind: 'crumple', thr: thr, bs: bs, go: go, get lv() { return lv; } });
    }
  };

  /* --- 六種力配對（課本 p.108–109；重點整理） --- */
  CH['u4-force6'] = {
    title: '六種力配對',
    ask: '把每張情境卡拖到它的力的名稱上（也可以先點卡片、再點名稱）。',
    render(bench, ctx) {
      let wrong = 0;
      let placed = 0;
      const groups = { touch: '🤝 接觸力', far: '🌐 超距力' };
      const slotsBox = h('div', 'sx-fgroups');
      const slots = {};
      ['touch', 'far'].forEach(g => {
        const box = h('div', 'sx-fgroup ' + g, '<h4>' + groups[g] + '</h4>');
        const grid = h('div', 'sx-fslots');
        D.FORCES.filter(f => f.group === g).forEach(f => {
          const s = h('div', 'sx-fslot', '<b>' + f.t + '</b>');
          s.dataset.f = f.id;
          slots[f.id] = s;
          grid.appendChild(s);
        });
        box.appendChild(grid);
        slotsBox.appendChild(box);
      });
      const tray = h('div', 'lab-tools sx-ftray');
      const cards = shuffle(D.SIX).map(c => {
        const el = h('div', 'lab-thing sx-fcard', '<span class="sx-em">' + c.a + '</span><span>' + c.t + '</span>');
        el._c = c;
        tray.appendChild(el);
        return el;
      });
      bench.appendChild(slotsBox);
      bench.appendChild(tray);
      const board = Board((item, target) => {
        if (item._c.f === target.dataset.f) {
          item.classList.add('off', 'placed');
          target.appendChild(item);
          target.classList.add('ok');
          placed++;
          if (placed >= D.SIX.length) ctx.finish(wrong <= 2, '<b>人力、獸力、風力、水力</b>要碰到物體才有作用，是接觸力；<b>磁力、地球引力</b>不用碰到物體也能作用，是超距力。〔課本 p.108–109〕');
        } else {
          wrong++;
          item.classList.add('wiggle');
          setTimeout(() => item.classList.remove('wiggle'), 600);
          if (wrong >= 4) { ctx.finish(false, '配對時想一想：這個力是誰出的？人、動物、風、水、磁鐵，還是地球？〔課本 p.108–109〕'); return; }
          toast('不太對，想想這個力是誰出的。');
        }
      });
      cards.forEach(c => board.item(c));
      D.FORCES.forEach(f => board.target(slots[f.id], it => !slots[f.id].querySelector('.sx-fcard')));
      expose({ kind: 'force6', cards: cards, slots: slots });
    }
  };

  /* =========================================================
     魔王：力與運動大魔王
     ========================================================= */

  /* --- 魔王：用彈簧比出神祕袋的重量（課堂練習 4-2） --- */
  CH['boss-match'] = {
    title: '神祕袋有多重？',
    ask: '神祕袋讓左邊的彈簧伸長了。在右邊的彈簧掛砝碼，掛到兩邊的彈簧一樣長，就能知道神祕袋有多重。',
    render(bench, ctx) {
      const S = D.SPRING;
      const k = pick(S.k);
      const L0 = pick(S.L0);
      const units = pick([2, 3, 4, 5]);
      const weight = units * S.unit;
      let mistakes = 0;
      const lr = springRig(L0, k, { ruler: false });
      const rr = springRig(L0, k, { ruler: false });
      lr.fixed = units;
      lr.stack.innerHTML = '<div class="sx-bag">❓</div>';
      lr.update();
      rr.tip.style.display = 'none';
      lr.tip.style.display = 'none';
      const wrap = h('div', 'sx-match');
      const lcol = h('div', 'sx-mcol', '<small>神祕袋</small>');
      lcol.appendChild(lr.el);
      const rcol = h('div', 'sx-mcol', '<small>砝碼（每個 ' + S.unit + ' 公克重）</small>');
      rcol.appendChild(rr.el);
      const guide = h('div', 'sx-guide');
      wrap.appendChild(lcol);
      wrap.appendChild(rcol);
      wrap.appendChild(guide);
      const bank = h('div', 'sx-wbank');
      const wts = [];
      for (let i = 0; i < S.limit; i++) { const w = weightChip(); wts.push(w); bank.appendChild(w); }
      const msg = h('div', 'sx-gap-msg', '還沒比。');
      const cmp = btn('📏 比一比', 'wood');
      const ans = stepper('神祕袋重', 0, 0, 200, 20, 0, '公克重');
      const done = btn('✍️ 這是我的答案', 'orange');
      const ansRow = h('div', 'sx-read');
      ansRow.appendChild(ans.el);
      ansRow.appendChild(done);
      bench.appendChild(wrap);
      bench.appendChild(bank);
      bench.appendChild(cmp);
      bench.appendChild(msg);
      bench.appendChild(ansRow);
      function place() { guide.style.top = (lr.len() * PX + 30) + 'px'; }
      place();
      const board = Board((item, target) => {
        if (target === bank) { bank.appendChild(item); rr.update(); return; }
        rr.stack.appendChild(item);
        rr.update();
      });
      wts.forEach(w => board.item(w));
      board.target(bank);
      board.target(rr.hang);
      board.target(rr.hook);
      cmp.addEventListener('click', () => {
        const d = Math.round((rr.len() - lr.len()) * 100) / 100;
        msg.textContent = d === 0 ? '✅ 兩邊的彈簧一樣長！' : d < 0 ? '右邊的彈簧比較短，再掛一些砝碼。' : '右邊的彈簧比較長，拿掉一些砝碼。';
      });
      done.addEventListener('click', () => {
        if (ans.get() === weight) {
          done.disabled = true;
          ans.lock(true);
          ctx.finish(true, '兩邊彈簧一樣長，表示受到的力一樣大。右邊掛了 ' + units + ' 個砝碼，' + units + '×' + S.unit + '＝<b>' + weight + ' 公克重</b>，神祕袋就是這麼重。〔課堂練習 4-2〕');
          return;
        }
        mistakes++;
        if (mistakes >= 2) { done.disabled = true; ctx.finish(false, '要先把兩邊掛到一樣長：右邊要掛 ' + units + ' 個砝碼，神祕袋才是 ' + weight + ' 公克重。伸長長度相同，表示受力一樣。〔課堂練習 4-2〕'); return; }
        toast('再算算看：右邊要掛幾個砝碼，兩邊才一樣長？每個砝碼是 ' + S.unit + ' 公克重。', 3200);
      });
      expose({ kind: 'match', units: units, weight: weight, rr: rr, ans: ans, done: done, wts: wts });
    }
  };

  /* --- 魔王：先預測，再放手（拔河） --- */
  CH['boss-tug'] = {
    title: '預測拔河結果',
    ask: '看兩邊彈簧秤的力，先預測迴紋針會怎麼動：把「我的預測」拖到答案框，再放開手指驗證。',
    render(bench, ctx) {
      const res = pick(['left', 'stay', 'right']);
      const l = pick([50, 100, 150, 200]);
      const r = pick(D.TUG.pool(res, l));
      const rig = tugRig(l, r);
      const zones = h('div', 'sx-zones');
      const zs = ['left', 'stay', 'right'].map(z => {
        const el = h('div', 'sx-zone', '<small>' + DIRN[z] + '</small>');
        el.dataset.z = z;
        zones.appendChild(el);
        return el;
      });
      const chip = h('div', 'lab-thing sx-chip', '<span class="sx-em">📎</span><b>我的預測</b>');
      const bank = h('div', 'lab-tools');
      bank.appendChild(chip);
      const rel = btn('✋ 放開手指', 'orange lab-go');
      rel.disabled = true;
      let guess = null;
      bench.appendChild(rig.el);
      bench.appendChild(zones);
      bench.appendChild(bank);
      bench.appendChild(rel);
      const board = Board((item, target) => {
        zs.forEach(z => { if (z !== target && z.contains(item)) z.removeChild(item); });
        if (target === bank) { bank.appendChild(item); guess = null; rel.disabled = true; return; }
        target.appendChild(item);
        guess = target.dataset.z;
        rel.disabled = false;
      });
      board.item(chip);
      zs.forEach(z => board.target(z));
      board.target(bank);
      rel.addEventListener('click', async () => {
        rel.disabled = true;
        chip.classList.add('off');
        const out = rig.release();
        await wait(1000);
        ctx.finish(out === guess, '左邊 ' + l + '、右邊 ' + r + ' 公克重：' + (out === 'stay' ? '兩邊一樣大，迴紋針<b>不動</b>' : '迴紋針往力<b>較大</b>的那一邊（' + (out === 'left' ? '左邊' : '右邊') + '）<b>移動</b>') + '。〔課本 p.120–122〕');
      });
      expose({ kind: 'bosstug', res: res, l: l, r: r, chip: chip, zones: zs, rel: rel });
    }
  };

  /* --- 魔王：設計一個公平的實驗（控制變因） --- */
  CH['boss-design'] = {
    title: '設計公平的實驗',
    ask: '',
    render(bench, ctx) {
      const G = D.DESIGN;
      const goal = pick(G.goals);
      let mistakes = 0;
      const diff = {};
      G.vars.forEach(v => { diff[v.id] = false; });
      ctx.ask('想知道：' + goal.q + '請設定兩條斜坡，只讓你想測的那個條件「不一樣」，其他都要「一樣」。');
      const rows = h('div', 'sx-dvars');
      const pv = h('div', 'sx-dprev');
      const btns = {};
      G.vars.forEach(v => {
        const row = h('div', 'sx-dvar', '<span class="sx-dvar-n">' + v.t + '</span>');
        const same = btn('兩邊一樣', 'stone sx-eye on');
        const dif = btn('兩邊不一樣', 'stone sx-eye');
        same.addEventListener('click', () => { diff[v.id] = false; same.classList.add('on'); dif.classList.remove('on'); preview(); });
        dif.addEventListener('click', () => { diff[v.id] = true; dif.classList.add('on'); same.classList.remove('on'); preview(); });
        row.appendChild(same);
        row.appendChild(dif);
        rows.appendChild(row);
        btns[v.id] = { same: same, dif: dif };
      });
      const go = btn('▶️ 開始實驗', 'orange lab-go');
      const tracks = h('div', 'sx-clanes');
      const coins = [];
      const trs = [];
      ['A', 'B'].forEach(n => {
        const row = h('div', 'sx-clane', '<div class="sx-clane-top"><b>斜坡 ' + n + '</b></div>');
        const tr = h('div', 'sx-ctrack');
        const coin = h('span', 'sx-coin', '🪙');
        tr.appendChild(coin);
        row.appendChild(tr);
        tracks.appendChild(row);
        coins.push(coin);
        trs.push(tr);
      });
      bench.appendChild(rows);
      bench.appendChild(pv);
      bench.appendChild(go);
      bench.appendChild(tracks);
      function cfg(side) {
        const v = G.vars;
        return v.map(x => (side === 'a' || !diff[x.id]) ? x.a : x.b).join('・');
      }
      function preview() {
        pv.innerHTML = '<div><b>斜坡 A</b>：' + cfg('a') + '</div><div><b>斜坡 B</b>：' + cfg('b') + '</div>';
      }
      preview();
      go.addEventListener('click', async () => {
        const others = G.vars.filter(v => v.id !== goal.v && diff[v.id]);
        if (!diff[goal.v] || others.length) {
          mistakes++;
          const msg = others.length
            ? '「' + others[0].t + '」兩邊也不一樣了，結果就分不出是誰造成的。<b>不公平</b>！〔課本 p.124〕'
            : '你想知道的「' + G.vars.find(v => v.id === goal.v).t + '」兩邊要<b>不一樣</b>，才比得出來。';
          if (mistakes >= 3) { go.disabled = true; ctx.finish(false, '公平的實驗：只改變想知道的那一個條件，其他條件都要相同。〔課本 p.124〕'); return; }
          toast(msg, 3600);
          return;
        }
        go.disabled = true;
        Object.keys(btns).forEach(k => { btns[k].same.disabled = btns[k].dif.disabled = true; });
        const C = D.COIN;
        const hA = goal.v === 'height' ? G.h.a : G.midH;
        const hB = goal.v === 'height' ? G.h.b : G.midH;
        const mA = C.mats[0];
        const mB = goal.v === 'mat' ? C.mats[1] : C.mats[0];
        const ds = [C.dist(hA, mA, 0), C.dist(hB, mB, 0)];
        coins.forEach((c, i) => {
          const w = trs[i].clientWidth - 30;
          c.style.transition = 'left 1.1s ease-out';
          c.style.left = Math.max(0, ds[i] / 80 * w) + 'px';
          trs[i].appendChild(h('span', 'sx-cres', ds[i] + ' 公分')).style.left = '8px';
        });
        await wait(1500);
        const opts = goal.v === 'height'
          ? [{ t: '高度愈高，硬幣滑得愈遠', ok: true }, { t: '高度愈高，硬幣滑得愈近', ok: false }, { t: '高度不會影響滑行的距離', ok: false }]
          : [{ t: '砂紙上滑得比較短，砂紙的摩擦力比較大', ok: true }, { t: '砂紙上滑得比較短，砂紙的摩擦力比較小', ok: false }, { t: '接觸面的材質不會影響滑行的距離', ok: false }];
        choose(bench, '看實驗結果（斜坡 A ' + ds[0] + ' 公分、斜坡 B ' + ds[1] + ' 公分），可以得到什麼結論？', opts, o => ctx.finish(o.ok,
          '只改變「' + G.vars.find(v => v.id === goal.v).t + '」，其他條件都相同，才是公平的實驗。結果：' + (goal.v === 'height' ? '從愈高處滑下，滑得愈遠。' : '摩擦力愈大，阻礙運動愈多，滑行距離愈短。') + '〔課本 p.124–125〕'));
      });
      expose({ kind: 'design', goal: goal, btns: btns, go: go });
    }
  };

  /* --- 魔王：先預測誰先落地，再想辦法讓它們同時落地 --- */
  CH['boss-drop'] = {
    title: '誰先落地？',
    ask: '先預測：在有空氣的房間，哪一樣東西先落地？把兩樣東西拖到名次框裡，再放手驗證。',
    render(bench, ctx) {
      const pair = pick(D.DROP.pairs);
      const pr = shuffle([pair.a, pair.b]);
      const winner = D.DROP.time(pair.a, true) < D.DROP.time(pair.b, true) ? pair.a : pair.b;
      const room = dropRoom(pr[0], pr[1]);
      room.setAir(true);
      const sw = airSwitch(v => { if (!room.busy) room.setAir(v); });
      sw.el.hidden = true;
      const slots = h('div', 'sx-slots two');
      const sl = ['先落地', '後落地'].map((t, i) => {
        const s = h('div', 'sx-slot', '<small>' + t + '</small>');
        s.dataset.rank = String(i + 1);
        slots.appendChild(s);
        return s;
      });
      const bank = h('div', 'sx-bank');
      const chips = shuffle(pr).map(o => {
        const c = h('div', 'lab-thing sx-chip', '<span class="sx-em">' + o.e + '</span><b>' + o.t + '</b>');
        c._o = o;
        bank.appendChild(c);
        return c;
      });
      const go = btn('⬇️ 放手', 'orange lab-go');
      go.disabled = true;
      bench.appendChild(slots);
      bench.appendChild(bank);
      bench.appendChild(sw.el);
      bench.appendChild(room.el);
      bench.appendChild(go);
      let stage = 'predict';
      let predOk = false;
      function refresh() { go.disabled = stage === 'predict' ? !sl.every(s => s.querySelector('.sx-chip')) : false; }
      const board = Board((item, target) => {
        if (stage !== 'predict') return;
        if (target === bank) { bank.appendChild(item); refresh(); return; }
        const old = target.querySelector('.sx-chip');
        if (old && old !== item) bank.appendChild(old);
        target.appendChild(item);
        refresh();
      });
      chips.forEach(c => board.item(c));
      sl.forEach(s => board.target(s));
      board.target(bank);
      go.addEventListener('click', async () => {
        if (room.busy) return;
        go.disabled = true;
        if (stage === 'predict') {
          const first = sl[0].querySelector('.sx-chip')._o;
          predOk = first === winner;
          chips.forEach(c => c.classList.add('off'));
          await room.run(true);
          stage = 'vac';
          ctx.ask((predOk ? '預測對了！' : '結果和預測不一樣。') + winner.t + '先落地，這是空氣阻力造成的。現在想辦法讓兩樣東西<b>同時落地</b>。');
          sw.el.hidden = false;
          room.reset();
          go.disabled = false;
          return;
        }
        room.reset();
        await wait(60);
        const air = sw.get();
        sw.on.disabled = sw.off.disabled = true;
        const ts = await room.run(air);
        sw.on.disabled = sw.off.disabled = false;
        if (ts[0] === ts[1]) {
          go.disabled = true;
          ctx.finish(predOk, (predOk ? '' : '預測錯了，沒關係：') + pair.ev + '，所以在有空氣的房間，' + winner.t + '先落地。拿掉空氣以後，<b>沒有空氣阻力，物體落下的快慢和輕重無關，同時落地</b>。〔課本 p.128–129〕');
          return;
        }
        toast('還是沒有同時落地。想一想，是什麼讓它們落得不一樣快？', 3000);
        go.disabled = false;
      });
      expose({ kind: 'bossdrop', winner: winner, chips: chips, sl: sl, go: go, sw: sw, get stage() { return stage; } });
    }
  };
  /* ---------- 關卡 ---------- */
  const STATIONS = [
    { id: 'u1', tag: '4-1', name: '引力遊樂場', icon: '🎢', foe: { art: '🌀', name: '引力漩渦怪' },
      list: ['u1-contact', 'u1-race', 'u1-slide'] },
    { id: 'u2', tag: '4-2', name: '彈簧工坊', icon: '🪀', foe: { art: '🐛', name: '彈彈怪' },
      list: ['u2-spring', 'u2-scale', 'u2-tug'] },
    { id: 'u3', tag: '4-3', name: '摩擦力賽道', icon: '🛷', foe: { art: '🔥', name: '火花怪' },
      list: ['u3-coin', 'u3-arrow', 'u3-apply'] },
    { id: 'u4', tag: '4-4', name: '落體實驗室', icon: '🪂', foe: { art: '☁️', name: '空氣阻力雲' },
      list: ['u4-drop', 'u4-crumple', 'u4-force6'] },
    { id: 'boss', tag: '魔王', name: '力與運動魔王', icon: '🦾', foe: { art: '👹', name: '大力士魔王' }, boss: true,
      list: ['boss-match', 'boss-tug', 'boss-design', 'boss-drop'] }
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
    $('topTitle').textContent = id === 'mapScreen' ? '⚙️ 力與運動實驗室' : '⚙️ ' + run.st.tag + ' ' + run.st.name;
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
    $('foe').classList.add('down');
    burstConfetti();
    await wait(600);
    const idx = STATIONS.indexOf(run.st);
    const nextSt = STATIONS[idx + 1];
    await modal(run.st.boss
      ? '<h3>🏆 打倒大力士魔王了！</h3><p>你用彈簧、拔河、斜坡和落體實驗，把力與運動的祕密全都搞懂了，實驗室恢復和平！</p>'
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
    $('topTitle').textContent = '⚙️ 力與運動實驗室';
    renderMap();
    root.scrollTo(0, 0);
  }

  /* 返回鍵：地圖 → 互動專區；關卡 → 地圖（只往上一層） */
  $('backBtn').addEventListener('click', async () => {
    if (!run) { root.location.href = '../../interactive/'; return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>',
      [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續實驗', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  doc.addEventListener('el-auth', () => { if (!run) renderMap(); });
  renderMap();

  root.SciLab4 = { STATIONS: STATIONS, CH: CH, T: T, start: id => startStage(byId(id)), map: toMap };
})(window);
