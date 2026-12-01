---
title: Google 登入 — Firebase 與 OAuth 差異、CLI、next-one 決策
type: note
tags: [auth, google, firebase, oauth, cli, next-one, calendar]
updated: 2026-11-21
---

# Google 登入 — Firebase 與 OAuth 差異、CLI、next-one 決策

> 先讀：[[7-OAuth2-四角色-權杖-授權流程]]
> 對照：[[13-OAuth與RESTful-Firebase登入-彈窗vs重定向]]、[[14-GOOGLE_OAUTH_SETUP]]（futuresign 後端授權碼流程）、[[6-next-one-jwt-session-review]]
> GitHub issue：next-one-time-tracker #14

## 1. 決策

1. next-one 要用 **Google OAuth 授權碼流程（伺服器端）**，不用 Firebase 的 Google provider。
2. 原因：要存取使用者的 Google Calendar，需要 **refresh token**。Firebase 彈窗登入只拿得到約 1 小時的短效 access token。
3. 一條 OAuth 流程同時完成登入與行事曆授權，不需要 Firebase。

## 2. 三個指令／做法的差別

| | `firebase init auth` + `firebase deploy --only auth` | `gcloud alpha firebase auth providers enable` | Google Cloud console 建 OAuth client ID |
|---|---|---|---|
| 屬於 | Firebase CLI | Google Cloud CLI（gcloud） | 網頁 console，無 CLI |
| 做什麼 | 開啟 Firebase 專案的 Google 登入 | 同左 | 建立自己的 OAuth 憑證（client ID + secret） |
| 設定存在哪 | 專案的 `firebase.json`（`auth` 區塊），可進 git | 一次性指令，不留檔案 | Google Cloud 專案 |
| 使用者登入走誰 | Firebase SDK，發 Firebase ID token | 同左 | 自己的伺服器，直接和 Google 交換 token |
| 能拿 refresh token | 否（彈窗流程） | 否 | 是 |
| 狀態 | 正式 | alpha，語法可能變 | 正式 |

1. 前兩欄是**同一件事的兩種下法**：都是開啟 Firebase 的 Google 登入。差在 Firebase CLI 把設定寫成檔案，gcloud 是下一次指令。
2. 第三欄是**另一條路線**，不經過 Firebase。next-one 選這條，所以前兩欄用不到。
3. 第三欄沒有 CLI：OAuth consent screen 與 client ID 只能在 console 手動建。

## 3. next-one 現況與漏洞

| 層 | 檔案 | 狀態 |
|---|---|---|
| 前端 | `app/user/_hooks/use-firebase/index.js` | `signInWithPopup`，取 `providerData[0]` |
| API | `app/(api)/api/auth/google/login/route.js` | 收前端 body 就核發 3 天 JWT |
| 服務 | `services/google.service.js` | 用 email／`googleUid` 查人、合併或新建 |
| DB | `prisma/schema.prisma` | `googleUid` 已有 |

1. API 只檢查型別，沒有驗證資料來自 Google，任何人送別人的 email 就能拿到那個人的 session。
2. 改成 OAuth 後，`uid`、`email` 一律從伺服器驗證過的 `id_token` 取，不信任前端。

## 4. OAuth 實作步驟

1. Google Cloud console 建立 OAuth client ID（Web），填授權的重新導向 URI（localhost 與正式網域）。
2. `GET /api/auth/google/login`：用 `google-auth-library` 的 `generateAuthUrl` 導向 Google，帶 `access_type=offline`、`prompt=consent`、`state`。
3. `GET /api/auth/google/callback`：驗 `state`、用 `code` 換 token、驗 `id_token`、取 `sub` 與 email、upsert 使用者、呼叫現有 `createSession`。
4. refresh token 加密存 DB，呼叫 Calendar API 時換新的 access token。
5. 分兩階段授權：登入只要 `openid email profile`，使用者按「連結 Google 行事曆」時再要 calendar scope。

## 5. 費用

| 項目 | 費用 |
|---|---|
| Google OAuth 登入 | 免費 |
| Google Calendar API | 免費，有請求配額 |
| Firebase Auth（若用） | Tier 1 登入方式每月 5 萬 MAU 內免費；免費方案每日活躍使用者上限約 3,000；簡訊另計 |

## 6. Calendar 的限制

1. Calendar scope 屬敏感權限，上線給一般使用者前要通過 Google OAuth 驗證。
2. 驗證前只能給測試使用者，且測試狀態下 refresh token 約 7 天失效。

## 7. Firebase 其他產品（next-one 目前不需要）

next-one 的資料在 PostgreSQL（Prisma），不用下面三個。這三個的 Security Rules 用 `request.auth.uid` 限制使用者只能存取自己的資料，是給「前端直接連資料庫」的架構用的。

