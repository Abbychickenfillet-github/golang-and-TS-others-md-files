---
title: "CSS 自訂屬性（Custom Properties）：--bg 是什麼、var() 怎麼讀"
type: topic-note
tags: [css, custom-properties, css-variables, var, theming, dark-mode]
related:
  - "[[前端開發工具-打包編譯Lint與Parser]]"
updated: 2026-12-21
---

# CSS 自訂屬性（`--bg` 與 `var()`）

> 你在 widget 看到的 `background: var(--bg)` 就是這個機制。**先單獨這一篇**；之後要跟其他 CSS 語法整合再另寫整合篇。
>
> **本篇重點 (a)–(h)，共 8 個**（並排、無先後，用字母）。

---

## (a) `--bg` 是「CSS 自訂屬性（Custom Property）」，俗稱「CSS 變數」

**任何以兩個連字號 `--` 開頭的名字**（`--bg`、`--text`、`--accent`）都是一個 CSS 自訂屬性。**你宣告它、存一個值進去，之後用 `var()` 讀出來。** 名字大小寫敏感（`--bg` ≠ `--BG`）。

```css
:root {              /* 通常宣告在 :root（＝ <html>），讓全站都讀得到 */
  --bg: #0f1420;
  --text: #e8edf6;
}
body {
  background: var(--bg);   /* 讀 --bg → #0f1420 */
  color: var(--text);      /* 讀 --text → #e8edf6 */
}
```

## (b) 兩個動作分清楚：**宣告**（`--bg: 值`）vs **讀取**（`var(--bg)`）

| 動作 | 語法 | 意思 |
|---|---|---|
| 宣告/賦值 | `--bg: #0f1420;` | 把值存進這個自訂屬性（左邊 `--bg` 是名字、右邊是值） |
| 讀取/使用 | `var(--bg)` | 把 `--bg` 的值取出來，放在某個屬性的值的位置 |

**主詞動詞受詞**：`:root` **宣告** `--bg`；`body` **用 `var()` 讀** `--bg` 當背景色。

## (c) `var()` 可以給「後備值（fallback）」

`var(--bg, white)`：**如果 `--bg` 沒被宣告（或無效），就用逗號後面的 `white`**。避免變數漏設時整個屬性失效。

```css
color: var(--text, #333);   /* --text 沒設就用 #333 */
```

**實例：共用 CSS 沒載入，SVG 方塊變全黑**

遇到的問題：同一份筆記 HTML，用 Chrome 打開時流程圖正常，在 Claude 桌面版的預覽窗打開時方塊全黑。這段要回答為什麼。

```mermaid
flowchart LR
  A["預覽窗沒有套用<br/>assets/note-theme.css"] --> B["--card 沒有被宣告"]
  B --> C["fill: var(--card)<br/>沒有備用值，宣告失效"]
  C --> D["fill 改用繼承值<br/>上層也沒設，就是初始值 black"]
  D --> E["方塊全黑"]
```

| 檢查項目 | 結果 |
|---|---|
| 引入路徑 `../assets/note-theme.css` 對不對 | 對，檔案存在，`--card` 就宣告在裡面 |
| 用 Chrome 直接開同一個檔案 | 共用 CSS 有載入，方塊正常 |
| 預覽窗怎麼顯示這個檔案 | 筆記不在 Claude 當時開啟的專案資料夾裡，預覽工具回報這種頁面會關閉 script |
| 預覽窗為什麼連 CSS 也沒套用 | ⚠️ 推論：和上一列是同一個限制。工具只明說關閉 script，沒有提到 CSS |

所以問題不在 CSS 檔案，而在打開它的環境。解法是替關鍵顏色加備用值：`fill: var(--card, oklch(0.98 0.01 240))`。

案例筆記：[[ADK-Go-接通Gemini-API-Key與SSE串流-互動版.html]]

## (d) 它會「繼承」而且「跟著層疊（cascade）」——所以能做主題/暗色模式

自訂屬性**會沿 DOM 往下繼承**：在哪個元素宣告，它自己和**子孫**都讀得到；在 `:root` 宣告就是全站可讀。**在子層重新宣告可覆蓋上層**，這就是暗色模式的原理：

```css
:root        { --bg: white; --text: black; }   /* 預設亮色 */
.dark        { --bg: #0f1420; --text: #e8edf6; }/* 加 class 就整片變暗 */
```

只要在最外層 `<body class="dark">` 切一個 class，底下所有用 `var(--bg)` 的元素**自動**換色，不用逐個改。

## (e) 跟 Sass/Less 的 `$變數` 差在哪：**runtime vs build-time**

