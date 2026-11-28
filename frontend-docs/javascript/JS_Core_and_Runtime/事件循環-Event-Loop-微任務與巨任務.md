---
title: JavaScript 事件循環 Event Loop（微任務 vs 巨任務）
type: topic-note
source: Gemini
tags: [gemini, javascript, event-loop, 非同步, 面試]
sources:
  - https://gemini.google.com/app/82167bcb1c15c00c
  - https://gemini.google.com/app/c363cd50e4c69ad9
  - https://gemini.google.com/app/b3a4ebdfa5b4754d
  - https://gemini.google.com/app/296e1a879bb61062
  - https://gemini.google.com/app/d54c36b18b457e25
  - https://gemini.google.com/app/7461a8e128a56871
  - https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide
updated: 2026-11-24
---

# JavaScript 事件循環 Event Loop（微任務 vs 巨任務）

<!-- 滑鼠移到「Call Stack／Stack Frame／回呼」上會浮出圖或說明（由 _includes/my-head-extra.html 處理，Mermaid 圖裡的字也有效） -->
<div class="tip-glossary" data-term="Call Stack" data-img="obsidian-attachment/學習JS_圖解_Stack位址與SP-BP_2026-07-29.svg" data-text="Call Stack（呼叫堆疊）＝整個容器，後進先出（LIFO）：只有「開口」能 push／pop，底部「封閉」；位址數字越小越靠近開口（越晚 push）。"></div>
<div class="tip-glossary" data-term="Call stack" data-img="obsidian-attachment/學習JS_圖解_Stack位址與SP-BP_2026-07-29.svg" data-text="Call Stack（呼叫堆疊）＝整個容器，後進先出（LIFO）：只有「開口」能 push／pop，底部「封閉」；位址數字越小越靠近開口（越晚 push）。"></div>
<div class="tip-glossary" data-term="call stack" data-img="obsidian-attachment/學習JS_圖解_Stack位址與SP-BP_2026-07-29.svg" data-text="Call Stack（呼叫堆疊）＝整個容器，後進先出（LIFO）：只有「開口」能 push／pop，底部「封閉」；位址數字越小越靠近開口（越晚 push）。"></div>
<div class="tip-glossary" data-term="呼叫堆疊" data-img="obsidian-attachment/學習JS_圖解_Stack位址與SP-BP_2026-07-29.svg" data-text="Call Stack（呼叫堆疊）＝整個容器，後進先出（LIFO）：只有「開口」能 push／pop，底部「封閉」；位址數字越小越靠近開口（越晚 push）。"></div>
<div class="tip-glossary" data-term="Stack Frame" data-img="obsidian-attachment/StackFrame_一個罐頭是一次函式呼叫_2026-10-04.png" data-text="Stack Frame＝容器裡的「一格」：每呼叫一次函式就 push 一個、return 時 pop 掉。Call Stack 清空＝所有 Stack Frame 都被 pop 掉。"></div>
<div class="tip-glossary" data-term="Stack frame" data-img="obsidian-attachment/StackFrame_一個罐頭是一次函式呼叫_2026-10-04.png" data-text="Stack Frame＝容器裡的「一格」：每呼叫一次函式就 push 一個、return 時 pop 掉。Call Stack 清空＝所有 Stack Frame 都被 pop 掉。"></div>
<div class="tip-glossary" data-term="stack frame" data-img="obsidian-attachment/StackFrame_一個罐頭是一次函式呼叫_2026-10-04.png" data-text="Stack Frame＝容器裡的「一格」：每呼叫一次函式就 push 一個、return 時 pop 掉。Call Stack 清空＝所有 Stack Frame 都被 pop 掉。"></div>
<div class="tip-glossary" data-term="回呼" data-text="Callback（回呼）：被當成參數放進某個函式、並在那個函式的本體裡「被呼叫」的那個函式，才叫 callback。看的是它被放在哪、被誰呼叫，不是函式本身長什麼樣（也可能由瀏覽器／Node 環境回頭呼叫）。"></div>
## 事件循環發生在編譯後的runtime

![Coordinator（協調者）：Event Loop 盯著 Call Stack，空了才從佇列剷一個任務放上去](../../../obsidian-attachment/事件循環_Event-Loop協調者_從佇列剷任務放進CallStack_2026-10-13.svg)

（上圖：Event Loop 就是「協調者」，自己不執行任何 JS，只看 Call Stack 清空了沒；空了才從佇列剷一個任務放上去。圖中紫色圓圈 1～5 是一次 `fetch` 的路徑：一次 fetch 同時用到兩條佇列，網路回應是外部事件，先走巨任務佇列（2）；Promise 完成後，`.then` 的回呼再走微任務佇列（4）。）

> [!important]+ 最常被搞錯的一件事先講：<mark style="background: #FF5582A6;">微任務不是「一輪取一個」，是「一次清空」</mark>
> 很多人把微任務佇列想成跟巨任務一樣「一輪拉一個出來跑」——<mark style="background: #FFF3A3A6;">不是</mark>。兩者差在「什麼時候停」：<mark style="background: #BBFABBA6;">微任務是取到佇列變空才停，巨任務是取一個就停</mark>。所以 Call Stack 一清空，事件迴圈就會把<mark style="background: #BBFABBA6;">整個微任務佇列徹底清空</mark>才罷休，「徹底清空」的意思就是：<mark style="background: #FF5582A6;">佇列裡的微任務全部執行完、佇列變成空的，這一階段才結束，下一階段（rAF、渲染、下一個巨任務）才會開始</mark>。而且<mark style="background: #FF5582A6;">清空過程中新生出來的微任務也會被排進同一輪一起清掉</mark>。這也是為什麼在微任務裡寫無窮遞迴會直接餓死巨任務、畫面永遠不再更新——而巨任務相反，<mark style="background: #ADCCFFA6;">一輪只取一個</mark>，取完就先去清微任務。<br><br><mark style="background: #FF5582A6;">「清空」不是 5 個微任務同時結束</mark>：它們依先進先出排隊，<mark style="background: #FFF3A3A6;">一個接一個</mark>各自在 Call Stack 上跑完、pop 掉，才換下一個（單執行緒，同一時間只有一個在跑）；清空過程中新產生的微任務排到隊尾，也會在這一輪被跑完。所以「一個一個跑」與「徹底清空」不矛盾：前者說單一微任務怎麼執行（依序、各自跑完），後者說這個階段何時結束（佇列變空為止）。實測：`Promise.then` A、B（B 裡面又產生 D）、`queueMicrotask` C，再加一個 `setTimeout` T，輸出順序是 <mark style="background: #BBFABBA6;">同步 → A → B → C → D → T</mark>。

| 5W1H          | 問題                             | 一句話答案                                                                                                                                                                                                                                                                            |
| ------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **What** 是什麼  | Event Loop 到底是什麼？              | <mark style="background: #ADCCFFA6;">Coordinator（協調者）</mark>——一個工作極單純的排班機制：持續監控 Call Stack，<mark style="background: #BBFABBA6;">一發現 Stack 清空</mark>就從佇列拉任務進來執行。它本身不執行任何 JS                                                                                                       |
| **When** 什麼時候 | 什麼時候輪到微任務？                     | 每次 Call Stack 清空的那一刻——同步碼跑完、或一個巨任務跑完。<mark style="background: #FF5582A6;">清空微任務優先於下一個巨任務</mark>                                                                                                                                                                                  |
| **Who** 誰做的   | Call Stack、佇列、Event Loop 各是誰的？ | <mark style="background: #FF5582A6;">Call Stack 一律是 V8 的</mark>（Chrome 與 Node.js 都一樣）；<mark style="background: #ADCCFFA6;">佇列與 Event Loop 是「宿主環境」的</mark>：Chrome 由 Chromium 依 HTML 規格自己實作，Node.js 由 libuv 實作（<mark style="background: #FF5582A6;">Chrome 沒有用 libuv</mark>）。對照見下表 |
| **Where** 在哪裡 | 這些任務各自排在哪？                     | 至少三個不同的隊伍：<mark style="background: #BBFABBA6;">微任務佇列</mark>、<mark style="background: #BBFABBA6;">巨任務佇列</mark>、`requestAnimationFrame` 自己的隊伍。Call Stack 則是唯一的執行現場                                                                                                                 |
| **Which** 哪一種 | 哪些算微、哪些算巨？                     | 微：`Promise.then`、`async/await`、`queueMicrotask`、`MutationObserver`。巨：`setTimeout`、`setInterval`、I/O、UI 事件。<mark style="background: #FF5582A6;">分類依據是「來源」，不是「執行時間長短」</mark>                                                                                                       |
| **How** 怎麼做到  | 一輪 tick 的完整順序？                 | 同步碼跑完 → <mark style="background: #BBFABBA6;">清空微任務</mark> → rAF → UI 渲染 → 取<mark style="background: #ADCCFFA6;">一個</mark>巨任務 → <mark style="background: #BBFABBA6;">再清空微任務</mark> → 如此反覆。規格用語：取到手的那個巨任務叫 oldestTask，「清空微任務」叫微任務檢查點（見下方「規格原文翻譯」）                                  |
| **Why** 為什麼   | 為什麼微任務要優先？                     | 因為微任務是<mark style="background: #FFF3A3A6;">「當前這件事的收尾」</mark>（引擎內部的後續步驟），巨任務則是<mark style="background: #FFF3A3A6;">「來自外部的全新事件」</mark>。先把手上的事收乾淨，再接下一位客人                                                                                                                           |

「前端／後端」指的是<mark style="background: #FFF3A3A6;">程式跑在哪裡</mark>（使用者的瀏覽器 vs 伺服器），不是指哪一個零件。同一段 JS 放在不同宿主環境，Call Stack 都是 V8 在管，但佇列與 Event Loop 換成宿主自己的：

| 零件 | 瀏覽器（Chrome，前端） | Node.js（後端） |
|------|------------------------|-----------------|
| Call Stack、執行 JS | V8 | V8 |
| 微任務佇列 | V8（Call Stack 清空時由宿主叫它清空） | V8（另有 `process.nextTick` 佇列，由 Node 管，優先於 Promise 微任務） |
| 巨任務佇列與 Event Loop | Chromium 自己實作（依 HTML 規格），不是 libuv | libuv |
| 計時、網路、檔案等 Web API／系統呼叫 | Chromium（Blink 與瀏覽器行程） | Node 的 C++ 綁定＋libuv（含 Thread Pool） |

### 時間軸：這件事發生在哪一格

```text
◄─────────── buildtime 建置期 ───────────►◄─────────── runtime 執行期 ───────────►
      （你的電腦／CI，部署前就跑完）                （瀏覽器載入腳本之後）

 ①轉譯 transpile   ②打包 bundle        ③V8 編譯          ④執行＋事件迴圈
 Babel／tsc／SWC    webpack／Vite       Parse→AST→Bytecode ★ 本篇主題
 ┌─────────────┐  ┌─────────────┐    ┌──────────────┐  ┌───────────────────┐
 │TS→JS        │─►│合併、壓縮    │───►│V8 內部的事    │─►│★ 事件迴圈的每一輪   │
 └─────────────┘  └─────────────┘    └──────────────┘  └───────────────────┘

  這兩格跟事件迴圈完全無關                                事件迴圈不在 V8 裡，
  打包工具不會幫你決定 Promise 的執行順序                  在瀏覽器／libuv 裡

 ★ 本篇主題整個落在 runtime 執行期，而且是最右邊那一格。
```

再把最關鍵的那一格放大：<mark style="background: #FFF3A3A6;">事件迴圈一輪 tick 的時間軸</mark>

```text
 t0 ─────────► t1 ─────────► t2 ─────────► t3 ─────────► t4 ─────────► t5
 │             │             │             │             │             │
 ①同步程式碼   ②清空微任務    ③rAF＋UI渲染  ④取「一個」    ⑤再清空微任務  ⑥下一輪
 從頭跑到尾    <全部清光>     Style→Layout  巨任務        <全部清光>      再取一個
 Call Stack    連清空過程中   →Paint→       setTimeout    這個巨任務生    巨任務
 從有到空      新生的微任務   Composite     ／I/O／點擊    出來的微任務
              也一起清掉                    只取一個！     也在這裡清掉

 ★ 微任務是「清空」，巨任務是「一次一個」——這一格是整篇最關鍵的分界。
 （「清空」＝連清空過程中新生的也一起清；這是 JS 特有的規則，Python asyncio 每輪只跑開始時的快照）
 ★ 只要 Call Stack 沒清空（例如同步死迴圈），t1 以後永遠不會發生，畫面徹底凍住。
 ★ t0「同步程式碼從頭跑到尾、Call Stack 從有到空」＝整份腳本最外層的程式碼當成第一個任務一路執行：
   每個函式呼叫（含 console.log）push 一格、跑完 pop；最後一格 pop 掉，Call Stack 就從有東西變成空，t1 才輪到。
   setTimeout／Promise.then 在 t0 只是「登記」，callback 還沒跑。

 對照隨堂考：console.log('1') → setTimeout('2') → Promise.then('3') → console.log('4')
   t0 同步碼：印出 1、印出 4      （2 進巨任務佇列，3 進微任務佇列）
   t1 清空微任務：印出 3
   t4 取一個巨任務：印出 2
   輸出順序 ＝ 1 → 4 → 3 → 2
```

