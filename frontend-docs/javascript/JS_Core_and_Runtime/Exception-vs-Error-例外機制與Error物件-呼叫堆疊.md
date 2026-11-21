---
title: Exception 與 Error：例外機制、Error 物件與呼叫堆疊（附 URIError 範例）
type: topic-note
source: Gemini
tags: [gemini, javascript, error-handling]
sources:
  - https://gemini.google.com/app/0d9f2ea6dd05cd7b
  - https://gemini.google.com/app/7f7f6e0f59f17cde
updated: 2026-11-21
---

# Exception 與 Error：例外機制、Error 物件與呼叫堆疊（附 URIError 範例）

本篇重點 a–x，共 24 個

## Exception 重點（先看這裡）

| 問題 | 一句話答案 | 詳見 |
|---|---|---|
| Exception 是什麼 | 程式執行中的異常狀況，加上處理它的機制：`throw` 丟出、`try/catch` 接住。Error 是常被丟出的物件類型，不是對立的另一種東西 | (e)(f)(i) |
| 什麼會被判斷為例外 | 三個來源：引擎執行規格裡寫了 throw 的操作、你自己的 `throw`、執行環境的 API；JS 很多怪操作回傳 `undefined`、`NaN` 而不是丟 | (v)(w)(x) |
| 丟出後引擎做什麼 | 目前函式停止，沿呼叫堆疊往呼叫者找 `catch`；一路到全域沒人接就是 uncaught | (j)(k) |
| 該丟什麼 | Error 或它的子類，因為帶 `message`、`stack`；丟字串沒有 `stack` | (i) |
| `catch (e)` 的 `e` 是什麼 | 接到的那個值；「誰來接」與「接到什麼」是兩件事 | (r) |
| 什麼時候發生 | 解析階段只有 SyntaxError，整份檔案不執行；其他都在執行階段；`stack` 在 `new Error` 當下記下 | (u) |
| 為什麼重要 | 沒處理會讓這次執行中止；吞掉錯誤會讓問題藏起來；沒有 `stack` 找不到位置 | (l)(t) |

## 範例：URIError（URI 解碼失敗）

(a) <mark style="background: #ADCCFFA6;">URIError</mark> 是 JS 內建的 Error 子類型，當 `decodeURI()`、`decodeURIComponent()`、`encodeURI()`、`encodeURIComponent()` 收到不合法的 URI 就會拋出。
(b) 常見成因：<mark style="background: #FF5582A6;">非法的百分比編碼</mark>，例如 `%` 後面不是兩位十六進位數字（`%3Z`），或字串結尾只有 `%` 或 `%1`。
(c) 範例：

```javascript
try {
  decodeURIComponent('%3Z');          // 'Z' 不是合法十六進位
} catch (error) {
  console.log(error instanceof URIError); // true
  console.log(error.message);             // "URI malformed"（各引擎訊息文字略有不同）
}
```

   逐行：`try` 圈出可能拋錯的區塊 → `decodeURIComponent('%3Z')` 解碼失敗，引擎建立 URIError 並丟出 → `catch (error)` 接住 → `instanceof URIError` 檢查它的原型鏈是否含 URIError。

(d) <mark style="background: #BBFABBA6;">解法</mark>：處理使用者輸入或外部來源的 URL 字串時一律包在 `try...catch`，避免未捕捉的 URIError 讓程式崩潰。
(e) Exception vs Error：Gemini 的說法是 Exception 為「可預期且可處理的狀況」，Error 為「嚴重且通常無法恢復的問題（如記憶體不足）」。
   ⚠️ 存疑／更正：這個二分法是 <mark style="background: #FF5582A6;">Java 的分類</mark>（`Exception` 與 `Error` 都是 `Throwable` 的子類）。在 JavaScript 沒有獨立的 Exception 類別，`throw` 可以丟任何值，慣例是丟 `Error` 物件，URIError、TypeError、RangeError 都是 Error 的子類，而且都可以被 catch。
