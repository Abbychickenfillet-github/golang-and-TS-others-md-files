---
title: HTML 文件結構:DOCTYPE、骨架、lang、charset 與 viewport
type: topic-note
source: Claude
category: 技術
tags: [html, doctype, quirks-mode, semantic-html, lang, charset, utf-8, viewport, link, href, rel, 面試]
updated: 2026-11-29
---

# HTML 文件結構:DOCTYPE、骨架、lang、charset 與 viewport

> [!quote] 📖 權威來源｜WHATWG HTML Living Standard
> 這篇的所有說法都以 WHATWG 官方規範為準。想複習細節直接點進去即可（Living Standard 代表持續更新，你點到的永遠是最新版）。
> - 規範首頁（單頁版）：[html.spec.whatwg.org](https://html.spec.whatwg.org/)
> - 多頁版（比較好導航）：[multipage](https://html.spec.whatwg.org/multipage/)
> - DOCTYPE 語法：[the-doctype](https://html.spec.whatwg.org/multipage/syntax.html#the-doctype)
> - `<html>` 根元素：[the-html-element](https://html.spec.whatwg.org/multipage/semantics.html#the-html-element)
> - `<head>`：[the-head-element](https://html.spec.whatwg.org/multipage/semantics.html#the-head-element)
> - `<body>`：[the-body-element](https://html.spec.whatwg.org/multipage/sections.html#the-body-element)
> - `<meta charset>`：[charset](https://html.spec.whatwg.org/multipage/semantics.html#charset)
> - `lang` 屬性：[the-lang-attribute](https://html.spec.whatwg.org/multipage/dom.html#the-lang-and-xml:lang-attributes)
> 
> 來源擷取日：2026-10-23｜規範標示 Last Updated：2026-10-20


> 面試常考的「最基礎卻最少人講得出所以然」的一題。把每一行 boilerplate 的**為什麼**講清楚。
![[Pasted image 20260715171107.png]]
---

## 🎯 面試常考題(速答區,詳解在對應章節)

| # | 常考問題 | 一句話速答 | 章節 |
|---|---|---|---|
| Q1 | `<!DOCTYPE html>` 是 HTML 標籤嗎? | 不是,是**文件類型宣告**,作用是叫瀏覽器進**標準模式** | §1 |
| Q2 | 不寫 DOCTYPE 會怎樣? | 掉進**怪異模式 (quirks mode)**,CSS 盒模型行為跑掉 → 跑版 | §1 |
| Q3 | 為何會有怪異模式? | **向後相容** 1990 年代照舊瀏覽器 bug 寫的舊網站 | §1 |
| Q4 | 為何 HTML5 的 DOCTYPE 這麼短? | HTML5 **不再依賴 [[SGML-標準通用標記語言\|SGML]]／[[DTD-文件類型定義\|DTD]]**,舊版 `.dtd` 網址沒用了 | §2 |
| Q5 | `<head>` 和 `<body>` 差在哪? | head=給機器的**設定**(不顯示);body=給人看的**內容** | §3 |
| Q6 | **`lang` 和 `charset` 是同一件事嗎?**(陷阱題) | **不是**。lang=哪種語言(語意);charset=bytes 怎麼解碼(編碼) | §4 |
| Q7 | 為何能用 `lang="zh-TW"`?跟 UTF-8 有關嗎? | 無關。zh-TW 是 **BCP 47 合法標籤**;能顯示中文才靠 UTF-8 | §4 |
| Q8 | 什麼是 BCP 47? | IETF「識別人類語言」的標準(核心 RFC 5646),規定語言標籤怎麼寫 | §4 |
| Q9 | 為何 `<meta charset>` 要放 head 最前面? | 瀏覽器**邊讀邊解碼**,要在讀到中文前知道編碼(前 1024 bytes) | §4 |
| Q10 | 不寫 charset 會怎樣? | 中文可能變**亂碼 (mojibake)**,如 `ä¸­æ–‡` | §4 |
| Q11 | 什麼是語意化標籤?為什麼用? | `<header>/<main>/<article>` 取代純 `<div>`,為**無障礙/SEO/可維護性** | §5 |
| Q12 | **HTML5 新增了哪些 API?** | 儲存、繪圖、通訊、裝置、背景執行緒、離線、互動、表單八大類 | §6 |
| Q13 | 為什麼手機版要寫 `<meta name="viewport" ...>`? | 不寫的話手機會用約 980px 的虛擬寬度排版再縮小，media query 與 `width` 都對不上裝置 | §4 (b-2) |
| Q14 | `<link rel="./a.css">` 哪裡錯? | **路徑放錯屬性**。`rel` 是「關係」要寫 `stylesheet`，路徑要放 `href` | §3 |
| Q15 | `href` 是什麼縮寫? | **H**yper**t**ext **REF**erence（超文字參照），指向目標資源的網址 | §3 |

---

一份最小但正確的 HTML5 文件:

```html
<!DOCTYPE html>
<html lang="zh-TW">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>頁面標題</title>
  </head>
  <body>
    <!-- 看得到的內容 -->
  </body>
</html>
```

下面逐行拆解。

---

## 1. `<!DOCTYPE html>` 是什麼

### 它不是 HTML 標籤,是「文件類型宣告 (Document Type Declaration)」

- <mark style="background: #ADCCFFA6;">它不是元素、沒有結束標籤、不能放屬性</mark>,純粹是寫在檔案**最頂端第一行**的一個指示。
- 作用對象是**瀏覽器**:告訴它「**請用標準模式 (Standards Mode) 來解析這份文件**」。

### 為什麼一定要寫?關鍵在「標準模式 vs 怪異模式」

這要回到歷史。1990 年代末,各家瀏覽器(IE、Netscape)對 CSS 的實作**各搞各的**,跟後來的 W3C 標準不一樣。等標準統一後,問題來了:**那些舊網站是照舊行為寫的,如果瀏覽器突然改成照標準跑,舊網站全部跑版。**

瀏覽器的解法是「**靠 DOCTYPE 判斷你是新網站還舊網站**」:

| 模式 | 觸發條件 | 行為 |
|---|---|---|
| <mark style="background: #BBFABBA6;">標準模式 (Standards Mode)</mark> | 有寫 `<!DOCTYPE html>` | 照現代 W3C/WHATWG 標準解析 CSS 與排版 |
| <mark style="background: #FF5582A6;">怪異模式 (Quirks Mode)</mark> | **沒寫 DOCTYPE** 或寫錯 | 模擬 1990 年代舊瀏覽器的 bug 行為,向後相容舊網站 |

> [!warning] 不寫 DOCTYPE 會怎樣?
> 瀏覽器掉進**怪異模式**,最經典的災情就是 <mark style="background: #FFF3A3A6;">CSS 盒模型 (box model) 算法不一樣</mark>——舊 IE 的 `width` 把 padding/border 算進去,標準模式不算。結果就是你的版面寬度全部對不上、跑版。**所以 DOCTYPE 是「啟用正常排版」的開關,不是裝飾。**

> 補充:還有第三種「近乎標準模式 (Almost Standards Mode)」,差別只在圖片底部那一點點空隙的處理,面試講到標準/怪異兩種就夠了。

---

## 2. 為什麼 HTML5 簡化成 `<!DOCTYPE html>`?

因為**舊版的 DOCTYPE 落落長到沒人記得住**。對比一下 HTML 4.01 的宣告:

```html
<!-- HTML 4.01 Strict —— 又長又要背 URL -->
<!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN"
  "http://www.w3.org/TR/html4/strict.dtd">

<!-- XHTML 1.0 —— 一樣冗長 -->
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Strict//EN"
  "http://www.w3.org/TR/xhtml1/DTD/xhtml1-strict.dtd">
```

### 為什麼舊版要那串東西?

舊版 HTML/XHTML 是建立在 **[[SGML-標準通用標記語言|SGML]]** 這套更早的標準之上。那串 `PUBLIC "..."` + 一個 `.dtd` 網址,是指向一份 <mark style="background: #ADCCFFA6;">[[DTD-文件類型定義|DTD]] (Document Type Definition)</mark>——理論上用來「定義並驗證這份文件用了哪些合法標籤」。

### HTML5 的突破

HTML5 **不再依賴 [[SGML-標準通用標記語言|SGML]] / [[DTD-文件類型定義|DTD]]** 了。所以那個指向 .dtd 的網址完全沒用,可以整個砍掉。

那為什麼還要留 `<!DOCTYPE html>` 這短短一句?<mark style="background: #BBFABBA6;">它存在的唯一理由,就是上面講的「讓瀏覽器進標準模式」這個開關功能。</mark>它已經是「為了觸發標準模式所需的最短字串」——短到不能再短,所以面試可以這樣總結:

> **HTML5 的 `<!DOCTYPE html>` 不再是給驗證器看的文件定義,而是純粹保留下來當「標準模式開關」的歷史遺物。**

---

## 3. 骨架:`<html>` / `<head>` / `<body>` 各自的職責

```html
<html lang="zh-TW">   <!-- 根元素,包住整份文件 -->
  <head> ... </head>  <!-- 給機器看的「設定/中繼資料」,不直接顯示 -->
  <body> ... </body>  <!-- 給人看的「內容」,顯示在畫面上 -->
</html>
```

| 元素 | 職責 | 一句話記法 |
|---|---|---|
| `<html>` | <mark style="background: #ADCCFFA6;">根元素 (root)</mark>,所有東西的最外層容器;`lang` 屬性放在這 | 整棟房子 |
| `<head>` | 放 <mark style="background: #FFF3A3A6;">中繼資料 (metadata)</mark>:charset、title、viewport、CSS/JS 連結、SEO meta。**不會顯示在頁面上** | 房子的「設定/說明書」 |
| `<body>` | 放**使用者實際看得到**的內容:文字、圖片、按鈕… | 房子裡「住人、看得到」的空間 |

核心區分:<mark style="background: #BBFABBA6;">`<head>` 是「給瀏覽器/搜尋引擎/爬蟲讀的設定」,`<body>` 是「給人看的內容」。</mark>

### `<head>` 裡最常用的 `<link>`：`rel` 與 `href` 各管什麼

`<head>` 的 `<link>` 負責把外部檔案接進這份文件，最常見的是 CSS。它靠兩個屬性分工：

| 屬性 | 全名／意思 | 回答的問題 | 寫什麼 |
|---|---|---|---|
| `rel` | relationship（關係） | 這個檔案**跟我這份文件是什麼關係**？ | 關鍵字，例如 `stylesheet`（樣式表）、`icon`（網站小圖示）、`preload` |
| `href` | **H**yper**t**ext **REF**erence（超文字參照） | 這個檔案**在哪裡**？ | 網址或路徑，例如 `./style.css` |

> 記憶提示：`href` 拆成 hypertext ＋ reference，意思是「超文字（網頁連結）要去參照的那個目的地」。`<a href="...">` 也是同一個字，兩者都是在回答「連到哪」。

```html
<!-- ✅ 正確：rel 說關係，href 給位置 -->
<link rel="stylesheet" href="./stylle.css">

<!-- ❌ 常見寫錯：把路徑塞進 rel，沒有 href，瀏覽器不知道要載入什麼，CSS 完全不生效 -->
<link rel="./stylle.css">
```

寫錯時瀏覽器**不會報錯**，只是靜默忽略，所以最容易卡在「CSS 明明寫了卻沒效果」。檢查順序：F12 的 Network 分頁有沒有出現 `.css` 的請求，沒有就先看 `<link>` 的 `rel`、`href` 有沒有寫對。

#### 順便記住：漸層是「圖片」不是「顏色」

CSS 檔本身最常見的錯是把漸層放進 `background-color`：

| 寫法 | 結果 | 原因 |
|---|---|---|
| `background-color: linear-gradient(red, blue);` | ❌ 整行被丟掉 | `linear-gradient()` 產生的是**圖片（`<image>` 型別）**，`background-color` 只收顏色 |
| `background: linear-gradient(red, blue);` | ✅ | 簡寫屬性兩種都收 |
| `background-image: linear-gradient(red, blue);` | ✅ | 專收圖片與漸層 |

---

## 4. `lang` 與 `charset` —— 最容易搞混的兩件事(面試重點)

你的疑問:「`lang` 我可以用 `zh-TW`,是因為我有 `charset UTF-8` 嗎?」

**答案:不是。這是兩個不同層次、互相獨立的東西。** 把它們搞清楚,面試大加分。

| | `lang="zh-TW"` | `<meta charset="UTF-8">` |
|---|---|---|
| 管什麼 | 這份內容呈現給使用者看到的是**哪一種「人類語言」** | 這份檔案的**位元組要怎麼「解碼」成文字** |
| 層次 | SEO、多語系、UX | 編碼層(bytes ↔ 字元) |
| 寫在哪 | `<html>` 上 | `<head>` 第一個 `<meta>` |
| 沒寫會怎樣 | 無障礙/SEO/翻譯判斷變差,但字照樣顯示。多語系| <mark style="background: #FF5582A6;">中文可能變亂碼(亂碼/mojibake)</mark> |
`<link rel="alternate" hreflang="zh-TW" href="...">` ➡️是告訴搜尋引擎「這組網站還有哪些語言版本的網址」。

### (a-0) ⚠️ `<meta charset="UTF-8">` 是**宣告**，不是**設定**

這是最常見的誤解：**它不會把你的檔案變成 UTF-8。**
只是告知狀態，不保證後續的執行跟設定會完全成功。設定給解讀或顯示檔案的瀏覽器看，瀏覽器譬如Gecko, sniffing encoding algorithm 由Blink—排版引擎(Chromium開源瀏覽器專案計畫是Webkit衍伸出來的)做。

| | 編碼 encoding（字元 → bytes） | 解碼 decoding（bytes → 字元） |
|---|---|---|
| 何時發生 | **存檔的那一刻** | **瀏覽器讀檔的那一刻** |
| 誰決定 | 你的編輯器（VS Code 右下角那個 `UTF-8`） | `<meta charset>` ／ HTTP header |
| `<meta charset>` 的角色 | ❌ 管不到 | ✅ 就是在講這件事 |

所以 `<meta charset="UTF-8">` 的意思是：「**我這份檔案是用 UTF-8 存的，請你也用 UTF-8 來解碼。**」

⚠️ 如果檔案實際存成 Big5 卻寫 `<meta charset="UTF-8">`，結果就是**亂碼** —— 宣告與事實不符。修的方法是改**存檔編碼**，不是改 meta。

⚠️ 而且 **HTTP header 的 charset 優先於 meta**。伺服器送 `Content-Type: text/html; charset=big5` 時，你在 HTML 裡怎麼寫 meta 都沒用。

⚠️ **`<meta charset="UTF-16">` 是常見手誤，但瀏覽器會幫你擋掉。** 邏輯是：瀏覽器是靠「讀到 `<meta>` 這一行」才知道編碼，而這一行本身是 ASCII 字元，若檔案真是 UTF-16，連這行都讀不到。所以 WHATWG 規範規定：**meta 裡宣告 UTF-16BE／LE 時，瀏覽器一律改當 UTF-8 處理**。結果是：檔案存成 UTF-8 就能正常顯示，不會因此亂碼。但寫成 `UTF-16` 仍是誤導讀者的錯誤寫法，應改回 `UTF-8`。

> ⚠️ 更正：對話中曾說「UTF-16 可能讓中文變成亂碼」。查規範後確認，meta 的 UTF-16 會被改成 UTF-8，真正會亂碼的是「存檔編碼與宣告不一致」（例如存成 Big5 卻宣告 UTF-8）。

#### Unicode 跟 ASCII 差在哪

| | ASCII | Unicode |
|---|---|---|
| 誕生 | 1963 年 | 1991 年起 |
| 收了多少字 | **128 個**（7 bits） | **15 萬個以上**，目標是全世界所有文字 |
| 有中文嗎 | ❌ 沒有，連 `é` `ü` 都沒有 | ✅ 有 |
| 它是什麼 | **既是字元集也是編碼**（128 個字剛好塞進 1 byte） | **只是字元集**，編碼要另外選 UTF-8／UTF-16／UTF-32 |

**Unicode 給每個字一個編號叫 code point，寫成 `U+XXXX`。**

```js
'A'.codePointAt(0)   // 65     → U+0041
'中'.codePointAt(0)  // 20013  → U+4E2D
```

★ **UTF-8 最聰明的設計：Unicode 的前 128 個 code point 刻意跟 ASCII 完全一樣，而且 UTF-8 對這 128 個字只用 1 byte、位元組值也跟 ASCII 相同。**

```js
new TextEncoder().encode('A')   // [65]            ← 跟 ASCII 一模一樣
new TextEncoder().encode('中')  // [228, 184, 173] ← 3 bytes
```

所以一份**純英文**的檔案，用 ASCII 存和用 UTF-8 存，**位元組完全相同** —— 這叫**向後相容**，也是 UTF-8 打敗 UTF-16 成為網路標準的主因（舊系統不用改就能讀）。

#### ⚠️ UTF-8 是「變動長度」編碼，不能用「除以 3」估字數

| 字元範圍 | 佔幾 bytes | 例子 |
|---|---|---|
| U+0000–U+007F（ASCII） | **1** | `a` `<` `=` 數字 |
| U+0080–U+07FF | **2** | `é` `Ω` 西里爾字母 |
| U+0800–U+FFFF（中日韓） | **3** | `中` `あ` `한` |
| U+10000–U+10FFFF | **4** | 😀 罕用漢字 |

實測（`<div class="card"><h1>標題</h1><p>內文文字</p></div>`）：**46 個字元卻只有 58 bytes，平均 1.26 bytes/字元** —— 因為標籤都是 ASCII 只佔 1 byte，只有中文才 3 bytes。

所以 `Content-Length: 1834` **不能直接除以 3**。它可能是 1834 個英文字元，也可能是 611 個中文字，實際上通常是混合。

⚠️ emoji 更亂：😀 是 4 bytes 但 `.length` 是 **2**（UTF-16 代理對）；👨‍👩‍👧 是 **18 bytes、`.length` 是 8**（多個 code point 用 ZWJ 零寬連接符串起來）。

#### 順帶正名：`charset` 這個屬性名其實用錯了

| 術語 | 正確意思 | 例子 |
|---|---|---|
| **character set（字元集）** | 有哪些字，以及每個字的編號 | Unicode |
| **character encoding（字元編碼）** | 那些編號**怎麼變成 bytes** | UTF-8、UTF-16、Big5 |

`UTF-8`、`UTF-16`、`UTF-32` 都是**同一個字元集（Unicode）的不同編碼方式**。所以 `charset="UTF-8"` 嚴格講應該叫 `encoding="UTF-8"` —— 規範層級定義的也是 **character encoding**，`charset` 只是相容性保留下來的歷史名稱。面試被問到可以答這一點。

### (a) `lang="zh-TW"` 在做什麼?

它是一個 <mark style="background: #ADCCFFA6;">BCP 47 語言標籤</mark>,格式是 `語言-地區`:`zh` = 中文、`TW` = 台灣 → 台灣正體中文。你能用 `zh-TW`,**單純因為這是標準裡合法的標籤,跟 charset 完全無關。**

> [!info] BCP 47 是什麼?(面試可加分)
> **BCP = Best Current Practice(IETF 的「現行最佳實務」文件編號)。** BCP 47 是 IETF 用來「**識別人類語言**」的標準,規定語言標籤怎麼寫。它由幾份 RFC 組成,核心是 **RFC 5646**。
>
> - 重點:BCP 47 是一個**永久編號**,內容會隨新 RFC 更新(目前指向 RFC 5646);你引用 `BCP 47` 永遠拿到最新版。
> - 標籤結構(由左到右、可省略):`語言-文字系統-地區-變體`,例:
>   - `zh-TW` = 中文 + 台灣
>   - `zh-Hant` = 中文 + **正體字**(Hant=Traditional)
>   - `zh-Hant-TW` = 中文 + 正體 + 台灣(最精確)
>   - `en-US` = 英文 + 美國
> - 合法的子標籤值來自 <mark style="background: #FFF3A3A6;">IANA Language Subtag Registry</mark>(官方清單),不是隨便填。
>
> **官方文件:**
> - BCP 47 入口(永遠指向最新):<https://www.rfc-editor.org/info/bcp47>
> - RFC 5646《Tags for Identifying Languages》:<https://www.rfc-editor.org/rfc/rfc5646>
> - IANA 官方子標籤清單:<https://www.iana.org/assignments/language-subtag-registry/language-subtag-registry>
> - W3C 較好讀的教學:<https://www.w3.org/International/articles/language-tags/>
> - MDN `lang` 屬性:<https://developer.mozilla.org/zh-TW/docs/Web/HTML/Global_attributes/lang>

它的用途(都是「告訴機器這是什麼語言」):
- <mark style="background: #BBFABBA6;">無障礙</mark>:螢幕報讀器 (screen reader) 知道要用「中文發音」念,而不是用英文腔念中文。
- <mark style="background: #BBFABBA6;">SEO / 搜尋引擎</mark>:Google 知道這頁是給中文使用者看的。
- **瀏覽器翻譯**:Chrome 判斷「要不要跳出『翻譯這個網頁』」。
- **字型與斷行**:同一個漢字在中日文字型下字形不同,`lang` 幫瀏覽器選對字型。

### (b) `<meta charset="UTF-8">` 在做什麼?

檔案存在硬碟裡其實只是一串**位元組 (bytes)**。瀏覽器要知道「這串 bytes 要用哪一套**編碼表**翻譯回文字」。`charset="UTF-8"` 就是告訴它:<mark style="background: #FFF3A3A6;">「請用 UTF-8 這套編碼來解讀」</mark>。

- **UTF-8** 是 Unicode 的一種編碼,幾乎能表示世界上所有文字(中文、emoji 都行),是現在的**事實標準**。
- 如果瀏覽器用錯編碼(例如用 Big5 或 Latin-1 去讀 UTF-8 的檔),你的「中文」就會變成 `ä¸­æ–‡` 這種**亂碼 (mojibake)**。
- 這也呼應 [[進位制-二進制-十六進制-Bytes與RGB]]:文字最終都是 bytes,charset 就是 bytes → 字元的對照規則。

> [!important] 為什麼 charset 要放在 `<head>` 「最前面」?
> 因為瀏覽器是**邊讀邊解碼**。它必須在讀到任何中文之前就知道編碼,否則前面那段已經用錯編碼解析了。規範要求 charset 宣告必須出現在**檔案前 1024 bytes 內**,所以慣例擺 `<head>` 第一行。

### (b-2) `<meta name="viewport" content="width=device-width, initial-scale=1.0">` 在做什麼?

上一節的 charset 是教瀏覽器「怎麼讀這份檔案的文字」；接著 head 裡第二個最常見的 `<meta>` 是教**手機瀏覽器「用多寬的畫面來排版」**。

| 設定 | 所屬屬性 | 意思 |
|---|---|---|
| `name="viewport"` | `name` | 這則 meta 是在設定「視埠 (viewport，瀏覽器顯示網頁的那塊可視區域)」。<br>![[viewport-瀏覽器可視區域-紅框標註.png]]<br>紅框範圍就是 viewport：只有「網頁顯示的那塊」，不含上方的分頁列與網址列（Chrome 截圖，2026-11-29） |
| `width=device-width` | `content` | 瀏覽器排版時，把「頁面有多寬」（layout viewport，排版視埠）設成**裝置螢幕的 CSS 寬度**（iPhone 依機型約 390～430 CSS px，不是 1170 這種實體像素），讓 `width: auto`、`100%`、`@media` 都以這個寬度計算，瀏覽器就不必假裝頁面很寬 |
| `initial-scale=1.0` | `content` | 頁面一載入的縮放倍率是 1 倍，不放大也不縮小 |

**為什麼一定要寫？** 手機瀏覽器為了讓「沒做手機版的舊網站」也能看，預設會**假裝自己有約 980px 寬**，先用 980px 排好版，再整張縮小塞進手機螢幕（MDN 描述：640px 寬的手機可能用 980px 的虛擬 viewport 排版再縮小）。結果是：

| | 沒寫 viewport | 有寫 `width=device-width` |
|---|---|---|
| 排版寬度 | 約 980px 的虛擬寬度，再縮小 | 裝置真實寬度（例如 390px） |
| 有沒有橫向捲軸 | 一般**沒有**：整個 980px 被縮小到剛好塞進螢幕寬（所以變成一張縮小的桌機版）；只有內容比 980px 還寬時才要左右滑 | 內容比裝置寬度還寬時才會有 |
| 字體看起來 | 小到要手指放大 | 正常大小 |
| `@media (max-width: 600px)` | **永遠不會觸發**（因為排版寬度是 980） | 正常觸發 |
| 響應式設計 | 失效 | 有效 |

兩個值的分工：`width=device-width` 決定**排版寬度**，`initial-scale=1.0` 決定**初始縮放**。兩者通常一起寫，這是目前通用的標準寫法。

> 這則 meta 的名稱 `viewport` **不在 WHATWG HTML 規範的標準 meta 名稱表裡**，是 Apple 為 iPhone Safari 先發明、各家瀏覽器再跟進的事實標準，目前以 MDN 的文件為主要參考。電腦版瀏覽器會直接忽略它，所以在電腦上看不出差別，要用 F12 的手機模擬模式（Ctrl+Shift+M）才看得到有沒有生效。

寫在 charset 的下一行，兩者順序慣例是：`charset` 第一、`viewport` 第二、再來才是 `<title>`、`<link>`。

### (c) `lang` 與 `charset` 的真正關係(一句話講清楚)

> <mark style="background: #BBFABBA6;">`charset=UTF-8` 負責「讓中文字能正確被解碼、不變亂碼」;`lang=zh-TW` 負責「告訴機器這些字是台灣中文」。</mark>
>
> 你能正確**顯示**中文,靠的是 UTF-8;你宣告它**是**中文,靠的是 lang。兩者都建議寫,但它們解決的是不同問題,不是因果關係。

面試如果追問「那只寫 lang 不寫 charset 行嗎?」→ 答:lang 照樣合法,但中文很可能亂碼,因為沒告訴瀏覽器怎麼解碼 bytes。反過來只寫 charset 不寫 lang → 中文能正常顯示,但無障礙/SEO/翻譯判斷會變差。

---

## 5. 語意化標籤 (Semantic HTML)

`<body>` 裡與其全部用 `<div>`,不如用**有意義的標籤**——這就是「語意化」。

```html
<body>
  <header>網站頁首、Logo、導覽列</header>
  <nav>主導覽連結</nav>
  <main>
    <article>一篇可獨立存在的內容(文章、商品卡)</article>
    <section>主題分區</section>
    <aside>側欄、相關連結</aside>
  </main>
  <footer>頁尾、版權</footer>
</body>
```

| 標籤 | 語意 |
|---|---|
| `<header>` | 頁首 / 區塊開頭 |
| `<nav>` | 導覽連結區 |
| `<main>` | 頁面**主要**內容(一頁只能有一個) |
| `<article>` | 可獨立存在、可被單獨轉發的內容 |
| `<section>` | 主題性分區 |
| `<aside>` | 與主內容相關但非核心(側欄) |
| `<footer>` | 頁尾 |

### 為什麼要語意化?(面試重點)

- <mark style="background: #BBFABBA6;">無障礙</mark>:螢幕報讀器能讓使用者「直接跳到 `<main>`」「列出所有 `<nav>`」,一堆 `<div>` 做不到。
- <mark style="background: #BBFABBA6;">SEO</mark>:搜尋引擎更懂頁面結構,知道哪塊是主內容。
- <mark style="background: #FFF3A3A6;">可讀性/可維護性</mark>:`<header>` 比 `<div class="header">` 一眼就懂。

> 對比:`<div>` / `<span>` 是**無語意**的純容器,只有在沒有合適語意標籤時才用。

---

## 6. HTML5 有哪些 API?(考題)

> [!question] 面試題:「請說說 HTML5 新增了哪些 API?」
> 這題重點不是背完所有 API,而是**能分類、舉幾個會用的、講出用途**。先講「HTML5 不只是新標籤,還帶來一整套瀏覽器 JavaScript API」這句總綱,再分類舉例。

> [!warning] 觀念釐清:這些大多是「Web API」而非「HTML 語法」
> 嚴格說,很多人口中的「HTML5 API」其實是**瀏覽器提供的 Web API**(用 JS 呼叫),只是因為它們隨 HTML5 世代一起普及,面試習慣統稱「HTML5 API」。它們屬於 [[#相關筆記|web-platform]] 範疇(瀏覽器執行期能力),不是 HTML 標籤本身。

### 常見分類與代表 API

| 分類 | 代表 API | 一句話用途 |
|---|---|---|
| <mark style="background: #ADCCFFA6;">儲存 Storage</mark> | `localStorage` / `sessionStorage`、**IndexedDB** | 在瀏覽器端存資料(取代部分 cookie);IndexedDB 存大量結構化資料 |
| <mark style="background: #ADCCFFA6;">繪圖 / 多媒體</mark> | `<canvas>` + Canvas API、**WebGL**、`<video>`/`<audio>` Media API | 2D/3D 繪圖、原生影音播放控制 |
| <mark style="background: #ADCCFFA6;">網路通訊</mark> | **Fetch API**、**WebSocket**、Server-Sent Events (SSE)、`XMLHttpRequest` | 取資料、雙向即時通訊、伺服器單向推播 |
| <mark style="background: #ADCCFFA6;">裝置 / 感測</mark> | **Geolocation**(定位)、Device Orientation、Vibration | 取得位置、裝置方向、震動 |
| <mark style="background: #ADCCFFA6;">效能 / 背景</mark> | **Web Workers**(背景執行緒)、`requestAnimationFrame`、Performance API | 把繁重運算丟背景不卡 UI、流暢動畫、量測效能 |
| <mark style="background: #ADCCFFA6;">離線 / PWA</mark> | **Service Worker** + Cache API、Web App Manifest | 離線可用、背景同步、安裝成 App |
| <mark style="background: #ADCCFFA6;">使用者互動</mark> | **Drag and Drop**、History API(`pushState`)、Fullscreen、Clipboard | 拖放、SPA 改網址不重整、全螢幕、剪貼簿 |
| <mark style="background: #ADCCFFA6;">表單強化</mark> | 新 `<input type>`(`email`/`date`/`range`…)、Constraint Validation API | 原生輸入控制與表單驗證 |

> [!tip] 面試怎麼答最漂亮
> 別硬背整張表。挑**你真的用過的 3~4 個**深入講,例如:
> - 「我用 **History API 的 `pushState`** 做 SPA 路由,改網址但不整頁重載」(對應你 TanStack Router 的經驗)
> - 「用 **localStorage** 存登入 token / 偏好設定」
> - 「用 **Fetch API** 打後端、**IndexedDB** 做前端快取」
> 然後補一句分類總綱(儲存、繪圖、通訊、裝置、背景、離線、互動、表單),展現你有全貌。

**官方文件:**
- MDN Web API 總覽(最實用):<https://developer.mozilla.org/zh-TW/docs/Web/API>
- WHATWG HTML Living Standard(HTML 的真正規範,持續更新):<https://html.spec.whatwg.org/>

---

## 重點回顧(面試速記)

- **`<!DOCTYPE html>`** = 不是標籤,是「啟用**標準模式**」的開關;不寫會掉進**怪異模式 (quirks mode)**,CSS 盒模型等行為跑掉導致跑版。
- **HTML5 為何這麼短** = 它不再依賴 [[SGML-標準通用標記語言|SGML]]／[[DTD-文件類型定義|DTD]],舊版那串 `.dtd` 網址沒用了;只保留觸發標準模式的最短字串。
- **骨架** = `<html>`(根、放 lang)→ `<head>`(給機器的設定,不顯示)→ `<body>`(給人看的內容)。
- **`lang` vs `charset` 是兩件事**:`lang=zh-TW` 宣告「內容是台灣中文」(無障礙/SEO),`charset=UTF-8` 宣告「bytes 用 UTF-8 解碼」(防亂碼)。能用 zh-TW 跟 charset 無關;能顯示中文靠 UTF-8。
- **charset 要放 head 最前面**:瀏覽器邊讀邊解碼,必須在讀到中文前就知道編碼。
- **viewport 緊接在 charset 後面**:`width=device-width` 讓手機用真實寬度排版，沒寫就用約 980px 虛擬寬度再縮小，media query 會失效。
- **`<link>` 的 `rel` 與 `href` 分工**:`rel` 說關係（`stylesheet`），`href`（hypertext reference）給位置；把路徑塞進 `rel` 會被靜默忽略。
- **漸層是圖片**:`linear-gradient()` 要放 `background` 或 `background-image`，放 `background-color` 會整行失效。
- **語意化標籤**:為了無障礙、SEO、可維護性,優先用 `<header>/<main>/<article>` 而非一堆 `<div>`。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| meta 宣告 UTF-16 時改當 UTF-8 | https://html.spec.whatwg.org/multipage/parsing.html | WHATWG Living Standard，2026-11-29 查證（parsing 章節 prescan 與 change the encoding 兩處） |
| viewport 預設約 980px 虛擬寬度、`device-width`、`initial-scale` | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/viewport | MDN 現行版，2026-11-29 查證（舊網址 Web/HTML/Viewport_meta_element 已失效） |
| `<link>` 的 `rel="stylesheet"` 與 `href` 範例 | https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/link | MDN 現行版，2026-11-29 查證 |
| `href` 縮寫為 Hypertext REFerence | 業界通稱（W3Schools 等教學站），規範只定義其為連結目標網址 | ⚠️ MDN 未明載縮寫全名，屬通稱，2026-11-29 |

## 相關筆記

- [[SGML-標準通用標記語言]] — HTML 4／XML 的上層元語言，HTML5 已不再依賴
- [[DTD-文件類型定義]] — 舊版 DOCTYPE 指向的那份規則檔（與 DOCTYPE 常被混淆）
- [[Markdown-渲染為DOM的過程]] — 瀏覽器拿到 HTML 字串後怎麼解析成 DOM
- [[進位制-二進制-十六進制-Bytes與RGB]] — charset 背後:文字終究是 bytes
- 建置/編譯:`build-and-compilation/`
- 瀏覽器平台 API:`frontend-docs/web-platform/`