同一條時間軸用 Mermaid 再畫一次：

```mermaid
flowchart LR
    A["① 同步程式碼<br/>從頭跑到尾<br/>Call Stack 從有到空<br/>（整個容器清空＝每個 Stack Frame 都 pop 掉）"] --> B["② 清空微任務佇列（規格：微任務檢查點）<br/>Promise.then／queueMicrotask<br/>全部清光，不是只取一個<br/>（JS 才有；Python asyncio 每輪只跑開始時的快照）"]
    B --> C["③ rAF ＋ UI 渲染<br/>requestAnimationFrame<br/>Style → Layout → Paint → Composite<br/>（不是每輪必做：瀏覽器判斷該更新畫面才做）"]
    C --> D["④ 取出一個巨任務（規格：oldestTask）<br/>setTimeout／I/O／點擊事件<br/>一輪只取一個<br/>（Web API 等到條件成立才把回呼放進佇列）"]
    D --> E["⑤ 再清空微任務佇列<br/>這個巨任務生出來的<br/>微任務在這裡被清掉"]
    E -.->|"下一輪 tick"| C
    B -.->|"清空過程中新生的微任務<br/>排進同一輪一起清掉"| B
```

> [!warning]- 四個很容易連帶搞錯的延伸點
> a. <mark style="background: #FFF3A3A6;">`setTimeout(fn, 0)` 不是「立刻執行」</mark>：0 只代表「最短延遲」，callback 仍然要進巨任務佇列排隊，而且要等目前的同步碼跑完、微任務全部清空之後才輪得到。
>
> b. <mark style="background: #ADCCFFA6;">「Call Stack 清空」＝ stack frame 數量歸零</mark>：事件迴圈判斷的依據就是這個數字，跟 [[12-return-清理記憶體-stack-frame與閉包例外]] 講的「`return` 才會 pop 掉 frame」是同一件事的兩個角度。
>
> c. <mark style="background: #BBFABBA6;">非同步不等於多執行緒</mark>：JS 主執行緒從頭到尾只有一條，事件迴圈只是幫它排班，並沒有多開任何執行緒來跑你的 JS，詳見 [[執行緒-非同步-延遲的差異]]。
>
> d. <mark style="background: #FFF3A3A6;">③ 渲染不是「清空微任務之後必做」</mark>：微任務清空後，瀏覽器才判斷「現在是不是該更新畫面」（約每 16.6ms 一次，對齊螢幕更新率；沒東西要畫、或這個影格已經畫過就跳過）。有要畫時，先跑 rAF 的 callback，再依序 Style → Layout → Paint → Composite。**所以 ② 一定在 ③ 前面**（微任務沒清完，資料還沒算好，畫出來只是過渡狀態），但 ③ 不一定每個巨任務後都發生。

## 重點整理

JavaScript 是<mark style="background: #ADCCFFA6;">單執行緒（Single Thread）</mark>的語言，同一時間只能執行一個任務（只有一個 Call Stack 在運作）。但網頁要處理大量非同步操作（API 請求、計時器、使用者點擊），為了不讓畫面在等待時「凍結」，瀏覽器用 <mark style="background: #FFF3A3A6;">Event Loop</mark> 機制達成「非同步、非阻塞（Non-blocking）」。

四個核心組成：

- <mark style="background: #ADCCFFA6;">呼叫堆疊 Call Stack</mark>：追蹤目前正在執行的函式，遵循<mark style="background: #FFF3A3A6;">後進先出 LIFO</mark>。
- <mark style="background: #ADCCFFA6;">Web APIs</mark>：瀏覽器提供的環境（非 JS 引擎本身），負責 `setTimeout`、`fetch`、`XMLHttpRequest`、DOM 事件等的倒數或等待（XHR 見 [[XMLHttpRequest-CORS-explanation]]）。在 Node.js 裡，這個角色換成 C++ 綁定加 libuv，見 [[Node-js底層架構-V8-libuv-Bindings與CSR澄清]]。
- <mark style="background: #ADCCFFA6;">工作佇列 Callback / Task Queue</mark>：非同步任務完成後，其回呼函式被移入這裡排隊。
- <mark style="background: #ADCCFFA6;">Event Loop</mark>：工作非常單純——持續監控 Call Stack，當 Call Stack <mark style="background: #FFF3A3A6;">完全清空</mark>時，就把佇列中的第一個任務推進 Call Stack 執行。

### 微任務 vs 巨任務（決定執行先後）

| 類型 | 優先權 | 常見來源 |
|------|--------|----------|
| <mark style="background: #BBFABBA6;">微任務 Microtask</mark> | <mark style="background: #FF5582A6;">極高</mark> | `Promise.then()`、`async/await`、`MutationObserver` |
| 巨任務 Macrotask | 較低 | `setTimeout`、`setInterval`、I/O、UI 渲染 |

<mark style="background: #FF5582A6;">面試守則</mark>：每當 Call Stack 清空，Event Loop 會<mark style="background: #FFF3A3A6;">一次清空目前所有微任務</mark>，才會去執行下一個巨任務；而在執行下一個巨任務前，瀏覽器會視情況決定是否進行畫面渲染（哪些情況會跳過，見下方「完整的事件循環一輪順序」）。

### 隨堂考（是非／輸出順序）

```javascript
console.log('1');
setTimeout(() => { console.log('2'); }, 0);
Promise.resolve().then(() => { console.log('3'); });
console.log('4');
```

正確輸出順序：<mark style="background: #BBFABBA6;">1 → 4 → 3 → 2</mark>。
原因：`1`、`4` 是<mark style="background: #FFF3A3A6;">同步碼</mark>先執行；`3` 是<mark style="background: #FFF3A3A6;">微任務</mark>，優先於巨任務 `2`（`setTimeout` 即使設 0ms 也要排到巨任務佇列）。

### 追加 2026-07-02：Call Stack 到底怎麼運作（洋芋片罐子比喻）

把 Call Stack 想成<mark style="background: #FFF3A3A6;">一個有底的洋芋片罐子／疊盤子架</mark>，規則就是 <mark style="background: #ADCCFFA6;">LIFO（後放進去的先拿出來）</mark>。每呼叫一個函式就 <mark style="background: #ADCCFFA6;">Push</mark> 一片進罐子頂端，函式執行完（遇到 `return` 或結尾）就 <mark style="background: #ADCCFFA6;">Pop</mark> 掉。

```javascript
function eatBreakfast() {
  makeCoffee();
  console.log("吃完早餐了！");
}
function makeCoffee() {
  console.log("咖啡泡好了！");
}
eatBreakfast(); // 程式從這裡開始
```

堆疊變化（括號是示意寫法，**左邊是頂端＝開口，右邊是底部**）：

| 步驟 | 發生什麼 | Call Stack 中變成 |
|------|----------|-------------------|
| ① | 執行 `eatBreakfast()` | `[eatBreakfast]` |
| ② | eatBreakfast 裡面呼叫 `makeCoffee()`，從開口 push 進去 | `[makeCoffee, eatBreakfast]`（eatBreakfast 暫停等待） |
| ③ | makeCoffee 印出「咖啡泡好了！」，pop（頂端先出） | `[eatBreakfast]` |
| ④ | eatBreakfast 繼續，印出「吃完早餐了！」，pop | `[]`（空） |

<mark style="background: #FF5582A6;">不是用 index 來讀</mark>：LIFO 的意思是<mark style="background: #FFF3A3A6;">最後 push 的 makeCoffee（頂端）先跑完、先 pop</mark>；eatBreakfast 是先 push 的，要等 makeCoffee 離開之後才能繼續。這個括號只是示意，不是真正的 JS 陣列，左邊是頂端剛好和 Chrome DevTools 的 Call Stack 面板由上往下的順序一致；如果真的用 JS 陣列模擬，慣例是 `push`／`pop` 都在尾端，頂端會是最後一個 index，要寫成 `[eatBreakfast, makeCoffee]`，方向剛好相反，所以上面特別標明哪邊是頂端。

<mark style="background: #FFF3A3A6;">JS 只有一個罐子，所以叫單執行緒</mark>——最上面那片沒拿走，下面的只能死守等待。

![Call Stack：開口（push／pop）在上、封閉底部在下，位址數字 0xFFF0（小）→ 0xFFFF（大）](../../../obsidian-attachment/學習JS_圖解_Stack位址與SP-BP_2026-07-29.svg)

（上圖：只有「開口」能進出，所以後進先出；越晚 push 的離開口越近、位址數字越小。SP／BP 的細節見 [[12-return-清理記憶體-stack-frame與閉包例外]]。）

### 追加：單執行緒 vs 同步 vs 非同步（別再搞混）

<mark style="background: #ADCCFFA6;">單執行緒</mark>講的是「廚房只有一個廚師」（資源限制）；<mark style="background: #ADCCFFA6;">同步/非同步</mark>講的是「廚師做事的模式」（流程設計）。

| 觀念 | 核心定義 | 以 Call Stack 為主的運作 | 生活化比喻 |
|------|----------|--------------------------|-----------|
| 單執行緒 Single Thread | 同一時間只能做一件事 | 這條執行緒只有一個 Call Stack（每條執行緒各有自己的，見下方） | 廚房只有一個廚師、一雙手 |
| 同步 Synchronous | <mark style="background: #FF5582A6;">前一件沒做完，下一件絕不開始</mark> | 任務進 Stack 若花 5 秒就<mark style="background: #FF5582A6;">阻塞（Blocking）</mark>5 秒，網頁凍結 | 廚師守在鍋邊 10 分鐘什麼都不做 |
| 非同步 Asynchronous | 遇到耗時任務先交代出去，自己繼續做 | 丟給 <mark style="background: #ADCCFFA6;">Web APIs</mark> 倒數／等資料，Stack 立刻清空往下跑 | 廚師把水壺放上爐子就轉頭去切菜 |

<mark style="background: #FF5582A6;">常見迷思澄清</mark>：「非同步是不是一次能執行多個任務？」<mark style="background: #BBFABBA6;">不是。</mark> 任何一微秒裡 JS 的 Call Stack <mark style="background: #FFF3A3A6;">永遠只有一行程式碼在跑</mark>。非同步的真相是：JS 本人（廚師）永遠單執行緒，是<mark style="background: #ADCCFFA6;">瀏覽器環境（Web APIs，多執行緒）</mark>在旁邊幫忙等待與計時；等外包做完，JS 再找空檔處理結果。所以「同時燒水又切菜」是<mark style="background: #FFF3A3A6;">整個網頁系統</mark>看起來的樣子，不是 JS 引擎本人。

<mark style="background: #ADCCFFA6;">Web Worker 的定義</mark>：讓網頁內容在「背景執行緒」裡執行腳本的簡單方式（MDN：Web Workers are a simple means for web content to run scripts in background threads）。用 `new Worker('檔案.js')` 建立一個 Worker 物件，那個檔案會在另一條執行緒、另一個全域環境（不是 `window`）裡跑，所以<mark style="background: #FFF3A3A6;">不能直接操作 DOM</mark>；它和主執行緒只靠 `postMessage` 與 `onmessage` 傳訊息，資料是複製、不是共用。Worker 裡仍然能用一部分 Web APIs，例如 `fetch()`、`XMLHttpRequest`、`setTimeout`／`setInterval`、WebSockets、IndexedDB，這些的 callback 會回到「這個 Worker 自己的」Event Loop，不是主執行緒的。

<mark style="background: #FF5582A6;">每個執行緒都有自己的 Call Stack</mark>（作業系統替每條執行緒各配一塊 stack 記憶體）。所以「JS 單執行緒」＝「只有一個 Call Stack」；多開一條執行緒，就多一個獨立的 Call Stack，而且 JS 的執行緒各自還有自己的 Event Loop：

| 執行緒 | 有自己的 Call Stack？ | 有自己的 Event Loop？ | 跑你寫的 JS？ |
|--------|----------------------|----------------------|---------------|
| 主執行緒 | 有，一個 | 有 | 是 |
| Web Worker（專用 Dedicated、共用 Shared、Service Worker，每一條各算一個） | 有，各一個，彼此不共用 | 有，各自一個（規格稱 worker event loop） | 是 |
| 瀏覽器內部的計時、網路執行緒；libuv Thread Pool | 有各自的原生 stack（C／C++ 的），不是 JS 的 Call Stack | 沒有 JS 的 Event Loop | 否 |

![一條執行緒＝一個 Call Stack＋一個 Event Loop；多一條執行緒就多一組，彼此只靠 postMessage 傳訊息](../../../obsidian-attachment/事件循環_一條執行緒含一個CallStack與一個EventLoop_2026-10-13.svg)

