---
title: LeetCode 1768 合併字串：for 迴圈陷阱與 substring／slice 差異
type: topic-note
source: Gemini
tags: [gemini, javascript, leetcode, string]
sources:
  - https://gemini.google.com/app/96bb16335a26909b
  - https://gemini.google.com/app/abe424bb40ba5a10
  - https://gemini.google.com/app/5436e189c96f7fd6
updated: 2026-11-19
---

# LeetCode 1768 合併字串：for 迴圈陷阱與 substring／slice 差異

本篇重點 (a)–(i)，共 9 個

## 重點整理

> [!tip] 題目：[LeetCode 1768. Merge Strings Alternately](https://leetcode.com/problems/merge-strings-alternately/)　把兩個字串交替合併，較長字串多出來的字元接在最後（例："ab" 與 "pqrs" 得 "apbqrs"）。

**(a) <mark style="background: #FFF3A3A6;">for 迴圈三個區塊的順序固定為（初始值; 條件; 步進）</mark>**

寫成 `for(let i = 0; i++; i < n)` 時，<mark style="background: #FF5582A6;">i++ 落在條件區</mark>，第一次判斷值為 0（falsy），迴圈一次都不執行。

區塊之間要用分號 `;` 隔開，不能用逗號。

**(b) <mark style="background: #ADCCFFA6;">length 在字串與陣列上是屬性，不是函式</mark>**

寫 `word1.length()` 會拋 TypeError，要寫 `word1.length`。

<mark style="background: #FF5582A6;">數字沒有 length</mark>：`maxLength.length` 為 undefined，`i < undefined` 永遠 false，迴圈不執行（這是 Abby 實際踩到的錯）。

**(c) <mark style="background: #FF5582A6;">字串沒有 .push()，那是陣列的方法</mark>**

`word1.split("")[i]` 取到的是單一字元（字串），呼叫 `.push()` 會 TypeError。

字串可直接用中括號取字元：`word1[i]`，不必先 split。

**(d) <mark style="background: #FFF3A3A6;">累加變數要宣告在迴圈外，用 let 與 += 累加</mark>**

`const merged` 寫在迴圈內，每輪都重建新變數、上一輪結果被洗掉，迴圈外也讀不到。

別忘了最後 `return merged;`，否則函式回傳 undefined。

**(e) <mark style="background: #BBFABBA6;">正解：迴圈跑到 maxLength，內部各用 if 檢查索引是否越界</mark>**

較長字串剩下的字元由迴圈自然補上，不需要另外算尾端。

```javascript
var mergeAlternately = function (word1, word2) {
  let merged = "";
  const maxLength = Math.max(word1.length, word2.length);
  for (let i = 0; i < maxLength; i++) {
    if (i < word1.length) merged += word1[i];
    if (i < word2.length) merged += word2[i];
  }
  return merged;
};
```

**(f) <mark style="background: #ADCCFFA6;">替代解：先跑 minLength 交替合併，再用 substring(minLength) 補尾端</mark>**

需判斷誰較長：`if (word1.length > minLength) merged += word1.substring(minLength); else if (word2.length > minLength) merged += word2.substring(minLength);`

判斷有無尾端要用 `atTheEnd.length > 0` 或 `if (atTheEnd)`，<mark style="background: #FF5582A6;">不能寫 atTheEnd > 0</mark>（字串轉數字比較幾乎永遠 false）。

**(g) <mark style="background: #FF5582A6;">Abby 原寫法 max-(max-min) 化簡後恆等於 min，且固定只切 word1</mark>**

`max(A,B) - (max(A,B) - min(A,B))` = `min(A,B)`，所以 atTheEnd 在 word2 較長時是空字串。

三個預設測資會過，是因為真正撐場面的是 for 迴圈，不是 atTheEnd；多餘的 atTheEnd 可以整段刪掉。

**(h) <mark style="background: #ADCCFFA6;">LeetCode 給的是具名函式表達式，可改成函式宣告</mark>**

`var f = function g(){}` 是具名函式表達式，名字 g 只在函式內部與 call stack 看得到。

改成 `function mergeAlternately(w1, w2){}` 評測照常運作；差別在宣告會 hoisting（整個函式提升），var 只提升變數、值是 undefined。

**(i) <mark style="background: #FFF3A3A6;">substring 與 slice 的差異（以 "Mozilla" 為例）</mark>**

兩者都是（起始, 結束不含）。差別在負數與起始大於結束時的行為。

| 情境 | substring | slice |
|---|---|---|
| 負數或 NaN | 視為 0 | 負數從尾端往回數（length+負數）；NaN 視為 0 |
| start > end | <mark style="background: #FFB8EBA6;">自動交換兩參數</mark> | 不交換，回傳 "" |
| 索引超過長度 | 截成 length | 截成 length |
| 取倒數 5 個 | substring(-5) 變成整串 <mark style="background: #FF5582A6;">錯</mark> | slice(-5) = "zilla" <mark style="background: #BBFABBA6;">對</mark>；或 substring(len-5) |

```javascript
const t = "Mozilla";
t.substring(5, 2); // "zil"
t.slice(5, 2);     // ""
t.substring(-5);   // "Mozilla"（-5 被當 0）
t.slice(-5);       // "zilla"
```

> [!warning] MDN 把 substr() 列為遺留特性，應避免使用。

## 自我測驗（填空與申論）

- 問：for(let i = 0; i++; i < n) 為何一次都不跑？
  - 答：條件區放了 i++，初始值 0 為 falsy，迴圈直接結束。
- 問：取字串最後 5 個字元，最簡潔的寫法？
  - 答：slice(-5)；substring 需寫 substring(str.length - 5)。
- 問：函式宣告與 var 函式表達式的 hoisting 差在哪？
  - 答：宣告整個提升、可在前面呼叫；var 只提升變數（值 undefined），賦值要等執行到該行。

## 是非題

- substring(5, 2) 與 slice(5, 2) 結果相同。（答案：✕）— substring 會交換成 (2,5) 得 "zil"；slice 得 ""。
- 字串可以呼叫 .push()。（答案：✕）— push 是陣列方法。
- maxLength 是數字，所以 maxLength.length 是 undefined。（答案：○）— 數字沒有 length 屬性。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| substring 與 slice 差異 | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/substring | Gemini 引用 MDN；頁面未重新抓取；整理日 2026-11-19 |
| slice | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/slice | 同上 |
| LeetCode 1768 | https://leetcode.com/problems/merge-strings-alternately/ | 題目頁；整理日 2026-11-19 |
| 三段 Gemini 對話 | https://gemini.google.com/app/96bb16335a26909b | 2026-11-19 擷取 |

### 對話一：合併字串錯誤解析（2026-11-19 擷取）

https://gemini.google.com/app/96bb16335a26909b　Abby 貼 1768 的錯誤程式碼 → 指出五個錯 → 追問具名函式 → 追問 atTheEnd 算式 → 三測資通過後 Gemini 提醒 Submit 仍有潛在問題。

### 對話二：字串方法比較 substring 與 slice

https://gemini.google.com/app/abe424bb40ba5a10

### 對話三：JavaScript 程式碼修正

https://gemini.google.com/app/5436e189c96f7fd6　同為 1768 的首次錯誤診斷（逗號分隔 for、split 後 push、無 return）。
