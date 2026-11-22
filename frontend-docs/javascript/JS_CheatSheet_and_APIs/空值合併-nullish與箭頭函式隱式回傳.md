---
title: 空值合併 ?? 與 ??= 以及箭頭函式隱式回傳 () => (...)
type: topic-note
source: Gemini
tags: [gemini, javascript, nullish, arrow-function]
sources:
  - https://gemini.google.com/app/1f858508ba8d86c0
updated: 2026-11-21
---

# 空值合併 ?? 與 ??= 以及箭頭函式隱式回傳 () => (...)

本篇重點 (a)–(f)，共 6 個

## 重點整理

場景：Abby 看到 JWT 金鑰程式碼裡的 `const getPrivateKey = () => (privateKeyPromise ??= ...)`，拆解其中兩個語法。

**(a) <mark style="background: #FFF3A3A6;">`() => (...)` 是箭頭函式搭配括號的隱式回傳</mark>**

`=` 把右邊建好的函式指派給左邊變數，`()` 放參數（此處無參數），`=>` 之後是函式本體。

本體若是運算式或用小括號包起來的內容，執行後自動 return，不必寫 `return`。

**(b) <mark style="background: #ADCCFFA6;">用 `(...)` 而不用 `{...</mark>` 的兩個原因}**

多行運算式排版乾淨：`(privateKeyPromise ??= ...)` 跨多行時不用寫 `{ return ... }`。

回傳物件字面值時：`() => { a: 1 }` 的 `{}` 會被當成函式區塊，寫成 `() => ({ a: 1 })` 才會回傳物件。

```javascript
const f = () => ({ a: 1 });   // 回傳物件
const g = () => { a: 1 };    // 函式區塊，回傳 undefined
```

**(c) <mark style="background: #FFF3A3A6;">`??` 空值合併：左邊是 null 或 undefined 才回傳右邊</mark>**

左邊是 `0`、`""`、`false` 時照樣回傳左邊，所以 <mark style="background: #BBFABBA6;">不會把合法的 0 或空字串當成沒值</mark>。

`??` 只「挑值回傳」，<mark style="background: #ADCCFFA6;">不會把右邊的值寫回左邊變數</mark>。

```javascript
0 ?? 10        // 0
"" ?? "預設"  // ""
null ?? 10     // 10
undefined ?? 10 // 10
```

**(d) <mark style="background: #FFF3A3A6;">`??=` 空值合併指派：左邊是 null 或 undefined 才把右邊存進左邊</mark>**

左邊已有值就維持原樣不覆蓋，所以常用來做「第一次才建立、之後重用」的快取，例如 `privateKeyPromise ??= importKey(...)`。

這是 lazy initialization（延遲初始化）的寫法：第一次呼叫時建立 Promise，之後呼叫直接拿同一個。

```javascript
let cache;
const get = () => (cache ??= expensive());  // 第一次才執行 expensive()
```

**(e) <mark style="background: #ADCCFFA6;">預設值只存在於這一行運算式，不會自動去別的檔案或 server config 找</mark>**

要用其他檔案的設定值，必須明確寫成 `x ?? serverConfig.value`，程式不會跨檔案自動撈取。

**(f) <mark style="background: #FF5582A6;">`??` 與 `||` 的差別</mark>**

`||` 遇到所有 falsy（`0`、`""`、`false`、`NaN`）都換成右邊，`??` 只在 null 與 undefined 時換。

| 運算子 | 判斷條件 | 會寫回左邊變數嗎 |
|---|---|---|
| `??` | 左邊是 null 或 undefined | <mark style="background: #FF5582A6;">否</mark>，只回傳值 |
| `??=` | 左邊是 null 或 undefined | <mark style="background: #BBFABBA6;">是</mark>，賦值給左邊 |
| `||` | 左邊是任何 falsy | 否 |

## 關聯筆記

- [[JWT-金鑰來源-熵與node-crypto及NIST-SHA3背景]]：該筆記談 JWT 金鑰如何產生，本篇解釋金鑰取得函式 `getPrivateKey` 裡 `??=` 的寫法。
- [[loops-and-increment-operators]]：同屬 JS 基礎運算子語法，可對照閱讀。

## 自我測驗（填空與申論）

- 問：`??` 與 `??=` 最大的差別是什麼？
  - 答：`??` 只挑值回傳，不寫回變數，`??=` 在左邊為 null 或 undefined 時才賦值給左邊。
- 問：為什麼回傳物件要寫成 `() => ({ a: 1 })`？
  - 答：因為 `{` 緊接在 `=>` 後會被當成函式區塊，要用小括號包起來才是物件字面值。
- 問：`0 ?? 10` 的結果是？
  - 答：0，因為 0 不是 null 也不是 undefined。

## 是非題

- `"" ?? "預設"` 會回傳 "預設"。（✕）空字串不是 null 或 undefined，回傳空字串。
- `??=` 在左邊已有值時不會覆蓋。（○）只在 null 或 undefined 時賦值。
- `??` 會自動去 server config 找預設值。（✕）預設值必須明確寫在右側。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| Nullish coalescing operator (??) | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing | MDN，未重新抓取，整理日 2026-11-21 |
| Logical nullish assignment (??=) | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Nullish_coalescing_assignment | 同上 |
| Arrow function expressions | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Functions/Arrow_functions | 同上 |
| Gemini 對話 | https://gemini.google.com/app/1f858508ba8d86c0 | 2026-11-21 擷取 |

## 各對話來源

**JS 變數預設值（2026-11-21 擷取）**　https://gemini.google.com/app/1f858508ba8d86c0

Abby 貼 getPrivateKey 截圖 → 問 `() => ()` 是什麼 → 追問空值運算子與預設值來源 → 釐清 `??` 與 `??=`。Gemini 內容與 MDN 一致，未發現錯誤。