主執行緒和 Worker 靠 `postMessage` 傳訊息（視窗與 iframe 之間的 `window.postMessage`，含三個參數與 origin 檢查，見 [[Window-postMessage-跨文件訊息-三個參數與origin檢查]]）：對方收到的訊息，會變成它自己 Event Loop 裡的一個巨任務。因為不共用 Call Stack，<mark style="background: #FFF3A3A6;">Worker 裡的死迴圈不會讓主執行緒的畫面凍結</mark>，這也是重運算丟給 Worker 的原因。每條執行緒（agent）也各有自己的 Heap（裝物件的記憶體），所以 `postMessage` 傳資料是複製、不是共用；例外是 `SharedArrayBuffer`：兩邊各有自己的物件，但背後那塊記憶體是同一塊（MDN Execution model）。上面「Web APIs（多執行緒）在旁邊幫忙等待」的那些執行緒不跑你的 JS，所以沒有 JS 的 Call Stack。

<mark style="background: #FF5582A6;">Service Worker 和 Dedicated Worker 不是同一個東西</mark>。「Web Worker」有兩種用法：廣義是三種 Worker 的總稱（MDN：Service workers are a type of web worker），狹義就是 Dedicated Worker，所以寫成 Dedicated Worker / Web Worker：

| 種類 | 誰能用 | 拿來做什麼 |
|------|--------|-----------|
| Dedicated Worker / Web Worker | 只有建立它的那個腳本 | 在背景執行緒做重運算，不卡畫面 |
| Shared Worker | 多個腳本（不同視窗、iframe、Worker 都可以），必須同源；大家連到「同一個 Worker 實例」，各自透過一個 port 與它通訊 | 多個頁面共用的背景工作；沒有任何頁面再參照它時才關閉 |
| Service Worker | 註冊在某個來源與路徑下 | 像代理伺服器：攔截網路請求、離線快取、推播 |

三種的共同點：依 HTML 規格，三種各是自己的 agent，各有一個 worker event loop，也都沒有 DOM。順帶一提，規格說的是「agent」：同一個 agent 可以包含主文件和它的同源 iframe，所以主執行緒的 event loop 可能被同源 iframe 共用。Node.js 的 `worker_threads` 官方文件稱它是「獨立的 JavaScript 執行緒」，但沒有逐字寫「各有自己的 Event Loop」，本篇不下結論。

C++、Java 這類語言習慣直接開多條執行緒（Python、Go、Rust、C# 也都支援，不是只有它們）：多條執行緒共用同一塊記憶體，能在多核心 CPU 上真的同時跑，CPU 密集的計算通常因此變快；代價是<mark style="background: #FF5582A6;">死結（Deadlock）與競爭條件（Race Condition：多條執行緒同時改同一份資料而衝突）</mark>，要靠鎖（lock／mutex）自己小心管理。JS 主執行緒反過來：一次只有一個 Call Stack 在動資料，不會兩邊同時改，換來的是「同步運算太久就卡住所有事」。 詳見 [[並行串行]]。

| 比較 | JS（單執行緒＋Event Loop） | C++／Java（多執行緒） |
|------|---------------------------|----------------------|
| 同時做事的方式 | 並行（Concurrency）：一條執行緒輪流交錯，一次只做一件 | 平行（Parallelism）：多條執行緒在多核心上真的同時跑 |
| 共用資料 | 只有一個 Call Stack 動資料，不會兩邊同時改 | 多條執行緒共用記憶體，要用鎖保護 |
| 擅長 | 等待多、計算少（網頁互動、API 伺服器） | 大量 CPU 計算、需要用滿多核心 |
| 主要風險 | 同步運算太久會卡住全部（畫面凍結） | 死結、競爭條件、鎖用錯很難除錯 |
| 什麼時候才會變快 | 把等待丟出去（非同步），不要卡住 Call Stack | 計算量夠大、切分得好；執行緒切換與搶鎖本身也有成本，不一定比較快 |

### 追加：宏/微任務的排隊是誰在管？

<mark style="background: #FF5582A6;">Web APIs 只負責「等待」</mark>：等什麼，每個 API 不一樣。`setTimeout(fn, 5000)` 等的是你設定的 5000 毫秒過去，`fetch` 等的是網路回應到達，點擊事件等的是使用者按下去。等的條件一成立，才把回呼放進對應的佇列；<mark style="background: #ADCCFFA6;">放進哪一條，由「來源」決定</mark>（見下方「看血統／來源」），Event Loop 只負責「Stack 清空後，挑下一個誰上場」。Event Loop 屬於<mark style="background: #ADCCFFA6;">宿主環境（瀏覽器依 HTML 規格、Node.js 靠 libuv）</mark>，不是 JS 引擎（V8）內部的東西：

- `setTimeout`（設定的延遲過去）、DOM 事件（使用者操作發生）→ 等待的條件成立後，Web API 把回呼丟進<mark style="background: #ADCCFFA6;">宏任務佇列 Macrotask Queue</mark>。
- `Promise.then()` → <mark style="background: #FFF3A3A6;">根本不經過 Web API</mark>（Promise 是 JS 原生自帶），狀態完成時引擎直接塞進<mark style="background: #BBFABBA6;">微任務佇列 Microtask Queue</mark>。
- Event Loop（餐廳經理）：Stack 清空後<mark style="background: #FFF3A3A6;">先把微任務佇列「全部」清光</mark>，才抓一個宏任務進 Stack；每執行完一個宏任務會再回頭檢查有沒有新微任務插隊。

> ⚠️ 存疑／更正（2026-10-13）：原 Gemini 說法「分類排隊是 JS 引擎內部的 Event Loop 在管」不精確。本篇上方時間軸（「事件迴圈不在 V8 裡」）與 [[V8與libuv協同工作原理-非同步IO]] 都指出 Event Loop 在宿主環境、不在 V8；另外 Web API 計時到了其實有參與「入列」，只是進哪一條佇列由來源（`setTimeout` → 宏任務、`Promise.then` → 微任務）決定，不是 Event Loop 臨時分類。

### 追加：為什麼微任務要優先？（銀行櫃檯比喻）

微任務＝<mark style="background: #FFF3A3A6;">「因目前任務衍生、需要立刻接著做的收尾工作」</mark>（客人辦到一半說「順便刷個存摺」，順手辦完比叫他重新抽號碼牌有效率）。技術上兩大理由：

1. <mark style="background: #FFF3A3A6;">優化渲染效能</mark>：把所有微任務清空、資料徹底算好後，瀏覽器才<mark style="background: #BBFABBA6;">一次性批量渲染（Batch Update）</mark>，避免連續改 DOM 造成畫面閃爍。
2. <mark style="background: #FFF3A3A6;">確保資料即時性</mark>：Promise 拿到 API 資料要立刻更新狀態，若排到 `setTimeout`／scroll 後面會造成<mark style="background: #FF5582A6;">資料不同步（Race Condition）</mark>。

### 追加：宏/微任務是看「時間長短」分的嗎？

<mark style="background: #FF5582A6;">完全不是看時間，而是看「血統／來源」，且 W3C 規範定死。</mark> 引擎在執行前根本無法預知程式會跑多久。

| 類型 | 嚴格限定來源 |
|------|--------------|
| <mark style="background: #BBFABBA6;">微任務</mark> | `Promise.then/catch/finally`、`async/await`、`MutationObserver`、`queueMicrotask()` |
| 宏任務 | `setTimeout/setInterval`、I/O（讀檔／網路回傳）、UI 渲染／DOM 事件 |

<mark style="background: #FFF3A3A6;">反直覺例子</mark>：`setTimeout(fn,0)`（宏任務、瞬間結束）遇上一個內含 5 秒死迴圈的 `Promise.then`（微任務）→ 網頁會<mark style="background: #FF5582A6;">先卡死 5 秒印出微任務</mark>，才印出那個 0 秒的 setTimeout。證明微任務再慢也優先。

> [!question] Abby 的疑問：Promise 為什麼是微任務、setTimeout 為什麼是巨任務？兩個不都是非同步嗎？
> <mark style="background: #BBFABBA6;">對，兩個都是非同步，所以「同步或非同步」、「任務大小」、「時間長短」都不能拿來區分微任務與巨任務</mark>。真正的分界只有一個：<mark style="background: #FFF3A3A6;">這個回呼被放進哪一條佇列、什麼時候被跑</mark>。另外「微／巨」只是 micro／macro 的字面翻譯，HTML 規格的正式用詞是 task 與 microtask，沒有「大小」的意思。

| 你可能拿來區分的標準 | 能不能區分微／巨 | 原因 |
|---|---|---|
| 同步還是非同步 | 不能 | Promise.then 與 setTimeout 都是非同步，卻一個微一個巨；同步程式碼根本不進佇列，它就是「目前這個任務」本身的一部分 |
| 任務的大小 | 不能 | 微／巨不是工作量的大小，見上面「5 秒死迴圈的微任務」例子 |
| 做事時間長短 | 不能 | 引擎執行前無法預知程式會跑多久 |
| 回呼放進哪一條佇列、何時被跑 | <mark style="background: #BBFABBA6;">能，這才是標準</mark> | 微任務：每當 JS 執行堆疊清空（一個回呼結束且堆疊裡沒有別的 JS），就立刻把微任務佇列全部清光，最常發生在任務結尾，但不限於任務結尾；任務：每一圈只取一個，且渲染與輸入事件可以插在兩個任務之間 |

兩者同為非同步，差別在於「它在等什麼」：

| 比較 | Promise.then（微任務） | setTimeout（任務） |
|---|---|---|
| 回呼為什麼要晚一點才跑 | 不能在目前這行程式裡同步跑，要等目前這段 JS 做完，但<mark style="background: #FFF3A3A6;">不需要等任何外部事件</mark> | 要等外面的時鐘走完指定時間，是<mark style="background: #FFF3A3A6;">一個新的、獨立的外部事件</mark> |
| 什麼時候跑 | 目前任務一結束、stack 一清空，就在「微任務檢查點」立刻跑 | 設定的延遲（例如 5000 毫秒）過去後，宿主環境把回呼放進任務佇列，排隊等輪到 |
| 能被渲染或使用者輸入插隊嗎 | 不能，微任務全部清空之前，瀏覽器不會去渲染或處理下一個任務 | 能，兩個任務之間瀏覽器可以渲染、處理點擊 |
| 判斷口訣 | 「接續目前這段 JS 的收尾」 | 「等外部發生一件新事」 |

一次 `fetch` 其實<mark style="background: #ADCCFFA6;">同時用到兩條佇列</mark>：等網路回應是外部事件（任務），回應到了讓 Promise 完成，之後 `.then` 的回呼就是微任務。路徑畫在主軸圖裡（紫色圓圈 1～5，下方再放一次）：

![一次 fetch 的路徑：呼叫 fetch → 回應進巨任務佇列 → 剷起任務執行 → .then 進微任務佇列 → 清光微任務](../../../obsidian-attachment/事件循環_Event-Loop協調者_從佇列剷任務放進CallStack_2026-10-13.svg)

MDN 對應的說法有三句：微任務是「在建立它的函式或程式結束後，且 JavaScript 執行堆疊為空時，才在把控制權交還給事件迴圈之前執行」；「tasks and microtasks are kept on separate queues, and that microtasks run first」；`setTimeout` 設定的延遲過去時「the corresponding callback [is] added to the task queue」，而 Promise 與 MutationObserver 的回呼都走微任務佇列。

可以跑這支示範：[微任務vs巨任務-Promise與setTimeout順序示範.js](微任務vs巨任務-Promise與setTimeout順序示範.js)（Node v24.14.0 實測，2026-11-08）。同步 1、2 先印；接著 Promise.then、queueMicrotask、await 之後的程式這三個微任務依排入順序印出（3、4、5）；最後才輪到 setTimeout（6）。第二段證明：微任務 A 裡再排的微任務 B，仍先於已經排隊的 setTimeout（B1、B2、B3），所以 MDN 警告微任務若不斷再排微任務，會讓事件迴圈一直處理微任務、拖住渲染與其他回呼。

| 輸出 | 來源 | 屬於 |
|---|---|---|
| 1、2 | 同步 console.log | 目前任務本身，不進佇列 |
| 3、4、5 | Promise.then、queueMicrotask、await 之後 | 微任務，依排入順序 |
| 6 | setTimeout（0 毫秒） | 任務 |
| B1、B2 | 第二段：微任務 A 與 A 裡新排的 B | 微任務，先於 B3 |
| B3 | 第二段的 setTimeout | 任務 |

> [!question] 被判斷成微任務的，有時候會變成巨任務嗎？
> <mark style="background: #BBFABBA6;">原生的 Promise、queueMicrotask、await 不會</mark>。分類由「回呼是被誰排進哪一條佇列」決定，不是由執行當下的狀況決定。看起來像「微任務變巨任務」的情況，其實是下面四種：

