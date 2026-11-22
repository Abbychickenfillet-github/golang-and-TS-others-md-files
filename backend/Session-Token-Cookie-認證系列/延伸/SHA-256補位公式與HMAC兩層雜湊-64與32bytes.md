---
title: SHA-256 補位公式與 HMAC 兩層雜湊：64 bytes 區塊與 32 bytes 摘要
type: topic-note
source: Gemini
tags: [gemini, crypto, sha-256, hmac, jwt]
sources:
  - https://gemini.google.com/app/022efa63ab7d6656
updated: 2026-11-21
---

# SHA-256 補位公式與 HMAC 兩層雜湊：64 bytes 區塊與 32 bytes 摘要

本篇重點 (a)–(g)，共 7 個

## 重點整理

場景：Abby 對照 HMAC 拆解筆記，卡在補位公式與 64、32 bytes 的差異。

**(a) <mark style="background: #FFF3A3A6;">SHA-256 補位目的：把輸入湊成 512 bits 的整數倍，並在尾端寫入原文長度 L</mark>**

最後一塊結構：`[原文 L bits] + [1 個 1 bit] + [k 個 0 bits] + [64 bits 的 L]`，前三段必須剛好湊滿 512 − 64 = 448 bits。

寫入長度可避免不同長度的輸入補完後撞在一起。

**(b) <mark style="background: #ADCCFFA6;">公式 `k = (448 − (L + 1)) mod 512` 逐項意義</mark>**

`L + 1`：原文加上必補的 1 個 1 bit（位元組層面是 `0x80`）。

`448 − (L + 1)`：還差幾 bit 才到 448 的位置。

`mod 512`：原文超過 448 bits 時差值會是負數，取餘數後繞到下一塊的 448 位置。

```text
"abc" L = 24
k = (448 - 25) mod 512 = 423
24 + 1 + 423 + 64 = 512 bits（剛好 1 塊，64 bytes）
```

**(c) <mark style="background: #FFF3A3A6;">HMAC-SHA256(secret, message) 展開式</mark>**

`SHA-256( (K' ⊕ opad) ‖ SHA-256( (K' ⊕ ipad) ‖ message ) )`，等號左邊是呼叫名稱，右邊是實際算法。

Node.js 的 `crypto.createHmac('sha256', secret).update(message)` 底層就是跑這套兩層運算，依據 RFC 2104。

**(d) <mark style="background: #BBFABBA6;">內層先算：k_in ‖ message 丟進 SHA-256 得 32 bytes 的 inner</mark>**

`k_in = K' ⊕ ipad`（ipad 為 64 個 `0x36`），長度 64 bytes。

**(e) <mark style="background: #BBFABBA6;">外層再算：k_out ‖ inner 丟進 SHA-256 得最終 32 bytes 的 HMAC</mark>**

`k_out = K' ⊕ opad`（opad 為 64 個 `0x5C`），長度 64 bytes。

是各自串接完各跑一次 SHA-256，共兩次雜湊。

**(f) <mark style="background: #FFF3A3A6;">64 bytes 是 SHA-256 的區塊大小（輸入切塊基準），32 bytes 是摘要長度（輸出）</mark>**

K'、ipad、opad、k_in、k_out 都是 64 bytes，讓 k_in 剛好占滿第 1 個區塊，message 從第 2 塊開始算。

inner 與最終 HMAC 都是 32 bytes（256/8），Base64url 編碼後為 43 個字元。

**(g) <mark style="background: #ADCCFFA6;">secret 長度不限，超過 64 bytes 時先 SHA-256 壓成 32 bytes 再補 0x00 到 64 bytes</mark>**

不足 64 bytes 直接補 0x00，得到 K'。最終 HMAC 長度只取決於底層雜湊，與 secret 長度無關。

| 項目 | 長度 | 原因 |
|---|---|---|
| K'、ipad、opad、k_in、k_out | 64 bytes | SHA-256 區塊 512 bits |
| inner、最終 HMAC | 32 bytes | SHA-256 輸出 256 bits |

## 關聯筆記

- [[4-jwt-signing-algorithms-and-access-refresh-flow]]：該筆記第一節說明 HS256 就是 HMAC，本篇補上 HMAC 內部兩層雜湊的算式與長度。
- [[JWT-金鑰來源-熵與node-crypto及NIST-SHA3背景]]：同屬 JWT 金鑰與雜湊背景，SHA-3 與 SHA-256 對照。

## 自我測驗（填空與申論）

- 問：補位公式中為什麼要 mod 512？
  - 答：原文超過 448 bits 時差值為負，取餘數繞到下一塊的 448 位置。
- 問：HMAC 為什麼要跑兩次 SHA-256？
  - 答：內層對 k_in ‖ message 雜湊得 inner，外層對 k_out ‖ inner 雜湊得最終值。
- 問："abc" 要補幾個 0？
  - 答：423 個。

## 是非題

- HMAC-SHA256 的輸出是 64 bytes。（✕）輸出是 32 bytes，64 bytes 是區塊大小。
- ipad 是 64 個 0x36，opad 是 64 個 0x5C。（○）RFC 2104 定義。
- secret 一定要剛好 32 bytes。（✕）任意長度，超過 64 bytes 先壓縮。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| HMAC 定義 | https://datatracker.ietf.org/doc/html/rfc2104 | RFC 2104（1997-02），Gemini 引用，未重新抓取，整理日 2026-11-21 |
| SHA-256 補位規則 | https://csrc.nist.gov/pubs/fips/180-4/upd1/final | FIPS 180-4（2015-08），未重新抓取，整理日 2026-11-21 |
| Gemini 對話 | https://gemini.google.com/app/022efa63ab7d6656 | 2026-11-21 擷取（對話標題「質數乘積難題」與內容不符，內容為 SHA-256 與 HMAC） |

## 各對話來源

**質數乘積難題（實為 SHA-256 補位與 HMAC，2026-11-21 擷取）**　https://gemini.google.com/app/022efa63ab7d6656

Abby 反白看不懂補位公式 → 理解 HMAC 展開式 → 追問串接順序與 64、32 bytes。Gemini 內容與 RFC 2104 一致，未發現錯誤。
