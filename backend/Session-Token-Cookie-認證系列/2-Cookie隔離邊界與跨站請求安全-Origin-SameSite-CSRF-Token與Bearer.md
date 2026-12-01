---
title: Cookie 的隔離邊界與跨站請求安全 — Origin、SameSite、CSRF Token 與 Bearer 的分工
type: topic-note
source: Gemini
tags: [gemini, backend, 資安, cookie, samesite, csrf, cors, jwt, devtools]
sources:
  - https://gemini.google.com/app/e0228a3107b0433a
  - https://gemini.google.com/app/3d4429ab61f43591
updated: 2026-11-30
---

# Cookie 的隔離邊界與跨站請求安全 — Origin、SameSite、CSRF Token 與 Bearer 的分工

> 本篇重點 a–x，共 24 個；補充項 (d-2)(d-3)(d-4)(h-2)(h-3) 掛在對應的重點下。
>
> 這篇要回答的是四個很容易混在一起的問題：<mark style="background: #FFF3A3A6;">不同網站的 Cookie 同名會不會打架</mark>、<mark style="background: #FFF3A3A6;">SameSite 到底在管什麼</mark>、<mark style="background: #FFF3A3A6;">為什麼「藏起 Endpoint」不算防禦</mark>、以及 <mark style="background: #FFF3A3A6;">Cookie 自動夾帶跟 Bearer 手動夾帶的風險為什麼是相反的</mark>。

![CSRF 攻擊流程與兩種攜帶身分方式的風險對照圖：上半說明 evil.com 如何借用受害者瀏覽器自動夾帶的 Cookie 發動請求，下半對照 Cookie 自動夾帶（主要風險 CSRF）與 Authorization Bearer 手動夾帶（主要風險 XSS）](../../obsidian-attachment/學習資安_圖解_CSRF流程-Cookie自動夾帶vs-Bearer手動夾帶_2026-09-01.svg)

## 重點整理

### 一、Cookie 的儲存邊界：Origin 而不是名稱

(a) <mark style="background: #ADCCFFA6;">Origin（來源）</mark>是瀏覽器安全模型的基本單位，由三項組成：<mark style="background: #ADCCFFA6;">scheme（協定）＋ hostname（完整主機名稱）＋ port（連接埠）</mark>。三項全部相同才算同源（MDN Glossary〈Origin〉）。scheme 是 `://` 前面的整個字（例如 `https`），不是其中的 s。網址結構圖與 scheme、預設 port、子網域順序的說明，見互動版 HTML 的 (a)。

(b) <mark style="background: #BBFABBA6;">不同網站的 Cookie 同名完全不會衝突。</mark>`a.com` 設一支叫 `token` 的 Cookie，`b.com` 也設一支叫 `token`，瀏覽器內部會把它們分別放進各自的 Domain 桶子裡。`a.com` 讀不到也蓋不掉 `b.com` 的那一支。

(c) 決定一支 Cookie「存到哪、要不要送出去」的是它的 <mark style="background: #ADCCFFA6;">`Domain`</mark> 與 <mark style="background: #ADCCFFA6;">`Path`</mark> 兩個屬性，跟名稱撞不撞沒有關係。

(d) <mark style="background: #FF5582A6;">SameSite 不是用來劃分網域、也不是用來解決同名衝突的。</mark>這是最常見的誤解。SameSite 是 Set-Cookie 的一個屬性，寫在 cookie 身上，值有 `Strict`、`Lax`、`None` 三種。瀏覽器每次要送出請求時，會比較兩個 site：<mark style="background: #BBFABBA6;">發出這個請求的網頁的 site（發起者），和請求目標網址的 site（目標）</mark>。兩者不同，這個請求就是跨站請求，SameSite 的值決定這支 cookie 在跨站請求裡要不要放進 `Cookie` 標頭。兩者相同（同站請求）時，三個值都會放。目的是防 CSRF 與保護隱私。

(d-1) 「發起者與目標」圖、`Set-Cookie` 與 `Cookie` 標頭的實測對照、哪些 cookie 會放進標頭的流程圖，以及 (d-2) 的 URL 結構圖（hostname、site、origin 各包含網址的哪一段），以同資料夾的互動版 HTML 為主，這份 md 不重複。

(d-2) SameSite 的 <mark style="background: #ADCCFFA6;">site（網站）</mark>不是 hostname，也不是 origin。MDN 定義：site 由<mark style="background: #ADCCFFA6;">可註冊網域（registrable domain）</mark>決定，也就是 Public Suffix List 的一筆，加上它前面那一段（例如 `theguardian.co.uk`、`bookshop.org`）。
	所以換了 hostname 不一定是跨站：`app.example.com` 呼叫 `api.example.com` 是同 site，SameSite 不會限制。