| 看起來像的情況 | 實際發生什麼 |
|---|---|
| 某個 .then 的回呼，比另一個 setTimeout 還晚才跑 | 因為那個 Promise 是在巨任務裡才被 resolve。resolve 之前根本沒有回呼可排；resolve 之後，回呼一排進去就是微任務，在那個巨任務結束時立刻跑（示範輸出的 E、F、G） |
| 用 setTimeout 自己模擬的「假 Promise」，或舊瀏覽器上的 Promise polyfill | 它的回呼是被 setTimeout 排進任務佇列，所以是巨任務（示範輸出的 D）；原生 Promise 不會這樣 |
| Node.js 的 process.nextTick | 它不是巨任務，也不在 Promise 的微任務佇列裡。Node 官方說 nextTick 佇列「在目前操作完成之後處理，不論事件迴圈目前在哪個階段」，且「not technically part of the event loop」。實測它比 Promise.then 更早（示範輸出的 A、B） |
| 微任務出現在一個任務的「中間」 | 微任務檢查點是「JS 執行堆疊清空」時，不只在整個任務結尾；MDN 的說法是：每次一個任務退出，事件迴圈會檢查是否把控制權交回別的 JavaScript，沒有的話就跑微任務 |

可以跑這支示範：[微任務不會變成巨任務-原生Promise與setTimeout假Promise對照.js](微任務不會變成巨任務-原生Promise與setTimeout假Promise對照.js)（Node v24.14.0 實測，2026-11-24）。輸出順序是：0 同步，A process.nextTick，B 原生 Promise.then，C setTimeout，D 假 Promise，E 巨任務裡 resolve，F 它的 then 回呼，G 下一個巨任務。

⚠️ 存疑：Node 官方這一頁沒有寫 nextTick 與 Promise 微任務誰先誰後，也沒有寫微任務是否在每個計時器回呼之間清空，所以「A 早於 B」只有上面的實測，沒有這一頁的原文佐證。

### 追加：為什麼 I/O 與 UI 渲染是宏任務？

- <mark style="background: #FFF3A3A6;">I/O</mark>：是<mark style="background: #ADCCFFA6;">來自作業系統／硬體的「全新外部事件」</mark>（何時完成 JS 無法預測），不是引擎內部的收尾，沒資格插隊微任務 → 乖乖去宏任務排隊。
- <mark style="background: #FFF3A3A6;">UI 渲染</mark>：是最笨重的工程（Style → Layout → Paint → Composite）。若做成微任務，改 1000 次就渲染 1000 次會當機；所以瀏覽器等微任務清空、資料算完後，才<mark style="background: #BBFABBA6;">依固定頻率（60Hz≈每 16.6ms）批量渲染一次</mark>。

> [!question] 「I/O 何時完成 JS 無法預測」是因為作業系統與硬體嗎？Promise.then／catch／finally 就能預測嗎？
> <mark style="background: #BBFABBA6;">不只是作業系統與硬體</mark>：I/O 要等的是磁碟、網路線、對方伺服器，完成通知由作業系統核心（Linux 的 epoll 等，見 [[Node-js底層架構-V8-libuv-Bindings與CSR澄清]]）送回來，JS 引擎在那之前完全不知道。<mark style="background: #FFF3A3A6;">Promise 的回呼能預測的是「順序」，不是「毫秒」，也不是 Promise 本身何時完成</mark>。下表把「預測」拆成三件事：

| 要預測的事 | I/O 完成（任務） | Promise.then／catch／finally 的回呼（微任務） |
|---|---|---|
| 事件何時發生 | 不可預測：取決於磁碟、網路、對方伺服器與作業系統排程，JS 引擎看不到 | 看 Promise 在等什麼：已經 resolved 的 Promise，回呼在目前 JS 一做完就跑，可以確定；包著 fetch 的 Promise 要等網路回應，跟那個 I/O 一樣不可預測 |
| 發生之後，回呼之間的順序 | 事件完成才排進任務佇列，一圈只取一個，順序看誰先完成 | 可預測：先進先出，所有微任務在下一個任務之前清光 |
| 精確到幾毫秒 | 不可預測 | 也不可預測：回呼要等目前的同步程式跑完，跑多久由那段程式決定（見「5 秒死迴圈」例子） |

所以「微任務可以預測」的完整說法是：<mark style="background: #ADCCFFA6;">回呼一定在目前這段 JS 做完、下一個任務開始之前執行，且順序固定</mark>。例如 `fetch(url).then(f)`：`f` 何時跑，由「網路回應何時到」（不可預測的 I/O 任務）加上「到了之後的微任務檢查點」決定。為什麼？把 `fetch(url).then(f)` 的過程一步一步攤開（對應主軸圖的紫色圓圈 1～5）：

| 步 | 誰做了什麼 | 在哪裡 | 時間可預測嗎 |
|---|---|---|---|
| 1 | `fetch(url)` 同步執行：把請求交給瀏覽器的網路元件，立刻回傳一個 pending 的 Promise，記作 p | Call Stack | 可預測，立刻 |
| 2 | `.then(f)` 同步執行：只是在 p 上登記「p 成功時要做 f」。這時 f 沒有排進任何佇列 | Call Stack | 可預測，立刻 |
| 3 | 目前這段 JS 結束，Stack 空了，微任務佇列是空的（f 不在裡面），瀏覽器去做別的事，例如渲染、處理點擊 | 無 | 可預測 |
| 4 | 請求經過網路、對方伺服器處理，回應到了，瀏覽器把「處理回應」排進任務佇列（圓圈 2） | 巨任務佇列 | 不可預測：網路、伺服器、作業系統都會影響 |
| 5 | Event Loop 等 Stack 空了，剷起這個任務執行，它把 p 變成 fulfilled（圓圈 3） | Call Stack | 輪到才跑 |
| 6 | p 變成 fulfilled 的那一瞬間，之前登記的 f 才被排進微任務佇列（圓圈 4） | 微任務佇列 | 與步驟 5 同一瞬間 |
| 7 | 這個任務結束，Stack 空了，微任務檢查點清光佇列，f 執行（圓圈 5） | Call Stack | 緊接著步驟 5、6 |

f 要到步驟 6 才進佇列，步驟 6 需要步驟 5，步驟 5 需要步驟 4。步驟 1 到 3 幾乎不花時間，步驟 4 是整條鏈上唯一不可預測的一步，所以 f 何時跑，等於「網路回應何時到」。對照 `Promise.resolve().then(f)`：p 一開始就是 fulfilled，步驟 2 登記時 f 就直接排進微任務佇列，目前 JS 一做完就跑，不必等任何外部事件。

> [!question] Promise 就是「成功之後做什麼、失敗之後做什麼」的順序嗎？
> 方向對一半。這裡有兩層意思，我前面說的「順序」是第二層：

| 層 | 說的是什麼 | 例子 |
|---|---|---|
| 接續關係（誰等誰） | `.then(f)` 登記「p 成功後做 f」，`.catch(g)` 登記「p 失敗後做 g」。p 還是 pending 時，f、g 都不在佇列，p 變 fulfilled 才放 f，變 rejected 才放 g，兩者只會走一邊 | `fetch(url).then(f).catch(g)` |
| 佇列順序（先進先出） | 已經排進微任務佇列的回呼，依排入的先後一個接一個執行，在下一個任務之前全部清光 | 兩個已 resolved 的 `.then`，先登記的先跑 |

上面七步表的步驟 4、5 說「回應到了，p 變 fulfilled」。這裡的「回應」其實有兩個時間點，`fetch` 的 p 只對應第一個：

| 情況 | 到的是什麼 | 哪個 Promise 變化 | 實測結果（伺服器故意先送標頭、3 秒後才送內容；毫秒數每次執行會不同，這是其中一次） |
|---|---|---|---|
| 標頭到達 | 狀態碼與標頭（header） | `fetch` 回傳的 p 變 fulfilled；這時 `res.status`、`res.ok` 已經能讀 | 85 毫秒 |
| 內容到齊 | 內容（body） | `res.json()` 或 `res.text()` 回傳的另一個 Promise 變 fulfilled | 3088 毫秒 |
| 404、500 | 伺服器有回話，只是說「找不到」「出錯」 | p 照樣 fulfilled，`res.ok` 為 false，要自己檢查 | status=404、ok=false，沒有 reject |
| 連不上 | 連線根本沒建立（斷線、DNS 失敗、埠沒人聽） | p rejected，錯誤是 `TypeError`，進 `catch` | `TypeError: fetch failed` |

用「標頭到達」當 p 的完成點，所以 `await fetch(...)` 那一行跑完，只代表伺服器開始回覆了，不代表內容收完。可以跑這支示範：[fetch標頭與內容-Promise何時fulfilled示範.mjs](fetch標頭與內容-Promise何時fulfilled示範.mjs)（用 `node` 執行；Node v24.14.0 實測，2026-11-28）。⚠️ 這個實測跑在 Node 的 fetch，不是瀏覽器；瀏覽器的行為我依 MDN 的一般說明寫，沒有重新抓頁面核對，標為待查證。想在瀏覽器自己看：在 `localhost` 的頁面按 F12，Console 執行 `await fetch('/不存在的路徑')`，會看到 404 但沒有 reject；Network 面板點該請求的 Timing，「Waiting for server response」結束處約等於標頭到達，「Content Download」是內容傳輸（Chrome DevTools 的一般說明，未逐項核對）。

### 追加：完整的事件循環一輪順序（含 rAF）

<mark style="background: #ADCCFFA6;">`requestAnimationFrame`（rAF）</mark>是<mark style="background: #FFF3A3A6;">專為渲染而生</mark>的非同步：不屬宏也不屬微，有自己的隊伍，嚴格綁在<mark style="background: #FFF3A3A6;">渲染流水線最前端</mark>（下次重繪前執行），最適合做動畫位移計算，保證不掉影格。一個影格（16.6ms）內的嚴格順序：

1. <mark style="background: #BBFABBA6;">宏任務</mark>：執行一個（點擊事件／定時器到期）。
2. <mark style="background: #BBFABBA6;">微任務</mark>：執行並<mark style="background: #FFF3A3A6;">徹底清空</mark>（Promise.then）。
3. <mark style="background: #BBFABBA6;">rAF</mark>：若該更新畫面，先執行 requestAnimationFrame。
4. <mark style="background: #BBFABBA6;">UI 渲染</mark>：Style → Layout → Paint → Composite，畫面更新。
5. <mark style="background: #D2B3FFA6;">Idle</mark>：有剩餘時間才跑 `requestIdleCallback`（零碎空閒做不緊急雜事）。

<mark style="background: #FFF3A3A6;">第 3、4 步不是每一輪都做</mark>。HTML 規格把這件事叫 update the rendering：每一輪先看目前有沒有「渲染機會」（rendering opportunity），有的話再依下表過濾，過濾後仍要渲染的才執行 rAF 與 Style → Layout → Paint → Composite。這就是「面試守則」那句「瀏覽器會視情況決定是否渲染」的「情況」：

| 規格列出的情況 | 白話 | 結果 |
|---|---|---|
| 目前沒有渲染機會 | 還沒到螢幕下一次更新的時間。更新率由硬體或瀏覽器實作決定，規格只舉 60Hz（約 16.67 毫秒）為例 | 這一輪略過渲染 |
| 頁面的可見狀態是 hidden | 例如這個分頁被切到背景 | 略過 |
| 文件被標為 render-blocked | 規格用語，本篇沒有再查它的完整定義 | 略過 |
| 渲染被 view transition 抑制 | 較少見的轉場情境 | 略過 |
| 瀏覽器判斷更新「沒有可見效果」，而且沒有登記任何 rAF 回呼 | 兩個條件要同時成立：沒東西改變、也沒人排 `requestAnimationFrame` | 略過 |
| 瀏覽器認為「基於其他理由」跳過比較好 | 開放條款，規格沒有列舉具體理由 | 略過 |

規格沒有寫固定的幀率或節流數字，也沒有寫「背景分頁一律不渲染」，只寫 visibility state 是 hidden 時過濾；其他背景情形歸在最後那條開放條款。Composite 由哪個執行緒做，規格也沒有定義，屬瀏覽器實作。六大步驟與重排 vs 重繪見 [[Critical-Rendering-Path-關鍵渲染路徑-重排vs重繪]]。

渲染之所以排在微任務之後，是因為微任務沒清完，資料還沒算好，畫出來只是過渡狀態。以 `box.textContent = '完成'` 為例，畫面更新的時間點是：

