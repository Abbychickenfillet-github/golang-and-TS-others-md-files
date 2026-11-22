---
title: 嚴格相等 === 的底層：無隱式轉換與 Object.is 差異
type: topic-note
source: Gemini
tags: [gemini, javascript, equality, ecmascript]
sources:
  - https://gemini.google.com/app/eb494ce89665e1ee
updated: 2026-11-19
---

# 嚴格相等 === 的底層：無隱式轉換與 Object.is 差異

本篇重點 (a)–(e)，共 5 個

## 重點整理

**(a) <mark style="background: #FFF3A3A6;">=== 沒有任何隱式型別轉換</mark>**

規範的 IsStrictlyEqual 不呼叫 ToPrimitive／ToNumber／ToString，也不觸發 valueOf／toString；與 == 的 IsLooselyEqual 相反。

**(b) <mark style="background: #ADCCFFA6;">執行順序：先比型別，型別不同直接回傳 false</mark>**

連值都不看。例：`1 === 1n` 為 false，因為 Number 與 BigInt 是不同型別。

**(c) <mark style="background: #ADCCFFA6;">同型別的各分支規則</mark>**

| 型別 | 規則 |
|---|---|
| Undefined／Null | 同型別即 true |
| Number | 任一為 NaN 則 false；數值相等則 true；<mark style="background: #FFB8EBA6;">+0 === -0 為 true</mark>（IEEE 754 特例） |
| BigInt | 數學值相同 |
| String | UTF-16 code unit 序列逐一相同 |
| Boolean | 同為 true 或同為 false |
| Symbol | 必須是同一實例 |
| Object | <mark style="background: #FFF3A3A6;">比較參照（Heap 位址）</mark>，不比內容 |

```javascript
({a:1}) === ({a:1}); // false（兩塊 Heap）
"hello" === new String("hello"); // false（原始值 vs 物件，第一步型別就不同）
NaN === NaN; // false
Object.is(NaN, NaN); // true
Object.is(+0, -0);   // false
```

**(d) <mark style="background: #BBFABBA6;">Object.is 底層是 SameValue</mark>**

與 === 只差兩處：NaN 與 NaN 為 true，+0 與 -0 為 false。

**(e) <mark style="background: #FFB8EBA6;">自動裝箱不發生在 ===</mark>**

`"hello".length` 會暫時裝箱，但 `"hello" === new String("hello")` 不裝拆箱。

## 自我測驗（填空與申論）

- 問：=== 為何 NaN === NaN 是 false？
  - 答：IEEE 754 規定 NaN 不等於任何值，含自己。
- 問：兩個內容相同的物件用 === 比？
  - 答：false，比的是參照。

## 是非題

- === 比較時會先做型別轉換。（答案：✕）— 型別不同直接 false。
- +0 === -0 為 true。（答案：○）— IEEE 754 特例。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| Strict equality | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Strict_equality | Gemini 引用 MDN；未重新抓取；2026-11-19 |
| Object.is | https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/is | 同上 |
| 對話 | https://gemini.google.com/app/eb494ce89665e1ee | 2026-11-19 擷取 |

### 嚴格相等性解析

https://gemini.google.com/app/eb494ce89665e1ee