| 比較 | 結果 | 原因 |
| --- | --- | --- |
| `https://developer.mozilla.org` 與 `https://support.mozilla.org` | 同 site | 可註冊網域都是 `mozilla.org` |
| `https://example.com:8080` 與 `https://example.com` | 同 site | 判斷 site 時忽略 port |
| `https://developer.mozilla.org` 與 `https://example.com` | 跨 site | 可註冊網域不同 |
| `http://example.com` 與 `https://example.com` | 處理 SameSite cookie 時算跨 site | MDN：這個情境把 scheme 也算進去（schemeful same-site）；只看網域則是同 site |

	對照 (a)：origin 要 scheme、完整網域、port 全部相同，比 site 嚴格。同源政策（SOP）用 origin，SameSite 用 site。

(d-3) <mark style="background: #ADCCFFA6;">`SameSite` 的三個值</mark>決定「從別的 site 發起的請求」要不要帶這支 cookie。同 site 發起的請求，三個值都帶。

| 跨站發起的請求 | `Strict` | `Lax` | `None` |
| --- | --- | --- | --- |
| 使用者點連結進來（頂層導航，GET） | 不帶 | 帶 | 帶 |
| 跨站頁面送出的表單 GET（頂層導航） | 不帶 | 帶 | 帶 |
| 跨站頁面送出的表單 POST | 不帶 | 不帶 | 帶 |
| `fetch()`、`<img>`、`<script>`、`<iframe>` | 不帶 | 不帶 | 帶 |
| PUT、DELETE | 不帶 | 不帶 | 帶 |
| 是否必須同時設 `Secure` | 否 | 否 | 是 |

	`Lax` 放行要同時符合兩條（MDN）：一是頂層導航（網址列的網址會變），二是安全方法（不是 POST、PUT、DELETE）。
	沒寫 SameSite 時，部分瀏覽器預設當 `Lax`，而且用較寬鬆版本：cookie 設定後 2 分鐘內的跨站 POST 也會帶。next-one 的 `createSession` 明確寫 `sameSite: 'lax'`，不受這條影響。

(d-4) <mark style="background: #ADCCFFA6;">`SameSite=None`</mark> 的意思是「不限制發起者」：跨站請求照樣帶 cookie，所以 MDN 要求同時設 `Secure`（只在 https 送出）。用在 cookie 本來就要跨站收到的情境：

| 情境 | 為什麼要 None |
| --- | --- |
| 網站嵌入第三方 iframe（影片、聊天、付款元件） | iframe 裡的請求對外層網站是跨站，要帶第三方自己的 cookie |
| 前端與 API 在不同 site，`fetch` 用 `credentials: 'include'`（見 (h-2)） | 例如前端在 `a.com`、API 在 `b.com`，`Lax` 會擋掉 API 請求的 cookie |
| 第三方網站用 POST 導回你的網站，回來時要帶登入狀態 | `Lax` 不放行跨站 POST |

	代價：失去 SameSite 這層 CSRF（Cross-Site Request Forgery，跨站請求偽造）防線，要靠 CSRF token 與 Origin 校驗補。next-one 的前端與 `/api` 在同一個 Next.js 網站，不需要 `None`。
	未查證：各家瀏覽器目前對第三方 cookie 的限制進度，不要假設 `None` 的 cookie 一定收得到。

### 二、在 F12 判讀一支 Cookie 是不是登入用的

(e) 實務判讀順序：F12 →「Application（應用程式）」分頁 → 左側 Storage 樹的 Cookies → 看每一支的 `Name`、`Domain`、`HttpOnly`、`SameSite`。

(f) <mark style="background: #FFB8EBA6;">常見的「不是登入資訊」的 Cookie 名稱</mark>：

| Cookie 名稱 | 真正用途 | 怎麼認出來 |
| --- | --- | --- |
| `_fbp` | Meta（Facebook）Pixel 廣告追蹤，記錄站上行為做再行銷 | `_fb` 開頭幾乎都是 Meta 系 |
| `_ybar_latest_match` | 第三方元件或分析模組的狀態紀錄 | 帶 `bar`、`match`、`latest` 這類字眼多半是 UI 或分析狀態 |
| `.AspNetCore.Antiforgery` | CSRF 防護 token（見 [[9-CSRF-與-Antiforgery-Cookie]]） | 出現 `Antiforgery`、`XSRF`、`csrf` 就是防護用 |
| `LOGIN_INFO` | YouTube／Google 系的登入狀態 | Domain 會是 `.youtube.com` 而不是你正在看的站 |

(g) <mark style="background: #FF5582A6;">看不到登入 Cookie 不代表沒登入。</mark>兩種常見原因：一是 Token 已被清除或自然過期（伺服器發 `Set-Cookie` 把到期時間設成過去，或瀏覽器依 `Expires`／`Max-Age` 自動刪掉）；二是<mark style="background: #BBFABBA6;">現代 SPA 根本不用 Cookie 存驗證權杖，而是把 JWT 放在 Application → Local Storage 或 Session Storage</mark>，所以要換一個地方找。

