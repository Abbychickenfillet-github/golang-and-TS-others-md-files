---
title: CLAUDE.md 四層記憶：Managed／User／Project／Local
type: topic-note
source: Gemini
tags: [gemini, claude-code, CLAUDE.md, memory]
sources:
  - https://gemini.google.com/app/25c2deabb3427a19
  - https://code.claude.com/docs/en/memory
updated: 2026-11-18
---

# CLAUDE.md 四層記憶：Managed／User／Project／Local

本篇重點 a–f，共 6 個

## 重點整理

(a) <mark style="background: #FFF3A3A6;">CLAUDE.md 共有四層</mark>：Managed policy（組織管理員統一發布）、User（個人全域）、Project（專案共享、進 Git）、Local（專案內個人私有、不進 Git）。載入順序由廣到細，內容是「串接」而非覆蓋。

(b) 官方路徑（查證 2026-11-18，見文末來源）：

| 層級 | 路徑 | 影響範圍 |
|---|---|---|
| Managed | macOS `/Library/Application Support/ClaudeCode/CLAUDE.md`；Linux／WSL `/etc/claude-code/CLAUDE.md`；Windows `C:\Program Files\ClaudeCode\CLAUDE.md` | 組織內所有使用者 |
| User | `~/.claude/CLAUDE.md` | 你自己，跨所有專案 |
| Project | `./CLAUDE.md` 或 `./.claude/CLAUDE.md` | 團隊成員（透過版控） |
| Local | `./CLAUDE.local.md`（要自己加進 `.gitignore`） | 你自己，限當前專案 |

(c) <mark style="background: #BBFABBA6;">什麼該放 User</mark>：每個專案都要重複叮嚀 AI 的事（回覆語言、簡潔度、先給結論再展開、不要冗長問候）。一次設定，全專案生效。

(d) <mark style="background: #BBFABBA6;">什麼該放 Project</mark>：專案特有的架構、技術棧、啟動指令（npm run dev 等）、Docker 與資料庫約定。Abby 目前多數寫在 Project 是合理的。

(e) Managed 是企業 IT 用來強制套用資安紅線與合規規範的層級，個人開發者通常用不到。Managed 檔案無法被 `claudeMdExcludes` 排除，其他層可以。

(f) <mark style="background: #D2B3FFA6;">/etc 是 Unix／Linux 存放全系統設定檔的目錄</mark>。Managed 放在這裡，代表由這台機器的管理員統一控管，一般使用者沒有權限隨意改。它不一定是公司電腦，個人 Linux 也有 /etc。

### ⚠️ 存疑／更正

- <mark style="background: #FF5582A6;">Gemini 寫的 Linux 路徑 `/etc/claudecode/claude.md` 不正確</mark>，官方是 `/etc/claude-code/CLAUDE.md`（有連字號、檔名大寫）。
- <mark style="background: #FF5582A6;">Gemini 寫的 Local 檔名 `CLAUDE.md.local` 不正確</mark>，官方是 `CLAUDE.local.md`。
- Gemini 說 Managed 是「優先級最高、強制覆蓋」，官方的說法是各層串接進 context，衝突時 Claude 可能任選其一，並非嚴格覆蓋。
- Gemini 說 /etc 全名是 Editable Text Configuration，這是民間說法，歷史上並無定論（早期曾被解釋為 et cetera）。

## 各對話來源

### Claude.md 設定解析（2026-11-18）— https://gemini.google.com/app/25c2deabb3427a19

使用者：（貼 YouTube 連結）CLAUDE.md 體系至少有 Managed、User、Project，我只寫在 Project 底下，什麼時候比較適合在 Managed 或 User？

Gemini：（整理四層表格；User 適合跨專案偏好與互動人格；Managed 個人開發者通常用不到；Project 適合專案架構與指令；提議幫忙草擬 ~/.claude/claude.md。）

使用者：是。在 etc 底下，這是公司的電腦？

Gemini：/etc 是 Unix／Linux 系統級設定目錄，Managed 層放這裡代表由系統管理者統一控管。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| 對話原文 | https://gemini.google.com/app/25c2deabb3427a19 | 2026-11-18 |
| 四層路徑與載入順序 | https://code.claude.com/docs/en/memory | 查證 2026-11-18 |
