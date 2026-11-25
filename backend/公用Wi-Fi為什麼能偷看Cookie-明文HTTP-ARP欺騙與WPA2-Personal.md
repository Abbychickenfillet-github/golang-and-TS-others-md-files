---
title: "公用 Wi-Fi 為什麼能偷看 Cookie｜明文 HTTP、ARP 欺騙與 WPA2-Personal"
tags:
  - network
  - security
  - cookie
  - wifi
  - arp
  - tls
updated: 2026-11-24
---

# 公用 Wi-Fi 為什麼能偷看 Cookie

主檔是互動版（含兩張圖、單字 hover、螢光筆可遮蔽）：[公用Wi-Fi為什麼能偷看Cookie-明文HTTP-ARP欺騙與WPA2-Personal-互動版](公用Wi-Fi為什麼能偷看Cookie-明文HTTP-ARP欺騙與WPA2-Personal-互動版.html)。內容只留一份在互動版。

## 三行重點

1. HTTP 的 `Cookie` 標頭是明文，在沒加密或共用密碼的 Wi-Fi 上，同一個區域網路裡的人收得到封包就讀得到。
2. ARP（Address Resolution Protocol，位址解析協定）不驗證回答的人，攻擊者可以假裝成路由器，讓你的流量先經過他。
3. `Secure` cookie 加 HTTPS 讓偷到的只是密文；`HttpOnly` 防的是頁面裡的 JS，跟這件事無關。

## 相關筆記

- [[1-Cookie-與-Session]]
- [[DNS查詢-TCP與TLS握手RTT-邊緣節點與網頁效能]]
- [[SonarLint憑證警告-CaptivePortal攔截與MITM誤判]]
