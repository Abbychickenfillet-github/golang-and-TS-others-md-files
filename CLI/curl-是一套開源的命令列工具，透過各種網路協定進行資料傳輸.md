---
title: "Win 10 curl-是哪個系統的-與PowerShell的curl別名陷阱"
tags:
  - "curl.exe（真正的 curl）"
  - "PowerShell alias（別名）"
  - "$env:TEMP 與 %TEMP%"
  - "JSON quoting（引號跳脫）"
  - "HTTP method（GET／POST／PUT／DELETE）"
updated: 2026-12-07
---
> curl（Client URL）確實算是一種軟體，更精確地說，它是一套開源的命令列工具（Command-line tool）與程式庫（Library）。
它的核心功能是在沒有圖形介面（視窗或按鈕）的情況下，透過各種網路協定（如 HTTP、HTTPS、FTP 等）進行資料傳輸。你可以把它想像成一個「沒有畫面的純文字版瀏覽器」或「網路資料搬運工」。

# curl 是哪個系統的？＋ PowerShell 裡 `curl` 的別名陷阱

> 起點問題：`curl.exe -X POST -H "Content-Type: application/json" "http://127.0.0.1:8000/items?item=apple"` —— curl 算 Windows 的、Unix 的、還是通用的？順便更正「curl 是 cmdlet」這個誤會。
> 本篇重點 (a)–(m)，共 13 個。
-c 檔名 Save cookies to <filename> after operation
-b 把檔案裡的cookie帶給伺服器 Send cookies from string/load from file
---

## 一、curl 歸哪一國？→ 通用（cross-platform），出身 Unix，後來被 Windows 內建

