---
title: "CSS background 屬性總整理：image、size、origin、clip 與簡寫"
---

# CSS background 屬性總整理

> 完整內容（每個屬性都有看得到結果的範例、origin 與 clip 的互動圖、綜合範例、自我測驗）在 [[CSS-background-屬性總整理-互動版]]。`background-position` 有專篇：[[background-position-點對點對齊-互動版]]。

| 屬性 | 一句話 | 初始值 |
|---|---|---|
| `background-image` | 畫哪些圖（圖片或漸層），逗號疊多層，第一層在最上面 | `none` |
| `background-size` | 圖有多大：`cover` 蓋滿、`contain` 完整放進去 | `auto auto` |
| `background-origin` | 圖的起點從哪一圈算（border、padding、content） | `padding-box` |
| `background-clip` | 背景畫到哪一圈就剪掉（另有 `text`） | `border-box` |
| `background` | 簡寫：沒寫的子屬性會被重設成初始值 | 見各子屬性 |

相關：[[CSS練習位置索引]]、[[background-clip-text-文字鏤空]]
