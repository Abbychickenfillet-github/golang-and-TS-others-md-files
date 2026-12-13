---
title: Node inspector port 與 VS Code 中斷點：網頁為什麼一直轉圈
type: topic-note
tags: [Breakpoint（中斷點）, 停住的是整個 JS 執行緒, 照執行順序停, 斷點下在 await 前後, 宣告行在模組載入時就執行, Call Stack（呼叫堆疊）, Node Inspector, WebSocket Protocol（WebSocket 協定）, PID（程序編號）]
related:
  - "[[fetch-Response-ok與HTTP狀態碼-Request-url]]"
  - "[[DevTools-Performance-面板-渲染管線與Repaint判讀]]"
sources:
  - https://www.rfc-editor.org/rfc/rfc6455
  - https://nodejs.org/en/learn/getting-started/debugging
  - https://code.visualstudio.com/docs/debugtest/debugging
  - https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules/Module_graph
updated: 2026-12-13
---

# Node inspector port 與 VS Code 中斷點：網頁為什麼一直轉圈

完整內容在互動版：[debugger-VSCode中斷點與Node-inspector-網頁一直轉圈-互動版.html](debugger-VSCode中斷點與Node-inspector-網頁一直轉圈-互動版.html)

| 重點 | 一句話 |
|---|---|
| 轉圈原因 | router server 在 SSR 時停在 use-auth.js 第 84 行的中斷點，整條 JS 執行緒暫停 |
| 9230 回 400 | inspector 只接受 WebSocket，網址列送出的是一般 HTTP GET |
| 多個中斷點 | 一次只停一個：執行時最先遇到的那一個；F5 跑到下一個被執行到的 |
| 註冊流程斷點地圖 | 下在 await 那一行與下一個陳述式；函式宣告行（如 user.service.js 175）在模組第一次被 import 時就執行，不適合下斷點 |
| 空心灰圈 | 偵錯器沒辦法登記這個斷點，不是「已經執行過」 |

相關：[[fetch-Response-ok與HTTP狀態碼-Request-url]]（await 與 F5 偵錯步驟）、[[DevTools-Performance-面板-渲染管線與Repaint判讀]]（主線程）
