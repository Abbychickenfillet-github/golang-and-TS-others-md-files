---
title: "LINE 登入驗證測試 複習清單"
---

# LINE 登入驗證測試 複習清單

對應 next-one 的 commit `18122a7`：LINE 登入的 id_token 與 nonce 驗證失敗必須中止登入，新增 9 項測試。

## 1. 要看的檔案

| 檔案 | 看什麼 |
|---|---|
| `lib/line-login.js` 第 122–186 行 `callback` | 驗證的 4 道關卡與 `finally` |
| `test/line-login-callback.test.js` | 9 項測試，以及它用假的取代了哪些東西 |
| commit `18122a7` | 舊版問題：`catch` 裡只寫 `Promise.reject` 沒有 `throw`，驗證失敗仍回傳 token |

執行：`npm test -- test/line-login-callback.test.js`。2026-11-23 實際執行結果：1 個檔案、9 項全部通過。

## 2. 9 項測試對照程式碼

| # | 測試 | 對應 `callback` 的位置 | 預期錯誤訊息 | 有檢查暫存被刪嗎 |
|---|---|---|---|---|
| 1 | 全部正確 | 回傳 `token_response` | 無，`id_token.sub` 為 `U123` | 有 |
| 2 | id token 簽名錯誤 | `jwt.verify` 的 `catch`（第 163 行） | `Verification of id token failed.` | 有 |
| 3 | `aud` 不符 | `jwt.verify` 的 `audience` | 同上 | 沒有 |
| 4 | `nonce` 不符 | 第 171–176 行 | `Nonce does not match.` | 有 |
| 5 | `nonce` 缺少 | 第 172 行 `typeof … !== 'string'` | 同上 | 沒有 |
| 6 | 回應沒有 id token | 第 148 行 | `Missing id token` | 沒有 |
| 7 | LINE 回錯（沒有 access_token） | 第 142 行 | `Failed to issue access token.` | 沒有 |
| 8 | `state` 不符 | 第 132–137 行，且 `issueAccessToken` 沒被呼叫 | `State does not match.` | 有 |
| 9 | 沒有 `LINE_LOGIN` 暫存 | 第 128 行，且 `issueAccessToken` 沒被呼叫 | `Login session not found.` | 沒有 |

## 3. 建議的看法順序

1. 先跑測試，確認 9 項是綠的。
2. 對著第 2 節的表，一項一項從 `callback` 由上往下找「這項測試會踩到哪一行」。
3. 看測試用了哪些假的：`iron-session` 換成記憶體的 `store`，`issueAccessToken` 換成直接回傳假回應。意思是**真的打 LINE、真的寫 cookie 這兩段沒有被測到**。
4. 做一次破壞測試：把第 175 行的 `throw` 暫時註解掉，跑測試，應該有測試變紅（至少 #4）。確認測試真的會擋下壞掉的程式，再還原。
5. 讀 `finally`：不論成功失敗都 `deleteSession('LINE_LOGIN')`，所以 state 與 nonce 只能用一次。

## 4. 沒被測到的地方（依程式碼推論）

| 情境 | 程式碼已處理嗎 | 有測試嗎 |
|---|---|---|
| `iss` 不符 | 有（`issuer: 'https://access.line.me'`） | 沒有 |
| token 已過期 | 有（`jwt.verify` 會檢查 `exp`） | 沒有 |
| 演算法不是 HS256 | 有（`algorithms: ['HS256']`） | 沒有 |
| `verify_id_token` 設成 `false` | 會跳過整段驗證 | 沒有 |
| `state` 不是字串 | 有（第 133 行 `typeof`） | 沒有 |

這些是我讀程式碼得到的缺口，要不要補測試是你決定。

## 5. 要能講清楚的觀念

| 名詞 | 防什麼 | 在哪裡驗 |
|---|---|---|
| `state` | 防 CSRF：確認回來的請求是自己發起的那一次 | 第 132 行，跟暫存比對 |
| `nonce` | 防 id token 被重放：這顆 token 只屬於這次登入 | 第 171 行，跟 token 內的 `nonce` 比對 |
| id token 簽章 | 防內容被改，LINE 用 channel secret 以 HS256 簽 | 第 154 行 `jwt.verify` |

關聯：[[登入功能-面試講解]]、[[4-jwt-signing-algorithms-and-access-refresh-flow]]。

## 資料來源（含查證時間）

| 主題 | 來源 | 時間 |
|---|---|---|
| 測試內容與結果 | 本機 `test/line-login-callback.test.js`，`npm test` 實際執行 | 2026-11-23 |
| 驗證邏輯 | 本機 `lib/line-login.js` | 2026-11-23 |
| 舊版問題與變更內容 | 本機 `git show 18122a7` | 2026-11-23 |
| `state`、`nonce` 的用途 | 依 OpenID Connect 一般知識整理，未重讀規格 ⚠ | 2026-11-23 |