(f) 結論：講「Exception handling」時指的是 <mark style="background: #FFF3A3A6;">例外處理機制（try/catch/throw）</mark>，Error 是被丟出的物件類型之一，兩者在 JS 不是同層級的對立概念。

## 補充：呼叫堆疊與例外冒泡（2026-11-21 追問）

貼文範例（編號是貼文標的執行順序）：

```js
function greetUser() { var name = getName(); return 'Hello ' + name } // 2
function getName() { /* 這裡可能拋錯 */ }                            // 3
var greeting = greetUser()                                           // 1
alert(greeting)                                                      // 4
```

(g) 執行順序是 1 → 2 → 3 → 4，不是 4 → 1。`alert(greeting)` 需要 `greeting` 的值，所以必須等第 1 行把 `greetUser()` 跑完才輪到它；`alert` 自己不會呼叫 `greetUser`。

| 步驟 | 發生什麼 | 呼叫堆疊（上面是最新） |
|---|---|---|
| 0 | 建立階段：兩個函式宣告先被登記（hoisting），都還沒執行 | 全域 |
| 1 | 執行 `var greeting = greetUser()`，呼叫 `greetUser` | greetUser／全域 |
| 2 | `greetUser` 內部呼叫 `getName()` | getName／greetUser／全域 |
| 3 | `getName` 回傳，這一格從堆疊彈出，回到 `greetUser` | greetUser／全域 |
| 4 | `greetUser` 回傳字串並彈出，賦值給 `greeting`，再執行 `alert(greeting)` | 全域 |

(h) 純文字貼出的版本，兩個函式本體是空的，沒有任何一行呼叫 `getName`，所以 `getName` 不會執行（實測 `greeting` 是 `undefined`）。書上的圖（p.458）本體寫的是註解，意思是 `greetUser` 內部會呼叫 `getName`（見 (m)），不是空函式。

(i) <mark style="background: #ADCCFFA6;">例外與 Error 不是「一般 vs 更具體」的關係，而是兩個層面</mark>：

| | 例外（exception） | Error |
|---|---|---|
| 是什麼 | 一個「異常狀況」，以及它觸發的控制流程：`throw` → 中斷目前函式 → 找 `catch` | 一種內建物件類型，帶 `message`、`name`、`stack` |
| 在程式碼哪裡 | `throw`、`try`、`catch`、`finally` 這些陳述式 | `new Error('...')`、`TypeError`、自訂 `class X extends Error` |
| 關係 | 被拋出的值就是「例外」 | 慣例上被拋出的就是 Error 物件 |
| 更具體的是誰 | - | Error 的子類（`TypeError`、`RangeError`、`URIError`、自訂 `ValidationError`）比 `Error` 更具體 |

   MDN 的 `throw` 頁：可以拋任何表達式，但「拋出的例外應該一律是 Error 物件或其子類實例」，因為接住的程式需要 `message` 等屬性。拋字串（實測）沒有 `stack`，除錯時看不出是哪裡丟的。

(j) <mark style="background: #FF5582A6;">找 catch 走的是呼叫堆疊，不是環境鏈（作用域鏈）</mark>：

| | 呼叫堆疊（call stack） | 作用域鏈／環境鏈（scope chain） |
|---|---|---|
| 決定於 | 執行時誰呼叫誰（動態） | 程式碼寫在哪裡（詞法） |
| 用來做什麼 | 例外冒泡：找最近的 `catch` | 變數查找：找最近的宣告 |
| 方向 | 從目前函式往呼叫者走 | 從目前環境往外層環境走 |

   實測：函式 `inner` 定義在 `makeInner` 裡，但被 `callerWithCatch` 的 `try` 呼叫，接住它的是 `callerWithCatch`（呼叫者），不是 `makeInner`（詞法外層）。

(k) 例外冒泡的順序與「腳本結束、建立 Error」的更正：

