---
title: server-only 套件與 SSR 不是同一件事
type: topic-note
source: Gemini
tags: [gemini, nextjs, server-only, SSR, RSC]
sources:
  - https://gemini.google.com/app/a7c7b81d04ea877a
updated: 2026-11-22
---
# server-only 套件與 SSR 不是同一件事

本篇重點 a–e，共 5 個。

## 重點整理

(a) <mark style="background: #ADCCFFA6;">server-only</mark>：模組層級、建置期的防呆守門員。模組一旦被 Client Component 引用就報錯，避免密鑰、DB 連線、內部 API token 被打包進 Client Bundle。

(b) <mark style="background: #ADCCFFA6;">SSR（Server-Side Rendering）</mark>：頁面或元件在伺服器產出 HTML 的渲染策略與時機（請求時或建置時），目的是首屏內容與 SEO。

(c) 差異表：

| 維度 | server-only | SSR |
|---|---|---|
| 本質 | 打包邊界守門員 | 渲染機制 |
| 目的 | 防密鑰外洩 | 首屏與 SEO |
| 時機 | 打包／編譯檢查 | 請求或建置的渲染階段 |

(d) 三個盲點：
1. 目前只在伺服器跑，不代表可以不加 `import 'server-only'`，否則日後被 `'use client'` 元件引用會被捲進前端 bundle。
2. RSC 在伺服器執行 ≠ 每次請求都重算的 SSR，可能是靜態預渲染或快取；`cookies()` 這類動態 API 才讓渲染落在請求階段。
3. Client Component 初始載入也會經伺服器產出 HTML 做 hydration，但不代表能安全存取私密資料。

(e) <mark style="background: #BBFABBA6;">實務搭配</mark>：把查 DB、打私密 API、讀 process.env 密鑰的函式獨立成模組並在頂部加 `import 'server-only'`，由 Server Component 呼叫後，只把過濾、可序列化的 props 傳給 `'use client'` 元件。關聯：[[frontend-docs/nextjs/App-Router與Pages-Router-RSC與Streaming-SSR-loading與error約定]]。

## 各對話來源

### server-only 與 SSR（2026-11-22）— https://gemini.google.com/app/a7c7b81d04ea877a

使用者：server-only 跟 ssr 是畫上等號的嗎
Gemini：不是，server-only 是模組層級打包邊界，SSR 是渲染策略（內容已整合於上方重點整理）。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| server-only | [Next.js 文件](https://nextjs.org/docs/app/getting-started/server-and-client-components) | Gemini 引用，2026-11-22 未重新查證；⚠️ 對話中引用標註（Strapi/支付宝等）來源可疑，建議以官方文件為準 |
