---
tags: [編碼, Unicode, UTF-8, ASCII, Base64, Mojibake]
aliases: [亂碼Mojibake-編碼不一致與UTF全名-附RFC1034備忘錄, 字元編碼關係, 亂碼Mojibake]
---
# 字元編碼-Unicode-ASCII-Base64-UTF-8關係與亂碼Mojibake

主檔：[互動版 HTML](./字元編碼-Unicode-ASCII-Base64-UTF-8關係與亂碼Mojibake-互動版.html)

- 主軸圖：Unicode、ASCII、Base64、UTF-8 的文氏圖（字元側與位元組側，箭頭表示編碼與解碼）
- charset 機制：BOM → HTTP 標頭 → meta charset → 瀏覽器猜測
- 亂碼 Mojibake 的成因與修法

相關：[[JS字串-UTF-16碼元與代理對Surrogate-Pair-ECMAScript定義]]（同一個 Unicode 碼位，JS 內部用 UTF-16 存）
相關：[[ASCII-美國資訊交換標準碼]]（ASCII 是文氏圖裡 UTF-8 的前 128 個，亂碼中英文數字仍看得到的原因）

## 追加 2026-11-17：UTF-8 合法位元組序列為什麼是「所有位元組序列」的子集
來源：https://gemini.google.com/app/34a08d8f84a60a01（查證：Unicode／RFC 3629 規格，對話內容未另抓取，請以 https://www.rfc-editor.org/rfc/rfc3629 為準）

(a) 1 位元組字元開頭必須是 `0xxxxxxx`（ASCII，00～7F）。
(b) 多位元組字元的第 1 個位元組必須以 `110`、`1110`、`11110` 開頭（宣告總共佔幾個位元組），後面每個位元組一律以 `10` 開頭。例：「中」= E4 B8 AD = 11100100 10111000 10101101。
(c) 永遠不會出現的位元組：FF、FE，以及沒有帶頭位元組的單獨 `10xxxxxx`。
(d) 其他不合法：超過 U+10FFFF 的碼位、過長編碼（overlong，例如把 `a` 塞進 2 位元組）。
(e) 對應文氏圖：最外圈「所有位元組序列」含 PNG（開頭 89 50 4E 47）等任意二進位檔，中間「UTF-8 合法」只是其中一小塊。把 PNG 當 UTF-8 開，遇到不合法位元組就變成取代字元（U+FFFD）或亂碼，這就是 Mojibake 的一種成因。
⚠️ 此追加僅寫入 .md，互動版 HTML 尚未同步。

