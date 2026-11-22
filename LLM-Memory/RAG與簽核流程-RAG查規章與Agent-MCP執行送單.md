---
title: RAG 與簽核流程的關係：RAG 查規章，Agent 加 MCP 才執行送單
type: topic-note
source: Gemini
tags: [gemini, rag, agent, mcp, hitl, 企業ai]
sources:
  - https://gemini.google.com/app/db9266a141fd263b
updated: 2026-11-21
---

# RAG 與簽核流程的關係：RAG 查規章，Agent 加 MCP 才執行送單

本篇重點 (a)–(e)，共 5 個

## 重點整理

場景：Abby 看到一份企業 AI 架構提案把 RAG 與簽核寫在一起，詢問兩者到底有什麼關係。

**(a) <mark style="background: #FFF3A3A6;">RAG 只負責唯讀地查靜態知識，不會執行簽核</mark>**

例如查「病假超過幾天要附診斷證明」或「差旅住宿上限」，向量資料庫（如 Azure AI Search）撈出條文補進回答。

**(b) <mark style="background: #FFF3A3A6;">真正送單的是 Agent 搭配 Function Calling 或 MCP，讀寫動態系統狀態</mark>**

呼叫 HR 或 ERP 的 API 查剩餘特休、建立請假單、送出簽核、查進度。

**(c) <mark style="background: #ADCCFFA6;">串在一起的典型流程</mark>**

員工問能否請 3 天病假 → RAG 查《請假管理辦法》得知需附醫療證明 → MCP 查 HR 系統剩餘額度 → Agent 整合回覆並詢問是否建單 → 員工確認（HITL）後呼叫 `create_leave_request` 寫入簽核系統並通知主管。

**(d) <mark style="background: #ADCCFFA6;">簽核本質是員工送單、老闆同意，每筆是個案，與 RAG 無直接關係</mark>**

RAG 只在需要對照規章時介入：填單時防呆（超過 3 萬元要三家報價），審核時輔助（標註超出差旅上限 2,000 元）。

單純請特休或申請加班，欄位填完就送，RAG 作用為 0。

**(e) <mark style="background: #FF5582A6;">提案把兩件獨立功能寫在同一段，容易誤解成靠 RAG 就能搞定簽核</mark>**

功能 A（RAG）：用自然語言問公司規定。功能 B（Agent 加 MCP）：用自然語言把個案送進簽核系統。底層技術完全獨立，只是放在同一個聊天介面。

| 模組 | 負責 | 簽核例子 |
|---|---|---|
| RAG | 讀靜態知識、查規則（唯讀） | 查病假證明規定、報帳上限 |
| Agent + Function Calling / MCP | 讀寫動態狀態、執行動作 | 查餘額、建假單、送簽核 |
| HITL | 人工確認再執行 | 員工按確認後才送出 |

## 關聯筆記

- [[HITL-Human-in-the-Loop介面-AI審核修正與RLHF回饋迴路]]：流程最後一步由人確認再執行，即 HITL。
- [[Model-Context-Protocol-MCP-協定定義與三大能力]]：Agent 呼叫簽核系統 API 所用的 MCP 協定。
- [[rag-vs-memory-comparison]]：RAG 查外部知識與記憶機制的差異。

## 自我測驗（填空與申論）

- 問：RAG 在簽核流程中扮演什麼角色？
  - 答：唯讀查規章條文並補充背景，不執行送單。
- 問：誰負責真正送出簽核？
  - 答：Agent 透過 Function Calling 或 MCP 呼叫簽核系統 API。
- 問：什麼情況下簽核完全用不到 RAG？
  - 答：欄位填完就送、不需對照文字規章時，如單純請特休。

## 是非題

- 只用 RAG 就能自動送出簽核單。（✕）RAG 只能查文件，送單要 Agent 加 API。
- 單純跑簽核可以不需要 RAG。（○）Agent 加 MCP 串接 API 即可。
- 審核時 RAG 可輔助標註超出規範的金額。（○）例如差旅費上限比對。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本／時間 |
|---|---|---|
| Gemini 對話 | https://gemini.google.com/app/db9266a141fd263b | 2026-11-21 擷取；內容為架構層級說明，無外部數據需查證，企業情境為舉例 |

## 各對話來源

**企業 AI 架構可行性評估（2026-11-21 擷取）**　https://gemini.google.com/app/db9266a141fd263b

Abby 問 RAG 與簽核關係 → Gemini 分工說明 → Abby 反問簽核是個案與老闆同意 → Gemini 釐清兩種情境。
