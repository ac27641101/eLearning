/* 英文小鎮冒險（互動專區）。五上英文 Unit 3–4 期末範圍的互動闖關。
   內容只取自 lab-data.js（課本內容包的字、句、人名、作息）。
   不讀也不寫星星分數，自己的進度只放在 localStorage 的 lab-en: 開頭。
   沒有任何音樂或音效；只有瀏覽器的英文語音朗讀（speechSynthesis），讓孩子練聽力。 */
(function (root) {
  'use strict';

  const doc = root.document;
  const D = root.ENLAB_DATA;
  const $ = id => doc.getElementById(id);
  const KEY = 'lab-en:';
  const TITLE = '🏘️ 英文小鎮冒險';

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
  const sample = (a, n) => shuffle(a).slice(0, n);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  /* ---------- 儲存（只用 lab-en:） ---------- */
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

  /* ---------- 英文語音（只有朗讀，沒有音效） ---------- */
  function enVoice() {
    if (!root.speechSynthesis) return null;
    const voices = root.speechSynthesis.getVoices() || [];
    const enUS = voices.filter(v => /en[-_]US/i.test(v.lang));
    return enUS.find(v => /female|samantha|karen|google us english|zira|jenny/i.test(v.name)) || enUS[0] || voices.find(v => /^en/i.test(v.lang)) || null;
  }
  function speak(text, rate) {
    return new Promise(resolve => {
      if (!root.speechSynthesis || !root.SpeechSynthesisUtterance) { resolve('none'); return; }
      const voices = root.speechSynthesis.getVoices() || [];
      const voice = enVoice();
      if (voices.length && !voice) { resolve('none'); return; }
      try {
        root.speechSynthesis.cancel();
        const u = new root.SpeechSynthesisUtterance(String(text));
        u.lang = 'en-US';
        u.rate = rate || 0.9;
        if (voice) u.voice = voice;
        let done = false;
        const fin = s => { if (done) return; done = true; resolve(s); };
        u.onend = () => fin('ok');
        u.onerror = () => fin('err');
        root.speechSynthesis.speak(u);
        setTimeout(() => fin('ok'), 15000);
      } catch (err) { resolve('err'); }
    });
  }
  function stopSpeech() {
    try { if (root.speechSynthesis) root.speechSynthesis.cancel(); } catch (e) { /* 略 */ }
  }
  /* 🔊 聽／🐢 慢慢聽。沒有英文語音的裝置：請大人念，或按「看文字」。 */
  function sayBar(text, auto) {
    const el = h('div', 'en-say');
    el.innerHTML = '<button type="button" class="px-btn en-say-btn" data-rate="0.9" aria-label="聽">🔊 聽</button>' +
      '<button type="button" class="px-btn stone en-say-btn" data-rate="0.65" aria-label="慢慢聽">🐢 慢慢聽</button>' +
      '<p class="en-voice-note" hidden>這台裝置沒有英文語音。請大人念給你聽，或按「看文字」。<button type="button" class="px-btn wood en-show-text">看文字</button></p>' +
      '<p class="en-say-text" lang="en" hidden></p>';
    const note = el.querySelector('.en-voice-note');
    const shown = el.querySelector('.en-say-text');
    function play(rate) {
      speak(text, rate).then(st => { if (st !== 'ok') note.hidden = false; });
    }
    el.querySelectorAll('.en-say-btn').forEach(b => b.addEventListener('click', () => play(+b.dataset.rate)));
    el.querySelector('.en-show-text').addEventListener('click', () => { shown.textContent = text; shown.hidden = false; });
    if (auto !== false) setTimeout(() => { if (el.isConnected) play(0.9); }, 350);
    return { el: el, play: play };
  }

  /* ---------- 時間與文字 ---------- */
  const NUM = ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'];
  const MIN = { 0: "o'clock", 10: 'ten', 15: 'fifteen', 20: 'twenty', 30: 'thirty', 50: 'fifty' };
  const timeWords = (hh, mm) => NUM[hh % 12] + ' ' + MIN[mm];
  const digits = (hh, mm) => hh + ':' + (mm < 10 ? '0' + mm : mm);
  const fmt = (s, pos) => s.replace('{pos}', pos);
  const POS = { I: 'my', you: 'your', he: 'his', she: 'her', they: 'their' };
  const PRON = { he: 'He', she: 'She' };
  const EM = s => '<span class="en-em" aria-hidden="true">' + s + '</span>';

  function clockSvg(hh, mm) {
    const pt = (deg, len) => {
      const r = (deg - 90) * Math.PI / 180;
      return [(50 + Math.cos(r) * len).toFixed(1), (50 + Math.sin(r) * len).toFixed(1)];
    };
    let s = '<svg class="en-clock" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" fill="#fff8e6" stroke="#232323" stroke-width="4"/>';
    for (let i = 0; i < 12; i++) {
      const a = pt(i * 30, 38);
      const n = i === 0 ? 12 : i;
      s += '<text x="' + a[0] + '" y="' + (+a[1] + 3.2) + '" font-size="9" font-weight="700" text-anchor="middle" fill="#232323">' + n + '</text>';
    }
    const hp = pt((hh % 12) * 30 + mm * 0.5, 22);
    const mp = pt(mm * 6, 33);
    s += '<line x1="50" y1="50" x2="' + hp[0] + '" y2="' + hp[1] + '" stroke="#232323" stroke-width="5" stroke-linecap="round"/>';
    s += '<line x1="50" y1="50" x2="' + mp[0] + '" y2="' + mp[1] + '" stroke="#d1352b" stroke-width="3.2" stroke-linecap="round"/>';
    s += '<circle cx="50" cy="50" r="3" fill="#232323"/></svg>';
    return s;
  }

  /* ---------- 拖拉板：拖曳，或先點物品再點目標。觸控用 pointer events。 ---------- */
  function Board(onDrop) {
    const items = new Set();
    const targets = new Set();
    let sel = null;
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
    function tapTarget(t, x, y) {
      if (sel && ok(sel, t)) {
        const s = sel;
        select(null);
        onDrop(s, t, x, y);
        return true;
      }
      return false;
    }
    return {
      item(el, opts) {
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
            /* iPad 拖曳結束時偶爾送 pointercancel 而不是 pointerup：放開的位置如果是可以放的地方，一樣算放下去。 */
            let x = ev.clientX;
            let y = ev.clientY;
            if (cancelled && d.moved && !hit(x, y, el)) { x = d.lx; y = d.ly; }
            if (d.moved) {
              const t = hit(x, y, el);
              if (t) onDrop(el, t, x, y);
            } else if (!cancelled) {
              if (targets.has(el) && tapTarget(el, x, y)) return;
              if (opts && opts.tap) opts.tap(el, select);
              else select(el);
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
          tapTarget(el, e.clientX, e.clientY);
        });
      },
      select: select,
      clear() { select(null); },
      refresh: mark
    };
  }

  function btn(label, cls) {
    const b = h('button', 'px-btn ' + (cls || ''), label);
    b.type = 'button';
    return b;
  }
  function progLine(i, n) {
    return h('div', 'en-prog', '<span>' + (i + 1) + ' / ' + n + '</span>' + Array.from({ length: n }, (_, k) => '<i class="' + (k < i ? 'done' : k === i ? 'now' : '') + '"></i>').join(''));
  }

  /* ================= 玩法 1：聽句子，點對的圖 ================= */
  /* rounds: [{ say, correct, opts: [{ id, html, big }] }] */
  function listenTap(bench, ctx, rounds) {
    let i = 0;
    let mistakes = 0;
    function show() {
      const r = rounds[i];
      bench.innerHTML = '';
      bench.appendChild(progLine(i, rounds.length));
      bench.appendChild(sayBar(r.say).el);
      const grid = h('div', 'en-picks n' + r.opts.length + (r.opts[0].big ? ' big' : ''));
      let locked = false;
      shuffle(r.opts).forEach(o => {
        const b = h('button', 'en-pick', o.html);
        b.type = 'button';
        b.dataset.id = o.id;
        b.setAttribute('aria-label', o.label || '選項');
        b.addEventListener('click', () => {
          if (locked || b.disabled) return;
          if (o.id === r.correct) {
            locked = true;
            b.classList.add('right');
            ctx.setPeek(null);
            setTimeout(() => { i++; if (i >= rounds.length) ctx.finish(mistakes === 0); else show(); }, 750);
          } else {
            mistakes++;
            b.classList.add('wrong');
            b.disabled = true;
            ctx.wrong(r.hint || '再聽一次，看看哪一張圖才對。');
          }
        });
        grid.appendChild(b);
      });
      bench.appendChild(grid);
      ctx.setPeek(() => ({ type: 'pick', id: r.correct }));
    }
    show();
  }

  /* ================= 玩法 2：字母卡／圖卡放進格子（拼字、排順序共用） =================
     spec: { n, tiles: [{ key, html, cls }], answer: [key...], slotCls, tileCls, label, wrongMsg } */
  function slotBoard(host, ctx, spec, onResult) {
    const slotsBox = h('div', 'en-slots ' + (spec.slotsCls || ''));
    slotsBox.style.setProperty('--n', spec.n);
    const bank = h('div', 'en-bank ' + (spec.bankCls || ''));
    const check = btn(spec.label || '✔ 檢查', 'orange en-check');
    check.disabled = true;
    const board = Board(onDrop);
    const slots = [];
    for (let k = 0; k < spec.n; k++) {
      const s = h('div', 'en-slot ' + (spec.slotCls || ''));
      s.dataset.i = String(k);
      if (spec.numbered) s.setAttribute('data-no', String(k + 1));
      board.target(s);
      slots.push(s);
      slotsBox.appendChild(s);
    }
    board.target(bank);
    const tiles = shuffle(spec.tiles).map(t => {
      const el = h('div', 'en-tile ' + (t.cls || ''), t.html);
      el.dataset.key = t.key;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      board.item(el, { tap: el2 => tapTile(el2) });
      bank.appendChild(el);
      return el;
    });
    function emptySlot() { return slots.find(s => !s.firstElementChild && !s.classList.contains('off')); }
    function refresh() {
      check.disabled = !slots.every(s => s.firstElementChild);
      tiles.forEach(t => t.classList.remove('bad'));
    }
    function tapTile(el) {
      if (el.parentElement && el.parentElement.classList.contains('en-slot')) { bank.appendChild(el); refresh(); return; }
      const s = emptySlot();
      if (s) { s.appendChild(el); refresh(); }
    }
    function onDrop(el, t) {
      if (t === bank) { bank.appendChild(el); refresh(); return; }
      const old = el.parentElement;
      const occ = t.firstElementChild;
      if (occ && occ !== el) {
        if (old && old.classList.contains('en-slot')) old.appendChild(occ); else bank.appendChild(occ);
      }
      t.appendChild(el);
      refresh();
    }
    check.addEventListener('click', () => {
      if (check.disabled) return;
      const got = slots.map(s => s.firstElementChild ? s.firstElementChild.dataset.key : '');
      const bad = [];
      got.forEach((g, k) => { if (g !== spec.answer[k]) bad.push(k); });
      if (!bad.length) {
        slots.forEach(s => s.classList.add('right', 'off'));
        tiles.forEach(t => t.classList.add('off'));
        check.disabled = true;
        ctx.setPeek(null);
        onResult(true);
        return;
      }
      onResult(false);
      bad.forEach(k => slots[k].firstElementChild.classList.add('bad'));
      const keep = slots.map((s, k) => bad.indexOf(k) < 0);
      setTimeout(() => {
        slots.forEach((s, k) => {
          const t = s.firstElementChild;
          if (!t) return;
          if (keep[k] && spec.lockRight !== false) { t.classList.add('off'); s.classList.add('off', 'right'); } else { t.classList.remove('bad'); bank.appendChild(t); }
        });
        refresh();
      }, 900);
    });
    host.appendChild(slotsBox);
    host.appendChild(bank);
    host.appendChild(check);
    ctx.setPeek(() => ({ type: 'slots', answer: spec.answer.slice() }));
    return { slots: slots, bank: bank };
  }

  /* ================= 玩法 3：聽單字、看圖，拖字母拼出來 ================= */
  function spellGame(bench, ctx, words) {
    let i = 0;
    let mistakes = 0;
    function show() {
      const w = words[i];
      const letters = w.w.split('');
      const extras = sample('abcdefghijklmnopqrstuvwxyz'.split('').filter(c => letters.indexOf(c) < 0), 2);
      bench.innerHTML = '';
      bench.appendChild(progLine(i, words.length));
      const top = h('div', 'en-spell-top');
      top.appendChild(h('div', 'en-big-em', EM(w.em)));
      top.appendChild(sayBar(w.w).el);
      bench.appendChild(top);
      const wrap = h('div', 'en-spell');
      bench.appendChild(wrap);
      slotBoard(wrap, ctx, {
        n: letters.length,
        tiles: letters.concat(extras).map((c, k) => ({ key: c, html: c, cls: 'letter', id: k })),
        answer: letters,
        label: '✔ 檢查拼字',
        slotCls: 'letter'
      }, ok => {
        if (ok) {
          setTimeout(() => { i++; if (i >= words.length) ctx.finish(mistakes === 0); else show(); }, 800);
        } else {
          mistakes++;
          ctx.wrong('拼字還有地方不對（紅色的字母放錯了）。再聽一次！');
        }
      });
    }
    show();
  }

  /* ================= 玩法 4：用字卡排出句子 ================= */
  /* items: [{ ask, scene?, say?, answer, extra: [...] }] */
  function buildGame(bench, ctx, items) {
    let i = 0;
    let mistakes = 0;
    function show() {
      const it = items[i];
      bench.innerHTML = '';
      bench.appendChild(progLine(i, items.length));
      bench.appendChild(h('p', 'en-ask', esc(it.ask)));
      if (it.scene) bench.appendChild(h('div', 'en-scene', it.scene));
      if (it.say) bench.appendChild(sayBar(it.say).el);
      const strip = h('div', 'en-strip');
      const bank = h('div', 'en-bank words');
      const check = btn('✔ 檢查句子', 'orange en-check');
      check.disabled = true;
      const board = Board(onDrop);
      strip._noSelf = false;
      board.target(strip);
      board.target(bank);
      strip.classList.add('dd-strip');
      const toks = it.answer.split(' ').concat(it.extra || []);
      shuffle(toks).forEach(t => {
        const el = h('div', 'en-tile word', esc(t));
        el.dataset.key = t;
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        board.item(el, { tap: el2 => {
          if (el2.parentElement === strip) bank.appendChild(el2); else strip.appendChild(el2);
          refresh();
        } });
        bank.appendChild(el);
      });
      function refresh() {
        check.disabled = !strip.children.length;
        strip.classList.toggle('empty', !strip.children.length);
        strip.querySelectorAll('.bad').forEach(x => x.classList.remove('bad'));
      }
      function onDrop(el, t, x, y) {
        if (t === bank) bank.appendChild(el);
        else {
          const kids = Array.prototype.filter.call(strip.children, c => c !== el);
          let idx = 0;
          kids.forEach((c, k) => {
            const r = c.getBoundingClientRect();
            if (y > r.bottom || (y >= r.top && x > r.left + r.width / 2)) idx = k + 1;
          });
          if (idx >= kids.length) strip.appendChild(el); else strip.insertBefore(el, kids[idx]);
        }
        refresh();
      }
      strip.classList.add('empty');
      check.addEventListener('click', () => {
        if (check.disabled) return;
        const got = Array.prototype.map.call(strip.children, c => c.dataset.key);
        const gotS = got.join(' ');
        if (gotS === it.answer) {
          strip.classList.add('right');
          Array.prototype.forEach.call(strip.children, c => c.classList.add('off'));
          check.disabled = true;
          ctx.setPeek(null);
          if (it.say) speak(it.answer, 0.9);
          setTimeout(() => { i++; if (i >= items.length) ctx.finish(mistakes === 0); else show(); }, 900);
          return;
        }
        mistakes++;
        const ans = it.answer.split(' ');
        Array.prototype.forEach.call(strip.children, (c, k) => { if (c.dataset.key !== ans[k]) c.classList.add('bad'); });
        ctx.wrong(got.length < ans.length ? '句子還沒排完整，字卡少了。' : '順序或字卡不對（紅色的字卡）。');
      });
      bench.appendChild(strip);
      bench.appendChild(bank);
      bench.appendChild(check);
      ctx.setPeek(() => ({ type: 'build', answer: it.answer.split(' ') }));
    }
    show();
  }

  /* ================= 玩法 5：對話，選對的回答 ================= */
  /* turns: [{ av, q, card?, opts: [{ t, ok }] }] */
  function chatGame(bench, ctx, turns) {
    let i = 0;
    let mistakes = 0;
    const log = h('div', 'en-chat');
    const opts = h('div', 'en-replies');
    bench.appendChild(progLine(0, turns.length));
    bench.appendChild(log);
    bench.appendChild(opts);
    function ask() {
      const t = turns[i];
      bench.firstChild.replaceWith(progLine(i, turns.length));
      if (t.card) log.appendChild(h('div', 'en-card', t.card));
      const b = h('div', 'en-bubble left');
      b.innerHTML = '<span class="en-av" aria-hidden="true">' + t.av + '</span><span class="en-bub-t" lang="en">' + esc(t.q) + '</span>';
      const play = h('button', 'en-bub-play', '🔊');
      play.type = 'button';
      play.setAttribute('aria-label', '聽');
      play.addEventListener('click', () => speak(t.q, 0.9));
      b.appendChild(play);
      log.appendChild(b);
      setTimeout(() => speak(t.q, 0.9), 300);
      opts.innerHTML = '';
      let locked = false;
      shuffle(t.opts).forEach((o, k) => {
        const r = h('button', 'px-btn stone en-reply');
        r.type = 'button';
        r.textContent = o.t;
        r.addEventListener('click', () => {
          if (locked || r.disabled) return;
          if (o.ok) {
            locked = true;
            r.classList.add('right');
            opts.querySelectorAll('button').forEach(x => { x.disabled = true; });
            const me = h('div', 'en-bubble right');
            me.innerHTML = '<span class="en-bub-t" lang="en">' + esc(o.t) + '</span><span class="en-av" aria-hidden="true">🙂</span>';
            log.appendChild(me);
            ctx.setPeek(null);
            me.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
            setTimeout(() => { i++; if (i >= turns.length) ctx.finish(mistakes === 0); else ask(); }, 800);
          } else {
            mistakes++;
            r.classList.add('wrong');
            r.disabled = true;
            ctx.wrong(t.hint || '這句話不太對，再讀一次問題。');
          }
        });
        opts.appendChild(r);
      });
      b.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      ctx.setPeek(() => ({ type: 'reply', text: t.opts.find(o => o.ok).t }));
    }
    ask();
  }

  /* ================= 玩法 6：拖到對的籃子分類 ================= */
  /* spec: { bins: [{ id, label }], cards: [{ key, html, bin, say? }], hearCards } */
  function sortGame(bench, ctx, spec) {
    const binsBox = h('div', 'en-bins n' + spec.bins.length);
    const bank = h('div', 'en-bank cards');
    let left = spec.cards.length;
    let mistakes = 0;
    const board = Board((el, t) => {
      if (el._bin !== t.dataset.bin) {
        mistakes++;
        el.classList.add('wiggle');
        setTimeout(() => el.classList.remove('wiggle'), 500);
        ctx.wrong(spec.wrongMsg || '放錯籃子了，再想一想。');
        return;
      }
      const body = t.querySelector('.en-bin-body');
      el.classList.add('off', 'placed');
      el.classList.remove('sel');
      el.innerHTML = el.dataset.after || el.innerHTML;
      body.appendChild(el);
      left--;
      if (left <= 0) { ctx.setPeek(null); setTimeout(() => ctx.finish(mistakes === 0), 700); }
    });
    spec.bins.forEach(b => {
      const t = h('div', 'en-bin', '<div class="en-bin-head">' + b.label + '</div><div class="en-bin-body"></div>');
      t.dataset.bin = b.id;
      board.target(t);
      binsBox.appendChild(t);
    });
    shuffle(spec.cards).forEach(c => {
      const el = h('div', 'en-tile card', c.html);
      el.dataset.key = c.key;
      el._bin = c.bin;
      if (c.after) el.dataset.after = c.after;
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      board.item(el, { tap: (el2, select) => { if (c.say) speak(c.say, 0.9); select(el2); } });
      bank.appendChild(el);
    });
    bench.appendChild(binsBox);
    bench.appendChild(bank);
    if (spec.say) bench.insertBefore(h('p', 'en-hint-line', spec.say), binsBox);
    ctx.setPeek(() => ({ type: 'sort', cards: spec.cards.map(c => ({ key: c.key, bin: c.bin })) }));
  }

  /* ================= 玩法 7：聽單字，把缺的拼法拖進空格 ================= */
  function gapGame(bench, ctx, words) {
    let i = 0;
    let mistakes = 0;
    function show() {
      const w = words[i];
      bench.innerHTML = '';
      bench.appendChild(progLine(i, words.length));
      bench.appendChild(sayBar(w.w).el);
      const row = h('div', 'en-gapword');
      const gap = h('span', 'en-gap');
      row.appendChild(h('span', 'en-w-part', esc(w.pre)));
      row.appendChild(gap);
      row.appendChild(h('span', 'en-w-part', esc(w.post)));
      const chips = h('div', 'en-bank chips');
      const board = Board((el, t) => {
        if (el.dataset.key !== w.sp) {
          mistakes++;
          el.classList.add('wiggle');
          setTimeout(() => el.classList.remove('wiggle'), 500);
          ctx.wrong('這個聲音的拼法不是這樣。再聽一次單字！');
          return;
        }
        gap.textContent = w.sp;
        gap.classList.add('right', 'off');
        chips.querySelectorAll('.en-tile').forEach(c => c.classList.add('off'));
        ctx.setPeek(null);
        speak(w.w, 0.9);
        setTimeout(() => { i++; if (i >= words.length) ctx.finish(mistakes === 0); else show(); }, 1000);
      });
      board.target(gap);
      shuffle(['oi', 'oy', 'ou', 'ow']).forEach(sp => {
        const el = h('div', 'en-tile chip', sp);
        el.dataset.key = sp;
        el.setAttribute('role', 'button');
        el.tabIndex = 0;
        board.item(el);
        chips.appendChild(el);
      });
      bench.appendChild(row);
      bench.appendChild(chips);
      ctx.setPeek(() => ({ type: 'gap', key: w.sp }));
    }
    show();
  }

  /* ================= 玩法 8：照著聽到的路線，把小人走過小鎮 ================= */
  function routeGame(bench, ctx, spec) {
    let k = 0;
    let mistakes = 0;
    bench.appendChild(sayBar(spec.say).el);
    const dots = h('div', 'en-prog', Array.from({ length: spec.steps.length }, () => '<i></i>').join(''));
    const town = h('div', 'en-town-map');
    const start = h('div', 'en-start');
    const pawn = h('div', 'en-pawn', '🚶');
    pawn.setAttribute('role', 'button');
    pawn.setAttribute('aria-label', '小人');
    pawn.tabIndex = 0;
    const board = Board((el, t) => {
      if (t.dataset.place !== spec.steps[k]) {
        mistakes++;
        pawn.classList.add('wiggle');
        setTimeout(() => pawn.classList.remove('wiggle'), 500);
        ctx.wrong('不是這個地方。再聽一次路線，一站一站走！');
        return;
      }
      t.appendChild(pawn);
      t.classList.add('visited');
      dots.children[k].className = 'done';
      k++;
      if (k >= spec.steps.length) { ctx.setPeek(null); setTimeout(() => ctx.finish(mistakes === 0), 800); }
      else ctx.setPeek(peekFn);
    });
    shuffle(spec.places).forEach(pl => {
      const P = D.PLACES[pl];
      const el = h('div', 'en-place', EM(P.em));
      el.dataset.place = pl;
      el.setAttribute('aria-label', '地點');
      board.target(el);
      town.appendChild(el);
    });
    start.appendChild(pawn);
    board.item(pawn);
    bench.appendChild(dots);
    bench.appendChild(start);
    bench.appendChild(h('p', 'en-hint-line', '把小人拖到地點（或先點小人，再點地點），照順序一站一站走。'));
    bench.appendChild(town);
    const peekFn = () => ({ type: 'route', place: spec.steps[k] });
    ctx.setPeek(peekFn);
  }

  /* ================= 小鎮的出題機（每次進關卡都重新隨機） ================= */
  const GEM = { he: '👦', she: '👧' };
  const OPP = { he: 'she', she: 'he' };
  const nameOf = g => pick(D.PEOPLE[g]);
  const routineBy = k => D.ROUTINES.find(r => r.k === k);

  function genListenAct(n) {
    return sample(D.ACTS, n).map(a => {
      const s = pick([['I', 'my'], ['We', 'our'], ['You', 'your'], ['They', 'their']]);
      const opts = [a].concat(sample(D.ACTS.filter(x => x.k !== a.k), 3)).map((x, i) => ({ id: x.k, html: EM(x.em), label: '圖片' }));
      return { say: s[0] + ' ' + a.base + ' in ' + s[1] + ' free time.', correct: a.k, opts: opts, hint: '再聽一次，看看哪一張圖才對。' };
    });
  }
  function genListenWho(n) {
    return sample(D.ACTS, n).map(a => {
      const g = pick(['he', 'she']);
      const a2 = pick(D.ACTS.filter(x => x.k !== a.k));
      const subj = Math.random() < 0.5 ? PRON[g] : nameOf(g);
      const mk = (gg, aa) => ({ id: gg + ':' + aa.k, html: EM(GEM[gg]) + EM(aa.em), label: '圖片' });
      return { say: subj + ' ' + a.third + ' in ' + POS[g] + ' free time.', correct: g + ':' + a.k,
        opts: [mk(g, a), mk(OPP[g], a), mk(g, a2), mk(OPP[g], a2)], hint: '注意是 he 還是 she，也要聽是哪一種活動。' };
    });
  }
  const HOURS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  const MINS = [0, 10, 15, 20, 30, 50];
  function genListenClock(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const hh = pick(HOURS);
      const mm = pick(MINS);
      const oh = pick(HOURS.filter(x => Math.min((x - hh + 12) % 12, (hh - x + 12) % 12) >= 2));
      const om = pick(MINS.filter(x => x !== mm));
      const times = [[hh, mm], [hh, om], [oh, mm], [oh, om]];
      const g = pick(['he', 'she']);
      const r = pick(D.ROUTINES);
      out.push({
        say: nameOf(g) + ' ' + fmt(r.t, POS[g]) + ' at ' + timeWords(hh, mm) + '.',
        correct: hh + ':' + mm,
        opts: times.map(t => ({ id: t[0] + ':' + t[1], html: clockSvg(t[0], t[1]), big: true, label: '時鐘' })),
        hint: '分針（紅色長針）和時針（黑色短針）都要看。'
      });
    }
    return out;
  }
  const first = s => s.split(' ')[0];
  /* 多出來的字卡：不能跟答案裡的字一樣，也不能彼此重複 */
  function extras(answer, cands, n) {
    const used = answer.replace(/[.?]/g, '').split(' ');
    const out = [];
    cands.forEach(c => { if (out.length < (n || 2) && used.indexOf(c) < 0 && out.indexOf(c) < 0) out.push(c); });
    return out;
  }
  function genBuild3(n) {
    return sample(D.ACTS, n).map(a => {
      const kind = pick(['he', 'she', 'pair', 'I']);
      if (kind === 'he' || kind === 'she') {
        const nm = nameOf(kind);
        return { ask: '看圖，把字卡排成一句話。', scene: EM(GEM[kind]) + '<b class="en-name">' + nm + '</b>' + EM(a.em),
          answer: nm + ' ' + a.third + ' in ' + POS[kind] + ' free time.', extra: [first(a.base), POS[OPP[kind]]] };
      }
      if (kind === 'pair') {
        const n1 = nameOf('he');
        const n2 = nameOf('she');
        return { ask: '看圖，把字卡排成一句話。', scene: EM('👦') + '<b class="en-name">' + n1 + '</b>' + EM('👧') + '<b class="en-name">' + n2 + '</b>' + EM(a.em),
          answer: n1 + ' and ' + n2 + ' ' + a.base + ' in their free time.', extra: [first(a.third), 'her'] };
      }
      return { ask: '看圖，把字卡排成一句話。', scene: EM('🙋') + '<b class="en-name">I</b>' + EM(a.em),
        answer: 'I ' + a.base + ' in my free time.', extra: [first(a.third), 'his'] };
    });
  }
  function genDict3(n) {
    const out = [];
    const kinds = shuffle(['st-he', 'st-she', 'st-I', 'q-he', 'q-she', 'q-you']);
    for (let i = 0; i < n; i++) {
      const a = pick(D.ACTS);
      const kd = kinds[i % kinds.length];
      let answer;
      let extra;
      if (kd === 'st-he' || kd === 'st-she') { const g = kd.slice(3); answer = PRON[g] + ' ' + a.third + ' in ' + POS[g] + ' free time.'; extra = [first(a.base), POS[OPP[g]]]; }
      else if (kd === 'st-I') { answer = 'I ' + a.base + ' in my free time.'; extra = [first(a.third), 'his']; }
      else if (kd === 'q-you') { answer = 'What do you do in your free time?'; extra = ['does', 'my']; }
      else { const g = kd.slice(2); answer = 'What does ' + g + ' do in ' + POS[g] + ' free time?'; extra = [POS[OPP[g]], 'is']; }
      out.push({ ask: '聽一聽，把聽到的句子排出來。', say: answer, answer: answer, extra: extra });
    }
    return out;
  }
  function genBuildQ(n) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const r = pick(D.ROUTINES);
      const hh = pick(HOURS);
      const mm = pick(MINS);
      const tw = timeWords(hh, mm);
      if (i % 3 === 2) {
        out.push({ ask: '朋友說了一句話。把你要問的問題排出來。',
          scene: EM('🙂') + '<b class="en-name">You</b><div class="en-speech" lang="en">I ' + esc(fmt(r.b, 'my')) + ' at ' + tw + '.</div>',
          answer: 'What time do you ' + fmt(r.b, 'your') + '?', extra: extras('What time do you ' + fmt(r.b, 'your') + '?', ['does', first(r.t), 'is', 'did']) });
      } else {
        const g = pick(['he', 'she']);
        const nm = nameOf(g);
        out.push({ ask: '看圖和對話，把你要問的問題排出來。',
          scene: EM(GEM[g]) + '<b class="en-name">' + nm + '</b><div class="en-speech" lang="en">' + PRON[g] + ' ' + esc(fmt(r.t, POS[g])) + ' at ' + tw + '.</div>',
          answer: 'What time does ' + nm + ' ' + fmt(r.b, POS[g]) + '?', extra: extras('What time does ' + nm + ' ' + fmt(r.b, POS[g]) + '?', ['do', first(r.t), 'is', 'did']) });
      }
    }
    return out;
  }
  function genBuildClock(n) {
    return sample(D.ROUTINES, n).map(r => {
      const g = pick(['he', 'she']);
      const nm = nameOf(g);
      const hh = pick(HOURS);
      const mm = pick(MINS);
      const sentence = nm + ' ' + fmt(r.t, POS[g]) + ' at ' + timeWords(hh, mm) + '.';
      const used = sentence.replace('.', '').split(' ');
      const wrongNum = NUM.concat(['thirteen', 'seventeen']).filter(x => used.indexOf(x) < 0);
      return { ask: '看時鐘，把句子排出來。', scene: EM(GEM[g]) + '<b class="en-name">' + nm + '</b>' + clockSvg(hh, mm),
        answer: sentence, extra: [first(fmt(r.b, POS[g])), pick(wrongNum)] };
    });
  }
  function schedCard(name, label) {
    const s = D.SCHED[name];
    return '<b>' + (label || name) + '</b>' + Object.keys(s.ev).map(k => '<span class="en-ev">' + EM(routineBy(k).em) + '<i>' + digits(s.ev[k][0], s.ev[k][1]) + '</i></span>').join('');
  }
  const HINT_FORM = 'I／you／we／they 用原形；he／she／人名要用第三人稱（加 s、es 或 ies）。';
  function turnAct1() {
    const a = pick(D.ACTS);
    return { av: pick(['👧', '👦']), q: 'What do you do in your free time?', hint: HINT_FORM, opts: [
      { t: 'I ' + a.base + ' in my free time.', ok: true },
      { t: 'I ' + a.third + ' in my free time.' }].concat(sample([
      { t: 'I ' + a.base + ' in his free time.' },
      { t: "I get up at seven o'clock." }], 1)) };
  }
  function turnAct3() {
    const g = pick(['he', 'she']);
    const nm = nameOf(g);
    const a = pick(D.ACTS);
    const a2 = pick(D.ACTS.filter(x => x.k !== a.k));
    const base = PRON[g] + ' ' + a.third + ' in ' + POS[g] + ' free time.';
    return { av: pick(['👧', '👦']), q: 'What does ' + nm + ' do in ' + POS[g] + ' free time?', hint: HINT_FORM,
      card: EM(GEM[g]) + '<b>' + nm + '</b>' + EM(a.em),
      opts: [{ t: base, ok: true }].concat(sample([
        { t: PRON[g] + ' ' + a.base + ' in ' + POS[g] + ' free time.' },
        { t: PRON[g] + ' ' + a.third + ' in ' + POS[OPP[g]] + ' free time.' },
        { t: PRON[g] + ' ' + a2.third + ' in ' + POS[g] + ' free time.' }], 2)) };
  }
  function turnYN() {
    const g = pick(['he', 'she']);
    const nm = nameOf(g);
    const a = pick(D.ACTS);
    const a2 = pick(D.ACTS.filter(x => x.k !== a.k));
    const match = Math.random() < 0.5;
    const pr = g;
    const yes = 'Yes, ' + pr + ' does.';
    const no = 'No, ' + pr + " doesn't.";
    const wrongAux = match ? 'Yes, ' + pr + ' do.' : 'No, ' + pr + " don't.";
    const wrongWho = match ? 'Yes, ' + OPP[g] + ' does.' : 'No, ' + OPP[g] + " doesn't.";
    return { av: pick(['👧', '👦']), q: 'Does ' + nm + ' ' + (match ? a.base : a2.base) + ' in ' + POS[g] + ' free time?',
      hint: 'Does 開頭的問題，要用 does／doesn\'t 回答，he／she 要對。',
      card: EM(GEM[g]) + '<b>' + nm + '</b>' + EM(a.em),
      opts: [{ t: match ? yes : no, ok: true }, { t: match ? no : yes }, { t: Math.random() < 0.5 ? wrongAux : wrongWho }] };
  }
  function turnYNpl() {
    const n1 = nameOf('he');
    const n2 = nameOf('she');
    const a = pick(D.ACTS);
    const a2 = pick(D.ACTS.filter(x => x.k !== a.k));
    const match = Math.random() < 0.5;
    return { av: pick(['👧', '👦']), q: 'Do ' + n1 + ' and ' + n2 + ' ' + (match ? a.base : a2.base) + ' in their free time?',
      hint: 'Do 開頭的問題，要用 do／don\'t 回答。',
      card: EM('👦') + '<b>' + n1 + '</b>' + EM('👧') + '<b>' + n2 + '</b>' + EM(a.em),
      opts: [{ t: match ? 'Yes, they do.' : "No, they don't.", ok: true }, { t: match ? "No, they don't." : 'Yes, they do.' },
        { t: match ? 'Yes, they does.' : "No, they doesn't." }] };
  }
  const otherTime = (s, k) => {
    const c = Object.keys(s.ev).filter(x => x !== k);
    return s.ev[pick(c)];
  };
  function turnTime3() {
    const nm = pick(Object.keys(D.SCHED));
    const s = D.SCHED[nm];
    const k = pick(Object.keys(s.ev));
    const r = routineBy(k);
    const pos = POS[s.g];
    const pr = PRON[s.g];
    const t = s.ev[k];
    let o = otherTime(s, k);
    if (o[0] === t[0] && o[1] === t[1]) o = [t[0] === 12 ? 1 : t[0] + 1, t[1]];
    return { av: pick(['👧', '👦']), q: 'What time does ' + nm + ' ' + fmt(r.b, pos) + '?', hint: '先看表格上的時間，再注意動詞要不要加 s／es。',
      card: schedCard(nm),
      opts: [{ t: pr + ' ' + fmt(r.t, pos) + ' at ' + timeWords(t[0], t[1]) + '.', ok: true },
        { t: pr + ' ' + fmt(r.b, pos) + ' at ' + timeWords(t[0], t[1]) + '.' },
        { t: pr + ' ' + fmt(r.t, pos) + ' at ' + timeWords(o[0], o[1]) + '.' }] };
  }
  function turnTimeYou() {
    const nm = pick(Object.keys(D.SCHED));
    const s = D.SCHED[nm];
    const k = pick(Object.keys(s.ev));
    const r = routineBy(k);
    const t = s.ev[k];
    let o = otherTime(s, k);
    if (o[0] === t[0] && o[1] === t[1]) o = [t[0] === 12 ? 1 : t[0] + 1, t[1]];
    return { av: pick(['👧', '👦']), q: 'What time do you ' + fmt(r.b, 'your') + '?', hint: '先看表格上的時間；I 後面的動詞用原形。',
      card: schedCard(nm, 'You'),
      opts: [{ t: 'I ' + fmt(r.b, 'my') + ' at ' + timeWords(t[0], t[1]) + '.', ok: true },
        { t: 'I ' + fmt(r.t, 'my') + ' at ' + timeWords(t[0], t[1]) + '.' },
        { t: 'I ' + fmt(r.b, 'my') + ' at ' + timeWords(o[0], o[1]) + '.' }] };
  }
  function genRoute(firstPerson) {
    const pat = pick(D.ROUTES);
    const g = pick(['he', 'she']);
    const nm = nameOf(g);
    const pos = firstPerson ? 'my' : POS[g];
    const lead = ['First, ', 'Then, ', 'After that, '];
    const sents = [];
    const steps = [];
    pat.forEach((s, i) => {
      const pl = s[0];
      let opts = D.PLACE_SAY[pl];
      if (pl === 'home') opts = (s[1] >= 3 && s[1] <= 5) ? [opts[0]] : [opts[2], opts[1]];
      const v = pick(opts);
      const subj = firstPerson ? 'I' : (i === 0 ? nm : g);
      sents.push(lead[i] + subj + ' ' + fmt(firstPerson ? v.b : v.t, pos) + ' at ' + timeWords(s[1], s[2]) + '.');
      steps.push(pl);
    });
    return { say: sents.join(' '), steps: steps, places: Object.keys(D.PLACES) };
  }
  function genStory() {
    const st = pick(D.STORIES);
    return { say: st.say, ev: st.ev };
  }

  function storyGame(bench, ctx, st) {
    bench.appendChild(sayBar(st.say).el);
    bench.appendChild(h('p', 'en-hint-line', '聽完整段話，把事情照發生的順序放進 1、2、3…。可以重聽。'));
    const host = h('div', 'en-story');
    bench.appendChild(host);
    let mistakes = 0;
    slotBoard(host, ctx, {
      n: st.ev.length,
      tiles: st.ev.map((e, k) => ({ key: 'e' + k, html: EM(e[1]) + '<span lang="en">' + esc(e[0]) + '</span>', cls: 'story' })),
      answer: st.ev.map((e, k) => 'e' + k),
      label: '✔ 檢查順序',
      numbered: true,
      slotCls: 'story',
      slotsCls: 'vertical'
    }, ok => {
      if (ok) setTimeout(() => ctx.finish(mistakes === 0), 800);
      else { mistakes++; ctx.wrong('順序還不對（紅色的卡片放錯了）。再聽一次，注意 First、Then、After that。'); }
    });
  }

  /* ================= 關卡清單 ================= */
  const oiPool = D.SOUND.filter(w => w.sp === 'oi' || w.sp === 'oy');
  const ouPool = D.SOUND.filter(w => w.sp === 'ou' || w.sp === 'ow');
  const wordCard = w => ({ key: w.w, html: '<span class="en-hear" aria-hidden="true">🔊</span>', after: '<b lang="en">' + w.w + '</b>', say: w.w, bin: (w.sp === 'oi' || w.sp === 'oy') ? 'oi' : 'ou' });
  const verbForm = (v, bin) => bin === 'ies' ? v.slice(0, -1) + 'ies' : v + bin;
  const shuffled = a => shuffle(a);

  const TIP_FORM = 'he／she／人名後面的動詞要變：watch → watches、go → goes、study → studies、play → plays。';
  const TIP_TIME = '問時間用 What time；do 配 I／you／we／they，does 配 he／she／人名，後面的動詞回到原形。';
  const CH = {
    'listen-act': { title: 'Listen & Tap', ask: '聽一聽，點出對的圖。可以按 🔊 重聽。', tip: '休閒活動的說法：go jogging、listen to music、play baseball、ride a bike、watch TV……',
      render: (b, c) => listenTap(b, c, genListenAct(5)) },
    'listen-who': { title: 'Who Is It?', ask: '聽一聽，點出對的人，也要對的活動。', tip: TIP_FORM,
      render: (b, c) => listenTap(b, c, genListenWho(4)) },
    'spell3': { title: 'Spell It', ask: '聽單字、看圖，把字母拖進格子拼出來。', tip: 'baseball、basketball、piano、jogging、bike、music：用字母慢慢拼。',
      render: (b, c) => spellGame(b, c, sample(D.SPELL3, 4)) },
    'verbs': { title: 'Verb Machine', ask: '把動詞拖進它變成第三人稱時的規則。點動詞可以選起來，再點籃子。', tip: '一般動詞加 s；go、watch 加 es；子音 + y 的 study 去 y 加 ies。',
      render: (b, c) => sortGame(b, c, { bins: [{ id: 's', label: '+ s' }, { id: 'es', label: '+ es' }, { id: 'ies', label: 'y → ies' }],
        cards: D.VERBS.map(v => ({ key: v.v, html: '<b lang="en">' + v.v + '</b>', after: '<b lang="en">' + v.v + ' → ' + verbForm(v.v, v.bin) + '</b>', bin: v.bin })),
        wrongMsg: '這個動詞的變化不是這樣。想一想 he／she 的句子怎麼說。' }) },
    'build3': { title: 'Sentence Builder', ask: '看圖，把字卡排成一句完整的句子。有的字卡是多的。', tip: TIP_FORM,
      render: (b, c) => buildGame(b, c, genBuild3(3)) },
    'dict3': { title: 'Listen & Build', ask: '聽句子，把字卡排出你聽到的句子。有的字卡是多的。', tip: 'What do you do…? 配 I；What does he／she do…? 配 he／she。',
      render: (b, c) => buildGame(b, c, genDict3(3)) },
    'chat-act': { title: 'Free Time Chat', ask: '聊天！選出最適合的回答。', tip: HINT_FORM,
      render: (b, c) => chatGame(b, c, [turnAct1(), turnAct3(), turnAct3()]) },
    'chat-yn': { title: 'Yes or No?', ask: '看卡片上的圖，選出對的回答。', tip: '問句用 Does，回答就用 does／doesn\'t；問句用 Do，回答就用 do／don\'t。',
      render: (b, c) => chatGame(b, c, shuffled([turnYN(), turnYN(), turnYNpl()])) },
    'chat-mix': { title: 'Café Talk', ask: '聊天！選出最適合的回答。', tip: HINT_FORM,
      render: (b, c) => chatGame(b, c, shuffled([turnAct3(), turnYN(), turnYNpl()])) },
    'sound-sort': { title: 'Sound Sort', ask: '點一下卡片聽聲音，把兩種聲音分到對的籃子。', tip: 'oi／oy 的聲音像 boy、coin；ou／ow 的聲音像 cloud、clown。',
      render: (b, c) => sortGame(b, c, { say: '籃子上寫的是字母組合。聽完聲音，拖到對的籃子。', bins: [{ id: 'oi', label: 'oi ・ oy' }, { id: 'ou', label: 'ou ・ ow' }],
        cards: sample(oiPool, 3).concat(sample(ouPool, 3)).map(wordCard), wrongMsg: '聲音不一樣喔。再點一次卡片聽聽看。' }) },
    'sound-fill': { title: 'Missing Letters', ask: '聽單字，把缺的字母組合拖進空格。', tip: 'oi 通常在字中間（coin、point）；oy 通常在字尾（boy、toy）；cloud、house 用 ou；clown、owl 用 ow。',
      render: (b, c) => gapGame(b, c, sample(D.SOUND, 4)) },
    'sound-hear': { title: 'Which Word?', ask: '聽一聽，點出你聽到的字。', tip: '聽清楚字尾和字頭：owl 和 oil、house 和 horse、clown 和 clone 聽起來不一樣。',
      render: (b, c) => listenTap(b, c, sample(D.HEAR, 4).map(x => ({ say: x.w, correct: x.w, hint: '再聽一次，注意字的開頭和結尾。',
        opts: [x.w].concat(x.alt).map(w => ({ id: w, html: '<span class="en-word-opt" lang="en">' + w + '</span>', label: '單字' })) }))) },
    'listen-clock': { title: 'Clock Tap', ask: '聽一聽，點出對的時鐘。紅色長針是分針。', tip: '讀時間：先說時，再說分。7:30 是 seven thirty，4:20 是 four twenty，整點是 o\'clock。',
      render: (b, c) => listenTap(b, c, genListenClock(4)) },
    'ampm': { title: 'Sun or Moon?', ask: '把每一句話拖到 a.m. 或 p.m.。想一想這件事是早上，還是下午、晚上。', tip: 'a.m. 用在早上做的事（get up、go to school）；p.m. 用在下午和晚上做的事（go home、have dinner、go to bed）。',
      render: (b, c) => sortGame(b, c, { bins: [{ id: 'am', label: '☀️ a.m.' }, { id: 'pm', label: '🌙 p.m.' }],
        cards: sample(D.AMPM.filter(x => x.bin === 'am'), 3).concat(sample(D.AMPM.filter(x => x.bin === 'pm'), 3)).map((x, k) => ({ key: 'c' + k, html: EM(x.em) + '<span lang="en">' + esc(x.t) + '</span>', bin: x.bin })),
        wrongMsg: '想一想這件事通常是白天還是晚上。' }) },
    'clock-words': { title: 'Time Words', ask: '看時鐘，把句子排出來。有的字卡是多的。', tip: TIP_FORM + ' 時間：seven thirty、twelve fifteen、five o\'clock。',
      render: (b, c) => buildGame(b, c, genBuildClock(3)) },
    'route-a': { title: 'Follow the Route', ask: '聽一聽，照順序把小人帶到每一個地方。可以重聽。', tip: 'First、Then、After that 告訴你先後順序，一站一站照順序走。',
      render: (b, c) => routeGame(b, c, genRoute(false)) },
    'story': { title: 'Order the Day', ask: '聽故事，把事情照順序放進格子。', tip: 'First、Then、After that、At nine thirty 都是在說先後順序。',
      render: (b, c) => storyGame(b, c, genStory()) },
    'route-b': { title: 'My Day Route', ask: '聽一聽，照順序把小人帶到每一個地方。', tip: '說自己的事（I）時，動詞用原形，例如 I go home。',
      render: (b, c) => routeGame(b, c, genRoute(true)) },
    'spell4': { title: 'Spell the Day', ask: '聽單字、看圖，把字母拖進格子拼出來。', tip: 'breakfast、lunch、dinner、homework、shower、school、home：每天的作息字。',
      render: (b, c) => spellGame(b, c, sample(D.SPELL4, 4)) },
    'build-q': { title: 'Ask the Question', ask: '看圖和對話，排出問時間的問句。有的字卡是多的。', tip: TIP_TIME,
      render: (b, c) => buildGame(b, c, genBuildQ(3)) },
    'chat-time': { title: 'What Time?', ask: '看表格上的時間，選出對的回答。', tip: TIP_TIME,
      render: (b, c) => chatGame(b, c, shuffled([turnTime3(), turnTime3(), turnTimeYou()])) },
    /* 魔王關：全部單元混在一起 */
    'b-listen': { title: 'Dragon Quiz 1', ask: '魔王出題了！聽一聽，點對的圖。', tip: '活動、he／she、時鐘，三種都要聽清楚。',
      render: (b, c) => listenTap(b, c, shuffled(genListenAct(2).concat(genListenWho(1), genListenClock(2)))) },
    'b-spell': { title: 'Dragon Spell', ask: '聽單字，把字母拖進格子拼出來。', tip: '休閒活動和日常作息的字都要會拼。',
      render: (b, c) => spellGame(b, c, shuffled(sample(D.SPELL3, 2).concat(sample(D.SPELL4, 2)))) },
    'b-build': { title: 'Dragon Sentences', ask: '把字卡排成句子。有的字卡是多的。', tip: TIP_FORM + ' ' + TIP_TIME,
      render: (b, c) => buildGame(b, c, shuffled(genBuild3(1).concat(genBuildQ(1), genBuildClock(1)))) },
    'b-chat': { title: 'Dragon Talk', ask: '聊天！選出最適合的回答。', tip: HINT_FORM + ' ' + TIP_TIME,
      render: (b, c) => chatGame(b, c, shuffled([turnAct3(), turnYN(), turnTime3(), turnTimeYou()])) },
    'b-sound': { title: 'Dragon Sounds', ask: '聽單字，把缺的字母組合拖進空格。', tip: 'oi／oy 和 ou／ow 的拼法要記住。',
      render: (b, c) => gapGame(b, c, shuffled(sample(oiPool, 2).concat(sample(ouPool, 2)))) },
    'b-route': { title: 'Dragon Map', ask: '聽路線，照順序把小人帶到每一個地方。', tip: 'First、Then、After that：照順序一站一站走。',
      render: (b, c) => routeGame(b, c, genRoute(false)) },
    'b-story': { title: 'Dragon Day', ask: '聽故事，把事情照順序放進格子。', tip: '用 First、Then、After that 和時間來判斷先後。',
      render: (b, c) => storyGame(b, c, genStory()) }
  };

  const STATIONS = [
    { id: 'park', tag: 'Unit 3', name: 'Free Time Park', icon: '🌳', foe: { art: '🦥', name: 'Lazy Sloth' }, list: ['listen-act', 'listen-who', 'spell3'] },
    { id: 'workshop', tag: 'Unit 3', name: 'Verb Workshop', icon: '🔧', foe: { art: '🐛', name: 'Grammar Bug' }, list: ['verbs', 'build3', 'dict3'] },
    { id: 'cafe', tag: 'Unit 3', name: 'Chat Café', icon: '☕', foe: { art: '👻', name: 'Quiet Ghost' }, list: ['chat-act', 'chat-yn', 'chat-mix'] },
    { id: 'garden', tag: 'Phonics', name: 'Sound Garden', icon: '🌻', foe: { art: '🐝', name: 'Noisy Bee' }, list: ['sound-sort', 'sound-fill', 'sound-hear'] },
    { id: 'tower', tag: 'Unit 4', name: 'Clock Tower', icon: '🕰️', foe: { art: '🦇', name: 'Time Bat' }, list: ['listen-clock', 'ampm', 'clock-words'] },
    { id: 'village', tag: 'Unit 4', name: 'Daily Map Village', icon: '🗺️', foe: { art: '🦊', name: 'Lost Fox' }, list: ['route-a', 'story', 'route-b'] },
    { id: 'post', tag: 'Unit 4', name: 'Post Office', icon: '📮', foe: { art: '🦔', name: 'Mail Mole' }, list: ['spell4', 'build-q', 'chat-time'] },
    { id: 'boss', tag: 'Boss', name: 'Sleepy Dragon', icon: '🐲', foe: { art: '🐲', name: 'Sleepy Dragon' }, boss: true,
      list: ['b-listen', 'b-spell', 'b-build', 'b-chat', 'b-sound', 'b-route', 'b-story'] }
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
        '<span class="lab-node-tag">' + s.tag + '</span><span class="lab-node-name" lang="en">' + s.name + '</span>' +
        '<span class="lab-node-state">' + (done ? '✅ 已通關' : open ? (s.boss ? '挑戰魔王！' : '出發！') : '先過前一站') + '</span>' +
        (here ? '<span class="lab-me-pin" aria-hidden="true">🧒</span>' : '');
      node.addEventListener('click', () => {
        if (!open) { toast('先打倒前一站的怪物，這裡才會打開。'); return; }
        startStage(s);
      });
      path.appendChild(node);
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
    $('topTitle').textContent = id === 'mapScreen' ? TITLE : '🏘️ ' + run.st.tag + '・' + run.st.name;
    root.scrollTo(0, 0);
  }

  function startStage(st) {
    const prog = loadProg();
    const queue = st.list.map(id => ({ id, w: 1, back: false }));
    if (st.boss) {
      prog.returning.slice(0, 3).forEach(r => { if (CH[r]) queue.splice(1 + Math.floor(Math.random() * queue.length), 0, { id: r, w: 1, back: true }); });
    }
    run = { st, queue, hearts: 3, energy: 0, max: 0, peek: null };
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
    $('taskTitle').setAttribute('lang', 'en');
    $('taskBadge').hidden = !q.back;
    const bench = $('bench');
    bench.innerHTML = '';
    bench.className = 'lab-bench ch-' + q.id;
    stopSpeech();
    run.peek = null;
    const my = run;
    let finished = false;
    const ctx = {
      ask(t) { $('taskAsk').textContent = t; },
      setPeek(fn) { my.peek = fn; },
      wrong(msg) {
        if (finished || run !== my) return false;
        run.hearts--;
        run.energy = 0;
        hud('laugh');
        if (run.hearts <= 0) { finished = true; rest(msg); return false; }
        toast('❌ ' + msg, 2600);
        return true;
      },
      finish(ok) {
        if (finished || run !== my) return;
        finished = true;
        settle(q, ok, c.tip);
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
      await modal('<h3>✅ 答對了！</h3><p>' + why + '</p>' +
        (burst ? '<p class="lab-burst">⚡ 連擊能量滿了！' + (run.hearts >= 3 ? '愛心是滿的，太厲害了！' : '補回一顆愛心 ❤️') + '</p>' : '') +
        '<p class="lab-m-small">' + run.st.foe.name + ' 受到 ' + q.w + ' 點傷害！</p>', [{ label: '繼續 ▶', value: 1 }]);
      next();
      return;
    }
    const before = q.w;
    q.w = Math.min(3, q.w + 1);
    run.lastHeal = q.w - before;
    q.back = true;
    run.queue.push(q);
    if (!run.st.boss && prog.returning.indexOf(q.id) < 0) {
      prog.returning.push(q.id);
      saveProg(prog);
    }
    run.energy = 0;
    hud('heal');
    await wait(500);
    await modal('<h3>差一點！重點在這裡</h3><p>' + why + '</p><p class="lab-m-small"><span>' + run.st.foe.name + ' 回血了。</span><span class="lab-inline"><span class="lab-emoji" aria-hidden="true">👾</span><span>這一關等一下會變成「回來的怪物」，再挑戰一次！</span></span></p>',
      [{ label: '繼續 ▶', value: 1 }]);
    next();
  }

  async function rest(why) {
    stopSpeech();
    const v = await modal('<h3>💤 愛心用完了，休息一下</h3><p>' + why + '</p><p class="lab-m-small">沒關係，英文本來就要多練習幾次。</p>',
      [{ label: '🔁 重新挑戰這一站', value: 'again', cls: 'orange' }, { label: '⬅ 回地圖', value: 'map', cls: 'wood' }]);
    if (v === 'again') startStage(run.st);
    else toMap();
  }

  async function win() {
    const prog = loadProg();
    prog.cleared[run.st.id] = 1;
    if (run.st.boss) prog.returning = [];
    saveProg(prog);
    stopSpeech();
    $('foe').classList.add('down');
    burstConfetti();
    await wait(600);
    const idx = STATIONS.indexOf(run.st);
    const nextSt = STATIONS[idx + 1];
    await modal(run.st.boss
      ? '<h3>🏆 打倒 Sleepy Dragon 了！</h3><p>你用聽、拼、排句子和對話，把整個英文小鎮救回來了！</p>'
      : '<h3>🎉 打倒 ' + run.st.foe.name + ' 了！</h3><p>' + (nextSt ? '下一站「<span lang="en">' + nextSt.name + '</span>」打開了。' : '') + '</p>',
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
    stopSpeech();
    $('overlay').hidden = true;
    showScreenMap();
  }
  function showScreenMap() {
    ['mapScreen', 'stageScreen'].forEach(x => $(x).classList.toggle('active', x === 'mapScreen'));
    $('backBtn').textContent = '⬅ 回互動專區';
    $('topTitle').textContent = TITLE;
    renderMap();
    root.scrollTo(0, 0);
  }

  /* 返回鍵：地圖 → 互動專區；關卡 → 地圖（只往上一層） */
  $('backBtn').addEventListener('click', async () => {
    if (!run) { root.location.href = '../../interactive/'; return; }
    const v = await modal('<h3>要回地圖嗎？</h3><p>這一站還沒打完，回地圖的話，下次要從頭開始。</p>',
      [{ label: '⬅ 回地圖', value: 'map', cls: 'wood' }, { label: '繼續挑戰', value: 'stay' }]);
    if (v === 'map') toMap();
  });
  doc.addEventListener('el-auth', () => { if (!run) renderMap(); });
  if (root.speechSynthesis) { try { root.speechSynthesis.getVoices(); } catch (e) { /* 略 */ } }
  renderMap();

  root.EnLab = { gen: { genListenAct, genListenWho, genListenClock, genBuild3, genDict3, genBuildQ, genBuildClock, genRoute, genStory, turnAct1, turnAct3, turnYN, turnYNpl, turnTime3, turnTimeYou, timeWords }, STATIONS: STATIONS, CH: CH, start: id => startStage(byId(id)), map: toMap, peek: () => (run && run.peek ? run.peek() : null) };
})(window);
