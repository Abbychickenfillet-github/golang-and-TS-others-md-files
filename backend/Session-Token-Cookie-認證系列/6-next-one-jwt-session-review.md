# next-one JWT Session 審查（lib/jwt-session.js）

審查日期：2026-10-30
相關筆記：[[1-JWT_TOKEN_EXPLANATION]]、[[3-Session與JWT-有狀態與無狀態驗證-過期機制與Base64url]]、[[1-Cookie-與-Session]]

## 做對的

| 項目 | 說明 |
|---|---|
| 套件 | `jose`，維護中，Edge runtime 也能跑 |
| 驗證 | `jwtVerify` 明確指定 `algorithms: ['HS256']`，擋掉 `alg: none` 與演算法混淆 |
| Cookie | `httpOnly`，JS 讀不到，擋 XSS 偷 token |
| 隔離 | `import 'server-only'`，不會被打包進前端 |
| 期限 | 登入 3 天，有 `iat` 與 `exp` |
| 金鑰強度 | base64 32 bytes，長度足夠 |

> 🔁 複習：`sameSite: 'lax'` 的實際效果——使用者從 LINE、Email 裡的連結點進 next-one，是跨站請求，也是頂層導航的 GET，ACCESS_TOKEN 會被帶上，所以維持登入。外站頁面在背景用 fetch 打 next-one 的 `/api` 時不帶，擋掉 CSRF。見 [[2-Cookie隔離邊界與跨站請求安全-Origin-SameSite-CSRF-Token與Bearer]] 第三節。

## 問題（依嚴重度）

### P0：secret 寫死在 public repo

- `config/server.config.js` 的 `jwt.secret` 是明碼字串
- repo 是 PUBLIC，secret 從初始 commit `d6c6c8f` 就在 git history
- `.env.example` 的 `SESSION_SECRET` 填了同一組值
- 任何人可偽造 `{ userId: 任意數字 }` 的 token，直接冒充任何使用者
- 同檔案的 `ironSession.password`、`otp.secret` 也是明碼，一併外洩
- 刪檔或改 history 不能讓外洩的值恢復安全，只能換新值

處理順序：
1. 產生新 secret：`openssl rand -base64 32`
2. 放環境變數（Vercel / Zeabur / `.env.local`），程式讀 `process.env.JWT_SECRET`
3. 沒設就直接 throw，不要 fallback 到預設值
4. 舊值全部視為作廢（jwt、iron、otp 三組）
5. `.env.example` 只放佔位字串
6. 換 secret 後所有人的 token 失效，需重新登入

### P1：`updateSession` 不但沒用還有害

- 專案內沒有任何地方呼叫（只有定義）
- 舊版只延長 cookie 的 `expires`，JWT 內的 `exp` 不變，cookie 還在但 token 到期照樣驗證失敗
- `secure: false` 寫死，與 `createSession` 不一致
- 建議：刪除；要滑動過期就重新簽一顆新 token
- ✅ 2026-11-21 已改成後者：`updateSession` 驗舊 token、複製 payload 並拿掉 `iat`、`exp`、`expiresAt`，交給 `createSession` 簽新 token 並設 cookie（細節見下方「JWT 的 exp 為什麼要重簽」）

### P1：`secure` 判斷依賴 `NEXT_PUBLIC_BASE_URL`

- 該變數沒設或設錯，正式環境 cookie 會是 `secure: false`
- 改用 `process.env.NODE_ENV === 'production'`（`ironSession` 已用 `env !== 'development'`）

### P2：細節

| 項目 | 現況 | 建議 |
|---|---|---|
| 過期時間 | `createSession` 自己用 switch 換算一次，`encrypt` 又交給 jose 解析一次，兩套邏輯 | 簽完用 `decodeJwt(session).exp` 算 cookie `expires` |
| payload | 塞 `expiresAt`（Date），與 `exp` 重複 | 移除 |
| `decrypt` | 沒帶 cookie 也 `console.log('Failed to verify session')`，log 會很吵 | 先判斷 `if (!session) return null`，只在驗證失敗時記錄 |
| 回傳值 | 失敗回 `undefined`，成功回整包 `{ payload, protectedHeader }` | 統一回 payload 或 `null` |
| claims | 沒有 `iss` / `aud` | 加上，`jwtVerify` 一併驗證 |
| 註解 | `sameSite: 'lax'` 寫「最鬆散」，實際最鬆散是 `none` | 改註解 |
| 重複程式 | 約 20 個 route 各自 `cookies().get` + `decrypt` | 抽 `getSessionUserId()` helper |
| middleware | 專案沒有 `middleware.js`，保護邏輯分散在各 route | 視需求集中 |