1. `new Error(...)` 或引擎偵測到問題時，Error 物件已經被建立；`stack` 在建立（`new`）的當下記下，不是在 `throw` 的當下（實測）
2. 執行 `throw`：目前函式停止，沒有 `catch` 就把目前這一格執行環境彈出，交給呼叫者
3. 呼叫者若有 `try` 包住這次呼叫就接住；沒有就再往上一層
4. 一路到全域都沒人接：這是 uncaught（未捕捉）例外，瀏覽器在主控台印紅字並觸發 `window` 的 `error` 事件，只中止「這一支腳本」，之後排程的 `setTimeout` 照跑（實測 Chromium：`error` 事件觸發、`throw` 後面那行沒執行、計時器有執行）；Node 預設整個行程結束（實測 exit code 1，排程中的 `setTimeout` 也沒跑）
5. `finally` 在每一格被彈出之前都會先執行（MDN：例外在 `finally` 執行完才繼續往外拋）

   引擎自己建立的 Error 例子（實測）：`null.foo` → `TypeError`、未宣告變數 → `ReferenceError`、`decodeURIComponent('%3Z')` → `URIError`。

(l) 重要性：

| 沒處理或處理不好 | 結果 | 好的做法 |
|---|---|---|
| 完全沒 `catch` | 這次執行中止；Node 整個行程結束 | 在能決定「怎麼辦」的那一層才 `catch`，不用每層都接 |
| `catch` 後什麼都不做 | 錯誤被吞掉，之後出現莫名其妙的結果 | 記 log、回傳明確失敗、必要時再 `throw` |
| 拋字串或數字 | 沒有 `stack`，除錯找不到位置 | 一律拋 `Error` 或其子類 |
| 開了資源沒關 | 連線、檔案外洩 | 放進 `finally` |
| 驗證失敗只 log 不中止 | 壞資料繼續往下流 | 驗證失敗就 `throw`，讓流程停在這裡 |

   next-one 的實例：`lib/line-login.js` 的 id_token 驗證原本在 `catch` 裡寫 `Promise.reject(...)` 而沒有 `throw`，驗證失敗仍繼續登入，而且未處理的 rejection 讓 Node 行程直接中止（2026-11-21 已修，見 [[3-jwt-session-login-to-verify-walkthrough]]）。

### 書上對照：p.458「認識錯誤」與 p.459「Error 物件」（2026-11-21 補）

![書 p.458：例外被拋出後，直譯器先找目前函式的 catch，再往呼叫者找](../../../obsidian-attachment/js-book-p458-exception-search.jpg)

![書 p.459：Error 物件特性、七種內建 Error、舊版 Chrome 主控台](../../../obsidian-attachment/js-book-p459-error-object.jpg)

(m) p.458 的圖是示意圖：圖中標 2、3 的函式本體都是註解。`greetUser` 裡的註解代表「執行到這裡（會呼叫 `getName`）」，`getName` 裡的註解代表「想像這裡出錯」，標 1 的是 `var greeting = greetUser()`，標 4 的是 `alert(greeting)`。文字也寫明 1 呼叫 2、2 再呼叫 3，所以順序是 1 → 2 → 3 → 4。

(n) p.458 的文字與本篇 (k) 對照：

| 書上說法 | 本篇的對照與更正 |
|---|---|
| 例外被拋出時，直譯器先檢查目前函式有沒有例外處理程式碼 | 一致，實測情境 3 |
| 沒有就跳回呼叫者，一層一層往上，直到全域 | 一致，實測情境 2、4；找的是呼叫堆疊，不是環境鏈（見 (j)） |
| 到全域還沒有，「程式腳本便會停止執行，並建立 Error 物件」 | ⚠️ 順序是簡化：Error 物件在出錯（`new Error` 或引擎偵測到錯誤）的當下就建立，`stack` 也在那時記下；沒人接才是 uncaught 並中止（見 (k)） |

