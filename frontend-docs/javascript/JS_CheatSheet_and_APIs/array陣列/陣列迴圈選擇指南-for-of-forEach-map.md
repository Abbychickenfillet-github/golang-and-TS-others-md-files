---
title: 陣列迴圈選擇指南：for...of、forEach、傳統 for 與 map／filter／reduce
type: topic-note
source: Gemini
tags: [gemini, javascript, array, loop]
sources:
  - https://gemini.google.com/app/2204362729ed1864
updated: 2026-11-19
---

# 陣列迴圈選擇指南：for...of、forEach、傳統 for 與 map／filter／reduce

本篇重點 (a)–(e)，共 5 個

## 重點整理

**(a) <mark style="background: #FFF3A3A6;">只要讀每個元素且可能中途跳出：用 for...of</mark>**

支援 break、continue、return，是一般遍歷首選。

**(b) <mark style="background: #ADCCFFA6;">forEach 逐筆執行但不能 break／continue</mark>**

回呼參數為（element, index, array）。

**(c) <mark style="background: #FFF3A3A6;">需要索引、反向、自訂步進：用傳統 for</mark>**

例：`for (let i = arr.length - 1; i >= 0; i--)` 反向走。

**(d) <mark style="background: #BBFABBA6;">要產生新資料結構：用 map／filter／reduce／find／findIndex</mark>**

map 轉換每個元素，filter 篩選，reduce 彙整成單一值，find 找第一筆。意圖明確且不易改到原陣列。

**(e) <mark style="background: #FF5582A6;">不要用 for...in 遍歷陣列</mark>**

for...in 是遍歷物件的 key（會含原型鏈上可列舉屬性），不適合陣列。

| 需求 | 選擇 |
|---|---|
| 讀取每個元素，可能 break | for...of |
| 逐筆做事不中斷 | forEach |
| 索引控制／反向／跳格 | 傳統 for |
| 新陣列／過濾／總和 | map／filter／reduce |

```javascript
const scores=[60,85,90,45];
const r=scores.filter(s=>s>=60).map(s=>s*2); // [120,170,180]
```

## 自我測驗（填空與申論）

- 問：哪個遍歷可以中途 break？
  - 答：for...of 與傳統 for；forEach 不行。
- 問：想從尾端往回走？
  - 答：傳統 for 倒著跑索引。

## 是非題

- for...in 是遍歷陣列的推薦寫法。（答案：✕）— 它走 key，不建議用在陣列。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| for...of | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/for...of | Gemini 對話所引；未重新抓取；2026-11-19 |
| Array 方法 | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array | 同上 |
| 對話 | https://gemini.google.com/app/2204362729ed1864 | 2026-11-19 擷取 |

### 陣列迴圈選擇指南

https://gemini.google.com/app/2204362729ed1864
