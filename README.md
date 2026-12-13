# eLearning

五年級孩子的遊戲化學習網站，用靜態網頁放在 GitHub Pages。

網站：https://ac27641101.github.io/eLearning/

## 單元

單元清單和下面的預覽網址都由 `node scripts/gen-readme.js` 依總目錄 `assets/catalog.js` 產生，不要手改。

進站後先看到「目前學期」（總目錄的 `currentSemester`，現在是五上）的五個科目，上方有「五上｜五下｜六上｜六下」四顆學期按鈕；切換學期不算一層，返回鍵仍是一次退一層。還沒有單元的學期顯示「即將推出」。網址：`#/subjects`＝目前學期、`#/g5b`＝五下、`#/g5b/math`＝五下數學；舊網址 `#/math` 仍是五上數學。

選科目（國語、數學、社會、自然、英文）。還沒有單元的科目仍會出現，上面寫「尚未開放」。點進科目後才看到單元，可以回到科目清單。

章節資料夾名稱和小單元 id 寫進雲端之後就不能改。

<!-- catalog:units:start -->
- 五年級上學期（`g5a`）：目前學期
  - 國語
    - [五上國語・第參單元](chinese-u3/)（`chinese-u3`：`ch7`、`ch8`、`ch9`）
    - [第 4 單元・平凡中的特別](chinese-u4/)（`chinese-u4`：`ch10`、`ch11`、`ch12`）
    - [第參、肆單元・段考模擬考](chinese-exam/)（`chinese-exam`：`mock1`、`mock2`）
  - 數學
    - [第 6 單元・異分母分數的加減](math-u6/)（`math-u6`：`6-1`、`6-2`、`6-3`）
    - [第 7 單元・線對稱圖形](math-u7/)（`math-u7`：`7-1`、`7-2`、`7-3`）
    - [第 8 單元・整數四則運算](math-u8/)（`math-u8`：`8-1`、`8-2`、`8-3`、`8-4`）
    - [第 9 單元・面積](math-u9/)（`math-u9`：`9-1`、`9-2`、`9-3`、`9-4`）
    - [第 10 單元・柱體、錐體和球](math-u10/)（`math-u10`：`10-1`、`10-2`、`10-3`、`10-5`）
    - [第 6～10 單元・段考模擬考](math-exam/)（`math-exam`：`mock1`、`mock2`、`mock3`、`mock4`）
  - 社會
    - [第 3 單元・臺灣的物產資源](social-ch3/)（`social-ch3`：`sugar`、`variety`、`agri-future`、`livestock`、`fishery`、`forest`、`forestry`、`mineral`、`railway`、`mountain-town`、`inquiry`、`review`）
    - [第 4 單元・看見福爾摩沙](social-g5/)（`social-g5`：`u1`、`u2`、`u3`、`u4`）
    - [第三、四單元・段考模擬考](social-exam/)（`social-exam`：`mock1`、`mock2`）
  - 自然
    - [第 3 單元・神奇的水溶液](science-ch3/)（`science-ch3`：`u1`、`u2`、`u3`、`u4`）
    - [第 4 單元・力與運動](science-ch4/)（`science-ch4`：`u1`、`u2`、`u3`、`u4`）
    - [第三、四單元・段考模擬考](science-exam/)（`science-exam`：`mock1`、`mock2`）
  - 英文
    - [Unit 3–4・期末複習](english-u34/)（`english-u34`：`u3`、`u4`、`weak`、`exam`、`exam2`）
- 五年級下學期（`g5b`）
  - 即將推出
- 六年級上學期（`g6a`）
  - 即將推出
- 六年級下學期（`g6b`）
  - 即將推出
<!-- catalog:units:end -->

新單元用 `node scripts/new-chapter.js --semester g5b --subject math --unit u1 --title "第 1 單元・名稱" --units "1-1:名稱,1-2:名稱"` 產生資料夾，並自動登記在總目錄 `assets/catalog.js`（先標 `draft: true`，首頁和家長頁看不到）。題目做好、每個小單元 30 題、`node test/unit-score.js` 全過之後，拿掉 `draft: true`，再跑 `node scripts/gen-readme.js` 和 `node scripts/bump-version.js`。首頁、家長頁和測試都讀這份總目錄，不用再改 `hub.js` 或 `parent.js`。