### 無法避免的限制（JWT 本質）

- 登出只刪 cookie，被偷的 token 在 3 天內仍有效
- 要能立刻失效需黑名單或 token version（見 [[6-BLACKLIST_TOKEN_MANAGEMENT_GUIDE]]）

## 建議的 createSession 結構

```js
export async function createSession(payload, exp = '3d', cookieName = 'ACCESS_TOKEN') {
  const session = await encrypt(payload, exp)
  const { exp: expSec } = decodeJwt(session)
  const cookieStore = await cookies()

  cookieStore.set(cookieName, session, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    expires: new Date(expSec * 1000),
    path: '/',
  })
}
```

## 查證範圍

- 已讀：`lib/jwt-session.js`、`config/server.config.js`、`auth/check`、`auth/local/login`、`updateSession` 全專案搜尋、git history
- 未查證：`auth/google`、`auth/line` 登入路由的 cookie 設定、各 route 是否都有檢查 `userId` 歸屬

## jwt-session.js 呼叫點盤點(全專案,2026-11-10)

> 改名或改行為前,先看誰在用。

| 函式 | 誰在呼叫 | 筆數 |
|---|---|---|
| `createSession(payload, '3d', 'ACCESS_TOKEN')` | 三個登入路由:`auth/google/login:21`、`auth/line/callback:21`、`auth/local/login:40` | 3 |
| `deleteSession(...)` | 登出路由:`auth/line/logout`、`auth/local/logout`、`api/logout` | 3 |
| `decrypt(...)` | **約 28 個路由檔**(驗 token):`auth/check`、`auth/verify`、`timelog*`、`users/me/*`、`favorites`、`featured-shares`、`payment/line-pay/*`、`upload/*`、`step`、`ai/*` 等 | ~28 |
| `updateSession(...)` | **無人呼叫**(死碼,見上面 P1 建議刪) | 0 |
| `encrypt(...)` | **只被 `createSession` 內部用**,外部沒有直接呼叫 | 0(外部) |

⚠️ **發現一個不一致(潛在 bug)**:`app/(api)/api/payment/line-pay/request/route.js:8` 寫
`import { decrypt, signToken } from '@/lib/jwt-session'`——但 `jwt-session.js` 匯出的是 `encrypt`,**沒有 `signToken`**。
→ 這個 `signToken` 目前是 `undefined`,一旦呼叫 `signToken()` 會丟 `signToken is not a function`。要嘛把 `encrypt` 改名成 `signToken`(正解),要嘛這個 import 先改回 `encrypt`。

### 改名影響評估

a. `encrypt` → **`signToken`**:外部沒人直接呼叫 `encrypt`,所以影響只在 `jwt-session.js` 內部 ＋ 上面那個 payment route(它已經寫 `signToken` 了,改名正好對上)。**低風險**。
b. `decrypt` → `verifyToken`:會動到**約 28 個檔的 import**,影響最大,要全部一起改。
c. 動詞一定用 `sign`／`verify`(它在簽章/驗章,不是加密/解密);名詞(Token／Session／JWT)看你習慣,建議 `signToken`(跟 cookie 名 `ACCESS_TOKEN` 一致)。

## Ed25519 改造審查（2026-11-19）

環境：`jose` 5.10.0、Node（`package.json` 為 `"type": "module"`）。工具：[[17-Curve25519-Ed25519-X25519-質數2的255次方減19]]、`lib/gen-ed25519-env-key.js`。

結論：目前工作區的 `jwt-session.js` 只改了 `alg`，金鑰、驗章參數、環境變數都還是 HS256 時代的，**每次登入 `signSession` 都會丟錯**。