| 時間點 | 發生什麼 |
|---|---|
| 執行 `textContent = ...` 的當下 | DOM 樹立刻改好（同步），馬上讀得到「完成」；瀏覽器只把「樣式／排版需要重算」標記起來，還沒畫 |
| 同步程式跑完、Call Stack 清空、微任務清空 | 這段時間畫面仍是舊的 |
| 下一個渲染機會（通過上表的過濾） | rAF → Style → Layout（文字長度可能改變大小，所以通常要重排）→ Paint → Composite，使用者才看到新文字 |
| 中途讀取 `el.offsetHeight` 等幾何值 | 瀏覽器必須立刻重算 Layout（強制同步重排）；讀寫交錯就是 Layout Thrashing |

`setTimeout(fn, 16)` 與 `requestAnimationFrame(fn)` 的差別：前者 16 毫秒後進任務佇列排隊，不保證對齊渲染，可能剛好錯過這一幀；後者在下一次渲染前（上面第 3 步）執行，與渲染對齊。長時間同步運算（例如死迴圈）讓 Call Stack 一直不清空，微任務與渲染全部輪不到，畫面就凍結。

### 規格原文翻譯：HTML Living Standard 8.1.7.3「Processing model」（事件循環處理模型）

<p class="bridge">上面的「一輪順序」是面試用的簡化模型。這一節把規格的這一整段逐步翻成中文，讓簡化模型的每一句都能回到規格原文的編號查證。</p>

<mark style="background: #FFF3A3A6;">**重點先講：規格第 1 步「令 oldestTask 與 taskStartTime 為 null」發生在每一輪事件循環的開頭，不是在微任務被清空的時候。**</mark>微任務檢查點在第 2.8 步，是每一輪中間、任務跑完之後的事，兩者不在同一個位置。

#### 先用白話對照：這些規格名字是你筆記裡的哪一格

<p class="bridge">上面的翻譯有一堆變數名。先把它們對到你原本筆記裡的哪一格，再回頭看逐步翻譯就不會迷路。</p>

| 規格裡的名字 | 白話 | 對應你筆記裡的哪一格 |
|---|---|---|
| oldestTask | 這一輪從巨任務佇列「拿到手」的那個任務。叫 oldest（最舊）是因為佇列先進先出，拿的是排最前面、等最久的那個。 | 5W1H 的「取一個巨任務」、時間軸 ④、主軸圖步驟 3「剷起任務來跑」 |
| taskStartTime | 這個任務「開始跑」的時間點（一個時間數字）。 | 筆記原本沒有。它不影響誰先誰後，只是拿來量時間 |
| taskEndTime | 這個任務「全部做完」的時間點。規格把它記在 2.8 之後，所以包含任務跑完後清微任務的時間。 | 同上，筆記原本沒有 |
| 微任務檢查點（microtask checkpoint） | 每個巨任務跑完後的「清場」：把微任務佇列裡的任務一個一個取出來跑，直到佇列空了為止。Promise.then 的回呼就是在這時候跑。 | 時間軸 ② 與 ⑤ 的「清空微任務」、前面講的「徹底清空」 |
| 長任務（long task） | 從 taskStartTime 到 taskEndTime 花太久的任務。瀏覽器在第 4 步把它回報給效能工具。 | 筆記說的「長時間同步運算讓 Call Stack 不清空、畫面凍結」，就是這種任務 |

oldestTask 有兩個用途：2.3 把任務記在它裡面，2.6 就用它執行這個任務；任務結束後，第 4 步再拿它和 taskStartTime、taskEndTime 一起回報「這個任務跑了多久」。回報只是記帳，<strong>不會改變任何任務的執行順序</strong>，所以你原本筆記裡「誰先誰後」的規則完全不受影響。

規格第 1 步「Let oldestTask and taskStartTime be null」翻成白話：每一輪開始前，先拿出兩張空白便條紙，一張寫「這一輪拿到哪個任務」，一張寫「幾點開始」。Let 的意思是「拿一張新的」，所以每一輪都是新的空白，不會留著上一輪寫的字。null 的意思是「還沒有」。

為什麼一定要有這個動作：有些輪沒有任務可拿（任務佇列是空的，第 2 步整個略過），這時便條紙一直是空白，第 4 步一看到 oldestTask 是空白，就知道「這一輪沒跑任務，不用回報」。如果便條紙沒有先擦乾淨，上一輪的任務和時間還留在上面，第 4 步會以為這一輪又跑了那個任務，把同一個任務回報兩次。

<svg viewBox="0 0 820 810" role="img" aria-label="一輪事件循環中 oldestTask 與 taskStartTime 的變化流程圖" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;max-width:100%">
<defs><marker id="arrFlow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10 z" fill="currentColor"/></marker></defs>
<rect x="30" y="10" width="440" height="60" rx="30" fill="none" stroke="oklch(0.55 0.15 250)" stroke-width="2.5"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="36">每一輪開頭（規格第 1 步）：兩張空白便條紙</tspan><tspan x="250" y="54">oldestTask＝null　taskStartTime＝null</tspan></text>
<path d="M250 70 L250 108" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<polygon points="250,108 430,156 250,204 70,156" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="152">任務佇列有可執行的任務？</tspan><tspan x="250" y="170">（第 2 步）</tspan></text>
<path d="M250 204 L250 236" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<text x="262" y="226" font-size="13" fill="currentColor" opacity="0.75">有</text>
<rect x="50" y="236" width="400" height="62" rx="7" fill="none" stroke="oklch(0.55 0.15 250)" stroke-width="2.5"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="263">記下開始時間 taskStartTime（2.2）</tspan><tspan x="250" y="281">拿最前面的任務記進 oldestTask（2.3）</tspan></text>
<path d="M250 298 L250 326" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<rect x="50" y="326" width="400" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="354">執行這個任務（2.6）＝Call Stack 跑它的程式碼</tspan></text>
<path d="M250 372 L250 400" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<rect x="50" y="400" width="400" height="62" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="427">執行微任務檢查點（2.8）</tspan><tspan x="250" y="445">微任務一個一個取出來跑，直到佇列空</tspan></text>
<path d="M250 462 L250 490" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<rect x="50" y="490" width="400" height="46" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="518">記下結束時間 taskEndTime（第 3 步）</tspan></text>
<path d="M250 536 L250 566" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<path d="M430 156 L470 156" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<text x="436" y="148" font-size="13" fill="currentColor" opacity="0.75">沒有</text>
<rect x="470" y="125" width="320" height="62" rx="7" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="630" y="152">沒有任務可拿：整個第 2 步略過</tspan><tspan x="630" y="170">便條紙維持空白（null）</tspan></text>
<path d="M630 187 L630 513 L450 513" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<polygon points="250,566 430,614 250,662 70,614" fill="none" stroke="oklch(0.55 0.15 250)" stroke-width="2.5"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="610">oldestTask 不是 null？</tspan><tspan x="250" y="628">（第 4 步）</tspan></text>
<path d="M430 614 L470 614" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<text x="436" y="606" font-size="13" fill="currentColor" opacity="0.75">是</text>
<rect x="470" y="583" width="320" height="62" rx="7" fill="none" stroke="oklch(0.55 0.15 250)" stroke-width="2.5"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="630" y="610">回報長任務（4.3）</tspan><tspan x="630" y="628">用 taskStartTime、taskEndTime 算耗時</tspan></text>
<path d="M250 662 L250 700" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<text x="262" y="686" font-size="13" fill="currentColor" opacity="0.75">是 null：不回報</text>
<rect x="30" y="700" width="440" height="50" rx="25" fill="none" stroke="currentColor" stroke-width="1.4"/>
<text text-anchor="middle" font-size="14" fill="currentColor"><tspan x="250" y="721">第 5、6 步（閒置期間、worker）之後</tspan><tspan x="250" y="739">回到下一輪的第 1 步</tspan></text>
<path d="M630 645 L630 725 L470 725" fill="none" stroke="currentColor" stroke-width="1.4" marker-end="url(#arrFlow)"/>
<rect x="20" y="772" width="26" height="16" rx="4" fill="none" stroke="oklch(0.55 0.15 250)" stroke-width="2.5"/>
<text x="56" y="785" font-size="13" fill="currentColor">藍框＝會寫入或讀取 oldestTask、taskStartTime 的步驟；其餘是一般步驟</text>
</svg>

（上圖：規格主流程第 1～4 步，一輪裡 oldestTask 與 taskStartTime 的變化。左邊是有任務可拿的路，右邊是沒有任務的路。）

微任務檢查點做什麼：每個巨任務跑完（2.6）之後，主流程在 2.8 呼叫它，它做三件事。第一，第 3 步用 While 把微任務一個一個取出來跑，直到佇列真的空了，這就是「徹底清空」的出處。第二，第 4 步通知「被拒絕卻沒人接住的 promise」（瀏覽器上的 unhandledrejection 事件屬於這一類；這句是我憑記憶補的，這次沒有翻到該演算法）。第三，第 5～6 步是收尾雜務（清理 IndexedDB 交易、清除 WeakRef 暫時保留的物件），和你寫 Promise 的順序無關，初學可以略過。

所以 Promise.then 不會等到下一個巨任務才跑：只要目前這個巨任務跑完，檢查點就會立刻把它們清掉（比喻見本篇「為什麼微任務要優先？（銀行櫃檯比喻）」：櫃員辦完一位客人，先把這位客人當場補充的事項全辦完，才叫下一號）。檢查點另有一個旗標，白話是「已經有人在清場了」：微任務執行中如果又觸發檢查點，第二次會直接 return，免得兩層迴圈同時清同一條佇列。

翻譯來源是規格頁 2026-11-24 的內容（頁首標示 Last Updated 24 November 2026），非官方翻譯，英文專有名詞保留在括號裡方便對照；規格裡的方括號標記（如 [HRT]）是它引用的其他規格。這一整節只翻 8.1.7.3，不含 8.1.7.4 之後的內容；兩個「旋轉事件循環」的展開範例（用 Do something 當佔位文字）只是把上面 spin the event loop 的 1～7 套進去示範，這裡省略沒翻。


#### A. 事件循環主流程（規格 1～6 步）

規格開頭那一句：只要事件循環還存在，就**持續**重複執行下面這些步驟。每重複一次就是一輪。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 令 oldestTask 與 taskStartTime 為 null。 |
| 2 | 如果這個事件循環有一個任務佇列（task queue），裡面至少有一個<strong>可執行</strong>（runnable）的任務： |
| 2.1 | 令 taskQueue 為這樣的任務佇列之一，挑選方式由實作自行定義（implementation-defined）。<br>▸ <em>註記：請記得，微任務佇列（microtask queue）<strong>不是</strong>任務佇列，所以這一步不會選到它。不過，與「微任務任務來源」（microtask task source）相關聯的某個任務佇列，有可能在這一步被選中。這時，下一步選出來的任務，原本是微任務，但在「旋轉事件循環」（spinning the event loop）的過程中被搬了過來。</em> |
| 2.2 | 把 taskStartTime 設為「不安全共享現在時間」（unsafe shared current time）。 |
| 2.3 | 把 oldestTask 設為 taskQueue 裡第一個可執行的任務，並把它從 taskQueue 移除。 |
| 2.4 | 如果 oldestTask 的 document 不是 null，就用 taskStartTime 與 oldestTask 的 document 執行「記錄任務開始時間」（record task start time）。 |
| 2.5 | 把事件循環的「目前正在執行的任務」（currently running task）設為 oldestTask。 |
| 2.6 | 執行 oldestTask 的步驟。 |
| 2.7 | 把事件循環的目前正在執行的任務設回 null。 |
| 2.8 | <strong>執行微任務檢查點（perform a microtask checkpoint）。</strong> |
| 3 | 令 taskEndTime 為不安全共享現在時間。[HRT] |
| 4 | 如果 oldestTask 不是 null： |
| 4.1 | 令 top-level browsing contexts 為空集合。 |
| 4.2 | 對 oldestTask 的「腳本執行環境設定物件集合」（script evaluation environment settings object set）裡的每個環境設定物件 settings： |
| 4.2.1 | 令 global 為 settings 的全域物件。 |
| 4.2.2 | 如果 global 不是 Window 物件，就 continue（跳過這個 settings）。 |
| 4.2.3 | 如果 global 的瀏覽情境（browsing context）是 null，就 continue。 |
| 4.2.4 | 令 tlbc 為 global 的瀏覽情境所屬的頂層瀏覽情境（top-level browsing context）。 |
| 4.2.5 | 如果 tlbc 不是 null，就把它加進 top-level browsing contexts。 |
| 4.3 | <strong>回報長任務</strong>（Report long tasks），傳入 taskStartTime、taskEndTime、top-level browsing contexts 與 oldestTask。 |
| 4.4 | 如果 oldestTask 的 document 不是 null，就用 taskEndTime 與 oldestTask 的 document 執行「記錄任務結束時間」（record task end time）。 |
| 5 | 如果這是一個<strong>視窗事件循環</strong>（window event loop），而且這個事件循環的任務佇列裡沒有任何可執行的任務： |
| 5.1 | 把這個事件循環的「上次閒置期間開始時間」（last idle period start time）設為不安全共享現在時間。 |
| 5.2 | 令 computeDeadline 為以下步驟： |
| 5.2.1 | 令 deadline 為這個事件循環的上次閒置期間開始時間加 50（毫秒）。<br>▸ <em>註記：把上限訂在未來 50 毫秒，是為了確保在人類感知的門檻內，能回應新的使用者輸入。</em> |
| 5.2.2 | 令 hasPendingRenders 為 false。 |
| 5.2.3 | 對這個事件循環的每個「同循環視窗」（same-loop windows）windowInSameLoop： |
| 5.2.3.1 | 如果 windowInSameLoop 的「動畫影格回呼對照表」（map of animation frame callbacks）不是空的，或者使用者代理（user agent）認為 windowInSameLoop 可能有待處理的渲染更新，就把 hasPendingRenders 設為 true。 |
| 5.2.3.2 | 令 timerCallbackEstimates 為取得 windowInSameLoop 的「有效計時器對照表」（map of active timers）所有值的結果。 |
| 5.2.3.3 | 對 timerCallbackEstimates 裡的每個 timeoutDeadline，如果它小於 deadline，就把 deadline 設為 timeoutDeadline。 |
| 5.2.4 | 如果 hasPendingRenders 為 true： |
| 5.2.4.1 | 令 nextRenderDeadline 為這個事件循環的「上次渲染機會時間」（last render opportunity time）加上（1000 除以目前的更新率）。<br>▸ <em>註記：更新率可以由硬體或實作決定。以 60Hz 為例，nextRenderDeadline 約是上次渲染機會時間之後 16.67 毫秒。</em> |
| 5.2.4.2 | 如果 nextRenderDeadline 小於 deadline，就回傳 nextRenderDeadline。 |
| 5.2.5 | 回傳 deadline。 |
| 5.3 | 對這個事件循環的每個同循環視窗 win，執行 win 的「開始閒置期間」（start an idle period）演算法，其中指定的那一步是：回傳呼叫 computeDeadline 的結果，並依 win 的相關設定物件的跨來源隔離能力（cross-origin isolated capability）做粗化（coarsened）。[REQUESTIDLECALLBACK] |
| 6 | 如果這是一個 <strong>worker 事件循環</strong>： |
| 6.1 | 如果這個事件循環所屬 agent 的唯一 realm 的全域物件是受支援的 DedicatedWorkerGlobalScope，而且使用者代理認為此時更新它的渲染有好處：<br>▸ <em>註記：與視窗事件循環更新渲染的註記類似，使用者代理可以自行決定專用 worker 的渲染頻率。</em> |
| 6.1.1 | 令 now 為該 DedicatedWorkerGlobalScope 的目前高解析度時間。[HRT] |
| 6.1.2 | 對該 DedicatedWorkerGlobalScope 執行動畫影格回呼，並把 now 當作時間戳傳入。 |
| 6.1.3 | 更新該專用 worker 的渲染，以反映目前狀態。 |
| 6.2 | 如果事件循環的任務佇列裡沒有任何任務，而且 WorkerGlobalScope 物件的 closing 旗標為 true，就銷毀這個事件循環並中止這些步驟，回到下方 Web workers 章節所述的「run a worker」步驟繼續。 |

