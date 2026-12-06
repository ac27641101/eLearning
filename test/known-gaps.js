'use strict';

/* 題庫檢查改成涵蓋總目錄裡的每一個章節之後，五上有幾個舊小單元還沒過關。
   這裡先列出來（題目內容之後再修），測試照常跑：
   - 名單外的小單元出問題 → 紅燈（新章節一律要全過）。
   - 名單內的小單元已經修好 → 也紅燈，提醒把它從名單刪掉。
   鍵是「章節/小單元」。 */
module.exports = {
  /* 正確選項「最長」超過 30%（test/option-length.js） */
  optionLength: [
    'math-u7/7-3',
    'math-u8/8-1',
    'math-u8/8-2',
    'math-u9/9-2',
    'math-u9/9-3'
  ],
  /* 題目還沒有標 factKey／qtype（test/fact-unique.js）。這些章節做的時候還沒有這個檢查。 */
  factKey: [
    'chinese-u3/ch7', 'chinese-u3/ch8', 'chinese-u3/ch9',
    'chinese-u4/ch10', 'chinese-u4/ch11', 'chinese-u4/ch12',
    'math-u6/6-1', 'math-u6/6-2', 'math-u6/6-3',
    'math-u7/7-1', 'math-u7/7-2', 'math-u7/7-3',
    'math-u8/8-1', 'math-u8/8-2', 'math-u8/8-3', 'math-u8/8-4',
    'math-u9/9-1', 'math-u9/9-2', 'math-u9/9-3', 'math-u9/9-4',
    'math-u10/10-1', 'math-u10/10-2', 'math-u10/10-3', 'math-u10/10-5'
  ]
};
