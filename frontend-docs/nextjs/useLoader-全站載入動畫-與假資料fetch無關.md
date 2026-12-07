---
title: useLoader 全站載入動畫 — 與頁面裡的假資料 fetch 無關
type: topic-note
source: claude-code
tags: [LoaderProvider, showLoader／hideLoader, close 參數決定誰關動畫, 假資料 API（Fake REST API）]
related:
  - "[[App-Router與Pages-Router-RSC與Streaming-SSR-loading與error約定]]"
  - "[[Axios-vs-Fetch-回應解析與錯誤處理]]"
updated: 2026-12-04
---

# useLoader 全站載入動畫 — 與頁面裡的假資料 fetch 無關

本篇重點 a–j，共 10 個。專案：`next-one-main`，檔案：`app/loader/page.js`、`hooks/use-loader/index.js`、`app/providers.js`。

## a. 那個 fetch 抓的是什麼

網址 `https://my-json-server.typicode.com/eyesofkids/json-fake-data/products` 對應 GitHub repo `eyesofkids/json-fake-data` 的 `db.json` 裡的 `products` 這個 key（2026-12-04 實際抓 `db.json` 驗證）。

| 項目 | 實測結果 |
|---|---|
| `db.json` 頂層 key | `users`（21 筆）、`products`（12 筆）、`favorites`（8 筆） |
| `products` 單筆欄位 | `id`、`name`、`description`、`price`、`category`、`stock`、`image_url`、`created_at`、`updated_at` |
| 第 1 筆範例 | iPhone 15 Pro，7999，手機，庫存 50 |
| 頁面怎麼用 | `setProducts(data)`，再用 `<p>{v.name}</p>` 列出商品名稱 |
| 服務現況 | 2026-12-04 用 curl 打 `my-json-server.typicode.com`，首頁與 `/products` 都回 HTTP 530（Cloudflare 錯誤碼 1016） |

這些資料是教學用的假資料，內容與專案的業務無關。

## b. fetch 與 loader 的關係：只借用「要等一下」這件事

`useLoader` 的動畫開關不看 fetch 的結果。頁面裡的 fetch 只是提供一個「非同步、要花時間」的動作，讓人看得到載入動畫。

| 步驟 | 程式 | 實際效果 |
|---|---|---|
| 1 | `showLoader()` | `setShow(true)`，動畫出現 |
| 2 | `LoaderProvider` 內部 | `close` 有值時，自己用 `timeout(close * 1000)` 排定關閉 |
| 3 | `trialAsyncCall()` | 抓假資料，與動畫開關沒有互相等待 |
| 4 | `.then(delay(3000)).then(hideLoader)` | `hideLoader` 只在 `close` 為 0 時才會關動畫 |

## c. 目前全站設定下，hideLoader 與 delay(3000) 是無效的

`app/providers.js` 寫 `<LoaderProvider close={2} …>`，`close` 不是 0。`hooks/use-loader/index.js` 的 `hideLoader` 是 `() => (!close ? setShow(false) : null)`，`close` 為 2 時直接回傳 `null`。結果是動畫固定在 `showLoader()` 後 2 秒關閉，不管 fetch 花 0.1 秒或失敗。頁面註解「手動控制關閉才有用」說的就是這件事。

## d. 有沒有動畫、服務掛掉時頁面長怎樣（2026-12-04 開發伺服器實測）

動畫元件是 `app/providers.js` 傳給 `LoaderProvider` 的 `ReactLoader`，內容是 `react-lottie-player` 套件播放現成的 Lottie 檔 `react.json`（After Effects 輸出，v4.6.3，7992 bytes，顯示尺寸 100×100；不是專案自己寫的動畫，圖案沒有截圖確認）。專案自己寫的只有外層包裝 `react-loader.js`、`lottie-animation.js` 與 `loader.module.scss`；`DefaultLoader`（CSS 旋轉圓圈）與 `TextLoader`（文字跳動）才是純 CSS 自寫。它放在 `{children}` 旁邊，是 `position: fixed`、`z-index: 9999` 的半透明全螢幕遮罩，所以不管頁面本身回傳什麼，只要 `show` 為 true 就會蓋在畫面上。

| 觀察項目 | 實測結果 |
|---|---|
| 從首頁用 `window.next.router.push('/loader')` 進入後，遮罩的 `display` | 約 0–2.1 秒為 `block`，約 2.3 秒起為 `none`（動畫自己關） |
| 頁面 `main` 內容 | 空的：`products` 初始是 `[]`，`if (!products.length) return <></>` |
| console | fetch 被 CORS 擋下（服務掛掉時回應沒有 `Access-Control-Allow-Origin`），`res.json()` 之前就丟 `Failed to fetch` |

