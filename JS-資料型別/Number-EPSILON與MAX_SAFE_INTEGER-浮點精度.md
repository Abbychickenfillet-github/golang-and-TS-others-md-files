---
title: Number.EPSILON 與 MAX_SAFE_INTEGER——浮點精度
type: topic-note
source: Gemini
tags: [gemini, javascript, number, 浮點數]
sources:
  - https://gemini.google.com/app/0ce808d067f0ff9c
updated: 2026-11-22
---
# Number.EPSILON 與 MAX_SAFE_INTEGER——浮點精度

本篇重點 a–d，共 4 個。

## 重點整理

(a) <mark style="background: #ADCCFFA6;">Number.EPSILON</mark>：1 與「大於 1 的最小可表示數」之間的差，即雙精度浮點數（IEEE 754 binary64）在 1 附近的最小間隔，值為 2^-52。電腦用有限位數存小數，運算結果的差距小於此間隔就會產生捨入誤差。

(b) <mark style="background: #FFF3A3A6;">Number.MAX_SAFE_INTEGER = 2^53 - 1</mark> = 9007199254740991，共 16 位數（約 9007 兆）。在此範圍內所有整數都能精確表示。

(c) 十六進位轉二進位：每個 hex 位對應 4 個 bit，5 → 0101，C(=12) → 1100。

(d) 相關筆記：[[backend/Session-Token-Cookie-認證系列/延伸/SHA-256補位公式與HMAC兩層雜湊-64與32bytes]]，同一段對話最後追問了 HMAC 為何輸出 32 bytes（SHA-256 輸出固定 256 bit = 32 bytes，與輸入長度無關），此處為位元與進位換算的前置觀念。

## 各對話來源

### 機器 Epsilon 解析（2026-11-22）— https://gemini.google.com/app/0ce808d067f0ff9c

使用者：Number.EPSILON 說是介於 1 和大於 1 的最小值之可表示的差是什麼意思？
Gemini：浮點數能精確表達的最小精度單位，小於此就會捨入誤差。
使用者：最大的安全數字是 2 的 53 次方減 1 嗎？ Gemini：是，雙精度下最大安全整數。
使用者：它是幾位數？ Gemini：約九百零七兆，十六位數。
使用者：16 進位 5 是 0101？C 是 1100？ Gemini：皆正確。
使用者：K 補足到 64 bytes 後與 0x36 XOR，再接 message，丟進 SHA-256 為何得到 32 bytes？ Gemini：SHA-256 輸出固定 256 bit = 32 bytes，與輸入長度無關；HMAC 靠兩層雜湊結合金鑰與訊息。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| Number.EPSILON / MAX_SAFE_INTEGER | [MDN Number.EPSILON](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Number/EPSILON) | 規格值 2^-52、2^53-1，ECMAScript 長期穩定（Gemini 對話 2026-11-22，未另行重新查證） |
