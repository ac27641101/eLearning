/* 新增單元時，在 UNITS 加一筆，並放上同名資料夾。
   href 用相對路徑（大小寫要和資料夾一樣）。
   subject 用 SUBJECTS 的 id。沒有單元的科目仍會出現，標成「尚未開放」。 */
(function () {
  'use strict';

  var SUBJECTS = [
    { id: 'chinese', name: '國語', icon: '📖' },
    { id: 'math', name: '數學', icon: '🔢' },
    { id: 'social', name: '社會', icon: '🧭' },
    { id: 'science', name: '自然', icon: '🌿' },
    { id: 'english', name: '英文', icon: '🔤' }
  ];

  var UNITS = [
    {
      subject: 'chinese',
      href: 'chinese-u3/',
      icon: '📖',
      title: '五上國語\n第參單元',
      desc: '第七課到第九課'
    },
    {
      subject: 'chinese',
      href: 'chinese-u4/',
      icon: '✨',
      title: '第 4 單元\n・平凡中的特別',
      desc: '第十課到第十二課'
    },
    {
      subject: 'chinese',
      href: 'chinese-exam/',
      icon: '📝',
      title: '第參、肆單元\n・段考模擬考',
      desc: '第七課到第十二課・他校段考題改寫'
    },
    {
      subject: 'math',
      href: 'math-u6/',
      icon: '➗',
      title: '第 6 單元\n・異分母分數的加減',
      desc: '加法、減法、分數的應用'
    },
    {
      subject: 'math',
      href: 'math-u7/',
      icon: '🔷',
      title: '第 7 單元\n・線對稱圖形',
      desc: '對稱軸、對稱點，和剪紙'
    },
    {
      subject: 'math',
      href: 'math-u8/',
      icon: '✖️',
      title: '第 8 單元\n・整數四則運算',
      desc: '連除、多步驟、分配律、平均'
    },
    {
      subject: 'math',
      href: 'math-u9/',
      icon: '📐',
      title: '第 9 單元\n・面積',
      desc: '平行四邊形、三角形、梯形'
    },
    {
      subject: 'math',
      href: 'math-u10/',
      icon: '🔺',
      title: '第 10 單元\n・柱體、錐體和球',
      desc: '分類、構成要素、展開圖和球'
    },
    {
      subject: 'social',
      href: 'social-ch3/',
      icon: '🌾',
      title: '第 3 單元\n・臺灣的物產資源',
      desc: '第三單元：田裡、牧場海洋、山林與山城'
    },
    {
      subject: 'social',
      href: 'social-g5/',
      icon: '🧭',
      title: '第 4 單元\n・看見福爾摩沙',
      desc: '第四單元：從潟湖貿易走到大航海時代'
    },
    {
      subject: 'social',
      href: 'social-exam/',
      icon: '📝',
      title: '第三、四單元\n・段考模擬考',
      desc: '物產資源和大航海時期・他校段考題改寫'
    },
    {
      subject: 'science',
      href: 'science-ch3/',
      icon: '🧪',
      title: '第 3 單元\n・神奇的水溶液',
      desc: '第三單元：水溶液、酸鹼和導電'
    },
    {
      subject: 'science',
      href: 'science-ch4/',
      icon: '🍎',
      title: '第 4 單元\n・力與運動',
      desc: '第四單元：地球引力、測量力和摩擦力'
    },
    {
      subject: 'science',
      href: 'science-exam/',
      icon: '📝',
      title: '第三、四單元\n・段考模擬考',
      desc: '水溶液和力與運動・他校段考題改寫'
    },
    {
      subject: 'english',
      href: 'english-u34/',
      icon: '📘',
      title: 'Unit 3–4\n・期末複習',
      desc: '休閒活動、作息時間、弱點加強、模擬考'
    }
  ];

  var subjectList = document.getElementById('subject-list');
  var unitList = document.getElementById('unit-list');
  var titleEl = document.getElementById('hubTitle');
  var subEl = document.getElementById('hubSub');
  var noteEl = document.getElementById('hubNote');
  var backBtn = document.getElementById('subjectBack');
  if (!subjectList || !unitList) return;

  var known = {};
  SUBJECTS.forEach(function (subject) { known[subject.id] = subject; });

  var groups = SUBJECTS.map(function (subject) {
    return { subject: subject, units: [] };
  });
  UNITS.forEach(function (unit) {
    var group = groups.filter(function (item) { return item.subject.id === unit.subject; })[0];
    if (group) group.units.push(unit);
  });

  /* 「第 N 單元」自己一行。・跟名稱黏在一起，換行時不會把・留在第一行尾巴。
     國語第參單元沒有單元名稱，標題維持原樣。 */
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

  function showSubjects() {
    subjectList.hidden = false;
    unitList.hidden = true;
    backBtn.hidden = true;
    titleEl.textContent = '選擇一個科目';
    subEl.textContent = '五年級的遊戲化學習。點一個科目，再挑單元！';
    showNote('');
    window.scrollTo(0, 0);
  }

  function showChapters(subjectId) {
    var group = groups.filter(function (item) { return item.subject.id === subjectId; })[0];
    if (!group || !group.units.length) {
      showSubjects();
      showNote('這個科目還沒開放，先選別的科目玩吧！');
      return;
    }
    subjectList.hidden = true;
    unitList.hidden = false;
    backBtn.hidden = false;
    titleEl.textContent = group.subject.name;
    subEl.textContent = '點一張卡片，就出發！';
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
    if (push) history.pushState({ subject: subjectId }, '', '#/' + subjectId);
    showChapters(subjectId);
  }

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

  backBtn.addEventListener('click', function () {
    if (location.hash && location.hash !== '#/subjects') {
      history.pushState({ subject: '' }, '', location.pathname + location.search + '#/subjects');
    }
    showSubjects();
  });

  /* 沒有 hash，或明確停在 subjects 時，打開五科頁。
     只有孩子真的點了科目（#/social、#/science 等）才打開該科的單元清單。 */
  function subjectFromHash() {
    var id = (location.hash || '').replace(/^#\/?/, '');
    if (!id || id === 'subjects') return '';
    return known[id] ? id : '';
  }

  window.addEventListener('popstate', function () {
    var id = subjectFromHash();
    if (id) showChapters(id);
    else showSubjects();
  });

  var startId = subjectFromHash();
  if (startId) showChapters(startId);
  else showSubjects();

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
