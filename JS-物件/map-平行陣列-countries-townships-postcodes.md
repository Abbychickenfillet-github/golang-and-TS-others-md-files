---
title: "map 產生平行陣列：countries、townships、postcodes"
updated: 2026-12-04
source: "C:\\coding\\next-one-main\\app\\user\\profile\\_components\\tw-zipcode\\data-townships.js 第 407–413 行"
---

## 這段程式在做什麼

`data-townships.js` 把台灣的「縣市 → 鄉鎮區 → 郵遞區號」資料放在一個物件 `data` 裡。物件是以縣市名稱當 key 的巢狀結構。第 407–413 行把它拆成三個陣列，三個陣列的同一個 index 指向同一個縣市。

| 變數 | 型別 | 內容 | 第 i 個元素 |
|---|---|---|---|
| `countries` | `string[]` | 所有縣市名稱 | 第 i 個縣市 |
| `townships` | `string[][]` | 每個縣市底下的鄉鎮區名稱 | 第 i 個縣市的鄉鎮區陣列 |
| `postcodes` | `string[][]` | 每個縣市底下的郵遞區號 | 第 i 個縣市的郵遞區號陣列 |

`townships[i][j]` 與 `postcodes[i][j]` 是同一個鄉鎮區的名稱與區號。`utils.js` 與 `index.js` 都靠這個對齊關係查詢。

## 為什麼用 map

`countries.map(callback)` 對 `countries` 的每個元素各執行一次 callback，並把回傳值依序收進一個新陣列。第 408 行的 callback 回傳的是「某縣市底下的鄉鎮區名稱陣列」，所以結果是陣列的陣列，外層長度等於縣市數量。

| 寫法 | 回傳 | 適不適合 |
|---|---|---|
| `countries.map(...)` | 新陣列，每格是一個縣市的鄉鎮區陣列 | 適合，要的就是這個結構 |
| `countries.forEach(...)` | `undefined` | 不適合，callback 的結果不會被收集 |

## callback 的三個參數

| 參數 | 值 | 說明 |
|---|---|---|
| `v` | `countries[i]` 的縣市名稱 | 本段沒有使用 |
| `i` | 目前的 index | 用來取對應的縣市 |
| `array` | 就是 `countries` 本身 | 與 `v` 相同，用 `array[i]` 等於 `v` |

第 408–410 行的 `data[array[i]]` 等同於 `data[v]`。callback 可以簡化為 `(c) => Object.getOwnPropertyNames(data[c])`。本次未修改程式碼，只記錄這個寫法。

## 注意事項

| 項目 | 說明 |
|---|---|
| 三個陣列依賴同一個順序 | `countries` 的順序由 `Object.getOwnPropertyNames(data)` 決定，`townships` 與 `postcodes` 都以它為基準。改 `data` 的 key 順序，三者會一起變，因為都從同一處產生。 |
| `Object.getOwnPropertyNames` 與 `Object.values` 各自取哪個順序 | 第 408 行取 key 名稱，第 411 行取 value。兩者都從同一個物件的同一組 key 出發，所以索引仍對齊。 |

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| `Array.prototype.map` 回傳新陣列、callback 的參數 | [MDN: Array.prototype.map](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/map) | 搜尋摘要查證，2026-12-04；未逐字核對原文 |
| `Object.getOwnPropertyNames` 的回傳順序 | [MDN（西班牙文）：Object.getOwnPropertyNames](https://developer.mozilla.org/es/docs/Web/JavaScript/Referencia/Objetos_globales/Object/getOwnPropertyNames) | 只查到次要來源摘要，順序規則未取得 ECMA-262 原文。⚠️ 待換成 ECMA-262 的 `OrdinaryOwnPropertyKeys` 條文 |