「2.1 的註記」就是 Remember that… 那段：它掛在 **2.1**，所以註記裡的「this step」是 2.1（挑任務佇列），「the next step」字面上是 2.2，但真正「選出任務」的是 2.3，規格是用寬鬆的說法。


#### B. 視窗事件循環「另外平行執行」的渲染步驟

規格這句話：視窗事件循環（window event loop）eventLoop，在它存在期間，還必須**同時在 parallel 裡**執行下面的步驟。這一組步驟**不在**上面主流程的 1～6 步裡，它只負責等渲染機會、再往事件循環排一個「更新渲染」的任務。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 等到至少一個 navigable（它的作用中 document 所屬 agent 的事件循環是 eventLoop）<strong>可能有渲染機會</strong>（rendering opportunity）。 |
| 2 | 把 eventLoop 的「上次渲染機會時間」設為不安全共享現在時間。 |
| 3 | 對每個有渲染機會的 navigable，在<strong>渲染任務來源</strong>（rendering task source）上，以該 navigable 的作用中視窗排入一個全域任務（queue a global task），內容是「<strong>更新渲染</strong>」（update the rendering）：<br>▸ <em>註記：這可能造成重複呼叫「更新渲染」，但這些呼叫不會有任何可觀察的效果，因為依下面「不必要的渲染」那一步，會判定不需要渲染。實作可以再做優化，例如這個任務已經在佇列中就不再排入。但要注意，任務被處理之前，它所關聯的 document 可能已經變成非作用中。</em> |
| 3.1 | 令 frameTimestamp 為 eventLoop 的上次渲染機會時間。 |
| 3.2 | 令 docs 為所有「完全作用中」（fully active）、且相關 agent 的事件循環是 eventLoop 的 Document 物件。排序方式任意，但必須滿足下列條件；下面遍歷 docs 的每一步，都要依列表順序處理每個 Document：<br>・容器文件（container document）是 A 的 Document B，必須排在 A 之後。<br>・如果 A 與 B 的容器文件是同一個非 null 的 C，那麼 A、B 的順序必須與它們各自的 navigable container 在 C 的節點樹中的「含 shadow 樹序」（shadow-including tree order）一致。 |
| 3.3 | <strong>過濾不可渲染的文件</strong>（Filter non-renderable documents）：符合下列任一條件的 Document doc，從 docs 移除：<br>・doc 是 render-blocked；<br>・doc 的可見狀態（visibility state）是 "hidden"；<br>・doc 的渲染因 view transitions 被抑制；或<br>・doc 的 node navigable 目前沒有渲染機會。<br>▸ <em>註記：這裡要再檢查一次渲染機會（前面 in parallel 的步驟已檢查過），因為共用同一個事件循環的文件，不一定在同一時間都有渲染機會。</em> |
| 3.4 | <strong>不必要的渲染</strong>（Unnecessary rendering）：同時符合下列兩個條件的 Document doc，從 docs 移除：<br>・使用者代理認為更新 doc 的 node navigable 的渲染，不會有可見的效果；而且<br>・doc 的動畫影格回呼對照表是空的。 |
| 3.5 | 把所有使用者代理認為「基於其他理由」最好略過渲染更新的 Document，從 docs 移除。<br>▸ <em>註記：「過濾不可渲染的文件」那一步，是避免使用者代理在無法呈現新內容時更新渲染。「不必要的渲染」那一步，是避免在沒有新內容可畫時更新渲染。這一步讓使用者代理能出於其他理由，不去執行下面的步驟，例如確保某些任務緊接著執行、中間只穿插微任務檢查點（不穿插動畫影格回呼之類）。具體來說，使用者代理可能想把計時器回呼合併在一起，中間不做渲染更新。</em> |
| 3.6 | 對 docs 裡的每個 doc，<strong>揭露</strong>（reveal）doc。 |
| 3.7 | 對每個 doc，如果它的 node navigable 是頂層 traversable，就清空 doc 的自動聚焦候選（flush autofocus candidates）。 |
| 3.8 | 對每個 doc，執行 doc 的 <strong>resize 步驟</strong>。[CSSOMVIEW] |
| 3.9 | 對每個 doc，執行 doc 的 <strong>scroll 步驟</strong>。[CSSOMVIEW] |
| 3.10 | 對每個 doc，<strong>評估媒體查詢並回報變化</strong>（evaluate media queries and report changes）。[CSSOMVIEW] |
| 3.11 | 對每個 doc，<strong>更新動畫並送出事件</strong>（update animations and send events），時間戳傳入「以 frameTimestamp 與 doc 的相關全域物件算出的相對高解析度時間」。[WEBANIMATIONS] |
| 3.12 | 對每個 doc，執行全螢幕步驟（fullscreen steps）。[FULLSCREEN] |
| 3.13 | 對每個 doc，如果使用者代理偵測到某個 CanvasRenderingContext2D 或 OffscreenCanvasRenderingContext2D（context）關聯的後端儲存（backing storage）已遺失，就必須對每個這樣的 context 執行「context lost 步驟」： |
| 3.13.1 | 令 canvas 為 context 的 canvas 屬性值（如果 context 是 CanvasRenderingContext2D），否則為 context 對應的 OffscreenCanvas 物件。 |
| 3.13.2 | 把 context 的 context lost 設為 true。 |
| 3.13.3 | 把 context 重設為預設狀態。 |
| 3.13.4 | 令 shouldRestore 為「在 canvas 上觸發名為 contextlost 的事件（cancelable 屬性初始化為 true）」的結果。 |
| 3.13.5 | 如果 shouldRestore 為 false，就中止這些步驟。 |
| 3.13.6 | 嘗試用 context 的屬性建立後端儲存並與 context 關聯，來還原 context；如果失敗，就中止這些步驟。 |
| 3.13.7 | 把 context 的 context lost 設為 false。 |
| 3.13.8 | 在 canvas 上觸發名為 contextrestored 的事件。 |
| 3.14 | 對每個 doc，<strong>執行動畫影格回呼</strong>（run the animation frame callbacks，也就是 requestAnimationFrame 登記的回呼），時間戳傳入「以 frameTimestamp 與 doc 的相關全域物件算出的相對高解析度時間」。 |
| 3.15 | 令 unsafeStyleAndLayoutStartTime 為不安全共享現在時間。 |
| 3.16 | 對每個 doc： |
| 3.16.1 | 令 resizeObserverDepth 為 0。 |
| 3.16.2 | 當條件為 true 時一直重複（While true）： |
| 3.16.2.1 | <strong>重新計算 doc 的樣式並更新版面配置</strong>（Recalculate styles and update layout）。 |
| 3.16.2.2 | 令 hadInitialVisibleContentVisibilityDetermination 為 false。 |
| 3.16.2.3 | 對每個 'content-visibility' 使用值為 'auto' 的元素 element： |
| 3.16.2.3.1 | 如果 element 與視窗的接近程度（proximity to the viewport）尚未判定，而且它對使用者還不是「相關的」（relevant to the user），就令 checkForInitialDetermination 為 true；否則為 false。 |
| 3.16.2.3.2 | 判定 element 與視窗的接近程度。 |
| 3.16.2.3.3 | 如果 checkForInitialDetermination 為 true，而且 element 現在對使用者相關，就把 hadInitialVisibleContentVisibilityDetermination 設為 true。 |
| 3.16.2.4 | 如果 hadInitialVisibleContentVisibilityDetermination 為 true，就 continue。<br>▸ <em>註記：這一步的用意，是讓「初次的視窗接近程度判定」（它會立刻生效）反映在這個迴圈前面步驟做的樣式與版面計算裡。初次以外的判定，要到下一個渲染機會才生效。[CSSCONTAIN]</em> |
| 3.16.2.5 | 在深度 resizeObserverDepth，收集 doc 的有效 resize 觀察（Gather active resize observations）。 |
| 3.16.2.6 | 如果 doc 有有效的 resize 觀察： |
| 3.16.2.6.1 | 把 resizeObserverDepth 設為「廣播有效 resize 觀察」（broadcasting active resize observations）的結果。 |
| 3.16.2.6.2 | continue。 |
| 3.16.2.7 | 否則，break（跳出迴圈）。 |
| 3.16.3 | 如果 doc 有被略過的 resize 觀察，就送出 resize loop 錯誤（deliver resize loop error）。 |
| 3.17 | 對每個 doc，如果 doc 的聚焦區域（focused area）已不是可聚焦區域，就對 doc 的 viewport 執行聚焦步驟（focusing steps），並把 doc 的相關全域物件的 navigation API 的 focus changed during ongoing navigation 設為 false。<br>▸ <em>註記：例如元素被加上 hidden 屬性而不再被渲染，或 input 元素被 disabled 時，都可能發生這種情況。這通常會觸發 blur 事件，也可能觸發 change 事件。除了這個非同步的修正，如果文件的聚焦區域被移除，還有一個同步的修正，那個修正不會觸發 blur 或 change 事件。</em> |
| 3.18 | 對每個 doc，執行待處理的轉場操作（perform pending transition operations）。[CSSVIEWTRANSITIONS] |
| 3.19 | 對每個 doc，執行「更新交叉觀察」的步驟（update intersection observations），時間戳傳入「以 now 與 doc 的相關全域物件算出的相對高解析度時間」。[INTERSECTIONOBSERVER]<br>▸ <em>註記：⚠️ 待確認：這一步寫的是 now，但 3.1～3.18 並沒有宣告 now（3.1 宣告的是 frameTimestamp，6.1.1 的 now 只屬於 worker 的步驟），看起來像規格文字的筆誤。這裡照規格頁 2026-11-24 的原文翻譯，不自行更正。</em> |
| 3.20 | 對每個 doc，記錄渲染時間（record rendering time），傳入 unsafeStyleAndLayoutStartTime。 |
| 3.21 | 對每個 doc，標記繪製時間（mark paint timing）。 |
| 3.22 | 對每個 doc，<strong>更新 doc 及其 node navigable 的渲染或使用者介面，以反映目前狀態</strong>。 |
| 3.23 | 對每個 doc，處理 top layer 的移除（process top layer removals）。 |

