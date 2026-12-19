# Supabase 免費版自動暫停 與 Vercel Cron 保活

## 現象

- Vercel 註冊／登入失敗，log：`PrismaClientInitializationError: Can't reach database server at ...pooler.supabase.com:5432`
- Supabase 後台專案狀態 INACTIVE（暫停）
- Supabase 免費版專案在 7 天內資料庫活動太少，就會被自動暫停。
	- 每天有幾次對資料庫的請求，通常就夠算「有活動」。
	- 暫停後資料與設定都還在，暫停起 1 年內可以在後台按 Resume project 恢復。
	- 付費方案的專案不會因為閒置被暫停。

## 診斷方式

| 看什麼 | 結論 |
|---|---|
| 假帳號登入回「會員不存在」 | 資料庫連得到，帳號不存在 |
| 假帳號登入回「登入失敗」 | catch 被觸發，查詢本身丟出例外（連線問題） |
| Vercel Runtime Log | 錯誤細節（⚠️ 未查證：Hobby 只保留 1 小時） |
| `DATABASE_URL` 編輯畫面空白 | ⚠️ 未查證：Sensitive 變數不顯示值，不代表沒設定 |

## 保活做法

1. 新增 `app/(api)/api/health/route.js`，內容 `SELECT 1`，加 `export const dynamic = 'force-dynamic'` 避免建置時被預先渲染
2. 根目錄新增 `vercel.json`：

```json
{
  "crons": [
    { "path": "/api/health", "schedule": "0 3 * * *" }
  ]
}
```

3. push 到 `main`，Cron 只在 production 部署執行。
4. 測試：自己對 `/api/health` 發一個 GET 請求（本機是 `http://localhost:3000/api/health`）。
	- ⚠️ 更正：原本寫「Vercel 後台 → Settings → Cron Jobs → Run」，Vercel 文件沒有提到 Run 按鈕。
	- 文件寫的位置是 Observability → Schedules 底下的 Cron Jobs 分頁，可以看每個排程的 log，也可以停用整個專案的 Cron。

## Cron 表達式

```
0  3  *  *  *
│  │  │  │  └ 星期（0-7）
│  │  │  └──── 月（1-12）
│  │  └─────── 日（1-31）
│  └────────── 時（0-23）
└───────────── 分（0-59）
```

- `*` 代表「任何值」，不是 UTC
- `0 3 * * *` = 每天 03:00
- Vercel Cron 的時區一律是 **UTC**，台灣 = UTC+8，所以 `0 3 * * *` = 台灣 11 點那一小時
- 台灣凌晨 3 點那一小時要寫 `0 19 * * *`（前一天 UTC 19 點）
- Hobby 方案只保證在排定的那一小時內執行：`0 3 * * *` 可能在 UTC 03:00 到 03:59 之間任何時間觸發

## 為什麼 vercel.json 可以寫 Cron

- `vercel.json` 是 Vercel 平台的設定檔，不是 Next.js 的
- `crons` 欄位是 Vercel 的功能：部署到 production 時，Vercel 讀取並登錄排程
- 時間到了，Vercel 對該部署的 `path` 發出 HTTP 請求
- 表達式用標準 cron 格式（5 個欄位），Vercel 有支援
- 本機 `npm run dev` 不會執行排程
- 路由要匯出 `GET`：Vercel 對 production 部署的 `path` 發的是 HTTP GET 請求
- 專案設了 `CRON_SECRET` 環境變數時，Vercel 會帶 `Authorization: Bearer <值>`，可用來擋外人亂呼叫
- Vercel 不會重試失敗的排程，也不跟隨 3xx 轉址；送達是盡力而為，可能漏跑或重複跑
- Vercel 文件已把 Cron Jobs 標成舊功能，之後會遷移到 Schedules

## Hobby 方案 Cron 限制

| 項目 | Hobby | Pro／Enterprise |
|---|---|---|
| 每個專案的排程數 | 100 個 | 100 個 |
| 最短間隔 | 一天一次，寫更頻繁的表達式會部署失敗 | 每分鐘一次 |
| 準時程度 | 排定那一小時內的任何時間 | 準到分鐘 |

## 相關名詞