### 實測結果（jose 5.10.0，獨立腳本）

| 情境 | 結果 |
|---|---|
| `alg: 'Ed25519'` + `TextEncoder` 轉出的 `Uint8Array`（現況） | 失敗：`Key for the Ed25519 algorithm must be one of type KeyObject, CryptoKey, or JSON Web Key` |
| `alg: 'EdDSA'` + `Uint8Array` | 失敗，同上。Ed25519 是非對稱，不能用字串 secret |
| `alg: 'Ed25519'` 或 `alg: 'EdDSA'` + `importPKCS8` 的私鑰 | 兩種都成功，header 依序為 `{"alg":"Ed25519"}`、`{"alg":"EdDSA"}` |
| `jwtVerify(..., { algorithms: ['ed25519'] })`（現況，小寫） | 失敗：`ERR_JOSE_ALG_NOT_ALLOWED`，白名單比對區分大小寫 |
| `jwtVerify(..., { algorithms: [與 header 同一個名稱] })` + `importSPKI` 的公鑰 | 成功 |
| header 是 `Ed25519`、白名單寫 `EdDSA`（或反過來） | 失敗：`ERR_JOSE_ALG_NOT_ALLOWED` |
| `.setProtectedHeader({ ALG })`（`ALG` 是變數） | 失敗：`ERR_JWS_INVALID`，`"alg" (Algorithm) Header Parameter missing or invalid`。物件簡寫會把屬性名稱變成大寫 `ALG`，jose 找不到小寫 `alg` |

### 要改的地方（依序）

