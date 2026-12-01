---
title: Vercel 穩健性評估：優勢與風險
type: topic-note
source: Gemini
tags: [gemini, vercel, deployment]
sources:
  - https://gemini.google.com/app/3410b9eb272a0739
updated: 2026-11-23
---

# Vercel 穩健性評估：優勢與風險

使用者問 Vercel 是否已算穩健，Gemini 回答截斷於資料層段落。

本篇重點 a–c，共 3 個。

## 重點整理

### (a) 穩健的地方

對 React／Next.js 整合最完整：Git push 自動 Preview Deployment、全球 CDN、ISR 與快取成熟。
Fluid compute：I/O 等待不計入 Active CPU，支援併發。
側專案與原型上線快，免自己寫 CI/CD。

### (b) 不夠穩健的地方

平台仍有故障紀錄（Gemini 提到 2025-08 資料庫相關與 2026-02 快取依賴相關事故）。
流量大時計費曲線陡峭（Fast Data Transfer、Edge Requests、Active CPU 等）。
原生資料層收斂，Vercel KV 走向淘汰，儲存多靠 Marketplace 外部服務。

### (c) ⚠️ 存疑/更正

事故日期與 Pro 最高 800 秒等數字為 Gemini 引用，未經本篇查證，使用前請對照官方 changelog 與 status 頁。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| Vercel 官方價格 | https://vercel.com/pricing | 未查證，請核對 |
| Vercel Status | https://www.vercel-status.com/ | 未查證 |
| Gemini 對話原文 | https://gemini.google.com/app/3410b9eb272a0739 | 整理於 2026-11-23 |
