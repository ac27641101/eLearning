/* 英文小鎮冒險（互動專區）的內容。範圍：五上英文（翰林）Unit 3 What Do You Do in Your Free Time?、
   Unit 4 What Time Do You Get Up?，以及兩課的 phonics（oi／oy、ou／ow）。
   字、句型、人名、作息時間都取自課本內容包（跟 ../data.js 同一份範圍）。
   卡片上的英文不放中文翻譯；中文只出現在操作說明和文法提醒。 */
window.ENLAB_DATA = (function () {
  'use strict';

  /* Unit 3 休閒活動：base 是 I／you／we／they 用的原形，third 是 he／she／人名用的第三人稱 */
  const ACTS = [
    { k: 'jog', base: 'go jogging', third: 'goes jogging', em: '🏃' },
    { k: 'music', base: 'listen to music', third: 'listens to music', em: '🎧' },
    { k: 'baseball', base: 'play baseball', third: 'plays baseball', em: '⚾' },
    { k: 'basketball', base: 'play basketball', third: 'plays basketball', em: '🏀' },
    { k: 'bike', base: 'ride a bike', third: 'rides a bike', em: '🚲' },
    { k: 'english', base: 'study English', third: 'studies English', em: '📚' },
    { k: 'internet', base: 'surf the Internet', third: 'surfs the Internet', em: '💻' },
    { k: 'tv', base: 'watch TV', third: 'watches TV', em: '📺' },
    { k: 'piano', base: 'play the piano', third: 'plays the piano', em: '🎹' },
    { k: 'dog', base: 'walk the dog', third: 'walks the dog', em: '🐕' }
  ];

  /* 課本和習作出現過的人名；she／he 依課文與習作圖 */
  const PEOPLE = {
    she: ['Tina', 'Emma', 'Joy', 'Eva', 'Mina', 'Connie', 'Sally', 'Bella'],
    he: ['Jim', 'Ken', 'Roy', 'Lucas', 'Peter', 'Leo', 'Eric', 'Mark']
  };

  /* Unit 4 日常作息。{pos} 換成 my／your／his／her */
  const ROUTINES = [
    { k: 'getup', b: 'get up', t: 'gets up', em: '⏰' },
    { k: 'school', b: 'go to school', t: 'goes to school', em: '🏫' },
    { k: 'lunch', b: 'have lunch', t: 'has lunch', em: '🍱' },
    { k: 'home', b: 'go home', t: 'goes home', em: '🏠' },
    { k: 'hw', b: 'do {pos} homework', t: 'does {pos} homework', em: '📝' },
    { k: 'shower', b: 'take a shower', t: 'takes a shower', em: '🚿' },
    { k: 'bed', b: 'go to bed', t: 'goes to bed', em: '🛏️' },
    { k: 'breakfast', b: 'have breakfast', t: 'has breakfast', em: '🍳' },
    { k: 'dinner', b: 'have dinner', t: 'has dinner', em: '🍽️' }
  ];

  /* 作息表（課 p.64–66、習 p.30–32 的人物與時間）：[時, 分] */
  const SCHED = {
    Mina: { g: 'she', ev: { school: [7, 30], lunch: [12, 0], home: [4, 30], hw: [5, 30], bed: [10, 30] } },
    Leo: { g: 'he', ev: { school: [8, 30], lunch: [11, 30], home: [3, 30], bed: [9, 30] } },
    Joy: { g: 'she', ev: { getup: [8, 0], school: [10, 0], home: [5, 0], dinner: [6, 30], bed: [9, 30] } },
    Eva: { g: 'she', ev: { getup: [7, 20], lunch: [12, 0], home: [4, 0], shower: [4, 30] } },
    Jim: { g: 'he', ev: { getup: [6, 30], lunch: [12, 0], home: [4, 0], shower: [6, 0] } }
  };

  /* 拼字（聽到單字＋看圖）。w 是答案，em 是圖 */
  const SPELL3 = [
    { w: 'piano', em: '🎹' }, { w: 'baseball', em: '⚾' }, { w: 'basketball', em: '🏀' },
    { w: 'jogging', em: '🏃' }, { w: 'bike', em: '🚲' }, { w: 'music', em: '🎵' }
  ];
  const SPELL4 = [
    { w: 'breakfast', em: '🍳' }, { w: 'lunch', em: '🍱' }, { w: 'dinner', em: '🍽️' },
    { w: 'shower', em: '🚿' }, { w: 'homework', em: '📝' }, { w: 'school', em: '🏫' },
    { w: 'home', em: '🏠' }, { w: 'snowman', em: '⛄' }, { w: 'gifts', em: '🎁' }, { w: 'bed', em: '🛏️' }
  ];

  /* Phonics（課 p.48–49、62–63）：pre + 拼法 + post */
  const SOUND = [
    { w: 'coin', pre: 'c', sp: 'oi', post: 'n' }, { w: 'oil', pre: '', sp: 'oi', post: 'l' },
    { w: 'point', pre: 'p', sp: 'oi', post: 'nt' }, { w: 'soil', pre: 's', sp: 'oi', post: 'l' },
    { w: 'boy', pre: 'b', sp: 'oy', post: '' }, { w: 'joy', pre: 'j', sp: 'oy', post: '' },
    { w: 'toy', pre: 't', sp: 'oy', post: '' },
    { w: 'bounce', pre: 'b', sp: 'ou', post: 'nce' }, { w: 'cloud', pre: 'cl', sp: 'ou', post: 'd' },
    { w: 'house', pre: 'h', sp: 'ou', post: 'se' }, { w: 'shout', pre: 'sh', sp: 'ou', post: 't' },
    { w: 'clown', pre: 'cl', sp: 'ow', post: 'n' }, { w: 'crowd', pre: 'cr', sp: 'ow', post: 'd' },
    { w: 'owl', pre: '', sp: 'ow', post: 'l' }, { w: 'shower', pre: 'sh', sp: 'ow', post: 'er' }
  ];
  /* 聽音挑字（課本與習作 Listen and Check 的對照字） */
  const HEAR = [
    { w: 'owl', alt: ['oil', 'eel'] }, { w: 'house', alt: ['horse', 'mouse'] },
    { w: 'clown', alt: ['clone', 'crown'] }, { w: 'shout', alt: ['shoot', 'shut'] },
    { w: 'mouse', alt: ['mice', 'math'] }, { w: 'loud', alt: ['lead', 'lid'] },
    { w: 'soy', alt: ['son', 'saw'] }, { w: 'join', alt: ['June', 'jam'] }
  ];

  /* 動詞變化（課 p.47） */
  const VERBS = [
    { v: 'listen', bin: 's' }, { v: 'ride', bin: 's' }, { v: 'surf', bin: 's' }, { v: 'play', bin: 's' },
    { v: 'go', bin: 'es' }, { v: 'watch', bin: 'es' }, { v: 'study', bin: 'ies' }
  ];

  /* a.m.／p.m. 的卡片（課 p.61 Learn More 與 p.66） */
  const AMPM = [
    { t: 'I get up at six thirty.', em: '⏰', bin: 'am' },
    { t: 'I go to school at seven.', em: '🏫', bin: 'am' },
    { t: 'I have breakfast at seven ten.', em: '🍳', bin: 'am' },
    { t: 'I go to school at eight.', em: '🎒', bin: 'am' },
    { t: 'I go home at four thirty.', em: '🏠', bin: 'pm' },
    { t: 'I do my homework at five thirty.', em: '📝', bin: 'pm' },
    { t: 'I have dinner at six thirty.', em: '🍽️', bin: 'pm' },
    { t: 'I go to bed at nine thirty.', em: '🛏️', bin: 'pm' }
  ];

  /* 小鎮地圖上的地點 */
  const PLACES = {
    school: { em: '🏫', name: 'school' }, home: { em: '🏠', name: 'home' }, park: { em: '🌳', name: 'park' },
    field: { em: '⚾', name: 'baseball field' }, court: { em: '🏀', name: 'basketball court' }, post: { em: '📮', name: 'post office' }
  };
  /* 每個地點可以對應的說法（b 原形、t 第三人稱）。{pos} = my／his／her */
  const PLACE_SAY = {
    school: [{ b: 'go to school', t: 'goes to school' }],
    home: [{ b: 'go home', t: 'goes home' }, { b: 'do {pos} homework', t: 'does {pos} homework' }, { b: 'take a shower', t: 'takes a shower' }, { b: 'go to bed', t: 'goes to bed' }],
    park: [{ b: 'go jogging', t: 'goes jogging' }, { b: 'ride a bike', t: 'rides a bike' }, { b: 'walk the dog', t: 'walks the dog' }],
    field: [{ b: 'play baseball', t: 'plays baseball' }],
    court: [{ b: 'play basketball', t: 'plays basketball' }]
  };
  /* 路線：地點順序 + 時間（時, 分） */
  const ROUTES = [
    [['school', 7, 30], ['home', 4, 0], ['court', 5, 0]],
    [['school', 8, 0], ['park', 4, 30], ['home', 7, 30]],
    [['home', 7, 0], ['school', 8, 0], ['field', 4, 30]],
    [['school', 7, 30], ['court', 4, 30], ['home', 6, 0]],
    [['park', 6, 30], ['school', 8, 0], ['home', 4, 0]],
    [['school', 8, 30], ['field', 4, 0], ['home', 5, 30]],
    [['park', 7, 0], ['school', 8, 0], ['court', 4, 30]],
    [['school', 7, 30], ['home', 3, 30], ['park', 5, 0]]
  ];

  /* 聽故事排順序（課 p.54–57、66；習 p.30） */
  const STORIES = [
    { who: 'Joy', say: 'Joy gets up at eight. After breakfast, she makes a snowman. Then, she goes to school at ten. She wraps gifts at two. At five, she goes home.',
      ev: [['get up', '⏰'], ['make a snowman', '⛄'], ['go to school', '🏫'], ['wrap gifts', '🎁'], ['go home', '🏠']] },
    { who: 'Joy', say: 'Joy goes to school at ten. She wraps gifts at two. She goes home at five. Then, she has dinner at six thirty. At nine thirty, she goes to bed.',
      ev: [['go to school', '🏫'], ['wrap gifts', '🎁'], ['go home', '🏠'], ['have dinner', '🍽️'], ['go to bed', '🛏️']] },
    { who: 'Mina', say: 'Mina goes to school at seven thirty. She has lunch at twelve. She goes home at four thirty. Then, she does her homework at five thirty. She goes to bed at ten thirty.',
      ev: [['go to school', '🏫'], ['have lunch', '🍱'], ['go home', '🏠'], ['do homework', '📝'], ['go to bed', '🛏️']] },
    { who: 'Jim', say: 'Jim does his homework first. Then, he plays basketball at five. He takes a shower at six. After that, he has dinner with his mom and dad. At nine thirty, he goes to bed.',
      ev: [['do homework', '📝'], ['play basketball', '🏀'], ['take a shower', '🚿'], ['have dinner', '🍽️'], ['go to bed', '🛏️']] },
    { who: 'Leo', say: 'Leo goes to school at eight thirty. He has lunch at eleven thirty. He goes home at three thirty. Then, he plays with his friend at five. He goes to bed at nine thirty.',
      ev: [['go to school', '🏫'], ['have lunch', '🍱'], ['go home', '🏠'], ['play with a friend', '🧑‍🤝‍🧑'], ['go to bed', '🛏️']] }
  ];

  return { ACTS: ACTS, PEOPLE: PEOPLE, ROUTINES: ROUTINES, SCHED: SCHED, SPELL3: SPELL3, SPELL4: SPELL4,
    SOUND: SOUND, HEAR: HEAR, VERBS: VERBS, AMPM: AMPM, PLACES: PLACES, PLACE_SAY: PLACE_SAY, ROUTES: ROUTES, STORIES: STORIES };
})();
