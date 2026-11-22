---
title: CSS容器查詢單位-cqh-cqw與100svh的差別
type: topic-note
source: Claude Code
tags: [css, container-query, viewport-units, next.js, 前端]
updated: 2026-11-21
---

# cqh、cqw 與 100svh 的差別

互動版：[CSS容器查詢單位-cqh-cqw與100svh的差別-互動版.html](CSS容器查詢單位-cqh-cqw與100svh的差別-互動版.html)

1. `cqw`、`cqh` 是容器內容區寬、高的 1%；`vw`、`svh` 的基準是視窗。
2. 這個站的 `<main>` 自己有捲軸，首頁可視高度（745px）小於視窗（900px），時鐘用 `100cqh` 才不會比可視區高。
3. 容器只有 `min-height`、`height: auto` 時，Chrome 把 `100cqh` 算成 0，要給明確的 `height`。

相關筆記：[[SVG-viewBox座標系統-起算點與負值平移]]、[[CSS色彩空間-色相色度明度與Oklab-Oklch]]、[[CSS自訂屬性-custom-properties-var與雙連字號變數]]、[[00-CSS觀念複習地圖與資料夾索引]]

來源：next-one-time-tracker 的 `docs/superpowers/plans/2026-11-21-homepage-clock.md`（含 cqh、cqw 說明）。