五上的舊章節在總目錄標 `legacy: true`，id 一個字都不能改（`test/catalog.js` 會擋）。新章節 id 用「學期-科目-單元」，例如 `g5b-math-u1`：只用小寫英數和 `-`，不能有 `__`。

## 登入

每一頁都先登入。沒有 `@` 的帳號會自動補上 `@kids.local`。小朋友輸入 `ysc` 或 `ytc`。媽媽輸入 `smc`。另一位家長輸入完整的 `ac27641101@gmail.com`。密碼錯誤時會看到「帳號或密碼不對喔，再試一次吧！」。

登入會記在這台裝置（Firebase Auth 的 local persistence），所以平常不用每次重打。學習島右上角有名字和「登出」。只有家長登入時，旁邊才有「家長頁」。

## 成績存在雲端

星星、計分次數、獎勵日期寫在 Cloud Firestore，換平板也還在。這台裝置另有一份快取（`el-score-v3:<uid>:<chapter>:<unitId>`），大廳可以先畫出來；雲端資料到了會再畫一次。

舊的 `el-score-v2` 不會搬過來。每個人從 0 顆星、3 次計分機會開始。

計分次數以雲端那筆為準。清除星星只會把星星和獎勵日期清掉，次數不會回來。清掉瀏覽器資料或換一台裝置，也不會把次數變回 3 次。家長重置會換一個新的 `rev`，孩子的舊紀錄寫不回去。

英文模擬考要四個部分都交卷，而且還在計分機會裡，才會把最好的考卷分數（0–100）寫進「模擬考」這個小單元。家長頁看得到。練習模式不會改這個分數。考卷做到一半的答案仍留在這台裝置。

每一關最近一次玩的星星和錯題寫在另一份紀錄 `users/{uid}/reviews/{chapter__unitId}`。星星檔 `scores` 的格式不變。看錯題失敗也不會擋住計分。家長重置小單元時，這份錯題紀錄會一起清掉。家長按「清除星星」只清星星和獎勵日期，錯題和計分次數會留下。

## 家長頁

家長登入後，從學習島進 [家長頁](parent/)。每個孩子的小單元依學期分組（學期 → 科目 → 章節）：目前學期預設打開，以前的學期收起來，標題列有那學期的 Switch 分鐘小計。上方的已獲得／已核准／待核准、兌換券清單和全家合計仍然包含所有學期。每個孩子會列出國語、數學、社會、自然、英文的每個小單元：最好星星 / 30、已用次數 / 3、Switch 分鐘（0、30 或 60），錯題，以及這個孩子總共得到的 Switch 分鐘。英文模擬考如果有考卷分數，會顯示最好成績 / 100。

26 顆星是 30 分鐘，30 顆星是 60 分鐘。每個小單元分開算，再把分鐘加總。

頁面上方的「全家 Switch」只加 ysc 和 ytc。`test@kids.local` 是測試用的孩子帳號，登入方式和計分規則與 ysc、ytc 相同。家長頁把它收在最下面的「測試帳號」裡，分鐘不計入全家合計。測試帳號清單在 `assets/gate.js` 的 `TEST_ACCOUNTS`。

家長可以清除某一個小單元的星星（會先問一次）。清除之後星星和獎勵日期不見，用過的計分次數不會回來，錯題和模擬考分數留下。另外的「重置」會把星星、次數、獎勵和模擬考分數都回到可以再計分 3 次的狀態，也會清掉錯題。

孩子第一次登入時，會寫下 `users/{uid}`：`{account:'ysc', role:'child'}`，家長頁才找得到人。家長登入寫的是 `role:'parent'`，不會被列成孩子。家長信箱集中在 `assets/gate.js` 的 `PARENT_EMAILS`。

## Firebase 主控台