(o) p.459 的 Error 物件特性表，與標準的對照（⚠️ 存疑／更正）：

| 書上列的特性 | 標準嗎 | 實測（Node／V8） |
|---|---|---|
| `name` | 是 | `'Error'` |
| `message` | 是 | `'x'` |
| `fileNumber`（書上寫法，應是 `fileName`）、`lineNumber` | 否，MDN 標為 Mozilla 非標準屬性 | 都是 `undefined`，行號要從 `stack` 讀 |
| （書上沒列）`cause` | 是（ES2022） | 有，`new Error('x', { cause })` |
| （書上沒列）`stack` | 否，MDN 標為非標準，但各主流引擎都有 | 有，第一行是 `Error: x` |

(p) 書上的七種內建 Error，與現在的對照；右欄是本機 Node 實測會丟出該類型的操作：

| 類型 | 書上說明 | 實測哪個操作會丟 |
|---|---|---|
| `Error` | 一般型錯誤，其他都由它延伸 | `throw new Error('x')` |
| `SyntaxError` | 語法錯誤 | `eval('1+')` |
| `ReferenceError` | 參考未宣告或不在範圍內的變數 | 讀取未宣告的變數 |
| `TypeError` | 值的型別不對、無法被轉換 | `null.f`、`1n + 1` |
| `RangeError` | 數值超出可接受範圍 | `new Array(-1)`、`(1).toFixed(101)` |
| `URIError` | `encodeURI()`、`decodeURI()` 等用錯 | `decodeURIComponent('%3Z')` |
| `EvalError` | `eval()` 用錯 | 找不到：試了多種 `eval` 誤用，丟的都是 `SyntaxError` |

   更新：七種是 ES5 時代的清單；現在多了 `AggregateError`（實測 `typeof` 是 `function`），`EvalError` 只為了相容而保留，MDN 寫引擎已不再丟出它。

(q) p.459 的主控台截圖是舊版 Chrome 開發者工具（分頁還有 Timeline、Profiles、Resources、Audits），現在的分頁名稱不同。不變的是兩件事：紅字顯示錯誤類型與訊息（圖中是 `Uncaught SyntaxError`），右側顯示「檔名:行號」。

### 補問：catch 的參數、執行順序與 stack frame（2026-11-21）

(r) `catch (e)` 的參數與「走呼叫堆疊」講的是兩件事：

| | 參數 `e` | 呼叫堆疊 |
|---|---|---|
| 回答什麼問題 | 接到的「是什麼」：被丟出的那個值 | 「由哪一個 catch 接」：引擎往哪裡找 |
| 發生在 | 已經接住之後，`catch` 區塊裡 | 接住之前，引擎往上找的過程 |
| 規則 | 名字隨意取，只在 `catch` 區塊內有效（實測區塊外 `typeof` 是 `undefined`），這是詞法作用域 | 誰呼叫誰（動態），從目前函式往呼叫者找 |
| 比喻 | 信件的內容 | 郵遞路線決定投進哪一個信箱 |

   實測：同一個 `inner()` 丟出的例外，`callerA` 有 `try` 就由它接；`callerB` 沒有 `try`，就往上交給全域的 `catch`。兩次接到的都是同一個 Error，差別只在「誰接」，這由呼叫堆疊決定。

(s) 四種順序不同，你猜的方向對：執行順序和 stack frame 有關。

