---
title: "2026-11-30-next-one-登入與RefreshToken重要問題"
---

# next-one 登入與 Refresh Token：重要問題紀錄（2026-11-30）

程式在 next-one 的分支 `feat/refresh-token`（3 個 commit：`6bf55b0`、`d107a3c`、`b25c8e3`），**尚未 push、尚未合併**。Google 日曆「Claude 工作日誌」2026-11-30 有同一份摘要。設計背景見 [[4-refresh-token-add-to-next-one]]。

## 重要問題一覽

| Issue | 問題 | 影響 | 狀態 | 下一步 |
|---|---|---|---|---|
| #22 | 元件與 store 直接用 `fetch` 呼叫 `/api` | Access Token 縮短為 15 分鐘後，這些呼叫過期時不會自動換發，儲存、收藏、上傳會失敗 | 未處理，**部署前必做** | 把 `fetchWithRefresh` 移到 `lib/auth-refresh.js` 並 export，各處 `fetch(` 改用它 |
| #21 | Google／LINE 登入服務層仍用舊 schema（`username`、`profile`、`emailValidated`） | 新使用者建立失敗；LINE 登出用 `userId` 查 `lineUid` 欄位；Google 路由沒驗證 id_token（#14） | 已寫計畫 | 依 #21 計畫；Google 與 #14 合併處理，之前先停用路由 |
| #20 | 前端用 `document.cookie` 判斷 httpOnly 的 `ACCESS_TOKEN` | 重新整理後 `isAuth` 消失 | 程式已改（`d107a3c`），**尚未在瀏覽器驗證** | 手動驗證；更正 `docs/14` Q5、`docs/12` 第 109–112 行 |
| #5 | Access Token ＋ Refresh Token 雙 token | 縮短被偷後的可用時間，並能撤銷 | 已實作，尚未部署 | 見下方部署前檢查 |

## 部署前檢查

| 順序 | 動作 | 注意 |
|---|---|---|
| 1 | 在 Supabase 的 SQL Editor 執行 `prisma/migrations/20261130000000_add_refresh_token/migration.sql` | 不要跑 `prisma migrate dev`：`prisma/migrations` 只有過時的 `0_init`，與實際資料庫有落差 |
| 2 | `npx prisma generate` | 沒做的話登入寫入 `RefreshToken` 會失敗 |
| 3 | 處理 #22 | 否則 15 分鐘後直接用 `fetch` 的操作會收到 401 |
| 4 | 手動驗證 | 登入後 DevTools → Application → Cookies 有 `ACCESS_TOKEN` 與 `REFRESH_TOKEN`；過期後自動換發；登出後資料庫 `revoked_at` 有值 |
| 5 | 告知使用者重新登入一次 | 舊的 3 天 token 到期前仍可用，到期後沒有 Refresh Token 可換 |

## 待決定

| 問題 | 選項 | 說明 |
|---|---|---|
| Refresh Token cookie 的 `path` | `/api`（現況）或 `/api/auth` | 前端登出走 `/api/auth/local/logout`，收緊到 `/api/auth` 仍收得到；RFC 6749 說 refresh token 只給授權伺服器，所以收緊較符合 |
| 清理過期的 `RefreshToken` | 加一支排程，刪 `expires_at` 已過的列 | 見下方「為什麼要清理」 |

## 今天釐清的觀念

### 為什麼 Refresh Token 要定期清理

| 事實 | 說明 |
|---|---|
| 資料表只增不減 | 每次登入新增一列，每次換發（輪替）再新增一列，舊的只標記 `revoked_at`、不刪除。估算：活躍使用者每 15 分鐘換發一次，一天最多約 96 列 |
| 過期的列沒有用處 | `expires_at` 已過的 token 不可能再換發，留著只占空間、拖慢索引，也一直保留 `user_agent` 這類裝置資訊 |
| 已作廢但還沒過期的列**不能刪** | 重用偵測要靠它：攻擊者拿舊 token 來換時，要查得到這一列才知道「這顆用過了」並整組作廢；刪掉就變成「查不到」，只會被當成無效而不是盜用 |
| 清理條件 | 只刪 `expires_at` 小於現在的列。`expires_at` 已經建了索引 |

### 什麼時候用 `SameSite` 的哪個值

| 值 | 適合的 cookie | 本專案 |
|---|---|---|
| `Strict` | 只給「自己網站的頁面發出的請求」用，而且從外站連結點進來的那一個請求不需要它 | `REFRESH_TOKEN`：只有 `/api/auth/refresh` 與登出會用，都是自家 JS 發的 |
| `Lax` | 一般登入 cookie：外站導回你網站的 GET（點連結、第三方導回）仍保留登入狀態，同時擋掉跨站的 POST、`fetch`、`<img>` | `ACCESS_TOKEN`：沿用 `Lax`。若導回後是由自家頁面再發 API，其實 `Strict` 也能運作；是否有流程真的需要 `Lax`，我沒有逐一確認 |
| `None` | cookie 本來就要在跨站情境收到：嵌入第三方 iframe、前端與 API 在不同 site 的 `fetch` | 本專案沒有，且必須同時設 `Secure` |

### `httpOnly` 與憑證的關係

| | `httpOnly` | X.509 憑證與 HTTPS |
|---|---|---|
| 防什麼 | 頁面上的惡意 JavaScript（XSS）讀走 cookie | 網路上有人偷看或竄改封包（中間人攻擊），並確認連到的真的是那個網域 |
| 誰執行 | 瀏覽器：不讓 JS 讀這顆 cookie | 瀏覽器：TLS 握手時驗證憑證 |
| 交集 | `Secure` 屬性要求 cookie 只走 HTTPS，而 HTTPS 需要伺服器出示 X.509 憑證，所以憑證是 `Secure` 有意義的前提 | |

「憑證」若指 token（credential），`httpOnly` 保護的就是這個憑證不被 JS 讀走。若指 X.509 憑證，兩者是不同層的保護，只透過 `Secure`、HTTPS 接在一起。見 [[X509憑證實例-GitHub憑證鏈與DV-OV-EV]]、[[15-憑證-簽章-權限三詞辨析]]。

### Authorization server 不是 CA

| | CA | Authorization server |
|---|---|---|
| 發出什麼 | X.509 憑證，證明「這個網域是這把公鑰」 | access token、refresh token，證明「使用者授權了這個 app」 |
| 例子 | Sectigo、Let's Encrypt | Google 的 OAuth 伺服器、LINE 登入服務、Auth0 |

RFC 6749：refresh token 只用於授權伺服器，不會送給資源伺服器（一般 API）。

⚠️ 更正（2026-12-01）：本篇先前把本專案的 `/api/auth/*` 列為授權伺服器的例子。它只服務自家前端，沒有 Client 註冊、授權端點與同意畫面，較精確的說法是「自家的 token 發行者」。完整對照見 [[9-授權伺服器-Authorization-Server-互動版]]。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| OAuth 2.0 授權伺服器與 refresh token 的定義 | https://www.rfc-editor.org/rfc/rfc6749 | RFC 6749，2012 年 10 月，讀取於 2026-11-30 |
| `SameSite` 三個值的行為 | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie | MDN，頁面標示 2026-09-01 修改，查證於 2026-11-30 |
| 專案 issue #5、#20、#21、#22 | Abbychickenfillet-github/next-one-time-tracker（私有倉庫） | 2026-11-30 建立或留言 |

未查證：「一天最多約 96 列」是依「每 15 分鐘換發一次」的估算，沒有實際量測；`SameSite` 欄中本專案是否有流程真的需要 `Lax`，沒有逐一確認。
