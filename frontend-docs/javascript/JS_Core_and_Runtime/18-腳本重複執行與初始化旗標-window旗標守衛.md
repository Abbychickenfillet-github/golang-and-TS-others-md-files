---
tags: [javascript, runtime, IIFE]
sources:
  - https://nextjs.org/docs/app/guides/scripts
  - https://developer.mozilla.org/zh-TW/docs/Web/API/Window
---
# 腳本重複執行與初始化旗標（window 旗標守衛）

主檔：[[18-腳本重複執行與初始化旗標-window旗標守衛-互動版]]

## 大綱
- [[#一句話]]
- [[#資料來源（含查證時間）]]

## 一句話
- `if (window.__notesInit) return;` 是 **runtime** 的防呆，不是打包。
	- 它擋的是「同一頁、同一個 window 裡，同一支腳本被執行第二次」。
	- Live Server 存檔後整頁重新載入會建立新的 window，旗標跟著重置，所以不影響開發。
- 相關：[[IIFE-stepper-link-pattern]]、[[05-作用域-scope-global-function-block]]

## 資料來源（含查證時間）
| 主題 | 連結 | 版本／時間 |
|---|---|---|
| next/script 只載入一次 | https://nextjs.org/docs/app/guides/scripts | Next.js 16，2026-11-16 查證 |
| window 全域物件 | https://developer.mozilla.org/zh-TW/docs/Web/API/Window | 2026-11-16 查證 |