| 順序 | 本例 | 說明 |
|---|---|---|
| 原始碼寫的順序 | `greetUser`、`getName`、`var greeting`、`alert` | 宣告在前、呼叫在後 |
| 呼叫順序 | `greetUser` → `getName` | 誰先呼叫誰 |
| 返回順序（後進先出） | `getName` → `greetUser` | 最後進來的最先離開 |
| 執行時間軸 | 第 6 行 → 進入 `greetUser` → 進入 `getName` → 離開 `getName` → 離開 `greetUser` → 第 7 行 | 程式「跳進去再跳回來」 |

   stack frame 是每次呼叫推上堆疊的一格，裡面有區域變數，也記著「回到呼叫者的哪裡繼續」，所以離開 `getName` 後才能接著執行 `greetUser` 的下一行。實測順序：`line1 呼叫 g → call g → call h → return h → return g → line2`。例外的冒泡用同一個機制：一格一格把 frame 彈出，每彈一格先跑那格的 `finally`（實測 `離開 greetUser(finally)` 在全域 `catch` 之前）。

(t) Error 與 Exception 的重要性，一句話：Exception 機制讓錯誤自動沿呼叫堆疊傳給有能力處理的那一層，不必每層檢查回傳值；Error 物件讓這個錯誤帶著 `message` 與 `stack`，才找得到原因。少了機制，錯誤沒地方處理；少了 Error 物件，錯誤找不到原因。詳細做法見 (i) 與 (l)。

(u) 把「`stack` 在 `new Error` 當下記下」放回 V8 讀程式的順序，更完整的管線見 [[04-V8引擎完整管線-Parse到Deoptimization-【編譯runtime】]]、[[Promise是物件與JS編譯階段三件事]]、[[06-靜態檢查vs動態檢查-TS-vs-JS]]：

| 階段 | 誰做 | 與例外的關係 | 實測 |
|---|---|---|---|
| 1 Parse：Scanner 切 token，Parser 組成 AST | V8 的解析器 | 語法錯誤在這裡丟 SyntaxError，整份檔案一行都不執行，同一支腳本裡的 `try/catch` 接不到 | 檔案後段寫 `var x = ;`，前面的 `console.log` 一行都沒印，exit code 1 |
| 2 產生 Bytecode | V8 的 Ignition | 與例外沒有直接關係 | - |
| 3 執行：每次呼叫推一格 stack frame（見 [[12-return-清理記憶體-stack-frame與閉包例外]]） | V8 | 執行到 `new Error()` 的那一刻，建構函式把「當下的呼叫堆疊」收集起來；`throw` 只是把這個物件交給引擎去找 `catch` | 在 `make()` 建立、在 `later()` 丟出，`stack` 第二行是 `make`，不是 `later` |
| 4 讀取 `error.stack` | V8 | 堆疊字串第一次讀取才格式化；預設只收集最上面 10 個 frame（`Error.stackTraceLimit`） | `Error.stackTraceLimit` 是 10 |

   `eval` 與 `new Function` 是在執行階段才再 parse 一次，所以它們裡面的 SyntaxError 可以被 `catch`（實測）；檔案本身的語法錯誤則不行。V8 文件寫「堆疊追蹤是在 Error 建立時收集，與在哪裡、被丟幾次無關」。

(v) 什麼東西會被判斷為例外：先看「誰在判斷」，再看「哪些操作會丟」。

| 來源 | 誰判斷 | 規則 | 例子（實測） |
|---|---|---|---|
| 1 引擎自己 | JS 引擎 | 規格把每個內建操作寫成演算法步驟，步驟裡寫了「throw a X exception」，執行到那一步就丟出 X | `null.f` 丟 `TypeError` |
| 2 你的程式碼 | 你 | 任何 `throw` 陳述式，丟什麼值都行 | `throw 42` 丟出數字 42 |
| 3 執行環境的 API | 瀏覽器或 Node | 環境提供的函式自己決定要不要丟 | `fetch` 連不上丟 `TypeError: fetch failed` |

   規格（ECMA-262 草稿，2026-11-19）§5.2.4.2 寫：「throw」是回傳 `ThrowCompletion` 的簡寫，步驟說要丟某類型的例外，就是建立該類型的物件再丟出。規格沒有把 exception 另外定義成一個術語，可以理解為「throw completion 所攜帶的值」（此句為依上述段落的推論）。