| | CSS 自訂屬性 `--bg` | Sass/Less 變數 `$bg` |
|---|---|---|
| 何時存在 | **runtime**（活在瀏覽器、可被 JS 改、可即時切換） | **build-time**（編譯成 CSS 後就消失，是死值） |
| 誰處理 | 瀏覽器 CSS 引擎 | Sass/Less 編譯器（build 時） |
| 能否動態改 | 能（`document.documentElement.style.setProperty('--bg', 'red')`） | 不能（編譯完就固定） |
| 會不會繼承/層疊 | 會 | 不會（純文字替換） |

一句話：**`--bg` 是「活的、瀏覽器端的變數」；Sass `$bg` 是「build 時就被替換掉的死值」。** 這也是為什麼主題切換、暗色模式一定用 `--bg` 這種 CSS 自訂屬性，不用 Sass 變數。

![Sass 變數與 CSS 變數的流程圖](images/sass變數-vs-css變數-編譯時與執行期-流程圖.svg)

延伸：[[為了將固定深色背景自動調整成白色字]]。

## (f) 用 JS 讀寫（做主題切換就靠這個）

```js
// 讀
getComputedStyle(document.documentElement).getPropertyValue('--bg');
// 寫（即時整片換色）
document.documentElement.style.setProperty('--bg', '#123');
```

## (g) 背景變深，文字自動變白

整理在 [[為了將固定深色背景自動調整成白色字]]：Sass 變數與 CSS 變數的流程圖、三種做法（CSS 變數、`contrast-color()`、Sass 函式）、`#1a202c` 是什麼黑色。

## (h) `.indent` 和 `--indent` 差在哪

遇到的問題：Abby-notes 的 CSS 同時有 `.indent { margin-left: var(--indent); }` 和 `:root { --indent: 4ch; }`，兩個名字都叫 indent，分不清誰是誰。

| 寫法 | 種類 | 作用 | 在 Abby-notes 的位置 |
|---|---|---|---|
| `.indent { … }` | 類別選擇器（class selector）規則 | 挑出 `class="indent"` 的元素，套用大括號裡的樣式 | 各篇筆記自己的 `<style>` |
| `--indent: 4ch;` | 自訂屬性（custom property）宣告 | 把值 `4ch` 存進名字 `--indent` | `assets/notes.css` 的 `:root` |
| `var(--indent)` | `var()` 函式 | 在屬性值的位置，取出 `--indent` 存的值 | `margin-left: var(--indent)` |

分工是：`.indent` 決定「誰要縮排」，`--indent` 決定「縮多少」。`var()` 只能放在屬性值裡，不能放在屬性名稱或選擇器裡（MDN 原文：cannot be used in property names, selectors），所以「誰」一定要靠選擇器來挑。

| 單位 | 代表什麼 | 在本 vault 的實測 |
|---|---|---|
| `em`、`px` | 這次沒有查證它們的定義，不寫 | 各篇舊 `.indent` 的數字不一致：`1.6em`、`26px`、`28px` 三種 |
| `ch` | 這個元素字型裡「0」字形的寬度（MDN：advance measure of the glyph 0） | 字級 16px 時 `4ch` 量到 32px（2026-12-18，Chromium 量測） |

舊筆記的 `.indent` 各自多帶了別的樣式：10 篇有 `color`（`var(--muted)` 或 `var(--sub)`），部分還有 `font-size`、`border-left`。縮排本身只需要 `margin-left`，空白不是字，沒有顏色可設；這些是各篇自己加的裝飾，不是縮排的一部分。

---

## 相關筆記
- [[前端開發工具-打包編譯Lint與Parser]] —— Sass/Less 這類「build-time 才處理」的工具屬於打包/轉譯階段

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| CSS 自訂屬性（Custom Properties／CSS variables） | https://developer.mozilla.org/en-US/docs/Web/CSS/Using_CSS_custom_properties | MDN，2026-09-09 查 |
| `var()` 函式與 fallback | https://developer.mozilla.org/en-US/docs/Web/CSS/var | MDN，2026-09-09 查 |
| 變數不存在又沒有備用值時，宣告失效（第 (c) 節） | https://www.w3.org/TR/css-variables-1/#invalid-variables | W3C Candidate Recommendation Snapshot，2022-06-16，2026-12-21 查 |
| SVG `fill` 的初始值是 black、會繼承（第 (c) 節） | https://www.w3.org/TR/SVG2/painting.html#FillProperty | W3C SVG 2，2026-12-21 查 |
| `--*`（自訂屬性語法） | https://developer.mozilla.org/en-US/docs/Web/CSS/--* | MDN，2026-09-09 查 |
| `var()` 不能用在屬性名稱與選擇器（第 (h) 節） | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/var | MDN，頁面 Last modified 2026-09-10，2026-12-18 查 |
| 類別選擇器 `.class_name`（第 (h) 節） | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Selectors/Class_selectors | MDN，頁面 Last modified 2025-11-07，2026-12-18 查 |
| `ch` 單位的定義（第 (h) 節） | https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Values/length | MDN，頁面 Last modified 2026-07-08，2026-12-18 查 |