### 三、瀏覽器什麼時候會自動夾帶 Cookie

(h) <mark style="background: #FFF3A3A6;">瀏覽器用 Cookie 的 `Domain`、`Path`、`Secure` 比對目標網址，再用 `SameSite` 判斷「發起請求的頁面跟目標是不是同 site」。</mark>沒有 SameSite 限制時（`None`，或舊版瀏覽器的預設行為），使用者自己點連結、頁面裡的 `<img>`、第三方網站的 `fetch`、隱藏表單的自動送出，全部一視同仁地帶 cookie，CSRF 就是這樣成立。有 `Lax`／`Strict` 時，跨站發起的請求依 (d-3) 的表格被擋掉一部分。

(h-2) <mark style="background: #ADCCFFA6;">fetch 的 `credentials` 選項</mark>決定瀏覽器「要不要把憑證附上、要不要接受回應的 `Set-Cookie`」。MDN 定義憑證是 Cookie、TLS 客戶端憑證、含帳密的認證標頭，這三樣是「或」的關係，不需要同時出現，一個開關管全部。
	完整三個值（MDN 原意）：

| 值 | 行為 |
|---|---|
| `omit` | 請求不帶憑證，回應裡的憑證也不接受 |
| `same-origin` | 只有同源請求才帶與接受憑證，這是預設值 |
| `include` | 跨來源也一律帶，此時伺服器必須回 `Access-Control-Allow-Credentials: true` 且 `Access-Control-Allow-Origin` 要點名來源，不能用 `*` |

	注意：即使 `include`，`SameSite=Strict` 或 `Lax` 的 Cookie 在跨站請求仍不會送出。簡單請求會帶憑證直接送出，非簡單請求先送不帶憑證的 preflight。官方文件：[Request.credentials](https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials)（最後修改 2025-05-19）、[Using Fetch](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch)（最後修改 2025-08-20）。實例見 next-one 的 `AIAnalysisSection.js`：`fetch('/api/timelogs', { credentials: 'include' })`。延伸見 [[express-http-server-socketio-cors]]。

(h-3) <mark style="background: #FFF3A3A6;">Cookie 在 `Cookie` 請求標頭裡，不在 URL 裡。</mark>分享連結後面的 `?xxx=...` 是 URL 參數，由網站產生連結時寫進網址，點的人只是把整串網址送出。

| 比較 | `Cookie` 標頭 | URL 的 query 參數 |
| --- | --- | --- |
| 誰放進請求 | 瀏覽器依 `Domain`、`Path`、`SameSite` 自動放 | 網站產生連結時寫進網址，網址被誰拿到就帶到哪 |
| 跨站時 | 受 `SameSite` 限制 | 不受 `SameSite` 影響 |
| 風險 | CSRF（見 (n)） | 網址會留在瀏覽器歷史、伺服器 log 與 `Referer`，把 session token 放進網址等於公開（一般實務說法，沒有對照 OWASP） |

	未查證：Instagram 分享連結的參數實際編碼了什麼，這裡只說明它屬於 URL 參數而不是 cookie。

(i) 比喻：<mark style="background: #D2B3FFA6;">Cookie 像是護照上的印章。只要你走過那道通關門（請求送到那個 Domain），警察（瀏覽器）就會自動把護照亮出來——哪怕是歹徒推你過門的，護照還是會被亮出來。</mark>

### 四、為什麼「別人不知道我的 Endpoint」不算防禦

(j) 攻擊者確實必須知道完整的 URL（Domain ＋ Path），瀏覽器才知道要把請求跟 Cookie 送去哪裡。<mark style="background: #FF5582A6;">但「知道 Endpoint」在實務上極度容易，所以絕對不能當成安全防線。</mark>

(k) 取得 Endpoint 的三條路：

- **命名慣例太好猜**：`/api/v1/user/delete`、`/api/logout`、`/cart/checkout` 這種路徑用列舉就能撞出來。
- **前端程式碼本來就公開**：只要網頁有呼叫這些 API，任何人開 F12 的 Network 分頁就看得到。
- **駭客自己註冊一個帳號**：這是最省事的一條。他到 `your-app.com` 註冊、自己操作一次轉帳或刪除，然後在自己的 F12 看 Network，就完整抄到 `Domain`、`Endpoint`、`Method`、`Body` 格式。

(l) <mark style="background: #BBFABBA6;">正解：Security through obscurity（靠隱藏來求安全）是無效的。</mark>網域與 Endpoint 在前端本來就是公開資訊，防線必須建立在 SameSite、CSRF Token、CORS／Origin 校驗這些機制上。

### 五、同源政策（SOP）擋得住什麼、擋不住什麼