(w) 會丟例外的操作，依 Error 類型分類（Node v24／V8 實測；錯誤訊息文字各引擎不同）：

| 類型 | 會丟的操作 | 白話 |
|---|---|---|
| `TypeError` | `null.f`、`(1)()`、`const` 重新賦值、不用 `new` 呼叫 class、`1n + 1`、`Symbol() + ''`、`JSON.stringify` 循環參照、嚴格模式寫入唯讀屬性 | 這個型別的值不允許這個操作 |
| `ReferenceError` | 讀取未宣告的變數、`let` 宣告前讀取（TDZ）、嚴格模式賦值給未宣告變數 | 名字找不到，或還不能用 |
| `RangeError` | `new Array(-1)`、`(1).toFixed(101)`、`'a'.repeat(-1)`、沒有終點的遞迴、`BigInt(1.5)`、`new Date('x').toISOString()` | 型別對，但數值超出範圍 |
| `SyntaxError` | `JSON.parse('{')`、`eval('1+')`；檔案本身語法錯是在 Parse 階段（見 (u)） | 文字格式不合規則 |
| `URIError` | `decodeURIComponent('%')` | URI 編碼不合法 |
| 任意值 | `throw 42` | 你自己丟的 |

(x) 看起來有問題，但不會丟例外的操作：JS 對很多「怪」的操作選擇回傳特殊值，不是丟例外。

| 操作 | 結果 | 想知道有沒有問題要怎麼檢查 |
|---|---|---|
| `({}).missing`、`[1, 2][5]` | `undefined` | 檢查 `=== undefined` 或 `in` |
| `1 / 0` | `Infinity` | `Number.isFinite()` |
| `0 / 0`、`Number('abc')`、`parseInt('x')`、`Math.sqrt(-1)` | `NaN` | `Number.isNaN()` |
| `'abc'.slice(5)` | `''` | 檢查長度 |
| `null + 1`、`[] + {}` | `1`、`'[object Object]'` | 型別強制轉換，不是錯誤 |
| `new Date('x')` | `Invalid Date`（建立不丟，之後 `.toISOString()` 才丟 `RangeError`） | `Number.isNaN(date.getTime())` |
| 寬鬆模式寫入唯讀屬性、賦值給未宣告變數 | 靜默失敗、建立全域變數；加 `'use strict'` 才丟 `TypeError`、`ReferenceError` | 用嚴格模式（ES module 預設就是） |
| `Promise.reject(...)` 當下 | 只回傳一個 rejected promise，不丟；`await` 它才變成例外 | `await` 加 `try/catch`，或 `.catch()` |
| `fetch` 收到 HTTP 404 | 不丟，promise 正常完成，`ok` 是 `false` | 檢查 `response.ok` |

   所以「怎樣會變成例外」不只看操作本身，還看執行模式與是否 `await`。實驗要注意：`.mjs`（ES module）一律是嚴格模式，用它測「寬鬆模式」會得到錯誤結論，本篇實測曾因此誤判，改用 `.cjs` 重測才更正。

## 各對話來源

### URIError 解析與範例（2026-11-05 讀取）— https://gemini.google.com/app/0d9f2ea6dd05cd7b

使用者：URIError 是什麼
Gemini：JS 內建錯誤類型，URI 處理函數收到非法格式時拋出，並提供 `decodeURIComponent('%3Z')` 範例與 try...catch 建議（詳見 a–d）。

### 異常與錯誤的區別（2026-11-05 讀取）— https://gemini.google.com/app/7f7f6e0f59f17cde