| # | 位置 | 問題 | 修法 |
|---|---|---|---|
| 1 | `signSession` 的 `.sign(encodedKey)` | 簽章要傳**私鑰**，現在傳的是 HS256 的對稱 secret | 用 `importPKCS8(pem, 'EdDSA')` 匯入私鑰再傳入 |
| 2 | `jwtVerify(session, encodedKey, …)` | 驗章要傳**公鑰** | 用 `importSPKI(pem, 'EdDSA')` 匯入公鑰 |
| 3 | `algorithms: ['ed25519']` | 小寫，與 header 的 `Ed25519` 不同字串，驗章一定被擋。`alg: 'Ed25519'` 本身沒錯：[RFC 9864](https://www.rfc-editor.org/rfc/rfc9864.html)（2025-10）把 Ed25519 登記成完整指定的名稱，舊的 `EdDSA` 被標為 Deprecated | 白名單改成 `['Ed25519']`，header 與白名單共用同一個常數 `ALG` |
| 3b | `.setProtectedHeader({ ALG })` | 物件簡寫，屬性名稱變成大寫 `ALG`（見上方實測） | 寫成 `{ alg: ALG }` |
| 4 | `config/server.config.js` 的 `jwt` | 只有 `secret`，沒有金鑰對；金鑰仍寫死在 public repo | 改讀 `process.env.JWT_PRIVATE_KEY`、`JWT_PUBLIC_KEY`，沒設就 throw |
| 5 | `.env.local`、`.env.template`、Vercel 環境變數 | 沒有 `JWT_PRIVATE_KEY`／`JWT_PUBLIC_KEY` | 跑 `node lib/gen-ed25519-env-key.js`，把兩行輸出貼進去；`.env.template` 只放佔位字串 |
| 6 | 上線後 | 舊的 HS256 token 無法用新公鑰驗章 | 所有人需重新登入一次，與 P0 換 secret 同樣影響 |
| 7 | `updateSession` | 仍是死碼，且 `secure: false` 寫死 | ✅ 2026-11-21 改成重簽新 token、走 `createSession`（cookie 設定與登入一致）；仍無人呼叫，要不要用由你決定 |
| 8 | `jwt-session.js` 檔頭 | 第 3 行與第 7 行重複 `import { SignJWT, jwtVerify } from 'jose'`，整個檔案會 SyntaxError | 刪掉第 3 行 |
| 9 | `encrypt` 與 `signSession` | 函式名稱是 `encrypt`，但 `payment/line-pay/request/route.js` 匯入並呼叫 `signSession`，會是 `undefined` | 全專案統一一個名稱（建議 `signSession`，動詞用 sign）。✅ 已改名 `signSession`，route 的匯入對得上 |
| 10 | `.sign(encodedKey)` | `encodedKey` 已刪掉，執行時 ReferenceError | 改成 `.sign(await getPrivateKey())` |
| 11 | `getPrivateKey` 內的 `toPem(serverConfig.jwt.privateKey)` | `.env` 沒設變數時值是 `undefined`，`undefined.replace` 的錯誤訊息看不出原因 | 沒值就 `throw new Error('缺少 JWT_PRIVATE_KEY')` |
| 12 | `server.config.js:99` | 註解掉的舊 `secret` 仍留著那串外洩的值 | 整行刪掉；git history 裡的值要視為作廢 |

PEM 還原：`.env` 的單行字串用 `\n` 代替換行，`.replace(/\\n/g, '\n')` 還原。實測 jose 5.10.0 兩種寫法都能匯入，保留還原是為了不同平台的環境變數編輯器行為不一致。

### 改完的骨架

```js
import 'server-only'
import { SignJWT, jwtVerify, importPKCS8, importSPKI } from 'jose'
import { serverConfig } from '@/config/server.config'

const ALG = 'Ed25519' // RFC 9864 登記的完整指定名稱（舊名稱 EdDSA 已被標為 Deprecated）

/**
 * 把 .env 單行字串（\n 代替換行）還原成多行 PEM
 * @param {string} value 環境變數的字串
 * @returns {string} 多行 PEM
 */
const toPem = (value) => value.replace(/\\n/g, '\n')

// 只匯入一次，之後共用同一個 Promise（匯入金鑰是非同步，不能放在頂層直接用）
let privateKeyPromise
let publicKeyPromise

/** 取得簽章用的私鑰（只有簽發 token 的地方用得到） */
function getPrivateKey() {
  privateKeyPromise ??= importPKCS8(toPem(serverConfig.jwt.privateKey), ALG)
  return privateKeyPromise
}

/** 取得驗章用的公鑰（所有驗 token 的地方都用這把） */
function getPublicKey() {
  publicKeyPromise ??= importSPKI(toPem(serverConfig.jwt.publicKey), ALG)
  return publicKeyPromise
}

export async function signSession(payload, exp = '3d') {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: ALG }) // header 與 verify 白名單必須同一個字串
    .setIssuedAt()
    .setExpirationTime(exp)
    .sign(await getPrivateKey())
}

export async function decrypt(session) {
  if (!session) return null // 沒帶 cookie 不必驗，也不用 log
  try {
    return await jwtVerify(session, await getPublicKey(), { algorithms: [ALG] })
  } catch (error) {
    console.log('Failed to verify session:', error.code) // 只記錯誤代碼，不記 token
    return null
  }
}
```

### 用 Ed25519 的取捨

| 項目 | HS256（原本） | EdDSA（Ed25519） |
|---|---|---|
| 簽章與驗章用的金鑰 | 同一把 secret | 私鑰簽、公鑰驗 |
| 本專案單一 Next.js 服務自簽自驗 | 足夠 | 沒有額外好處：驗章的服務與簽發的服務是同一個 |
| 好處出現的情境 | 無 | 另一個服務只需驗章時，只給它公鑰，它洩漏也無法偽造 token |
| 管理成本 | 1 個 secret | 2 個 PEM 環境變數，輸出較長（簽章 64 bytes） |

### 為什麼只有公鑰就能驗章

| 項目 | 說明 |
|---|---|
| 公鑰怎麼來的 | Ed25519 的公鑰 A 由私鑰推算出來（A = a·B，B 是曲線上固定的基準點），反推私鑰 a 要解離散對數，目前做不到 |
| 簽章做什麼 | 簽章方用私鑰 a 對 `header.payload` 算出簽章 (R, S) |
| 驗章做什麼 | 驗章方只用公鑰 A、訊息、簽章檢查等式 S·B = R + H(R, A, 訊息)·A 是否成立，式子裡沒有 a |
| 偽造為什麼困難 | 沒有 a，湊不出讓等式成立的 S，除非能解離散對數 |
| 對照 HS256 | 簽與驗是同一把 secret，誰能驗誰就能偽造 |

細節見 [[17-Curve25519-Ed25519-X25519-質數2的255次方減19]]。

### R、S、L 各是什麼

| 符號 | 是什麼 | 大小 | 出現在哪 |
|---|---|---|---|
| B | 曲線上固定的基準點，所有人共用 | 一個點 | 簽章、驗章都用 |
| a | 私鑰（32 bytes seed）經 SHA-512 展開後，前 32 bytes 處理成的整數 | 介於 0 與 L 之間 | 只在簽章方 |
| A | 公鑰，A = a·B | 32 bytes | 驗章方 |
| r | 簽章時用「seed 展開後的後 32 bytes ‖ 訊息」雜湊出的一次性整數 | 介於 0 與 L 之間 | 只在簽章時，用完即丟 |
| R | R = r·B，曲線上的點 | 32 bytes | 簽章前半，交給驗章方 |
| S | S = r + H(R, A, 訊息)·a，mod L | 32 bytes 的整數 | 簽章後半，交給驗章方 |
| L | B 的階（order） | 約 7.2×10^75 | 所有整數運算的模數 |

L 的具體值：L = 2^252 + 27742317777372353535851937790883648493 = 7237005577332262213973186563042994240857116359379907606001950938285454250989（76 位數）。

「階」的意思：把 B 加自己 n 次，第一次回到單位元（原點，座標 (0, 1)）時的 n。本機用 BigInt 實測：L·B = (0, 1)，(L−1)·B ≠ (0, 1)。

為什麼整數運算 mod L：(k + L)·B = k·B，整數每多 L 就繞回同一個點，所以 a、r、S 只需要保留 0 到 L−1。RFC 8032 規定整條曲線有 8L 個點，B 只生出其中 L 個。

學習用途選 Ed25519 合理。正式站安全性的最大風險仍是 P0（金鑰寫死在 public repo），與演算法無關。

未查證：`auth/google`、`auth/line` 路由有沒有別處另外簽 token；jose 6 以後的行為（本篇只在 5.10.0 驗證）；其他語言的 JWT 函式庫是否已認得 `Ed25519` 這個 alg 名稱（RFC 9864 於 2025-10 發布，較新）。

⚠️ 更正：本篇 2026-11-19 的第一版曾寫「alg 要用 `EdDSA`」，這是過時的說法。RFC 9864 之後 `Ed25519` 才是建議名稱，`EdDSA` 已標 Deprecated；jose 5.10.0 實測兩者都能用。

## 問答補充（2026-11-21）

### JWT 的 exp 為什麼要重簽

| 項目 | 說明 |
|---|---|
| 「只延長 cookie」是什麼意思 | 舊版 `updateSession` 只改 cookie 的 `expires`（瀏覽器多留這個 cookie 幾天），token 裡面的 `exp` claim 沒動。cookie 還在，伺服器驗章時卻因為 `exp` 已過而拒絕 |
| 為什麼不能直接把 `exp` 往後改 | 簽章是對 `header.payload` 算出來的，payload 改一個字，簽章就對不上，`jwtVerify` 會丟 `ERR_JWS_SIGNATURE_VERIFICATION_FAILED` |
| 正確做法 | 用私鑰對新的 payload 重簽一張新 token，新 token 的 `exp` 才是新的。現在的 `updateSession` 就是這樣做 |
| 實測 | 舊 token `exp - iat` ＝ 600 秒，更新後 ＝ 604800 秒（7 天）；`userId` 不變，新 token 驗章通過，cookie 為 httpOnly、sameSite＝lax；沒有 cookie 時回傳 `null` |
| 取捨 | 每次更新都能再續 7 天，被偷走的 token 只要持續被使用就不會過期。要設上限，可以在 payload 放登入時間，超過上限（例如 30 天）就拒絕更新，要求重新登入 |

### `??=` 之後，左邊變數裝的是什麼

| 項目 | 說明 |
|---|---|
| 左邊變數的格子 | 變數自己的記憶體位置不會變，變的只是格子裡裝的東西 |
| 裝基本型別（number、string、boolean） | 格子裡直接裝值，複製一份 |
| 裝物件（含 Promise、陣列、函式） | 格子裡裝的是指向物件的**參考**（可想成物件在 heap 的位址）。複製的是這個參考，物件本身沒有被複製 |
| 容易講錯的地方 | 放進去的是「右邊那個值所指向的物件的位址」，不是「右邊變數自己格子的位址」。右邊變數與左邊變數各有自己的格子，兩個格子裡是同一個位址，所以改物件內容，兩邊都看得到 |
| 本專案 | `privateKeyPromise` 的格子裡裝的是 `importPKCS8(...)` 回傳的 Promise 的參考，之後每次呼叫 `getPrivateKey()` 拿到的都是同一個 Promise |

### TextEncoder 同步，importPKCS8 為什麼非同步

| 項目 | `new TextEncoder().encode(secret)` | `await importPKCS8(pem, 'Ed25519')` |
|---|---|---|
| 做的事 | 字串轉成 UTF-8 bytes（`Uint8Array`），純記憶體運算 | 解析 PEM、讀出 PKCS#8 結構、建立密碼學用的金鑰物件（`KeyObject`） |
| 回傳 | 直接回傳值（同步） | 回傳 Promise（非同步） |
| 為什麼 | 沒有 I/O、不會被拒絕 | jose 的匯入函式一律宣告成 `async`，因為在瀏覽器與 Edge 執行環境底層是 WebCrypto 的 `crypto.subtle.importKey`，規格上回傳 Promise；Node 與 Web 共用同一套 API，所以到處都要 `await` |

實測（jose 5.10.0 原始碼 `dist/node/esm/key/import.js`、`runtime/asn1.js`）：Node 版的 `importPKCS8` 宣告為 `async function`，內部呼叫的 `fromPKCS8` 其實是同步的 `createPrivateKey`。所以在 Node 裡匯入很快，但 API 仍是 Promise，不能省略 `await`，也不能放在頂層當同步值用。程式裡用 `??=` 快取 Promise，只匯入一次。

### kty 與 EC（已加入 glossary.js）

| 項目 | 說明 |
|---|---|
| kty 是什麼 | RFC 7517 §4.1：kty 標明這把金鑰使用的密碼學演算法**家族**，例如 RSA、EC，JWK 必須有 |
| 一定要做加密嗎 | 不需要。kty 只分家族，沒規定用途。用途由 `use`（sig 簽章、enc 加密）與 `key_ops` 另外寫 |
| 同一個家族能做的事 | `oct`：HS256 簽章；`RSA`：RS256 簽章、RSA-OAEP 加密；`EC`：ES256 簽章、ECDH-ES 金鑰協商；`OKP`：Ed25519 簽章、X25519 金鑰協商 |
| EC | Elliptic Curve（橢圓曲線）。曲線由 `crv` 指定（P-256、P-384、P-521），公鑰是 x、y 兩個座標 |
| Ed25519 的 kty | 是 `OKP`（RFC 8037），不是 EC：公鑰只有一串 bytes（`x`），沒有 y |

## 金鑰環境變數排錯與驗證指令（2026-11-23）

### 登入 500 的原因

| 現象 | 原因 |
|---|---|
| 登入回 500、network 看不到 JSON | `JWT_PRIVATE_KEY`、`JWT_PUBLIC_KEY` 沒設（原本誤寫成 `PRIVATE_KEY`、`PUBLIC_KEY`），`createSession` 簽 token 時 `toPem` 丟錯，路由沒有 try/catch |
| 改名後仍失敗 | 值只剩中間的 base64，沒有 `-----BEGIN ... -----` 標頭，`importPKCS8`／`importSPKI` 只吃完整 PEM |
| 為什麼「帳號不存在」不 500 | 驗證失敗在簽 token 之前就回應了，只有驗證成功才會走到簽章 |

### 驗證指令逐段說明

```bash
for f in .env .env.local; do grep -nE "^JWT_(PRIVATE|PUBLIC)_KEY" "$f" | sed -E 's/=.*/=<hidden>/'; done
node --env-file=.env --env-file=.env.local -e "..."
```

| 部分 | 做什麼 |
|---|---|
| `for f in .env .env.local; do ... done` | 對兩個檔案各做一次同樣的事 |
| `grep -nE "^JWT_(PRIVATE\|PUBLIC)_KEY"` | 找出開頭是這兩個名稱的行，`-n` 顯示行號 |
| `sed -E 's/=.*/=<hidden>/'` | `=` 後面全換成 `<hidden>`，只看得到變數名，不洩漏金鑰 |
| `node --env-file=A --env-file=B -e "..."` | 依序載入 env 檔，**後面的蓋掉前面的**，等於 Next.js 的 `.env.local` 優先於 `.env` |
| `fix`（`replace(/\\n/g, '\n')`） | 把兩個字元 `\` `n` 還原成真換行，等同 `toPem` 做的事 |
| 印標頭、是否有引號 | 只印結構，不印金鑰本身 |
| `createPrivateKey`／`createPublicKey` | 嘗試解析成金鑰，格式不對丟錯，進 `catch` 印 `ERROR` |
| `createPublicKey(priv).export(...)` 再 `.equals(...)` | 用私鑰**推算**公鑰，與設定的公鑰比對；一樣代表是同一對 |

### `.equals` 是什麼

- `Buffer.prototype.equals(other)`：比較兩個 Buffer 的**位元組內容**是否逐位相同，回傳 `true` 或 `false`
- 不能用 `===`：兩個 Buffer 是不同物件，`===` 比的是記憶體位置，內容再一樣也是 `false`
- 這裡兩邊都先 `export({ type: 'spki', format: 'der' })` 成同樣格式的 bytes 才能比

### `\n` 轉換，程式看得懂嗎

| 情況 | 結果 |
|---|---|
| `.env` 裡寫雙引號 `"...\n..."` | Next.js 的 `@next/env` 讀進來就已經是**真換行**（實測：真換行 2 個、字面 `\n` 0 個），`toPem` 的 `replace` 等於沒動作 |
| 單引號、沒引號，或貼到 Vercel 後台 | 值保持字面 `\n`，要靠 `toPem` 還原。推測 Vercel 後台是這種情況，尚未在部署環境驗證 |
| 沒有標頭、只有 base64 | `toPem` 不會補標頭，`importPKCS8` 會失敗 |

結論：`toPem` 的 `replace` 保留著比較保險，兩種寫法都能用；標頭要在產生器輸出時就帶著，`lib/gen-ed25519-env-key.js` 輸出的最後兩行本來就有。

### 踩坑

- `node -e "..."` 塞長 JS 到引號裡，跳脫規則容易錯：曾因此讓計數印出 0（實際不是 0）。複雜檢查改寫成 `.mjs` 腳本再執行
- `.env.local` 優先於 `.env`：同名變數留在兩個檔會讓人搞不清哪一組在用，用不到的刪掉
- 私鑰貼進對話等於外洩：該組只能當本機開發用，部署用另外產生的一組

## PEM 金鑰的內容怎麼拆（2026-11-24）

問題：看到 `MCowBQYDK2VwAyEAErRua85t//8GFEm1/7MJSEIwBhs+fy/…`，它是經過雜湊、也經過 Base64url 嗎？

先更正：開頭 `MCowBQYDK2Vw` 是 Ed25519 的**公鑰**（SPKI，SubjectPublicKeyInfo，主體公鑰資訊），不是私鑰。私鑰（PKCS#8，Public-Key Cryptography Standards #8）的 PEM 內容開頭是 `MC4CAQAwBQYDK2VwBCIEI`。

| 問題 | 答案 |
|---|---|
| 有經過雜湊嗎 | PEM 這層外殼**沒有**。它只是把二進位資料做 Base64 編碼，編碼可以還原，雜湊不行 |
| 是 Base64url 嗎 | **不是**。PEM 用標準 Base64，字元包含 `+` 與 `/`，結尾可能有 `=`，每 64 字元換行；Base64url 用 `-` 與 `_`，JWT 的三段才用它 |
| 雜湊出現在哪 | 在「產生公鑰」那一步：Ed25519 把 32 bytes 的私鑰種子用 SHA-512 展開，取前 32 bytes 整理成純量，再乘以基點得到公鑰，這個公鑰才是 PEM 裡的那 32 bytes |

公鑰 PEM 去掉頭尾後，是一段 44 bytes 的 DER（Distinguished Encoding Rules，ASN.1 的二進位編碼）再做 Base64。開頭 16 個字元剛好是 4 組、每組 3 bytes：

| Base64 | 16 進位 | 意思 |
|---|---|---|
| `MCow` | `30 2a 30` | `30 2a` 是 SEQUENCE（序列），後面共 42 bytes；`30` 開始第二個 SEQUENCE |
| `BQYD` | `05 06 03` | `05` 是這個 SEQUENCE 的長度；`06 03` 是 OID（Object Identifier，物件識別碼），長 3 bytes |
| `K2Vw` | `2b 65 70` | OID 內容，就是 1.3.101.112，代表 Ed25519 |
| `AyEA` | `03 21 00` | `03 21` 是 BIT STRING（位元字串），長 33 bytes；`00` 表示沒有填充位元 |
| 後面接著 | `ErRua85t…` | 32 bytes 的公鑰本體，到此為止 |

私鑰的 PKCS#8 是 48 bytes：16 bytes 的固定開頭（`30 2e 02 01 00 30 05 06 03 2b 65 70 04 22 04 20`）加 32 bytes 的私鑰種子。

查證方式：2026-11-24 用 Node.js 的 `crypto.generateKeyPairSync('ed25519')` 產生一組一次性的金鑰，匯出 DER 並逐段檢查，長度與開頭位元組如上表（公鑰 44 bytes、私鑰 48 bytes），且 Base64 內容含 `+` 與 `/`。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| `Ed25519` 成為完整指定的 JOSE alg、`EdDSA` 標為 Deprecated | [RFC 9864](https://www.rfc-editor.org/rfc/rfc9864.html)（Table 2、§4） | 2025-10 發布，2026-11-19 讀全文 |
| `EdDSA` 當 JWS alg 的原始定義 | [RFC 8037](https://www.rfc-editor.org/rfc/rfc8037) | 2026-11-19 引用 |
| Ed25519 的 L、B、簽章算式 | [RFC 8032 §5.1](https://www.rfc-editor.org/rfc/rfc8032) | 2026-11-19 引用；本機 BigInt 驗證 L·B = (0, 1) |
| `importPKCS8`／`importSPKI`／`SignJWT` | [panva/jose](https://github.com/panva/jose) | 實測於 jose 5.10.0，2026-11-19 |
| JWK 的 `kty`、`use`、`key_ops` | [RFC 7517 §4.1–4.3](https://www.rfc-editor.org/rfc/rfc7517) | 2026-11-21 讀該節 |
| `kty` 值 EC／RSA／oct、EC 金鑰的 `crv` 與 x、y | [RFC 7518 §6.1–6.2](https://www.rfc-editor.org/rfc/rfc7518) | 2026-11-21 讀該節 |
| `OKP` 與 Ed25519 的 JWK 欄位 | [RFC 8037 §2](https://www.rfc-editor.org/rfc/rfc8037) | 2026-11-21 讀該節 |
| `importPKCS8` 為 async、內部為同步 `createPrivateKey` | jose 5.10.0 原始碼 `dist/node/esm/key/import.js`、`runtime/asn1.js` | 2026-11-21 本機讀取 |
| `updateSession` 重簽行為 | 本機測試腳本（假的 cookie 倉庫＋真的 `lib/jwt-session.js`） | 2026-11-21 實測 |
| `.env` 雙引號內 `\n` 讀進來是真換行 | 本機用專案的 `@next/env` 的 `loadEnvConfig` 實測，只印換行個數 | 2026-11-23 實測；Vercel 後台行為未驗證 |
| `Buffer.equals` 比內容、`===` 比參考 | [Node.js Buffer 文件](https://nodejs.org/api/buffer.html#bufequalsotherbuffer) | 2026-11-23 引用，未重讀全文 |