| 名詞 | 說明 |
|---|---|
| `@supabase/supabase-js` | 呼叫 Supabase API（auth、資料表、storage、realtime）的 JS 套件，需要專案網址與 anon key |
| anon key（新名稱 publishable key） | 給前端用的公開金鑰，權限低；沒登入時身分是 `anon`，能碰到哪些資料由 RLS 決定 |
| service_role key（新名稱 secret key） | 後端管理金鑰，權限高；`service_role` 角色有 BYPASSRLS 屬性，會略過所有 RLS policy，不能公開 |
| RLS（Row Level Security） | PostgreSQL 的功能（文件也稱 Row-Level Security）：用 policy 限制每個角色能讀、新增、修改、刪除哪些資料列。開啟後沒有任何 policy，預設一列都看不到也改不了（default-deny）。表的擁有者、superuser、有 BYPASSRLS 屬性的角色通常會繞過它 |

- Supabase 文件寫：舊的 anon 與 service_role 金鑰預計在 2027 年初停用，改用 publishable 與 secret 金鑰。

<div class="term-cards">
  <article class="term-card">
    <h4 class="tc-term">RLS</h4>
    <p class="tc-full">Row Level Security（PostgreSQL 文件也寫 Row-Level Security）</p>
    <p class="tc-desc">用 policy 限制每個角色能讀、新增、修改、刪除哪些資料列。</p>
    <p class="tc-desc">開了 RLS 卻沒寫 policy，預設一列都看不到也改不了（default-deny）。</p>
    <p class="tc-desc">表的擁有者、superuser、有 BYPASSRLS 屬性的角色會繞過它。</p>
    <p class="tc-desc">記憶提示：Row＝資料列，Level＝以「列」為單位，Security＝把關。整張表是大門，RLS 是每一列門口再站一個警衛。</p>
    <p class="tc-desc">指令：<code>ALTER TABLE accounts ENABLE ROW LEVEL SECURITY;</code>（PostgreSQL 文件 5.10 的例子）</p>
  </article>
</div>

- 本專案用 Prisma 直連，連線角色 `postgres` 的 `rolbypassrls = true`，開 RLS 不影響（2026-12-18 用 SQL 查過：`postgres` 的 `rolbypassrls` 是 true，也是 public 資料表的擁有者；`anon`、`authenticated` 都是 false。Prisma 的 `DATABASE_URL` 實際用哪個使用者沒有核對，「開 RLS 不影響」的前提是它用 `postgres`）
- 本專案沒有使用 `supabase-js`
- 開 RLS：Supabase 後台 → SQL Editor → `ALTER TABLE "public"."User" ENABLE ROW LEVEL SECURITY;`，復原改成 `DISABLE`
- Prisma 之後新增的資料表不會自動開 RLS，要再執行
- RLS 開不開是一道門，角色有沒有權限（grant）是另一道門。Supabase 文件寫：沒開 RLS 的資料表，只要在對外開放的 schema 裡，任何對它有 grant 的角色都能讀寫；開了 RLS 之後，用 publishable key 經 API 在建立 policy 之前讀不到任何資料
- 查資料表有沒有暴露（唯讀 SQL，在 Supabase SQL Editor 執行）：`select c.relname, c.relrowsecurity, has_table_privilege('anon', c.oid, 'select') as anon_select from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r';`。`relrowsecurity` 是 RLS 開關，`anon_select` 是 anon 角色有沒有 SELECT 權限

## 資料來源（含查證時間）

查證日期：2026-12-19（Runtime Log 保留時間、Sensitive 變數兩處仍標 ⚠️ 未查證）。

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| RLS 的定義、default-deny、擁有者與 BYPASSRLS 的例外、ENABLE 指令 | https://www.postgresql.org/docs/current/ddl-rowsecurity.html | 文件版本 PostgreSQL 19，頁面沒標最後更新日期 |
| Supabase 的 RLS 與 API key 的關係、沒開 RLS 時誰能讀寫 | https://supabase.com/docs/guides/database/postgres/row-level-security | 頁面沒標版本或日期 |
| publishable／secret 金鑰、BYPASSRLS、anon 與 service_role 2027 年初停用 | https://supabase.com/docs/guides/api/api-keys | 頁面沒標日期 |
| 免費版 7 天閒置暫停、什麼算活動、1 年內可恢復 | https://supabase.com/docs/guides/platform/free-project-pausing | 頁面沒標日期 |
| Vercel Cron 發 GET、時區 UTC、只跑 production、舊功能遷移到 Schedules | https://vercel.com/docs/cron-jobs | 頁面更新 2026-11-24 |
| CRON_SECRET 標頭、本機不跑、不重試、後台位置 | https://vercel.com/docs/cron-jobs/manage-cron-jobs | 頁面更新 2026-12-11 |
| Hobby 一天一次、一小時內觸發、100 個排程 | https://vercel.com/docs/cron-jobs/usage-and-pricing | 頁面更新 2026-11-05 |
