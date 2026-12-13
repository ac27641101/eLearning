/* 學習島總目錄：學期、科目、章節（單元）、小單元都只登記在這裡。
   首頁（assets/hub.js）、家長頁（parent/parent.js）、README 產生器和測試都讀這一份。

   重要：章節 id（= 資料夾名）和小單元 id 已寫進孩子的雲端成績
   （users/{uid}/scores/{章節}__{小單元}），一個字都不能改。
   legacy: true 是五上的舊章節，名稱維持原樣，不套用新的命名規則。
   新章節 id 用「學期-科目-單元」，例如 g5b-math-u1；只用小寫英數和 -，不能有 __。
   新章節請用 node scripts/new-chapter.js 產生，先標 draft: true，題目做好、測試全過再拿掉。 */
(function (root) {
  'use strict';

  var CATALOG = {
    currentSemester: 'g5a',

    semesters: [
      { id: 'g5a', name: '五上', full: '五年級上學期' },
      { id: 'g5b', name: '五下', full: '五年級下學期' },
      { id: 'g6a', name: '六上', full: '六年級上學期' },
      { id: 'g6b', name: '六下', full: '六年級下學期' }
    ],

    subjects: [
      { id: 'chinese', name: '國語', icon: '📖' },
      { id: 'math', name: '數學', icon: '🔢' },
      { id: 'social', name: '社會', icon: '🧭' },
      { id: 'science', name: '自然', icon: '🌿' },
      { id: 'english', name: '英文', icon: '🔤' }
    ],

    chapters: [
    {
      id: 'chinese-u3',
      semester: 'g5a',
      subject: 'chinese',
      legacy: true,
      icon: '📖',
      title: '五上國語\n第參單元',
      desc: '第七課到第九課',
      parentName: '五上國語・第參單元',
      units: [
        { id: 'ch7', name: '第七課 美景閒情——詩兩首' },
        { id: 'ch8', name: '第八課 葫蘆瓜' },
        { id: 'ch9', name: '第九課 窗邊的鳴聲' }
      ]
    },
    {
      id: 'chinese-u4',
      semester: 'g5a',
      subject: 'chinese',
      legacy: true,
      icon: '✨',
      title: '第 4 單元\n・平凡中的特別',
      desc: '第十課到第十二課',
      parentName: '第 4 單元・平凡中的特別',
      units: [
        { id: 'ch10', name: '第十課 敏銳觀察' },
        { id: 'ch11', name: '第十一課 你一定會聽見的' },
        { id: 'ch12', name: '第十二課 藍色連身裙' }
      ]
    },
    {
      id: 'chinese-exam',
      semester: 'g5a',
      subject: 'chinese',
      legacy: true,
      icon: '📝',
      title: '第參、肆單元\n・段考模擬考',
      desc: '第七課到第十二課・他校段考題改寫',
      parentName: '第參、肆單元・段考模擬考',
      units: [
        { id: 'mock1', name: '模擬考一' },
        { id: 'mock2', name: '模擬考二' }
      ]
    },
    {
      id: 'math-u6',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '➗',
      title: '第 6 單元\n・異分母分數的加減',
      desc: '加法、減法、分數的應用',
      parentName: '第 6 單元・異分母分數的加減',
      units: [
        { id: '6-1', name: '6-1 異分母分數的加法' },
        { id: '6-2', name: '6-2 異分母分數的減法' },
        { id: '6-3', name: '6-3 分數的應用' }
      ]
    },
    {
      id: 'math-u7',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '🔷',
      title: '第 7 單元\n・線對稱圖形',
      desc: '對稱軸、對稱點，和剪紙',
      parentName: '第 7 單元・線對稱圖形',
      units: [
        { id: '7-1', name: '7-1 認識線對稱圖形' },
        { id: '7-2', name: '7-2 對稱點、對稱邊和對稱角' },
        { id: '7-3', name: '7-3～7-4 繪製線對稱圖形與應用' }
      ]
    },
    {
      id: 'math-u8',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '✖️',
      title: '第 8 單元\n・整數四則運算',
      desc: '連除、多步驟、分配律、平均',
      parentName: '第 8 單元・整數四則運算',
      units: [
        { id: '8-1', name: '8-1 兩步驟連除問題' },
        { id: '8-2', name: '8-2 多步驟問題' },
        { id: '8-3', name: '8-3 分配律' },
        { id: '8-4', name: '8-4 平均問題（含一題多解）' }
      ]
    },
    {
      id: 'math-u9',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '📐',
      title: '第 9 單元\n・面積',
      desc: '平行四邊形、三角形、梯形',
      parentName: '第 9 單元・面積',
      units: [
        { id: '9-1', name: '9-1 平行四邊形的面積' },
        { id: '9-2', name: '9-2 三角形的面積' },
        { id: '9-3', name: '9-3 梯形的面積' },
        { id: '9-4', name: '9-4 複合圖形的面積' }
      ]
    },
    {
      id: 'math-u10',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '🔺',
      title: '第 10 單元\n・柱體、錐體和球',
      desc: '分類、構成要素、展開圖和球',
      parentName: '第 10 單元・柱體、錐體和球',
      units: [
        { id: '10-1', name: '10-1 柱體和錐體的分類與命名' },
        { id: '10-2', name: '10-2 角柱和角錐的構成要素' },
        { id: '10-3', name: '10-3～10-4 面與面的關係、柱體和錐體的展開圖' },
        { id: '10-5', name: '10-5 球' }
      ]
    },
    {
      id: 'math-exam',
      semester: 'g5a',
      subject: 'math',
      legacy: true,
      icon: '📝',
      title: '第 6～10 單元\n・段考模擬考',
      desc: '分數、對稱、四則、面積、形體・他校段考題改寫',
      parentName: '第 6～10 單元・段考模擬考',
      units: [
        { id: 'mock1', name: '模擬考一' },
        { id: 'mock2', name: '模擬考二' },
        { id: 'mock3', name: '模擬考三' },
        { id: 'mock4', name: '模擬考四' }
      ]
    },
    {
      id: 'social-ch3',
      semester: 'g5a',
      subject: 'social',
      legacy: true,
      icon: '🌾',
      title: '第 3 單元\n・臺灣的物產資源',
      desc: '第三單元：田裡、牧場海洋、山林與山城',
      parentName: '第 3 單元・臺灣的物產資源',
      units: [
        { id: 'sugar', name: '蔗糖的興起', group: '第1課・豐饒的土地' },
        { id: 'variety', name: '臺灣農業的多樣性', group: '第1課・豐饒的土地' },
        { id: 'agri-future', name: '農業的挑戰與未來', group: '第1課・豐饒的土地' },
        { id: 'livestock', name: '畜牧業的發展與轉變', group: '第1課・豐饒的土地' },
        { id: 'fishery', name: '漁業的挑戰與未來', group: '第1課・豐饒的土地' },
        { id: 'forest', name: '山林資源', group: '第2課・山中的故事' },
        { id: 'forestry', name: '林場的轉型', group: '第2課・山中的故事' },
        { id: 'mineral', name: '礦物資源', group: '第2課・山中的故事' },
        { id: 'railway', name: '鐵道與聚落', group: '第2課・山中的故事' },
        { id: 'mountain-town', name: '山城新風貌', group: '第2課・山中的故事' },
        { id: 'inquiry', name: '如何讓臺灣物產資源和地方生活永續發展？', group: '探究實作' },
        { id: 'review', name: '全課總複習', group: '總複習' }
      ]
    },
    {
      id: 'social-g5',
      semester: 'g5a',
      subject: 'social',
      legacy: true,
      icon: '🧭',
      title: '第 4 單元\n・看見福爾摩沙',
      desc: '第四單元：從潟湖貿易走到大航海時代',
      parentName: '第 4 單元・看見福爾摩沙',
      units: [
        { id: 'u1', name: '潟湖上的海上貿易' },
        { id: 'u2', name: '大航海時期來臺的人們' },
        { id: 'u3', name: '大航海時期對臺的影響' },
        { id: 'u4', name: '穿越時空遇見你' }
      ]
    },
    {
      id: 'social-exam',
      semester: 'g5a',
      subject: 'social',
      legacy: true,
      icon: '📝',
      title: '第三、四單元\n・段考模擬考',
      desc: '物產資源和大航海時期・他校段考題改寫',
      parentName: '第三、四單元・段考模擬考',
      units: [
        { id: 'mock1', name: '模擬考一' },
        { id: 'mock2', name: '模擬考二' }
      ]
    },
    {
      id: 'science-ch3',
      semester: 'g5a',
      subject: 'science',
      legacy: true,
      icon: '🧪',
      title: '第 3 單元\n・神奇的水溶液',
      desc: '第三單元：水溶液、酸鹼和導電',
      parentName: '第 3 單元・神奇的水溶液',
      units: [
        { id: 'u1', name: '水溶液中的物質' },
        { id: 'u2', name: '水溶液的酸鹼性' },
        { id: 'u3', name: '水溶液的導電性' },
        { id: 'u4', name: '科學閱讀・總複習' }
      ]
    },
    {
      id: 'science-ch4',
      semester: 'g5a',
      subject: 'science',
      legacy: true,
      icon: '🍎',
      title: '第 4 單元\n・力與運動',
      desc: '第四單元：地球引力、測量力和摩擦力',
      parentName: '第 4 單元・力與運動',
      units: [
        { id: 'u1', name: '地球引力' },
        { id: 'u2', name: '力的測量' },
        { id: 'u3', name: '摩擦力' },
        { id: 'u4', name: '自由落體・總複習' }
      ]
    },
    {
      id: 'science-exam',
      semester: 'g5a',
      subject: 'science',
      legacy: true,
      icon: '📝',
      title: '第三、四單元\n・段考模擬考',
      desc: '水溶液和力與運動・他校段考題改寫',
      parentName: '第三、四單元・段考模擬考',
      units: [
        { id: 'mock1', name: '模擬考一' },
        { id: 'mock2', name: '模擬考二' }
      ]
    },
    {
      id: 'english-u34',
      semester: 'g5a',
      subject: 'english',
      legacy: true,
      icon: '📘',
      title: 'Unit 3–4\n・期末複習',
      desc: '休閒活動、作息時間、弱點加強、模擬考',
      parentName: 'Unit 3–4・期末複習',
      units: [
        { id: 'u3', name: 'Free Time 休閒活動' },
        { id: 'u4', name: 'Daily Routines 作息時間' },
        { id: 'weak', name: '弱點加強' },
        { id: 'exam', name: '模擬考', exam: true },
        { id: 'exam2', name: '模擬考二・各校考題' }
      ]
    }
    /* scripts/new-chapter.js 會把新章節加在這一行上面 */
    ]
  };

  function semester(id) {
    return CATALOG.semesters.filter(function (s) { return s.id === id; })[0] || null;
  }

  function subject(id) {
    return CATALOG.subjects.filter(function (s) { return s.id === id; })[0] || null;
  }

  function chapter(id) {
    return CATALOG.chapters.filter(function (c) { return c.id === id; })[0] || null;
  }

  /* draft: true 的章節還在做，首頁和家長頁都不顯示。includeDrafts 只給測試和工具用。 */
  function chaptersOf(semesterId, subjectId, includeDrafts) {
    return CATALOG.chapters.filter(function (c) {
      if (c.draft && !includeDrafts) return false;
      return (!semesterId || c.semester === semesterId) && (!subjectId || c.subject === subjectId);
    });
  }

  function unitKeys() {
    var keys = [];
    CATALOG.chapters.forEach(function (c) {
      c.units.forEach(function (u) { keys.push(c.id + '__' + u.id); });
    });
    return keys;
  }

  CATALOG.semester = semester;
  CATALOG.subject = subject;
  CATALOG.chapter = chapter;
  CATALOG.chaptersOf = chaptersOf;
  CATALOG.unitKeys = unitKeys;

  root.ELCatalog = CATALOG;
  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
})(typeof window !== 'undefined' ? window : globalThis);