- (a) **curl 是跨平台通用工具**，不是 Windows 專屬、也不是 Unix 專屬。
- (b) 它的**血統是 Unix-like 世界**：由 Daniel Stenberg 開發、1990 年代末誕生，開源專案（官網 curl.se）。
  - ⚠️ 更正（2026-12-07）：[curl 官方歷史頁](https://curl.se/docs/history.html)寫的是，前身 `HttpGet` 由 Rafael Sagula 在 1996 年寫出，Daniel Stenberg 之後接手成為維護者，1998 年 3 月以 `curl 4` 之名發布。
- (c) Windows **不是一直都有** curl；微軟從 **Windows 10（版本 1803，2018 年）**起才把 `curl.exe` 內建進系統。

| 面向 | 事實 |
|---|---|
| 出身 | Unix-like 世界，開源（curl.se） |
| 現在跑在哪 | Linux / macOS / Windows / BSD… 幾乎所有 OS |
| Windows 何時內建 | Windows 10（1803，2018）才內建 `curl.exe` |
| 本機位置／版本 | `C:\Windows\System32\curl.exe`，8.16.0 |
| 「Windows 版」的線索 | 版本字串標 `(Windows)`、用 **Schannel**（Windows 原生 TLS）而非 OpenSSL |

- (d) **判斷「Windows 版通用工具」的線索**：`curl.exe --version` 若出現 `(Windows)` 和 `Schannel`（不是 OpenSSL），就是「通用工具的 Windows 專屬編譯版」，而非某個 Unix port。

---

## 二、關鍵更正：`curl.exe` 不是 cmdlet，是 Application

- (e) `curl.exe` 是 **Application（外部 exe）**，不是 cmdlet。這正是 [[PowerShell-找檔案與遞迴搜尋陷阱]] 裡 `CommandType` 表格的實例。

| 你打的字 | CommandType | 實際是什麼 |
|---|---|---|
| `curl.exe` | Application | 真正的 curl，`C:\Windows\System32\curl.exe`（有實體檔 → 有路徑） |
| `curl`（裸打） | Alias | PowerShell 的 `Invoke-WebRequest`（一個 cmdlet）的綽號！ |

- (f) **判斷是不是 cmdlet 的直覺**：cmdlet 是「動詞-名詞」格式（`Invoke-WebRequest`、`Get-ChildItem`）。`curl` 這種一個單字、又吃 `-X` `-H` 這類**單槓短旗標（Unix/POSIX 風格）**的，通常是外部 exe，不是 cmdlet。

---

## 三、陷阱：在 PowerShell 裡裸打 `curl` 會跑到 `Invoke-WebRequest`

- (g) 把標準 curl 指令貼進 **PowerShell** 時，若打**裸 `curl`**，實際執行的是 `Invoke-WebRequest`——它看不懂 `-X`、`-H`，會報錯或行為不同。**要跑真的 curl，一定要打 `curl.exe`**（加副檔名）。這跟 [[PowerShell-找檔案與遞迴搜尋陷阱]] 裡「`where` 被 `Where-Object` 佔走、要寫 `where.exe`」是同一個道理。
- (h) CMD 沒有這個別名問題，`curl` 直接就是 `curl.exe`；只有 PowerShell 會把 `curl` 綁成 `Invoke-WebRequest` 的別名。
  - ⚠️ 更精確的說法（2026-12-07）：這個別名屬於 **Windows PowerShell 5.1**。[PowerShell 7.5 的文件](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/invoke-webrequest?view=powershell-7.5)列出的 `Invoke-WebRequest` 別名只剩 `iwr`。

**`curl` 和 `Invoke-WebRequest` 是兩支不同的程式。** 別名的意思是：在那個終端機打 `curl` 這個字，實際叫起來的是另一支程式。

| 在哪個終端機打 | 打 `curl` 實際執行 | 打 `curl.exe` 實際執行 | 怎麼知道的 |
|---|---|---|---|
| cmd | `C:\Windows\System32\curl.exe`（真的 curl） | 同左 | `where curl` 實測 |
| Windows PowerShell 5.1 | `Invoke-WebRequest`（別名） | `C:\Windows\System32\curl.exe` | `Get-Command curl` 實測 |
| PowerShell 7.5 | 官方別名清單沒有 `curl` | 未實測 | 只查文件，本機沒裝 |
| Git Bash | Git 附的 curl（8.21.0） | 未實測 | `curl -V` 實測 |

```powershell
# 本機驗證
Get-Command curl                     # CommandType: Alias   → Invoke-WebRequest
Get-Command curl.exe                 # CommandType: Application → C:\Windows\System32\curl.exe

# 正確跑真 curl（Unix 風格旗標照舊可用）
curl.exe -X POST -H "Content-Type: application/json" "http://127.0.0.1:8000/items?item=apple"

# 等價的 PowerShell 原生寫法（cmdlet 風格：全字參數）
Invoke-WebRequest -Method POST -ContentType "application/json" -Uri "http://127.0.0.1:8000/items?item=apple"
```

> 小結：curl = **Unix 血統的跨平台工具，現已被 Windows 內建**；在 PowerShell 裡它有兩個身分（`curl.exe`=真 curl，`curl`=Invoke-WebRequest 別名），別踩混。

### (i) 同一件事，PowerShell 和 cmd 的寫法對照

先看提示字元認出自己在哪裡：PowerShell 是 `PS C:\…>`，cmd 是 `C:\…>`（前面沒有 `PS`）。

| 要做的事 | Windows PowerShell 5.1 | cmd |
|---|---|---|
| 叫真的 curl | `curl.exe` | `curl` |
| 讀環境變數 | `$env:TEMP` | `%TEMP%` |
| 設變數（只在這個視窗有效） | `$env:API = "http://localhost:3001"` | `set "API=http://localhost:3001"` |
| 用變數組網址 | `"$env:API/api/items"` | `"%API%/api/items"` |
| 從檔案讀要送的內容 | `-d "@$env:TEMP\item.json"` | `-d "@%TEMP%\item.json"` |
| 指令裡直接寫 JSON | `-d '{\"name\":\"apple\"}'` | `-d "{\"name\":\"apple\"}"` |
| 一條指令分成多行 | 行尾加反引號 `` ` `` | 行尾加 `^` |
| 網址裡有 `&` | 整個網址用雙引號包住 | 整個網址用雙引號包住 |
| 丟掉回應內容 | `-o NUL` | `-o NUL` |

`TEMP` 是 Windows 本來就有的環境變數，內容是暫存資料夾的路徑（`C:\Users\<帳號>\AppData\Local\Temp`），和專案根目錄是兩個不同的地方。

### (j) 寫錯時伺服器實際收到什麼

下表每一列都是 2026-12-07 把指令打進終端機、用本機測試伺服器記錄到的結果。

| 打法 | 在哪裡打 | 結果 |
|---|---|---|
| `-d '{"name":"apple"}'` | PowerShell 5.1 | 伺服器收到 `{name:apple}`，雙引號不見了 |
| `-d '{"name":"apple"}'` | cmd | 伺服器收到 `'{name:apple}'`，單引號被一起送出 |
| 網址有 `&` 但沒加引號 | PowerShell 5.1 | `The ampersand (&) character is not allowed`，請求沒送出 |
| 網址有 `&` 但沒加引號 | cmd | 只收到 `&` 前面那段網址，接著 `'b' is not recognized…` |
| `-d @item.json`（沒加引號） | PowerShell 5.1 | `The splatting operator '@' cannot be used…`，請求沒送出 |
| `curl -X POST …`（沒寫 `.exe`） | PowerShell 5.1 | `Invoke-WebRequest : A parameter cannot be found that matches parameter name 'X'.` |
| `-d "@$env:TEMP\login.json"` | cmd | `curl: Failed to open $env:TEMP\login.json`，cmd 把 `$env:TEMP` 當普通文字 |

[PowerShell 7.3 起改了引號傳給外部程式的規則](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_parsing)，上面 5.1 的 `\"` 寫法在 7 版沒有實測。把 JSON 放進檔案、用 `-d @檔案` 讀，可以避開引號問題。

---

## 四、curl 是「打網址」嗎？前端還是後端都能打

curl 是命令列的 **HTTP(S) 用戶端**：你給它一個網址，它代替瀏覽器送出請求，把回應印出來。它不在乎對方是「前端」還是「後端」——對它而言，對面只是一台會回 HTTP 的伺服器。

| 打的對象 | 例子 | 回來的東西 |
|---|---|---|
| 靜態網頁（前端部署，如 GitHub Pages） | `curl https://…github.io/…/index.html` | 原始 HTML 文字 |
| 後端 API | `curl http://localhost:8080/api/v1/events` | 通常是 JSON |
| 只想知道狀態 | `curl -s -o /dev/null -w '%{http_code}' <網址>` | 只印 HTTP 狀態碼（200、404…） |

與瀏覽器的差別：curl **不會執行 JavaScript、不渲染畫面**，拿到的是伺服器當下送出的原始內容。所以打一個 React／Next 的 CSR 頁面，只會看到空殼 HTML，看不到 JS 跑完後的畫面（SSR／靜態頁才看得到內容）。常用旗標：`-s` 不顯示進度、`-o /dev/null` 丟掉內容、`-w` 自訂輸出格式、`-I` 只要回應標頭。

---

### 把網頁存成檔案：`curl -sL -m 50 <網址> -o 檔名`

`-sL` 是 `-s` 和 `-L` 兩個選項合寫。

| 選項 | 全名 | 作用 |
|---|---|---|
| `-s` | `--silent` | 安靜模式，不顯示下載進度 |
| `-L` | `--location` | 網址被轉址時，跟著去新網址 |
| `-m 50` | `--max-time` | 最多等 50 秒，超過就放棄 |
| `-o 檔名` | `--output` | 存成檔案，不印在畫面上 |

遇到的問題：用 curl 存下 SSL Pulse 的網頁，再用 `grep` 找 `TLS 1.3` 的數字，只找到 `src="…/ssl-pulse-min.js`。
**curl 只下載伺服器給的原始 HTML，不會執行 JavaScript。**
SSL Pulse 的數字是瀏覽器執行那支 JS 之後才另外下載的 JSON，所以原始 HTML 裡沒有。
那行 `src=` 就是線索：打開那支 JS，可以找到資料檔的網址 `/assets/project/ssl-pulse/data/index.json`。

## 五、GET、POST、PUT、DELETE 怎麼打

- (k) **方法用 `-X` 指定。** 沒寫 `-X` 也沒寫 `-d` 時，curl 送 `GET`。有寫 `-d` 時，curl 用 `POST` 送出內容，所以 POST 可以省略 `-X POST`。

| 方法 | 定義（[RFC 9110 §9.3](https://www.rfc-editor.org/rfc/rfc9110#section-9.3)） | curl 要怎麼寫 |
|---|---|---|
| [GET](https://www.rfc-editor.org/rfc/rfc9110#section-9.3.1) | 要求傳回目標資源目前的表示 | 不用寫 |
| [POST](https://www.rfc-editor.org/rfc/rfc9110#section-9.3.3) | 要求目標資源依它自己的語意，處理請求裡附的內容 | 有 `-d` 就是 POST |
| [PUT](https://www.rfc-editor.org/rfc/rfc9110#section-9.3.4) | 要求用請求附的內容，建立或取代目標資源的狀態 | `-X PUT` |
| [DELETE](https://www.rfc-editor.org/rfc/rfc9110#section-9.3.5) | 要求伺服器移除目標資源與它現有功能的關聯 | `-X DELETE` |

下面的 `/api/items` 是示範網址，換成自己的 API。

PowerShell：

```powershell
# 把伺服器位址存進變數（只在這個視窗有效）
$env:API = "http://localhost:3001"

# GET：讀取。網址有 & 時要用雙引號包住整個網址
curl.exe -i "$env:API/api/items?page=1&size=10"

# POST：新增。-H 說明內容是 JSON；JSON 裡的雙引號寫成 \"
curl.exe -i -H "Content-Type: application/json" -d '{\"name\":\"apple\"}' "$env:API/api/items"

# PUT：用附上的內容取代 id 為 1 的那筆
curl.exe -i -X PUT -H "Content-Type: application/json" -d '{\"name\":\"banana\"}' "$env:API/api/items/1"

# DELETE：刪掉 id 為 1 的那筆
curl.exe -i -X DELETE "$env:API/api/items/1"
```

cmd：

```bat
REM 把伺服器位址存進變數（只在這個視窗有效）
set "API=http://localhost:3001"

REM GET：讀取。網址有 & 時要用雙引號包住整個網址
curl -i "%API%/api/items?page=1&size=10"

REM POST：新增。整段 JSON 用雙引號包住，裡面的雙引號寫成 \"
curl -i -H "Content-Type: application/json" -d "{\"name\":\"apple\"}" "%API%/api/items"

REM PUT：用附上的內容取代 id 為 1 的那筆
curl -i -X PUT -H "Content-Type: application/json" -d "{\"name\":\"banana\"}" "%API%/api/items/1"

REM DELETE：刪掉 id 為 1 的那筆
curl -i -X DELETE "%API%/api/items/1"
```

帳號密碼不要直接打在指令裡（會留在指令歷史）。放進專案資料夾外的檔案，例如暫存資料夾的 `login.json`，內容是 `{"email":"…","password":"…"}`，再用 `-d @` 讀它。登入後用 `-c` 存 cookie，之後的請求用 `-b` 帶出去：

```powershell
# 登入：-c 把伺服器發的 cookie 存進 cookies.txt
curl.exe -i -c "$env:TEMP\cookies.txt" -H "Content-Type: application/json" -d "@$env:TEMP\login.json" "$env:API/api/auth/local/login"
```

```powershell
# 登出：-b 把剛才存的 cookie 帶給伺服器
curl.exe -i -b "$env:TEMP\cookies.txt" -X POST "$env:API/api/auth/local/logout"
```

cmd 版本只要把 `curl.exe` 改成 `curl`、`$env:TEMP` 改成 `%TEMP%`、`$env:API` 改成 `%API%`。`cookies.txt` 裡有登入憑證，測完要刪掉。

| 選項 | 官方一行說明（`curl --help all`） | 白話 |
|---|---|---|
| `-i` | Show response headers in output | 連狀態碼和標頭一起印 |
| `-X` | Specify request method to use | 指定方法 |
| `-H` | Pass custom header(s) to server | 加一個標頭 |
| `-d` | HTTP POST data | 要送的內容；`@檔名` 代表從檔案讀（換行會被去掉） |
| `-c` | Save cookies to `<filename>` after operation | 把 cookie 存進檔案 |
| `-b` | Send cookies from string/load from file | 把檔案裡的 cookie 帶給伺服器 |
| `-s` | Silent mode | 不顯示進度 |
| `-o` | Write to file instead of stdout | 回應內容寫到檔案；寫到 `NUL` 等於丟掉 |
| `-w` | Output FORMAT after completion | 結束後印指定格式，例如 `"%{http_code}"` 印狀態碼 |

**畫面一片空白不代表成功。** 用 `GET` 打只接受 `POST` 的路由，會回 `405 Method Not Allowed` 而且內容是 0 位元組，不加 `-i` 就什麼都看不到。

- (l) **打 `localhost:3001` 之前，那個 port 上要有 server 在跑。** 開第一個終端機執行 `npm run dev` 並讓它一直開著，再開第二個終端機打 curl。啟動前先查 port 有沒有人用（PowerShell 和 cmd 都能用）：

```powershell
netstat -ano | findstr :3001
```

出現 `LISTENING` 代表已經有 server，直接打 curl 就好。如果 `dev` 指令是 `rimraf .next && next dev -p 3001` 這種寫法，重複執行會**先刪掉 `.next`，才發現 port 被占用**（`EADDRINUSE`），原本在跑的 server 可能因此不再回應，要結束它再重開。結束行程的做法見 [[查詢與刪除PID-netstat-taskkill-Stop-Process]]。

---

## 六、curl 和 Postman 哪個好用

- (m) **curl 是打指令的工具，Postman 是填欄位的圖形介面工具。** 兩者送出的都是 HTTP 請求。

| 比較項目 | curl | Postman |
|---|---|---|
| 操作方式 | 在終端機打指令 | 圖形介面 |
| JSON 引號 | 要處理各終端機的引號規則（見 (j)） | 內容不經過終端機，沒有引號跳脫的問題 |
| cookie | 自己用 `-c` 存、`-b` 帶 | [有 cookie jar](https://learning.postman.com/docs/sending-requests/response-data/cookies/)，存下來的 cookie 送請求時會使用 |
| 要不要帳號 | 不用 | [未登入可用 lightweight API client 送請求](https://learning.postman.com/docs/getting-started/basics/postman-basics.md)，部分功能要登入 |
| 打 `localhost` | 直接打 | 用桌面版或 Desktop Agent；[Cloud Agent 存取不到本機資源](https://learning.postman.com/docs/getting-started/basics/about-postman-agent.md) |
| 互相轉換 | 指令可以[匯入 Postman](https://learning.postman.com/docs/getting-started/importing-and-exporting/importing-curl-commands/) | 請求可以[產生成 cURL 指令](https://learning.postman.com/docs/sending-requests/create-requests/generate-code-snippets/) |

怎麼選（依上表做的判斷，不是官方說法）：

| 情境 | 建議用 |
|---|---|
| 快速看某個網址回幾號狀態碼 | curl |
| 把「怎麼重現」貼給別人、寫進 issue 或筆記 | curl |
| 要反覆改 JSON、登入後帶著 cookie 測很多支 API | Postman |
| 被終端機引號卡住 | Postman，通了再產生 cURL 指令來學 |

---

## 相關筆記
- [[PowerShell-找檔案與遞迴搜尋陷阱]] —— `CommandType`（Application / Cmdlet / Alias）、`.Source` 給不給路徑、`where.exe` vs `where`
- [[where-vs-get-command]]
- [[powershell-vs-bash]]
- [[environment-variables-basics]]
- [[查詢與刪除PID-netstat-taskkill-Stop-Process]]
- [[curl與Python-json.load(sys.stdin)-終端機JSON管線]]

## 資料來源（含查證時間）
| 主題 | 來源 | 版本／時間 |
|---|---|---|
| curl 身分（Application/Alias）、版本、路徑 | 本機 `Get-Command` / `curl.exe --version` 實測 | 2026-07-18 實測，curl 8.16.0 (Windows) |
| curl 專案與歷史 | [curl history](https://curl.se/docs/history.html) | 2026-12-07 查證 |
| Windows 內建 curl（1803 起） | [curl history](https://curl.se/docs/history.html)；[Tar and Curl Come to Windows](https://devblogs.microsoft.com/commandline/tar-and-curl-come-to-windows/)（寫的是 Insider build 17063 起） | 部落格 2018-01-18；2026-12-07 查證 |
| `curl` 別名（5.1 有、7.5 沒有） | Invoke-WebRequest [5.1](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/invoke-webrequest?view=powershell-5.1)、[7.5](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/invoke-webrequest?view=powershell-7.5) | 2026-12-07 查證 |
| `$env:` 語法 | [about_Environment_Variables](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_environment_variables) | 頁面更新 2025-11-04 |
| cmd 的 `set` 與 `%變數%` | [set 指令](https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/set_1) | 頁面更新 2026-02-16 |
| PowerShell 7.3 引號規則變更 | [about_Parsing](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.core/about/about_parsing) | 頁面更新 2026-07-01 |
| `-d`、`-X` 與各選項說明 | [curl man page](https://curl.se/docs/manpage.html)；本機 `curl --help all`、`curl --manual` | 本機 curl 8.21.0（Git Bash），2026-12-07 |
| 四種方法的定義 | [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110#section-9.3) §9.3.1、9.3.3、9.3.4、9.3.5 | Internet Standard（STD 97），2022-06；2026-12-07 查證 |
| Postman 功能 | learning.postman.com 的 cookies、basics、agent、import、code snippets 頁面（連結嵌在表格內） | 頁面未標日期；2026-12-07 查證 |
| 指令寫法與錯誤訊息 | 本機把指令打進 cmd 與 Windows PowerShell 5.1.26100，用本機測試伺服器記錄收到的內容 | 2026-12-07，curl 8.16.0 (Windows) |
