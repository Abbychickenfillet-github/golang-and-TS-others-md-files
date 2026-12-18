---
title: "fetch 的 Response、res.ok 與 HTTP 狀態碼，Request.url 與 Service Worker"
tags:
  - fetch
  - http
  - service-worker
  - web-api
updated: 2026-11-28
---

# fetch 的 Response、res.ok 與 HTTP 狀態碼，Request.url 與 Service Worker

完整內容、流程圖、實驗結果與自我測驗在互動版：[[fetch-Response-ok與HTTP狀態碼-Request-url-互動版.html|互動版]]。實驗程式 `fetch-標頭先到內容後到-demo.mjs` 在同資料夾。

| 重點 | 一句話 |
|---|---|
| fetch 的 Promise | 標頭到達就 fulfilled，值是 Response 物件；內容要再等 `res.json()` |
| `res.ok` | 只有 200～299 為 true，**3xx 不是**；404、500 不會 reject，只有連不上才 reject |
| 1xx、HEAD、TRACE | 1xx 是中途的 interim response；HEAD 只回標頭；TRACE 把收到的請求送回來。全部 64 個已指派狀態碼在互動版第 2 節 |
| `Request.url` | 唯讀的絕對網址字串，相對網址以當前頁面為基準補成絕對網址；Node 伺服器的 `req.url` 只有路徑，是另一個東西 |
| Service Worker | 坐在網頁與網路之間的代理，監聽 `fetch` 事件，靠 `request.url` 決定怎麼處理每個請求 |

## 相關筆記

[[HTTP-Headers-Request與Response-誰送給誰]]、[[事件循環-Event-Loop-微任務與巨任務]]、[[XMLHttpRequest-CORS-explanation]]

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| Response.ok | https://developer.mozilla.org/en-US/docs/Web/API/Response/ok | 查證 2026-11-28 |
| Request.url | https://developer.mozilla.org/en-US/docs/Web/API/Request/url | 查證 2026-11-28 |
| Service Worker API | https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API | 查證 2026-11-28 |
| HTTP 狀態碼 | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Status | 查證 2026-11-28 |
| createServer、message.url | https://nodejs.org/api/http.html | v26.13.1，查證 2026-11-28 |
