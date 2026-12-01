---
title: Critical Rendering Path（關鍵渲染路徑）補充：CSS parser 的 token
type: topic-note
tags: [rendering, critical-rendering-path, event-loop, requestAnimationFrame, textContent, reflow, repaint]
updated: 2026-11-24
---

# Critical Rendering Path（關鍵渲染路徑）補充

> 六大步驟、重排 vs 重繪誰先、什麼操作會觸發、優化技巧、互動測驗、以及 **ISO 5807 標準流程圖（主軸圖）**，都在 [互動版](Critical-Rendering-Path-關鍵渲染路徑-重排vs重繪-互動版.html)。本篇只補互動版文字沒接起來的一件事：CSS parser 先把 CSS 切成哪些 token（CSSOM 之前）。渲染在 Event Loop 哪一格、textContent 之後、rAF 的內容已併入 [[事件循環-Event-Loop-微任務與巨任務]]。

本篇重點 a–b，共 2 個（a 是指向事件循環筆記的指標，b 是 CSS token）。

## a. 渲染在 Event Loop 的哪一格（已併入事件循環筆記）

渲染排在事件循環一輪的哪一步、什麼情況會跳過渲染（規格列出的六種情況）、改 `textContent` 之後畫面何時更新、`requestAnimationFrame` 與 `setTimeout(fn, 16)` 的差別，原本寫在這裡，現在併入 [[事件循環-Event-Loop-微任務與巨任務]] 的「完整的事件循環一輪順序（含 rAF）」，避免兩篇各寫一份。本篇只留渲染管線自己的內容：六大步驟、重排 vs 重繪（見互動版）與下面的 CSS token。

## b. CSS parser 先把 CSS 切成哪些 token（CSSOM 之前）

對應主軸圖的 **CSSOM 方框**（點它會跳到互動版的 token 解說）。Blink 的 CSS parser 先 tokenize（詞法分析）把 CSS 字串切成一顆顆 token，再 parse 成「選擇器＋宣告」規則，最後組成 CSSOM 樹。你表格列的那幾種就是 tokenize 吐出的 token 型別。

以 `#app > .btn { color:#fff; margin-top:16px; font-family:"Noto Sans"; }` 為例：

| Token 型別 | 是什麼 | 這段 CSS 裡的例子 |
|------|------|------|
| ident | 識別字：字母/數字/`-`/`_` 組成的「名字」，選擇器名、屬性名、關鍵字值都是它 | `btn`、`color`、`margin-top`、`solid` |
| hash | `#` 後接一段 ident，用在 id 選擇器與十六進位顏色 | `#app`、`#fff` |
| string | 用 `"` 或 `'` 包起來的字串 | `"Noto Sans"` |
| dimension | 數字＋緊接的單位，整體算一顆 token（不是數字和單位分開） | `16px` |
| delim | 單一字元的分隔符/符號，自己不構成別種 token 時就是它 | `>`（子代組合子）、`.`（class 前的點） |

另有 number（`1.5`）、percentage（`50%`）、function（`rgb(`）、at-keyword（`@media`）等型別，完整清單見下方來源。切 token 之後才 parse、建 CSSOM，然後才和 DOM 合併成 Render Tree（主軸圖第 3 個方框）。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|------|------|-----------|
| 事件循環處理模型（巨任務、微任務檢查點、update the rendering 與 rAF 的順序） | https://html.spec.whatwg.org/multipage/webappapis.html#event-loop-processing-model | HTML Living Standard；本次未逐字查證，依既有筆記與記憶整理，2026-10-13 |
| Composite 由哪個執行緒做 | 規格未定義，屬瀏覽器實作 | 2026-10-13，本篇只寫「因瀏覽器而異」 |
| CSS token 型別（ident/hash/string/dimension/delim 等的定義與範例） | https://www.w3.org/TR/css-syntax-3/#tokenization | W3C CSS Syntax Module Level 3；逐字查證 token 清單，2026-10-14 |

## 關聯筆記

- [[JavaScript-Event Loop事件循環機制與閉包-面試核心]]——關聯原因：那篇 1-3 講「DOM 操作同步、畫面更新延後」，畫面更新的具體步驟在 [[事件循環-Event-Loop-微任務與巨任務]]。
- [[事件循環-Event-Loop-微任務與巨任務]]——關聯原因：完整的事件循環一輪順序（含 rAF）與 Call Stack 圖解。
- [[DevTools-Performance-面板-渲染管線與Repaint判讀]]——關聯原因：在 DevTools 裡實際看見 Style、Layout、Paint 各佔多久。
- [[css-兩種卡頓-render-blocking與執行期jank]]——關聯原因：區分載入時卡住與執行期卡頓，執行期卡頓就是 a 的長任務擋住渲染。