#### C. 渲染機會（rendering opportunity）的定義與註記

當使用者代理目前能夠把 navigable 的內容呈現給使用者時，這個 navigable 就有渲染機會。判斷時要考慮硬體更新率的限制，以及使用者代理為了效能而做的節流，但在視窗之外的內容也視為可呈現。


▸ 註記：navigable 的渲染機會，由硬體限制（例如螢幕更新率）與其他因素（例如頁面效能、作用中 document 的可見狀態是否為 "visible"）決定。渲染機會通常以固定間隔出現。


▸ 註記：規格不強制任何特定的渲染機會選擇模型。例如，瀏覽器若要達到 60Hz，渲染機會最多每 60 分之 1 秒（約 16.7 毫秒）出現一次；如果瀏覽器發現某個 navigable 撐不住這個速率，可能降到較能持續的每秒 30 次渲染機會，而不是偶爾掉影格；同樣地，如果 navigable 不可見，使用者代理可能把那個頁面降到慢得多的每秒 4 次，甚至更少。


#### D. 執行微任務檢查點（perform a microtask checkpoint）

規格的描述：當使用者代理要執行微任務檢查點時，依下列步驟。第 3 步用的是 While，所以是**一個一個取出、一直做到佇列真的空了才停**，這就是筆記說的「徹底清空」在規格裡的出處。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 如果事件循環的「正在執行微任務檢查點」（performing a microtask checkpoint）旗標為 true，就回傳。 |
| 2 | 把事件循環的 performing a microtask checkpoint 設為 true。 |
| 3 | <strong>當事件循環的微任務佇列不是空的（While）</strong>： |
| 3.1 | 令 oldestMicrotask 為從事件循環的微任務佇列「取出」（dequeue）的結果。 |
| 3.2 | 把事件循環的目前正在執行的任務設為 oldestMicrotask。 |
| 3.3 | 執行 oldestMicrotask。<br>▸ <em>註記：這可能會呼叫腳本回呼，而腳本回呼最終會呼叫「執行腳本後的清理」（clean up after running script）步驟，那個步驟又會再呼叫這個「執行微任務檢查點」演算法，所以才需要 performing a microtask checkpoint 這個旗標，來避免重入（reentrancy）。</em> |
| 3.4 | 把事件循環的目前正在執行的任務設回 null。 |
| 4 | 對每個「負責的事件循環是這個事件循環」的環境設定物件 settingsObject，通知被拒絕的 promise（notify about rejected promises），傳入 settingsObject 的全域物件。 |
| 5 | 清理 Indexed Database 的交易（Cleanup Indexed Database transactions）。 |
| 6 | 執行 ClearKeptObjects()。<br>▸ <em>註記：當 WeakRef.prototype.deref() 回傳一個物件時，那個物件會一直保持存活，直到下一次呼叫 ClearKeptObjects()，之後它才再次受垃圾回收管轄。</em> |
| 7 | 把事件循環的 performing a microtask checkpoint 設為 false。 |
| 8 | 記錄微任務檢查點的計時資訊（Record timing info for microtask checkpoint）。 |

#### E. 等待穩定狀態（await a stable state）

當一個 in parallel 執行的演算法要「等待穩定狀態」時，使用者代理必須排入一個微任務來執行下面的步驟，然後停止執行（演算法會在那個微任務執行時，依下面的步驟恢復）。規格註記：同步區段裡的步驟會標上 ⌛ 符號。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 執行這個演算法的「同步區段」（synchronous section）。 |
| 2 | 如該演算法的步驟所述，在適當時機以 in parallel 的方式繼續執行這個演算法。 |

#### F. 旋轉事件循環（spin the event loop）

演算法步驟裡寫「旋轉事件循環直到條件 goal 成立」，等同於換成下面這些步驟。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 令 task 為事件循環目前正在執行的任務（task 可能是微任務）。 |
| 2 | 令 task source 為 task 的來源。 |
| 3 | 令 old stack 為 JavaScript 執行環境堆疊（JavaScript execution context stack）的一份複本。 |
| 4 | 清空 JavaScript 執行環境堆疊。 |
| 5 | 執行微任務檢查點。如果 task 是微任務，這一步不會做任何事，因為 performing a microtask checkpoint 此時為 true。 |
| 6 | In parallel： |
| 6.1 | 等到條件 goal 成立。 |
| 6.2 | 在 task source 上排入一個任務，內容是： |
| 6.2.1 | 把 JavaScript 執行環境堆疊換回 old stack。 |
| 6.2.2 | 執行原本演算法中，這個「旋轉事件循環」之後的所有步驟。這會讓 task 恢復執行。 |
| 7 | 停止 task，讓呼叫它的那個演算法得以繼續。這會讓事件循環的主要步驟，或「執行微任務檢查點」演算法繼續往下走。 |

▸ 註記：和這份規格及其他規格裡「行為像程式語言函式呼叫」的演算法不同，spin the event loop 比較像**巨集**（macro）：它在使用處展開成一串步驟與操作，省下打字與縮排。


#### G. 暫停（pause）

基於歷史原因，這份規格裡有些演算法要求使用者代理在執行任務的途中暫停，直到條件 goal 成立。意思是執行下面的步驟。


| 編號 | 規格步驟（中文翻譯） |
|---|---|
| 1 | 令 global 為目前的全域物件。 |
| 2 | 令 timeBeforePause 為 global 的目前高解析度時間。 |
| 3 | 如有必要，更新任何 Document 或 navigable 的渲染或使用者介面，以反映目前狀態。 |
| 4 | 等到條件 goal 成立。<br>▸ <em>註記：使用者代理有一個暫停中的任務時，對應的事件循環不得再執行其他任務，目前正在執行的任務裡的任何腳本都必須阻塞。不過，使用者代理應該仍然回應使用者輸入，只是能力會降低，因為事件循環這時什麼事也不做。</em> |
| 5 | 記錄暫停時長（Record pause duration），時長是從 timeBeforePause 到 global 的目前高解析度時間。 |

▸ 警告：暫停對使用者體驗非常不利，尤其是單一事件循環被多個文件共用時。規格鼓勵使用者代理試驗暫停以外的替代方案，例如旋轉事件循環，甚至在能維持與既有內容相容的前提下，乾脆不做任何形式的暫停執行。如果找到相容性夠好、影響較小的替代方案，規格樂意改動。在那之前，實作者要知道，使用者代理試驗的各種替代方案，可能改變事件循環行為的細節，包括任務與微任務的時間點。實作者應該繼續試驗，即使這樣做會違反暫停操作所隱含的精確語意。


#### H. 規格怎麼寫 vs 筆記上面的簡化說法

上面「一輪順序」的簡化模型沒有錯，但有幾處和規格的字面寫法不同，讀規格時要知道差在哪：


| 項目 | 規格怎麼寫（對照筆記的簡化說法） |
|---|---|
| 一輪的範圍 | 筆記的簡化模型：一輪＝任務 → 微任務 → rAF → 渲染。規格：主流程 1～6 沒有渲染；渲染是 B 組在 in parallel 等到渲染機會後，往渲染任務來源「排一個任務」去做（B 的第 3 步），那個任務跑的時候才執行 rAF 與樣式、版面。 |
| 徹底清空 | 規格的微任務檢查點第 3 步是 While 佇列不是空的，逐一取出執行；執行中新排入的微任務也會被同一個迴圈處理。出處是 D 的第 3 步。 |
| 微任務在哪裡清 | 主流程 2.8（每個任務之後）；另外腳本回呼結束後的「clean up after running script」也會呼叫檢查點（D 的 3.3 註記），旗標避免重入。 |
| rAF 與樣式、版面的順序 | 3.14 執行 rAF 回呼，3.16 才重新計算樣式與版面；rAF 之前還有 resize、scroll、媒體查詢、動畫（3.8～3.11），之後還有 ResizeObserver 迴圈與 IntersectionObserver（3.16.2、3.19）。 |
| Paint、Composite | 規格這段沒有寫這兩個詞。最接近的是 3.21 標記繪製時間與 3.22「更新渲染或使用者介面」；Composite 由哪個執行緒做，規格沒有定義。 |
| requestIdleCallback | 主流程第 5 步：視窗事件循環在沒有任何可執行任務時，才進入閒置期間，deadline 最多是 50 毫秒，遇到待處理的渲染或計時器會更早。 |
| 長任務（long task） | 主流程第 4 步：任務跑完後，如果 oldestTask 有值（這一輪真的拿過任務），就回報這個任務花了多久；便條紙是空白（null）的那一輪沒有任務，不回報。上面的白話對照表與流程圖有詳細說明。 |

### 追加（2026-07-29）：Stack Frame 跟 Event Loop 到底有什麼關係？

<mark style="background: #FFF3A3A6;">Event Loop並不直接操作stack frame，但它的核心運作規則，本質上就是在監控「Call Stack上還剩下幾個stack frame」。</mark>上面講的「Call Stack完全清空」，精確地講就是：<mark style="background: #ADCCFFA6;">目前stack frame數量歸零</mark>——跟[[12-return-清理記憶體-stack-frame與閉包例外]]裡講的那個「return才會pop掉frame」是同一件事，只是這裡把角度拉到「整個Call Stack何時變空」來看。

![Stack Frame：一個罐頭＝一次函式呼叫](../../../obsidian-attachment/StackFrame_一個罐頭是一次函式呼叫_2026-10-04.png)

（兩張圖是不同層級：上一節的圖是「整個 Call Stack（容器）」，這張是「容器裡的一格 Stack Frame」。）

具體連起來是這樣：

1. <mark style="background: #BBFABBA6;">Event Loop不斷監控Call Stack</mark>：只要Call Stack上還有任何一個stack frame（包括同步碼執行到一半、或是已經在跑的回呼函式未完成），Event Loop就不會動作，一直等到最後一個frame被pop掉、Stack真正變成空陣列。
2. <mark style="background: #BBFABBA6;">只有Stack真的空了，Event Loop才去抬下一個任務</mark>：從微任務佇列或巨任務佇列拉一個回呼函式出來。
3. <mark style="background: #BBFABBA6;">拉出來的那個回呼函式並不是特殊呼叫</mark>：它跟你自己寫的任何函式一樣，被呼叫的那一刻依照[[08-函式呼叫核心機制-Execution-Context-與-Parameter-Binding]]講的Creation Phase機制，建立自己的Execution Context與stack frame，被push進Call Stack。
4. <mark style="background: #BBFABBA6;">這個新frame執行完、pop掉之後</mark>，Call Stack又回復空，Event Loop再次檢查佇列、決定下一輪要拉誰進來。

一句話：<mark style="background: #FF5582A6;">Stack Frame是單次呼叫的「記帳單位」，Event Loop是「排班經理」，兩者不是同一層概念，但Event Loop的排班條件（Stack清空）完全是用stack frame數量來判斷的</mark>——這也是為什麼一個同步的死迴圈（一直不 return，永遠有frame卡在Stack上）會讓整個Event Loop永遠輪不到下一輪、畫面徹底凍住的原因。

### 工作佇列 vs 呼叫堆疊（Gemini 手繪示意圖重點）

Abby 請 Gemini「畫給我看」，其產生的示意圖標題為 **「工作佇列與呼叫堆疊：他們是不同的系統！」**，核心對照（圖已轉成文字，未另存圖檔）：

- <mark style="background: #ADCCFFA6;">Call Stack（呼叫堆疊）</mark>：主執行緒 Main Thread，立即執行 JS；LIFO；圖中疊著 `main()` → `calcTotal()` → `draw()（執行中）`，靠 PUSH/POP 進出。
- <mark style="background: #ADCCFFA6;">Web APIs / Node.js（外部環境）</mark>：處理耗時任務 `setTimeout API`、`fetch API`；完成後標記 Completed Task。
- <mark style="background: #ADCCFFA6;">Job Queue / Task Queue（工作佇列）</mark>：存放已完成任務的回呼 `callback1()`、`callback2()`…，<mark style="background: #FF5582A6;">不立即執行、等待排隊</mark>。
- <mark style="background: #ADCCFFA6;">Event Loop</mark>：監控 Stack 與 Queue，<mark style="background: #FFF3A3A6;">當 Stack 空了才從 Queue 取出 callback 放入 Stack</mark>。
- <mark style="background: #FFF3A3A6;">核心差異</mark>：Call Stack 是<mark style="background: #BBFABBA6;">「現在」要執行的工作</mark>（Work in Progress）；Job Queue 是<mark style="background: #BBFABBA6;">「未來」要排隊執行的工作</mark>（Waiting List）——兩者是不同的系統。

> 延伸：本主題與「閉包」「執行緒 vs 非同步 vs 延遲」緊密相關，可一起複習。