成績和登入要能用，請在 [Firebase 主控台](https://console.firebase.google.com/project/elearning-6448b) 做這兩件事：

1. **Authentication → Settings → Authorized domains** 加入 `ac27641101.github.io`。沒有這一步，GitHub Pages 上的登入會被拒絕。`localhost` 預設就有。
2. **Firestore Database → Rules** 貼上這個專案根目錄的 `firestore.rules`，然後發布。資料庫目前是 production 模式，沒貼規則之前所有讀寫都會被拒絕。

Email/Password 登入維持開啟。孩子帳號是 `ysc@kids.local`、`ytc@kids.local`，測試帳號是 `test@kids.local`。家長帳號是 `ac27641101@gmail.com`、`smc@kids.local`。若 Authentication 裡還沒有 `smc@kids.local` 或 `test@kids.local`，請先新增這兩個使用者。

規則的意思：孩子只能讀寫自己的 `users/{自己的 uid}/**`。`ac27641101@gmail.com` 和 `smc@kids.local` 可以讀全部 `users/**`，也可以寫（用來重置）。這兩個信箱不能把自己寫成 `role:child`。孩子不能把計分次數變少。

## 發佈時要換版本

GitHub Pages 會把 JS 和 CSS 快取約 10 分鐘。每次發佈都要跑 `node scripts/bump-version.js`（或自己指定版本，例如 `node scripts/bump-version.js 20261207b`），把頁面上本地 `<script>` 和 `<link rel="stylesheet">` 的 `?v=` 換成新的一組（目前全部是 `?v=20261213c`），包含 `gate.js`、`catalog.js`、`unit-score.js`、`reward-approve.js`、`hub.js`、`hub.css`、`subject.css`、`subject-play.js`、`data.js`、`game.js`，以及家長頁的 `parent.css`、`parent.js`。HTML 重新整理後才會載入新程式；版本沒換時，回單元按鈕可能點了沒反應。

## 獎勵

每個小單元自己計分，不會把整章的星星加在一起換獎勵。舊的整章星星不會用來解鎖。

- 一個小單元有 4 關、30 題。答對 1 題得 1 顆星，最多 30 顆星。
- 最好成績達到 26 顆星：可以玩 Nintendo Switch 30 分鐘。
- 最好成績 30 顆星：再得到一張黃金卡，可以玩 Nintendo Switch 60 分鐘。
- 兌換券上的「父母簽名」可以點。父母輸入自己的帳號密碼之後，兌換券變成已核准，並寫下時間。孩子不會被登出。核准之後不能取消，這張券也不能再使用。家長頁看得到每一張核准紀錄。星星和計分次數不會因為核准而改變。
- 每個小單元只有前 3 次「四關都玩完」會計分，留下最好的一次。
- 玩到一半離開，不算一次，也不會先鎖住這次的分數。可以接著玩，或整次重來。
- 3 次用完還可以練習。題目一樣，順序會變，但不會改星星、次數或獎勵日期。
- 孩子的頁面沒有「清除星星紀錄」。家長在家長頁按「清除星星」，會清掉那一個小單元的星星和獎勵日期。用過的計分次數不會回來，也不能清掉後再重新計分 3 次。其他單元不會動。錯題紀錄留下。

家長想先看卡片、又不想幫孩子解鎖時，用預覽網址（只會打開預覽，不會寫下獲得日期）：

<!-- catalog:preview:start -->
- [五上國語・五上國語・第參單元・30 分鐘](https://ac27641101.github.io/eLearning/chinese-u3/?preview=reward1)
- [五上國語・五上國語・第參單元・60 分鐘](https://ac27641101.github.io/eLearning/chinese-u3/?preview=reward2)
- [五上國語・第 4 單元・平凡中的特別・30 分鐘](https://ac27641101.github.io/eLearning/chinese-u4/?preview=reward1)
- [五上國語・第 4 單元・平凡中的特別・60 分鐘](https://ac27641101.github.io/eLearning/chinese-u4/?preview=reward2)
- [五上國語・第參、肆單元・段考模擬考・30 分鐘](https://ac27641101.github.io/eLearning/chinese-exam/?preview=reward1)
- [五上國語・第參、肆單元・段考模擬考・60 分鐘](https://ac27641101.github.io/eLearning/chinese-exam/?preview=reward2)
- [五上數學・第 6 單元・異分母分數的加減・30 分鐘](https://ac27641101.github.io/eLearning/math-u6/?preview=reward1)
- [五上數學・第 6 單元・異分母分數的加減・60 分鐘](https://ac27641101.github.io/eLearning/math-u6/?preview=reward2)
- [五上數學・第 7 單元・線對稱圖形・30 分鐘](https://ac27641101.github.io/eLearning/math-u7/?preview=reward1)
- [五上數學・第 7 單元・線對稱圖形・60 分鐘](https://ac27641101.github.io/eLearning/math-u7/?preview=reward2)
- [五上數學・第 8 單元・整數四則運算・30 分鐘](https://ac27641101.github.io/eLearning/math-u8/?preview=reward1)
- [五上數學・第 8 單元・整數四則運算・60 分鐘](https://ac27641101.github.io/eLearning/math-u8/?preview=reward2)
- [五上數學・第 9 單元・面積・30 分鐘](https://ac27641101.github.io/eLearning/math-u9/?preview=reward1)
- [五上數學・第 9 單元・面積・60 分鐘](https://ac27641101.github.io/eLearning/math-u9/?preview=reward2)
- [五上數學・第 10 單元・柱體、錐體和球・30 分鐘](https://ac27641101.github.io/eLearning/math-u10/?preview=reward1)
- [五上數學・第 10 單元・柱體、錐體和球・60 分鐘](https://ac27641101.github.io/eLearning/math-u10/?preview=reward2)
- [五上數學・第 6～10 單元・段考模擬考・30 分鐘](https://ac27641101.github.io/eLearning/math-exam/?preview=reward1)
- [五上數學・第 6～10 單元・段考模擬考・60 分鐘](https://ac27641101.github.io/eLearning/math-exam/?preview=reward2)
- [五上社會・第 3 單元・臺灣的物產資源・30 分鐘](https://ac27641101.github.io/eLearning/social-ch3/?preview=reward1)
- [五上社會・第 3 單元・臺灣的物產資源・60 分鐘](https://ac27641101.github.io/eLearning/social-ch3/?preview=reward2)
- [五上社會・第 4 單元・看見福爾摩沙・30 分鐘](https://ac27641101.github.io/eLearning/social-g5/?preview=reward1)
- [五上社會・第 4 單元・看見福爾摩沙・60 分鐘](https://ac27641101.github.io/eLearning/social-g5/?preview=reward2)
- [五上社會・第三、四單元・段考模擬考・30 分鐘](https://ac27641101.github.io/eLearning/social-exam/?preview=reward1)
- [五上社會・第三、四單元・段考模擬考・60 分鐘](https://ac27641101.github.io/eLearning/social-exam/?preview=reward2)
- [五上自然・第 3 單元・神奇的水溶液・30 分鐘](https://ac27641101.github.io/eLearning/science-ch3/?preview=reward1)
- [五上自然・第 3 單元・神奇的水溶液・60 分鐘](https://ac27641101.github.io/eLearning/science-ch3/?preview=reward2)
- [五上自然・第 4 單元・力與運動・30 分鐘](https://ac27641101.github.io/eLearning/science-ch4/?preview=reward1)
- [五上自然・第 4 單元・力與運動・60 分鐘](https://ac27641101.github.io/eLearning/science-ch4/?preview=reward2)
- [五上自然・第三、四單元・段考模擬考・30 分鐘](https://ac27641101.github.io/eLearning/science-exam/?preview=reward1)
- [五上自然・第三、四單元・段考模擬考・60 分鐘](https://ac27641101.github.io/eLearning/science-exam/?preview=reward2)
- [五上英文・Unit 3–4・期末複習・30 分鐘](https://ac27641101.github.io/eLearning/english-u34/?preview=reward1)
- [五上英文・Unit 3–4・期末複習・60 分鐘](https://ac27641101.github.io/eLearning/english-u34/?preview=reward2)
<!-- catalog:preview:end -->