(m) <mark style="background: #ADCCFFA6;">同源政策（Same-Origin Policy, SOP）</mark>擋得住的是「讀取」：`evil.com` 頁面裡的 JavaScript <mark style="background: #BBFABBA6;">無法讀取</mark>你另一個分頁裡 `your-app.com` 的 DOM、Console、開發者工具內容或 LocalStorage。駭客沒辦法遠端窺視你當下正在瀏覽的其他網站。

(n) <mark style="background: #FF5582A6;">SOP 擋不住的是「發送」：evil.com 依然可以誘導你的瀏覽器對 your-app.com 發出請求，而瀏覽器依然會自動附上你的 Cookie。</mark>這就是 CSRF 的全部原理——攻擊者看不到結果，但動作已經被執行了。

```html
<!-- evil.com 頁面裡的隱藏程式碼：受害者一造訪就自動送出 -->
<form action="https://api.your-app.com/v1/user/delete" method="POST">
  <input type="hidden" name="account" value="attacker" />
</form>
<script>document.forms[0].submit();</script>
```

### 六、Anti-CSRF Token 為什麼有效

(o) <mark style="background: #ADCCFFA6;">Anti-CSRF Token</mark> 是後端產生的一串不可預測的隨機字串（例如 `csrf_x9f8a7b6...`），放在前端頁面的 HTML 或 JavaScript 變數裡。<mark style="background: #BBFABBA6;">所有「會變更資料」的請求（POST／PUT／DELETE）都必須把它放進 Body 或 Header 一起送出，後端驗證通過才執行。</mark>

(p) 它能防禦的邏輯是三段扣在一起的：

1. **SOP 阻擋讀取**：`evil.com` 可以發起請求，但依照 (m)，它讀不到 `your-app.com` 頁面裡的 JS 變數或 HTML 內容。
2. **所以無法偽造**：它猜不到那串 Token 是什麼。
3. **後端校驗**：後端收到「有 Session Cookie 但沒有正確 CSRF Token」的請求，直接拒絕。

### 七、自動夾帶 vs 手動夾帶：風險是相反的

(q) 「手動」的意思是<mark style="background: #FFF3A3A6;">由前端工程師寫 JavaScript 主動把 Token 塞進 HTTP Header</mark>，而不是由瀏覽器底層自動完成。