### 追加 2026-08-06：Callback（回呼函式）的精確定義與範例

> 本次追加為獨立小節（(a)–(c) 局部標號，未併入本篇原有連續編號）。起點：在複習 Call Stack／Event Loop 時追問「Callback 的定義是什麼」。

(a) <mark style="background: #ADCCFFA6;">定義</mark>：Callback（回呼函式）是把一個函式當作參數，傳遞給另一個函式，並在該外部函式內部被呼叫執行。核心價值是<mark style="background: #FFF3A3A6;">控制執行的時機</mark>——不是立刻執行這段程式碼，而是告訴系統「當特定動作發生或任務完成時，回頭呼叫並執行這段程式碼」。

(b) 依執行時機分兩種：

- **同步 Callback**：主程式碼執行當下立刻被執行，如 `numbers.map(num => num * 2)`，傳入的箭頭函式就是 Callback，`map` 會立刻依序執行它。
- **非同步 Callback**：不會立刻執行，交由 Web APIs 背景處理，等特定條件達成（計時結束、使用者點擊、伺服器回傳資料）後才透過 Event Loop 送回 Call Stack 執行，如 `btn.addEventListener('click', function onClick(){...})`。

「callback 也是一種同步」只對了一半：<mark style="background: #BBFABBA6;">callback 說的是函式的「角色」（被傳進去、等著被呼叫），不是執行的「時機」</mark>，所以同步與非同步兩種都有。要分清楚的是同一行程式裡的兩個動作：

| 動作 | 同步還是非同步 | 例子：`setTimeout(cb, 1000)` | 例子：`numbers.map(cb)` |
|---|---|---|---|
| 把 cb 傳進去、登記 | 一律同步，在目前這段 JS 立刻做完 | 立刻把 cb 交給計時器 | 立刻把 cb 交給 map |
| cb 本身被呼叫執行 | 看接收它的函式怎麼設計 | 非同步：1 秒後由任務佇列送回 Call Stack | 同步：map 在迴圈裡立刻逐個呼叫 |

`fetch(url).then(f)` 也是這樣：`.then(f)` 這個「登記」動作是同步的，f 的「執行」是非同步的（見上面的七步表）。

(c) 自訂 Callback 結構範例：

```javascript
// 1. 建立一個接收 Callback 的外部函式
function processUserInput(name, callbackFn) {
  console.log("系統正在讀取資料...");
  // 3. 在外部函式內部，執行剛才傳進來的 callbackFn
  callbackFn(name);
}

// 2. 準備要被當作 Callback 傳遞的獨立函式
function greet(userName) {
  console.log("歡迎回來，" + userName);
}

// 4. 呼叫函式並傳入 Callback
processUserInput("Abby", greet);
```

<mark style="background: #FF5582A6;">重點陷阱</mark>：傳遞 `greet` 時後方**不能加 `()`**，因為要「傳遞函式本身」，而不是「傳遞函式執行後的結果」——加了 `()` 會變成立刻呼叫 `greet()` 並把它的回傳值（`undefined`）當參數傳進去，而不是把函式本體交給 `processUserInput` 之後再呼叫。

## 各對話來源

### JavaScript 事件循環核心觀念複習（2026-06-30）— https://gemini.google.com/app/82167bcb1c15c00c

使用者：前端工程師的觀念複習先給我一個

Gemini：（節錄）JavaScript 是單執行緒語言，一次只能執行一個任務。瀏覽器透過 Event Loop 達成非同步非阻塞。核心組成：Call Stack（LIFO）、Web APIs、Callback Queue、Event Loop（監控 Call Stack，清空時把佇列第一個任務推入執行）。非同步回呼分微任務（Promise.then、async/await、MutationObserver，優先權極高）與巨任務（setTimeout、setInterval、I/O、Rendering）。每當 Call Stack 清空，會一次清空所有微任務，才執行下一個巨任務。隨堂考輸出順序為 1 → 4 → 3 → 2。

### 追加回合（2026-07-02）— 同一對話深入問答 https://gemini.google.com/app/82167bcb1c15c00c

使用者：我其實不太懂 call stack，並且請你再次用表格寫出單一執行緒、同步、非同步的差異 ／ 「一次只能執行一個任務」這句話有問題吧？非同步才是一次可以執行多個吧 ／ 宏任務、微任務也是交給外部 API 處理嗎 ／ 為什麼要先執行微任務 ／ 是依照耗費時間來分宏/微任務嗎 ／ IO 跟 UI render 為什麼是宏任務 ／ 非同步事件會有跟渲染有關的任務嗎

Gemini：（節錄）用「洋芋片罐子 LIFO」＋ eatBreakfast/makeCoffee 追蹤 Call Stack。單執行緒＝資源限制（一個廚師），同步/非同步＝做事模式。澄清 JS 引擎本人永遠單執行緒，是瀏覽器 Web APIs（多執行緒）在旁邊等待計時。宏/微任務的排隊由 Event Loop 管、Web API 只負責計時；Promise 不經過 Web API 直接進微任務。微任務優先是為了批量渲染、避免資料不同步（銀行櫃檯比喻）。分類看「血統來源」不看時間（5 秒死迴圈的微任務仍優先於 0 秒 setTimeout）。I/O 是外部事件、UI 渲染太重，故為宏任務。requestAnimationFrame 綁在渲染前端；一輪順序：宏任務→清空微任務→rAF→渲染→requestIdleCallback。

### 工作佇列 vs Call Stack 示意圖（2026-07-02）— https://gemini.google.com/app/b3a4ebdfa5b4754d

使用者：工作佇列跟 Call Stack 是不同的？畫給我看。

Gemini：（以示意圖回答，內容已轉錄於上方「工作佇列 vs 呼叫堆疊」段落）強調兩者是不同系統：Call Stack 是「現在」執行中的工作、Job Queue 是「未來」排隊的回呼，Event Loop 在 Stack 清空時才把 Queue 的 callback 送進 Stack。

### JavaScript 事件循環核心觀念複習（2026-07-02）— https://gemini.google.com/app/296e1a879bb61062 、 https://gemini.google.com/app/d54c36b18b457e25

（與 82167bcb1c15c00c 為同一套「Event Loop → 閉包 → C++ 閉包 → 皮夾傳址 → 函式物件 vs 方法」複習流程的重複對話，內容已整併於本篇與「閉包 Closure」筆記，此處僅保留來源連結。）

### JavaScript 事件循環機制解析（2026-08-05）— https://gemini.google.com/app/7461a8e128a56871

使用者：Callback的執行緒event loop, Call stack相關概念解說 ／ Callback的定義是什麼

Gemini：JS 是單執行緒語言，結合 Call Stack、Web APIs、Callback Queue、Event Loop 達成非同步處理；以 `setTimeout` 範例逐步解析 Call Stack 進出、Web APIs 背景計時、Callback Queue 排隊、Event Loop 搬移任務六步驟；MicroTask（Promise.then 等）優先於 MacroTask（setTimeout 等）。Callback 定義為「把函式當參數傳給另一函式，在其內部被呼叫執行，用來控制執行時機」，分同步（如 `map`）與非同步（如 `addEventListener`）兩種，並給出 `processUserInput`/`greet` 自訂範例，強調傳遞函式時不可加 `()`。整合進上方「追加 2026-08-06」小節。

### Web API 如何幫助 JS 達成非同步（2026-11-24）— https://gemini.google.com/app/c363cd50e4c69ad9

使用者：Web API是如何幫助JS達到非同步

Gemini：JS 引擎是單執行緒，非同步靠執行環境（瀏覽器或 Node.js）提供的 Web APIs 與 Event Loop。四個角色：Call Stack（JS 引擎執行處）、Web APIs（瀏覽器用 C++ 實作的多執行緒模組，如 setTimeout、fetch、addEventListener）、Task Queue（存放已完成的 callback，Promise.then 屬 Microtask Queue）、Event Loop（Call Stack 清空後才把 Queue 任務推入）。

以 `setTimeout(cb, 2000)` 為例的六步：(a) 同步 console.log 先執行。(b) 遇到 setTimeout 就把計時與 callback 交給瀏覽器 Timer 模組，並從 Call Stack 移除。(c) 瀏覽器背景倒數，JS 繼續執行後面的同步程式。(d) 時間到後 callback 進 Task Queue 排隊，不會直接插進 Call Stack。(e) Event Loop 發現 Call Stack 空了就取出隊首 callback。(f) Call Stack 執行 callback。

總結：Web API 是「外包廠商」，耗時的 I/O、網路、計時外包給瀏覽器背景執行緒，完成後經 Queue 與 Event Loop 交還 JS 引擎。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|------|------|-----------|
| 每個 worker 建立自己的 agent；每個 agent 各有自己的 Stack、Heap、Queue（HTML 稱 event loop）；同一 agent 可含主文件與同源 iframe | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Execution_model | MDN，2026-10-13 查證 |
| 建立 agent 時「Set agent's event loop to a new event loop」；worker event loop 的定義；一個 event loop 有一個以上 task queue；每個 task 後做微任務檢查點；畫面渲染只由 window event loop 執行；rAF callbacks 在樣式與排版之前 | https://html.spec.whatwg.org/multipage/webappapis.html#event-loops | HTML Living Standard（Event loops 一節），2026-10-13 查證 |
| postMessage 的訊息以「posted message task source」上的 task 送達；MessagePort 的 port message queue 是 event loop 的 task source | https://html.spec.whatwg.org/multipage/web-messaging.html | HTML Living Standard，2026-10-13 查證 |
| Worker 在另一條執行緒、不能操作 DOM、資料以 postMessage 複製；Worker 可用 fetch／XMLHttpRequest／setTimeout／WebSockets／IndexedDB；Dedicated／Shared／Service Worker；Shared Worker 須同源、以 port 通訊、無人參照時關閉 | https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers | MDN，2026-10-13 查證 |
| Service Worker 跑在 worker context、沒有 DOM、在不同執行緒、像代理伺服器攔截請求 | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API | MDN，2026-10-13 查證 |
| Node.js worker_threads 是「獨立的 JavaScript 執行緒」；適合 CPU 密集、對 I/O 密集幫助不大；未逐字寫各有 Event Loop | https://nodejs.org/api/worker_threads.html | Node.js 官方文件，2026-10-13 查證 |
| 微任務的定義、微任務佇列何時清空、tasks 與 microtasks 分開兩條佇列且微任務先跑、setTimeout 回呼進 task queue、Promise 與 MutationObserver 走微任務佇列、微任務不斷再排微任務的風險 | https://developer.mozilla.org/en-US/docs/Web/API/HTML_DOM_API/Microtask_guide | MDN，頁面最後修改 2025-10-05、查證日 2026-11-08 |
| HTML 事件迴圈把 jobs 分成 tasks 與 microtasks，微任務佇列先清空才取任務佇列；對已完成的 Promise 附加回呼會「立刻被排成 job」 | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Event_loop | MDN，頁面最後修改 2026-11-02、查證日 2026-11-08；該頁未逐字寫「Promise 回呼是微任務」，此點以 Microtask guide 為準 |
| update the rendering 的跳過條件（無渲染機會、visibility hidden、render-blocked、view transition 抑制、無可見效果且無 rAF 回呼、其他理由）；更新率由實作決定、規格舉 60Hz 為例 | https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model | HTML Living Standard，頁面標示 Last Updated 2026-11-23、查證日 2026-11-24；條件清單為逐字讀到的原文，「rendering opportunity」定義已在 8.1.7.3 逐字讀到（見上方翻譯小節），render-blocked 的定義本篇未查 |
| 事件循環處理模型 8.1.7.3 整段（主流程 1～6、渲染平行步驟 1～3.23、渲染機會定義、微任務檢查點、await a stable state、spin the event loop、pause）的中文翻譯 | https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model | HTML Living Standard，頁首 Last Updated 24 November 2026；用內建瀏覽器開啟頁面、從 DOM 取出該節文字後翻譯，查證日 2026-11-24；非官方翻譯，未翻兩個 Do something 展開範例；授權聲明該頁文字未抓到，未核對 |
| process.nextTick 在目前操作完成之後處理、不屬於事件迴圈的一部分、遞迴呼叫會餓死 I/O；該頁未寫 nextTick 與 Promise 微任務的先後順序 | https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick | Node.js 官方學習頁，頁面未標日期與版本、查證日 2026-11-24 |
| fetch 的 p 在標頭到達時 fulfilled、內容另等 res.json()；404 不 reject；連不上才 reject（Node 的 fetch 實測：標頭 85 毫秒、內容 3088 毫秒） | 本機實測，示範檔 fetch標頭與內容-Promise何時fulfilled示範.mjs | Node v24.14.0，2026-11-28；瀏覽器端未實測，MDN Fetch 頁面本次未重讀 |

> 查證方式：用 WebFetch 擷取上列頁面並比對原文；擷取工具有摘要成分，引文請以原頁為準。