所以目前進 `/loader` 只看得到一個 2 秒的動畫，之後是空白頁。

## e. 這支頁面原本的目的

檔案在初始提交 `d6c6c8f`（2025-06-23）就存在。頁面註解寫的目的是示範「手動控制關閉」：`<LoaderProvider close={0}>` 時，`showLoader()` 開動畫，非同步動作做完再 `hideLoader()` 關。全站目前是 `close={2}`（自動關），所以這個示範的手動關閉那一半沒有被用到。URL 指向 `eyesofkids` 的 repo，推測來自課程範例；沒有查到出處，不當事實寫。

## f. 想抓有意義的資料：專案自己的公開 API

`app/api/featured-shares/route.js` 的 `GET` 不用登入，回傳 `{ status, data: [...], message }`，每筆有 `id`、`title`、`userName`、`starCount`。把 fetch 換成 `fetch('/api/featured-shares')`、取 `json.data`、顯示 `v.title`（不是 `v.name`），就是抓真實資料，且要查資料庫，載入時間是真的。

## g. 新增 SVG 時鐘 loader：只要一個元件加幾行 CSS

`LoaderProvider` 只要求 `CustomLoader` 是一個「收 `show` 屬性、自己決定怎麼畫」的元件，所以新增動畫不用改 `useLoader`。

| 檔案 | 內容 |
|---|---|
| `hooks/use-loader/loaders/clock-loader.js` | 匯出 `ClockLoader({ show })`；內嵌 SVG（`viewBox` 0–100）畫表盤、12 個刻度、時針、分針、圓心點；`show` 為 false 時加 `clock-loader--hide`（`display:none`） |
| `hooks/use-loader/loader.module.scss` | `.clock-loader-bg`（全螢幕半透明遮罩）、`.clock-loader`（置中 6em）、指針用 `@keyframes clock-spin` 旋轉；`transform-origin: 50px 50px` 讓指針繞 viewBox 正中央轉 |
| 動畫時間 | 分針 2 秒一圈、時針 24 秒一圈（分針是時針的 12 倍快） |

2026-12-04 已把全站換成時鐘：`app/providers.js` 改成 `import { ClockLoader } from '@/hooks/use-loader/loaders/clock-loader'` 與 `<LoaderProvider close={2} CustomLoader={ClockLoader}>`，原本的 `ReactLoader` import 留成註解。用開發伺服器實測：置中 96×96，分針 0.5 秒轉約 93°、時針約 7°，與設定相符；進 `/loader` 後遮罩顯示約 2 秒就自動關閉，DOM 裡已沒有 `react-loader` 元素。

與 Lottie 版（`ReactLoader`）的差別：SVG 版沒有 JSON 檔與 `react-lottie-player` 的執行成本，樣式用 CSS 就能改；Lottie 版適合設計師在 After Effects 做好的複雜動畫。

## h. 全站 loader 使用地圖（2026-12-04 用 grep 盤點）

| 檔案 | 怎麼用 | 狀態 |
|---|---|---|
| `app/providers.js` | 放 `LoaderProvider close={2} CustomLoader={ClockLoader}`，包住整個網站 | 必要 |
| `app/loading.js` | 掛載時呼叫 `showLoader()`；檔頭註解寫「當頁面載入時顯示的載入動畫」 | 必要，全站換頁的主要觸發點 |
| `app/(rsc)/rsc/loading.js` | 同上，只管 `/rsc` | 使用中 |
| `app/user/login/page.js` | 送出表單時 `showLoader()`，`finally` 裡 `hideLoader()` | 使用中，但 `close={2}` 時 `hideLoader` 無效，登入超過 2 秒動畫會先消失 |
| `app/dashboard/page.js` | `useEffect` 裡 `showLoader()`，登入完成 `hideLoader()` | 使用中，同上；另有疑點未驗證（見下） |
| `app/loader/page.js`、`app/loader/placeholder/page.js` | 示範頁，沒有任何連結指向它們 | 示範用 |
| `components/loader-layer/index.js` | 掛載就 `showLoader()`，但沒有任何檔案 import 它 | 未使用 |
| `hooks/use-loader/loaders/cat-loader.js`、`nike-loader.js`、`react-loader.js` | `providers.js` 裡只剩註解行；用到 `lottie-animation.js`、`assets/*.json` 與套件 `react-lottie-player`（`package.json` 之外沒人用） | 未使用 |
| `TextLoader` 與 `LoaderProvider` 的 `text`、`global` 參數 | `providers.js` 沒傳這兩個參數 | 未使用 |
| `components/css-loader` | 7 個頁面（line-pay callback、忘記密碼、line-login、profile 等）直接 import，是獨立的 CSS 旋轉圈，不經過 `useLoader` | 使用中，與全站 loader 無關 |

