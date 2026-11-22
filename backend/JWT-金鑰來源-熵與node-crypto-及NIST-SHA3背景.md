---
title: JWT 金鑰來源：熵與 node:crypto，及 NIST／SHA-3 背景
type: topic-note
source: Gemini
tags: [gemini, jwt, crypto, sha-3]
sources:
  - https://gemini.google.com/app/ba7bac241fded641
  - https://gemini.google.com/app/443e3f77ac8d970c
updated: 2026-11-19
---

# JWT 金鑰來源：熵與 node:crypto，及 NIST／SHA-3 背景

本篇重點 (a)–(f)，共 6 個

## 重點整理

> [!warning] ⚠️ 本篇 ba7bac 對話在頁面上為懶載入，僅讀到後半段問答；前段（5 回合）內容未取得，待下次補。

**(a) <mark style="background: #FFF3A3A6;">JWT 流程：發行者（Issuer）用私鑰簽章，接收者（驗證方）用對應公鑰驗章</mark>**

簽章對象是 JWT 的 header 與 payload，驗證成功即確認來源是該發行者且內容未被竄改。

**(b) <mark style="background: #ADCCFFA6;">接收者用的公鑰，就是與發行者私鑰成對、由發行者產生並公開提供的那把</mark>**

常見做法是發行者公開公鑰（例如 JWKS 端點）。

**(c) <mark style="background: #ADCCFFA6;">私鑰由熵（Entropy）產生</mark>**

node:crypto 的 `generateKeyPairSync` 底層向作業系統 CSPRNG（密碼學安全偽隨機數產生器）取高熵亂數作種子算出私鑰，再由私鑰推導公鑰；隨機性越高越難猜測或暴力破解。

```javascript
const { generateKeyPairSync } = require("node:crypto");
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
```

**(d) <mark style="background: #ADCCFFA6;">NIST 全名為 National Institute of Standards and Technology（美國國家標準與技術研究院）</mark>**

隸屬美國商務部的非監管機構。

**(e) <mark style="background: #ADCCFFA6;">SHA-3 的「3」代表第三代 Secure Hash Algorithm</mark>**

前兩代是 SHA-1 與 SHA-2（FIPS 180-4）。SHA-3 以 KECCAK 的海綿結構（sponge construction）為基礎，設計不同於 SHA-1／SHA-2 的 Merkle–Damgård 結構。

**(f) <mark style="background: #FFB8EBA6;">與既有筆記的關聯</mark>**

簽章演算法 HS／RS／ES256 與驗章流程見 [[JWT-簽章-HS-RS-ES256-與驗章流程]]（本篇補充金鑰來源與雜湊標準的背景）。

## 自我測驗（填空與申論）

- 問：JWT 誰簽章、誰驗章？
  - 答：發行者用私鑰簽，接收者用配對公鑰驗。
- 問：私鑰靠什麼生成？
  - 答：CSPRNG 提供的高熵亂數。
- 問：SHA-3 的 3 是什麼意思？
  - 答：第三代 SHA 家族，基於 KECCAK 海綿結構。

## 是非題

- 驗證 JWT 簽章要用發行者的私鑰。（答案：✕）— 用公鑰驗；私鑰只有發行者持有。
- SHA-3 與 SHA-2 同樣採 Merkle–Damgård 結構。（答案：✕）— SHA-3 用海綿結構。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| node:crypto generateKeyPairSync | https://nodejs.org/api/crypto.html | Gemini 引述；未重新抓取；2026-11-19 |
| SHA-3 標準 FIPS 202 | https://csrc.nist.gov/pubs/fips/202/final | NIST；未重新抓取；2026-11-19 |
| 公鑰格式說明 | https://gemini.google.com/app/ba7bac241fded641 | 2026-11-19 部分擷取 |
| NIST and SHA-3 | https://gemini.google.com/app/443e3f77ac8d970c | 2026-11-19 擷取 |

### 公鑰格式說明

https://gemini.google.com/app/ba7bac241fded641

### NIST and SHA-3

https://gemini.google.com/app/443e3f77ac8d970c