使用者：Exception handling exception 就完全等於 error 嗎？
Gemini：不完全相同。Exception 通常指可預期並處理的狀況，Error 往往代表嚴重問題（詳見 e–f 的更正）。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| URIError | [MDN URIError](https://developer.mozilla.org/zh-TW/docs/Web/JavaScript/Reference/Global_Objects/URIError) | 官方文件，未於本次重新抓取 |
| Error 與子類 | [MDN Error](https://developer.mozilla.org/zh-TW/docs/Web/JavaScript/Reference/Global_Objects/Error) | 官方文件，未於本次重新抓取 |
| Java Exception vs Error | [Oracle Java Throwable](https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Throwable.html) | 官方文件，未於本次重新抓取 |
| `throw`：可拋任何值、應拋 Error、沒 catch 時控制權交給呼叫堆疊上第一個 catch，沒有則程式終止 | [MDN throw](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/throw) | 頁面更新 2025-07-08，2026-11-21 讀取 |
| `try...catch`：被呼叫的函式拋出也會跳到 catch；`finally` 一定執行 | [MDN try...catch](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/try...catch) | 頁面更新 2026-03-09，2026-11-21 讀取 |
| `Error` 的 `message`、`name`、`cause` 是標準屬性，`stack` 標為非標準 | [MDN Error](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error) | 頁面更新 2026-10-26，2026-11-21 讀取 |
| 未捕捉例外觸發 `window` 的 `error` 事件，只涵蓋同步拋出的錯誤；未處理的 promise rejection 走 `unhandledrejection` | [MDN Window error event](https://developer.mozilla.org/en-US/docs/Web/API/Window/error_event) | 頁面更新 2026-10-26，2026-11-21 讀取 |
| `EvalError` 現在不再被引擎丟出，只為相容保留（搜尋結果摘要，未讀全文） | [MDN EvalError](https://developer.mozilla.org/JavaScript/Reference/Global_Objects/EvalError) | 2026-11-21 搜尋 |
| 書上 p.458–459（書名未記錄，章節「錯誤處理與除錯」） | 使用者的相片，存於 `obsidian-attachment/js-book-p458-exception-search.jpg`、`js-book-p459-error-object.jpg` | 2026-11-21 |
| 錯誤物件屬性、七種類型的實測，`AggregateError` 存在 | 本機 Node v24.14.0 實測 | 2026-11-21 |
| `catch` 參數的作用域、呼叫順序與返回順序、`finally` 在冒泡時的順序 | 本機 Node v24.14.0 實測 | 2026-11-21 |
| 堆疊追蹤在 Error 建立時收集、第一次讀 `stack` 才格式化、預設 10 個 frame | [V8 Stack trace API](https://v8.dev/docs/stack-trace-api) | 頁面無日期，2026-11-21 讀取 |
| 檔案語法錯誤的 Parse 階段行為、`eval`／`new Function` 的 SyntaxError 可 catch、`stackTraceLimit` | 本機 Node v24.14.0 實測 | 2026-11-21 |
| `throw` 是回傳 ThrowCompletion 的簡寫（§5.2.4.2）；規格版本 Draft ECMA-262，2026-11-19 | [ECMA-262 草稿](https://tc39.es/ecma262/) | 2026-11-21 讀取；§7.1.20 ToObject、§7.3.13 Call 的內文未讀到 |
| 哪些操作會丟、哪些回傳特殊值、嚴格與寬鬆模式差異、`fetch` 404 與連線失敗 | 本機 Node v24.14.0 實測（`.mjs` 與 `.cjs` 各一份） | 2026-11-21 |
| 呼叫順序、冒泡、`stack` 記錄時機、Node uncaught 行為 | 本機 Node v24.14.0 實測 | 2026-11-21 |
| 對話原文 | 見 frontmatter sources | 2026-11-05 讀取 |

相關筆記：[[15-ReferenceError-vs-undefined-值與錯誤的分界-互動版]]（另一種 JS 內建錯誤型別 ReferenceError）。

未查證：(q) 舊版開發者工具的分頁名稱與現在的差異依記憶；「瀏覽器其他工作照跑」MDN 沒有明說，只有 Chromium（內建瀏覽器）實測，未測 Firefox、Safari；`stack` 在各引擎的格式不同。
