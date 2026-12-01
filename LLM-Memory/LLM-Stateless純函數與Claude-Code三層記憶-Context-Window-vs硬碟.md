---
title: LLM 推論是 Stateless 純函數與 Claude Code 三層記憶（Context Window vs 硬碟）
type: topic-note
source: Gemini
tags: [gemini, llm, claude-code, context-window, stateless, 記憶]
sources:
  - https://gemini.google.com/app/68eb7abc62c8ae0c
updated: 2026-11-24
---

# LLM 推論是 Stateless 純函數與 Claude Code 三層記憶

本篇重點 a–g，共 7 個。

## 重點整理

(a) <mark style="background: #ADCCFFA6;">Stateless（無狀態）</mark>：LLM 在推論階段（Inference，用已訓練好的模型算出回覆）概念上等同純函數 `output = f(input)`，不在內部保存上一回合的變數。

(b) 模型權重（Weights，神經網路參數）上線後唯讀，聊再多也不會被改寫，每次算完都回到出廠狀態。

(c) 「記得上一句」是外層程式<mark style="background: #FFF3A3A6;">每次重傳</mark>：把 系統指令 + 歷史各輪對話 + 新問題 拼成一長串文字，當成全新輸入丟給模型。

(d) 算完即釋放：該輪佔用的 VRAM／KV Cache 會釋放，處理「連問 10 題的第 10 題」與「陌生人貼 10 輪紀錄請它接寫」在運算本質上相同。

(e) <mark style="background: #FFB8EBA6;">硬碟 vs RAM 類比</mark>：對話紀錄存在雲端或本機資料庫是「硬碟」，模型當下看得到的 Context Window（上下文視窗，單次輸入的 token 上限）才是「記憶體」。視窗滿了會被截斷或壓縮。

(f) Claude Code 三層記憶：
  1. 指令記憶（規則級）：CLAUDE.md 等設定檔，開工即載入，守住專案規範。
  2. 短期記憶（會話級）：當前完整對話歷史，存在 Context Window，關視窗或被壓縮就清空。
  3. 工作記憶（任務級）：綁定當下 Task，追蹤進度、是否偏移與 Token 消耗（截圖顯示 Task #3 36%）。

(g) 實務：規則寫進指令記憶、進度交給工作記憶，短期記憶才不會太快爆掉。

⚠️ 存疑/更正：「三層記憶」的命名（指令／短期／工作）是 Gemini 依 Abby 的截圖所下的分類，非 Anthropic 官方術語，請對照官方文件核對。

## 各對話來源

### Claude code 六維記憶體係深層分析（2026-11-24）— https://gemini.google.com/app/68eb7abc62c8ae0c

使用者：幫我把這個整理成適合發表的學習心得在threads
Gemini：給出三種 Threads 貼文版本（乾貨筆記風、頓悟共鳴風、極簡串文版），核心為上述三層記憶與「硬碟 vs 記憶體」類比。

使用者：像是一個沒有「跨回合自動記憶」的函數。怎麼說
Gemini：解釋 LLM 推論為 Stateless 純函數（見 a–d）。

## 資料來源（含查證時間）

| 主題 | 連結 | 版本/時間 |
|---|---|---|
| 原始對話 | https://gemini.google.com/app/68eb7abc62c8ae0c | 2026-11-24 |
| 相關：CLAUDE.md | [[CLAUDE.md-vs-AGENTS.md]] | vault 內既有筆記 |
