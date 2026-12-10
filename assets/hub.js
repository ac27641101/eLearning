/* 學習島首頁。新增單元時，在 assets/catalog.js 加一筆（或用 scripts/new-chapter.js），
   再放上同名資料夾。沒有單元的科目仍會出現，標成「尚未開放」。

   分層：學期（首頁上方的切換列，不算一層）→ 科目 → 單元。
   網址：#/subjects 或沒有 hash = 目前學期的五科；#/g5b = 五下的五科；#/g5b/math = 五下數學的單元。
   舊網址 #/math（五上章節頁的「回科目」）= 五上數學，所以舊頁面不用改。 */
(function () {
  'use strict';

  /* 科目、學期和單元都從總目錄 assets/catalog.js 來（ELCatalog），這裡不再另外列。 */
  var CAT = window.ELCatalog;
  var SUBJECTS = CAT.subjects;
  var SEMESTERS = CAT.semesters;
  var CURRENT = CAT.currentSemester;
  var LEGACY_SEMESTER = 'g5a';

  function unitsOf(semesterId) {
    return CAT.chaptersOf(semesterId).map(function (chapter) {
      return {
        subject: chapter.subject,
        href: chapter.id + '/',
        icon: chapter.icon,
        title: chapter.title,
        desc: chapter.desc
      };
    });
  }

  var subjectList = document.getElementById('subject-list');
  var unitList = document.getElementById('unit-list');
  var titleEl = document.getElementById('hubTitle');
  var subEl = document.getElementById('hubSub');
  var noteEl = document.getElementById('hubNote');
  var backBtn = document.getElementById('subjectBack');
  var tabsEl = document.getElementById('semesterTabs');
  var emptyEl = document.getElementById('semesterEmpty');
  /* 互動專區：只在五科那一層出現，進了科目的單元清單就收起來。 */
  var playZone = document.getElementById('playZone');
  if (!subjectList || !unitList) return;

  var known = {};
  SUBJECTS.forEach(function (subject) { known[subject.id] = subject; });
  var knownSem = {};
  SEMESTERS.forEach(function (sem) { knownSem[sem.id] = sem; });

  var semester = CURRENT;

  function groupsOf(semesterId) {
    var units = unitsOf(semesterId);
    return SUBJECTS.map(function (subject) {
      return {
        subject: subject,
        units: units.filter(function (unit) { return unit.subject === subject.id; })
      };
    });
  }

  /* 目前學期用 #/subjects（家長頁「回學習島」也連這裡），其他學期用 #/g5b。 */
  function semesterHash(semesterId) {
    return semesterId === CURRENT ? '#/subjects' : '#/' + semesterId;
  }

  function subjectHash(semesterId, subjectId) {
    return '#/' + semesterId + '/' + subjectId;
  }

  /* 讀網址：回傳 { semester, subject }。看不懂的網址就回到目前學期的五科。 */
  function parseHash() {
    var bits = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    if (!bits.length || bits[0] === 'subjects') return { semester: CURRENT, subject: '' };
    if (bits.length === 1 && known[bits[0]]) return { semester: LEGACY_SEMESTER, subject: bits[0] };
    if (knownSem[bits[0]]) {
      var sub = bits[1] && known[bits[1]] ? bits[1] : '';
      return { semester: bits[0], subject: sub };
    }
    return { semester: CURRENT, subject: '' };
  }

  function fillUnitTitle(title, raw) {
    var text = String(raw || '');
    var sep = text.indexOf('・');
    if (sep === -1) {
      text.split('\n').forEach(function (line) {
        var span = document.createElement('span');
        span.className = 'unit-line';
        span.textContent = line;
        title.appendChild(span);
      });
      return;
    }
    var head = text.slice(0, sep).replace(/[\s\n]+$/g, '');
    var name = text.slice(sep + 1).replace(/^[\s\n]+/, '');
    var label = document.createElement('span');
    label.className = 'unit-label';
    label.textContent = head;
    var rest = document.createElement('span');
    rest.className = 'unit-name';
    rest.textContent = '・' + name;
    title.append(label, rest);
  }

  function makeCard(unit) {
    var link = document.createElement('a');
    link.className = 'unit-card px';
    link.href = unit.href;

    var icon = document.createElement('span');
    icon.className = 'unit-icon';
    icon.textContent = unit.icon;
    icon.setAttribute('aria-hidden', 'true');

    var title = document.createElement('span');
    title.className = 'unit-title';
    fillUnitTitle(title, unit.title);

    var desc = document.createElement('span');
    desc.className = 'unit-desc';
    desc.textContent = unit.desc;

    var go = document.createElement('span');
    go.className = 'unit-go';
    go.textContent = '開始玩';

    link.append(icon, title, desc, go);
    link.addEventListener('keydown', function (event) {
      if (event.key !== ' ') return;
      event.preventDefault();
      link.click();
    });
    return link;
  }

  function showNote(text) {
    noteEl.hidden = !text;
    noteEl.textContent = text || '';
  }

  /* 學期切換列：四顆大按鈕，切換同一層（換網址但不多一筆上一頁紀錄）。 */
  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.replaceChildren();
    SEMESTERS.forEach(function (sem) {
      var count = CAT.chaptersOf(sem.id).length;
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'semester-tab' + (sem.id === semester ? ' active' : '') + (count ? '' : ' soon');
      tab.dataset.semester = sem.id;
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', sem.id === semester ? 'true' : 'false');
      var name = document.createElement('span');
      name.className = 'tab-name';
      name.textContent = sem.name;
      tab.appendChild(name);
      if (!count) {
        var soon = document.createElement('span');
        soon.className = 'tab-soon';
        soon.textContent = '即將推出';
        tab.appendChild(soon);
      }
      tab.addEventListener('click', function () {
        if (sem.id === semester) return;
        history.replaceState({ semester: sem.id }, '', location.pathname + location.search + semesterHash(sem.id));
        showSubjects(sem.id);
      });
      tabsEl.appendChild(tab);
    });
  }

  function renderSubjectCards(groups) {
    subjectList.replaceChildren();
    groups.forEach(function (group) {
      var open = group.units.length > 0;
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'subject-card px' + (open ? '' : ' locked');
      card.dataset.subject = group.subject.id;
      if (!open) card.setAttribute('aria-disabled', 'true');

      var icon = document.createElement('span');
      icon.className = 'pick-icon';
      icon.textContent = group.subject.icon;
      icon.setAttribute('aria-hidden', 'true');

      var name = document.createElement('span');
      name.className = 'pick-name';
      name.textContent = group.subject.name;

      var state = document.createElement('span');
      state.className = open ? 'pick-count' : 'pick-soon';
      state.textContent = open ? group.units.length + ' 個單元' : '尚未開放';

      card.append(icon, name, state);
      card.addEventListener('click', function () {
        if (!open) {
          showNote(group.subject.name + '還沒開放，先選別的科目玩吧！');
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
          return;
        }
        openSubject(group.subject.id, true);
      });
      subjectList.appendChild(card);
    });
  }

  /* 學期還沒有任何單元：不放科目卡，只顯示「即將推出」和回目前學期的按鈕（不是連結，不會壞）。 */
  function renderEmpty(sem) {
    if (!emptyEl) return;
    emptyEl.replaceChildren();
    var icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.textContent = '🌱';
    icon.setAttribute('aria-hidden', 'true');
    var head = document.createElement('h2');
    head.className = 'empty-title';
    head.textContent = sem.name + '・即將推出';
    var text = document.createElement('p');
    text.className = 'empty-text';
    text.textContent = sem.full + '的單元還在準備中，開學後就會出現在這裡。';
    emptyEl.append(icon, head, text);
    if (CAT.chaptersOf(CURRENT).length && sem.id !== CURRENT) {
      var go = document.createElement('button');
      go.type = 'button';
      go.className = 'px-btn';
      go.textContent = '去玩' + knownSem[CURRENT].name + '的單元';
      go.addEventListener('click', function () {
        history.replaceState({ semester: CURRENT }, '', location.pathname + location.search + semesterHash(CURRENT));
        showSubjects(CURRENT);
      });
      emptyEl.appendChild(go);
    }
  }

  function showSubjects(semesterId) {
    semester = knownSem[semesterId] ? semesterId : CURRENT;
    var sem = knownSem[semester];
    var groups = groupsOf(semester);
    var any = groups.some(function (group) { return group.units.length > 0; });
    renderTabs();
    if (tabsEl) tabsEl.hidden = false;
    unitList.hidden = true;
    backBtn.hidden = true;
    if (playZone) playZone.hidden = false;
    titleEl.textContent = '選擇一個科目';
    if (semester === LEGACY_SEMESTER) subEl.textContent = '五年級的遊戲化學習。點一個科目，再挑單元！';
    else subEl.textContent = sem.full + '的遊戲化學習。點一個科目，再挑單元！';
    showNote('');
    if (any) {
      renderSubjectCards(groups);
      subjectList.hidden = false;
      if (emptyEl) emptyEl.hidden = true;
    } else {
      subjectList.hidden = true;
      renderEmpty(sem);
      if (emptyEl) emptyEl.hidden = false;
    }
    window.scrollTo(0, 0);
  }

  function showChapters(semesterId, subjectId) {
    semester = knownSem[semesterId] ? semesterId : CURRENT;
    var group = groupsOf(semester).filter(function (item) { return item.subject.id === subjectId; })[0];
    if (!group || !group.units.length) {
      showSubjects(semester);
      showNote('這個科目還沒開放，先選別的科目玩吧！');
      return;
    }
    renderTabs();
    if (tabsEl) tabsEl.hidden = true;
    if (emptyEl) emptyEl.hidden = true;
    subjectList.hidden = true;
    unitList.hidden = false;
    backBtn.hidden = false;
    if (playZone) playZone.hidden = true;
    titleEl.textContent = group.subject.name;
    subEl.textContent = semester === LEGACY_SEMESTER && semester === CURRENT
      ? '點一張卡片，就出發！'
      : knownSem[semester].full + '・點一張卡片，就出發！';
    showNote('');

    unitList.replaceChildren();
    unitList.dataset.subject = group.subject.id;

    var banner = document.createElement('div');
    banner.className = 'subject-banner px';
    var icon = document.createElement('span');
    icon.className = 'subject-icon';
    icon.textContent = group.subject.icon;
    icon.setAttribute('aria-hidden', 'true');
    var heading = document.createElement('h2');
    heading.className = 'subject-name';
    heading.textContent = group.subject.name;
    banner.append(icon, heading);

    var units = document.createElement('div');
    units.className = 'subject-units';
    group.units.forEach(function (unit) { units.appendChild(makeCard(unit)); });
    unitList.append(banner, units);
    window.scrollTo(0, 0);
  }

  function openSubject(subjectId, push) {
    if (push) history.pushState({ semester: semester, subject: subjectId }, '', subjectHash(semester, subjectId));
    showChapters(semester, subjectId);
  }

  /* 「回全部科目」：從單元清單回到同一學期的五科（往上一層）。 */
  backBtn.addEventListener('click', function () {
    var target = semesterHash(semester);
    if (location.hash !== target) {
      history.pushState({ semester: semester }, '', location.pathname + location.search + target);
    }
    showSubjects(semester);
  });

  function route() {
    var where = parseHash();
    if (where.subject) showChapters(where.semester, where.subject);
    else showSubjects(where.semester);
  }

  window.addEventListener('popstate', route);
  route();

  function applySession(auth) {
    var chip = document.getElementById('sessionChip');
    if (!chip) return;
    if (!auth) {
      chip.hidden = true;
      return;
    }
    chip.hidden = false;
    document.getElementById('sessionName').textContent = auth.displayName || auth.account || '';
    document.getElementById('parentLink').hidden = auth.role !== 'parent';
  }

  var bar = document.querySelector('.topbar');
  if (bar && !document.getElementById('sessionChip')) {
    var chip = document.createElement('div');
    chip.id = 'sessionChip';
    chip.className = 'session-chip';
    chip.hidden = true;
    var name = document.createElement('span');
    name.id = 'sessionName';
    var parentLink = document.createElement('a');
    parentLink.id = 'parentLink';
    parentLink.href = 'parent/';
    parentLink.textContent = '家長頁';
    parentLink.hidden = true;
    var logout = document.createElement('button');
    logout.type = 'button';
    logout.id = 'logoutBtn';
    logout.textContent = '登出';
    logout.addEventListener('click', function () {
      if (window.ELSignOut) window.ELSignOut();
    });
    chip.append(name, parentLink, logout);
    bar.appendChild(chip);
    applySession(window.ELAuth);
    document.addEventListener('el-auth', function (event) {
      applySession(event.detail || window.ELAuth);
    });
  }
})();
