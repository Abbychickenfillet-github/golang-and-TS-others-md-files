---
title: DNS 查詢、TCP 與 TLS 握手 RTT、邊緣節點與網頁效能
type: topic-note
source: Gemini
tags:
  - gemini
  - backend
  - network
  - dns
  - tcp
  - tls
  - https
  - rtt
  - cdn
  - edge
  - socket
  - performance
  - websocket
  - Uint8Array
aliases:
  - DNS查詢與網頁效能
  - TLS握手RTT
  - 邊緣節點Edge-Nodes
related:
  - "[[CloudFront-CDN概念與快取失效Invalidation]]"
  - "[[1-Cookie-與-Session]]"
  - "[[script載入方式+前因後果]]"
  - "[[延遲Latency-DNS遞迴查詢-TCP握手-行動網路-OSI七層串聯]]"
sources:
  - https://gemini.google.com/app/1f474e0298a19e6b
  - https://gemini.google.com/app/d3170a12b286f9b1
  - https://gemini.google.com/app/3adc7c0aa29f8a2d
  - https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work
updated: 2026-11-23
---

# DNS 查詢、TCP 與 TLS 握手 RTT、邊緣節點與網頁效能

主檔是互動版（螢光筆可遮蔽、單字 hover、自我測驗答案點擊顯示）：[DNS查詢-TCP與TLS握手RTT-邊緣節點與網頁效能-互動版](DNS查詢-TCP與TLS握手RTT-邊緣節點與網頁效能-互動版.html)。原本寫在這個 .md 的全部內容（重點 a～z、七之一、自我測驗、各對話來源）已完整搬到互動版，這裡不再保留第二份。

## 三行重點

1. 連線建立的成本依序是 DNS 查詢、TCP 三向握手（1 RTT）、TLS 握手（1.3 為 1 RTT、1.2 為 2 RTT），跨域資源要重付一次。
2. 邊緣節點（PoP）把使用者到伺服器的距離從約 10,000 公里降到約 10 公里，省下的是光纖來回的 RTT。
3. 握完手 TCP 還有慢啟動（CWND 初始約 10 個 MSS，約 14 KB），所以小檔案吃不到大頻寬。

## 相關筆記

- [[CloudFront-CDN概念與快取失效Invalidation]]
- [[1-Cookie-與-Session]]
- [[延遲Latency-DNS遞迴查詢-TCP握手-行動網路-OSI七層串聯]]
- [[公用Wi-Fi為什麼能偷看Cookie-明文HTTP-ARP欺騙與WPA2-Personal]]
- [[SonarLint憑證警告-CaptivePortal攔截與MITM誤判]]