疑點（讀程式推論，未驗證）：`dashboard/page.js` 的 `useEffect` 依賴 `showLoader`、`hideLoader`，而 `LoaderProvider` 每次渲染都建立新的函式，動畫關閉（`setShow(false)`）後可能又觸發 effect 重新顯示。未登入進 `/dashboard` 會立刻導向登入頁，沒辦法在這個狀態驗證。

## i. 2026-12-04 清理紀錄：程式碼已清，檔案由 Abby 自己刪

| 項目 | 狀態 |
|---|---|
| `loader.module.scss` | 已刪 `.loading-text*`、`.react-loader*`、`.cat-loader*`、`.nike-loader*` 與 `@keyframes l`，只剩預設圓圈與時鐘 |
| `hooks/use-loader/index.js` | 已移除 `text`、`global` 參數、`TextLoader`、依路徑變化觸發的 `useEffect`、`usePathname`；`close`、`CustomLoader` 保留 |
| `app/providers.js` | 已刪三行被註解掉的 `ReactLoader`／`CatLoader`／`NikeLoader` import |
| 尚未刪的檔案（無任何 import） | `app/loader/page.js`、`components/loader-layer/`、`hooks/use-loader/loaders/` 的 `cat-loader.js`、`nike-loader.js`、`react-loader.js`、`lottie-animation.js`、`text-loader.js`、`assets/` |
| 尚未移除的套件 | `package.json` 的 `react-lottie-player`；等上面檔案刪完再 `npm uninstall` |
| 保留 | `app/loader/placeholder`（骨架畫面示範）、`default-loader.js`（`LoaderProvider` 的預設動畫） |

清理後實測：從首頁導向 `/loader/placeholder`，時鐘遮罩出現約 2 秒後自動關閉，ESLint 通過。刪除的指令被權限拒絕，所以檔案刪除改由 Abby 執行。

## j. showLoader() 是誰先呼叫的（觸發機制）

`LoaderProvider` 自己不會開動畫；`showLoader` 只是一個函式，要有人呼叫（2026-12-04 清理後 `global` 參數已移除，換頁不再自動觸發）。呼叫的來源有三種：

| 觸發來源 | 檔案 | 什麼時候呼叫 |
|---|---|---|
| Next.js 的 `loading.js` | `app/loading.js`、`app/(rsc)/rsc/loading.js` | 官方說法：`loading.js` 在路由區段內容串流進來之前，顯示即時的載入畫面；它掛載時的 `useEffect` 呼叫 `showLoader()` |
| 頁面掛載時的 `useEffect` | `app/dashboard/page.js` | 進頁面就呼叫 |
| 事件處理函式 | `app/user/login/page.js` | 按下登入、送出表單時呼叫 |

呼叫後的流程：`showLoader()` 執行 `setShow(true)`，並排一個 `close` 秒的計時器 → `LoaderProvider` 把 `show` 傳給 `ClockLoader` → 遮罩 `display: block` → 計時器到期 `setShow(false)` → 遮罩消失。

實測（2026-12-04，開發伺服器，從首頁 `router.push`）：`/about` 自己沒有呼叫 `showLoader`，但頁面載入較慢時遮罩出現了；`/intro` 載入很快，遮罩沒有出現。所以 `loading.js` 只在頁面「來不及立刻出來」時才會觸發，不是每次換頁都會。正式環境的行為沒有實測。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| `db.json` 內容 | [eyesofkids/json-fake-data](https://github.com/eyesofkids/json-fake-data)，`master` 分支 `db.json` | 2026-12-04 curl 取得；repo 最後 push 2026-06-09 |
| My JSON Server 的路徑對應規則 | 沒有查到可打開的官方說明（`typicode/my-json-server` 的 README 回 404，網站回 530），所以本篇不寫它的運作細節，只寫上面實測到的結果 | 2026-12-04 |
| `useLoader` 行為 | 專案 `hooks/use-loader/index.js`、`app/providers.js`、`app/loader/page.js`、`hooks/use-loader/loaders/react-loader.js`、`lottie-animation.js`、`loader.module.scss` | 2026-12-04 讀原始碼 |
| 動畫顯示時間與 console 錯誤 | 本機 `npm run dev`（port 3001）的 `/loader` 頁，用瀏覽器 JavaScript 每 250ms 取樣遮罩 `display` | 2026-12-04 實測 |
| `loading.js` 的作用 | [Next.js 文件：loading.js](https://nextjs.org/docs/app/api-reference/file-conventions/loading) | 2026-12-04 curl 取得頁面文字 |
| 公開 API 回傳格式 | 專案 `app/api/featured-shares/route.js` 的 `GET` | 2026-12-04 讀原始碼，未實際呼叫 |