| 產品 | 用途 | 文件 |
|---|---|---|
| Cloud Firestore | 文件型資料庫 | [firebase.google.com/docs/firestore](https://firebase.google.com/docs/firestore) |
| Realtime Database | 即時同步的 JSON 樹資料庫 | [firebase.google.com/docs/database](https://firebase.google.com/docs/database) |
| Cloud Storage | 檔案儲存（圖片、影片） | [firebase.google.com/docs/storage](https://firebase.google.com/docs/storage) |

## 8. 實作紀錄 2026-11-21（Google Cloud console）

### 8-1. 和前面的 Firebase console／CLI 是同一件事嗎

1. 不是。這次做的是 Google Cloud console，對應第 2 節表格的**第三欄**（自己建 OAuth client ID）。
2. 第一、二欄（Firebase console 啟用 Google、`firebase init auth`、`gcloud alpha firebase auth providers enable`）這次沒做，之後也用不到。
3. Firebase 專案本身也是 Google Cloud 專案，所以網站同樣是 console.cloud.google.com，但設定的是 OAuth，不是 Firebase Auth。

### 8-2. gcloud 指令的兩個範例（官方文件截圖）

![gcloud alpha firebase auth providers enable 官方文件的兩個範例：上方 new brand 用 display-name 與 support-email，下方 existing OAuth client 用 client-id 與 client-secret，圖上有使用者標註的兩個疑問](../../obsidian-attachment/Google-OAuth%E8%A8%AD%E5%AE%9A-2026-11-21/01-gcloud%E6%8C%87%E4%BB%A4%E7%AF%84%E4%BE%8B-%E4%BD%BF%E7%94%A8%E8%80%85%E6%A8%99%E8%A8%BB-2026-11-21.png)

| | 範例一 new brand | 範例二 existing OAuth client |
|---|---|---|
| OAuth 用戶端誰建 | Firebase 自動建 | 自己先在 console 建好 |
| 要給的參數 | `--display-name`、`--support-email` | `--client-id`、`--client-secret` |

### 8-3. 參數從哪取得

| 參數 | 來源 |
|---|---|
| `--display-name` | 自己取，就是同意畫面的「應用程式名稱」 |
| `--support-email` | 自己填，就是同意畫面的「使用者支援電子郵件」 |
| `--client-id`、`--client-secret` | 憑證頁／用戶端頁建立「網頁應用程式」後顯示 |
| 重新導向 URI | 同一個用戶端的「已授權的重新導向 URI」 |
| `--app` | Firebase 專案設定的應用程式 ID（走 Firebase 路線才需要） |

next-one 走 OAuth 路線，只需要後三列。

### 8-4. 重新導向 URI 是什麼

1. 使用者在 Google 同意授權後，Google 把瀏覽器送回你網站的某個網址，並帶一個 `code`。這個網址就是重新導向 URI。
2. Google 只會把 `code` 送到事先登記的網址，沒登記會報 `redirect_uri_mismatch`。
3. 登記的值必須和程式碼傳給 Google 的 `redirect_uri` 一字不差（`http`／`https`、port、結尾斜線）。
4. next-one 要登記兩筆：
   a. `http://localhost:3001/api/auth/google/callback`
   b. `https://next-one-time-tracker.vercel.app/api/auth/google/callback`
5. 「已授權的 JavaScript 來源」不用填，因為走的是伺服器端流程。

> 🔁 複習：Google 把瀏覽器導回 `/api/auth/google/callback` 時，發起的頁面在 accounts.google.com，目標是 next-one，這是跨站請求，也是頂層導航的 GET。如果 `state` 存在 cookie，這顆 cookie 要用 `SameSite=Lax`，設成 Strict 時這一下不帶，callback 驗 `state` 會失敗。見 [[2-Cookie隔離邊界與跨站請求安全-Origin-SameSite-CSRF-Token與Bearer]] 第三節。

### 8-5. 操作過程與截圖

專案：console 上選的是名稱 `timelog` 的專案，和 `firebase-config.js` 裡的 Firebase 專案不同；走 OAuth 路線用哪個專案都行，只要 client ID 與 secret 取自同一個專案。

**a. 走錯的地方：IAM（服務帳戶權限）**

![Google Cloud 的 IAM 編輯服務帳戶存取權畫面，紅框標示這是服務帳戶權限，不是填網域的地方，應按取消離開](../../obsidian-attachment/Google-OAuth%E8%A8%AD%E5%AE%9A-2026-11-21/02-IAM%E5%AD%98%E5%8F%96%E6%AC%8A-%E8%B5%B0%E9%8C%AF%E7%9A%84%E5%9C%B0%E6%96%B9-2026-11-21.png)

1. 填網域不在 IAM。這個畫面是編輯服務帳戶的角色，按「取消」離開。

**b. 憑證頁：要先設定同意畫面**

![Google Cloud 憑證頁：紅框 1 是黃色橫幅的設定同意畫面按鈕，紅框 2 是空的 OAuth 2.0 用戶端 ID 列表，需先設定同意畫面才能建立用戶端](../../obsidian-attachment/Google-OAuth%E8%A8%AD%E5%AE%9A-2026-11-21/03-%E6%86%91%E8%AD%89%E9%A0%81-%E8%A6%81%E5%85%88%E8%A8%AD%E5%AE%9A%E5%90%8C%E6%84%8F%E7%95%AB%E9%9D%A2-2026-11-21.png)

1. 「OAuth 2.0 用戶端 ID」是空的，因為還沒設定同意畫面。
2. 按黃色橫幅的「設定同意畫面」，填應用程式名稱（`TimeLog`）與支援信箱，對象選「外部」。
3. 完成後出現「OAuth 設定建立完成」。

**c. 品牌頁：授權網域**

![Google Auth Platform 品牌頁：紅框 1 是應用程式首頁欄位，紅框 2 是紅字缺少網域，需要在授權網域新增該網域](../../obsidian-attachment/Google-OAuth%E8%A8%AD%E5%AE%9A-2026-11-21/04-%E5%93%81%E7%89%8C%E9%A0%81-%E6%8E%88%E6%AC%8A%E7%B6%B2%E5%9F%9F%E7%BC%BA%E5%B0%91-2026-11-21.png)

1. 應用程式首頁填 `https://next-one-time-tracker.vercel.app/`。
2. 首頁的網域必須登記在「授權網域」，紅字「缺少網域」就是在提醒。往下到「授權網域」新增 `next-one-time-tracker.vercel.app`（不加 `https://`、不加結尾斜線）。
3. 隱私權政策與服務條款連結現在可不填，申請驗證時才必填。

**d. 目標對象頁：新增測試使用者**

![Google Auth Platform 目標對象頁：1 左側選目標對象，2 測試使用者的 Add users，3 填入測試用 Google 信箱，4 按儲存](../../obsidian-attachment/Google-OAuth%E8%A8%AD%E5%AE%9A-2026-11-21/05-%E7%9B%AE%E6%A8%99%E5%B0%8D%E8%B1%A1-%E6%96%B0%E5%A2%9E%E6%B8%AC%E8%A9%A6%E4%BD%BF%E7%94%A8%E8%80%85-2026-11-21.png)

1. 狀態是「測試中」時，只有「測試使用者」名單上的人能授權，上限 100 位。
2. 左側選「目標對象」→ 測試使用者 → Add users → 填自己的 Google 信箱 → 儲存。

### 8-6. 進度

| 步驟 | 狀態 |
|---|---|
| 同意畫面建立 | 完成（出現「OAuth 設定建立完成」） |
| 品牌：首頁與授權網域 | 出現「已儲存品牌宣傳變更」，授權網域是否已加入未確認 |
| 目標對象：測試使用者 | 截圖時信箱已輸入，是否已按儲存未確認 |
| 資料存取權：openid、email、profile | 未做 |
| 用戶端：建立網頁應用程式並填兩筆重新導向 URI | 未做 |
| client ID、secret 放進 `.env` 與 Vercel 環境變數 | 未做 |

### 8-7. 待處理

1. console 上方有「系統偵測到您的一項專案可能違反《使用限制政策》」橫幅，尚未查看原因。
2. 截圖裡的個人信箱與服務帳戶信箱已用黑框遮蔽（筆記網站會公開發布）。

## 資料來源（查證時間 2026-11-21）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| Firebase CLI 設定驗證供應商 | [Configure Authentication providers using the Firebase CLI](https://firebase.google.com/docs/auth/configure-providers-cli) | 官方文件 |
| gcloud 啟用 Google 登入 | [gcloud alpha firebase auth providers enable](https://docs.cloud.google.com/sdk/gcloud/reference/alpha/firebase/auth/providers/enable) | alpha |
| 驗證 ID token | [Verify ID Tokens](https://firebase.google.com/docs/auth/admin/verify-id-tokens) | 官方文件 |
| 定價 | [Identity Platform pricing](https://cloud.google.com/identity-platform/pricing) | 官方定價頁 |

未查證：測試狀態 refresh token 7 天失效、Calendar 敏感 scope 的驗證流程，實作前對照 Google 官方文件。


### 追加 2026-11-21：Firebase Authorized domains 的位置

Firebase Console → 左側 Build → Authentication → 上方 Settings 分頁 → Authorized domains → Add domain。預設清單有 `localhost` 與 `<專案>.firebaseapp.com`。若在 GCP Console 找不到 Firebase 選單，直接開 [Firebase Console](https://console.firebase.google.com/) 用同一個 Google 帳號進專案較快。

> Gemini 無法即時開網頁截圖，路徑依官方介面描述，介面可能改版，整理日 2026-11-21，來源 https://gemini.google.com/app/509ccd39599367d5