```js
// A. 傳統 Cookie（自動模式）——開發者一行程式碼都不用寫
// 登入成功 → 後端回 Set-Cookie: session_id=abc123
// 之後每個請求瀏覽器自動帶上 Cookie: session_id=abc123

// B. JWT + Authorization Header（手動模式）——每次都要自己組
fetch('https://api.your-app.com/v1/user/profile', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${userToken}`,   // 這裡就是手動夾帶
  },
  body: JSON.stringify({ name: 'New Name' }),
})
```

(r) 兩者的風險面完全相反，這是面試很愛問的對照：

| 特性 | Cookie（自動夾帶） | `Authorization: Bearer`（手動夾帶） |
| --- | --- | --- |
| 發送機制 | 瀏覽器自動處理，Domain 匹配就塞進 Header | 由 JavaScript 程式碼控制，前端要主動加 |
| 惡意網站發起請求時 | <mark style="background: #FF5582A6;">依然會自動帶上</mark> | <mark style="background: #BBFABBA6;">拿不到受害者記憶體中的 Token，帶不上</mark> |
| 主要風險 | <mark style="background: #FF5582A6;">CSRF</mark> | <mark style="background: #FF5582A6;">XSS</mark>（若 Token 存在 LocalStorage，被注入的 JS 讀走就完蛋） |
| 主要防線 | `SameSite` Lax／Strict、Anti-CSRF Token、CORS／Origin 校驗 | 同源政策隔離了 JS 記憶體空間；再加輸出跳脫與 CSP |

(s) <mark style="background: #D2B3FFA6;">一句話記法</mark>：<mark style="background: #BBFABBA6;">Cookie 是瀏覽器的親生兒子，到哪都自動跟著；Authorization Header 是前端手動裝進行李箱的東西，惡意網站摸不到你的行李箱。</mark>所以選哪一種不是「哪個比較安全」，而是「你要防的是 CSRF 還是 XSS」——兩邊都要做。

(t) **沒有一定誰比較好**：上表兩邊防的是不同的攻擊，選哪個看「誰在用你的 API」。（⚠️ 場景對照是一般實務說法，沒有重讀 OWASP。）

| 場景 | 較常用 | 原因 |
| --- | --- | --- |
| 同一個網站的前端，打自家後端（本專案） | `HttpOnly` ＋ `Secure` ＋ `SameSite` 的 cookie | token 全程由瀏覽器搬運，JS 不碰，XSS 讀不走；CSRF 用 `SameSite` 與 CSRF token 擋 |
| 行動 App、第三方程式、跨網域 API | `Authorization: Bearer` | 沒有瀏覽器自動夾帶，不受 CSRF 影響；代價是 token 要放在程式讀得到的地方 |

(u) 三句話逐句對照：

| 說法 | 判斷 | 補充 |
| --- | --- | --- |
| 自動夾帶是 CSRF 的成因，也是 HttpOnly 能成立的前提 | 正確 | token 全程由瀏覽器搬運：`Set-Cookie` → cookie 保管區 → `Cookie` 標頭，JS 不需要碰 |
| `httpOnly: true` ＝ 不能用 `document.cookie` 讀 | 正確 | 只擋 JS 讀取；請求照樣會帶，DevTools 看得到值 |
| XSS 時，（CSRF）就偷不走 cookie？ | 前半對，括號要拿掉 | XSS 與 CSRF 是兩種不同的攻擊；HttpOnly 擋「偷走 token 值」，擋不住「借用」 |

(v) **XSS** 是惡意腳本跑在你自己的網站裡；**CSRF** 是別人的網站叫瀏覽器對你的網站發請求：

| 情境 | HttpOnly cookie | 存在 localStorage 的 Bearer |
| --- | --- | --- |
| XSS（腳本在你的 origin） | 讀不到 token 值；但頁面開著時，腳本發同源請求會自動帶 cookie，等於借用身分；`SameSite` 擋不到，因為是同站請求 | 腳本直接讀走，之後在任何地方、到過期前都能用 |
| CSRF（別人的網站發請求） | 瀏覽器自動帶，靠 `SameSite` 與 CSRF token 擋 | 帶不上，因為不是自動夾帶 |

(w) **Cookie 標頭在 request 還是 response？兩邊都有，方向相反**：

| 方向 | 標頭 | 在 DevTools 哪裡看 |
| --- | --- | --- |
| 伺服器 → 瀏覽器 | `Set-Cookie` | Network → 點該請求 → Headers → 捲到 Response Headers |
| 瀏覽器 → 伺服器 | `Cookie` | 之後的請求的 Request Headers；登入前還沒存過 cookie，就沒有這一行 |
| 存好的結果 | （不是標頭） | Application → Cookies，有 HttpOnly、Secure、SameSite 欄位 |

(x) **Secure 擋中間人偷看，跟 LAN 那篇有關**：同 Wi-Fi 的人用 ARP 欺騙卡在中間時，http 請求（含 `Cookie` 標頭）是明文；`Secure` 讓瀏覽器不在 http 上送出該 cookie，HTTPS 讓路上看到的是密文，兩者要一起。見 [[公用Wi-Fi為什麼能偷看Cookie-明文HTTP-ARP欺騙與WPA2-Personal-互動版]]。

## ⚠️ 存疑／更正

- Gemini 在對話裡把 `_ybar_latest_match` 說成「第三方元件或分析模組的狀態紀錄」，語氣是推測而非確認。<mark style="background: #FF5582A6;">實際判定請以該 Cookie 的 Domain 與該站的隱私權政策為準</mark>，不要把 AI 的猜測當成定論。可靠的做法是查該站的 Cookie 政策頁，或用 Cookiepedia 這類資料庫反查。
- ⚠️ (h) 原本寫「唯一依據是目標網址的 Domain 與 Path，跟誰發起完全無關」，那是 SameSite 出現之前的講法，Gemini 對話沒有交代。2026-11-30 對照 [MDN Set-Cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie) 後改寫：跨站發起的請求要不要帶 cookie，由 `SameSite` 決定。
- ⚠️ next-one 的 `lib/jwt-session.js` 原註解把 `sameSite: 'lax'` 寫成「最鬆散：允許跨站請求」，不準確。`Lax` 只放行頂層導航的安全方法，最鬆的是 `None`，註解已更正（見 (d-3)）。
- 對話中提到「改用 Authorization Header 就不會被自動夾帶」是正確的，但<mark style="background: #FF5582A6;">Gemini 沒有提醒的是：把 JWT 放進 LocalStorage 會把風險從 CSRF 換成 XSS，並不是無腦升級。</mark>業界目前較推薦的折衷是「Access Token 放記憶體 ＋ Refresh Token 放 `HttpOnly` ＋ `SameSite=Strict` 的 Cookie」，見 [[5-Refresh-Token與Token-Endpoint-雙Token機制與JWT關係]]。
- ⚠️ 上表「Bearer 比較安全」容易讀成「多一個 `Bearer ` 前綴就比較安全」，這是誤解。`Bearer` 只是 HTTP 驗證的**方案名稱**（RFC 6750），意思是「持有（bear）這張憑證的人就視為本人」，cookie 裡的 token 也是同樣的性質。差別在**誰負責把 token 放進請求**：cookie 是瀏覽器自動放，所以惡意網站發請求時也會跟著帶出去（CSRF）；Bearer 是前端 JS 手動放，惡意網站放不進去，但 token 必須存在 JS 讀得到的地方（記憶體、localStorage），一旦網站有 XSS 就會被讀走。
- ⚠️ 上表「同源政策隔離了 JS 記憶體空間」只防**別的網站**的 JS。XSS 是惡意腳本跑在**你自己的網站**裡，同源政策擋不住它，所以記憶體裡的 token 一樣讀得到。
- 「瀏覽器自動夾帶比較危險」只對一半：自動夾帶是 CSRF 的成因，但也正是 `HttpOnly` 能成立的前提：token 不必經過 JS，XSS 就偷不走（只能借瀏覽器代發請求）。本專案是 `HttpOnly` ＋ `SameSite=Lax` 的 cookie，防的是 XSS 偷 token，並以 `SameSite` 擋跨站 POST；詳見 [[登入功能-面試講解]]。

## 相關題目練習

| 題目 | 連結 | 為什麼相關 |
| --- | --- | --- |
| LeetCode 2622. Cache With Time Limit | https://leetcode.com/problems/cache-with-time-limit/ | Cookie 的 `Expires`／`Max-Age` 就是一個帶時限的快取，手寫一次會對「過期」這件事有體感 |
| LeetCode 2725. Interval Cancellation | https://leetcode.com/problems/interval-cancellation/ | Token 續期與撤銷的最小模型，對應 Refresh Token 的生命週期 |
| LeetCode 2721. Execute Asynchronous Functions in Parallel | https://leetcode.com/problems/execute-asynchronous-functions-in-parallel/ | 練 `fetch` 與 Header 組裝的非同步流程，對應 (q) 的手動夾帶寫法 |
| NeetCode — Design HashMap | https://neetcode.io/problems/design-hashmap | (b) 說的「各自的 Domain 桶子」本質就是以 Origin 為 key 的雜湊分桶 |

## 關聯筆記

- [[1-Cookie-與-Session]] — 那篇講「為什麼需要 Cookie／Session」這個更前面的問題（HTTP 是無狀態的），本篇則是接著問「有了之後，邊界跟風險在哪」。先看那篇再看這篇順序才對。
- [[9-CSRF-與-Antiforgery-Cookie]] — 那篇是從一支實際的 `.AspNetCore.Antiforgery` Cookie 反推它的用途，是本篇 (o)(p) 的實機案例版；(f) 的判讀表也直接沿用了那篇的除錯手法。
- [[5-Refresh-Token與Token-Endpoint-雙Token機制與JWT關係]] — 補完 (r) 那張表沒展開的部分：實務上不會純選一邊，而是雙 Token 各放一處。
- [[剪貼簿劫持攻擊-ClickFix與網站惡意注入排查]] — (r) 提到的 XSS 風險在真實世界怎麼發生，那篇有完整的注入排查流程。
- [[ClickFix社交工程攻擊-假驗證碼誘騙貼上PowerShell與網站被注入的處置]] — 同上，並且那篇有 F12 Application 分頁的實機截圖，可以搭配本篇 (e) 一起看。
- [[XMLHttpRequest-CORS-explanation]] — (l) 提到 CORS 是防線之一，那篇解釋 CORS 的預檢請求與同源判定細節。
- [[1-JWT_TOKEN_EXPLANATION]] — (q) 的 `Bearer ${userToken}` 裡那串東西的內部結構（Header／Payload／Signature）在那篇。
- [[6-next-one-jwt-session-review]] — (d-3)(d-4) 講的 `SameSite` 在 next-one 的 `createSession` 裡怎麼設、為什麼用 `lax`。

## 各對話來源（原文）

### Cookie 隔離與登入狀態解析（2026-08-31）— https://gemini.google.com/app/e0228a3107b0433a

**使用者：** 登入請求過期了。但是這邊如果 token 名稱跟其他網站登入名稱撞到，那不是會有問題嗎？有什麼方法解決嗎？是網域控制嗎？控制網域的屬性，是這樣分 SameSite 嗎？我看到關於 104 的 cookies 只有兩個，說我的登入已經過期了。你覺得 `_ybar_latest_match` 還是 `_fbp` 是登入相關的資訊呢？請幫我好好解析。（附 DevTools 截圖）

**Gemini：**

- **Cookie 隔離與命名衝突**：不同網站的 Token 同名完全不會有衝突。瀏覽器的安全模型以 Origin（Protocol ＋ Domain ＋ Port）作為邊界進行儲存隔離。
  - 網域控制（Domain Attribute）：Cookie 的儲存與發送由 `Domain` 與 `Path` 屬性決定作用域。`a.com` 設定名為 `token` 的 Cookie 與 `b.com` 設定名為 `token` 的 Cookie，在瀏覽器內部分別存放於各自的 Domain 桶子中，`a.com` 無法讀取或覆蓋 `b.com` 的 Cookie。
  - SameSite 的真正作用：`SameSite`（`Strict`／`Lax`／`None`）不是用來劃分網域或解決同名衝突的。它的作用是控制跨站請求（Cross-Site Request，如從外部網站點擊連結或發送 fetch）時，瀏覽器是否要在 HTTP 請求標頭中自動帶上該 Cookie，主要用途為防範 CSRF 攻擊與保護使用者隱私。
- **截圖中的 Cookies 解析**：
  - `_fbp` 不是登入資訊。這是 Meta（Facebook）Pixel 廣告追蹤 Cookie，用於記錄使用者在網站上的行為以進行廣告再行銷。Domain 是 `.104.com.tw`。
  - `_ybar_latest_match` 不是登入資訊。這類名稱通常屬於第三方元件或分析模組的狀態紀錄，非驗證身分的 Session Token。
  - 截圖中的 `LOGIN_INFO` 是 YouTube 的。
- **為什麼看不到登入 Token**：一是 Token 已被清除或自然過期——當伺服器判斷驗證過期，或觸發登出，伺服器會發送 `Set-Cookie` 把該 Token Cookie 的到期時間設為過去時間（或瀏覽器已依 `Expires`／`Max-Age` 自動刪除）。二是存放於 Web Storage——許多現代單頁應用（SPA）不使用 Cookie 儲存身份驗證權杖，而是把 JWT 放在 Application → Local Storage 或 Session Storage 中。

### 瀏覽器 Cookie 與請求安全解析（2026-08-31）— https://gemini.google.com/app/3d4429ab61f43591

**使用者：** 瀏覽器對我的伺服器發出一個帶 cookie 的請求⋯是誰都可以對我的伺服器發出帶 cookie 的請求，還是只有他知道我的後端 endpoint 的時候才可以？

**Gemini：** 是的，對方必須知道你的 API 路徑（Endpoint）才能發出請求，但「知道 Endpoint」這件事在實務上極度容易被猜到或取得，因此不能當作安全防線。

1. **瀏覽器發送 Cookie 的機制**：瀏覽器自動夾帶 Cookie 的唯一依據是目標網域（Domain）與路徑（Path），與「誰發起請求」無關。只要滿足兩個條件就會自動附帶：使用者的瀏覽器裡已經存有你網站的 Cookie；第三方惡意網站（例如 `evil.com`）執行了一段 JavaScript，或放了一個表單／圖片，目標指向你的 API 路徑。
2. **「知道 Endpoint」有多容易**：常見慣例如 `/api/v1/user/delete`、`/api/logout`、`/cart/checkout` 非常容易被暴力列舉或猜測；前端程式碼暴露——任何人開 F12 就能直接看到所有 API 路徑；CSRF——只要猜中或得知 Endpoint，就能在他們的網站建構一個隱藏表單自動提交，因為是受害者的瀏覽器發出的，瀏覽器會自動帶上受害者的 Session Cookie。
3. **如何防止**：設定 Cookie 的 `SameSite` 屬性；CSRF Token；CORS 與 Origin Header 校驗（後端校驗請求來源的 Domain 是否為信任的網域）；改用 Authorization Header（如 JWT）——不依賴瀏覽器自動夾帶的 Cookie，將 Token 存於記憶體中並透過 `Authorization: Bearer <token>` 手動發送，瀏覽器不會自動幫跨站請求帶上此 Header。

**使用者：** 他會需要知道我後端的 domain name 嗎？`evil.com` 他可以從我的 F12 知道其他網站例如我的網域跟 endpoint？

**Gemini：** 是的，他一定要知道你的 Domain Name，因為瀏覽器發送請求時必須有完整的 URL（Domain ＋ Path）。至於能不能透過 F12 拿到你的資訊，要分兩種情況：

1. **`evil.com` 頁面上的程式碼，不能直接翻開你電腦裡別分頁的 F12**：同源政策（SOP）會嚴格隔離不同網域。當使用者開啟 `evil.com` 時，其頁面裡的 JavaScript 無法讀取使用者在另一個分頁打開的 `your-app.com` 的 DOM、Console、開發者工具或 LocalStorage。駭客無法遠端透過開發者工具窺視使用者當前正在瀏覽的其他網站。
2. **那駭客是怎麼知道的**：他不需要窺視個別使用者的 F12。他自己先到 `your-app.com` 註冊一個帳號，打開他自己的 F12，操作一次轉帳、刪除資料或變更密碼，在 Network 頁籤中就能直接看到完整的請求：Domain `api.your-app.com`、Endpoint `/v1/user/delete`、Method `POST`、Body 格式 `{"userId": 123}`。知道之後就在 `evil.com` 放上隱藏表單並自動 submit。

**總結（Gemini 原文）：** Domain Name 必須知道；`evil.com` 拿不到「受害者瀏覽器」裡的 F12 資料，但駭客可以透過「自己去你的網站打開 F12」來收集你的 API 規格。防禦重點：網域和 Endpoint 在前端都是公開資訊，無法靠隱藏來確保安全（Security through obscurity 是無效的），必須透過 SameSite Lax／Strict、CSRF Token 或 CORS 嚴格設定來確保只有你認可的前端源（Origin）才能發動有效的請求。

**使用者：** 你說 Anti-CSRF Token 必須在變更的時候帶上這個才能申請變更的意思嗎？何謂瀏覽器自動夾帶的 cookie？What's the difference？所以 JWT 都有經過驗證？何謂透過 authorization bearer「手動」發送？

**Gemini：**

1. **什麼是「瀏覽器自動夾帶」的 Cookie**：只要發出的請求 Target URL 符合 Cookie 設定的 Domain 與 Path，無論這個請求是由誰發起的（使用者點連結、還是 `evil.com` 的腳本觸發），瀏覽器都會在背景默默把對應的 Cookie 塞進 HTTP Request Header 送出。比喻：Cookie 就像印在你護照上的印章，只要你走過通關門，警察（瀏覽器）就會自動把護照亮給對方看，即使是歹徒推你過門的。
2. **何謂 Anti-CSRF Token**：是的，變更資料的請求必須額外附帶這個 Token，後端驗證通過才允許執行。CSRF Token 是後端產生的一串不可預測的隨機字串，放在前端頁面的 HTML 或 JavaScript 變數中。能防禦的原因：SOP 阻擋——`evil.com` 無法讀取 `your-app.com` 頁面裡的 JS 變數或 HTML 內容；無法偽造——猜不到 Token；後端校驗——發現有 Session Cookie 但沒有正確 CSRF Token 就直接拒絕。
3. **何謂「透過 Authorization: Bearer 手動發送」**：「手動」指的是由前端工程師寫 JavaScript 程式碼主動將 Token 放入 HTTP Header，而不是由瀏覽器底層自動完成。傳統 Cookie 是自動模式（登入成功後端回 `Set-Cookie`，之後開發者不用寫任何程式碼）；JWT ＋ Authorization Header 是手動模式（登入成功後端在 Response Body 回傳 JSON，前端把 Token 存在記憶體或變數中，之後每次呼叫 API 都要手動組裝 Header）。
4. **差異總整理**：見本篇 (r) 的表格（原文為同一份對照表）。Gemini 的結語是：「Cookie 是瀏覽器預設的親生兒子，到哪都自動跟著；Authorization Header 是前端程式碼手動裝進行李箱的物品，惡意網站摸不到受害者的行李箱，自然就發不出帶有 JWT 的合法請求。」

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
| --- | --- | --- |
| Gemini 對話〈Cookie 隔離與登入狀態解析〉 | https://gemini.google.com/app/e0228a3107b0433a | 對話日期 2026-08-31，擷取於 2026-09-01 |
| Gemini 對話〈瀏覽器 Cookie 與請求安全解析〉 | https://gemini.google.com/app/3d4429ab61f43591 | 對話日期 2026-08-31，擷取於 2026-09-01 |
| MDN — Using HTTP cookies（`Domain`、`Path`、`SameSite` 屬性定義） | https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies | MDN 文件，查證於 2026-09-01 |
| MDN — Set-Cookie `SameSite` 指令（Strict／Lax／None 定義、Lax 預設的 2 分鐘 POST 例外） | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie | MDN 文件，查證於 2026-09-01，(d-3) 部分於 2026-11-30 重新核對 |
| MDN Glossary — Site（可註冊網域、port 忽略、schemeful same-site） | https://developer.mozilla.org/en-US/docs/Glossary/Site | 頁面標示最後修改 2026-01-05，查證於 2026-11-30 |
| MDN — Same-origin policy（Origin ＝ Protocol ＋ Domain ＋ Port） | https://developer.mozilla.org/en-US/docs/Web/Security/Same-origin_policy | MDN 文件，查證於 2026-09-01 |
| OWASP — Cross-Site Request Forgery Prevention Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html | OWASP Cheat Sheet Series，查證於 2026-09-01 |
| RFC 6265bis — Cookies: HTTP State Management Mechanism（`SameSite` 規範來源） | https://datatracker.ietf.org/doc/draft-ietf-httpbis-rfc6265bis/ | IETF 草案，查證於 2026-09-01 |
| MDN — Request.credentials（omit、same-origin、include 定義） | https://developer.mozilla.org/en-US/docs/Web/API/Request/credentials | 頁面標示最後修改 2025-05-19，查證於 2026-10-11 |
| MDN — Using Fetch（credentials 與 CORS、SameSite 注意事項） | https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch | 頁面標示最後修改 2025-08-20，查證於 2026-10-11 |
| 本篇圖解 | `obsidian-attachment/學習資安_圖解_CSRF流程-Cookie自動夾帶vs-Bearer手動夾帶_2026-09-01.svg` | 繪製於 2026-09-01 |

---

*由 Gemini 對話自動整理 · 更新於 2026-11-30（補 SameSite 三個值與 site 定義）*
